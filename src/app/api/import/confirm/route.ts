import { auth } from "@/lib/auth";
import { balanceDelta } from "@/lib/balance";
import { addMonths } from "@/lib/date";
import { round2, sum } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const transactionSchema = z.object({
  date: z.string(),
  description: z.string().min(1),
  amount: z.number().positive(),
  type: z.enum(["INCOME", "EXPENSE"]),
  category: z.string().min(1),
  installment: z.string().optional(),
  installmentTotal: z.number().int().optional(),
});

const confirmSchema = z.object({
  accountId: z.string().min(1),
  transactions: z.array(transactionSchema).min(1),
});

type ParsedTx = z.infer<typeof transactionSchema>;

/**
 * Fingerprint determinístico de uma linha de import (core-07). Combinado com o
 * unique [accountId, fingerprint], torna o re-import idempotente sem duplicar.
 */
function makeFingerprint(
  tx: ParsedTx,
  date: Date,
  installmentIndex: number,
): string {
  const dateStr = date.toISOString().slice(0, 10);
  const cents = Math.round(round2(tx.amount) * 100);
  const norm = tx.description.trim().toLowerCase().replace(/\s+/g, " ");
  return `${dateStr}|${cents}|${tx.type}|${norm}|${installmentIndex}`;
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await request.json();
    const { accountId, transactions } = confirmSchema.parse(body);

    const account = await prisma.financeAccount.findFirst({
      where: { id: accountId, userId: session.user.id },
    });
    if (!account) {
      return NextResponse.json(
        { error: "Conta não encontrada" },
        { status: 404 },
      );
    }

    // 1) Monta a lista achatada de linhas candidatas (parcela atual COMPLETED +
    //    futuras PENDING), cada uma com seu fingerprint.
    type Row = {
      accountId: string;
      userId: string;
      type: "INCOME" | "EXPENSE";
      amount: number;
      description: string;
      category: string;
      date: Date;
      status: "PENDING" | "COMPLETED";
      installments: number | null;
      currentInstallment: number | null;
      fingerprint: string;
      notes: string;
    };

    const candidates: Row[] = [];
    let skipped = 0;

    const buildRow = (
      tx: ParsedTx,
      date: Date,
      current: number | null,
      total: number | null,
      status: Row["status"],
    ): Row => ({
      accountId,
      userId: session.user.id,
      type: tx.type,
      amount: round2(tx.amount),
      description: tx.description,
      category: tx.category,
      date,
      status,
      installments: total,
      currentInstallment: current,
      fingerprint: makeFingerprint(tx, date, current ?? 0),
      notes: total
        ? `Importado - Parcela ${current}/${total}`
        : "Importado do extrato",
    });

    for (const tx of transactions) {
      const txDate = new Date(`${tx.date}T12:00:00.000Z`);
      if (Number.isNaN(txDate.getTime())) {
        skipped++;
        continue;
      }

      let current: number | null = null;
      let total: number | null = null;
      if (tx.installment) {
        const m = tx.installment.match(/(\d+)\s*\/\s*(\d+)/);
        if (m) {
          current = Number.parseInt(m[1], 10);
          total = Number.parseInt(m[2], 10);
        }
      } else if (tx.installmentTotal && tx.installmentTotal > 1) {
        current = 1;
        total = tx.installmentTotal;
      }

      if (total && total > 1 && current) {
        candidates.push(buildRow(tx, txDate, current, total, "COMPLETED"));
        for (let i = 1; i <= total - current; i++) {
          candidates.push(
            buildRow(tx, addMonths(txDate, i), current + i, total, "PENDING"),
          );
        }
      } else {
        candidates.push(buildRow(tx, txDate, null, null, "COMPLETED"));
      }
    }

    const summary = await prisma.$transaction(
      async (db) => {
        // 2) Dedup: contra o banco (fingerprints já existentes) e dentro do lote.
        const fps = candidates.map((c) => c.fingerprint);
        const existing = await db.transaction.findMany({
          where: { accountId, fingerprint: { in: fps } },
          select: { fingerprint: true },
        });
        const seen = new Set(existing.map((e) => e.fingerprint));

        const fresh: Row[] = [];
        for (const c of candidates) {
          if (seen.has(c.fingerprint)) {
            skipped++;
            continue;
          }
          seen.add(c.fingerprint);
          fresh.push(c);
        }

        // 3) Cria as novas de uma vez (unique é o backstop) e ajusta o saldo.
        if (fresh.length > 0) {
          await db.transaction.createMany({ data: fresh, skipDuplicates: true });
        }

        const balanceChange = sum(
          fresh.map((r) => balanceDelta(account.type, r.type, r.amount, r.status)),
        );
        if (balanceChange !== 0) {
          await db.financeAccount.update({
            where: { id: accountId },
            data: { balance: { increment: balanceChange } },
          });
        }

        const totalIncome = sum(
          fresh
            .filter((r) => r.type === "INCOME" && r.status === "COMPLETED")
            .map((r) => r.amount),
        );
        const totalExpense = sum(
          fresh
            .filter((r) => r.type === "EXPENSE" && r.status === "COMPLETED")
            .map((r) => r.amount),
        );

        return {
          created: fresh.length,
          skipped,
          totalIncome,
          totalExpense,
          balanceChange,
        };
      },
      { timeout: 20000, maxWait: 10000 },
    );

    return NextResponse.json({ success: true, summary });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Dados inválidos", details: error.issues },
        { status: 400 },
      );
    }

    console.error("Erro ao importar transações:", error);
    return NextResponse.json(
      { error: "Erro ao importar transações" },
      { status: 500 },
    );
  }
}

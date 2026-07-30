import { auth } from "@/lib/auth";
import { addMonths } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

const transactionSchema = z.object({
  date: z.string(),
  description: z.string().min(1),
  amount: z.number().positive(),
  type: z.enum(["INCOME", "EXPENSE"]),
  category: z.string().min(1),
  installment: z.string().optional(),
  installmentTotal: z.number().optional(),
});

const confirmSchema = z.object({
  accountId: z.string().min(1),
  transactions: z.array(transactionSchema).min(1),
});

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

    // core-02: importar todas as transações + ajustar o saldo de forma ATÔMICA.
    // Se qualquer inserção falhar, nada é gravado (sem saldo dessincronizado).
    const summary = await prisma.$transaction(
      async (db) => {
        let totalIncome = 0;
        let totalExpense = 0;
        let created = 0;
        let skipped = 0;

        for (const tx of transactions) {
          const txDate = new Date(`${tx.date}T12:00:00.000Z`);
          // B2: data inválida (ex.: parser sem data) não pode derrubar o lote inteiro.
          if (Number.isNaN(txDate.getTime())) {
            skipped++;
            continue;
          }
          const amount = round2(tx.amount);

          const startOfDay = new Date(txDate);
          startOfDay.setUTCHours(0, 0, 0, 0);
          const endOfDay = new Date(txDate);
          endOfDay.setUTCHours(23, 59, 59, 999);

          const existing = await db.transaction.findFirst({
            where: {
              accountId,
              description: tx.description,
              amount,
              date: { gte: startOfDay, lte: endOfDay },
            },
          });

          if (existing) {
            skipped++;
            continue;
          }

          let currentInstallment: number | null = null;
          let totalInstallments: number | null = null;

          if (tx.installment) {
            const parts = tx.installment.match(/(\d+)\s*\/\s*(\d+)/);
            if (parts) {
              currentInstallment = Number.parseInt(parts[1]);
              totalInstallments = Number.parseInt(parts[2]);
            }
          } else if (tx.installmentTotal && tx.installmentTotal > 1) {
            currentInstallment = 1;
            totalInstallments = tx.installmentTotal;
          }

          if (totalInstallments && totalInstallments > 1 && currentInstallment) {
            const remainingInstallments = totalInstallments - currentInstallment;

            await db.transaction.create({
              data: {
                accountId,
                userId: session.user.id,
                type: tx.type,
                amount,
                description: tx.description,
                category: tx.category,
                date: txDate,
                status: "COMPLETED",
                installments: totalInstallments,
                currentInstallment,
                notes: `Importado - Parcela ${currentInstallment}/${totalInstallments}`,
              },
            });
            created++;

            for (let i = 1; i <= remainingInstallments; i++) {
              const futureDate = addMonths(txDate, i);
              const futureInstallment = currentInstallment + i;

              await db.transaction.create({
                data: {
                  accountId,
                  userId: session.user.id,
                  type: tx.type,
                  amount,
                  description: tx.description,
                  category: tx.category,
                  date: futureDate,
                  status: "PENDING",
                  installments: totalInstallments,
                  currentInstallment: futureInstallment,
                  notes: `Importado - Parcela ${futureInstallment}/${totalInstallments}`,
                },
              });
              created++;
            }

            if (tx.type === "INCOME") {
              totalIncome += amount;
            } else {
              totalExpense += amount;
            }
          } else {
            await db.transaction.create({
              data: {
                accountId,
                userId: session.user.id,
                type: tx.type,
                amount,
                description: tx.description,
                category: tx.category,
                date: txDate,
                status: "COMPLETED",
                notes: "Importado do extrato Nubank",
              },
            });

            if (tx.type === "INCOME") {
              totalIncome += amount;
            } else {
              totalExpense += amount;
            }
            created++;
          }
        }

        totalIncome = round2(totalIncome);
        totalExpense = round2(totalExpense);
        const balanceChange = round2(totalIncome - totalExpense);

        // Cartão de crédito não afeta o saldo (fatura é calculada à parte).
        if (account.type !== "CREDIT_CARD" && balanceChange !== 0) {
          await db.financeAccount.update({
            where: { id: accountId },
            data: { balance: { increment: balanceChange } },
          });
        }

        return { created, skipped, totalIncome, totalExpense, balanceChange };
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

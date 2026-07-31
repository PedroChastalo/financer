import { categorizeWithLLM } from "@/lib/ai/categorize";
import type { TxType } from "@/lib/balance";
import { matchCategory } from "@/lib/import/category-matcher";
import { round2 } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { getPluggyClient } from "./client";
import { mapPluggyTxType } from "./map";

export interface SyncResult {
  accountId: string;
  name: string;
  created: number;
  skipped: number;
}

/**
 * Sincroniza uma conta do Financer vinculada ao Pluggy:
 * 1) puxa transações desde o último sync (Open Finance),
 * 2) categoriza o lote por IA (fallback: palavra-chave / categoria Pluggy),
 * 3) deduplica pelo id da transação Pluggy (fingerprint) — re-sync não duplica,
 * 4) usa o saldo reportado pela Pluggy como fonte da verdade da conta.
 */
export async function syncPluggyAccount(
  financeAccountId: string,
): Promise<SyncResult> {
  const account = await prisma.financeAccount.findUnique({
    where: { id: financeAccountId },
  });
  if (!account?.pluggyAccountId) {
    return {
      accountId: financeAccountId,
      name: account?.name ?? "",
      created: 0,
      skipped: 0,
    };
  }

  const client = getPluggyClient();

  const dateFrom = (
    account.pluggyLastSyncAt
      ? new Date(account.pluggyLastSyncAt.getTime() - 3 * 86_400_000)
      : new Date(Date.now() - 90 * 86_400_000)
  )
    .toISOString()
    .slice(0, 10);

  const txs = await client.fetchAllTransactions(account.pluggyAccountId, {
    dateFrom,
  });

  const parsed = txs.map((t) => ({
    fingerprint: `pluggy:${t.id}`,
    type: mapPluggyTxType(account.type, t.type, t.amount) as TxType,
    amount: round2(Math.abs(t.amount)),
    description: (t.description ?? "Transação").trim() || "Transação",
    date: new Date(t.date),
    pluggyCategory: (t.category as string | null) ?? undefined,
  }));

  // Categorização por IA (uma chamada para o lote), com fallbacks.
  const aiCats = await categorizeWithLLM(parsed.map((p) => p.description));
  const rows = parsed.map((p, i) => ({
    ...p,
    category: aiCats?.[i] ?? p.pluggyCategory ?? matchCategory(p.description),
  }));

  const { created, skipped } = await prisma.$transaction(
    async (db) => {
      const fps = rows.map((r) => r.fingerprint);
      const existing = await db.transaction.findMany({
        where: { accountId: account.id, fingerprint: { in: fps } },
        select: { fingerprint: true },
      });
      const seen = new Set(existing.map((e) => e.fingerprint));

      const fresh = [];
      for (const r of rows) {
        if (seen.has(r.fingerprint)) continue;
        seen.add(r.fingerprint);
        fresh.push(r);
      }

      if (fresh.length > 0) {
        await db.transaction.createMany({
          data: fresh.map((r) => ({
            userId: account.userId,
            accountId: account.id,
            type: r.type,
            amount: r.amount,
            description: r.description,
            category: r.category,
            date: r.date,
            status: "COMPLETED" as const,
            fingerprint: r.fingerprint,
            notes: "Open Finance (Pluggy)",
          })),
          skipDuplicates: true,
        });
      }

      return { created: fresh.length, skipped: rows.length - fresh.length };
    },
    { timeout: 20_000, maxWait: 10_000 },
  );

  // Saldo: usa o valor reportado pela Pluggy (fonte da verdade). Cartão fica
  // fora (o Financer calcula a fatura à parte).
  let pluggyBalance: number | null = null;
  try {
    if (account.pluggyItemId) {
      const accs = await client.fetchAccounts(account.pluggyItemId);
      const match = accs.results?.find((a) => a.id === account.pluggyAccountId);
      if (match && typeof match.balance === "number") {
        pluggyBalance = round2(match.balance);
      }
    }
  } catch {
    // saldo é best-effort; as transações já foram importadas.
  }

  await prisma.financeAccount.update({
    where: { id: account.id },
    data: {
      pluggyLastSyncAt: new Date(),
      ...(pluggyBalance !== null && account.type !== "CREDIT_CARD"
        ? { balance: pluggyBalance }
        : {}),
    },
  });

  return { accountId: account.id, name: account.name, created, skipped };
}

/** Sincroniza todas as contas vinculadas a um item Pluggy (usado por webhook). */
export async function syncPluggyItem(itemId: string): Promise<SyncResult[]> {
  const accounts = await prisma.financeAccount.findMany({
    where: { pluggyItemId: itemId, isArchived: false },
    select: { id: true },
  });
  const results: SyncResult[] = [];
  for (const a of accounts) {
    results.push(await syncPluggyAccount(a.id));
  }
  return results;
}

/** Sincroniza todas as contas Pluggy vinculadas de um usuário (ou de todos). */
export async function syncAllPluggyAccounts(userId?: string): Promise<SyncResult[]> {
  const accounts = await prisma.financeAccount.findMany({
    where: {
      pluggyAccountId: { not: null },
      isArchived: false,
      ...(userId ? { userId } : {}),
    },
    select: { id: true },
  });

  const results: SyncResult[] = [];
  for (const a of accounts) {
    results.push(await syncPluggyAccount(a.id));
  }
  return results;
}

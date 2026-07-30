/**
 * Processamento de transações recorrentes (auditoria core-04).
 *
 * Antes, esta lógica estava DUPLICADA: dentro do `GET /dashboard` (efeito
 * colateral de escrita numa leitura → duplicava em concorrência) e no
 * `POST /recurring/process`. Agora é fonte única, idempotente:
 *
 * O "claim" atômico (`updateMany` condicionado ao `nextRunDate` atual) garante
 * que, se duas execuções rodarem ao mesmo tempo, apenas UMA avança a data e
 * cria a transação — a outra encontra `count === 0` e desiste. Sem lançamento
 * duplicado.
 */
import { balanceDelta } from "@/lib/balance";
import { round2 } from "@/lib/money";
import { prisma } from "@/lib/prisma";

function addFrequency(date: Date, frequency: string): Date {
  const d = new Date(date);
  switch (frequency) {
    case "WEEKLY":
      d.setDate(d.getDate() + 7);
      break;
    case "MONTHLY":
      d.setMonth(d.getMonth() + 1);
      break;
    case "YEARLY":
      d.setFullYear(d.getFullYear() + 1);
      break;
  }
  return d;
}

/**
 * Materializa todas as recorrências vencidas (opcionalmente de um usuário).
 * Retorna quantas transações foram criadas.
 */
export async function processDueRecurrings(opts?: {
  userId?: string;
}): Promise<number> {
  const now = new Date();
  const due = await prisma.recurringTransaction.findMany({
    where: {
      isActive: true,
      nextRunDate: { lte: now },
      ...(opts?.userId ? { userId: opts.userId } : {}),
    },
  });

  let created = 0;

  for (const rec of due) {
    const next = addFrequency(rec.nextRunDate, rec.frequency);

    await prisma.$transaction(async (db) => {
      // Claim atômico: só prossegue se ninguém avançou o nextRunDate ainda.
      const claim = await db.recurringTransaction.updateMany({
        where: { id: rec.id, nextRunDate: rec.nextRunDate },
        data: { nextRunDate: next },
      });
      if (claim.count !== 1) return; // outra execução já pegou esta recorrência

      const amount = round2(rec.amount);
      await db.transaction.create({
        data: {
          userId: rec.userId,
          accountId: rec.accountId,
          type: rec.type,
          amount,
          description: rec.description,
          category: rec.category,
          date: rec.nextRunDate,
          status: "COMPLETED",
          notes: "Gerado automaticamente (recorrência)",
        },
      });

      const account = await db.financeAccount.findUnique({
        where: { id: rec.accountId },
        select: { type: true },
      });
      const delta = account
        ? balanceDelta(account.type, rec.type, amount)
        : 0;
      if (delta !== 0) {
        await db.financeAccount.update({
          where: { id: rec.accountId },
          data: { balance: { increment: delta } },
        });
      }

      created++;
    });
  }

  return created;
}

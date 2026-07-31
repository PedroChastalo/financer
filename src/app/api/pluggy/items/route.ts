import { auth } from "@/lib/auth";
import { round2 } from "@/lib/money";
import { getPluggyClient } from "@/lib/pluggy/client";
import { mapPluggyAccountType } from "@/lib/pluggy/map";
import { syncPluggyAccount } from "@/lib/pluggy/sync";
import { prisma } from "@/lib/prisma";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const linkSchema = z.object({ itemId: z.string().min(1) });

/**
 * Vincula um item Pluggy (conexão bancária): cria uma conta do Financer para
 * cada conta bancária do item e dispara a sincronização inicial.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { itemId } = linkSchema.parse(await request.json());
    const client = getPluggyClient();
    const accounts = await client.fetchAccounts(itemId);

    const linkedIds: string[] = [];
    for (const a of accounts.results) {
      const already = await prisma.financeAccount.findUnique({
        where: { pluggyAccountId: a.id },
      });
      if (already) {
        linkedIds.push(already.id);
        continue;
      }

      const created = await prisma.financeAccount.create({
        data: {
          userId: session.user.id,
          name: a.name ?? a.marketingName ?? "Conta",
          type: mapPluggyAccountType(a.type, a.subtype),
          balance: round2(a.balance ?? 0),
          openingBalance: round2(a.balance ?? 0),
          color: "#7c8cff",
          pluggyItemId: itemId,
          pluggyAccountId: a.id,
        },
      });
      linkedIds.push(created.id);
    }

    // Sincronização inicial das contas recém-vinculadas.
    const results = [];
    for (const id of linkedIds) {
      results.push(await syncPluggyAccount(id));
    }

    return NextResponse.json({ linked: linkedIds.length, results });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Dados inválidos", details: error.issues },
        { status: 400 },
      );
    }
    console.error("Erro ao vincular item Pluggy:", error);
    return NextResponse.json(
      { error: "Erro ao vincular a conexão bancária" },
      { status: 500 },
    );
  }
}

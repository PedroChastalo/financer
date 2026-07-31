import { auth } from "@/lib/auth";
import { computeBalance } from "@/lib/balance";
import { round2, serializeMoney, toNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Recalcula o saldo da conta a partir da fonte da verdade (core-05):
 *   balance = openingBalance + soma dos deltas das transações COMPLETED.
 * Corrige qualquer divergência do saldo denormalizado.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;

    const account = await prisma.financeAccount.findFirst({
      where: { id, userId: session.user.id },
      include: {
        transactions: { select: { type: true, amount: true, status: true } },
      },
    });

    if (!account) {
      return NextResponse.json(
        { error: "Conta não encontrada" },
        { status: 404 },
      );
    }

    const computed = round2(
      toNumber(account.openingBalance) +
        computeBalance(account.type, account.transactions),
    );

    const updated = await prisma.financeAccount.update({
      where: { id },
      data: { balance: computed },
    });

    return NextResponse.json(
      serializeMoney(updated, ["balance", "openingBalance", "creditLimit"]),
    );
  } catch (error) {
    console.error("Erro ao reconciliar conta:", error);
    return NextResponse.json(
      { error: "Erro ao reconciliar conta" },
      { status: 500 },
    );
  }
}

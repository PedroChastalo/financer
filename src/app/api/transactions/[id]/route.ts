import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { balanceDelta } from "@/lib/balance";
import { serializeMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const updateTransactionSchema = z.object({
  accountId: z.string().optional(),
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
  amount: z.number().positive().optional(),
  description: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  date: z.string().datetime().optional(),
  status: z.enum(["PENDING", "COMPLETED", "CANCELLED"]).optional(),
  installments: z.number().positive().optional(),
  currentInstallment: z.number().positive().optional(),
  notes: z.string().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;

    const transaction = await prisma.transaction.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
      include: {
        account: {
          select: {
            id: true,
            name: true,
            type: true,
            color: true,
          },
        },
      },
    });

    if (!transaction) {
      return NextResponse.json(
        { error: "Transação não encontrada" },
        { status: 404 },
      );
    }

    return NextResponse.json(serializeMoney(transaction, ["amount"]));
  } catch (error) {
    console.error("Erro ao buscar transação:", error);
    return NextResponse.json(
      { error: "Erro ao buscar transação" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const validatedData = updateTransactionSchema.parse(body);

    const transaction = await prisma.transaction.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
      include: { account: { select: { type: true } } },
    });

    if (!transaction) {
      return NextResponse.json(
        { error: "Transação não encontrada" },
        { status: 404 },
      );
    }

    // core-05 / sec-01 (IDOR): se troca de conta, a conta destino tem que ser do usuário
    let targetAccountType = transaction.account.type;
    const targetAccountId = validatedData.accountId ?? transaction.accountId;
    if (
      validatedData.accountId &&
      validatedData.accountId !== transaction.accountId
    ) {
      const dest = await prisma.financeAccount.findFirst({
        where: { id: validatedData.accountId, userId: session.user.id },
        select: { type: true },
      });
      if (!dest) {
        return NextResponse.json(
          { error: "Conta não encontrada" },
          { status: 404 },
        );
      }
      targetAccountType = dest.type;
    }

    const newType = validatedData.type ?? transaction.type;
    const newAmount = validatedData.amount ?? transaction.amount;
    const newStatus = validatedData.status ?? transaction.status;
    const balanceAffected =
      validatedData.amount !== undefined ||
      validatedData.type !== undefined ||
      validatedData.accountId !== undefined ||
      validatedData.status !== undefined;

    // core-02: reverte o efeito antigo e aplica o novo de forma ATÔMICA,
    // respeitando CREDIT_CARD e status via balanceDelta (0 para cartão/não-COMPLETED).
    const updatedTransaction = await prisma.$transaction(async (tx) => {
      if (balanceAffected) {
        const oldDelta = balanceDelta(
          transaction.account.type,
          transaction.type,
          transaction.amount,
          transaction.status,
        );
        if (oldDelta !== 0) {
          await tx.financeAccount.update({
            where: { id: transaction.accountId },
            data: { balance: { increment: -oldDelta } },
          });
        }
        const newDelta = balanceDelta(
          targetAccountType,
          newType,
          newAmount,
          newStatus,
        );
        if (newDelta !== 0) {
          await tx.financeAccount.update({
            where: { id: targetAccountId },
            data: { balance: { increment: newDelta } },
          });
        }
      }

      return tx.transaction.update({
        where: { id },
        data: {
          ...validatedData,
          ...(validatedData.date && { date: new Date(validatedData.date) }),
        },
        include: {
          account: {
            select: { id: true, name: true, type: true, color: true },
          },
        },
      });
    });

    return NextResponse.json(updatedTransaction);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Dados inválidos", details: error.issues },
        { status: 400 },
      );
    }

    console.error("Erro ao atualizar transação:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar transação" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;

    const transaction = await prisma.transaction.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
      include: { account: { select: { type: true } } },
    });

    if (!transaction) {
      return NextResponse.json(
        { error: "Transação não encontrada" },
        { status: 404 },
      );
    }

    // core-05: reverte o efeito no saldo (respeita CREDIT_CARD e status); core-02: atômico.
    const delta = balanceDelta(
      transaction.account.type,
      transaction.type,
      transaction.amount,
      transaction.status,
    );

    await prisma.$transaction(async (tx) => {
      if (delta !== 0) {
        await tx.financeAccount.update({
          where: { id: transaction.accountId },
          data: { balance: { increment: -delta } },
        });
      }
      await tx.transaction.delete({ where: { id } });
    });

    return NextResponse.json({ message: "Transação deletada com sucesso" });
  } catch (error) {
    console.error("Erro ao deletar transação:", error);
    return NextResponse.json(
      { error: "Erro ao deletar transação" },
      { status: 500 },
    );
  }
}

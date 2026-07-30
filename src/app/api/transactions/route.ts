import { auth } from "@/lib/auth";
import { balanceDelta } from "@/lib/balance";
import { addMonths } from "@/lib/date";
import { serializeMoney, splitInstallments, sum } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const createTransactionSchema = z.object({
  accountId: z.string(),
  type: z.enum(["INCOME", "EXPENSE"]),
  amount: z.number().positive(),
  description: z.string().min(1),
  category: z.string().min(1),
  date: z.string().datetime(),
  status: z.enum(["PENDING", "COMPLETED", "CANCELLED"]).default("COMPLETED"),
  installments: z.number().int().positive().optional(),
  currentInstallment: z.number().int().positive().optional(),
  notes: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const accountId = searchParams.get("accountId");
    const type = searchParams.get("type");
    const category = searchParams.get("category");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number(searchParams.get("limit")) || 50),
    );

    const where = {
      userId: session.user.id,
      ...(accountId && { accountId }),
      ...(type && { type: type as "INCOME" | "EXPENSE" }),
      ...(category && { category }),
      ...(startDate &&
        endDate && {
          date: {
            gte: new Date(startDate),
            lte: new Date(endDate),
          },
        }),
    };

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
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
        orderBy: { date: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.transaction.count({ where }),
    ]);

    return NextResponse.json({
      data: transactions.map((t) => serializeMoney(t, ["amount"])),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("Erro ao buscar transações:", error);
    return NextResponse.json(
      { error: "Erro ao buscar transações" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await request.json();
    const validatedData = createTransactionSchema.parse(body);

    const account = await prisma.financeAccount.findFirst({
      where: {
        id: validatedData.accountId,
        userId: session.user.id,
      },
    });

    if (!account) {
      return NextResponse.json(
        { error: "Conta não encontrada" },
        { status: 404 },
      );
    }

    const totalInstallments = validatedData.installments || 1;
    const baseDate = new Date(validatedData.date);
    // core-03: input `amount` = valor total da compra; distribui em parcelas
    // com os centavos batendo (soma das parcelas === total, sem sumir centavo).
    const parts = splitInstallments(validatedData.amount, totalInstallments);
    // core-05: saldo reflete o total (respeita CREDIT_CARD e status via balanceDelta).
    const delta = balanceDelta(
      account.type,
      validatedData.type,
      sum(parts),
      validatedData.status,
    );

    // core-02: criar todas as parcelas + ajustar saldo de forma ATÔMICA.
    const transactions = await prisma.$transaction(async (tx) => {
      const created = [];
      for (let i = 0; i < totalInstallments; i++) {
        const installmentDate = addMonths(baseDate, i);

        const row = await tx.transaction.create({
          data: {
            accountId: validatedData.accountId,
            type: validatedData.type,
            amount: parts[i],
            description:
              totalInstallments > 1
                ? `${validatedData.description} (${i + 1}/${totalInstallments})`
                : validatedData.description,
            category: validatedData.category,
            date: installmentDate,
            status: validatedData.status,
            installments: totalInstallments > 1 ? totalInstallments : null,
            currentInstallment: totalInstallments > 1 ? i + 1 : null,
            notes: validatedData.notes,
            userId: session.user.id,
          },
          include: {
            account: {
              select: { id: true, name: true, type: true, color: true },
            },
          },
        });
        created.push(row);
      }

      if (delta !== 0) {
        await tx.financeAccount.update({
          where: { id: validatedData.accountId },
          data: { balance: { increment: delta } },
        });
      }

      return created;
    });

    return NextResponse.json(
      totalInstallments > 1 ? transactions : transactions[0],
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Dados inválidos", details: error.issues },
        { status: 400 },
      );
    }

    console.error("Erro ao criar transação:", error);
    return NextResponse.json(
      { error: "Erro ao criar transação" },
      { status: 500 },
    );
  }
}

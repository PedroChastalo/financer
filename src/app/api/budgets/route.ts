import { auth } from "@/lib/auth";
import { serializeMoney, sumMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const createBudgetSchema = z.object({
  accountId: z.string().optional(),
  category: z.string().min(1),
  limit: z.number().positive(),
  period: z.enum(["WEEKLY", "MONTHLY", "YEARLY"]).default("MONTHLY"),
  alertThreshold: z.number().min(1).max(100).default(80),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const accountId = searchParams.get("accountId");
    const period = searchParams.get("period");

    const budgets = await prisma.budget.findMany({
      where: {
        userId: session.user.id,
        ...(accountId && { accountId }),
        ...(period && { period: period as "WEEKLY" | "MONTHLY" | "YEARLY" }),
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
      orderBy: {
        createdAt: "desc",
      },
    });

    const enriched = await Promise.all(
      budgets.map(async (budget) => {
        const txs = await prisma.transaction.findMany({
          where: {
            userId: session.user.id,
            type: "EXPENSE",
            category: budget.category,
            date: { gte: budget.startDate, lte: budget.endDate },
            ...(budget.accountId && { accountId: budget.accountId }),
          },
          select: { amount: true },
        });
        const spent = sumMoney(txs, (t) => t.amount);
        return { ...budget, spent };
      }),
    );

    return NextResponse.json(
      enriched.map((b) => serializeMoney(b, ["limit"])),
    );
  } catch (error) {
    console.error("Erro ao buscar orçamentos:", error);
    return NextResponse.json(
      { error: "Erro ao buscar orçamentos" },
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
    const validatedData = createBudgetSchema.parse(body);

    if (validatedData.accountId) {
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
    }

    const budget = await prisma.budget.create({
      data: {
        ...validatedData,
        startDate: new Date(validatedData.startDate),
        endDate: new Date(validatedData.endDate),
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

    return NextResponse.json(budget, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Dados inválidos", details: error.issues },
        { status: 400 },
      );
    }

    console.error("Erro ao criar orçamento:", error);
    return NextResponse.json(
      { error: "Erro ao criar orçamento" },
      { status: 500 },
    );
  }
}

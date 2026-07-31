import { auth } from "@/lib/auth";
import { round2, serializeMoney, sumMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const createAccountSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
  type: z.enum(["CHECKING", "SAVINGS", "CREDIT_CARD", "INVESTMENT", "CASH"]),
  balance: z.number().default(0),
  color: z.string(),
  icon: z.string().optional(),
  creditLimit: z.number().optional(),
  closingDay: z.number().min(1).max(31).optional(),
  dueDay: z.number().min(1).max(31).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const includeArchived = searchParams.get("includeArchived") === "true";

    const accounts = await prisma.financeAccount.findMany({
      where: {
        userId: session.user.id,
        ...(includeArchived ? {} : { isArchived: false }),
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const enriched = await Promise.all(
      accounts.map(async (acc) => {
        if (acc.type !== "CREDIT_CARD") return acc;

        const now = new Date();
        const closingDay = acc.closingDay || 4;
        let periodStart: Date;
        let periodEnd: Date;

        if (now.getDate() <= closingDay) {
          periodStart = new Date(
            now.getFullYear(),
            now.getMonth() - 1,
            closingDay + 1,
          );
          periodEnd = new Date(now.getFullYear(), now.getMonth(), closingDay);
        } else {
          periodStart = new Date(
            now.getFullYear(),
            now.getMonth(),
            closingDay + 1,
          );
          periodEnd = new Date(
            now.getFullYear(),
            now.getMonth() + 1,
            closingDay,
          );
        }
        // inclui o dia inteiro do fechamento (antes parava às 00:00 e perdia o dia).
        periodEnd.setHours(23, 59, 59, 999);

        const txs = await prisma.transaction.findMany({
          where: {
            accountId: acc.id,
            date: { gte: periodStart, lte: periodEnd },
          },
        });

        const expense = sumMoney(
          txs.filter((t) => t.type === "EXPENSE"),
          (t) => t.amount,
        );
        const income = sumMoney(
          txs.filter((t) => t.type === "INCOME"),
          (t) => t.amount,
        );

        return { ...acc, balance: round2(income - expense) };
      }),
    );

    return NextResponse.json(
      enriched.map((a) =>
        serializeMoney(a, ["balance", "openingBalance", "creditLimit"]),
      ),
    );
  } catch (error) {
    console.error("Erro ao buscar contas:", error);
    return NextResponse.json(
      { error: "Erro ao buscar contas" },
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
    const validatedData = createAccountSchema.parse(body);

    const account = await prisma.financeAccount.create({
      data: {
        ...validatedData,
        // saldo de abertura = saldo inicial informado (base do reconcile).
        openingBalance: validatedData.balance,
        userId: session.user.id,
      },
    });

    return NextResponse.json(
      serializeMoney(account, ["balance", "openingBalance", "creditLimit"]),
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Dados inválidos", details: error.issues },
        { status: 400 },
      );
    }

    console.error("Erro ao criar conta:", error);
    return NextResponse.json({ error: "Erro ao criar conta" }, { status: 500 });
  }
}

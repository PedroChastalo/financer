import { auth } from "@/lib/auth";
import { percent, sumMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { type NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const userId = session.user.id;

    // core-04: recorrência NÃO é mais processada aqui (GET é só leitura).
    // Ela roda via POST /api/recurring/process (cron protegido, idempotente).

    const accounts = await prisma.financeAccount.findMany({
      where: {
        userId,
        isArchived: false,
      },
    });

    const totalBalance = sumMoney(
      accounts.filter((acc) => acc.type !== "CREDIT_CARD"),
      (acc) => acc.balance,
    );

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: {
          gte: startOfMonth,
          lte: endOfMonth,
        },
      },
      orderBy: {
        date: "desc",
      },
      take: 10,
    });

    const totalExpense = sumMoney(
      transactions.filter((t) => t.type === "EXPENSE"),
      (t) => t.amount,
    );

    const totalIncome = sumMoney(
      transactions.filter((t) => t.type === "INCOME"),
      (t) => t.amount,
    );

    const startOfLastWeek = new Date(now);
    startOfLastWeek.setDate(now.getDate() - 7);

    const lastWeekTransactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: {
          gte: startOfLastWeek,
          lte: now,
        },
      },
    });

    const revenueLastWeek = sumMoney(
      lastWeekTransactions.filter((t) => t.type === "INCOME"),
      (t) => t.amount,
    );

    const expenseLastWeek = sumMoney(
      lastWeekTransactions.filter((t) => t.type === "EXPENSE"),
      (t) => t.amount,
    );

    const goals = await prisma.goal.findMany({
      where: {
        userId,
        status: "IN_PROGRESS",
      },
    });

    const totalGoalTarget = sumMoney(goals, (goal) => goal.targetAmount);
    const totalGoalCurrent = sumMoney(goals, (goal) => goal.currentAmount);

    const savingsProgress = percent(totalGoalCurrent, totalGoalTarget);

    const budgets = await prisma.budget.findMany({
      where: {
        userId,
        startDate: {
          lte: now,
        },
        endDate: {
          gte: now,
        },
      },
    });

    const totalBudgetLimit = sumMoney(budgets, (budget) => budget.limit);
    const totalBudgetSpent = sumMoney(budgets, (budget) => budget.spent);

    return NextResponse.json({
      summary: {
        totalBalance,
        totalExpense,
        totalIncome,
        goal: totalGoalTarget,
        savings: totalGoalCurrent,
        savingsProgress,
        revenueLastWeek,
        expenseLastWeek,
        totalBudgetLimit,
        totalBudgetSpent,
      },
      transactions,
      accounts,
      goals,
      budgets,
    });
  } catch (error) {
    console.error("Erro ao buscar dados do dashboard:", error);
    return NextResponse.json(
      { error: "Erro ao buscar dados do dashboard" },
      { status: 500 },
    );
  }
}

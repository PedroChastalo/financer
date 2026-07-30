"use client";

import { useSession } from "@/lib/auth-client";
import {
  BalanceHeader,
  BottomNav,
  GoalProgress,
  SavingsCard,
  TransactionList,
} from "@/modules/dashboard/components";
import type { Transaction } from "@/shared/types";
import { useEffect, useState } from "react";

interface FinanceData {
  totalBalance: number;
  totalExpense: number;
  goal: number;
  savings: number;
  savingsProgress: number;
  revenueLastWeek: number;
  expenseLastWeek: number;
}

export default function Dashboard() {
  const { data: session } = useSession();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [financeData, setFinanceData] = useState<FinanceData>({
    totalBalance: 0,
    totalExpense: 0,
    goal: 0,
    savings: 0,
    savingsProgress: 0,
    revenueLastWeek: 0,
    expenseLastWeek: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        const response = await fetch("/api/dashboard");
        if (!response.ok) throw new Error("Erro ao carregar dados");

        const data = await response.json();
        setTransactions(data.transactions);
        setFinanceData(data.summary);
      } catch (error) {
        console.error("Erro ao carregar dashboard:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadDashboardData();
  }, []);

  // qw-04: progresso da meta = quanto já foi poupado ÷ alvo (não despesa ÷ meta)
  const percentage = financeData.savingsProgress;

  return (
    <div className="min-h-screen bg-[#0f0520] relative overflow-hidden">
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-purple-600/10 rounded-full blur-[120px]" />
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[400px] h-[400px] bg-purple-500/20 rounded-full blur-[100px]" />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, purple 1px, transparent 0)`,
            backgroundSize: "40px 40px",
          }}
        />
      </div>

      <div className="relative z-10">
        <BalanceHeader
          userName={session?.user?.name || ""}
          totalBalance={financeData.totalBalance}
          totalExpense={financeData.totalExpense}
        />

        <GoalProgress
          current={financeData.savings}
          goal={financeData.goal}
          percentage={percentage}
        />

        <SavingsCard
          savingsProgress={financeData.savingsProgress}
          revenueLastWeek={financeData.revenueLastWeek}
          expenseLastWeek={financeData.expenseLastWeek}
        />

        <TransactionList transactions={transactions} />
      </div>

      <BottomNav activeTab="home" />
    </div>
  );
}

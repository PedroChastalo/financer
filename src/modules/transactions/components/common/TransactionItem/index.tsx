"use client";

import type { Transaction } from "@/shared/types";
import { motion } from "framer-motion";
import {
  ArrowLeftRight,
  Banknote,
  BookOpen,
  Car,
  Coffee,
  Gamepad2,
  Heart,
  Home,
  type LucideIcon,
  Repeat,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";

interface TransactionItemProps {
  transaction: Transaction;
  index?: number;
  onClick?: (transaction: Transaction) => void;
}

const categoryIcon: Record<string, LucideIcon> = {
  Alimentação: Coffee,
  Transporte: Car,
  Moradia: Home,
  Saúde: Heart,
  Lazer: Gamepad2,
  Educação: BookOpen,
  Assinaturas: Repeat,
  Salário: Banknote,
  Investimento: TrendingUp,
  Investimentos: TrendingUp,
  Transferência: ArrowLeftRight,
  Outros: ShoppingBag,
};

const categoryStyle: Record<string, { bg: string; text: string }> = {
  Alimentação: { bg: "from-orange-500/20 border-orange-500/25", text: "text-orange-300" },
  Transporte: { bg: "from-indigo-500/20 border-indigo-500/25", text: "text-indigo-300" },
  Moradia: { bg: "from-blue-500/20 border-blue-500/25", text: "text-blue-300" },
  Saúde: { bg: "from-red-500/20 border-red-500/25", text: "text-red-300" },
  Lazer: { bg: "from-pink-500/20 border-pink-500/25", text: "text-pink-300" },
  Educação: { bg: "from-emerald-500/20 border-emerald-500/25", text: "text-emerald-300" },
  Assinaturas: { bg: "from-violet-500/20 border-violet-500/25", text: "text-violet-300" },
  Salário: { bg: "from-cyan-500/20 border-cyan-500/25", text: "text-cyan-300" },
  Investimento: { bg: "from-green-500/20 border-green-500/25", text: "text-green-300" },
  Investimentos: { bg: "from-green-500/20 border-green-500/25", text: "text-green-300" },
  Transferência: { bg: "from-sky-500/20 border-sky-500/25", text: "text-sky-300" },
  Outros: { bg: "from-slate-500/20 border-slate-500/25", text: "text-slate-300" },
};

const fallbackStyle = {
  bg: "from-slate-500/20 border-slate-500/25",
  text: "text-slate-300",
};

const months = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

export function TransactionItem({
  transaction,
  index = 0,
  onClick,
}: TransactionItemProps) {
  const style = categoryStyle[transaction.category] ?? fallbackStyle;
  const Icon =
    categoryIcon[transaction.category] ??
    (transaction.type === "INCOME" ? TrendingUp : ShoppingBag);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
  };

  const formatCurrency = (value: number) =>
    value.toLocaleString("pt-BR", { minimumFractionDigits: 2 });

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      className="group cursor-pointer"
      onClick={() => onClick?.(transaction)}
    >
      <div className="relative rounded-2xl overflow-hidden">
        <div className="absolute inset-0 bg-purple-900/30 backdrop-blur-sm group-hover:bg-purple-900/40 transition-colors" />
        <div className="absolute inset-0 border border-purple-500/20 rounded-2xl group-hover:border-purple-500/30 transition-colors" />

        <div className="relative p-4 flex items-center gap-4">
          <div
            className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${style.bg} to-transparent border flex items-center justify-center`}
          >
            <Icon className={`w-5 h-5 ${style.text}`} />
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="text-white font-semibold truncate">
              {transaction.description}
            </h3>
            <p className="text-purple-300/60 text-xs">
              {formatDate(transaction.date)} · {transaction.category}
            </p>
          </div>

          <div className="w-px h-8 bg-purple-500/30 hidden sm:block" />

          <div className="min-w-[100px] text-right">
            <p
              className={`font-bold text-lg ${
                transaction.type === "INCOME" ? "text-cyan-400" : "text-red-400"
              }`}
            >
              {transaction.type === "INCOME" ? "" : "-"}R${" "}
              {formatCurrency(transaction.amount)}
            </p>
            {transaction.installmentNumber && transaction.installmentTotal && (
              <p className="text-purple-300/50 text-xs">
                {transaction.installmentNumber}/{transaction.installmentTotal}x
              </p>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

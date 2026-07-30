"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { signOut, useSession } from "@/lib/auth-client";
import { BottomNav } from "@/modules/dashboard/components";
import type { Account, Category, RecurringTransaction } from "@/shared/types";
import { motion } from "framer-motion";
import { LogOut, Mail, Plus, RefreshCw, Tag, Trash2, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export default function SettingsPage() {
  const { data: session } = useSession();
  const router = useRouter();

  const [categories, setCategories] = useState<Category[]>([]);
  const [recurring, setRecurring] = useState<RecurringTransaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);

  const [newCatName, setNewCatName] = useState("");
  const [newCatType, setNewCatType] = useState<"INCOME" | "EXPENSE">("EXPENSE");

  const [newRecDesc, setNewRecDesc] = useState("");
  const [newRecAmount, setNewRecAmount] = useState(0);
  const [newRecType, setNewRecType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [newRecCategory, setNewRecCategory] = useState("");
  const [newRecFrequency, setNewRecFrequency] = useState<
    "WEEKLY" | "MONTHLY" | "YEARLY"
  >("MONTHLY");
  const [newRecAccountId, setNewRecAccountId] = useState("");
  const [newRecDay, setNewRecDay] = useState(1);

  useEffect(() => {
    loadCategories();
    loadRecurring();
    loadAccounts();
  }, []);

  const loadCategories = async () => {
    try {
      const res = await fetch("/api/categories");
      if (res.ok) setCategories(await res.json());
    } catch {}
  };

  const loadRecurring = async () => {
    try {
      const res = await fetch("/api/recurring");
      if (res.ok) setRecurring(await res.json());
    } catch {}
  };

  const loadAccounts = async () => {
    try {
      const res = await fetch("/api/accounts");
      if (res.ok) setAccounts(await res.json());
    } catch {}
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim()) return;
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCatName.trim(), type: newCatType }),
      });
      if (!res.ok) throw new Error();
      await loadCategories();
      setNewCatName("");
      toast.success("Categoria criada!");
    } catch {
      toast.error("Erro ao criar categoria");
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      await loadCategories();
      toast.success("Categoria excluída!");
    } catch {
      toast.error("Erro ao excluir categoria");
    }
  };

  const handleAddRecurring = async () => {
    if (
      !newRecDesc.trim() ||
      !newRecCategory ||
      !newRecAccountId ||
      newRecAmount <= 0
    )
      return;
    const now = new Date();
    const nextRun = new Date(now.getFullYear(), now.getMonth(), newRecDay);
    if (nextRun <= now) nextRun.setMonth(nextRun.getMonth() + 1);

    try {
      const res = await fetch("/api/recurring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: newRecDesc.trim(),
          amount: newRecAmount,
          type: newRecType,
          category: newRecCategory,
          frequency: newRecFrequency,
          accountId: newRecAccountId,
          dayOfMonth: newRecDay,
          nextRunDate: nextRun.toISOString(),
        }),
      });
      if (!res.ok) throw new Error();
      await loadRecurring();
      setNewRecDesc("");
      setNewRecAmount(0);
      setNewRecCategory("");
      toast.success("Recorrência criada!");
    } catch {
      toast.error("Erro ao criar recorrência");
    }
  };

  const handleDeleteRecurring = async (id: string) => {
    try {
      const res = await fetch(`/api/recurring/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      await loadRecurring();
      toast.success("Recorrência excluída!");
    } catch {
      toast.error("Erro ao excluir recorrência");
    }
  };

  const handleToggleRecurring = async (r: RecurringTransaction) => {
    try {
      const res = await fetch(`/api/recurring/${r.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !r.isActive }),
      });
      if (!res.ok) throw new Error();
      await loadRecurring();
      toast.success(r.isActive ? "Recorrência pausada" : "Recorrência ativada");
    } catch {
      toast.error("Erro ao atualizar recorrência");
    }
  };

  const handleLogout = async () => {
    await signOut({
      fetchOptions: {
        onSuccess: () => {
          router.push("/login");
        },
      },
    });
  };

  const frequencyLabels: Record<string, string> = {
    WEEKLY: "Semanal",
    MONTHLY: "Mensal",
    YEARLY: "Anual",
  };

  const incomeCategories = categories.filter((c) => c.type === "INCOME");
  const expenseCategories = categories.filter((c) => c.type === "EXPENSE");
  const allCatNames = categories.map((c) => c.name);

  return (
    <div className="min-h-screen bg-[#0f0520] relative overflow-hidden pb-24">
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

      <div className="relative z-10 p-4 md:p-8">
        <div className="max-w-3xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-white mb-2">
              Configurações
            </h1>
            <p className="text-purple-300/70">Sua conta e preferências</p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <Card className="bg-purple-900/30 backdrop-blur-xl border-purple-400/20">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-full bg-purple-600/40 flex items-center justify-center">
                    <User className="w-10 h-10 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-xl font-bold text-white truncate">
                      {session?.user?.name || "Usuário"}
                    </h2>
                    <div className="flex items-center gap-2 mt-1">
                      <Mail className="w-4 h-4 text-purple-300/60" />
                      <p className="text-purple-300/70 text-sm truncate">
                        {session?.user?.email || ""}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="mb-8"
          >
            <Card className="bg-purple-900/30 backdrop-blur-xl border-purple-400/20">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Tag className="w-5 h-5" />
                  Categorias
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <Input
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Nome da categoria"
                    className="bg-purple-900/40 border-purple-500/30 text-white placeholder:text-purple-400/50 flex-1"
                  />
                  <Select
                    value={newCatType}
                    onValueChange={(v) =>
                      setNewCatType(v as "INCOME" | "EXPENSE")
                    }
                  >
                    <SelectTrigger className="w-[130px] bg-purple-900/40 border-purple-500/30 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-purple-950 border-purple-500/30">
                      <SelectItem value="EXPENSE" className="text-white">
                        Despesa
                      </SelectItem>
                      <SelectItem value="INCOME" className="text-white">
                        Receita
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={handleAddCategory}
                    size="icon"
                    className="bg-purple-600 hover:bg-purple-700 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>

                {expenseCategories.length > 0 && (
                  <div>
                    <Label className="text-purple-300/70 text-xs uppercase tracking-wider">
                      Despesas
                    </Label>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {expenseCategories.map((cat) => (
                        <span
                          key={cat.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-500/15 text-red-300 text-sm border border-red-500/20"
                        >
                          {cat.name}
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat.id)}
                            className="hover:text-red-200 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {incomeCategories.length > 0 && (
                  <div>
                    <Label className="text-purple-300/70 text-xs uppercase tracking-wider">
                      Receitas
                    </Label>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {incomeCategories.map((cat) => (
                        <span
                          key={cat.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cyan-500/15 text-cyan-300 text-sm border border-cyan-500/20"
                        >
                          {cat.name}
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat.id)}
                            className="hover:text-cyan-200 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {categories.length === 0 && (
                  <p className="text-purple-300/50 text-sm text-center py-2">
                    Nenhuma categoria customizada. As categorias padrão serão
                    usadas.
                  </p>
                )}
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <Card className="bg-purple-900/30 backdrop-blur-xl border-purple-400/20">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <RefreshCw className="w-5 h-5" />
                  Transações Recorrentes
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Input
                    value={newRecDesc}
                    onChange={(e) => setNewRecDesc(e.target.value)}
                    placeholder="Descrição (ex: Salário, Netflix)"
                    className="bg-purple-900/40 border-purple-500/30 text-white placeholder:text-purple-400/50"
                  />
                  <Input
                    type="number"
                    step="0.01"
                    value={newRecAmount || ""}
                    onChange={(e) =>
                      setNewRecAmount(parseFloat(e.target.value) || 0)
                    }
                    placeholder="Valor"
                    className="bg-purple-900/40 border-purple-500/30 text-white placeholder:text-purple-400/50"
                  />
                  <Select
                    value={newRecType}
                    onValueChange={(v) =>
                      setNewRecType(v as "INCOME" | "EXPENSE")
                    }
                  >
                    <SelectTrigger className="bg-purple-900/40 border-purple-500/30 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-purple-950 border-purple-500/30">
                      <SelectItem value="EXPENSE" className="text-white">
                        Despesa
                      </SelectItem>
                      <SelectItem value="INCOME" className="text-white">
                        Receita
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    value={newRecCategory}
                    onChange={(e) => setNewRecCategory(e.target.value)}
                    placeholder="Categoria"
                    className="bg-purple-900/40 border-purple-500/30 text-white placeholder:text-purple-400/50"
                    list="cat-suggestions"
                  />
                  <datalist id="cat-suggestions">
                    {allCatNames.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                  <Select
                    value={newRecFrequency}
                    onValueChange={(v) =>
                      setNewRecFrequency(v as "WEEKLY" | "MONTHLY" | "YEARLY")
                    }
                  >
                    <SelectTrigger className="bg-purple-900/40 border-purple-500/30 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-purple-950 border-purple-500/30">
                      <SelectItem value="WEEKLY" className="text-white">
                        Semanal
                      </SelectItem>
                      <SelectItem value="MONTHLY" className="text-white">
                        Mensal
                      </SelectItem>
                      <SelectItem value="YEARLY" className="text-white">
                        Anual
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <Select
                    value={newRecAccountId}
                    onValueChange={setNewRecAccountId}
                  >
                    <SelectTrigger className="bg-purple-900/40 border-purple-500/30 text-white">
                      <SelectValue placeholder="Conta" />
                    </SelectTrigger>
                    <SelectContent className="bg-purple-950 border-purple-500/30">
                      {accounts.map((acc) => (
                        <SelectItem
                          key={acc.id}
                          value={acc.id}
                          className="text-white"
                        >
                          {acc.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    min="1"
                    max="31"
                    value={newRecDay}
                    onChange={(e) =>
                      setNewRecDay(parseInt(e.target.value) || 1)
                    }
                    placeholder="Dia do mês"
                    className="bg-purple-900/40 border-purple-500/30 text-white placeholder:text-purple-400/50"
                  />
                  <Button
                    onClick={handleAddRecurring}
                    className="bg-purple-600 hover:bg-purple-700 md:col-span-2"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Adicionar Recorrência
                  </Button>
                </div>

                {recurring.length > 0 ? (
                  <div className="space-y-2 mt-4">
                    {recurring.map((r) => (
                      <div
                        key={r.id}
                        className={`flex items-center justify-between p-3 rounded-xl border ${
                          r.isActive
                            ? "bg-purple-900/20 border-purple-500/20"
                            : "bg-purple-900/10 border-purple-500/10 opacity-50"
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-white font-medium truncate">
                            {r.description}
                          </p>
                          <p className="text-purple-300/60 text-xs">
                            {r.type === "INCOME" ? "+" : "-"}R${" "}
                            {r.amount.toLocaleString("pt-BR", {
                              minimumFractionDigits: 2,
                            })}
                            {" · "}
                            {frequencyLabels[r.frequency]}
                            {r.dayOfMonth ? ` · Dia ${r.dayOfMonth}` : ""}
                            {" · "}
                            {r.category}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-purple-300 hover:text-white"
                            onClick={() => handleToggleRecurring(r)}
                          >
                            <RefreshCw
                              className={`w-4 h-4 ${r.isActive ? "" : "opacity-40"}`}
                            />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-400 hover:text-red-300"
                            onClick={() => handleDeleteRecurring(r.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-purple-300/50 text-sm text-center py-2">
                    Nenhuma transação recorrente configurada.
                  </p>
                )}
              </CardContent>
            </Card>
          </motion.div>

          <div className="space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
            >
              <Button
                variant="outline"
                className="w-full border-red-500/30 text-red-400 hover:bg-red-500/10 h-14"
                onClick={handleLogout}
              >
                <LogOut className="w-5 h-5 mr-2" />
                Sair da Conta
              </Button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-center py-4"
            >
              <p className="text-purple-300/50 text-sm">Financer v1.0.0</p>
            </motion.div>
          </div>
        </div>
      </div>

      <BottomNav activeTab="settings" />
    </div>
  );
}

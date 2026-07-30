"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ParsedTransaction } from "@/lib/import/nubank-parser";
import { BottomNav } from "@/modules/dashboard/components";
import type { Account } from "@/shared/types";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  FileUp,
  Loader2,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type Step = "upload" | "preview" | "importing" | "done";

interface ImportSummary {
  created: number;
  totalIncome: number;
  totalExpense: number;
  balanceChange: number;
}

export default function ImportPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("upload");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [transactions, setTransactions] = useState<ParsedTransaction[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const secondaryFileInputRef = useRef<HTMLInputElement>(null);

  const CATEGORIES = [
    "Transporte",
    "Alimentação",
    "Assinaturas",
    "Saúde",
    "Moradia",
    "Lazer",
    "Educação",
    "Salário",
    "Investimento",
    "Transferência",
    "Outros",
  ];

  useEffect(() => {
    loadAccounts();
  }, []);

  const loadAccounts = async () => {
    try {
      const res = await fetch("/api/accounts");
      if (res.ok) {
        const data = await res.json();
        setAccounts(data);
        if (data.length > 0) setSelectedAccountId(data[0].id);
      }
    } catch {}
  };

  const handleFileUpload = async (file: File) => {
    if (!file || file.type !== "application/pdf") {
      toast.error("Selecione um arquivo PDF válido");
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/import/nubank", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Erro ao processar extrato");
        return;
      }

      if (step === "preview") {
        setTransactions((prev) => [...prev, ...data.transactions]);
      } else {
        setTransactions(data.transactions);
      }
      setStep("preview");
      const parserLabel = data.meta?.parser === "llm" ? "IA" : "regex";
      toast.success(
        `${data.meta.totalFound} transações encontradas! (via ${parserLabel})`,
      );
    } catch {
      toast.error("Erro ao enviar arquivo");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  };

  const handleRemoveTransaction = (index: number) => {
    setTransactions((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateTransaction = (
    index: number,
    field: keyof ParsedTransaction,
    value: string | number,
  ) => {
    setTransactions((prev) =>
      prev.map((t, i) => (i === index ? { ...t, [field]: value } : t)),
    );
  };

  const handleConfirmImport = async () => {
    if (!selectedAccountId) {
      toast.error("Selecione uma conta");
      return;
    }
    if (transactions.length === 0) {
      toast.error("Nenhuma transação para importar");
      return;
    }

    setStep("importing");
    try {
      const res = await fetch("/api/import/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: selectedAccountId,
          transactions,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Erro ao importar");
        setStep("preview");
        return;
      }

      setSummary(data.summary);
      setStep("done");
      toast.success(`${data.summary.created} transações importadas!`);
    } catch {
      toast.error("Erro ao importar transações");
      setStep("preview");
    }
  };

  const incomeTotal = transactions
    .filter((t) => t.type === "INCOME")
    .reduce((s, t) => s + t.amount, 0);
  const expenseTotal = transactions
    .filter((t) => t.type === "EXPENSE")
    .reduce((s, t) => s + t.amount, 0);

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
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-8">
            <Button
              variant="ghost"
              size="icon"
              className="text-purple-300 hover:text-white"
              onClick={() => router.push("/transactions")}
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-white">
                Importar Extrato
              </h1>
              <p className="text-purple-300/70">
                Importe transações do extrato PDF da Nubank
              </p>
            </div>
          </div>

          {step === "upload" && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <Card className="bg-purple-900/30 backdrop-blur-xl border-purple-400/20">
                <CardHeader>
                  <CardTitle className="text-white">Conta de destino</CardTitle>
                </CardHeader>
                <CardContent>
                  <Select
                    value={selectedAccountId}
                    onValueChange={setSelectedAccountId}
                  >
                    <SelectTrigger className="bg-purple-900/40 border-purple-500/30 text-white">
                      <SelectValue placeholder="Selecione a conta" />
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
                </CardContent>
              </Card>

              <Card
                className={`bg-purple-900/30 backdrop-blur-xl border-2 border-dashed transition-colors cursor-pointer ${
                  dragOver
                    ? "border-purple-400 bg-purple-800/30"
                    : "border-purple-500/30 hover:border-purple-400/50"
                }`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
                  {isUploading ? (
                    <>
                      <Loader2 className="w-12 h-12 text-purple-400 animate-spin" />
                      <p className="text-purple-300 text-lg">
                        Processando extrato...
                      </p>
                    </>
                  ) : (
                    <>
                      <Upload className="w-12 h-12 text-purple-400" />
                      <div className="text-center">
                        <p className="text-white text-lg font-medium">
                          Arraste o PDF aqui ou clique para selecionar
                        </p>
                        <p className="text-purple-300/60 text-sm mt-1">
                          Suporta extratos de conta corrente e fatura do cartão
                          Nubank
                        </p>
                      </div>
                    </>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileUpload(file);
                    }}
                  />
                </CardContent>
              </Card>
            </motion.div>
          )}

          {step === "preview" && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="bg-purple-900/30 backdrop-blur-xl border-purple-400/20">
                  <CardContent className="p-4 text-center">
                    <p className="text-purple-300/70 text-sm">Total</p>
                    <p className="text-2xl font-bold text-white">
                      {transactions.length}
                    </p>
                  </CardContent>
                </Card>
                <Card className="bg-purple-900/30 backdrop-blur-xl border-purple-400/20">
                  <CardContent className="p-4 text-center">
                    <p className="text-purple-300/70 text-sm">Receitas</p>
                    <p className="text-2xl font-bold text-cyan-400">
                      +R${" "}
                      {incomeTotal.toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                      })}
                    </p>
                  </CardContent>
                </Card>
                <Card className="bg-purple-900/30 backdrop-blur-xl border-purple-400/20">
                  <CardContent className="p-4 text-center">
                    <p className="text-purple-300/70 text-sm">Despesas</p>
                    <p className="text-2xl font-bold text-red-400">
                      -R${" "}
                      {expenseTotal.toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                      })}
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card className="bg-purple-900/30 backdrop-blur-xl border-purple-400/20">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-white">
                    Transações Encontradas
                  </CardTitle>
                  <Select
                    value={selectedAccountId}
                    onValueChange={setSelectedAccountId}
                  >
                    <SelectTrigger className="w-[200px] bg-purple-900/40 border-purple-500/30 text-white">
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
                </CardHeader>
                <CardContent className="space-y-2 max-h-[50vh] overflow-y-auto">
                  <div className="flex items-center gap-3 px-3 py-2 text-xs font-semibold text-purple-300/70 uppercase tracking-wider border-b border-purple-500/10 mb-1">
                    <div className="shrink-0 w-4" />
                    <span className="w-[130px]">Data</span>
                    <span className="flex-1 min-w-0">Descrição</span>
                    <span className="w-[140px]">Categoria</span>
                    <span className="w-[110px]">Tipo</span>
                    <span className="w-[70px]">Parcela</span>
                    <span className="w-[100px] text-right">Valor</span>
                    <div className="w-8 shrink-0" />
                  </div>

                  {transactions.map((tx, i) => (
                    <div
                      // key estável pelo índice: usar campos editáveis (date/description)
                      // remontava a linha a cada tecla e o input perdia o foco.
                      key={i}
                      className="flex items-center gap-3 p-3 rounded-xl bg-purple-900/20 border border-purple-500/10"
                    >
                      <div className="shrink-0">
                        {tx.type === "INCOME" ? (
                          <TrendingUp className="w-4 h-4 text-cyan-400" />
                        ) : (
                          <TrendingDown className="w-4 h-4 text-red-400" />
                        )}
                      </div>

                      <input
                        type="date"
                        value={tx.date}
                        onChange={(e) =>
                          handleUpdateTransaction(i, "date", e.target.value)
                        }
                        className="w-[130px] bg-purple-900/40 border border-purple-500/30 text-white text-xs h-8 rounded-md px-2 [color-scheme:dark]"
                      />

                      <Input
                        value={tx.description}
                        onChange={(e) =>
                          handleUpdateTransaction(
                            i,
                            "description",
                            e.target.value,
                          )
                        }
                        className="flex-1 bg-purple-900/40 border-purple-500/30 text-white text-xs h-8 min-w-0"
                      />

                      <Select
                        value={tx.category}
                        onValueChange={(v) =>
                          handleUpdateTransaction(i, "category", v)
                        }
                      >
                        <SelectTrigger className="w-[140px] bg-purple-900/40 border-purple-500/30 text-white text-xs h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-purple-950 border-purple-500/30">
                          {CATEGORIES.map((cat) => (
                            <SelectItem
                              key={cat}
                              value={cat}
                              className="text-white"
                            >
                              {cat}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Select
                        value={tx.type}
                        onValueChange={(v) =>
                          handleUpdateTransaction(i, "type", v)
                        }
                      >
                        <SelectTrigger className="w-[110px] bg-purple-900/40 border-purple-500/30 text-white text-xs h-8">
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

                      <span className="w-[70px] text-xs text-purple-300/70 text-center">
                        {tx.installment || "-"}
                      </span>

                      <span
                        className={`text-sm font-mono w-[100px] text-right shrink-0 ${
                          tx.type === "INCOME"
                            ? "text-cyan-400"
                            : "text-red-400"
                        }`}
                      >
                        R${" "}
                        {tx.amount.toLocaleString("pt-BR", {
                          minimumFractionDigits: 2,
                        })}
                      </span>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-400 hover:text-red-300 shrink-0"
                        onClick={() => handleRemoveTransaction(i)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}

                  {transactions.length === 0 && (
                    <p className="text-purple-300/50 text-center py-8">
                      Todas as transações foram removidas
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-purple-900/30 backdrop-blur-xl border-purple-400/20">
                <button
                  type="button"
                  className="w-full flex items-center justify-between p-4"
                  onClick={() => setUploadOpen(!uploadOpen)}
                >
                  <span className="text-white font-medium flex items-center gap-2">
                    <Upload className="w-4 h-4 text-purple-400" />
                    Importar mais um extrato
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-purple-300 transition-transform ${
                      uploadOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {uploadOpen && (
                  <CardContent className="pt-0 pb-4">
                    <div
                      className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
                        dragOver
                          ? "border-purple-400 bg-purple-800/30"
                          : "border-purple-500/30 hover:border-purple-400/50"
                      }`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                      }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={handleDrop}
                      onClick={() => secondaryFileInputRef.current?.click()}
                    >
                      {isUploading ? (
                        <Loader2 className="w-8 h-8 text-purple-400 animate-spin mx-auto" />
                      ) : (
                        <>
                          <Upload className="w-8 h-8 text-purple-400 mx-auto mb-2" />
                          <p className="text-purple-300 text-sm">
                            Arraste o PDF ou clique para selecionar
                          </p>
                        </>
                      )}
                      <input
                        ref={secondaryFileInputRef}
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(file);
                        }}
                      />
                    </div>
                  </CardContent>
                )}
              </Card>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1 border-purple-500/30 text-purple-300 hover:bg-purple-500/10 h-12"
                  onClick={() => {
                    setStep("upload");
                    setTransactions([]);
                  }}
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Voltar
                </Button>
                <Button
                  className="flex-1 bg-purple-600 hover:bg-purple-700 h-12"
                  onClick={handleConfirmImport}
                  disabled={transactions.length === 0}
                >
                  <FileUp className="w-4 h-4 mr-2" />
                  Importar {transactions.length} transações
                </Button>
              </div>
            </motion.div>
          )}

          {step === "importing" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-24 gap-4"
            >
              <Loader2 className="w-16 h-16 text-purple-400 animate-spin" />
              <p className="text-white text-xl font-medium">
                Importando transações...
              </p>
              <p className="text-purple-300/60">
                Isso pode levar alguns segundos
              </p>
            </motion.div>
          )}

          {step === "done" && summary && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-6"
            >
              <Card className="bg-purple-900/30 backdrop-blur-xl border-purple-400/20">
                <CardContent className="flex flex-col items-center py-12 gap-4">
                  <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center">
                    <Check className="w-8 h-8 text-green-400" />
                  </div>
                  <h2 className="text-2xl font-bold text-white">
                    Importação Concluída!
                  </h2>
                  <div className="grid grid-cols-2 gap-6 mt-4 text-center">
                    <div>
                      <p className="text-purple-300/70 text-sm">Transações</p>
                      <p className="text-2xl font-bold text-white">
                        {summary.created}
                      </p>
                    </div>
                    <div>
                      <p className="text-purple-300/70 text-sm">Saldo</p>
                      <p
                        className={`text-2xl font-bold ${
                          summary.balanceChange >= 0
                            ? "text-cyan-400"
                            : "text-red-400"
                        }`}
                      >
                        {summary.balanceChange >= 0 ? "+" : ""}R${" "}
                        {summary.balanceChange.toLocaleString("pt-BR", {
                          minimumFractionDigits: 2,
                        })}
                      </p>
                    </div>
                    <div>
                      <p className="text-purple-300/70 text-sm">Receitas</p>
                      <p className="text-xl font-bold text-cyan-400">
                        +R${" "}
                        {summary.totalIncome.toLocaleString("pt-BR", {
                          minimumFractionDigits: 2,
                        })}
                      </p>
                    </div>
                    <div>
                      <p className="text-purple-300/70 text-sm">Despesas</p>
                      <p className="text-xl font-bold text-red-400">
                        -R${" "}
                        {summary.totalExpense.toLocaleString("pt-BR", {
                          minimumFractionDigits: 2,
                        })}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1 border-purple-500/30 text-purple-300 hover:bg-purple-500/10 h-12"
                  onClick={() => {
                    setStep("upload");
                    setTransactions([]);
                    setSummary(null);
                  }}
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Importar Outro
                </Button>
                <Button
                  className="flex-1 bg-purple-600 hover:bg-purple-700 h-12"
                  onClick={() => router.push("/transactions")}
                >
                  Ver Transações
                </Button>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      <BottomNav activeTab="transactions" />
    </div>
  );
}

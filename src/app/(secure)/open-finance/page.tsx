"use client";

import { PluggyConnectButton } from "@/modules/pluggy/components/PluggyConnectButton";
import { PluggySyncButton } from "@/modules/pluggy/components/PluggySyncButton";
import { ChevronLeft, CreditCard, Landmark, Wallet } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

interface Account {
  id: string;
  name: string;
  type: string;
  balance: number;
  color: string;
  pluggyAccountId?: string | null;
  pluggyLastSyncAt?: string | null;
}

const formatBRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const typeLabel: Record<string, string> = {
  CHECKING: "Conta corrente",
  SAVINGS: "Poupança",
  CREDIT_CARD: "Cartão de crédito",
  INVESTMENT: "Investimento",
  CASH: "Dinheiro",
};

export default function OpenFinancePage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/accounts");
      const data = await res.json();
      setAccounts(Array.isArray(data) ? data : []);
    } catch {
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const connected = accounts.filter((a) => a.pluggyAccountId);

  return (
    <div className="min-h-screen bg-[#0f0520] pb-28 text-white">
      <div className="mx-auto max-w-2xl px-5 pt-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            aria-label="Voltar"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-purple-500/20 bg-purple-900/30 text-purple-200 transition hover:bg-purple-900/50"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold leading-tight">Open Finance</h1>
            <p className="text-sm text-purple-200/50">
              Bancos conectados via Pluggy
            </p>
          </div>
        </div>

        {/* Card de conexão */}
        <div className="mt-6 rounded-2xl border border-purple-500/15 bg-purple-900/20 p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-600/25 text-purple-200">
              <Landmark className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <p className="text-sm text-purple-100">
                Conecte um banco e as transações entram automaticamente,
                categorizadas por IA e sem duplicar.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <PluggyConnectButton onLinked={load} />
                {connected.length > 0 && <PluggySyncButton onSynced={load} />}
              </div>
            </div>
          </div>
        </div>

        {/* Lista */}
        <div className="mt-8">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-purple-200/45">
            Contas conectadas
            {connected.length > 0 && (
              <span className="ml-1.5 text-purple-200/30">
                ({connected.length})
              </span>
            )}
          </h2>

          {loading ? (
            <div className="space-y-2.5">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="h-16 animate-pulse rounded-2xl border border-purple-500/10 bg-purple-900/15"
                />
              ))}
            </div>
          ) : connected.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-purple-500/20 bg-purple-900/10 p-6">
              <p className="text-sm text-purple-200/55">
                Nenhum banco conectado. Toque em{" "}
                <span className="font-medium text-purple-100">
                  Conectar banco
                </span>{" "}
                acima. Para testar sem banco real, escolha o conector{" "}
                <span className="font-medium text-purple-100">Pluggy Bank</span>{" "}
                (sandbox).
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {connected.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center gap-3 rounded-2xl border border-purple-500/12 bg-purple-900/20 p-4"
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white/90"
                    style={{ backgroundColor: `${a.color}33`, color: a.color }}
                  >
                    {a.type === "CREDIT_CARD" ? (
                      <CreditCard className="h-5 w-5" />
                    ) : (
                      <Wallet className="h-5 w-5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{a.name}</p>
                    <p className="text-xs text-purple-200/45">
                      {typeLabel[a.type] ?? a.type}
                      {a.pluggyLastSyncAt
                        ? ` · sincronizado ${new Date(a.pluggyLastSyncAt).toLocaleDateString("pt-BR")}`
                        : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {formatBRL(a.balance)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

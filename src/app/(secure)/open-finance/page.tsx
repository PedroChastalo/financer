"use client";

import { PluggyConnectButton } from "@/modules/pluggy/components/PluggyConnectButton";
import { PluggySyncButton } from "@/modules/pluggy/components/PluggySyncButton";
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

function formatBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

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
    <div className="min-h-screen bg-[#0f0520] px-5 py-8 text-white">
      <div className="mx-auto max-w-2xl">
        <header className="mb-6">
          <h1 className="text-2xl font-bold">Open Finance</h1>
          <p className="mt-1 text-sm text-purple-200/60">
            Conecte seus bancos via Open Finance Brasil (Pluggy). As transações
            são importadas e categorizadas por IA, sem duplicar.
          </p>
        </header>

        <div className="mb-8 flex flex-wrap gap-3">
          <PluggyConnectButton onLinked={load} />
          {connected.length > 0 && <PluggySyncButton onSynced={load} />}
        </div>

        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-purple-200/50">
          Contas conectadas
        </h2>

        {loading ? (
          <p className="text-sm text-purple-200/50">Carregando...</p>
        ) : connected.length === 0 ? (
          <div className="rounded-2xl border border-purple-500/10 bg-purple-900/10 p-6 text-center">
            <p className="text-sm text-purple-200/60">
              Nenhuma conta conectada ainda. Clique em{" "}
              <span className="font-semibold text-purple-200">
                Conectar banco
              </span>{" "}
              para começar (use o banco sandbox &quot;Pluggy Bank&quot; para
              testar).
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {connected.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between rounded-2xl border border-purple-500/10 bg-purple-900/20 p-4"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="h-9 w-9 rounded-xl"
                    style={{ backgroundColor: a.color }}
                  />
                  <div>
                    <p className="font-semibold">{a.name}</p>
                    <p className="text-xs text-purple-200/50">
                      {a.type}
                      {a.pluggyLastSyncAt
                        ? ` · sync ${new Date(a.pluggyLastSyncAt).toLocaleDateString("pt-BR")}`
                        : ""}
                    </p>
                  </div>
                </div>
                <span className="font-semibold">{formatBRL(a.balance)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

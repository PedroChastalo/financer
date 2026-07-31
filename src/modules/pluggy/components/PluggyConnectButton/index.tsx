"use client";

import { Plus } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { toast } from "sonner";

// Widget carregado só no client (não é SSR-safe: acessa window no import).
const PluggyConnect = dynamic(
  () => import("react-pluggy-connect").then((m) => m.PluggyConnect),
  { ssr: false },
);

interface Props {
  onLinked?: () => void;
}

export function PluggyConnectButton({ onLinked }: Props) {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function start() {
    setLoading(true);
    try {
      const res = await fetch("/api/pluggy/connect-token", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.accessToken) {
        toast.error(data.error ?? "Não foi possível iniciar a conexão");
        return;
      }
      setToken(data.accessToken);
    } finally {
      setLoading(false);
    }
  }

  async function handleSuccess(itemData: { item: { id: string } }) {
    setToken(null);
    const t = toast.loading("Vinculando e importando transações...");
    try {
      const res = await fetch("/api/pluggy/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: itemData.item.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao vincular", { id: t });
        return;
      }
      toast.success(`Conta conectada — ${data.linked} conta(s) vinculada(s)`, {
        id: t,
      });
      onLinked?.();
    } catch {
      toast.error("Erro ao vincular a conexão", { id: t });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={start}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-500 disabled:opacity-60"
      >
        <Plus className="h-4 w-4" />
        {loading ? "Abrindo..." : "Conectar banco"}
      </button>

      {token && (
        <PluggyConnect
          connectToken={token}
          includeSandbox
          onSuccess={handleSuccess}
          onError={() => {
            toast.error("Conexão cancelada ou com erro");
          }}
          onClose={() => setToken(null)}
        />
      )}
    </>
  );
}

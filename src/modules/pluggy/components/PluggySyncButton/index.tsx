"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface Props {
  onSynced?: () => void;
}

export function PluggySyncButton({ onSynced }: Props) {
  const [loading, setLoading] = useState(false);

  async function sync() {
    setLoading(true);
    const t = toast.loading("Sincronizando com o Open Finance...");
    try {
      const res = await fetch("/api/pluggy/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao sincronizar", { id: t });
        return;
      }
      toast.success(
        `Sincronizado: ${data.created} nova(s) transação(ões) em ${data.accounts} conta(s)`,
        { id: t },
      );
      onSynced?.();
    } catch {
      toast.error("Erro ao sincronizar", { id: t });
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={sync}
      disabled={loading}
      className="inline-flex items-center gap-2 rounded-xl border border-purple-500/30 bg-purple-900/20 px-4 py-2.5 text-sm font-semibold text-purple-200 transition hover:bg-purple-900/40 disabled:opacity-60"
    >
      <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
      {loading ? "Sincronizando..." : "Sincronizar"}
    </button>
  );
}

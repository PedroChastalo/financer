"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Account } from "@/shared/types";
import { useEffect, useState } from "react";

interface EditAccountModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: Account | null;
  onSave: (id: string, data: Partial<Account>) => Promise<void>;
  isLoading?: boolean;
}

export function EditAccountModal({
  open,
  onOpenChange,
  account,
  onSave,
  isLoading = false,
}: EditAccountModalProps) {
  const [name, setName] = useState("");
  const [balance, setBalance] = useState(0);
  const [creditLimit, setCreditLimit] = useState(0);

  useEffect(() => {
    if (account) {
      setName(account.name);
      setBalance(account.balance);
      setCreditLimit(account.creditLimit || 0);
    }
  }, [account]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!account) return;
    await onSave(account.id, {
      name,
      balance,
      ...(account.type === "CREDIT_CARD" ? { creditLimit } : {}),
    });
  };

  if (!account) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#0f0520] border-purple-500/30 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-white">
            Editar Conta
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5 mt-4">
          <div>
            <Label className="text-sm text-purple-200">Nome</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-purple-900/40 border-purple-500/30 text-white mt-1"
              required
              disabled={isLoading}
            />
          </div>

          <div>
            <Label className="text-sm text-purple-200">Saldo</Label>
            <Input
              type="number"
              step="0.01"
              value={balance}
              onChange={(e) => setBalance(parseFloat(e.target.value) || 0)}
              className="bg-purple-900/40 border-purple-500/30 text-white mt-1"
              disabled={isLoading}
            />
          </div>

          {account.type === "CREDIT_CARD" && (
            <div>
              <Label className="text-sm text-purple-200">
                Limite do Cartão
              </Label>
              <Input
                type="number"
                step="0.01"
                value={creditLimit}
                onChange={(e) =>
                  setCreditLimit(parseFloat(e.target.value) || 0)
                }
                className="bg-purple-900/40 border-purple-500/30 text-white mt-1"
                disabled={isLoading}
              />
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1 border-purple-500/30 text-purple-300 hover:bg-purple-500/20"
              disabled={isLoading}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
              disabled={isLoading}
            >
              {isLoading ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

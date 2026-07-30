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
import type { Budget } from "@/shared/types";
import { useEffect, useState } from "react";

interface EditBudgetModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  budget: Budget | null;
  onSave: (id: string, data: Partial<Budget>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  isLoading?: boolean;
}

export function EditBudgetModal({
  open,
  onOpenChange,
  budget,
  onSave,
  onDelete,
  isLoading = false,
}: EditBudgetModalProps) {
  const [limit, setLimit] = useState(0);
  const [alertThreshold, setAlertThreshold] = useState(80);

  useEffect(() => {
    if (budget) {
      setLimit(budget.limit);
      setAlertThreshold(budget.alertThreshold);
    }
  }, [budget]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!budget) return;
    await onSave(budget.id, { limit, alertThreshold });
  };

  const handleDelete = async () => {
    if (!budget) return;
    if (!window.confirm("Tem certeza que deseja excluir este orçamento?"))
      return;
    await onDelete(budget.id);
  };

  if (!budget) return null;

  const percentage = limit > 0 ? (budget.spent / limit) * 100 : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#0f0520] border-purple-500/30 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-white">
            Editar Orçamento — {budget.category}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5 mt-4">
          <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-purple-300/70">
                Gasto: R${" "}
                {budget.spent.toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                })}
              </span>
              <span
                className={`font-medium ${percentage >= 100 ? "text-red-400" : percentage >= 80 ? "text-orange-400" : "text-purple-300"}`}
              >
                {percentage.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 bg-purple-900/40 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${percentage >= 100 ? "bg-red-500" : percentage >= 80 ? "bg-orange-500" : "bg-purple-500"}`}
                style={{ width: `${Math.min(percentage, 100)}%` }}
              />
            </div>
          </div>

          <div>
            <Label className="text-sm text-purple-200">Limite Mensal</Label>
            <Input
              type="number"
              step="0.01"
              value={limit || ""}
              onChange={(e) => setLimit(parseFloat(e.target.value) || 0)}
              className="bg-purple-900/40 border-purple-500/30 text-white mt-1 text-xl h-14 text-center font-bold"
              required
              disabled={isLoading}
            />
          </div>

          <div>
            <Label className="text-sm text-purple-200">Alerta ao atingir</Label>
            <div className="flex items-center gap-3 mt-1">
              <Input
                type="number"
                min="1"
                max="100"
                value={alertThreshold}
                onChange={(e) =>
                  setAlertThreshold(parseInt(e.target.value) || 80)
                }
                className="bg-purple-900/40 border-purple-500/30 text-white h-10 text-center font-semibold"
                disabled={isLoading}
              />
              <span className="text-xl font-bold text-purple-300">%</span>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleDelete}
              className="border-red-500/30 text-red-400 hover:bg-red-500/10"
              disabled={isLoading}
            >
              Excluir
            </Button>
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

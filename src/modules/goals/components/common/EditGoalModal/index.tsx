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
import type { Goal } from "@/shared/types";
import { useEffect, useState } from "react";

interface EditGoalModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: Goal | null;
  onSave: (id: string, data: Partial<Goal>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  isLoading?: boolean;
}

export function EditGoalModal({
  open,
  onOpenChange,
  goal,
  onSave,
  onDelete,
  isLoading = false,
}: EditGoalModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [targetAmount, setTargetAmount] = useState(0);
  const [currentAmount, setCurrentAmount] = useState(0);
  const [addAmount, setAddAmount] = useState(0);

  useEffect(() => {
    if (goal) {
      setName(goal.name);
      setDescription(goal.description || "");
      setTargetAmount(goal.targetAmount);
      setCurrentAmount(goal.currentAmount);
      setAddAmount(0);
    }
  }, [goal]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!goal) return;
    const newCurrent = currentAmount + addAmount;
    await onSave(goal.id, {
      name,
      description: description || undefined,
      targetAmount,
      currentAmount: newCurrent,
      ...(newCurrent >= targetAmount ? { status: "COMPLETED" } : {}),
    });
  };

  const handleDelete = async () => {
    if (!goal) return;
    if (!window.confirm("Tem certeza que deseja excluir esta meta?")) return;
    await onDelete(goal.id);
  };

  if (!goal) return null;

  const percentage =
    targetAmount > 0 ? (currentAmount / targetAmount) * 100 : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#0f0520] border-purple-500/30 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-white">
            Editar Meta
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
            <Label className="text-sm text-purple-200">Descrição</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="bg-purple-900/40 border-purple-500/30 text-white mt-1"
              disabled={isLoading}
            />
          </div>

          <div>
            <Label className="text-sm text-purple-200">Valor Alvo</Label>
            <Input
              type="number"
              step="0.01"
              value={targetAmount}
              onChange={(e) => setTargetAmount(parseFloat(e.target.value) || 0)}
              className="bg-purple-900/40 border-purple-500/30 text-white mt-1"
              required
              disabled={isLoading}
            />
          </div>

          <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-purple-300/70">
                Atual: R${" "}
                {currentAmount.toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                })}
              </span>
              <span className="text-purple-300/70">
                {percentage.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 bg-purple-900/40 rounded-full overflow-hidden mb-3">
              <div
                className="h-full bg-cyan-500 rounded-full transition-all"
                style={{ width: `${Math.min(percentage, 100)}%` }}
              />
            </div>
            <Label className="text-sm text-purple-200">Adicionar Valor</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={addAmount || ""}
              onChange={(e) => setAddAmount(parseFloat(e.target.value) || 0)}
              placeholder="0.00"
              className="bg-purple-900/40 border-purple-500/30 text-white mt-1"
              disabled={isLoading}
            />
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

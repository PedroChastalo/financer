"use client";

import { cn } from "@/lib/utils";
import { type ChangeEvent, type InputHTMLAttributes, useCallback } from "react";

interface CurrencyInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
  value: number;
  onValueChange: (value: number) => void;
}

function formatCurrency(cents: number): string {
  const abs = Math.abs(cents);
  const intPart = Math.floor(abs / 100);
  const decPart = (abs % 100).toString().padStart(2, "0");
  const formatted = intPart
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${cents < 0 ? "-" : ""}${formatted},${decPart}`;
}

function parseToCents(display: string): number {
  const negative = display.includes("-");
  const digits = display.replace(/\D/g, "");
  const cents = Number.parseInt(digits || "0", 10);
  return negative ? -cents : cents;
}

export function CurrencyInput({
  value,
  onValueChange,
  className,
  ...props
}: CurrencyInputProps) {
  const cents = Math.round(value * 100);
  const display = formatCurrency(cents);

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      const newCents = parseToCents(raw);
      onValueChange(newCents / 100);
    },
    [onValueChange],
  );

  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-purple-400/60 text-sm pointer-events-none">
        R$
      </span>
      <input
        {...props}
        type="text"
        inputMode="numeric"
        value={display}
        onChange={handleChange}
        className={cn(
          "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pl-10 text-sm text-right ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      />
    </div>
  );
}

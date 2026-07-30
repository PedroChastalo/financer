import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { balanceDelta, computeBalance } from "./balance";

const D = (v: string | number) => new Prisma.Decimal(v);

describe("balanceDelta", () => {
  it("INCOME soma, EXPENSE subtrai (conta comum)", () => {
    expect(balanceDelta("CHECKING", "INCOME", 100)).toBe(100);
    expect(balanceDelta("CHECKING", "EXPENSE", 100)).toBe(-100);
  });

  it("cartão de crédito NÃO mexe no saldo (income ou expense)", () => {
    expect(balanceDelta("CREDIT_CARD", "EXPENSE", 100)).toBe(0);
    expect(balanceDelta("CREDIT_CARD", "INCOME", 100)).toBe(0);
  });

  it("aceita Prisma.Decimal com segurança", () => {
    expect(balanceDelta("SAVINGS", "EXPENSE", D("49.90"))).toBe(-49.9);
  });

  it("só COMPLETED move o saldo (PENDING/CANCELLED = 0)", () => {
    expect(balanceDelta("CHECKING", "EXPENSE", 100, "COMPLETED")).toBe(-100);
    expect(balanceDelta("CHECKING", "EXPENSE", 100, "PENDING")).toBe(0);
    expect(balanceDelta("CHECKING", "INCOME", 100, "CANCELLED")).toBe(0);
  });
});

describe("computeBalance (reconcile)", () => {
  it("recalcula o saldo a partir das transações", () => {
    const txs = [
      { type: "INCOME" as const, amount: D("1000.00") },
      { type: "EXPENSE" as const, amount: D("249.90") },
      { type: "EXPENSE" as const, amount: D("0.10") },
    ];
    expect(computeBalance("CHECKING", txs)).toBe(750);
  });

  it("cartão de crédito reconcilia para 0 (saldo não é afetado)", () => {
    const txs = [
      { type: "EXPENSE" as const, amount: 100 },
      { type: "EXPENSE" as const, amount: 50 },
    ];
    expect(computeBalance("CREDIT_CARD", txs)).toBe(0);
  });

  it("sem drift de centavos ao somar muitas parcelas", () => {
    const txs = Array.from({ length: 3 }, () => ({
      type: "EXPENSE" as const,
      amount: D("33.34"),
    }));
    // 3 × 33.34 = 100.02 → saldo -100.02, exato
    expect(computeBalance("CHECKING", txs)).toBe(-100.02);
  });

  it("ignora PENDING/CANCELLED no reconcile (só COMPLETED conta)", () => {
    const txs = [
      { type: "INCOME" as const, amount: 1000, status: "COMPLETED" as const },
      { type: "EXPENSE" as const, amount: 100, status: "PENDING" as const },
      { type: "EXPENSE" as const, amount: 50, status: "CANCELLED" as const },
    ];
    // só a receita COMPLETED entra
    expect(computeBalance("CHECKING", txs)).toBe(1000);
  });
});

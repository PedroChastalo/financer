import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  fromCents,
  percent,
  round2,
  serializeMoney,
  splitInstallments,
  sum,
  sumMoney,
  toCents,
  toNumber,
} from "./money";

const D = (v: string | number) => new Prisma.Decimal(v);

describe("o bug que estes helpers existem para matar", () => {
  it("`+` cru sobre Prisma.Decimal concatena string (é o bug do dashboard)", () => {
    // Documenta o comportamento perigoso que a auditoria (core-01) encontrou.
    // @ts-expect-error — somar Decimal com number é exatamente o erro que queremos provar
    const naive = 0 + D("10.50");
    expect(typeof naive).toBe("string");
    expect(naive).toBe("010.5");

    // um reduce ingênuo sobre Decimals produz lixo:
    // @ts-expect-error — mesmo erro, agora acumulado
    const brokenSum = [D("10.50"), D("5.25")].reduce((s, x) => s + x, 0);
    expect(typeof brokenSum).toBe("string"); // "010.55.25"
    expect(Math.round(Number(brokenSum) * 100) / 100).toBeNaN();
  });

  it("sumMoney resolve o mesmo caso corretamente", () => {
    expect(sumMoney([D("10.50"), D("5.25")], (x) => x)).toBe(15.75);
  });
});

describe("toNumber", () => {
  it("converte number, string e Decimal", () => {
    expect(toNumber(10.5)).toBe(10.5);
    expect(toNumber("10.50")).toBe(10.5);
    expect(toNumber(D("10.50"))).toBe(10.5);
  });

  it("nunca retorna NaN (null/undefined/lixo -> 0)", () => {
    expect(toNumber(null)).toBe(0);
    expect(toNumber(undefined)).toBe(0);
    expect(toNumber("abc")).toBe(0);
    expect(toNumber(Number.NaN)).toBe(0);
  });
});

describe("round2 / toCents / fromCents", () => {
  it("arredonda para 2 casas", () => {
    expect(round2(10.005)).toBe(10.01);
    expect(round2(D("10.999"))).toBe(11);
  });

  it("centavos ida e volta", () => {
    expect(toCents(10.5)).toBe(1050);
    expect(toCents(D("10.50"))).toBe(1050);
    expect(fromCents(1050)).toBe(10.5);
  });

  it("não acumula drift de ponto flutuante", () => {
    // 0.1 + 0.2 = 0.30000000000000004 em float; via centavos dá certo
    expect(sum([0.1, 0.2])).toBe(0.3);
    expect(sumMoney([D("0.1"), D("0.2")], (x) => x)).toBe(0.3);
  });
});

describe("sumMoney", () => {
  it("soma lista de objetos por selector (caso do dashboard)", () => {
    const txs = [
      { amount: D("100.00") },
      { amount: D("49.90") },
      { amount: D("0.10") },
    ];
    expect(sumMoney(txs, (t) => t.amount)).toBe(150);
  });

  it("lista vazia -> 0", () => {
    expect(sumMoney([], (x) => x)).toBe(0);
  });

  it("mistura de tipos (string do JSON + Decimal + number)", () => {
    expect(sumMoney(["10.50", D("5.25"), 4.25], (x) => x)).toBe(20);
  });
});

describe("splitInstallments (core-03)", () => {
  it("distribui centavos sem sumir/dobrar (100 em 3x)", () => {
    const parts = splitInstallments(100, 3);
    expect(parts).toEqual([33.34, 33.33, 33.33]);
    expect(sum(parts)).toBe(100); // soma bate com o total
  });

  it("divisão exata (300 em 3x)", () => {
    const parts = splitInstallments(300, 3);
    expect(parts).toEqual([100, 100, 100]);
    expect(sum(parts)).toBe(300);
  });

  it("resto de 2 centavos (10 em 4x)", () => {
    const parts = splitInstallments(10, 4);
    expect(parts).toEqual([2.5, 2.5, 2.5, 2.5]);
    expect(sum(parts)).toBe(10);
  });

  it("valor quebrado com resto (100.01 em 3x)", () => {
    const parts = splitInstallments(D("100.01"), 3);
    expect(sum(parts)).toBe(100.01); // invariante: soma == total
    expect(parts).toEqual([33.34, 33.34, 33.33]);
  });

  it("n <= 1 devolve o valor cheio", () => {
    expect(splitInstallments(100, 1)).toEqual([100]);
    expect(splitInstallments(D("99.99"), 0)).toEqual([99.99]);
  });
});

describe("serializeMoney (fronteira da API)", () => {
  it("converte os campos Decimal indicados para number", () => {
    const row = {
      id: "x",
      amount: D("10.50"),
      description: "café",
      balance: D("1000.00"),
    };
    const out = serializeMoney(row, ["amount", "balance"]);
    expect(out.amount).toBe(10.5);
    expect(out.balance).toBe(1000);
    expect(typeof out.amount).toBe("number");
    // campos não-monetários intactos
    expect(out.description).toBe("café");
    expect(out.id).toBe("x");
  });

  it("preserva null/undefined (nullability)", () => {
    const out = serializeMoney(
      { creditLimit: null, closingDay: undefined },
      ["creditLimit", "closingDay"],
    );
    expect(out.creditLimit).toBeNull();
    expect(out.closingDay).toBeUndefined();
  });
});

describe("percent", () => {
  it("progresso de meta correto (parte/total)", () => {
    expect(percent(D("250"), D("1000"))).toBe(25);
    expect(percent(50, 200)).toBe(25);
  });

  it("whole <= 0 -> 0 (sem divisão por zero)", () => {
    expect(percent(100, 0)).toBe(0);
    expect(percent(D("10"), D("0"))).toBe(0);
  });

  it("não faz clamp acima de 100 (pode ultrapassar a meta)", () => {
    expect(percent(150, 100)).toBe(150);
  });
});

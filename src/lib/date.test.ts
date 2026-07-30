import { describe, expect, it } from "vitest";
import { addMonths } from "./date";

const iso = (d: Date) => d.toISOString().slice(0, 10);

describe("addMonths", () => {
  it("caso normal", () => {
    expect(iso(addMonths(new Date("2026-01-15T12:00:00Z"), 1))).toBe("2026-02-15");
  });

  it("31/jan + 1 mês → 28/fev (não estoura para março)", () => {
    expect(iso(addMonths(new Date("2026-01-31T12:00:00Z"), 1))).toBe("2026-02-28");
  });

  it("31/jan + 1 mês em ano bissexto → 29/fev", () => {
    expect(iso(addMonths(new Date("2024-01-31T12:00:00Z"), 1))).toBe("2024-02-29");
  });

  it("vira o ano corretamente", () => {
    expect(iso(addMonths(new Date("2026-12-10T12:00:00Z"), 1))).toBe("2027-01-10");
  });

  it("múltiplos meses", () => {
    expect(iso(addMonths(new Date("2026-01-31T12:00:00Z"), 3))).toBe("2026-04-30");
  });
});

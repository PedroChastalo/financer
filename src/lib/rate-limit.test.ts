import { beforeEach, describe, expect, it } from "vitest";
import { __resetRateLimit, rateLimit } from "./rate-limit";

describe("rateLimit", () => {
  beforeEach(() => __resetRateLimit());

  it("permite até o limite e bloqueia o excedente", () => {
    const t0 = 1_000_000;
    expect(rateLimit("u1", 2, 60_000, t0).allowed).toBe(true);
    expect(rateLimit("u1", 2, 60_000, t0).allowed).toBe(true);
    const third = rateLimit("u1", 2, 60_000, t0);
    expect(third.allowed).toBe(false);
    expect(third.remaining).toBe(0);
  });

  it("libera novamente após a janela", () => {
    const t0 = 1_000_000;
    rateLimit("u2", 1, 60_000, t0);
    expect(rateLimit("u2", 1, 60_000, t0).allowed).toBe(false);
    // passada a janela
    expect(rateLimit("u2", 1, 60_000, t0 + 60_001).allowed).toBe(true);
  });

  it("chaves independentes não interferem", () => {
    const t0 = 1_000_000;
    rateLimit("a", 1, 60_000, t0);
    expect(rateLimit("b", 1, 60_000, t0).allowed).toBe(true);
  });
});

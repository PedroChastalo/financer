/**
 * Helpers monetários — fonte única de aritmética de dinheiro.
 *
 * PROBLEMA QUE ISTO RESOLVE (auditoria core-01):
 * Campos monetários vêm do Prisma como `Prisma.Decimal` (decimal.js), NÃO como number.
 * Em JS, `Decimal + number` chama `valueOf()` e retorna string → CONCATENAÇÃO:
 *   `0 + new Prisma.Decimal("10.50")` === "010.5"  (string!)
 *   `["10.50","5.25"].reduce((s,x)=>s+Number(x),0)` ok, mas somar Decimals cru quebra.
 * Toda soma de dinheiro deve passar por estes helpers, que convertem ANTES de somar
 * e operam em centavos inteiros para evitar drift de ponto flutuante.
 */

/** Valor monetário aceito: number, string (ex. vindo de JSON) ou Prisma.Decimal / decimal.js. */
export type Money = number | string | { toNumber: () => number } | null | undefined;

/** Converte com segurança qualquer valor "monetário" para number. Nunca retorna NaN. */
export function toNumber(value: Money): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const n = Number.parseFloat(value);
    return Number.isFinite(n) ? n : 0;
  }
  if (typeof value.toNumber === "function") {
    const n = value.toNumber();
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

/** Arredonda para 2 casas (moeda). */
export function round2(value: Money): number {
  return Math.round(toNumber(value) * 100) / 100;
}

/** Converte para centavos inteiros (base segura para aritmética de moeda). */
export function toCents(value: Money): number {
  return Math.round(toNumber(value) * 100);
}

/** Centavos inteiros de volta para um number com 2 casas. */
export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

/**
 * Soma uma lista de valores monetários com segurança.
 * Converte cada item para centavos ANTES de somar — nunca usa `+` cru sobre Decimal.
 */
export function sumMoney<T>(items: readonly T[], selector: (item: T) => Money): number {
  const totalCents = items.reduce((acc, item) => acc + toCents(selector(item)), 0);
  return fromCents(totalCents);
}

/** Açúcar para somar uma lista de valores monetários diretos. */
export function sum(values: readonly Money[]): number {
  return sumMoney(values, (v) => v);
}

/**
 * Divide um total em `n` parcelas em centavos inteiros, distribuindo o resto
 * nas primeiras parcelas — garante que a soma das parcelas === total (sem sumir centavo).
 * Ex.: splitInstallments(100, 3) => [33.34, 33.33, 33.33]  (soma 100.00)
 */
export function splitInstallments(total: Money, n: number): number[] {
  if (!Number.isInteger(n) || n <= 1) return [round2(total)];
  const totalCents = toCents(total);
  // Math.floor (não trunc) para a soma bater também com totais negativos.
  const base = Math.floor(totalCents / n);
  const remainder = totalCents - base * n; // 0..n-1
  return Array.from({ length: n }, (_, i) => fromCents(base + (i < remainder ? 1 : 0)));
}

/**
 * Percentual de `part` sobre `whole`, arredondado, seguro com Decimal.
 * Retorna 0 se whole <= 0. Não faz clamp (progresso pode passar de 100%).
 */
export function percent(part: Money, whole: Money): number {
  const w = toNumber(whole);
  if (w <= 0) return 0;
  return Math.round((toNumber(part) / w) * 100);
}

/**
 * Serializa campos monetários (Prisma.Decimal) de um registro para `number`,
 * na FRONTEIRA da API (core-01). Sem isso, `NextResponse.json` serializa Decimal
 * como string e o client re-soma `"0"+"10.5"` → NaN.
 */
export function serializeMoney<T extends Record<string, unknown>>(
  row: T,
  fields: readonly (keyof T)[],
): T {
  const out: Record<string, unknown> = { ...row };
  for (const f of fields) {
    const key = f as string;
    if (out[key] !== null && out[key] !== undefined) {
      out[key] = toNumber(out[key] as Money);
    }
  }
  return out as T;
}

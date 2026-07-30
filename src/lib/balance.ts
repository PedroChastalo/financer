/**
 * Regra única de saldo (auditoria core-05).
 *
 * Antes, a lógica "se não for cartão, soma/subtrai conforme INCOME/EXPENSE"
 * estava copiada em 5 rotas com comportamentos divergentes (POST debitava só
 * 1/N de uma parcela; DELETE/PATCH ignoravam CREDIT_CARD). Centralizar aqui
 * garante que toda mutação de saldo siga a MESMA regra.
 */
import { type Money, round2 } from "./money";

export type AccountType =
  | "CHECKING"
  | "SAVINGS"
  | "CREDIT_CARD"
  | "INVESTMENT"
  | "CASH";
export type TxType = "INCOME" | "EXPENSE";

/**
 * Delta que uma transação aplica no saldo da conta.
 * - Cartão de crédito NÃO afeta o saldo (a fatura é calculada à parte).
 * - INCOME soma, EXPENSE subtrai.
 */
export function balanceDelta(
  accountType: AccountType,
  txType: TxType,
  amount: Money,
): number {
  if (accountType === "CREDIT_CARD") return 0;
  const value = round2(amount);
  return txType === "INCOME" ? value : -value;
}

/**
 * Saldo correto de uma conta a partir das suas transações (fonte da verdade).
 * Usado para reconciliar após import ou quando o saldo denormalizado divergir.
 */
export function computeBalance(
  accountType: AccountType,
  transactions: readonly { type: TxType; amount: Money }[],
): number {
  const cents = transactions.reduce(
    (acc, t) => acc + Math.round(balanceDelta(accountType, t.type, t.amount) * 100),
    0,
  );
  return cents / 100;
}

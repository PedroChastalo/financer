import type { AccountType, TxType } from "@/lib/balance";

/** Tipo de conta Pluggy → tipo de conta do Financer. */
export function mapPluggyAccountType(
  pluggyType?: string,
  subtype?: string,
): AccountType {
  if (pluggyType === "CREDIT" || subtype === "CREDIT_CARD") return "CREDIT_CARD";
  if (subtype === "SAVINGS_ACCOUNT") return "SAVINGS";
  return "CHECKING";
}

/**
 * Tipo/sinal de uma transação Pluggy → INCOME/EXPENSE do Financer.
 * Pluggy: `type` DEBIT (saída) / CREDIT (entrada); quando ausente, usa o sinal.
 */
export function mapPluggyTxType(type?: string, amount?: number): TxType {
  if (type === "CREDIT") return "INCOME";
  if (type === "DEBIT") return "EXPENSE";
  return (amount ?? 0) >= 0 ? "INCOME" : "EXPENSE";
}

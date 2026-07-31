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
 * Tipo de uma transação Pluggy → INCOME/EXPENSE do Financer.
 * Pluggy: `type` DEBIT (saída) / CREDIT (entrada); sem type, usa o sinal.
 *
 * ⚠️ Cartão de crédito INVERTE: uma compra é CREDIT (credita a fatura = aumenta
 * a dívida), então CREDIT = despesa e DEBIT (pagamento da fatura) = entrada.
 */
export function mapPluggyTxType(
  accountType: AccountType,
  type?: string,
  amount?: number,
): TxType {
  const isCredit =
    type === "CREDIT" || (type == null ? (amount ?? 0) >= 0 : false);
  if (accountType === "CREDIT_CARD") {
    return isCredit ? "EXPENSE" : "INCOME";
  }
  return isCredit ? "INCOME" : "EXPENSE";
}

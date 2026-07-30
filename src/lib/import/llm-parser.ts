import { gemini, GEMINI_MODEL } from "@/lib/ai/gemini";
import type { ParsedTransaction } from "./nubank-parser";

const CATEGORIES = [
  "Transporte",
  "Alimentação",
  "Assinaturas",
  "Saúde",
  "Moradia",
  "Lazer",
  "Educação",
  "Salário",
  "Investimento",
  "Transferência",
  "Outros",
] as const;

const SYSTEM_PROMPT = `Você é um assistente especializado em extrair transações financeiras de extratos bancários e faturas de cartão de crédito em PDF (texto extraído).

REGRAS:
1. Extraia APENAS transações reais (compras, transferências, pagamentos, depósitos, etc.)
2. IGNORE completamente: cabeçalhos, rodapés, informações de limite, opções de parcelamento da fatura, textos legais, dados de contato, resumos, totais
3. Para cada transação, retorne:
   - date: data no formato YYYY-MM-DD
   - description: descrição limpa e concisa da transação (sem CPF, CNPJ, dados bancários, agência, conta)
   - amount: valor absoluto (sempre positivo, sem R$)
   - type: "INCOME" para recebimentos (transferências recebidas, PIX recebido, depósitos, resgates, estornos, cashback, salário, rendimento) ou "EXPENSE" para gastos
   - category: uma das categorias: ${CATEGORIES.join(", ")}
   - installment: se for parcela, no formato "2/12" (parcela atual / total). null se não for parcelado
   - installmentTotal: número total de parcelas (ex: 12). null se não for parcelado

4. Para faturas de cartão de crédito:
   - Identifique parcelas no formato "Parcela 2/12" ou "2/12" ou similar
   - O campo "Pagamento recebido" na fatura NÃO é uma transação, ignore
   - Transações de cartão são sempre EXPENSE (exceto estornos)

5. Para extratos de conta corrente:
   - "Transferência Recebida" = INCOME
   - "Transferência enviada" = EXPENSE
   - "Resgate RDB" = INCOME
   - "Aplicação RDB" = EXPENSE
   - "Pagamento de fatura" = EXPENSE

Retorne APENAS o JSON, sem markdown, sem explicação.`;

interface LLMTransaction {
  date: string;
  description: string;
  amount: number;
  type: "INCOME" | "EXPENSE";
  category: string;
  installment: string | null;
  installmentTotal: number | null;
}

interface LLMResponse {
  transactions: LLMTransaction[];
}

export async function parseWithLLM(
  text: string,
): Promise<ParsedTransaction[]> {
  if (!gemini) {
    throw new Error("Gemini não configurado. Defina GOOGLE_GEMINI_API_KEY no .env");
  }

  const response = await gemini.models.generateContent({
    model: GEMINI_MODEL,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `${SYSTEM_PROMPT}\n\nTexto extraído do PDF:\n\n${text}`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "object" as const,
        properties: {
          transactions: {
            type: "array" as const,
            items: {
              type: "object" as const,
              properties: {
                date: { type: "string" as const },
                description: { type: "string" as const },
                amount: { type: "number" as const },
                type: { type: "string" as const, enum: ["INCOME", "EXPENSE"] },
                category: {
                  type: "string" as const,
                  enum: [...CATEGORIES],
                },
                installment: { type: "string" as const, nullable: true },
                installmentTotal: { type: "number" as const, nullable: true },
              },
              required: [
                "date",
                "description",
                "amount",
                "type",
                "category",
              ],
            },
          },
        },
        required: ["transactions"],
      },
    },
  });

  const raw = response.text;
  if (!raw) {
    throw new Error("Resposta vazia do Gemini");
  }

  const parsed: LLMResponse = JSON.parse(raw);

  if (!parsed.transactions || !Array.isArray(parsed.transactions)) {
    throw new Error("Formato de resposta inválido do Gemini");
  }

  return parsed.transactions
    .filter(
      (t) =>
        t.amount > 0 &&
        /^\d{4}-\d{2}-\d{2}$/.test(t.date) &&
        Boolean(t.description),
    )
    .map((t) => ({
      date: t.date,
      description: t.description,
      amount: Math.abs(t.amount),
      type: t.type === "INCOME" ? "INCOME" : "EXPENSE",
      category: CATEGORIES.includes(t.category as (typeof CATEGORIES)[number])
        ? t.category
        : "Outros",
      installment: t.installment ?? undefined,
      installmentTotal: t.installmentTotal ?? undefined,
    }));
}

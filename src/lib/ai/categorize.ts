import { gemini, GEMINI_MODEL } from "./gemini";

/** Categorias canônicas usadas na categorização por IA. */
export const AI_CATEGORIES = [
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

/**
 * Categoriza um lote de descrições com o Gemini (BYOK: GOOGLE_GEMINI_API_KEY).
 * Uma única chamada para o lote inteiro (controla custo). Retorna null se o
 * Gemini não estiver configurado ou a resposta vier inconsistente — o chamador
 * então cai no fallback por palavra-chave.
 */
export async function categorizeWithLLM(
  descriptions: string[],
): Promise<string[] | null> {
  if (!gemini || descriptions.length === 0) return null;

  try {
    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              text:
                `Categorize cada descrição de transação bancária brasileira em UMA ` +
                `categoria da lista: ${AI_CATEGORIES.join(", ")}. ` +
                `Responda APENAS um array JSON de strings, na MESMA ordem e com o ` +
                `MESMO tamanho da entrada.\n\n${JSON.stringify(descriptions)}`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "array" as const,
          items: { type: "string" as const, enum: [...AI_CATEGORIES] },
        },
      },
    });

    const raw = response.text;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length !== descriptions.length) {
      return null;
    }
    return parsed.map((c) =>
      (AI_CATEGORIES as readonly string[]).includes(c) ? c : "Outros",
    );
  } catch (error) {
    console.warn("[categorize] Gemini falhou, usando fallback:", error);
    return null;
  }
}

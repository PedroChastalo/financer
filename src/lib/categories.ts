export const DEFAULT_CATEGORIES = {
  EXPENSE: [
    "Alimentação",
    "Transporte",
    "Moradia",
    "Saúde",
    "Lazer",
    "Educação",
    "Assinaturas",
    "Vestuário",
    "Outros",
  ],
  INCOME: [
    "Salário",
    "Freelance",
    "Investimentos",
    "Outros",
  ],
} as const;

export function getAllCategories(
  type?: "INCOME" | "EXPENSE",
  custom: { name: string; type: string }[] = [],
) {
  const customNames = new Set(custom.map((c) => c.name));

  if (type) {
    const defaults = DEFAULT_CATEGORIES[type].filter((c) => !customNames.has(c));
    const customOfType = custom.filter((c) => c.type === type).map((c) => c.name);
    return [...customOfType, ...defaults];
  }

  const allCustom = custom.map((c) => c.name);
  const allDefaults = [
    ...DEFAULT_CATEGORIES.EXPENSE,
    ...DEFAULT_CATEGORIES.INCOME,
  ].filter((c) => !customNames.has(c));

  return [...new Set([...allCustom, ...allDefaults])];
}

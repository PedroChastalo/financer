const categoryRules: { keywords: string[]; category: string }[] = [
  {
    keywords: ["uber", "99", "cabify", "bolt", "indriver", "estacionamento", "combustível", "gasolina", "etanol", "posto", "shell", "ipiranga", "pedágio"],
    category: "Transporte",
  },
  {
    keywords: ["ifood", "rappi", "restaurante", "lanchonete", "padaria", "mercado", "supermercado", "açougue", "hortifruti", "mcdonald", "burger", "pizza", "sushi", "café", "starbucks", "subway", "kfc", "outback", "madero", "spoleto", "giraffas", "habib"],
    category: "Alimentação",
  },
  {
    keywords: ["netflix", "spotify", "disney", "amazon prime", "hbo", "apple", "google play", "youtube premium", "deezer", "globoplay", "paramount", "crunchyroll", "xbox", "playstation", "steam", "twitch"],
    category: "Assinaturas",
  },
  {
    keywords: ["farmácia", "drogasil", "drogaria", "droga raia", "pague menos", "hospital", "clínica", "médico", "dentista", "laboratório", "exame", "consulta", "unimed", "amil", "sulamerica", "hapvida"],
    category: "Saúde",
  },
  {
    keywords: ["aluguel", "condomínio", "energia", "enel", "cemig", "cpfl", "água", "sabesp", "copasa", "gás", "comgás", "internet", "vivo", "claro", "tim", "oi", "net"],
    category: "Moradia",
  },
  {
    keywords: ["cinema", "teatro", "show", "ingresso", "parque", "viagem", "hotel", "airbnb", "booking", "decolar", "latam", "gol", "azul"],
    category: "Lazer",
  },
  {
    keywords: ["escola", "faculdade", "universidade", "curso", "udemy", "alura", "rocketseat", "livro", "livraria", "saraiva", "amazon"],
    category: "Educação",
  },
  {
    keywords: ["salário", "pagamento", "transferência recebida", "pix recebido", "depósito", "rendimento", "dividendo", "juros"],
    category: "Salário",
  },
];

export function matchCategory(description: string): string {
  const lower = description.toLowerCase();

  for (const rule of categoryRules) {
    for (const keyword of rule.keywords) {
      if (lower.includes(keyword)) {
        return rule.category;
      }
    }
  }

  return "Outros";
}

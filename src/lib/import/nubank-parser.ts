import { matchCategory } from "./category-matcher";

export interface ParsedTransaction {
  date: string;
  description: string;
  amount: number;
  type: "INCOME" | "EXPENSE";
  category: string;
  installment?: string;
  installmentTotal?: number;
}

const MONTH_MAP: Record<string, string> = {
  JANEIRO: "01",
  FEVEREIRO: "02",
  MARÇO: "03",
  MARCO: "03",
  ABRIL: "04",
  MAIO: "05",
  JUNHO: "06",
  JULHO: "07",
  AGOSTO: "08",
  SETEMBRO: "09",
  OUTUBRO: "10",
  NOVEMBRO: "11",
  DEZEMBRO: "12",
  JAN: "01",
  FEV: "02",
  MAR: "03",
  ABR: "04",
  MAI: "05",
  JUN: "06",
  JUL: "07",
  AGO: "08",
  SET: "09",
  OUT: "10",
  NOV: "11",
  DEZ: "12",
};

function monthToNumber(m: string): string | null {
  return MONTH_MAP[m.toUpperCase()] ?? null;
}

function parseAmount(raw: string): number {
  const cleaned = raw
    .replace(/\s/g, "")
    .replace("R$", "")
    .replace(/\./g, "")
    .replace(",", ".");
  return Math.abs(Number.parseFloat(cleaned));
}

// Flag `m` (multiline): `^`/`$` casam por linha. Sem ela, `.test(textoInteiro)`
// nunca encontrava o cabeçalho de data e roteava tudo para o parser errado.
const DATE_HEADER_REGEX =
  /^(\d{1,2})\s+(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s+(\d{4})$/im;

const SKIP_PATTERNS = [
  /^total de entradas/i,
  /^total de saídas/i,
  /^total de sa[ií]das/i,
  /^saldo/i,
  /^rendimento/i,
  /^valores em r\$/i,
  /^movimentações/i,
  /^tem alguma d[uú]vida/i,
  /^caso a solu[cç][aã]o/i,
  /^extrato gerado/i,
  /^\d+ de \d+$/,
  /CPFAg[eê]nciaConta/i,
  /^a \d{2} de/i,
  /^\d{5,}-\d$/,
];

const INCOME_PATTERNS = [
  "transferência recebida",
  "transferencia recebida",
  "transferência recebida pelo pix",
  "recebida pelo pix",
  "recebido pelo pix",
  "pix recebido",
  "depósito",
  "deposito",
  "resgate rdb",
  "resgate",
  "estorno",
  "cashback",
  "rendimento",
  "salário",
  "salario",
];

function isIncome(desc: string): boolean {
  const lower = desc.toLowerCase();
  return INCOME_PATTERNS.some((p) => lower.includes(p));
}

function shouldSkip(line: string): boolean {
  return SKIP_PATTERNS.some((p) => p.test(line));
}

function cleanDescription(desc: string): string {
  let cleaned = desc
    .replace(/\s*-\s*•••[\s\S]*$/, "")
    .replace(/\s*-\s*\d{2}\.\d{3}\.\d{3}[\s\S]*$/, "")
    .replace(/\s*-\s*\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}[\s\S]*$/, "")
    .replace(
      /\s*-\s*(BCO|NU|COOP|BANCO|ITAÚ|BRADESCO|SANTANDER|CAIXA)[\s\S]*$/i,
      "",
    )
    .replace(/\s*(Ag[eê]ncia|Conta):?\s*[\s\S]*$/i, "")
    .replace(/\s*PAGAMENTOS\s*-\s*IP[\s\S]*$/i, "")
    .replace(/\s*\/\d{4}-\d{2}[\s\S]*$/, "")
    .trim();

  const dashIdx = cleaned.indexOf(" - ");
  if (dashIdx > 0) {
    const afterDash = cleaned.substring(dashIdx + 3);
    if (/^\d|^•|^[A-Z]{2,}\s/.test(afterDash)) {
      cleaned = cleaned.substring(0, dashIdx);
    }
  }

  return cleaned || desc.trim();
}

const VALUE_REGEX = /^[\d]{1,3}(?:\.?\d{3})*,\d{2}$/;

const DESC_WITH_VALUE_REGEX = /^(.+?)([\d]{1,3}(?:\.?\d{3})*,\d{2})$/;

const CREDIT_CARD_LINE_REGEX =
  /^(\d{1,2})\s+(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s+(.+?)\s+([\d]{1,3}(?:\.?\d{3})*,\d{2})$/i;

function inferYear(text: string): number {
  const m = text.match(/DE\s+(\d{4})/);
  if (m) return Number.parseInt(m[1]);
  const m2 = text.match(/20\d{2}/);
  if (m2) return Number.parseInt(m2[0]);
  return new Date().getFullYear();
}

function parseContaCorrente(text: string): ParsedTransaction[] {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const year = inferYear(text);
  const transactions: ParsedTransaction[] = [];
  let currentDate = "";
  let pendingDesc = "";

  function flushPending(amount: number) {
    if (!pendingDesc || !currentDate) return;
    if (Number.isNaN(amount) || amount === 0) {
      pendingDesc = "";
      return;
    }
    const rawDesc = pendingDesc.trim();
    if (rawDesc.length < 2 || shouldSkip(rawDesc)) {
      pendingDesc = "";
      return;
    }
    const type = isIncome(rawDesc) ? "INCOME" : "EXPENSE";
    const desc = cleanDescription(rawDesc);

    transactions.push({
      date: currentDate,
      description: desc,
      amount,
      type,
      category: matchCategory(desc),
    });
    pendingDesc = "";
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const dateMatch = line.match(DATE_HEADER_REGEX);
    if (dateMatch) {
      pendingDesc = "";
      const day = dateMatch[1].padStart(2, "0");
      const month = monthToNumber(dateMatch[2]);
      if (month) {
        currentDate = `${dateMatch[3]}-${month}-${day}`;
      }
      continue;
    }

    if (!currentDate) continue;
    if (shouldSkip(line)) continue;

    if (VALUE_REGEX.test(line)) {
      if (pendingDesc) {
        flushPending(parseAmount(line));
      }
      continue;
    }

    const descValueMatch = line.match(DESC_WITH_VALUE_REGEX);
    if (descValueMatch) {
      if (pendingDesc) pendingDesc = "";
      const rawDesc = descValueMatch[1].trim();
      const amount = parseAmount(descValueMatch[2]);
      if (
        rawDesc.length >= 2 &&
        !Number.isNaN(amount) &&
        amount > 0 &&
        !shouldSkip(rawDesc)
      ) {
        const type = isIncome(rawDesc) ? "INCOME" : "EXPENSE";
        const desc = cleanDescription(rawDesc);
        transactions.push({
          date: currentDate,
          description: desc,
          amount,
          type,
          category: matchCategory(desc),
        });
      }
      continue;
    }

    if (pendingDesc) {
      pendingDesc += " " + line;
    } else {
      pendingDesc = line;
    }
  }

  return transactions;
}

function parseFaturaCartao(text: string): ParsedTransaction[] {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const year = inferYear(text);
  const transactions: ParsedTransaction[] = [];

  for (const line of lines) {
    if (shouldSkip(line)) continue;

    const match = line.match(CREDIT_CARD_LINE_REGEX);
    if (match) {
      const day = match[1].padStart(2, "0");
      const month = monthToNumber(match[2]);
      if (!month) continue;
      const desc = match[3].trim();
      const amount = parseAmount(match[4]);
      if (Number.isNaN(amount) || amount === 0) continue;

      transactions.push({
        date: `${year}-${month}-${day}`,
        description: desc,
        amount,
        type: "EXPENSE",
        category: matchCategory(desc),
      });
      continue;
    }

    const descValueMatch = line.match(DESC_WITH_VALUE_REGEX);
    if (descValueMatch) {
      const desc = descValueMatch[1].trim();
      const amount = parseAmount(descValueMatch[2]);
      if (desc.length < 3 || Number.isNaN(amount) || amount === 0) continue;
      if (/^\d/.test(desc)) continue;

      transactions.push({
        date: "",
        description: desc,
        amount,
        type: "EXPENSE",
        category: matchCategory(desc),
      });
    }
  }

  return transactions;
}

export function parseNubankText(text: string): ParsedTransaction[] {
  const hasDateHeaders = DATE_HEADER_REGEX.test(text);

  if (hasDateHeaders) {
    return parseContaCorrente(text);
  }

  return parseFaturaCartao(text);
}

import { auth } from "@/lib/auth";
import { parseWithLLM } from "@/lib/import/llm-parser";
import { parseNubankText } from "@/lib/import/nubank-parser";
import { rateLimit } from "@/lib/rate-limit";
import { type NextRequest, NextResponse } from "next/server";
// @ts-expect-error pdf-parse v1 has no types
import pdfParse from "pdf-parse/lib/pdf-parse.js";

export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    // sec: limita importações (chamam o Gemini, que é pago por token).
    const rl = rateLimit(`import:${session.user.id}`, 15, 60 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Muitas importações em pouco tempo. Tente novamente mais tarde." },
        { status: 429 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "Nenhum arquivo enviado" },
        { status: 400 },
      );
    }

    if (file.type !== "application/pdf") {
      return NextResponse.json(
        { error: "O arquivo deve ser um PDF" },
        { status: 400 },
      );
    }

    // sec: teto de tamanho (Route Handlers não têm o limite de body do Pages Router).
    const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB
    if (file.size > MAX_PDF_BYTES) {
      return NextResponse.json(
        { error: "PDF muito grande (máximo 5 MB)" },
        { status: 413 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const result = await pdfParse(buffer);
    // Trunca antes de mandar ao LLM (controla custo de tokens do Gemini).
    const text: string = (result.text as string).slice(0, 200_000);

    let transactions;
    let parser: "llm" | "regex" = "llm";

    try {
      transactions = await parseWithLLM(text);
      console.log(`[import] LLM parser: ${transactions.length} transações`);
    } catch (llmError) {
      console.warn("[import] LLM falhou, usando parser regex:", llmError);
      parser = "regex";
      transactions = parseNubankText(text);
    }

    if (transactions.length === 0) {
      return NextResponse.json(
        {
          error:
            "Nenhuma transação encontrada no extrato. Verifique se o PDF é um extrato Nubank válido.",
        },
        { status: 422 },
      );
    }

    return NextResponse.json({
      transactions,
      meta: {
        totalFound: transactions.length,
        income: transactions.filter((t) => t.type === "INCOME").length,
        expense: transactions.filter((t) => t.type === "EXPENSE").length,
        parser,
      },
    });
  } catch (error) {
    console.error("Erro ao processar extrato:", error);
    return NextResponse.json(
      { error: "Erro ao processar o extrato PDF" },
      { status: 500 },
    );
  }
}

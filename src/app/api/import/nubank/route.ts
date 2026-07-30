import { auth } from "@/lib/auth";
import { parseWithLLM } from "@/lib/import/llm-parser";
import { parseNubankText } from "@/lib/import/nubank-parser";
import { type NextRequest, NextResponse } from "next/server";
// @ts-expect-error pdf-parse v1 has no types
import pdfParse from "pdf-parse/lib/pdf-parse.js";

export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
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

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const result = await pdfParse(buffer);
    const text: string = result.text;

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

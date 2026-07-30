import { processDueRecurrings } from "@/lib/recurring/process";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  // sec-01: endpoint de cron — exige segredo, nunca sessão de usuário.
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  try {
    // core-04: fonte única, idempotente (claim atômico) — sem duplicar lançamento.
    const processed = await processDueRecurrings();
    return NextResponse.json({ processed });
  } catch (error) {
    console.error("Erro ao processar recorrências:", error);
    return NextResponse.json(
      { error: "Erro ao processar recorrências" },
      { status: 500 },
    );
  }
}

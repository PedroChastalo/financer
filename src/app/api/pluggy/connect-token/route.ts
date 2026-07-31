import { auth } from "@/lib/auth";
import { getPluggyClient, isPluggyConfigured } from "@/lib/pluggy/client";
import { type NextRequest, NextResponse } from "next/server";

/** Gera o token efêmero para o widget Pluggy Connect (frontend). */
export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  if (!isPluggyConfigured()) {
    return NextResponse.json(
      { error: "Open Finance não configurado (defina PLUGGY_CLIENT_ID/SECRET)." },
      { status: 503 },
    );
  }

  try {
    const client = getPluggyClient();
    // clientUserId: vincula a conexão ao usuário logado; avoidDuplicates evita
    // conectar o mesmo banco duas vezes. (options é o 2º arg nesta versão do SDK.)
    const token = await client.createConnectToken(undefined, {
      clientUserId: session.user.id,
      avoidDuplicates: true,
    });
    return NextResponse.json({ accessToken: token.accessToken });
  } catch (error) {
    console.error("Erro ao criar connect token:", error);
    return NextResponse.json(
      { error: "Erro ao conectar ao Open Finance" },
      { status: 500 },
    );
  }
}

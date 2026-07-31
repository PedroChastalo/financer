import { auth } from "@/lib/auth";
import { syncAllPluggyAccounts } from "@/lib/pluggy/sync";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Sincroniza as contas Pluggy vinculadas. Aceita dois chamadores:
 * - Usuário logado (sincroniza só as contas dele).
 * - Cron (header Authorization: Bearer $CRON_SECRET) → sincroniza todas.
 */
export async function POST(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  const isCron = Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`;

  let userId: string | undefined;
  if (!isCron) {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }
    userId = session.user.id;
  }

  try {
    const results = await syncAllPluggyAccounts(userId);
    const created = results.reduce((s, r) => s + r.created, 0);
    return NextResponse.json({ accounts: results.length, created, results });
  } catch (error) {
    console.error("Erro ao sincronizar Pluggy:", error);
    return NextResponse.json(
      { error: "Erro ao sincronizar com o Open Finance" },
      { status: 500 },
    );
  }
}

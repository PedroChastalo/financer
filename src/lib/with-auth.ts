import { auth } from "@/lib/auth";
import { type NextRequest, NextResponse } from "next/server";

type AuthHandler = (
  request: NextRequest,
  context: { userId: string; params?: Record<string, string> },
) => Promise<NextResponse>;

export function withAuth(handler: AuthHandler) {
  return async (request: NextRequest, ctx?: { params?: Promise<Record<string, string>> }) => {
    try {
      const session = await auth.api.getSession({ headers: request.headers });

      if (!session?.user) {
        return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
      }

      const params = ctx?.params ? await ctx.params : undefined;

      return handler(request, { userId: session.user.id, params });
    } catch (error) {
      console.error("Erro na autenticação:", error);
      return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
  };
}

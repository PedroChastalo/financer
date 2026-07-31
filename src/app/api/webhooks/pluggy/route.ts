import { syncPluggyItem } from "@/lib/pluggy/sync";
import { after, type NextRequest, NextResponse } from "next/server";

/**
 * Webhook da Pluggy (Open Finance). Notifica em tempo real quando um item é
 * criado/atualizado/falha. Só faz sentido em produção (URL pública HTTPS).
 *
 * Segurança: registre a URL com ?secret=<PLUGGY_WEBHOOK_SECRET>. POSTs sem o
 * segredo correto são rejeitados (o endpoint dispara sync — não pode ser aberto).
 *
 * Responde 2xx imediatamente (regra Pluggy: <5s) e sincroniza em `after()`.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.PLUGGY_WEBHOOK_SECRET;
  const provided = new URL(request.url).searchParams.get("secret");
  if (!secret || provided !== secret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let event: { event?: string; itemId?: string; eventId?: string };
  try {
    event = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }

  const { event: type, itemId } = event;

  if (itemId && (type === "item/updated" || type === "item/created")) {
    after(async () => {
      try {
        await syncPluggyItem(itemId);
      } catch (e) {
        console.error("[pluggy webhook] sync falhou:", e);
      }
    });
  } else if (type === "item/error") {
    console.warn("[pluggy webhook] item/error:", itemId, event);
  }

  return NextResponse.json({ received: true });
}

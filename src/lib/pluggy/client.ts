import { PluggyClient } from "pluggy-sdk";

/**
 * Cliente Pluggy (Open Finance Brasil). Credenciais de DEV vêm do Meu Pluggy
 * (dashboard.pluggy.ai) e ficam SÓ no servidor. Uso pessoal = grátis.
 */
let cached: PluggyClient | null = null;

export function getPluggyClient(): PluggyClient {
  const clientId = process.env.PLUGGY_CLIENT_ID;
  const clientSecret = process.env.PLUGGY_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error(
      "Pluggy não configurado: defina PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET.",
    );
  }
  if (!cached) {
    cached = new PluggyClient({ clientId, clientSecret });
  }
  return cached;
}

export function isPluggyConfigured(): boolean {
  return Boolean(process.env.PLUGGY_CLIENT_ID && process.env.PLUGGY_CLIENT_SECRET);
}

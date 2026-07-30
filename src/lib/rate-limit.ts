/**
 * Rate limiter em memória (janela fixa por chave).
 *
 * Suficiente para uma única instância / uso pessoal. NÃO é distribuído: em
 * múltiplas instâncias (serverless com N réplicas), migrar para Redis
 * (o `.env` já expõe REDIS_HOST). O `now` é injetável para testes.
 */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now(),
): RateLimitResult {
  const bucket = buckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, resetAt };
  }

  if (bucket.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: bucket.resetAt };
  }

  bucket.count += 1;
  return { allowed: true, remaining: limit - bucket.count, resetAt: bucket.resetAt };
}

/** Só para testes: limpa o estado. */
export function __resetRateLimit(): void {
  buckets.clear();
}

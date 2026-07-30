// fetcher do SWR — lança em respostas não-OK para o `error` do useSWR ser
// populado (senão `data` vira `{ error: ... }` e quebra `.filter`/`.map` no client).
export const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error ?? `Erro ${res.status} ao buscar ${url}`);
  }
  return res.json();
};

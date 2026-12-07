import type { HttpFn } from '@chollometro/core';

/** HttpFn con el fetch de Node (para GitHub Actions). */
export const httpNode: HttpFn = async (p) => {
  const r = await fetch(p.url, {
    method: p.method ?? 'GET',
    headers: p.headers,
    body: p.body,
    redirect: 'follow',
    signal: AbortSignal.timeout(p.timeoutMs ?? 10000),
  });
  const headers: Record<string, string> = {};
  r.headers.forEach((v, k) => (headers[k] = v));
  return { status: r.status, headers, body: await r.text(), url: r.url };
};

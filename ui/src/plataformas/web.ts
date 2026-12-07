import type { HttpFn } from '@chollometro/core';
import { PLAN_SERVIDOR } from '@chollometro/core';
import type { Plataforma } from './tipos';

/** Navegador normal (solo para desarrollo): el fetch del navegador choca con CORS en casi todas las fuentes. */
const http: HttpFn = async (p) => {
  const r = await fetch(p.url, { method: p.method ?? 'GET', headers: p.headers, body: p.body, signal: AbortSignal.timeout(p.timeoutMs ?? 10000) });
  const headers: Record<string, string> = {};
  r.headers.forEach((v, k) => (headers[k] = v));
  return { status: r.status, headers, body: await r.text(), url: r.url };
};

export const web: Plataforma = {
  nombre: 'Navegador web (desarrollo; CORS bloquea casi todo)',
  http,
  plan: PLAN_SERVIDOR,
  abrir: (url) => window.open(url, '_blank'),
  leer: async (k) => localStorage.getItem(k),
  escribir: async (k, v) => localStorage.setItem(k, v),
};

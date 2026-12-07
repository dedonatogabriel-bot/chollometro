import type { Aviso, HttpFn } from '@chollometro/core';

/** Publica un aviso en ntfy.sh (gratis, sin cuenta): el tema es un texto secreto que solo conoce Gabi. */
export async function enviarNtfy(http: HttpFn, tema: string, a: Pick<Aviso, 'titulo' | 'cuerpo'> & { url?: string; urgente?: boolean; etiquetas?: string[] }) {
  const r = await http({
    url: 'https://ntfy.sh/',
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ topic: tema, title: a.titulo, message: a.cuerpo, click: a.url, priority: a.urgente ? 4 : 3, tags: a.etiquetas }),
    timeoutMs: 15000,
  });
  if (r.status >= 300) throw new Error(`ntfy respondió HTTP ${r.status}`);
}

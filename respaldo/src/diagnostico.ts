/**
 * Diagnóstico de fuentes desde GitHub Actions (servidores en EE. UU.).
 * Escribe la tabla en el resumen del job y guarda las respuestas crudas en salida/ para
 * convertirlas en casos grabados de los tests de contrato.
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { diagnosticar, informeMarkdown, type HttpFn } from '@chollometro/core';
import { httpNode } from './http-node';

const salida = join(process.cwd(), 'salida');
mkdirSync(salida, { recursive: true });

let n = 0;
const ultimos = new Map<string, string>();
const http: HttpFn = async (p) => {
  const r = await httpNode(p);
  const host = new URL(p.url).hostname.replace(/^www\./, '');
  const ext = (r.headers['content-type'] ?? '').includes('json') ? 'json' : 'html';
  ultimos.set(host, `HTTP ${r.status} · ${r.body.slice(0, 600).replace(/\s+/g, ' ')}`);
  // No guardamos respuestas de autenticación (tokens).
  if (!p.url.includes('oauth2')) writeFileSync(join(salida, `${String(++n).padStart(2, '0')}-${host}-${r.status}.${ext}`), r.body);
  return r;
};

const consulta = process.env.CONSULTA || 'iphone 13';
const inf = await diagnosticar(
  {
    http,
    claves: { ebayClientId: process.env.EBAY_CLIENT_ID, ebayClientSecret: process.env.EBAY_CLIENT_SECRET },
  },
  { entorno: 'GitHub Actions (servidor, EE. UU.)', consulta, alLlegar: (f) => console.log(`${f.ok ? 'OK ' : 'ERR'} ${f.fuente}/${f.metodo} ${f.ms} ms ${f.resultados} ${f.error ?? ''}`) },
);
for (const f of inf.filas.filter((x) => !x.ok)) {
  for (const [host, cuerpo] of ultimos) if (host.includes(f.fuente)) console.log(`\n[${f.fuente}] inicio de la respuesta: ${cuerpo}`);
}
const md = informeMarkdown(inf);
console.log('\n' + md);
writeFileSync(join(salida, 'informe.json'), JSON.stringify(inf, null, 2));
writeFileSync(join(salida, 'informe.md'), md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
// Falla el job si Wallapop (la fuente de servidor más fiable) deja de responder: así me entero.
const w = inf.filas.find((f) => f.fuente === 'wallapop');
if (process.env.EXIGIR_WALLAPOP === '1' && !w?.ok) process.exit(1);

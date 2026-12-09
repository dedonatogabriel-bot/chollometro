/**
 * Prueba real de eBay (API Browse) desde GitHub Actions: comprueba que los secretos existen,
 * que eBay da un token y que la búsqueda devuelve anuncios. Nunca imprime las claves.
 */
import { appendFileSync } from 'node:fs';
import { ebay, type HttpFn } from '@chollometro/core';
import { clavesEbayEntorno } from './claves';
import { httpNode } from './http-node';

const consulta = process.env.CONSULTA || 'iphone 13';
const claves = clavesEbayEntorno();
const lineas: string[] = [];
const log = (s: string) => { console.log(s); lineas.push(s); };

log(`## Prueba de eBay · «${consulta}»`);
log(`- Secreto App ID: ${claves.ebayClientId ? `presente (${claves.ebayClientId.length} caracteres)` : 'FALTA'}`);
log(`- Secreto Cert ID: ${claves.ebayClientSecret ? `presente (${claves.ebayClientSecret.length} caracteres)` : 'FALTA'}`);

let ultima = '';
const http: HttpFn = async (p) => {
  const r = await httpNode(p);
  const paso = p.url.includes('oauth2') ? 'token' : 'búsqueda';
  log(`- ${paso}: HTTP ${r.status}`);
  // El cuerpo del token contiene el token: no se imprime.
  if (paso === 'búsqueda') ultima = r.body.slice(0, 500).replace(/\s+/g, ' ');
  else if (r.status >= 400) ultima = r.body.slice(0, 300).replace(/\s+/g, ' ');
  return r;
};

const res = await ebay.buscar(consulta, {}, { http, claves });
if (res.ok) {
  log(`\n**FUNCIONA** ✅ ${res.anuncios.length} anuncios (total en eBay: ${res.total ?? '?'}) en ${res.ms} ms\n`);
  for (const a of res.anuncios.slice(0, 5)) log(`- ${a.precio} €${a.envio ? ` + ${a.envio} € envío` : ''} · ${a.titulo} · ${a.url}`);
} else {
  log(`\n**NO FUNCIONA** ❌ ${res.error ?? 'error desconocido'}`);
  if (ultima) log(`\nRespuesta de eBay: \`${ultima}\``);
}
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lineas.join('\n') + '\n');
if (!res.ok) process.exit(1);

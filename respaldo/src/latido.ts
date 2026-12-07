/** Latido semanal: dice que el respaldo sigue vivo y qué fuentes responden desde servidor. */
import { CLAVE_GUARDADAS, CLAVE_SYNC, diagnosticar, leerEstado, nombreFuente, sincronizarAlmacen } from '@chollometro/core';
import { httpNode } from './http-node';
import { enviarNtfy } from './ntfy';

const token = process.env.DATOS_TOKEN;
const tema = process.env.NTFY_TOPIC;
const kv = new Map<string, string>(token ? [[CLAVE_SYNC, JSON.stringify({ token })]] : []);
const almacen = { leer: (k: string) => kv.get(k) ?? null, escribir: (k: string, v: string) => void kv.set(k, v) };

const sync = token ? await sincronizarAlmacen(almacen, httpNode) : undefined;
const busquedas = leerEstado(kv.get(CLAVE_GUARDADAS)).busquedas.filter((b) => b.activa).length;
const inf = await diagnosticar({ http: httpNode, claves: { ebayClientId: process.env.EBAY_CLIENT_ID, ebayClientSecret: process.env.EBAY_CLIENT_SECRET } }, { entorno: 'GitHub Actions', consulta: 'iphone 13' });
const ok = [...new Set(inf.filas.filter((f) => f.ok).map((f) => nombreFuente(f.fuente)))];
const texto = [
  `Respaldo en marcha. ${busquedas} búsquedas activas.`,
  sync ? (sync.error ? `⚠ Sincronización con error: ${sync.error}` : 'Sincronización con el repo privado: bien.') : '⚠ Falta DATOS_TOKEN: el respaldo no revisa nada.',
  `Desde servidor responden: ${ok.join(', ') || 'ninguna'}.`,
].join('\n');
console.log(texto);
const mal = !token || !!sync?.error;
if (tema) await enviarNtfy(httpNode, tema, { titulo: mal ? 'Chollómetro: el respaldo necesita atención' : 'Chollómetro sigue vivo', cuerpo: texto, urgente: mal, etiquetas: [mal ? 'warning' : 'white_check_mark'] });
if (mal) process.exitCode = 1;

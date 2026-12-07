/**
 * Respaldo en GitHub Actions: revisa las búsquedas guardadas cada hora aunque el móvil y el PC estén apagados.
 * Lee/escribe datos.json del repo privado (el mismo que sincronizan las apps), así no repite avisos ya enviados.
 * Solo funcionan desde servidor las fuentes que la Fase 0 marcó como válidas (Wallapop, Vinted, eBay con claves).
 */
import { CLAVE_GUARDADAS, CLAVE_SYNC, fusionarRevisiones, leerEstado, PLAN_SERVIDOR, revisarTodas, sincronizarAlmacen } from '@chollometro/core';
import { httpNode } from './http-node';
import { enviarNtfy } from './ntfy';

const token = process.env.DATOS_TOKEN;
const tema = process.env.NTFY_TOPIC;
if (!token) {
  console.log('Falta el secreto DATOS_TOKEN: no hay nada que revisar (ver README, Fase 5).');
  process.exit(0);
}

const kv = new Map<string, string>([[CLAVE_SYNC, JSON.stringify({ token })]]);
const almacen = { leer: (k: string) => kv.get(k) ?? null, escribir: (k: string, v: string) => void kv.set(k, v) };

const fallo = (r: { error?: string }, que: string) => {
  if (r.error) {
    console.error(`${que}: ${r.error}`);
    process.exitCode = 1;
  }
  return !r.error;
};

if (fallo(await sincronizarAlmacen(almacen, httpNode), 'Sincronizar (bajada)')) {
  const estado = leerEstado(kv.get(CLAVE_GUARDADAS));
  console.log(`${estado.busquedas.filter((b) => b.activa).length} búsquedas activas`);
  const claves = { ebayClientId: process.env.EBAY_CLIENT_ID || undefined, ebayClientSecret: process.env.EBAY_CLIENT_SECRET || undefined };
  const r = await revisarTodas(estado, { http: httpNode, claves }, { plan: PLAN_SERVIDOR, entorno: 'servidor', metodos: ['http'], pausaMs: 2500, origen: 'servidor' });
  kv.set(CLAVE_GUARDADAS, JSON.stringify(fusionarRevisiones(leerEstado(kv.get(CLAVE_GUARDADAS)), r.estado)));
  console.log(`Revisadas ${r.revisadas}; avisos: ${r.avisos.length}`);
  // Primero se sube (marca lo avisado) y después se avisa: si falla la subida no se manda nada y se reintenta en la hora siguiente.
  if (fallo(await sincronizarAlmacen(almacen, httpNode), 'Sincronizar (subida)')) {
    for (const a of r.avisos) {
      console.log(`AVISO: ${a.titulo} — ${a.cuerpo}`);
      if (tema) await enviarNtfy(httpNode, tema, { titulo: a.titulo, cuerpo: a.cuerpo, url: a.url, urgente: a.tipo === 'chollos', etiquetas: [a.tipo === 'chollos' ? 'moneybag' : 'warning'] });
      else console.log('(sin NTFY_TOPIC: aviso solo en el registro)');
    }
  }
}

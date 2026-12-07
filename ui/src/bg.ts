/*
 * Revisión en segundo plano en Android. Lo carga RevisionWorker (Java) en un WebView sin pantalla.
 * Usa el mismo núcleo que la app, pero la red, el almacén y los avisos los hace el lado nativo (`Nativo`).
 * Se compila aparte como un solo archivo (vite.bg.config.ts → dist/bg.js).
 */
import { CLAVE_CLAVES, CLAVE_GUARDADAS, fusionarRevisiones, leerEstado, PLAN_ANDROID, revisarTodas, sincronizarAlmacen } from '@chollometro/core';
import type { Contexto, HttpFn } from '@chollometro/core';

interface NativoJava {
  http(id: number, peticion: string): void;
  leer(clave: string): string | null;
  escribir(clave: string, valor: string): void;
  notificar(aviso: string): void;
  registrar(texto: string): void;
  terminar(): void;
}
declare const Nativo: NativoJava;
const w = window as unknown as { __http: (id: number, respuesta: string) => void };

const pendientes = new Map<number, { ok: (r: never) => void; ko: (e: Error) => void }>();
let n = 0;
w.__http = (id, respuesta) => {
  const p = pendientes.get(id);
  pendientes.delete(id);
  const r = JSON.parse(respuesta) as { error?: string };
  if (r.error) p?.ko(new Error(r.error));
  else p?.ok(r as never);
};
const http: HttpFn = (peticion) =>
  new Promise((ok, ko) => {
    const id = ++n;
    pendientes.set(id, { ok, ko });
    Nativo.http(id, JSON.stringify(peticion));
  });

void (async () => {
  try {
    const almacen = { leer: (k: string) => Nativo.leer(k), escribir: (k: string, v: string) => Nativo.escribir(k, v) };
    await sincronizarAlmacen(almacen, http);
    const estado = leerEstado(Nativo.leer(CLAVE_GUARDADAS));
    const claves = JSON.parse(Nativo.leer(CLAVE_CLAVES) || '{}') as Contexto['claves'];
    // Solo HTTP: en segundo plano no se abren WebViews ocultos ni se molesta con verificaciones.
    const r = await revisarTodas(estado, { http, claves }, { plan: PLAN_ANDROID, metodos: ['http'], entorno: 'dispositivo' });
    const fusion = fusionarRevisiones(leerEstado(Nativo.leer(CLAVE_GUARDADAS)), r.estado);
    Nativo.escribir(CLAVE_GUARDADAS, JSON.stringify(fusion));
    await sincronizarAlmacen(almacen, http);
    for (const a of r.avisos) Nativo.notificar(JSON.stringify(a));
    Nativo.registrar(`revisadas ${r.revisadas}, avisos ${r.avisos.length}`);
  } catch (e) {
    Nativo.registrar(`error: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    Nativo.terminar();
  }
})();

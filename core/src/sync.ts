import type { BusquedaGuardada, EstadoGuardadas, Marca } from './guardadas';
import { CLAVE_GUARDADAS, estadoVacio, fusionSalud, leerEstado } from './guardadas';
import type { HttpFn } from './tipos';

/*
 * Sincronización entre aparatos con un repo PRIVADO de GitHub (`chollometro-datos`, archivo datos.json).
 * Cada aparato descarga, FUSIONA con lo suyo, y sube con el sha de lo que leyó; si otro subió mientras
 * tanto, GitHub lo rechaza (409/422) y se repite. La fusión es determinista (da igual el orden).
 */

export const REPO_DATOS = 'chollometro-datos';
export const ARCHIVO_DATOS = 'datos.json';
export const CLAVE_SYNC = 'chollometro.sync.v1';
const DIA = 86_400_000;

export interface AjustesSync {
  /** Token fine-grained con Contents: lectura y escritura SOLO sobre chollometro-datos. */
  token: string;
  ultimaSync?: number;
  error?: string;
}

const gt = (a?: number, b?: number) => (a ?? 0) > (b ?? 0);

function fusionarBusqueda(a: BusquedaGuardada, b: BusquedaGuardada): BusquedaGuardada {
  const [nueva, vieja] = gt(b.modificada, a.modificada) ? [b, a] : [a, b];
  const rev = gt(vieja.ultimaRevision, nueva.ultimaRevision) ? vieja : nueva;
  const avisados: Record<string, number> = { ...vieja.avisados };
  for (const [k, t] of Object.entries(nueva.avisados)) avisados[k] = Math.max(t, avisados[k] ?? 0);
  const hist = new Map<number, NonNullable<BusquedaGuardada['historial']>[number]>();
  for (const h of [...(vieja.historial ?? []), ...(nueva.historial ?? [])]) hist.set(h.t, h);
  return { ...nueva, historial: [...hist.values()].sort((x, y) => x.t - y.t), avisados, ultimaRevision: rev.ultimaRevision, ultimoError: rev.ultimoError, fallosSeguidos: rev.fallosSeguidos, pendientes: rev.pendientes };
}

/** Fusión simétrica de dos estados: unión de búsquedas, gana la edición más reciente, los borrados se respetan. */
export function fusionarAparatos(a: EstadoGuardadas, b: EstadoGuardadas, ahora = Date.now()): EstadoGuardadas {
  const borradas: Record<string, number> = { ...(a.borradas ?? {}) };
  for (const [k, t] of Object.entries(b.borradas ?? {})) borradas[k] = Math.max(t, borradas[k] ?? 0);
  for (const [k, t] of Object.entries(borradas)) if (ahora - t > 90 * DIA) delete borradas[k];
  const mapa = new Map<string, BusquedaGuardada>();
  for (const x of [...a.busquedas, ...b.busquedas]) {
    const y = mapa.get(x.id);
    mapa.set(x.id, y ? fusionarBusqueda(y, x) : x);
  }
  const busquedas = [...mapa.values()]
    .filter((x) => !(borradas[x.id] != null && borradas[x.id]! >= (x.modificada ?? x.creada)))
    .sort((x, y) => x.creada - y.creada);
  const marcas: Record<string, Marca> = { ...(a.marcas ?? {}) };
  for (const [k, m] of Object.entries(b.marcas ?? {})) if (!marcas[k] || m.t > marcas[k]!.t) marcas[k] = m;
  for (const [k, m] of Object.entries(marcas)) if (m.e === 'ninguna' && ahora - m.t > 90 * DIA) delete marcas[k];
  const vistos: Record<string, number> = { ...(a.vistos ?? {}) };
  for (const [k, t] of Object.entries(b.vistos ?? {})) vistos[k] = Math.max(t, vistos[k] ?? 0);
  for (const [k, t] of Object.entries(vistos)) if (ahora - t > 90 * DIA) delete vistos[k];
  const avisosNuevos = gt(b.avisosModificado, a.avisosModificado) ? b : a;
  return { version: 1, busquedas, avisos: avisosNuevos.avisos, avisosModificado: Math.max(a.avisosModificado ?? 0, b.avisosModificado ?? 0) || undefined, borradas, marcas, vistos, salud: fusionSalud(a.salud, b.salud) };
}

/** UTF-8 ⇄ base64 sin depender de Node ni del navegador. */
export function aBase64(t: string): string {
  const bytes = new TextEncoder().encode(t);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function deBase64(b: string): string {
  const s = atob(b.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0)));
}

const API = 'https://api.github.com';
const cab = (token: string) => ({ authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'chollometro' });

async function llamar(http: HttpFn, token: string, metodo: 'GET' | 'PUT', ruta: string, cuerpo?: unknown) {
  const r = await http({ url: API + ruta, method: metodo, headers: { ...cab(token), ...(cuerpo ? { 'content-type': 'application/json' } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined, timeoutMs: 15000 });
  return { status: r.status, json: (() => { try { return JSON.parse(r.body) as Record<string, unknown>; } catch { return {}; } })() };
}

export interface ResultadoSync {
  estado: EstadoGuardadas;
  /** Si algo cambió respecto al estado local de entrada (hay que guardarlo). */
  cambio: boolean;
}

/** Descarga, fusiona con el estado local y sube. Devuelve el estado fusionado. Lanza Error con un mensaje claro si falla. */
export async function sincronizar(local: EstadoGuardadas, http: HttpFn, token: string, ahora = Date.now()): Promise<ResultadoSync> {
  const u = await llamar(http, token, 'GET', '/user');
  if (u.status === 401) throw new Error('GitHub rechaza el token (¿caducado o mal copiado?)');
  const login = u.json.login as string | undefined;
  if (!login) throw new Error(`GitHub no responde bien (HTTP ${u.status})`);
  const ruta = `/repos/${login}/${REPO_DATOS}/contents/${ARCHIVO_DATOS}`;

  let actual = local;
  for (let intento = 0; intento < 4; intento++) {
    const g = await llamar(http, token, 'GET', ruta);
    let sha: string | undefined;
    let remoto = estadoVacio();
    if (g.status === 200) {
      sha = g.json.sha as string;
      remoto = leerEstado(deBase64(String(g.json.content ?? '')));
    } else if (g.status === 404) {
      const repo = await llamar(http, token, 'GET', `/repos/${login}/${REPO_DATOS}`);
      if (repo.status === 404) throw new Error(`No encuentro el repo privado ${login}/${REPO_DATOS} (o el token no tiene acceso a él)`);
      // repo vacío o sin datos.json todavía: se creará
    } else if (g.status === 403 || g.status === 401) {
      throw new Error('El token no tiene permiso «Contents: lectura y escritura» sobre chollometro-datos');
    } else {
      throw new Error(`GitHub respondió HTTP ${g.status}`);
    }
    actual = fusionarAparatos(local, remoto, ahora);
    if (sha && JSON.stringify(actual) === JSON.stringify(remoto)) return { estado: actual, cambio: JSON.stringify(actual) !== JSON.stringify(local) };
    const p = await llamar(http, token, 'PUT', ruta, { message: 'sync ' + new Date(ahora).toISOString(), content: aBase64(JSON.stringify(actual, null, 1)), sha });
    if (p.status === 200 || p.status === 201) return { estado: actual, cambio: JSON.stringify(actual) !== JSON.stringify(local) };
    if (p.status === 409 || p.status === 422) continue; // alguien subió entre medias: repetir
    if (p.status === 403 || p.status === 401) throw new Error('El token no puede escribir en chollometro-datos (necesita «Contents: Read and write»)');
    throw new Error(`No pude subir los datos (HTTP ${p.status})`);
  }
  throw new Error('Demasiados conflictos al sincronizar; se reintentará luego');
}

export interface Almacen {
  leer(clave: string): Promise<string | null | undefined> | string | null | undefined;
  escribir(clave: string, valor: string): Promise<void> | void;
}

export function leerAjustesSync(t: string | null | undefined): AjustesSync {
  try {
    const a = JSON.parse(t ?? '') as Partial<AjustesSync>;
    return { token: String(a.token ?? ''), ultimaSync: a.ultimaSync, error: a.error };
  } catch {
    return { token: '' };
  }
}

/**
 * Sincroniza el estado guardado en `almacen` (sin pisar lo que se edite mientras dura la red) y anota
 * el resultado (fecha o error) junto al token. Sin token no hace nada. Nunca lanza.
 */
export async function sincronizarAlmacen(almacen: Almacen, http: HttpFn, ahora = Date.now()): Promise<AjustesSync> {
  const aj = leerAjustesSync(await almacen.leer(CLAVE_SYNC));
  if (!aj.token) return aj;
  let res: AjustesSync;
  try {
    const salida = await sincronizar(leerEstado(await almacen.leer(CLAVE_GUARDADAS)), http, aj.token, ahora);
    // Lo editado durante la espera se vuelve a unir (la fusión es simétrica).
    const final = fusionarAparatos(leerEstado(await almacen.leer(CLAVE_GUARDADAS)), salida.estado, ahora);
    await almacen.escribir(CLAVE_GUARDADAS, JSON.stringify(final));
    res = { token: aj.token, ultimaSync: ahora };
  } catch (e) {
    res = { token: aj.token, ultimaSync: aj.ultimaSync, error: e instanceof Error ? e.message : String(e) };
  }
  // Releer el token por si lo cambiaron durante la sincronización.
  const hoy = leerAjustesSync(await almacen.leer(CLAVE_SYNC));
  if (hoy.token === aj.token) await almacen.escribir(CLAVE_SYNC, JSON.stringify(res));
  return res;
}

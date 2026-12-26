import type { Anuncio, Contexto, EstadoProducto, FuenteId, Metodo, ResultadoFuente } from '../tipos';
import { CABECERAS_NAVEGADOR, ErrorHttp, exigirOk, pedir } from '../util/red';
import { normalizar } from '../util/texto';

/** Ejecuta una búsqueda midiendo el tiempo y convirtiendo cualquier fallo en un resultado con error (nunca lanza). */
export async function ejecutar(
  fuente: FuenteId,
  metodo: Metodo,
  ctx: Contexto,
  fn: () => Promise<{ anuncios: Anuncio[]; total?: number; status?: number; ampliada?: boolean }>,
): Promise<ResultadoFuente> {
  const ahora = ctx.ahora ?? Date.now;
  const t0 = ahora();
  try {
    const r = await fn();
    return { fuente, metodo, ok: true, ms: ahora() - t0, ...r };
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e));
    return {
      fuente,
      metodo,
      ok: false,
      ms: ahora() - t0,
      anuncios: [],
      status: err instanceof ErrorHttp ? err.status : undefined,
      error: err.message,
    };
  }
}

/** Traduce el texto de estado de cualquier plataforma a nuestra escala. */
export function estadoDesdeTexto(t?: string | null): EstadoProducto {
  if (!t) return 'desconocido';
  const s = normalizar(t);
  if (/piezas|no funciona|averiad|for parts/.test(s)) return 'para_piezas';
  if (/precintad|sin estrenar|sin abrir|nuevo con etiqueta|^nuevo$|^new$|brand new|nuevo sin/.test(s)) return 'nuevo';
  if (/como nuevo|practicamente nuevo|perfecto|excelente|impecable|like new|open box/.test(s)) return 'como_nuevo';
  if (/muy bueno|very good/.test(s)) return 'muy_bueno';
  if (/^bueno|buen estado|good|usado|used|utilizado/.test(s)) return 'bueno';
  if (/aceptable|satisfactorio|correcto|desgast|fair|acceptable/.test(s)) return 'aceptable';
  if (/nuevo/.test(s)) return 'nuevo';
  return 'desconocido';
}

export function fecha(v: unknown): number | undefined {
  if (typeof v === 'number') return v < 1e12 ? v * 1000 : v;
  if (typeof v === 'string' && v) {
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : undefined;
  }
  return undefined;
}

export function conHttps(u: string | undefined | null): string | undefined {
  if (!u) return undefined;
  if (u.startsWith('//')) return 'https:' + u;
  if (!/^https?:/.test(u)) return 'https://' + u.replace(/^\/+/, '');
  return u;
}

/** Descarta anuncios sin precio válido y aplica el rango de precios pedido (filtro local, por si la web lo ignora). */
export function filtrarPrecio(anuncios: Anuncio[], min?: number, max?: number): Anuncio[] {
  return anuncios.filter(
    (a) => Number.isFinite(a.precio) && a.precio >= 0 && (min == null || a.precio >= min) && (max == null || a.precio <= max),
  );
}

/** Lee una ruta anidada tolerando ausencias: leer(o, 'a.b.0.c'). */
export function leer(o: unknown, ruta: string): unknown {
  let x: unknown = o;
  for (const k of ruta.split('.')) {
    if (x == null || typeof x !== 'object') return undefined;
    x = (x as Record<string, unknown>)[k];
  }
  return x;
}

export const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : undefined);
export const num = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
};

/** Obtiene el HTML de una página por HTTP directo o cargándola en el navegador oculto del dispositivo. */
export async function obtenerHtml(
  ctx: Contexto,
  url: string,
  metodo: Metodo,
  nombre: string,
  cabeceras: Record<string, string> = {},
): Promise<{ html: string; status?: number }> {
  if (metodo === 'navegador') {
    if (!ctx.navegador) throw new Error('Este dispositivo no tiene navegador oculto');
    const r = await ctx.navegador({ url, timeoutMs: 20000 });
    return { html: r.html };
  }
  const r = await pedir(ctx.http, { url, headers: { ...CABECERAS_NAVEGADOR, ...cabeceras } });
  exigirOk(r, nombre);
  return { html: r.body, status: r.status };
}

/** Pista corta para los errores de parseo: título de la página y tamaño, para saber si es un bloqueo o un cambio. */
export function pistaHtml(html: string): string {
  const t = html.match(/<title[^>]*>([^<]{0,80})/i)?.[1]?.trim();
  return `[${t ? `«${t}», ` : ''}${Math.round(html.length / 1024)} kB]`;
}

/** Texto de las páginas de «¿eres humano?» (Imperva, Cloudflare, DataDome…). */
export const RE_VERIFICACION = /Pardon Our Interruption|Just a moment\.\.\.|captcha-delivery|Attention Required|Access Denied/i;

export class ErrorVerificacion extends Error {
  constructor(public sitio: string) {
    super(`${sitio}: la web pide verificación humana («¿eres humano?»). Ábrela en el navegador, resuélvela una vez y vuelve a buscar`);
    this.name = 'ErrorVerificacion';
  }
}

/** Lanza ErrorVerificacion si el HTML es una página de verificación en lugar de resultados. */
export function sinVerificacion(html: string, sitio: string): void {
  if (html.length < 200_000 && RE_VERIFICACION.test(html.slice(0, 5000))) throw new ErrorVerificacion(sitio);
}

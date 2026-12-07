import type { HttpFn, PeticionHttp, RespuestaHttp } from '../tipos';

/** Cabeceras de un navegador normal (Chrome en Windows). */
export const CABECERAS_NAVEGADOR: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'es-ES,es;q=0.9',
};

export class ErrorHttp extends Error {
  constructor(public status: number, mensaje: string) {
    super(mensaje);
    this.name = 'ErrorHttp';
  }
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Llama a `http` con reintentos y backoff exponencial solo ante errores transitorios
 * (red, 429, 5xx). Un 403/404 no se reintenta: es un bloqueo o un cambio de formato.
 */
export async function pedir(
  http: HttpFn,
  p: PeticionHttp,
  opciones: { reintentos?: number; baseMs?: number } = {},
): Promise<RespuestaHttp> {
  const reintentos = opciones.reintentos ?? 2;
  const base = opciones.baseMs ?? 400;
  let ultimo: unknown;
  for (let intento = 0; intento <= reintentos; intento++) {
    try {
      const r = await http({ timeoutMs: 10000, ...p });
      if (r.status === 429 || r.status >= 500) {
        ultimo = new ErrorHttp(r.status, `HTTP ${r.status}`);
      } else {
        return r;
      }
    } catch (e) {
      ultimo = e;
    }
    if (intento < reintentos) await esperar(base * 2 ** intento + Math.random() * 150);
  }
  throw ultimo instanceof Error ? ultimo : new Error(String(ultimo));
}

export function exigirOk(r: RespuestaHttp, que: string): void {
  if (r.status < 200 || r.status >= 300) throw new ErrorHttp(r.status, `${que}: HTTP ${r.status}`);
}

export function jsonDe<T = unknown>(r: RespuestaHttp, que: string): T {
  exigirOk(r, que);
  try {
    return JSON.parse(r.body) as T;
  } catch {
    throw new Error(`${que}: la respuesta no es JSON (¿ha cambiado el formato?)`);
  }
}

/** Construye una query string con los valores definidos. */
export function qs(params: Record<string, string | number | undefined | null>): string {
  return Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
}

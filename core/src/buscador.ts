import { FUENTES } from './fuentes';
import type { Anuncio, Contexto, Filtros, FuenteId, Metodo, ResultadoFuente } from './tipos';

/** Métodos a probar por fuente, en orden: si el primero falla se prueba el siguiente (si el dispositivo lo permite). */
export type PlanMetodos = Partial<Record<FuenteId, Metodo[]>>;

/** Según la Fase 0: lo que mejor funciona en cada plataforma. */
export const PLAN_ANDROID: PlanMetodos = {
  todocoleccion: ['http', 'navegador'],
  backmarket: ['navegador', 'http'],
};
export const PLAN_EXTENSION: PlanMetodos = {
  todocoleccion: ['navegador', 'http'],
  backmarket: ['http', 'navegador'],
};
export const PLAN_SERVIDOR: PlanMetodos = {};

export interface OpcionesBusqueda {
  /** Fuentes a consultar. Por defecto, todas. */
  fuentes?: FuenteId[];
  plan?: PlanMetodos;
  /** 'dispositivo' (por defecto) o 'servidor': descarta las fuentes que no funcionan desde ahí. */
  entorno?: 'dispositivo' | 'servidor';
  /** Se llama en cuanto responde cada fuente (ok o error), sin esperar a las demás. */
  alResponder?: (r: ResultadoFuente) => void;
  /** Minutos de caché de resultados correctos por (fuente, consulta, filtros). 0 la desactiva. */
  cacheMin?: number;
  /** Ignora la caché (botón "actualizar"). */
  forzar?: boolean;
}

interface EntradaCache {
  r: ResultadoFuente;
  hasta: number;
}
const cache = new Map<string, EntradaCache>();

/** Fuentes que han pedido verificación humana: se dejan en paz un rato para no empeorar el bloqueo. */
const pausadas = new Map<FuenteId, number>();
const PAUSA_MS = 10 * 60_000;
const esVerificacion = (e?: string) => !!e && e.includes('verificación humana');

export function vaciarCache(): void {
  cache.clear();
  pausadas.clear();
}

function clave(f: FuenteId, consulta: string, filtros: Filtros): string {
  return `${f}|${consulta.trim().toLowerCase()}|${JSON.stringify(filtros)}`;
}

/**
 * Busca en todas las fuentes EN PARALELO. Cada una avisa por `alResponder` según llega.
 * Una fuente que falla nunca afecta a las demás. Devuelve los resultados de todas al terminar.
 */
export async function buscarEnTodas(
  consulta: string,
  filtros: Filtros,
  ctx: Contexto,
  op: OpcionesBusqueda = {},
): Promise<ResultadoFuente[]> {
  const ahora = ctx.ahora ?? Date.now;
  const ttl = (op.cacheMin ?? 5) * 60_000;
  const entorno = op.entorno ?? 'dispositivo';
  const elegidas = FUENTES.filter((f) => (!op.fuentes || op.fuentes.includes(f.id)) && f.entornos.includes(entorno));

  const tareas = elegidas.map(async (f): Promise<ResultadoFuente> => {
    const k = clave(f.id, consulta, filtros);
    const c = cache.get(k);
    if (!op.forzar && ttl > 0 && c && c.hasta > ahora()) {
      op.alResponder?.(c.r);
      return c.r;
    }
    const pausa = pausadas.get(f.id);
    if (!op.forzar && pausa && pausa > ahora()) {
      const r: ResultadoFuente = {
        fuente: f.id, metodo: 'http', ok: false, ms: 0, anuncios: [],
        error: `${f.nombre}: la web pide verificación humana. En pausa unos minutos para no empeorar el bloqueo; ábrela en el navegador, resuélvela y pulsa Actualizar`,
      };
      op.alResponder?.(r);
      return r;
    }
    const metodos = (op.plan?.[f.id] ?? f.metodos).filter((m) => f.metodos.includes(m) && (m !== 'navegador' || ctx.navegador));
    const intentos: ResultadoFuente[] = [];
    let r: ResultadoFuente | undefined;
    for (const m of metodos.length ? metodos : (['http'] as Metodo[])) {
      r = await f.buscar(consulta, filtros, ctx, m);
      intentos.push(r);
      if (r.ok && r.anuncios.length > 0) break;
      if (esVerificacion(r.error)) break; // probar otro método solo insiste y agrava el bloqueo
    }
    // El resultado final es el último intento; si todos fallaron, junta los errores para el diagnóstico.
    const final: ResultadoFuente = { ...r! };
    if (!final.ok || final.anuncios.length === 0) {
      final.error = intentos.map((x) => `${x.metodo}: ${x.error ?? 'sin resultados'}`).join(' · ');
    }
    if (esVerificacion(final.error)) pausadas.set(f.id, ahora() + PAUSA_MS);
    else pausadas.delete(f.id);
    final.ms = intentos.reduce((s, x) => s + x.ms, 0);
    if (final.ok && ttl > 0) cache.set(k, { r: final, hasta: ahora() + ttl });
    op.alResponder?.(final);
    return final;
  });
  return Promise.all(tareas);
}

/** Junta los anuncios de varias fuentes, sin repetir id y sin las referencias (Back Market) ni los vendidos. */
export function juntarAnuncios(rs: ResultadoFuente[]): { anuncios: Anuncio[]; referencias: Anuncio[] } {
  const vistos = new Set<string>();
  const anuncios: Anuncio[] = [];
  const referencias: Anuncio[] = [];
  for (const r of rs) {
    for (const a of r.anuncios) {
      if (vistos.has(a.id)) continue;
      vistos.add(a.id);
      if (a.vendido) continue;
      (a.referencia === 'reacondicionado' ? referencias : anuncios).push(a);
    }
  }
  return { anuncios, referencias };
}

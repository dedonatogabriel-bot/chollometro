import { FUENTES } from './fuentes';
import type { Contexto, FuenteId, Metodo, ResultadoFuente } from './tipos';

export interface FilaDiagnostico {
  fuente: FuenteId;
  metodo: Metodo;
  ok: boolean;
  status?: number;
  ms: number;
  resultados: number;
  error?: string;
  /** Primeros anuncios, para comprobar a ojo que el parseo es correcto. */
  muestra: { titulo: string; precio: number; url: string }[];
}

export interface InformeDiagnostico {
  entorno: string;
  consulta: string;
  fecha: string;
  filas: FilaDiagnostico[];
}

function fila(r: ResultadoFuente): FilaDiagnostico {
  return {
    fuente: r.fuente,
    metodo: r.metodo,
    ok: r.ok && r.anuncios.length > 0,
    status: r.status,
    ms: Math.round(r.ms),
    resultados: r.anuncios.length,
    error: r.ok ? (r.anuncios.length ? undefined : 'Sin resultados') : r.error,
    muestra: r.anuncios.slice(0, 3).map((a) => ({ titulo: a.titulo, precio: a.precio, url: a.url })),
  };
}

/**
 * Prueba todas las fuentes con todos los métodos disponibles en este entorno, EN PARALELO,
 * y llama a `alLlegar` según va respondiendo cada una.
 */
export async function diagnosticar(
  ctx: Contexto,
  opciones: { entorno: string; consulta?: string; metodos?: Metodo[]; fuentes?: FuenteId[]; alLlegar?: (f: FilaDiagnostico) => void },
): Promise<InformeDiagnostico> {
  const consulta = opciones.consulta ?? 'iphone 13';
  const metodos = opciones.metodos ?? (ctx.navegador ? ['http', 'navegador'] : ['http']);
  const tareas: Promise<FilaDiagnostico>[] = [];
  for (const f of FUENTES) {
    if (opciones.fuentes && !opciones.fuentes.includes(f.id)) continue;
    for (const m of f.metodos) {
      if (!metodos.includes(m)) continue;
      tareas.push(
        f.buscar(consulta, {}, ctx, m).then((r) => {
          const fi = fila(r);
          opciones.alLlegar?.(fi);
          return fi;
        }),
      );
    }
  }
  const filas = await Promise.all(tareas);
  return { entorno: opciones.entorno, consulta, fecha: new Date().toISOString(), filas };
}

const NOMBRES: Record<FuenteId, string> = {
  wallapop: 'Wallapop',
  vinted: 'Vinted',
  milanuncios: 'Milanuncios',
  ebay: 'eBay',
  todocoleccion: 'Todocolección',
  backmarket: 'Back Market',
};

export function nombreFuente(id: FuenteId): string {
  return NOMBRES[id];
}

/** Tabla Markdown con el informe (para el resumen de Actions y para copiar desde la app). */
export function informeMarkdown(inf: InformeDiagnostico): string {
  const l = [
    `### Diagnóstico de fuentes · ${inf.entorno}`,
    `Búsqueda «${inf.consulta}» · ${inf.fecha}`,
    '',
    '| Fuente | Método | Resultado | HTTP | Tiempo | Nº | Detalle |',
    '|---|---|---|---|---|---|---|',
  ];
  const orden = [...inf.filas].sort((a, b) => a.fuente.localeCompare(b.fuente) || a.metodo.localeCompare(b.metodo));
  for (const f of orden) {
    const detalle = f.ok ? f.muestra.map((m) => `${m.titulo.slice(0, 30)} (${m.precio} €)`).join('; ') : (f.error ?? '');
    l.push(
      `| ${NOMBRES[f.fuente]} | ${f.metodo} | ${f.ok ? '✅' : '❌'} | ${f.status ?? '–'} | ${(f.ms / 1000).toFixed(2)} s | ${f.resultados} | ${detalle.replace(/\|/g, '/')} |`,
    );
  }
  return l.join('\n');
}

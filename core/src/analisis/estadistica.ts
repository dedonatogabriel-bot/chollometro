/** Estadística básica, pura y sin dependencias. */

export function percentil(ordenados: number[], p: number): number {
  if (!ordenados.length) return NaN;
  if (ordenados.length === 1) return ordenados[0]!;
  const pos = (ordenados.length - 1) * p;
  const i = Math.floor(pos);
  const f = pos - i;
  return ordenados[i]! + (ordenados[Math.min(i + 1, ordenados.length - 1)]! - ordenados[i]!) * f;
}

export const ordenar = (xs: number[]) => [...xs].sort((a, b) => a - b);

export function mediana(xs: number[]): number {
  return percentil(ordenar(xs), 0.5);
}

/** Posición (0-1) de `x` dentro de la muestra: fracción de valores estrictamente menores + la mitad de los iguales. */
export function rango(ordenados: number[], x: number): number {
  if (!ordenados.length) return 0.5;
  let menos = 0;
  let iguales = 0;
  for (const v of ordenados) {
    if (v < x) menos++;
    else if (v === x) iguales++;
  }
  return (menos + iguales / 2) / ordenados.length;
}

/**
 * Filtro robusto de valores extremos con la mediana y la MAD (desviación absoluta mediana).
 * Con pocos datos no se filtra nada. `k` = 3,5 es el umbral clásico de Iglewicz-Hoaglin.
 * Devuelve los índices que se conservan.
 */
export function sinExtremos(xs: number[], k = 3.5): boolean[] {
  if (xs.length < 8) return xs.map(() => true);
  const med = mediana(xs);
  const mad = mediana(xs.map((x) => Math.abs(x - med)));
  if (mad === 0) {
    // Muchos precios idénticos: usa el IQR como respaldo.
    const o = ordenar(xs);
    const q1 = percentil(o, 0.25);
    const q3 = percentil(o, 0.75);
    const iqr = q3 - q1;
    if (iqr === 0) return xs.map(() => true);
    return xs.map((x) => x >= q1 - 3 * iqr && x <= q3 + 3 * iqr);
  }
  return xs.map((x) => Math.abs((0.6745 * (x - med)) / mad) <= k);
}

export interface Nube {
  n: number;
  p10: number;
  p25: number;
  p40: number;
  p50: number;
  p75: number;
  p90: number;
  min: number;
  max: number;
}

export function nubeDe(xs: number[]): Nube | undefined {
  if (!xs.length) return undefined;
  const o = ordenar(xs);
  return {
    n: o.length,
    p10: percentil(o, 0.1),
    p25: percentil(o, 0.25),
    p40: percentil(o, 0.4),
    p50: percentil(o, 0.5),
    p75: percentil(o, 0.75),
    p90: percentil(o, 0.9),
    min: o[0]!,
    max: o[o.length - 1]!,
  };
}

export const limitar = (x: number, a = 0, b = 100) => Math.min(b, Math.max(a, x));

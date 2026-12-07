import type { Anuncio } from '@chollometro/core';

export const euros = (n: number) => (Number.isFinite(n) ? n.toLocaleString('es-ES', { maximumFractionDigits: n % 1 ? 2 : 0 }) + ' €' : '—');

export function hace(ms?: number): string {
  if (!ms) return '';
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} d`;
}

/** Coste total que pagarías: precio + envío o comisión de protección, si se conocen. */
export function costeTotal(a: Anuncio): number {
  return a.precio + (a.envio ?? 0) + (a.comision ?? 0);
}

export const NOMBRE_ESTADO: Record<Anuncio['estado'], string> = {
  nuevo: 'Nuevo',
  como_nuevo: 'Como nuevo',
  muy_bueno: 'Muy bueno',
  bueno: 'Bueno',
  aceptable: 'Aceptable',
  para_piezas: 'Para piezas',
  desconocido: '',
};

export const COLOR_FUENTE: Record<string, string> = {
  wallapop: 'bg-teal-600',
  vinted: 'bg-cyan-700',
  milanuncios: 'bg-green-700',
  ebay: 'bg-blue-700',
  todocoleccion: 'bg-amber-700',
  backmarket: 'bg-zinc-700',
};

import type { Analizado, Anuncio, Etiqueta, Nube } from '@chollometro/core';

export const euros = (n: number | undefined) =>
  n == null || !Number.isFinite(n) ? '—' : n.toLocaleString('es-ES', { maximumFractionDigits: Math.abs(n) < 20 && n % 1 ? 2 : 0 }) + ' €';

export function hace(ms?: number): string {
  if (!ms) return '';
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} d`;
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

export const NOMBRE_FUENTE: Record<string, string> = {
  wallapop: 'Wallapop',
  vinted: 'Vinted',
  milanuncios: 'Milanuncios',
  ebay: 'eBay',
  todocoleccion: 'Todocolección',
  backmarket: 'Back Market',
};

export const COLOR_FUENTE: Record<string, string> = {
  wallapop: '#13c1ac',
  vinted: '#09b1ba',
  milanuncios: '#7ac142',
  ebay: '#3b82f6',
  todocoleccion: '#e0a040',
  backmarket: '#a1a1aa',
};

export type Nivel = Etiqueta | 'riesgo';

/** Nivel visual de un anuncio: el riesgo grave manda sobre la etiqueta de precio. */
export const nivelDe = (a: Analizado): Nivel => (a.banderas.some((b) => b.grave) ? 'riesgo' : a.etiqueta);

export const NIVEL: Record<Nivel, { texto: string; color: string }> = {
  chollo: { texto: 'Chollo', color: 'var(--color-chollo)' },
  buen_precio: { texto: 'Buen precio', color: 'var(--color-bueno)' },
  normal: { texto: 'Normal', color: 'var(--color-normal)' },
  caro: { texto: 'Caro', color: 'var(--color-caro)' },
  riesgo: { texto: 'Riesgo', color: 'var(--color-riesgo)' },
};

/** El servidor de imágenes de Milanuncios exige ?rule=…; usamos la miniatura en listas. */
export function miniatura(u: string): string {
  return u.includes('images.milanuncios.com') ? u.replace(/rule=hw\d+(_\d+)?/, 'rule=hw396_70') : u;
}

const TITULAR: Record<Nivel, string> = {
  chollo: 'cómpralo.',
  buen_precio: 'buena opción.',
  normal: 'precio normal.',
  caro: 'caro.',
  riesgo: 'pregunta antes de comprar.',
};

/** Veredicto en dos partes: titular corto y detalle con la comparación frente a la mediana. */
export function veredicto(a: Analizado, nube?: Nube): { titular: string; detalle: string } {
  const nivel = nivelDe(a);
  const graves = a.banderas.filter((b) => b.grave);
  if (nivel === 'riesgo') {
    const lista = graves.map((b) => b.texto.charAt(0).toLowerCase() + b.texto.slice(1)).join(' y ');
    return { titular: TITULAR.riesgo, detalle: `Ojo: ${lista}. Aunque el precio tiente, mejor preguntar antes o descartarlo.` };
  }
  const dif = nube ? Math.round(Math.abs(a.coste - nube.p50)) : undefined;
  const menos = nube ? a.coste <= nube.p50 : true;
  const detalle = nube && dif != null
    ? `Cuesta ${euros(dif)} ${menos ? 'menos' : 'más'} que la mediana de ${nube.n} anuncios.`
    : 'No hay anuncios suficientes para comparar con el mercado.';
  return { titular: TITULAR[nivel], detalle };
}

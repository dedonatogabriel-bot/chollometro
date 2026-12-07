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

export const ETIQUETA: Record<Etiqueta, { texto: string; color: string; fondo: string }> = {
  chollo: { texto: 'CHOLLO', color: '#22d3a0', fondo: 'rgba(34,211,160,.14)' },
  buen_precio: { texto: 'Buen precio', color: '#38bdf8', fondo: 'rgba(56,189,248,.13)' },
  normal: { texto: 'Normal', color: '#a3a9bb', fondo: 'rgba(163,169,187,.12)' },
  caro: { texto: 'Caro', color: '#fb7185', fondo: 'rgba(251,113,133,.13)' },
};

export const colorNota = (n: number) => (n >= 80 ? '#22d3a0' : n >= 65 ? '#a3e635' : n >= 50 ? '#fbbf24' : '#fb7185');

/** El servidor de imágenes de Milanuncios exige ?rule=…; usamos la miniatura en listas. */
export function miniatura(u: string): string {
  return u.includes('images.milanuncios.com') ? u.replace(/rule=hw\d+(_\d+)?/, 'rule=hw396_70') : u;
}

/** Frase de decisión: por qué sí o por qué no, en una línea. */
export function veredicto(a: Analizado, nube?: Nube): string {
  const graves = a.banderas.filter((b) => b.grave);
  if (graves.length) return `Cuidado: ${graves.map((b) => b.texto.toLowerCase()).join(' y ')}. Aunque el precio tiente, mejor descartarlo o preguntar antes.`;
  const pct = a.vsMediana != null ? Math.round(Math.abs(a.vsMediana) * 100) : undefined;
  const mercado = nube ? ` (mediana ${euros(nube.p50)} con ${nube.n} anuncios comparables)` : '';
  switch (a.etiqueta) {
    case 'chollo':
      return `Compra recomendada: ${pct != null ? `${pct} % por debajo de la mediana` : 'precio por debajo del mercado'}${mercado} y sin señales de riesgo.`;
    case 'buen_precio':
      return `Buena opción: ${pct != null ? `${pct} % más barato que la mediana` : 'por debajo de la media'}${mercado}. Merece la pena si el estado te encaja.`;
    case 'caro':
      return `Caro: ${pct != null ? `${pct} % por encima de la mediana` : 'por encima del mercado'}${mercado}. Solo si ofrece algo especial o negocias bastante.`;
    default:
      return `Precio normal${mercado}. No es un chollo; negocia o espera algo mejor.`;
  }
}

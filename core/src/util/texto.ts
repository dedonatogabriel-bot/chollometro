/** Utilidades de texto puras, sin DOM (funcionan en Node, service worker y WebView). */

const ENTIDADES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', euro: '€',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', uuml: 'ü', Uuml: 'Ü',
};

export function decodificarHtml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e] ?? m;
  });
}

export function limpiarEspacios(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

/** Quita etiquetas HTML y decodifica entidades. */
export function textoPlano(html: string): string {
  return limpiarEspacios(decodificarHtml(html.replace(/<[^>]*>/g, ' ')));
}

/**
 * Convierte "1.234,56 €", "240.00", "5,00 €" o 389 en número de euros.
 * Devuelve NaN si no hay número.
 */
export function parsePrecio(v: unknown): number {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return NaN;
  let s = v.replace(/[^\d.,-]/g, '');
  if (!s) return NaN;
  const coma = s.lastIndexOf(',');
  const punto = s.lastIndexOf('.');
  if (coma > -1 && punto > -1) {
    // El último separador es el decimal.
    if (coma > punto) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (coma > -1) {
    // "5,00" decimal; "1,234" miles si hay 3 dígitos detrás.
    s = /,\d{3}$/.test(s) && s.length > 4 ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (punto > -1 && /\.\d{3}$/.test(s) && !/\.\d{3}\./.test(s) && s.split('.').length > 2) {
    s = s.replace(/\./g, '');
  } else if (punto > -1 && /^\d{1,3}\.\d{3}$/.test(s)) {
    // "1.234" en España son miles.
    s = s.replace('.', '');
  }
  return parseFloat(s);
}

/**
 * Busca `marcador` en `texto` y devuelve el JSON (objeto o array) que empieza justo después,
 * equilibrando llaves y respetando cadenas. Devuelve undefined si no lo encuentra o no parsea.
 */
export function extraerJsonTras(texto: string, marcador: string, desde = 0): { valor: unknown; fin: number } | undefined {
  const i = texto.indexOf(marcador, desde);
  if (i < 0) return undefined;
  let j = i + marcador.length;
  while (j < texto.length && texto[j] !== '{' && texto[j] !== '[') {
    if (!/\s|:/.test(texto[j]!)) return undefined;
    j++;
  }
  const fin = finDeJson(texto, j);
  if (fin < 0) return undefined;
  try {
    return { valor: JSON.parse(texto.slice(j, fin)), fin };
  } catch {
    return undefined;
  }
}

/** Índice (exclusivo) donde termina el objeto/array JSON que empieza en `inicio`, o -1. */
export function finDeJson(texto: string, inicio: number): number {
  let prof = 0;
  let enCadena = false;
  for (let k = inicio; k < texto.length; k++) {
    const c = texto[k];
    if (enCadena) {
      if (c === '\\') k++;
      else if (c === '"') enCadena = false;
      continue;
    }
    if (c === '"') enCadena = true;
    else if (c === '{' || c === '[') prof++;
    else if (c === '}' || c === ']') {
      prof--;
      if (prof === 0) return k + 1;
    }
  }
  return -1;
}

/** Normaliza para comparar: minúsculas, sin tildes, sin signos. */
export function normalizar(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();
}

import { normalizar } from '../util/texto';

export interface Atributos {
  /** Capacidad de almacenamiento en GB (1 TB = 1024 GB). */
  capacidadGb?: number;
  /** Salud de la batería, 0-100. */
  bateria?: number;
  anio?: number;
  /** Talla de ropa o calzado, tal como aparece. */
  talla?: string;
  conCaja: boolean;
  conCargador: boolean;
  conFactura: boolean;
  conGarantia: boolean;
  precintado: boolean;
}

const CAPACIDADES = new Set([16, 32, 64, 128, 256, 512, 1024, 2048]);

export function extraerAtributos(titulo: string, descripcion = ''): Atributos {
  const t = normalizar(titulo);
  const d = normalizar(descripcion);
  const todo = `${t} ${d}`;
  return {
    capacidadGb: capacidad(titulo) ?? capacidad(descripcion),
    bateria: bateria(titulo + ' ' + descripcion),
    anio: anio(todo),
    talla: talla(titulo),
    conCaja: /\b(con|incluye|y) (su )?caja|caja original|caja incluida|completo\b/.test(todo) && !/sin caja|solo (el )?(movil|telefono)|caja vacia/.test(todo),
    conCargador: /\bcargador|cable|accesorios\b/.test(todo) && !/sin cargador|no incluye cargador/.test(todo),
    conFactura: /\bfactura|ticket de compra\b/.test(todo),
    conGarantia: /\bgarantia\b/.test(todo) && !/sin garantia/.test(todo),
    precintado: /\bprecintad|sellad[oa] de fabrica|sin abrir|sin estrenar\b/.test(todo),
  };
}

export function capacidad(texto: string): number | undefined {
  const t = texto.toLowerCase().replace(/,/g, '.');
  const out: number[] = [];
  for (const m of t.matchAll(/(\d{1,4})\s?(gb|go|g\b|tb|to\b)/g)) {
    let n = parseInt(m[1]!, 10);
    if (m[2] === 'tb' || m[2] === 'to') n *= 1024;
    if (CAPACIDADES.has(n)) out.push(n);
  }
  // En títulos tipo "iPhone 13 128GB 4GB RAM" la mayor capacidad válida es el almacenamiento.
  return out.length ? Math.max(...out) : undefined;
}

export function bateria(texto: string): number | undefined {
  const t = texto.toLowerCase();
  const m =
    t.match(/bater[ií]a[^0-9%]{0,25}(\d{2,3})\s?%/) ??
    t.match(/(\d{2,3})\s?%\s*(?:de\s*)?(?:bater[ií]a|salud|capacidad)/) ??
    t.match(/salud[^0-9%]{0,15}(\d{2,3})\s?%/);
  if (!m) return undefined;
  const n = parseInt(m[1]!, 10);
  return n >= 50 && n <= 100 ? n : undefined;
}

function anio(t: string): number | undefined {
  const m = t.match(/\b(20[0-3]\d)\b/);
  return m ? parseInt(m[1]!, 10) : undefined;
}

function talla(t: string): string | undefined {
  const m = t.match(/\btalla\s*([a-z0-9/.]{1,5})\b/i) ?? t.match(/\b(XXS|XS|S|M|L|XL|XXL|XXXL)\b/);
  return m?.[1]?.toUpperCase();
}

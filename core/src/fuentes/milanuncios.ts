import type { Anuncio, Filtros, Fuente } from '../tipos';
import { qs } from '../util/red';
import { conHttps, ejecutar, estadoDesdeTexto, fecha, filtrarPrecio, leer, num, obtenerHtml, str, pistaHtml, sinVerificacion } from './comun';

/*
 * Milanuncios (diciembre 2026): la página /anuncios/?s=… lleva todos los anuncios en
 * `window.__INITIAL_PROPS__ = JSON.parse("…")`, en adListPagination.adList.ads.
 * Desde servidores de EE. UU. da 403; desde una conexión doméstica española, 200.
 */

const ORDEN: Record<string, string | undefined> = {
  recientes: 'date',
  precio_asc: 'asc',
  precio_desc: 'desc',
  relevancia: undefined,
};

export function urlBusquedaMilanuncios(consulta: string, f: Filtros = {}): string {
  return (
    'https://www.milanuncios.com/anuncios/?' +
    qs({ s: consulta, desde: f.precioMin, hasta: f.precioMax, orden: f.orden ? ORDEN[f.orden] : undefined })
  );
}

/** El servidor de imágenes devuelve error sin ?rule=: hw1200 = grande, hw396_70 = miniatura. */
export function reglaFoto(u: string): string {
  return u.includes('?') ? u : `${u}?rule=hw1200`;
}

export function propsMilanuncios(html: string): Record<string, unknown> {
  sinVerificacion(html, 'Milanuncios');
  const m = html.match(/__INITIAL_PROPS__\s*=\s*JSON\.parse\(("(?:[^"\\]|\\.)*")\)/);
  if (!m) {
    if (/captcha|access denied|geo\.captcha/i.test(html) && html.length < 50000) throw new Error('Milanuncios: bloqueado (captcha)');
    throw new Error('Milanuncios: no encuentro __INITIAL_PROPS__ (¿ha cambiado el formato?) ' + pistaHtml(html));
  }
  return JSON.parse(JSON.parse(m[1]!) as string) as Record<string, unknown>;
}

export function parseMilanuncios(html: string): { anuncios: Anuncio[]; total?: number } {
  const p = propsMilanuncios(html);
  const ads = leer(p, 'adListPagination.adList.ads');
  if (!Array.isArray(ads)) throw new Error('Milanuncios: no encuentro la lista de anuncios (¿ha cambiado el formato?)');
  const total = num(leer(p, 'adListPagination.pagination.totalAds'));
  const anuncios = (ads as Record<string, unknown>[])
    .filter((a) => a.sellType == null || a.sellType === 'supply') // fuera "busco/compro"
    .map((a): Anuncio => {
      const id = String(a.id);
      const tags = (Array.isArray(a.tags) ? a.tags : []) as { type?: string; text?: string }[];
      const estadoTexto = tags.find((t) => /estado/i.test(t.type ?? ''))?.text;
      const ciudad = str(leer(a, 'location.city.name')) ?? str(leer(a, 'city.name'));
      const prov = str(leer(a, 'location.province.name')) ?? str(leer(a, 'province.name'));
      const envio = leer(a, 'shipping') ?? leer(a, 'isShippable') ?? leer(a, 'hasShipping');
      return {
        id: `milanuncios:${id}`,
        fuente: 'milanuncios',
        idFuente: id,
        titulo: str(a.title) ?? '',
        descripcion: str(a.description),
        precio: num(leer(a, 'price.cashPrice.value')) ?? num(leer(a, 'price.value')) ?? NaN,
        aceptaEnvio: envio == null ? undefined : Boolean(envio),
        ubicacion: [ciudad, prov !== ciudad ? prov : undefined].filter(Boolean).join(', ') || undefined,
        estado: estadoDesdeTexto(estadoTexto),
        estadoTexto,
        fotos: ((Array.isArray(a.images) ? a.images : []) as string[]).map((u) => conHttps(u)!).filter(Boolean).map(reglaFoto),
        vendedor: { id: str(a.userId), profesional: a.sellerType === 'professional' },
        publicado: fecha(a.publishDate),
        actualizado: fecha(a.updateDate),
        url: 'https://www.milanuncios.com' + (str(a.url) ?? `/anuncios/r${id}.htm`),
        reservado: a.isReserved != null && a.isReserved !== 'RELEASED' && a.isReserved !== false,
      };
    });
  return { anuncios, total };
}

export const milanuncios: Fuente = {
  id: 'milanuncios',
  nombre: 'Milanuncios',
  entornos: ['dispositivo'],
  metodos: ['http', 'navegador'],
  buscar(consulta, filtros, ctx, metodo = 'http') {
    return ejecutar('milanuncios', metodo, ctx, async () => {
      const { html, status } = await obtenerHtml(ctx, urlBusquedaMilanuncios(consulta, filtros), metodo, 'Milanuncios');
      const r = parseMilanuncios(html);
      return { status, total: r.total, anuncios: filtrarPrecio(r.anuncios, filtros.precioMin, filtros.precioMax) };
    });
  },
};

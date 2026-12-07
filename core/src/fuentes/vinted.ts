import type { Anuncio, Filtros, Fuente } from '../tipos';
import { qs } from '../util/red';
import { extraerJsonTras } from '../util/texto';
import { conHttps, ejecutar, obtenerHtml, estadoDesdeTexto, filtrarPrecio, leer, num, str, pistaHtml, sinVerificacion } from './comun';

/*
 * Vinted (diciembre 2026): /api/v2/catalog/items ya no existe (404). La página /catalog?search_text=…
 * se renderiza en servidor con Next.js y lleva los anuncios dentro del "flight" de React Server Components
 * (`self.__next_f.push([1,"…"])`), en un objeto `"items":{"items":[…]}`. Lo extraemos de ahí.
 */

const ORDEN: Record<string, string | undefined> = {
  recientes: 'newest_first',
  precio_asc: 'price_low_to_high',
  precio_desc: 'price_high_to_low',
  relevancia: 'relevance',
};

export function urlBusquedaVinted(consulta: string, f: Filtros = {}): string {
  return (
    'https://www.vinted.es/catalog?' +
    qs({
      search_text: consulta,
      order: f.orden ? ORDEN[f.orden] : undefined,
      price_from: f.precioMin,
      price_to: f.precioMax,
      currency: f.precioMin != null || f.precioMax != null ? 'EUR' : undefined,
    })
  );
}

/** Junta y desescapa todos los trozos `self.__next_f.push([1,"…"])` de un HTML. Si ya es flight crudo, lo devuelve tal cual. */
export function flightDeHtml(html: string): string {
  if (!html.includes('self.__next_f')) return html;
  const partes: string[] = [];
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  for (const m of html.matchAll(re)) {
    try {
      partes.push(JSON.parse(m[1]!) as string);
    } catch {
      /* trozo corrupto: lo saltamos */
    }
  }
  return partes.join('');
}

function precio(o: unknown): number | undefined {
  return num(leer(o, 'amount')) ?? num(o);
}

export function parseVinted(html: string): { anuncios: Anuncio[]; total?: number } {
  sinVerificacion(html.slice(0, 50_000), 'Vinted');
  const flight = flightDeHtml(html);
  const marcador = '"items":{"items":';
  const r = extraerJsonTras(flight, marcador);
  if (!r || !Array.isArray(r.valor)) {
    if (/datadome|captcha-delivery/i.test(html) && html.length < 20000) throw new Error('Vinted: bloqueado por DataDome (captcha)');
    throw new Error('Vinted: no encuentro los anuncios en la página (¿ha cambiado el formato?) ' + pistaHtml(html));
  }
  const anuncios = (r.valor as Record<string, unknown>[])
    .map((e) => (e.productItem ?? e) as Record<string, unknown>)
    .filter((p) => p && p.id != null && p.title != null)
    .map((p): Anuncio => {
      const id = String(p.id);
      const fotos = Array.isArray(p.photos)
        ? (p.photos as Record<string, unknown>[]).map((f) => str(f.url)).filter((u): u is string => !!u)
        : [];
      if (!fotos.length && str(p.thumbnailUrl)) fotos.push(str(p.thumbnailUrl)!);
      const estadoTexto = str(p.status) ?? str(leer(p, 'itemStatus')) ?? str(leer(p, 'condition'));
      const base = precio(p.price) ?? NaN;
      const total = precio(p.totalItemPrice);
      const comision = precio(p.serviceFee) ?? (total != null && Number.isFinite(base) ? +(total - base).toFixed(2) : undefined);
      return {
        id: `vinted:${id}`,
        fuente: 'vinted',
        idFuente: id,
        titulo: str(p.title) ?? '',
        precio: base,
        comision,
        aceptaEnvio: true,
        estado: estadoDesdeTexto(estadoTexto),
        estadoTexto,
        fotos: fotos.map((u) => conHttps(u)!),
        vendedor: leer(p, 'user.id') != null ? { id: String(leer(p, 'user.id')), profesional: Boolean(leer(p, 'user.isBusiness')) } : undefined,
        url: 'https://www.vinted.es' + (str(p.url)?.replace(/^https?:\/\/[^/]+/, '') ?? `/items/${id}`),
        reservado: Boolean(p.isReserved),
        vendido: Boolean(p.isClosed ?? p.isSold),
      };
    });
  return { anuncios };
}

export const vinted: Fuente = {
  id: 'vinted',
  nombre: 'Vinted',
  entornos: ['dispositivo', 'servidor'],
  metodos: ['http', 'navegador'],
  buscar(consulta, filtros, ctx, metodo = 'http') {
    return ejecutar('vinted', metodo, ctx, async () => {
      const { html, status } = await obtenerHtml(ctx, urlBusquedaVinted(consulta, filtros), metodo, 'Vinted');
      const r = parseVinted(html);
      return { status, anuncios: filtrarPrecio(r.anuncios, filtros.precioMin, filtros.precioMax) };
    });
  },
};

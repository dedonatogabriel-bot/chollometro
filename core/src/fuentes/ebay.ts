import type { Anuncio, Contexto, Filtros, Fuente } from '../tipos';
import { jsonDe, pedir, qs } from '../util/red';
import { ejecutar, estadoDesdeTexto, fecha, filtrarPrecio, leer, num, str } from './comun';

/*
 * eBay.es mediante la API oficial Browse (gratuita con cuenta de desarrollador).
 * Autenticación "client credentials": no hace falta iniciar sesión, solo Client ID y Client Secret
 * de un keyset de PRODUCCIÓN. https://developer.ebay.com/api-docs/buy/browse/overview.html
 */

const TOKEN_URL = 'https://api.ebay.com/identity/v1/oauth2/token';
const SEARCH_URL = 'https://api.ebay.com/buy/browse/v1/item_summary/search';

let cacheToken: { clave: string; token: string; caduca: number } | undefined;

function base64(s: string): string {
  // btoa existe en navegadores, service workers y Node ≥ 16.
  return btoa(unescape(encodeURIComponent(s)));
}

async function token(ctx: Contexto): Promise<string> {
  const id = ctx.claves?.ebayClientId;
  const secreto = ctx.claves?.ebayClientSecret;
  if (!id || !secreto) throw new Error('eBay: faltan las claves (Client ID y Client Secret)');
  const ahora = (ctx.ahora ?? Date.now)();
  if (cacheToken && cacheToken.clave === id && cacheToken.caduca > ahora + 60_000) return cacheToken.token;
  const r = await pedir(ctx.http, {
    url: TOKEN_URL,
    method: 'POST',
    headers: { Authorization: `Basic ${base64(`${id}:${secreto}`)}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: qs({ grant_type: 'client_credentials', scope: 'https://api.ebay.com/oauth/api_scope' }),
  });
  if (r.status === 401) throw new Error('eBay: claves rechazadas (revisa Client ID y Client Secret de producción)');
  const j = jsonDe<{ access_token: string; expires_in: number }>(r, 'eBay token');
  cacheToken = { clave: id, token: j.access_token, caduca: ahora + j.expires_in * 1000 };
  return j.access_token;
}

const ORDEN: Record<string, string | undefined> = {
  recientes: 'newlyListed',
  precio_asc: 'price',
  precio_desc: '-price',
  relevancia: undefined,
};

export function urlBusquedaEbay(consulta: string, f: Filtros = {}): string {
  const filtros = ['itemLocationCountry:ES', 'deliveryCountry:ES'];
  if (f.precioMin != null || f.precioMax != null) {
    filtros.push(`price:[${f.precioMin ?? ''}..${f.precioMax ?? ''}]`, 'priceCurrency:EUR');
  }
  return SEARCH_URL + '?' + qs({ q: consulta, limit: 100, sort: f.orden ? ORDEN[f.orden] : undefined, filter: filtros.join(',') });
}

export function parseEbay(json: unknown): { anuncios: Anuncio[]; total?: number } {
  const items = leer(json, 'itemSummaries');
  const total = num(leer(json, 'total'));
  if (!Array.isArray(items)) {
    if (total === 0) return { anuncios: [], total: 0 };
    throw new Error('eBay: respuesta sin itemSummaries (¿ha cambiado el formato?)');
  }
  const anuncios = (items as Record<string, unknown>[]).map((o): Anuncio => {
    const id = str(o.itemId) ?? '';
    const envios = (Array.isArray(o.shippingOptions) ? o.shippingOptions : []) as Record<string, unknown>[];
    const envio = envios.map((e) => num(leer(e, 'shippingCost.value'))).find((v) => v != null);
    const fotos = [str(leer(o, 'image.imageUrl')), ...((Array.isArray(o.additionalImages) ? o.additionalImages : []) as unknown[]).map((i) => str(leer(i, 'imageUrl')))].filter(
      (u): u is string => !!u,
    );
    const pct = num(leer(o, 'seller.feedbackPercentage'));
    const condicion = str(o.condition);
    return {
      id: `ebay:${id}`,
      fuente: 'ebay',
      idFuente: id,
      titulo: str(o.title) ?? '',
      descripcion: str(o.shortDescription),
      precio: num(leer(o, 'price.value')) ?? NaN,
      envio,
      aceptaEnvio: true,
      ubicacion: [str(leer(o, 'itemLocation.city')), str(leer(o, 'itemLocation.postalCode'))].filter(Boolean).join(' ') || undefined,
      estado: estadoDesdeTexto(condicion),
      estadoTexto: condicion,
      fotos,
      vendedor: {
        nombre: str(leer(o, 'seller.username')),
        valoracion: pct != null ? pct / 20 : undefined,
        numValoraciones: num(leer(o, 'seller.feedbackScore')),
        profesional: leer(o, 'seller.sellerAccountType') === 'BUSINESS',
      },
      publicado: fecha(o.itemCreationDate),
      url: str(o.itemWebUrl) ?? `https://www.ebay.es/itm/${id}`,
      referencia: o.conditionId === '1000' ? 'nuevo' : undefined,
    };
  });
  return { anuncios, total };
}

export const ebay: Fuente = {
  id: 'ebay',
  nombre: 'eBay',
  entornos: ['dispositivo', 'servidor'],
  metodos: ['http'],
  buscar(consulta, filtros, ctx, metodo = 'http') {
    return ejecutar('ebay', metodo, ctx, async () => {
      const t = await token(ctx);
      const r = await pedir(ctx.http, {
        url: urlBusquedaEbay(consulta, filtros),
        headers: { Authorization: `Bearer ${t}`, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_ES', 'Accept-Language': 'es-ES' },
      });
      const res = parseEbay(jsonDe(r, 'eBay'));
      return { status: r.status, total: res.total, anuncios: filtrarPrecio(res.anuncios, filtros.precioMin, filtros.precioMax) };
    });
  },
};

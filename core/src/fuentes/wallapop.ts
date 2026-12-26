import type { Anuncio, Fuente } from '../tipos';
import { CABECERAS_NAVEGADOR, jsonDe, pedir, qs } from '../util/red';
import { distanciaKm, type Punto } from '../util/geo';
import { conHttps, ejecutar, estadoDesdeTexto, fecha, filtrarPrecio, leer, num, str } from './comun';

const ORDEN: Record<string, string | undefined> = {
  recientes: 'newest',
  precio_asc: 'price_low_to_high',
  precio_desc: 'price_high_to_low',
  relevancia: 'most_relevance',
};

/** Sin ubicación, la API usa la de la IP (desde EE. UU. devuelve 0 resultados): por defecto, centro de España. */
export const UBICACION_POR_DEFECTO = { lat: 40.4168, lon: -3.7038 };

export function urlBusquedaWallapop(consulta: string, f: Parameters<Fuente['buscar']>[1] = {}): string {
  return (
    'https://api.wallapop.com/api/v3/search?' +
    qs({
      keywords: consulta,
      source: 'search_box',
      order_by: ORDEN[f.orden ?? 'relevancia'],
      min_sale_price: f.precioMin,
      max_sale_price: f.precioMax,
      latitude: f.lat ?? UBICACION_POR_DEFECTO.lat,
      longitude: f.lon ?? UBICACION_POR_DEFECTO.lon,
      search_country: 'ES',
      distance_in_km: f.lat != null && f.radioKm ? f.radioKm : undefined,
    })
  );
}

/** Busca la lista de anuncios en las distintas formas que ha tenido la respuesta de la API. */
function listaItems(json: unknown): unknown[] {
  for (const ruta of ['data.section.payload.items', 'search_objects', 'data.section.items', 'items']) {
    const v = leer(json, ruta);
    if (Array.isArray(v)) return v;
  }
  throw new Error('Wallapop: no encuentro la lista de anuncios en la respuesta (¿ha cambiado el formato?)');
}

/**
 * La API no devuelve la distancia, solo las coordenadas (aproximadas) de cada anuncio:
 * con `origen` se calcula aquí. Sin origen no se pone, para no medir desde un sitio que nadie ha elegido.
 */
export function parseWallapop(json: unknown, origen?: Punto): Anuncio[] {
  return listaItems(json).map((it): Anuncio => {
    const o = it as Record<string, unknown>;
    const id = str(o.id) ?? '';
    const precio = num(leer(o, 'price.amount')) ?? num(o.price) ?? NaN;
    const imgs = (Array.isArray(o.images) ? o.images : []) as Record<string, unknown>[];
    const fotos = imgs
      .map((i) => str(leer(i, 'urls.big')) ?? str(leer(i, 'urls.medium')) ?? str(leer(i, 'original')) ?? str(leer(i, 'medium')))
      .filter((u): u is string => !!u)
      .map((u) => conHttps(u)!);
    const slug = str(o.web_slug);
    const ciudad = str(leer(o, 'location.city'));
    const cp = str(leer(o, 'location.postal_code'));
    const lat = num(leer(o, 'location.latitude'));
    const lon = num(leer(o, 'location.longitude'));
    return {
      id: `wallapop:${id}`,
      fuente: 'wallapop',
      idFuente: id,
      titulo: str(o.title) ?? '',
      descripcion: str(o.description),
      precio,
      aceptaEnvio: Boolean(leer(o, 'shipping.user_allows_shipping') ?? leer(o, 'shipping.item_is_shippable')),
      ubicacion: [ciudad, cp].filter(Boolean).join(' ') || undefined,
      distanciaKm: origen && lat != null && lon != null ? distanciaKm(origen, { lat, lon }) : undefined,
      estado: estadoDesdeTexto(str(leer(o, 'condition.text')) ?? str(o.condition)),
      estadoTexto: str(leer(o, 'condition.text')) ?? str(o.condition),
      fotos,
      vendedor: str(o.user_id) ? { id: str(o.user_id) } : undefined,
      publicado: fecha(o.created_at),
      actualizado: fecha(o.modified_at),
      url: slug ? `https://es.wallapop.com/item/${slug}` : `https://es.wallapop.com/item/${id}`,
      reservado: Boolean(leer(o, 'reserved.flag')),
      vendido: Boolean(leer(o, 'sold.flag')),
    };
  });
}

export const wallapop: Fuente = {
  id: 'wallapop',
  nombre: 'Wallapop',
  entornos: ['dispositivo', 'servidor'],
  metodos: ['http'],
  buscar(consulta, filtros, ctx, metodo = 'http') {
    return ejecutar('wallapop', metodo, ctx, async () => {
      const origen = filtros.lat != null && filtros.lon != null ? { lat: filtros.lat, lon: filtros.lon } : undefined;
      const pagina = async (f: typeof filtros) => {
        const r = await pedir(ctx.http, {
          url: urlBusquedaWallapop(consulta, f),
          headers: {
            'User-Agent': CABECERAS_NAVEGADOR['User-Agent']!,
            Accept: 'application/json, text/plain, */*',
            'Accept-Language': 'es-ES,es;q=0.9',
            'x-deviceos': '0',
            Origin: 'https://es.wallapop.com',
            Referer: 'https://es.wallapop.com/',
          },
        });
        const json = jsonDe(r, 'Wallapop');
        return { status: r.status, anuncios: filtrarPrecio(parseWallapop(json, origen), filtros.precioMin, filtros.precioMax) };
      };
      const cerca = await pagina(filtros);
      if (cerca.anuncios.length || !filtros.ampliarSiVacio || !origen || !filtros.radioKm) return cerca;
      const lejos = await pagina({ ...filtros, radioKm: undefined });
      const conEnvio = lejos.anuncios.filter((a) => a.aceptaEnvio);
      return { status: lejos.status, anuncios: conEnvio, ampliada: conEnvio.length > 0 };
    });
  },
};

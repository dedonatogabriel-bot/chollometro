import type { Anuncio, Filtros, Fuente } from '../tipos';
import { qs } from '../util/red';
import { decodificarHtml, parsePrecio, textoPlano } from '../util/texto';
import { ejecutar, obtenerHtml, pistaHtml, sinVerificacion } from './comun';

/*
 * Back Market (diciembre 2026): /es-es/search?q=… se renderiza en servidor con tarjetas
 * tarjetas `data-qa="productCard"` (título en `product-title`, precio tras "Precio reacondicionado:");
 * en el DOM renderizado, enlaces `<a href="/es-es/p/…">` con "Modelo … Desde 287,00 € 739,00 € nuevo".
 * Solo sirve como PRECIO DE REFERENCIA (reacondicionado y nuevo). Con curl da 403; con navegador real, 200.
 */

export function urlBusquedaBackmarket(consulta: string, _f: Filtros = {}): string {
  return 'https://www.backmarket.es/es-es/search?' + qs({ q: consulta });
}

/** Tarjetas de producto del HTML servido (data-qa="productCard"): el enlace solo envuelve el título y el precio va aparte. */
function parseTarjetas(html: string): Anuncio[] {
  const out: Anuncio[] = [];
  for (const b of html.split(/data-qa="productCard"/).slice(1)) {
    const bloque = b.slice(0, 12000);
    const ruta = bloque.match(/href="(\/es-es\/p\/[^"#?]+)/)?.[1];
    const titulo = bloque.match(/data-test="product-title"[^>]*>([^<]+)</)?.[1];
    const precioHtml = bloque.match(/Precio reacondicionado:([\s\S]*?)<\/p>/)?.[1];
    if (!ruta || !titulo || !precioHtml) continue;
    const precio = parsePrecio(decodificarHtml(precioHtml.replace(/<[^>]*>/g, '')));
    const nuevo = bloque.match(/nuevo vale ([\d.,]+)/)?.[1];
    const img = bloque.match(/data-test="product-card-image"[^>]*?src="([^"]+)"/)?.[1];
    out.push(referencia(decodificarHtml(ruta), decodificarHtml(titulo).trim(), precio, nuevo ? parsePrecio(nuevo) : undefined, img));
  }
  return out;
}

/** Enlaces que contienen todo el texto de la tarjeta (DOM renderizado en el navegador oculto). */
function parseEnlaces(html: string): Anuncio[] {
  const out: Anuncio[] = [];
  const re = /<a\b[^>]*href="(\/es-es\/p\/[^"#?]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/g;
  for (const m of html.matchAll(re)) {
    const texto = textoPlano(m[2]!);
    const pm = texto.match(/^(.*?)\s*Desde\s*([\d.,]+)\s*€(?:\s*([\d.,]+)\s*€\s*nuevo)?/i);
    if (!pm) continue;
    const img = m[2]!.match(/<img[^>]*src="([^"]+)"/)?.[1];
    out.push(referencia(decodificarHtml(m[1]!), pm[1]!.trim(), parsePrecio(pm[2]!), pm[3] ? parsePrecio(pm[3]) : undefined, img));
  }
  return out;
}

function referencia(ruta: string, titulo: string, precio: number, nuevo: number | undefined, img?: string): Anuncio {
  const slug = ruta.replace('/es-es/p/', '');
  return {
    id: `backmarket:${slug}`,
    fuente: 'backmarket',
    idFuente: slug,
    titulo,
    precio,
    aceptaEnvio: true,
    envio: 0,
    estado: 'como_nuevo',
    estadoTexto: 'Reacondicionado' + (nuevo ? ` (nuevo: ${nuevo} €)` : ''),
    fotos: img ? [decodificarHtml(img)] : [],
    url: 'https://www.backmarket.es' + ruta,
    referencia: 'reacondicionado',
    vendedor: { nombre: 'Back Market', profesional: true, verificado: true },
  };
}

export function parseBackmarket(html: string): Anuncio[] {
  sinVerificacion(html, 'Back Market');
  const todos = [...parseTarjetas(html), ...parseEnlaces(html)];
  const vistos = new Set<string>();
  const out = todos.filter((a) => Number.isFinite(a.precio) && !vistos.has(a.idFuente) && vistos.add(a.idFuente));
  if (!out.length) {
    const enlaces = (html.match(/href="\/es-es\/p\//g) ?? []).length;
    throw new Error(`Back Market: no encuentro productos con precio (¿bloqueo o cambio de formato?) ${pistaHtml(html)} enlaces /p/: ${enlaces}`);
  }
  return out;
}

export const backmarket: Fuente = {
  id: 'backmarket',
  nombre: 'Back Market',
  entornos: ['dispositivo'],
  metodos: ['http', 'navegador'],
  buscar(consulta, filtros, ctx, metodo = 'http') {
    return ejecutar('backmarket', metodo, ctx, async () => {
      const { html, status } = await obtenerHtml(ctx, urlBusquedaBackmarket(consulta, filtros), metodo, 'Back Market');
      return { status, anuncios: parseBackmarket(html) };
    });
  },
};

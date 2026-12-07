import type { Anuncio, Filtros, Fuente } from '../tipos';
import { qs } from '../util/red';
import { decodificarHtml, parsePrecio, textoPlano } from '../util/texto';
import { ejecutar, filtrarPrecio, obtenerHtml, pistaHtml, sinVerificacion } from './comun';

/*
 * Todocolección (diciembre 2026): /buscador?bu=… se renderiza en servidor. Cada lote es un
 * `<div class="card-lote …" data-testid="ID">` con el título en `#lot-title-ID` y el precio en `.card-price`.
 * Con curl da 403 (huella del cliente); con un navegador real, 200.
 */

export function urlBusquedaTodocoleccion(consulta: string, _f: Filtros = {}): string {
  return 'https://www.todocoleccion.net/buscador?' + qs({ bu: consulta });
}

export function parseTodocoleccion(html: string): Anuncio[] {
  sinVerificacion(html, 'Todocolección');
  const bloques = html.split(/<div class="card-lote\b/).slice(1);
  if (!bloques.length && !/no hemos encontrado|0 resultados|sin resultados/i.test(html)) {
    throw new Error('Todocolección: no encuentro lotes en la página (¿bloqueo o cambio de formato?) ' + pistaHtml(html));
  }
  const out: Anuncio[] = [];
  for (const b of bloques) {
    const id = b.match(/data-testid="(\d+)"/)?.[1] ?? b.match(/id="lot-title-(\d+)"/)?.[1];
    if (!id) continue;
    const a = b.match(/<a[^>]*id="lot-title-\d+"[^>]*>/)?.[0] ?? '';
    const href = a.match(/href="([^"]+)"/)?.[1];
    const titulo = decodificarHtml(a.match(/title="([^"]*)"/)?.[1] ?? '');
    const precioTxt = b.match(/class="card-price[^"]*"[^>]*>([\s\S]*?)<\/span>/)?.[1];
    const img = b.match(/srcset="(https:[^"\s]+\.jpg)[^"]*"/)?.[1] ?? b.match(/<img[^>]*src="(https:[^"]+)"/)?.[1];
    out.push({
      id: `todocoleccion:${id}`,
      fuente: 'todocoleccion',
      idFuente: id,
      titulo,
      precio: precioTxt ? parsePrecio(textoPlano(precioTxt)) : NaN,
      aceptaEnvio: true,
      estado: 'desconocido',
      fotos: img ? [decodificarHtml(img).replace(/\?.*$/, '')] : [],
      url: href ? new URL(decodificarHtml(href), 'https://www.todocoleccion.net').toString() : `https://www.todocoleccion.net/x${id}`,
    });
  }
  return out;
}

export const todocoleccion: Fuente = {
  id: 'todocoleccion',
  nombre: 'Todocolección',
  entornos: ['dispositivo'],
  metodos: ['http', 'navegador'],
  buscar(consulta, filtros, ctx, metodo = 'http') {
    return ejecutar('todocoleccion', metodo, ctx, async () => {
      const { html, status } = await obtenerHtml(ctx, urlBusquedaTodocoleccion(consulta, filtros), metodo, 'Todocolección');
      return { status, anuncios: filtrarPrecio(parseTodocoleccion(html), filtros.precioMin, filtros.precioMax) };
    });
  },
};

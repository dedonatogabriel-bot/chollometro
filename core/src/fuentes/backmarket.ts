import type { Anuncio, Filtros, Fuente } from '../tipos';
import { qs } from '../util/red';
import { decodificarHtml, parsePrecio, textoPlano } from '../util/texto';
import { ejecutar, obtenerHtml } from './comun';

/*
 * Back Market (diciembre 2026): /es-es/search?q=… se renderiza en servidor con tarjetas
 * `<a href="/es-es/p/modelo">` cuyo texto es "Modelo … Desde 287,00 € 739,00 € nuevo".
 * Solo sirve como PRECIO DE REFERENCIA (reacondicionado y nuevo). Con curl da 403; con navegador real, 200.
 */

export function urlBusquedaBackmarket(consulta: string, _f: Filtros = {}): string {
  return 'https://www.backmarket.es/es-es/search?' + qs({ q: consulta });
}

export function parseBackmarket(html: string): Anuncio[] {
  const out: Anuncio[] = [];
  const vistos = new Set<string>();
  const re = /<a\b[^>]*href="(\/es-es\/p\/[^"#?]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/g;
  for (const m of html.matchAll(re)) {
    const ruta = decodificarHtml(m[1]!);
    const texto = textoPlano(m[2]!);
    const pm = texto.match(/^(.*?)\s*Desde\s*([\d.,]+)\s*€(?:\s*([\d.,]+)\s*€\s*nuevo)?/i);
    if (!pm || vistos.has(ruta)) continue;
    vistos.add(ruta);
    const img = m[2]!.match(/<img[^>]*src="([^"]+)"/)?.[1];
    const titulo = pm[1]!.trim();
    const reacond = parsePrecio(pm[2]!);
    const slug = ruta.replace('/es-es/p/', '');
    out.push({
      id: `backmarket:${slug}`,
      fuente: 'backmarket',
      idFuente: slug,
      titulo,
      precio: reacond,
      aceptaEnvio: true,
      envio: 0,
      estado: 'como_nuevo',
      estadoTexto: 'Reacondicionado' + (pm[3] ? ` (nuevo: ${parsePrecio(pm[3])} €)` : ''),
      fotos: img ? [decodificarHtml(img)] : [],
      url: 'https://www.backmarket.es' + ruta,
      referencia: 'reacondicionado',
      vendedor: { nombre: 'Back Market', profesional: true, verificado: true },
    });
  }
  if (!out.length && !/0 resultados|no hemos encontrado|ningún resultado/i.test(html)) {
    throw new Error('Back Market: no encuentro productos en la página (¿bloqueo o cambio de formato?)');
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

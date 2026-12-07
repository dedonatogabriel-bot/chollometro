import type { Analizado } from './analizar';
import type { Nube } from './estadistica';

export interface Oferta {
  /** Precio sugerido para ofrecer (sobre el precio del anuncio, sin envío). */
  oferta: number;
  /** Cuánto hay que bajar, en %. */
  descuento: number;
  /** Margen real: true si hay hueco para negociar. */
  negociable: boolean;
  motivos: string[];
  mensaje: string;
}

/**
 * Oferta sugerida por fórmula (sin IA): baja más cuanto más caro respecto a la mediana, cuanto más
 * tiempo lleva publicado y si es de particular; con suelo en el P25 del grupo (más abajo es poco creíble).
 */
export function sugerirOferta(a: Analizado, nube: Nube | undefined): Oferta {
  const precio = a.anuncio.precio;
  const extras = a.coste - precio;
  const motivos: string[] = [];
  let d = 0.05;
  motivos.push('Margen habitual de regateo (5 %)');
  if (a.vsMediana != null && a.vsMediana > 0) {
    const extra = Math.min(0.12, a.vsMediana * 0.5);
    d += extra;
    motivos.push(`Está un ${Math.round(a.vsMediana * 100)} % por encima de la mediana`);
  }
  if (a.dias != null) {
    if (a.dias > 30) {
      d += 0.06;
      motivos.push(`Lleva ${Math.round(a.dias)} días publicado`);
    } else if (a.dias > 7) {
      d += 0.03;
      motivos.push(`Lleva ${Math.round(a.dias)} días publicado`);
    }
  }
  if (a.anuncio.vendedor?.profesional) d -= 0.03; // las tiendas regatean menos
  if (a.etiqueta === 'chollo') {
    d = 0;
    motivos.length = 0;
    motivos.push('Ya está muy por debajo del mercado: mejor no regatear y comprar antes de que se lo lleven');
  }
  d = Math.max(0, Math.min(0.25, d));
  let oferta = Math.round(precio * (1 - d));
  if (nube) {
    const suelo = Math.max(0, Math.round(nube.p25 - extras));
    if (oferta < suelo) {
      oferta = Math.min(precio, suelo);
      motivos.push(`Suelo en el P25 del mercado (${Math.round(nube.p25)} €)`);
    }
  }
  const descuento = precio > 0 ? Math.round((1 - oferta / precio) * 100) : 0;
  const mensaje =
    oferta >= precio
      ? `Hola, me interesa «${a.anuncio.titulo}» por ${precio} €. ¿Sigue disponible? Puedo cerrarlo hoy mismo.`
      : `Hola, me interesa «${a.anuncio.titulo}». He estado mirando el mercado y por este modelo se está pagando alrededor de ${nube ? Math.round(nube.p50) : precio} €. ¿Te encajaría ${oferta} €? Puedo cerrarlo hoy mismo.`;
  return { oferta, descuento, negociable: oferta < precio, motivos, mensaje };
}

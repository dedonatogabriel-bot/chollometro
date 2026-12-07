import type { Anuncio, FuenteId, ResultadoFuente } from '@chollometro/core';

/** Datos de ejemplo (sintéticos) para ver la interfaz sin red: se activa con ?demo en la URL. */

function semilla(n: number) {
  let s = n;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

const COLORES = [['#1f2937', '#6b7280'], ['#0e3a5f', '#38bdf8'], ['#4a1d3d', '#f472b6'], ['#14532d', '#4ade80'], ['#3f3f46', '#e4e4e7'], ['#7c2d12', '#fb923c']];

function foto(i: number, etiqueta: string): string {
  const [a, b] = COLORES[i % COLORES.length]!;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="500" fill="#10131b"/><rect x="110" y="60" width="180" height="380" rx="30" fill="url(#g)" stroke="#2b3142" stroke-width="6"/><rect x="170" y="74" width="60" height="14" rx="7" fill="#0b0d12"/><text x="200" y="260" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#fff" fill-opacity=".85">${etiqueta}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

export function resultadosDemo(): ResultadoFuente[] {
  const r = semilla(7);
  const ahora = Date.now();
  const fuentes: FuenteId[] = ['wallapop', 'vinted', 'milanuncios', 'wallapop', 'vinted', 'milanuncios', 'wallapop', 'todocoleccion'];
  const estados = ['Como nuevo', 'Muy bueno', 'Bueno', 'Aceptable'];
  const ciudades = ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Bilbao', 'Zaragoza', 'Málaga', 'Córdoba'];
  const lista: Anuncio[] = [];
  const caps = [128, 128, 128, 256, 128, 512];
  for (let i = 0; i < 46; i++) {
    const f = fuentes[i % fuentes.length]!;
    const cap = caps[i % caps.length]!;
    const base = cap === 128 ? 300 : cap === 256 ? 360 : 440;
    const precio = Math.round(base + (r() - 0.45) * 90);
    const est = estados[Math.floor(r() * estados.length)]!;
    const bat = 78 + Math.floor(r() * 22);
    lista.push({
      id: `${f}:d${i}`,
      fuente: f,
      idFuente: `d${i}`,
      titulo: `iPhone 13 ${cap}GB ${['azul', 'negro', 'rosa', 'blanco', 'verde'][i % 5]}`,
      descripcion: `${est}. Batería al ${bat}%. ${i % 3 === 0 ? 'Con caja y cargador original. ' : ''}${i % 7 === 0 ? 'Factura de compra y garantía. ' : ''}Entrego en mano o envío.`,
      precio,
      envio: f === 'wallapop' ? 4.5 : undefined,
      comision: f === 'vinted' ? +(precio * 0.05 + 0.7).toFixed(2) : undefined,
      estado: est === 'Como nuevo' ? 'como_nuevo' : est === 'Muy bueno' ? 'muy_bueno' : est === 'Bueno' ? 'bueno' : 'aceptable',
      estadoTexto: est,
      fotos: [foto(i, `iPhone 13 · ${cap}`), foto(i + 1, 'trasera')],
      ubicacion: ciudades[i % ciudades.length],
      distanciaKm: f === 'milanuncios' ? undefined : Math.round(r() * 300) / 10,
      aceptaEnvio: i % 4 !== 0,
      publicado: ahora - Math.floor(r() * 25 * 86400000),
      vendedor: f === 'vinted' ? { valoracion: 3.8 + r() * 1.2, numValoraciones: Math.floor(r() * 180), verificado: true } : f === 'milanuncios' && i % 5 === 0 ? { profesional: true } : undefined,
      url: 'https://example.com/' + i,
    });
  }
  // casos especiales para ver chollo, trampa y precio sospechoso
  lista.push({ ...lista[0]!, id: 'wallapop:chollo', idFuente: 'chollo', titulo: 'iPhone 13 128GB precintado con factura', descripcion: 'A estrenar, precintado, factura y garantía de 2 años. Batería 100%.', precio: 232, estado: 'nuevo', estadoTexto: 'Nuevo', publicado: ahora - 3600_000 * 2, vendedor: { valoracion: 4.9, numValoraciones: 130 } });
  lista.push({ ...lista[1]!, id: 'vinted:icloud', idFuente: 'icloud', titulo: 'iPhone 13 128GB bloqueado icloud', precio: 120, fuente: 'vinted' });
  lista.push({ ...lista[2]!, id: 'milanuncios:sosp', idFuente: 'sosp', titulo: 'iPhone 13 128GB', descripcion: 'Solo Bizum o transferencia, hablamos por WhatsApp', precio: 85, fotos: [lista[2]!.fotos[0]!], fuente: 'milanuncios' });
  lista.push({ ...lista[3]!, id: 'wallapop:caro', idFuente: 'caro', titulo: 'iPhone 13 128GB', precio: 459, publicado: ahora - 41 * 86400000 });
  const ref: Anuncio = { id: 'backmarket:iphone-13', fuente: 'backmarket', idFuente: 'iphone-13', titulo: 'iPhone 13', precio: 286, estado: 'como_nuevo', estadoTexto: 'Reacondicionado (nuevo: 739 €)', fotos: [], url: 'https://www.backmarket.es/es-es/p/iphone-13', referencia: 'reacondicionado' };
  const por = (f: FuenteId, as: Anuncio[], ms: number): ResultadoFuente => ({ fuente: f, metodo: 'http', ok: true, ms, anuncios: as, status: 200 });
  const de = (f: FuenteId) => lista.filter((a) => a.fuente === f);
  return [
    por('wallapop', de('wallapop'), 260),
    por('vinted', de('vinted'), 1100),
    por('milanuncios', de('milanuncios'), 640),
    por('todocoleccion', de('todocoleccion'), 430),
    { ...por('backmarket', [ref], 3100), metodo: 'navegador' },
    { fuente: 'ebay', metodo: 'http', ok: false, ms: 0, anuncios: [], error: 'eBay: faltan las claves (Client ID y Client Secret)' },
  ];
}

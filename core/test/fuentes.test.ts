import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  diagnosticar,
  ebay,
  informeMarkdown,
  parseBackmarket,
  parseEbay,
  parseMilanuncios,
  parsePrecio,
  parseTodocoleccion,
  parseVinted,
  parseWallapop,
  wallapop,
  buscarEnTodas,
  juntarAnuncios,
  vaciarCache,
  type HttpFn,
} from '../src';

const fx = (n: string) => readFileSync(join(__dirname, 'fixtures', n), 'utf8');

describe('utilidades', () => {
  it('parsePrecio entiende formatos españoles e ingleses', () => {
    expect(parsePrecio('5,00 €')).toBe(5);
    expect(parsePrecio('1.234,50 €')).toBe(1234.5);
    expect(parsePrecio('240.00')).toBe(240);
    expect(parsePrecio('1.234')).toBe(1234);
    expect(parsePrecio('1,234.50')).toBe(1234.5);
    expect(parsePrecio(389)).toBe(389);
    expect(parsePrecio('gratis')).toBeNaN();
  });
});

describe('contrato: Wallapop', () => {
  it('normaliza la respuesta de la API v3', () => {
    const a = parseWallapop(JSON.parse(fx('wallapop.json')));
    expect(a).toHaveLength(2);
    expect(a[0]).toMatchObject({
      id: 'wallapop:abc123',
      precio: 350,
      aceptaEnvio: true,
      ubicacion: 'Madrid 28001',
      url: 'https://es.wallapop.com/item/iphone-13-128gb-123',
      fotos: ['https://cdn.wallapop.com/b.jpg'],
    });
    expect(a[1]!.reservado).toBe(true);
    expect(a[1]!.aceptaEnvio).toBe(false);
  });
  it('calcula la distancia con las coordenadas del anuncio (la API no la da)', async () => {
    const json = JSON.parse(fx('wallapop.json'));
    expect(parseWallapop(json)[0]!.distanciaKm).toBeUndefined();
    const http: HttpFn = async () => ({ status: 200, headers: {}, body: JSON.stringify(json) });
    const r = await wallapop.buscar('iphone', { lat: 40.4168, lon: -3.7038, radioKm: 50 }, { http });
    expect(r.anuncios[0]!.distanciaKm).toBeCloseTo(3.1, 1);
    expect(r.anuncios[1]!.distanciaKm).toBeGreaterThan(300);
    const sinCoordenadas = { items: [{ ...json.data.section.payload.items[0], location: { city: 'Madrid' } }] };
    expect(parseWallapop(sinCoordenadas, { lat: 40.4168, lon: -3.7038 })[0]!.distanciaKm).toBeUndefined();
  });
  it('sin nada en el radio, busca en toda España lo que admite envío solo si se pide', async () => {
    const urls: string[] = [];
    const vacia = JSON.stringify({ data: { section: { payload: { title: 'No hay resultados', items: [] } } } });
    const http: HttpFn = async (p) => { urls.push(p.url); return { status: 200, headers: {}, body: p.url.includes('distance_in_km') ? vacia : fx('wallapop.json') }; };
    const zona = { lat: 43.3715, lon: -8.399, radioKm: 50 };
    const estricta = await wallapop.buscar('steam deck', zona, { http });
    expect(estricta).toMatchObject({ ok: true, anuncios: [] });
    expect(urls).toHaveLength(1);
    const amplia = await wallapop.buscar('steam deck', { ...zona, ampliarSiVacio: true }, { http });
    expect(amplia.ampliada).toBe(true);
    expect(amplia.anuncios.map((a) => a.id)).toEqual(['wallapop:abc123']); // la funda de Bilbao no admite envío
    expect(amplia.anuncios[0]!.distanciaKm).toBeGreaterThan(400);
  });
  it('avisa claramente si cambia el formato', () => {
    expect(() => parseWallapop({ otra: 1 })).toThrow(/formato/);
  });
});

describe('contrato: Vinted', () => {
  it('extrae los anuncios del flight RSC repartido en varios trozos', () => {
    const { anuncios } = parseVinted(fx('vinted.html'));
    expect(anuncios).toHaveLength(2);
    expect(anuncios[0]).toMatchObject({
      id: 'vinted:11117562276',
      precio: 240,
      comision: 12.7,
      estado: 'muy_bueno',
      url: 'https://www.vinted.es/items/11117562276-iphone-13-128gb-perfecto-estado-86',
    });
    expect(anuncios[1]!.comision).toBe(15.7);
    expect(anuncios[1]!.vendedor?.profesional).toBe(true);
  });
  it('detecta un cambio de formato', () => {
    expect(() => parseVinted('<html>nada</html>')).toThrow(/formato/);
  });
});

describe('contrato: Milanuncios', () => {
  it('lee __INITIAL_PROPS__ y descarta los "busco"', () => {
    const { anuncios, total } = parseMilanuncios(fx('milanuncios.html'));
    expect(total).toBe(1391);
    expect(anuncios.map((a) => a.idFuente)).toEqual(['610599875', '2']);
    expect(anuncios[0]).toMatchObject({
      precio: 389,
      estado: 'como_nuevo',
      ubicacion: 'Córdoba',
      reservado: false,
      url: 'https://www.milanuncios.com/iphone/iphone-13-610599875.htm',
    });
    expect(anuncios[0]!.fotos[0]).toBe('https://images.milanuncios.com/api/v1/ma-ad-media-pro/images/21bf?rule=hw1200');
    expect(anuncios[1]!.reservado).toBe(true);
  });
});

describe('contrato: eBay', () => {
  it('normaliza item_summary/search', () => {
    const { anuncios, total } = parseEbay(JSON.parse(fx('ebay.json')));
    expect(total).toBe(2);
    expect(anuncios[0]).toMatchObject({ precio: 329.99, envio: 4.99, estado: 'bueno', ubicacion: 'Valencia 46001' });
    expect(anuncios[0]!.vendedor).toMatchObject({ valoracion: 4.975, numValoraciones: 1300 });
    expect(anuncios[1]).toMatchObject({ estado: 'nuevo', referencia: 'nuevo' });
  });
  it('sin claves falla con un mensaje claro y sin lanzar', async () => {
    const http: HttpFn = async () => ({ status: 200, headers: {}, body: '{}' });
    const r = await ebay.buscar('iphone', {}, { http });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/claves/);
  });
});

describe('contrato: Todocolección', () => {
  it('lee las tarjetas de lote', () => {
    const a = parseTodocoleccion(fx('todocoleccion.html'));
    expect(a).toHaveLength(2);
    expect(a[0]).toMatchObject({ idFuente: '719302065', titulo: 'CAJA VACIA IPHONE 13 MIDNIGHT 126 GB', precio: 5 });
    expect(a[0]!.fotos[0]).toBe('https://cloud10.todocoleccion.online/x/719302065.jpg');
    expect(a[1]).toMatchObject({ titulo: 'IPHONE 13 PRO & CARGADOR', precio: 1234.5 });
  });
});

describe('contrato: Back Market', () => {
  it('lee precio reacondicionado y nuevo de referencia', () => {
    const a = parseBackmarket(fx('backmarket.html'));
    expect(a.map((x) => x.titulo)).toEqual(['iPhone 13 128 GB', 'iPhone 13', 'iPhone 13 mini']);
    expect(a[0]).toMatchObject({ precio: 1286, idFuente: 'iphone-13-128-gb-verde-libre/0d36dce6' });
    expect(a[0]!.estadoTexto).toContain('739');
    a.shift();
    expect(a[0]).toMatchObject({ precio: 287, referencia: 'reacondicionado', url: 'https://www.backmarket.es/es-es/p/iphone-13' });
    expect(a[0]!.estadoTexto).toContain('739');
  });
});

describe('robustez', () => {
  it('un 403 se registra como error sin tumbar al resto', async () => {
    const http: HttpFn = async (p) =>
      p.url.includes('wallapop') ? { status: 200, headers: {}, body: fx('wallapop.json') } : { status: 403, headers: {}, body: 'Forbidden' };
    const inf = await diagnosticar({ http }, { entorno: 'test' });
    const w = inf.filas.find((f) => f.fuente === 'wallapop')!;
    expect(w.ok).toBe(true);
    expect(w.resultados).toBe(2);
    const v = inf.filas.find((f) => f.fuente === 'vinted')!;
    expect(v).toMatchObject({ ok: false, status: 403 });
    expect(informeMarkdown(inf)).toContain('| Wallapop | http | ✅ | 200 |');
  });
  it('reintenta ante 5xx y se recupera', async () => {
    let n = 0;
    const http: HttpFn = async () => (++n < 2 ? { status: 503, headers: {}, body: '' } : { status: 200, headers: {}, body: fx('wallapop.json') });
    const r = await wallapop.buscar('iphone', {}, { http });
    expect(r.ok).toBe(true);
    expect(n).toBe(2);
  });
});

describe('buscador en paralelo', () => {
  const rapido = (html: Record<string, string>): HttpFn => async (p) => {
    const host = Object.keys(html).find((h) => p.url.includes(h));
    return host ? { status: 200, headers: {}, body: html[host]! } : { status: 403, headers: {}, body: 'no' };
  };

  it('avisa a cada fuente según responde, aunque otras fallen, y usa la caché', async () => {
    vaciarCache();
    let llamadas = 0;
    const base = rapido({ 'api.wallapop.com': fx('wallapop.json'), 'www.vinted.es': fx('vinted.html') });
    const http: HttpFn = async (p) => (llamadas++, base(p));
    const orden: string[] = [];
    const rs = await buscarEnTodas('iphone 13', {}, { http }, { alResponder: (r) => orden.push(`${r.fuente}:${r.ok}`) });
    expect(rs).toHaveLength(6);
    expect(orden).toContain('wallapop:true');
    expect(orden).toContain('vinted:true');
    expect(orden).toContain('milanuncios:false');
    const { anuncios } = juntarAnuncios(rs);
    expect(anuncios.map((a) => a.fuente).sort()).toEqual(['vinted', 'vinted', 'wallapop', 'wallapop']);
    const antes = llamadas;
    await buscarEnTodas('iphone 13', {}, { http }, { fuentes: ['wallapop'] });
    expect(llamadas).toBe(antes); // servido desde caché
    await buscarEnTodas('iphone 13', {}, { http }, { fuentes: ['wallapop'], forzar: true });
    expect(llamadas).toBe(antes + 1);
  });

  it('prueba el segundo método si el primero falla', async () => {
    vaciarCache();
    const http: HttpFn = async () => ({ status: 403, headers: {}, body: 'Just a moment...' });
    const navegador = async (o: { url: string }) => ({ html: fx('todocoleccion.html'), url: o.url });
    const [r] = await buscarEnTodas('iphone', {}, { http, navegador }, { fuentes: ['todocoleccion'], plan: { todocoleccion: ['http', 'navegador'] } });
    expect(r!.ok).toBe(true);
    expect(r!.metodo).toBe('navegador');
    expect(r!.anuncios).toHaveLength(2);
  });

  it('si una web pide verificación no insiste con otro método y la deja en pausa', async () => {
    vaciarCache();
    let n = 0;
    const html = '<html><head><title>Pardon Our Interruption</title></head><body>captcha</body></html>';
    const http: HttpFn = async () => (n++, { status: 200, headers: {}, body: html });
    const navegador = async (o: { url: string }) => (n++, { html, url: o.url });
    const [r] = await buscarEnTodas('iphone', {}, { http, navegador }, { fuentes: ['milanuncios'] });
    expect(r!.ok).toBe(false);
    expect(r!.error).toContain('verificación humana');
    expect(n).toBe(1); // no probó el navegador
    await buscarEnTodas('iphone', {}, { http, navegador }, { fuentes: ['milanuncios'] });
    expect(n).toBe(1); // en pausa: ni siquiera pregunta
    await buscarEnTodas('iphone', {}, { http, navegador }, { fuentes: ['milanuncios'], forzar: true });
    expect(n).toBe(2); // «Actualizar» sí reintenta
  });

  it('en servidor solo consulta las fuentes que funcionan allí', async () => {
    vaciarCache();
    const http = rapido({});
    const rs = await buscarEnTodas('iphone', {}, { http }, { entorno: 'servidor' });
    expect(rs.map((r) => r.fuente).sort()).toEqual(['ebay', 'vinted', 'wallapop']);
  });
});


describe('Vinted: detalle del artículo', () => {
  it('saca todas las fotos y la descripción', async () => {
    const { parseDetalleVinted } = await import('../src/fuentes/vinted');
    const ld = '{"@type":"Product","description":"Muy buen estado\\n83% batería","image":"https://i/1.webp"}';
    const fotos = JSON.stringify([{ url: 'https://i/1.webp' }, { url: 'https://i/2.webp' }, { url: 'https://i/3.webp' }]);
    const flight = `x:{"a":{"photos":[{"url":"https://i/1.webp"}]},"photos":${fotos}}`;
    const html = `<script type="application/ld+json">${ld}</script><script>self.__next_f.push([1,${JSON.stringify(flight)}])</script>`;
    const d = parseDetalleVinted(html);
    expect(d.fotos).toEqual(['https://i/1.webp', 'https://i/2.webp', 'https://i/3.webp']);
    expect(d.descripcion).toContain('83% batería');
  });
});

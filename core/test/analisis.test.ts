import { describe, expect, it } from 'vitest';
import { analizar, capacidad, bateria, extraerAtributos, mediana, nubeDe, sinExtremos, sugerirOferta, type Anuncio } from '../src';

const AHORA = Date.parse('2026-12-07T12:00:00Z');
let n = 0;
function an(titulo: string, precio: number, o: Partial<Anuncio> = {}): Anuncio {
  n++;
  return {
    id: `wallapop:${n}`,
    fuente: 'wallapop',
    idFuente: String(n),
    titulo,
    precio,
    estado: 'bueno',
    fotos: ['a.jpg', 'b.jpg'],
    url: 'https://x/' + n,
    aceptaEnvio: true,
    publicado: AHORA - 3 * 86_400_000,
    ...o,
  };
}
/** Mercado sintético de iPhone 13 128 GB: precios entre 280 y 340 €. */
function mercado(): Anuncio[] {
  const ps = [280, 285, 290, 295, 300, 300, 305, 310, 315, 320, 325, 330, 335, 340];
  return ps.map((p, i) => an(`iPhone 13 128GB ${i % 2 ? 'azul' : 'negro'}`, p, { descripcion: 'Funciona perfectamente' }));
}

describe('atributos', () => {
  it('extrae capacidad y batería', () => {
    expect(capacidad('iPhone 13 128GB')).toBe(128);
    expect(capacidad('iPhone 13 pro 1 TB')).toBe(1024);
    expect(capacidad('iPhone 13 128 GB 4GB RAM')).toBe(128);
    expect(capacidad('iPhone 13')).toBeUndefined();
    expect(bateria('Batería al 92%')).toBe(92);
    expect(bateria('salud de batería: 85 %')).toBe(85);
    expect(bateria('descuento 20%')).toBeUndefined();
    const a = extraerAtributos('iPhone 13 128GB', 'Con caja original y factura. Sin garantía.');
    expect(a).toMatchObject({ capacidadGb: 128, conCaja: true, conFactura: true, conGarantia: false });
  });
});

describe('estadística', () => {
  it('quita extremos con MAD pero no con pocos datos', () => {
    const xs = [100, 102, 98, 101, 99, 100, 103, 97, 5, 900];
    const ok = sinExtremos(xs);
    expect(ok.slice(-2)).toEqual([false, false]);
    expect(sinExtremos([1, 1000, 5]).every(Boolean)).toBe(true);
    expect(mediana([1, 2, 3, 4])).toBe(2.5);
    expect(nubeDe([10, 20, 30, 40, 50])).toMatchObject({ p25: 20, p50: 30, p75: 40, n: 5 });
  });
});

describe('analizar', () => {
  it('descarta fundas, búsquedas y otros modelos y puntúa el resto', () => {
    const lista = [
      ...mercado(),
      an('Funda iPhone 13', 5),
      an('Busco iPhone 13', 200),
      an('iPhone 13 Pro 128GB', 520),
      an('Samsung S21', 200),
    ];
    const r = analizar(lista, 'iphone 13', { ahora: AHORA });
    expect(r.analizados).toHaveLength(14);
    const motivos = r.descartados.map((d) => d.anuncio.titulo + ' → ' + d.motivo).join('\n');
    expect(motivos).toContain('Funda iPhone 13');
    expect(motivos).toContain('Busco iPhone 13');
    expect(motivos).toContain('iPhone 13 Pro 128GB');
    expect(motivos).toContain('Samsung S21');
    expect(r.nube!.p50).toBeGreaterThan(300 - 15);
    expect(r.nube!.p50).toBeLessThan(310);
  });

  it('el más barato y limpio es chollo; el caro es caro; ordena por nota', () => {
    const lista = [...mercado(), an('iPhone 13 128GB precintado con factura', 255, { descripcion: 'A estrenar, con garantía' }), an('iPhone 13 128GB', 420)];
    const r = analizar(lista, 'iphone 13', { ahora: AHORA });
    const barato = r.analizados.find((x) => x.anuncio.precio === 255)!;
    const caro = r.analizados.find((x) => x.anuncio.precio === 420)!;
    expect(barato.etiqueta).toBe('chollo');
    expect(barato.nota).toBeGreaterThanOrEqual(75);
    expect(barato.chips.some((c) => c.texto.includes('vs mediana') && c.tono === 'bueno')).toBe(true);
    expect(caro.etiqueta).toBe('caro');
    expect(r.analizados[0]!.anuncio.precio).toBe(255);
    expect(barato.nota).toBeGreaterThan(caro.nota + 20);
  });

  it('un precio sospechosamente bajo o con trampa NO es chollo y lleva bandera', () => {
    const lista = [...mercado(), an('iPhone 13 128GB', 90), an('iPhone 13 128GB bloqueado icloud', 150)];
    const r = analizar(lista, 'iphone 13', { ahora: AHORA });
    const sosp = r.analizados.find((x) => x.anuncio.precio === 90)!;
    const trampa = r.analizados.find((x) => x.anuncio.precio === 150)!;
    expect(sosp.banderas.map((b) => b.codigo)).toContain('precio_bajo');
    expect(sosp.etiqueta).not.toBe('chollo');
    expect(trampa.banderas.map((b) => b.codigo)).toContain('trampa');
    expect(trampa.etiqueta).not.toBe('chollo');
    expect(trampa.nota).toBeLessThan(60);
  });

  it('compara por capacidad cuando hay suficientes anuncios', () => {
    const g128 = mercado();
    const g512 = [600, 610, 620, 630, 640, 650, 660].map((p) => an('iPhone 13 512GB', p));
    const r = analizar([...g128, ...g512], 'iphone 13', { ahora: AHORA });
    const a512 = r.analizados.find((x) => x.anuncio.precio === 630)!;
    expect(a512.grupo).toBe('512 GB');
    expect(Math.abs(a512.vsMediana!)).toBeLessThan(0.05);
    expect(Object.keys(r.grupos).sort()).toEqual(['128 GB', '512 GB']);
  });

  it('usa la referencia reacondicionada en el perfil de tecnología', () => {
    const ref = an('iPhone 13', 400, { fuente: 'backmarket', referencia: 'reacondicionado' });
    const r = analizar([...mercado(), an('iPhone 13 128GB', 270)], 'iphone 13', { ahora: AHORA, referencias: [ref] });
    expect(r.referencia!.precio).toBe(400);
    const x = r.analizados.find((a) => a.anuncio.precio === 270)!;
    expect(x.componentes.referencia).toBeGreaterThan(90);
    expect(x.chips.some((c) => c.texto.includes('vs reacondicionado'))).toBe(true);
    const g = analizar([...mercado(), an('iPhone 13 128GB', 270)], 'iphone 13', { ahora: AHORA, referencias: [ref], perfil: 'general' });
    expect(g.analizados.find((a) => a.anuncio.precio === 270)!.componentes.referencia).toBeUndefined();
  });

  it('Bizum/transferencia baja la seguridad del pago', () => {
    const lista = [...mercado(), an('iPhone 13 128GB', 300, { descripcion: 'Solo pago por Bizum o transferencia' })];
    const r = analizar(lista, 'iphone 13', { ahora: AHORA });
    const x = r.analizados.find((a) => a.anuncio.descripcion?.includes('Bizum'))!;
    expect(x.componentes.seguridad).toBeLessThanOrEqual(15);
    expect(x.banderas.map((b) => b.codigo)).toContain('pago_riesgo');
  });
});

describe('negociación', () => {
  it('baja más si es caro y antiguo, con suelo en el P25, y no regatea un chollo', () => {
    const lista = [...mercado(), an('iPhone 13 128GB', 360, { publicado: AHORA - 40 * 86_400_000 }), an('iPhone 13 128GB', 250)];
    const r = analizar(lista, 'iphone 13', { ahora: AHORA });
    const caro = r.analizados.find((a) => a.anuncio.precio === 360)!;
    const o = sugerirOferta(caro, r.nube);
    expect(o.negociable).toBe(true);
    expect(o.oferta).toBeLessThan(360);
    expect(o.oferta).toBeGreaterThanOrEqual(Math.round(r.nube!.p25 - (caro.coste - 360)));
    expect(o.mensaje).toContain(String(o.oferta));
    const chollo = r.analizados.find((a) => a.anuncio.precio === 250)!;
    expect(chollo.etiqueta).toBe('chollo');
    expect(sugerirOferta(chollo, r.nube).negociable).toBe(false);
  });
});


describe('duplicados', () => {
  it('quita el anuncio republicado del mismo vendedor, no el de otro vendedor', () => {
    const base = mercado();
    const v = { id: 'u1', profesional: false };
    const a1 = an('iPhone 13 128GB azul', 300, { vendedor: v, publicado: AHORA - 5 * 86_400_000 });
    const a2 = an('iPhone 13 128GB azul', 305, { vendedor: v, publicado: AHORA - 1 * 86_400_000 });
    const otro = an('iPhone 13 128GB azul', 300, { vendedor: { id: 'u2', profesional: false } });
    const r = analizar([...base, a1, a2, otro], 'iphone 13 128gb', { ahora: AHORA });
    const ids = r.analizados.map((x) => x.anuncio.id);
    expect(ids).toContain(a2.id);
    expect(ids).not.toContain(a1.id);
    expect(ids).toContain(otro.id);
    expect(r.descartados.some((d) => d.anuncio.id === a1.id && /Duplicado/.test(d.motivo))).toBe(true);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Anuncio, ResultadoFuente } from '../src';

const AHORA = Date.parse('2026-12-07T12:00:00Z');
let respuesta: ResultadoFuente[] = [];
vi.mock('../src/buscador', async (orig) => {
  const m = await orig<typeof import('../src/buscador')>();
  return { ...m, buscarEnTodas: vi.fn(async () => respuesta) };
});
const { avisoChollos, avisosFallo, enSilencio, nuevaBusqueda, revisarBusqueda, revisarTodas, estadoVacio, AVISOS_POR_DEFECTO } = await import('../src/guardadas');

let n = 0;
const an = (titulo: string, precio: number, o: Partial<Anuncio> = {}): Anuncio => {
  n++;
  return { id: `wallapop:${n}`, fuente: 'wallapop', idFuente: String(n), titulo, precio, estado: 'bueno', fotos: ['a', 'b'], url: 'https://x/' + n, aceptaEnvio: true, publicado: AHORA - 86_400_000, ...o };
};
const mercado = () => [280, 285, 290, 295, 300, 300, 305, 310, 315, 320, 325, 330, 335, 340].map((p) => an('iPhone 13 128GB azul', p, { descripcion: 'Funciona perfectamente' }));
const ok = (anuncios: Anuncio[]): ResultadoFuente[] => [{ fuente: 'wallapop', ok: true, anuncios, ms: 5, metodo: 'http' } as ResultadoFuente];
const ctx = { http: async () => ({ status: 200, texto: '' }) } as never;

beforeEach(() => { n = 0; });

describe('horas de silencio', () => {
  it('cruza la medianoche', () => {
    const a = { ...AVISOS_POR_DEFECTO, silencioDesde: '23:00', silencioHasta: '08:00' };
    expect(enSilencio(a, new Date(2026, 11, 7, 23, 30))).toBe(true);
    expect(enSilencio(a, new Date(2026, 11, 7, 3, 0))).toBe(true);
    expect(enSilencio(a, new Date(2026, 11, 7, 8, 0))).toBe(false);
    expect(enSilencio(a, new Date(2026, 11, 7, 15, 0))).toBe(false);
    expect(enSilencio({ ...a, silencioHasta: '23:00' }, new Date(2026, 11, 7, 3, 0))).toBe(false);
  });
});

describe('revisión', () => {
  it('avisa solo de lo nuevo bajo el precio objetivo y no repite', async () => {
    const b = nuevaBusqueda({ consulta: 'iphone 13 128', precioObjetivo: 270, avisarChollos: false }, AHORA);
    const barato = an('iPhone 13 128GB azul', 250, { descripcion: 'Como nuevo' });
    respuesta = ok([...mercado(), barato]);
    const r1 = await revisarBusqueda(b, ctx, { ahora: AHORA });
    expect(r1.nuevos.map((x) => x.id)).toEqual([barato.id]);
    const r2 = await revisarBusqueda(r1.busqueda, ctx, { ahora: AHORA + 3_600_000 });
    expect(r2.nuevos).toHaveLength(0);
  });
  it('en silencio no marca como avisado', async () => {
    const b = nuevaBusqueda({ consulta: 'iphone 13 128', precioObjetivo: 270 }, AHORA);
    respuesta = ok([...mercado(), an('iPhone 13 128GB azul', 250)]);
    const r1 = await revisarBusqueda(b, ctx, { ahora: AHORA, silencio: true });
    expect(r1.nuevos).toHaveLength(0);
    const r2 = await revisarBusqueda(r1.busqueda, ctx, { ahora: AHORA + 1000 });
    expect(r2.nuevos.length).toBe(1);
  });
  it('cuenta fallos seguidos y avisa justo al tercero', async () => {
    let b = nuevaBusqueda({ consulta: 'x' }, AHORA);
    respuesta = [{ fuente: 'wallapop', ok: false, anuncios: [], error: 'caída', ms: 1, metodo: 'http' } as ResultadoFuente];
    for (let i = 0; i < 3; i++) {
      const r = await revisarBusqueda(b, ctx, { ahora: AHORA });
      b = r.busqueda;
      expect(avisosFallo([r]).length).toBe(i === 2 ? 1 : 0);
    }
  });
  it('agrupa varios nuevos en un solo aviso y respeta el silencio en revisarTodas', async () => {
    const e = estadoVacio();
    e.busquedas.push(nuevaBusqueda({ consulta: 'iphone', precioObjetivo: 270 }, AHORA));
    respuesta = ok([...mercado(), an('iPhone 13 128GB azul', 240), an('iPhone 13 128GB negro', 250)]);
    const esperar = async () => {};
    const noche = await revisarTodas(e, ctx, { fecha: new Date(2026, 11, 7, 2, 0), esperar });
    expect(noche.avisos).toHaveLength(0);
    const dia = await revisarTodas(noche.estado, ctx, { fecha: new Date(2026, 11, 7, 12, 0), esperar });
    expect(dia.avisos).toHaveLength(1);
    expect(dia.avisos[0]!.total).toBe(2);
    expect(avisoChollos([])).toBeUndefined();
  });
});

describe('bajadas e historial', () => {
  it('avisa una vez cuando baja un favorito y guarda una muestra por día', async () => {
    const e = estadoVacio();
    e.busquedas.push(nuevaBusqueda({ consulta: 'iphone', avisarChollos: false }, AHORA));
    const x = an('iPhone 13 128GB azul', 250, { descripcion: 'ok' });
    respuesta = ok([...mercado(), x]);
    e.marcas = { [x.id]: { e: 'fav', t: 1, precio: 300 } };
    const esperar = async () => {};
    const r1 = await revisarTodas(e, ctx, { fecha: new Date(2026, 11, 7, 12, 0), esperar });
    expect(r1.avisos.map((a) => a.tipo)).toEqual(['bajada']);
    expect(r1.estado.marcas![x.id]!.precio).toBe(250);
    expect(r1.estado.busquedas[0]!.historial).toHaveLength(1);
    const r2 = await revisarTodas(r1.estado, ctx, { fecha: new Date(2026, 11, 7, 13, 0), esperar });
    expect(r2.avisos).toHaveLength(0);
    expect(r2.estado.busquedas[0]!.historial).toHaveLength(1); // misma fecha: se sustituye
  });
});

describe('salud de las fuentes', () => {
  it('avisa al 3.º fallo seguido, una sola vez, y al recuperarse', async () => {
    const e = estadoVacio();
    e.busquedas.push(nuevaBusqueda({ consulta: 'x' }, AHORA));
    const esperar = async () => {};
    const fecha = new Date(2026, 11, 7, 12, 0);
    respuesta = [{ fuente: 'milanuncios', ok: false, anuncios: [], error: 'Pardon Our Interruption', ms: 1, metodo: 'http' } as ResultadoFuente];
    let st = e;
    const tipos: string[] = [];
    for (let i = 0; i < 4; i++) {
      const r = await revisarTodas(st, ctx, { fecha, esperar });
      st = r.estado;
      tipos.push(...r.avisos.filter((a) => /Milanuncios/.test(a.titulo)).map((a) => a.titulo));
    }
    expect(tipos).toEqual(['Milanuncios no responde']);
    respuesta = [{ fuente: 'milanuncios', ok: true, anuncios: [], ms: 1, metodo: 'http' } as ResultadoFuente];
    const r = await revisarTodas(st, ctx, { fecha, esperar });
    expect(r.avisos.some((a) => /vuelve a funcionar/.test(a.titulo))).toBe(true);
    expect(r.estado.salud!['milanuncios@app']!.fallosSeguidos).toBe(0);
  });
});

describe('fusión y lectura', () => {
  it('conserva las ediciones del usuario y no resucita borradas', async () => {
    const { fusionarRevisiones, leerEstado } = await import('../src/guardadas');
    const a = nuevaBusqueda({ consulta: 'a' }, AHORA);
    const b = nuevaBusqueda({ consulta: 'b' }, AHORA);
    const base = { ...estadoVacio(), busquedas: [a, b] };
    const revisado = { ...base, busquedas: [{ ...a, ultimaRevision: 5, avisados: { x: 1 } }, { ...b, ultimaRevision: 5 }] };
    const actual = { ...base, busquedas: [{ ...a, nombre: 'editada' }] }; // b borrada, a renombrada
    const f = fusionarRevisiones(actual, revisado);
    expect(f.busquedas).toHaveLength(1);
    expect(f.busquedas[0]).toMatchObject({ nombre: 'editada', ultimaRevision: 5, avisados: { x: 1 } });
    expect(leerEstado('basura').busquedas).toEqual([]);
  });
});

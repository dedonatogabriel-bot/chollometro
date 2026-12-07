import { describe, expect, it } from 'vitest';
import { aBase64, deBase64, estadoVacio, fusionarAparatos, nuevaBusqueda, sincronizar } from '../src';
import type { HttpFn } from '../src';

const T = 1_000_000;

/** GitHub de mentira: /user, el repo y datos.json con sha; rechaza con 409 si el sha no coincide. */
function githubFalso(inicial?: unknown, opts: { conflictoUnaVez?: boolean } = {}) {
  let contenido = inicial ? JSON.stringify(inicial) : undefined;
  let sha = 1;
  let conflicto = !!opts.conflictoUnaVez;
  const http: HttpFn = async (p) => {
    const r = (status: number, o: unknown) => ({ status, body: JSON.stringify(o), headers: {}, url: p.url });
    if (p.url.endsWith('/user')) return r(200, { login: 'gabi' });
    if (p.url.endsWith('/repos/gabi/chollometro-datos')) return r(200, {});
    if (p.method === 'PUT') {
      const b = JSON.parse(p.body!) as { content: string; sha?: string };
      if (conflicto) { conflicto = false; return r(409, {}); }
      if (contenido && b.sha !== String(sha)) return r(409, {});
      contenido = deBase64(b.content);
      sha++;
      return r(200, {});
    }
    return contenido ? r(200, { sha: String(sha), content: aBase64(contenido) }) : r(404, {});
  };
  return { http, leer: () => (contenido ? JSON.parse(contenido) : undefined) };
}

describe('fusión entre aparatos', () => {
  it('une búsquedas, gana la edición más reciente y respeta borrados', () => {
    const a = nuevaBusqueda({ consulta: 'ps5' }, T);
    const b = nuevaBusqueda({ consulta: 'iphone' }, T + 1);
    const movil = { ...estadoVacio(), busquedas: [{ ...a, avisados: { x: 5 } }, b] };
    const pc = { ...estadoVacio(), busquedas: [{ ...a, precioObjetivo: 300, modificada: T + 10, avisados: { y: 6 } }], borradas: { [b.id]: T + 20 } };
    const f = fusionarAparatos(movil, pc, T + 100);
    expect(f.busquedas).toHaveLength(1);
    expect(f.busquedas[0]).toMatchObject({ precioObjetivo: 300, avisados: { x: 5, y: 6 } });
    expect(JSON.stringify(fusionarAparatos(pc, movil, T + 100))).toBe(JSON.stringify(f)); // orden indiferente
  });
  it('una búsqueda editada después del borrado vuelve a vivir', () => {
    const a = nuevaBusqueda({ consulta: 'ps5' }, T);
    const f = fusionarAparatos({ ...estadoVacio(), borradas: { [a.id]: T + 5 } }, { ...estadoVacio(), busquedas: [{ ...a, modificada: T + 9 }] }, T + 10);
    expect(f.busquedas).toHaveLength(1);
  });
});

describe('marcas y vistos', () => {
  it('gana la marca más reciente y los vistos se unen', () => {
    const a = { ...estadoVacio(), marcas: { 'w:1': { e: 'fav' as const, t: T } }, vistos: { 'w:1': T, 'w:2': T } };
    const b = { ...estadoVacio(), marcas: { 'w:1': { e: 'ninguna' as const, t: T + 5 }, 'w:3': { e: 'descartado' as const, t: T } }, vistos: { 'w:3': T } };
    const f = fusionarAparatos(a, b, T + 10);
    expect(f.marcas!['w:1']!.e).toBe('ninguna');
    expect(f.marcas!['w:3']!.e).toBe('descartado');
    expect(Object.keys(f.vistos!).sort()).toEqual(['w:1', 'w:2', 'w:3']);
  });
});

describe('sincronizar', () => {
  it('crea datos.json si no existe y lo recupera en otro aparato', async () => {
    const gh = githubFalso();
    const a = { ...estadoVacio(), busquedas: [nuevaBusqueda({ consulta: 'ps5 ñandú' }, T)] };
    await sincronizar(a, gh.http, 'tok', T);
    expect(gh.leer().busquedas).toHaveLength(1);
    const r = await sincronizar(estadoVacio(), gh.http, 'tok', T);
    expect(r.estado.busquedas[0]!.consulta).toBe('ps5 ñandú');
    expect(r.cambio).toBe(true);
  });
  it('reintenta ante un conflicto 409', async () => {
    const gh = githubFalso(estadoVacio(), { conflictoUnaVez: true });
    const a = { ...estadoVacio(), busquedas: [nuevaBusqueda({ consulta: 'x' }, T)] };
    await sincronizar(a, gh.http, 'tok', T);
    expect(gh.leer().busquedas).toHaveLength(1);
  });
  it('da un error claro con token malo', async () => {
    const http: HttpFn = async (p) => ({ status: 401, body: '{}', headers: {}, url: p.url });
    await expect(sincronizar(estadoVacio(), http, 'mal')).rejects.toThrow(/token/);
  });
});

import { buscarEnTodas, FUENTES, informeMarkdown, juntarAnuncios, nombreFuente, vaciarCache, diagnosticar } from '@chollometro/core';
import type { Anuncio, Filtros, FuenteId, ResultadoFuente } from '@chollometro/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAjustes } from './ajustes';
import { Ficha } from './componentes/Ficha';
import { Tarjeta } from './componentes/Tarjeta';
import { EstadoFuentes } from './componentes/EstadoFuentes';
import { costeTotal } from './formato';
import { detectarPlataforma } from './plataformas/detectar';
import type { Plataforma } from './plataformas/tipos';

type Orden = 'precio' | 'recientes';
const REPO = 'dedonatogabriel-bot/chollometro';

export function App() {
  const [plat, setPlat] = useState<Plataforma>();
  const [aj, setAj] = useAjustes();
  const [consulta, setConsulta] = useState(aj.ultimaBusqueda);
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [orden, setOrden] = useState<Orden>('precio');
  const [excluir, setExcluir] = useState('');
  const [resultados, setResultados] = useState<Record<string, ResultadoFuente>>({});
  const [buscando, setBuscando] = useState(false);
  const [primero, setPrimero] = useState<number>();
  const [total, setTotal] = useState<number>();
  const [sel, setSel] = useState<Anuncio>();
  const [panel, setPanel] = useState<'' | 'fuentes' | 'ajustes'>('');
  const [nueva, setNueva] = useState<{ v: string; url: string }>();
  const idBusqueda = useRef(0);

  useEffect(() => void detectarPlataforma().then(setPlat), []);

  useEffect(() => {
    if (!plat) return;
    (async () => {
      try {
        const r = await plat.http({ url: `https://api.github.com/repos/${REPO}/releases?per_page=1`, headers: { Accept: 'application/vnd.github+json' } });
        const [rel] = JSON.parse(r.body) as { tag_name: string; html_url: string }[];
        const v = rel?.tag_name.replace(/^v/, '');
        if (v && v.localeCompare(__VERSION__, undefined, { numeric: true }) > 0) setNueva({ v, url: rel!.html_url });
      } catch {
        /* sin red */
      }
    })();
  }, [plat]);

  const ctx = useMemo(
    () => plat && { http: plat.http, navegador: plat.navegador, claves: { ebayClientId: aj.ebayClientId || undefined, ebayClientSecret: aj.ebayClientSecret || undefined } },
    [plat, aj.ebayClientId, aj.ebayClientSecret],
  );

  const buscar = useCallback(
    async (forzar = false) => {
      const q = consulta.trim();
      if (!q || !ctx || !plat) return;
      const id = ++idBusqueda.current;
      setBuscando(true);
      setResultados({});
      setSel(undefined);
      setPrimero(undefined);
      setTotal(undefined);
      setAj({ ultimaBusqueda: q });
      const t0 = performance.now();
      const filtros: Filtros = { precioMin: min ? Number(min) : undefined, precioMax: max ? Number(max) : undefined };
      const activas = (Object.keys(aj.fuentes) as FuenteId[]).filter((f) => aj.fuentes[f]);
      await buscarEnTodas(q, filtros, ctx, {
        fuentes: activas,
        plan: plat.plan,
        forzar,
        alResponder: (r) => {
          if (id !== idBusqueda.current) return; // llegó tarde de una búsqueda anterior
          setResultados((x) => ({ ...x, [r.fuente]: r }));
          setPrimero((p) => (p == null && r.ok && r.anuncios.length ? performance.now() - t0 : p));
        },
      });
      if (id === idBusqueda.current) {
        setTotal(performance.now() - t0);
        setBuscando(false);
      }
    },
    [consulta, ctx, plat, min, max, aj.fuentes, setAj],
  );

  const { lista, referencias } = useMemo(() => {
    const { anuncios, referencias } = juntarAnuncios(Object.values(resultados));
    const palabras = excluir.toLowerCase().split(/[,\s]+/).filter(Boolean);
    const ok = anuncios.filter((a) => !palabras.some((p) => (a.titulo + ' ' + (a.descripcion ?? '')).toLowerCase().includes(p)));
    ok.sort(orden === 'precio' ? (a, b) => costeTotal(a) - costeTotal(b) : (a, b) => (b.publicado ?? 0) - (a.publicado ?? 0));
    return { lista: ok, referencias };
  }, [resultados, orden, excluir]);

  const refMin = referencias.length ? Math.min(...referencias.map((r) => r.precio)) : undefined;

  if (!plat) return <p className="p-4">Cargando…</p>;
  const rs = Object.values(resultados);

  return (
    <div className="mx-auto flex h-dvh max-w-7xl flex-col bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 p-3 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-bold text-orange-600">Chollómetro</h1>
          <span className="text-xs text-zinc-500">v{__VERSION__}</span>
          <span className="flex-1" />
          <button className="rounded px-2 py-1 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800" onClick={() => setPanel(panel === 'fuentes' ? '' : 'fuentes')}>
            Fuentes
          </button>
          <button className="rounded px-2 py-1 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800" onClick={() => setPanel(panel === 'ajustes' ? '' : 'ajustes')}>
            Ajustes
          </button>
        </div>
        {nueva && (
          <p className="mt-2 rounded bg-amber-100 p-2 text-sm text-amber-900">
            Hay una versión nueva ({nueva.v}). <button className="font-semibold underline" onClick={() => plat.abrir(nueva.url)}>Descargarla</button>
          </p>
        )}
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void buscar();
          }}
        >
          <input
            className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-base dark:border-zinc-700"
            placeholder="¿Qué buscas? p. ej. iphone 13"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            enterKeyHint="search"
            autoFocus
          />
          <button className="rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white disabled:opacity-50" disabled={buscando && !consulta.trim()}>
            Buscar
          </button>
        </form>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <input className="w-20 rounded border border-zinc-300 bg-transparent px-2 py-1 dark:border-zinc-700" inputMode="numeric" placeholder="Mín €" value={min} onChange={(e) => setMin(e.target.value)} />
          <input className="w-20 rounded border border-zinc-300 bg-transparent px-2 py-1 dark:border-zinc-700" inputMode="numeric" placeholder="Máx €" value={max} onChange={(e) => setMax(e.target.value)} />
          <input className="w-40 rounded border border-zinc-300 bg-transparent px-2 py-1 dark:border-zinc-700" placeholder="Excluir: funda, caja…" value={excluir} onChange={(e) => setExcluir(e.target.value)} />
          <select className="rounded border border-zinc-300 bg-transparent px-2 py-1 dark:border-zinc-700" value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
            <option value="precio">Más baratos</option>
            <option value="recientes">Más recientes</option>
          </select>
          {FUENTES.map((f) => (
            <label key={f.id} className="flex items-center gap-1">
              <input type="checkbox" checked={aj.fuentes[f.id]} onChange={(e) => setAj({ fuentes: { ...aj.fuentes, [f.id]: e.target.checked } })} />
              {f.nombre}
            </label>
          ))}
        </div>
      </header>

      <div className="flex gap-2 overflow-x-auto border-b border-zinc-200 px-3 py-2 text-xs dark:border-zinc-800">
        {rs.length === 0 && !buscando && <span className="text-zinc-500">Escribe una búsqueda y pulsa Buscar.</span>}
        {rs.map((r) => (
          <span key={r.fuente} title={r.error} className={`whitespace-nowrap rounded-full px-2 py-1 ${r.ok && r.anuncios.length ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'}`}>
            {nombreFuente(r.fuente)} {r.ok ? `${r.anuncios.length} · ${(r.ms / 1000).toFixed(1)} s` : '✘'}
          </span>
        ))}
        {buscando && <span className="animate-pulse whitespace-nowrap py-1 text-zinc-500">buscando…</span>}
        {!buscando && total != null && (
          <span className="ml-auto whitespace-nowrap py-1 text-zinc-500">
            1.º en {primero != null ? (primero / 1000).toFixed(2) : '—'} s · todo en {(total / 1000).toFixed(1)} s
          </span>
        )}
      </div>

      {panel === 'fuentes' && <EstadoFuentes resultados={rs} plat={plat} ctx={ctx!} onCerrar={() => setPanel('')} />}
      {panel === 'ajustes' && (
        <section className="space-y-2 border-b border-zinc-200 p-3 text-sm dark:border-zinc-800">
          <h2 className="font-semibold">Claves de eBay</h2>
          <p className="text-zinc-500">Se guardan solo en este dispositivo. Nunca las pegues en un chat.</p>
          <input className="w-full rounded border border-zinc-300 bg-transparent px-2 py-1 dark:border-zinc-700" placeholder="Client ID (producción)" value={aj.ebayClientId} onChange={(e) => setAj({ ebayClientId: e.target.value.trim() })} autoComplete="off" spellCheck={false} />
          <input className="w-full rounded border border-zinc-300 bg-transparent px-2 py-1 dark:border-zinc-700" type="password" placeholder="Client Secret (producción)" value={aj.ebayClientSecret} onChange={(e) => setAj({ ebayClientSecret: e.target.value.trim() })} autoComplete="off" />
          <button className="rounded border border-zinc-300 px-2 py-1 dark:border-zinc-700" onClick={() => vaciarCache()}>
            Vaciar caché de búsquedas
          </button>
        </section>
      )}

      <main className="flex min-h-0 flex-1">
        <div className={`min-h-0 flex-1 overflow-y-auto ${sel ? 'hidden md:block md:max-w-[28rem] md:border-r md:border-zinc-200 md:dark:border-zinc-800' : ''}`}>
          {refMin != null && (
            <p className="m-3 rounded-lg bg-zinc-100 p-2 text-sm dark:bg-zinc-900">
              Referencia Back Market (reacondicionado): desde <strong>{refMin.toLocaleString('es-ES')} €</strong>
            </p>
          )}
          {lista.map((a) => (
            <Tarjeta key={a.id} a={a} activa={sel?.id === a.id} onClick={() => setSel(a)} />
          ))}
          {!buscando && total != null && lista.length === 0 && <p className="p-4 text-zinc-500">Sin resultados. Prueba con otras palabras o revisa «Fuentes».</p>}
          {!buscando && total != null && (
            <button className="m-3 rounded border border-zinc-300 px-3 py-1 text-sm dark:border-zinc-700" onClick={() => void buscar(true)}>
              Actualizar
            </button>
          )}
        </div>
        {sel && <Ficha a={sel} refMin={refMin} onVolver={() => setSel(undefined)} onAbrir={() => plat.abrir(sel.url)} />}
        {!sel && <div className="hidden flex-1 items-center justify-center text-zinc-400 md:flex">Elige un anuncio para ver su ficha</div>}
      </main>
    </div>
  );
}

// Mantiene la utilidad de informe disponible en la consola para depurar.
(globalThis as unknown as Record<string, unknown>).chollometro = { diagnosticar, informeMarkdown };

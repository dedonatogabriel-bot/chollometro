import { analizar, buscarEnTodas, FUENTES, juntarAnuncios, vaciarCache } from '@chollometro/core';
import type { Analizado, Etiqueta, Filtros, FuenteId, Perfil, ResultadoFuente } from '@chollometro/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAjustes } from './ajustes';
import { EstadoFuentes } from './componentes/EstadoFuentes';
import { Ficha } from './componentes/Ficha';
import { NubePrecios } from './componentes/NubePrecios';
import { Tarjeta } from './componentes/Tarjeta';
import { COLOR_FUENTE, euros, NOMBRE_FUENTE } from './formato';
import { detectarPlataforma } from './plataformas/detectar';
import type { Plataforma } from './plataformas/tipos';

type Orden = 'nota' | 'precio' | 'recientes';
type Corte = 'todos' | 'buenos' | 'chollos';
const REPO = 'dedonatogabriel-bot/chollometro';

const entrada = 'rounded-lg border border-borde bg-panel2 px-2.5 py-1.5 text-sm outline-none focus:border-acento/60';

function Dato({ titulo, valor, sub, color }: { titulo: string; valor: string; sub?: string; color?: string }) {
  return (
    <div className="min-w-[8.5rem] flex-1 rounded-2xl border border-borde bg-panel px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-tenue">{titulo}</div>
      <div className="text-xl font-extrabold tabular-nums" style={{ color }}>{valor}</div>
      {sub && <div className="truncate text-[11px] text-tenue">{sub}</div>}
    </div>
  );
}

export function App() {
  const [plat, setPlat] = useState<Plataforma>();
  const [aj, setAj] = useAjustes();
  const [consulta, setConsulta] = useState(aj.ultimaBusqueda);
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [orden, setOrden] = useState<Orden>('nota');
  const [corte, setCorte] = useState<Corte>('todos');
  const [perfil, setPerfil] = useState<Perfil>('tecnologia');
  const [ocultarRiesgo, setOcultarRiesgo] = useState(false);
  const [excluir, setExcluir] = useState('');
  const [resultados, setResultados] = useState<Record<string, ResultadoFuente>>({});
  const [buscando, setBuscando] = useState(false);
  const [buscado, setBuscado] = useState('');
  const [primero, setPrimero] = useState<number>();
  const [total, setTotal] = useState<number>();
  const [selId, setSelId] = useState<string>();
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
      setBuscado(q);
      setResultados({});
      setSelId(undefined);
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
          if (id !== idBusqueda.current) return;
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

  // El análisis se recalcula cada vez que llega una fuente, sin bloquear la lista.
  const analisis = useMemo(() => {
    const { anuncios, referencias } = juntarAnuncios(Object.values(resultados));
    const palabras = excluir.toLowerCase().split(/[,\s]+/).filter(Boolean);
    const filtrados = anuncios.filter((a) => !palabras.some((p) => `${a.titulo} ${a.descripcion ?? ''}`.toLowerCase().includes(p)));
    return analizar(filtrados, buscado, { perfil, referencias });
  }, [resultados, buscado, perfil, excluir]);

  const lista = useMemo(() => {
    let l = analisis.analizados;
    if (ocultarRiesgo) l = l.filter((a) => !a.banderas.some((b) => b.grave));
    if (corte === 'chollos') l = l.filter((a) => a.etiqueta === 'chollo');
    if (corte === 'buenos') l = l.filter((a) => a.etiqueta === 'chollo' || a.etiqueta === 'buen_precio');
    const o = [...l];
    if (orden === 'precio') o.sort((a, b) => a.coste - b.coste);
    else if (orden === 'recientes') o.sort((a, b) => (b.anuncio.publicado ?? 0) - (a.anuncio.publicado ?? 0));
    return o;
  }, [analisis, ocultarRiesgo, corte, orden]);

  const sel = lista.find((a) => a.anuncio.id === selId) ?? analisis.analizados.find((a) => a.anuncio.id === selId);
  const cuentas = useMemo(() => {
    const c: Record<Etiqueta, number> = { chollo: 0, buen_precio: 0, normal: 0, caro: 0 };
    for (const a of analisis.analizados) c[a.etiqueta]++;
    return c;
  }, [analisis]);
  const mejor = analisis.analizados.find((a) => !a.banderas.some((b) => b.grave));
  const nube = analisis.nube;
  const rs = Object.values(resultados);

  if (!plat) return <div className="grid h-full place-items-center text-tenue">Cargando…</div>;

  return (
    <div className="mx-auto flex h-dvh max-w-[1500px] flex-col">
      <header className="space-y-3 px-3 pb-2 pt-3 md:px-5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="grid size-8 place-items-center rounded-xl bg-acento font-black text-black">€</div>
            <h1 className="text-lg font-extrabold tracking-tight">Chollómetro</h1>
            <span className="hidden text-[11px] text-tenue sm:inline">v{__VERSION__}</span>
          </div>
          <span className="flex-1" />
          <button className="rounded-lg px-2.5 py-1.5 text-sm text-tenue hover:bg-white/5 hover:text-texto" onClick={() => setPanel(panel === 'fuentes' ? '' : 'fuentes')}>Fuentes</button>
          <button className="rounded-lg px-2.5 py-1.5 text-sm text-tenue hover:bg-white/5 hover:text-texto" onClick={() => setPanel(panel === 'ajustes' ? '' : 'ajustes')}>Ajustes</button>
        </div>
        {nueva && (
          <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-2 text-sm text-amber-200">
            Hay una versión nueva ({nueva.v}). <button className="font-bold underline" onClick={() => plat.abrir(nueva.url)}>Descargarla</button>
          </p>
        )}
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void buscar(); }}>
          <div className="relative min-w-0 flex-1">
            <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tenue" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input className="w-full rounded-2xl border border-borde bg-panel py-3 pl-10 pr-3 text-base outline-none focus:border-acento/70 focus:ring-4 focus:ring-acento/10" placeholder="¿Qué chollo buscas? iphone 13 128gb, ps5, bici…" value={consulta} onChange={(e) => setConsulta(e.target.value)} enterKeyHint="search" autoFocus />
          </div>
          <button className="rounded-2xl bg-acento px-5 font-bold text-black transition hover:brightness-110 active:scale-95">Buscar</button>
        </form>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input className={`${entrada} w-[4.5rem]`} inputMode="numeric" placeholder="Mín €" value={min} onChange={(e) => setMin(e.target.value)} />
          <input className={`${entrada} w-[4.5rem]`} inputMode="numeric" placeholder="Máx €" value={max} onChange={(e) => setMax(e.target.value)} />
          <input className={`${entrada} w-44`} placeholder="Excluir: roto, funda…" value={excluir} onChange={(e) => setExcluir(e.target.value)} />
          <select className={entrada} value={perfil} onChange={(e) => setPerfil(e.target.value as Perfil)} title="Perfil de pesos"><option value="tecnologia">Perfil Tecnología</option><option value="general">Perfil General</option></select>
          <select className={entrada} value={orden} onChange={(e) => setOrden(e.target.value as Orden)}><option value="nota">Mejor nota</option><option value="precio">Más baratos</option><option value="recientes">Más recientes</option></select>
          <label className="flex items-center gap-1.5 text-tenue"><input type="checkbox" checked={ocultarRiesgo} onChange={(e) => setOcultarRiesgo(e.target.checked)} /> Ocultar riesgo</label>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FUENTES.map((f) => {
            const r = resultados[f.id];
            const on = aj.fuentes[f.id];
            const fallo = r && !(r.ok && r.anuncios.length);
            return (
              <button key={f.id} title={r?.error} onClick={() => setAj({ fuentes: { ...aj.fuentes, [f.id]: !on } })}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${on ? 'border-borde bg-panel' : 'border-transparent bg-transparent text-tenue/50 line-through'} ${fallo && on ? 'border-malo/40 text-malo' : ''}`}>
                <span className={`size-2 rounded-full ${buscando && on && !r ? 'animate-pulse' : ''}`} style={{ background: fallo ? '#fb7185' : COLOR_FUENTE[f.id], opacity: on ? 1 : 0.3 }} />
                {NOMBRE_FUENTE[f.id]}
                {r && on && <span className="text-tenue">{r.ok ? `${r.anuncios.length} · ${(r.ms / 1000).toFixed(1)}s` : '✘'}</span>}
              </button>
            );
          })}
          {total != null && <span className="ml-auto self-center text-[11px] text-tenue">1.º en {primero != null ? (primero / 1000).toFixed(2) : '—'} s · todo en {(total / 1000).toFixed(1)} s</span>}
        </div>
      </header>

      {panel === 'fuentes' && <EstadoFuentes resultados={rs} plat={plat} ctx={ctx!} onCerrar={() => setPanel('')} />}
      {panel === 'ajustes' && (
        <section className="mx-3 mb-2 space-y-2 rounded-2xl border border-borde bg-panel p-3 text-sm md:mx-5">
          <h2 className="font-semibold">Claves de eBay</h2>
          <p className="text-tenue">Se guardan solo en este dispositivo. Nunca las pegues en un chat.</p>
          <input className={`${entrada} w-full`} placeholder="Client ID (producción)" value={aj.ebayClientId} onChange={(e) => setAj({ ebayClientId: e.target.value.trim() })} autoComplete="off" spellCheck={false} />
          <input className={`${entrada} w-full`} type="password" placeholder="Client Secret (producción)" value={aj.ebayClientSecret} onChange={(e) => setAj({ ebayClientSecret: e.target.value.trim() })} autoComplete="off" />
          <button className={entrada} onClick={() => vaciarCache()}>Vaciar caché de búsquedas</button>
        </section>
      )}

      {/* Resumen del mercado */}
      {nube && (
        <div className="space-y-2 px-3 pb-2 md:px-5">
          <div className="flex gap-2 overflow-x-auto pb-1">
            <Dato titulo="Anuncios" valor={String(analisis.analizados.length)} sub={analisis.descartados.length ? `${analisis.descartados.length} descartados (fundas, otros modelos…)` : 'analizados'} />
            <Dato titulo="Mediana" valor={euros(nube.p50)} sub={`P25–P75: ${euros(nube.p25)}–${euros(nube.p75)}`} />
            <Dato titulo="Chollos" valor={String(cuentas.chollo)} color="#22d3a0" sub={`${cuentas.buen_precio} buen precio`} />
            {mejor && <Dato titulo="Mejor opción" valor={euros(mejor.coste)} color="#ff7a1a" sub={`nota ${mejor.nota} · ${NOMBRE_FUENTE[mejor.anuncio.fuente]}`} />}
            {analisis.referencia && <Dato titulo="Reacondicionado" valor={euros(analisis.referencia.precio)} sub="referencia Back Market" />}
          </div>
          <div className="hidden rounded-2xl border border-borde bg-panel px-3 py-1 md:block">
            <NubePrecios datos={analisis.analizados} nube={nube} activo={sel} onElegir={(a) => setSelId(a.anuncio.id)} alto={104} />
          </div>
        </div>
      )}

      <main className="flex min-h-0 flex-1 gap-3 px-3 pb-3 md:px-5">
        <div className={`flex min-h-0 flex-col ${sel ? 'hidden md:flex' : 'flex'} w-full md:w-[30rem] md:shrink-0`}>
          {analisis.analizados.length > 0 && (
            <div className="mb-2 flex items-center gap-1.5 text-xs">
              {([['todos', `Todos ${analisis.analizados.length}`], ['buenos', `Buenos ${cuentas.chollo + cuentas.buen_precio}`], ['chollos', `Chollos ${cuentas.chollo}`]] as const).map(([k, t]) => (
                <button key={k} onClick={() => setCorte(k)} className={`rounded-full px-3 py-1 font-semibold transition ${corte === k ? 'bg-acento text-black' : 'bg-panel text-tenue hover:text-texto'}`}>{t}</button>
              ))}
              <span className="ml-auto text-tenue">{lista.length} mostrados</span>
            </div>
          )}
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
            {buscando && lista.length === 0 && Array.from({ length: 5 }, (_, i) => <div key={i} className="esqueleto h-28 rounded-2xl" />)}
            {lista.map((a, i) => <Tarjeta key={a.anuncio.id} a={a} indice={i} activa={sel?.anuncio.id === a.anuncio.id} onClick={() => setSelId(a.anuncio.id)} />)}
            {!buscando && total != null && lista.length === 0 && (
              <div className="rounded-2xl border border-borde bg-panel p-6 text-center text-tenue">
                <p className="font-semibold text-texto">Sin resultados</p>
                <p className="mt-1 text-sm">Prueba con otras palabras, quita filtros o revisa el estado de las <button className="underline" onClick={() => setPanel('fuentes')}>fuentes</button>.</p>
              </div>
            )}
            {!buscando && total != null && lista.length > 0 && (
              <button className="w-full rounded-xl border border-borde py-2 text-sm text-tenue hover:text-texto" onClick={() => void buscar(true)}>Actualizar resultados</button>
            )}
            {!buscando && total == null && rs.length === 0 && (
              <div className="rounded-2xl border border-dashed border-borde p-8 text-center text-tenue">
                <p className="text-lg font-bold text-texto">Busca algo y te digo si es un chollo</p>
                <p className="mt-1 text-sm">Consulto {FUENTES.length} webs a la vez, limpio los anuncios que no son el producto, comparo precios y puntúo cada uno de 0 a 100.</p>
              </div>
            )}
          </div>
        </div>
        {sel ? (
          <Ficha a={sel} todos={analisis.analizados} nube={analisis.grupos[sel.grupo] ?? nube} perfil={perfil} referencia={analisis.referencia} onVolver={() => setSelId(undefined)} onAbrir={() => plat.abrir(sel.anuncio.url)} onElegir={(a) => setSelId(a.anuncio.id)} />
        ) : (
          <div className="hidden flex-1 place-items-center rounded-2xl border border-dashed border-borde text-tenue md:grid">Elige un anuncio para ver su ficha y la decisión</div>
        )}
      </main>
    </div>
  );
}

export type { Analizado };

import { analizar, buscarEnTodas, FUENTES, juntarAnuncios, vaciarCache } from '@chollometro/core';
import type { Analizado, BusquedaGuardada, DetalleAnuncio, Etiqueta, Filtros, FuenteId, Perfil, ResultadoFuente } from '@chollometro/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAjustes } from './ajustes';
import { EstadoFuentes } from './componentes/EstadoFuentes';
import { Activity, BookmarkPlus, Bookmark, RefreshCw, Search, Settings, SlidersHorizontal } from 'lucide-react';
import { Guardadas } from './componentes/Guardadas';
import { guardarClaves, useGuardadas } from './guardadas';
import { Ficha } from './componentes/Ficha';
import { Mercado } from './componentes/Mercado';
import { Tarjeta } from './componentes/Tarjeta';
import { COLOR_FUENTE, euros, hace, NOMBRE_FUENTE } from './formato';
import { resultadosDemo } from './demo';
import { detectarPlataforma } from './plataformas/detectar';
import type { Plataforma } from './plataformas/tipos';

type Orden = 'nota' | 'precio' | 'recientes';
type Corte = 'todos' | 'buenos' | 'chollos' | 'favoritos';
const REPO = 'dedonatogabriel-bot/chollometro';
/** Si una web pide verificación («¿eres humano?»), abrirla en el navegador la resuelve y se guardan las cookies. */
const SITIO: Partial<Record<string, string>> = { milanuncios: 'https://www.milanuncios.com/', todocoleccion: 'https://www.todocoleccion.net/', backmarket: 'https://www.backmarket.es/', vinted: 'https://www.vinted.es/' };

const entrada = 'rounded-lg border border-borde bg-panel2 px-2.5 py-1.5 text-sm outline-none focus:border-texto';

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
  const [filtros, setFiltros] = useState(false);
  const [panel, setPanel] = useState<'' | 'fuentes' | 'ajustes' | 'guardadas'>('');
  const [nueva, setNueva] = useState<{ v: string; url: string }>();
  const gd = useGuardadas(plat);
  const [revisando, setRevisando] = useState(false);
  const [aviso, setAviso] = useState('');
  useEffect(() => { if (plat) void guardarClaves(plat, { ebayClientId: aj.ebayClientId, ebayClientSecret: aj.ebayClientSecret }); }, [plat, aj.ebayClientId, aj.ebayClientSecret]);
  const pendientes = gd.estado.busquedas.reduce((n, b) => n + (b.pendientes?.length ?? 0), 0);
  const yaGuardada = gd.estado.busquedas.some((b) => b.consulta.trim().toLowerCase() === consulta.trim().toLowerCase());
  const guardarBusqueda = async () => {
    const q = (buscado || consulta).trim();
    if (!q) return;
    const f: Filtros = { ...(min ? { precioMin: parseFloat(min) } : {}), ...(max ? { precioMax: parseFloat(max) } : {}) };
    await gd.guardar({ consulta: q, filtros: f, perfil, fuentes: FUENTES.filter((x) => aj.fuentes[x.id]).map((x) => x.id), precioObjetivo: nube ? Math.round(nube.p25) : undefined });
    setAviso(`Guardada. Aviso si sale algo por ${nube ? euros(Math.round(nube.p25)) : 'debajo de tu precio'} o un chollo; puedes cambiarlo en ★.`);
    setPanel('guardadas');
  };
  const revisarYa = async () => {
    if (!plat?.revisarAhora) return;
    setRevisando(true);
    try { await plat.revisarAhora(); await gd.recargar(); } finally { setRevisando(false); }
  };
  const idBusqueda = useRef(0);

  useEffect(() => void detectarPlataforma().then(setPlat), []);

  // ?demo → datos de ejemplo sin red (para ver y probar la interfaz). ?demo&sel=N abre la ficha N.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (!q.has('demo')) return;
    const rs = resultadosDemo();
    setResultados(Object.fromEntries(rs.map((r) => [r.fuente, r])));
    setConsulta('iphone 13');
    setBuscado('iphone 13');
    setPrimero(260);
    setTotal(3100);
    if (q.get('sel')) setTimeout(() => setSelId(q.get('sel')!), 50);
  }, []);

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

  const [verDescartados, setVerDescartados] = useState(false);
  const [lanzar, setLanzar] = useState(0);
  useEffect(() => { if (lanzar) void buscar(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lanzar]);
  const abrirGuardada = (b: BusquedaGuardada) => {
    setConsulta(b.consulta);
    setMin(b.filtros.precioMin != null ? String(b.filtros.precioMin) : '');
    setMax(b.filtros.precioMax != null ? String(b.filtros.precioMax) : '');
    setPerfil(b.perfil);
    setPanel('');
    setLanzar((n) => n + 1);
  };

  // El análisis se recalcula cada vez que llega una fuente, sin bloquear la lista.
  const analisis = useMemo(() => {
    const { anuncios, referencias } = juntarAnuncios(Object.values(resultados));
    const palabras = excluir.toLowerCase().split(/[,\s]+/).filter(Boolean);
    const filtrados = anuncios.filter((a) => !palabras.some((p) => `${a.titulo} ${a.descripcion ?? ''}`.toLowerCase().includes(p)));
    return analizar(filtrados, buscado, { perfil, referencias });
  }, [resultados, buscado, perfil, excluir]);

  const lista = useMemo(() => {
    let l = analisis.analizados;
    if (!verDescartados) l = l.filter((a) => gd.estado.marcas?.[a.anuncio.id]?.e !== 'descartado');
    if (corte === 'favoritos') l = l.filter((a) => gd.estado.marcas?.[a.anuncio.id]?.e === 'fav');
    if (ocultarRiesgo) l = l.filter((a) => !a.banderas.some((b) => b.grave));
    if (corte === 'chollos') l = l.filter((a) => a.etiqueta === 'chollo');
    if (corte === 'buenos') l = l.filter((a) => a.etiqueta === 'chollo' || a.etiqueta === 'buen_precio');
    const o = [...l];
    if (orden === 'precio') o.sort((a, b) => a.coste - b.coste);
    else if (orden === 'recientes') o.sort((a, b) => (b.anuncio.publicado ?? 0) - (a.anuncio.publicado ?? 0));
    return o;
  }, [analisis, ocultarRiesgo, corte, orden, verDescartados, gd.estado.marcas]);

  const selBase = lista.find((a) => a.anuncio.id === selId) ?? analisis.analizados.find((a) => a.anuncio.id === selId);
  // Detalle bajo demanda (todas las fotos y la descripción), solo para el anuncio abierto.
  const [detalles, setDetalles] = useState<Record<string, DetalleAnuncio | 'cargando' | 'error'>>({});
  useEffect(() => {
    const an = selBase?.anuncio;
    if (!an || !ctx || detalles[an.id]) return;
    const f = FUENTES.find((x) => x.id === an.fuente);
    if (!f?.detalle) return;
    setDetalles((d) => ({ ...d, [an.id]: 'cargando' }));
    f.detalle(an, ctx).then(
      (r) => setDetalles((d) => ({ ...d, [an.id]: r })),
      () => setDetalles((d) => ({ ...d, [an.id]: 'error' })),
    );
  }, [selBase?.anuncio.id, ctx]); // eslint-disable-line react-hooks/exhaustive-deps
  const det = selBase ? detalles[selBase.anuncio.id] : undefined;
  const sel = selBase && det && typeof det === 'object'
    ? { ...selBase, anuncio: { ...selBase.anuncio, fotos: det.fotos?.length ? det.fotos : selBase.anuncio.fotos, descripcion: det.descripcion ?? selBase.anuncio.descripcion } }
    : selBase;
  const descartadosAqui = analisis.analizados.filter((a) => gd.estado.marcas?.[a.anuncio.id]?.e === 'descartado').length;
  const cuentas = useMemo(() => {
    const c: Record<Etiqueta, number> = { chollo: 0, buen_precio: 0, normal: 0, caro: 0 };
    for (const a of analisis.analizados) c[a.etiqueta]++;
    return c;
  }, [analisis]);
  const mejor = analisis.analizados.find((a) => !a.banderas.some((b) => b.grave));
  const nube = analisis.nube;
  const rs = Object.values(resultados);
  const fallos = rs.filter((r) => !(r.ok && r.anuncios.length) && aj.fuentes[r.fuente] && !r.error?.includes('faltan las claves'));

  if (!plat) return <div className="grid h-full place-items-center text-tenue">Cargando…</div>;

  const sinDatos = analisis.analizados.length === 0;
  return (
    <div className="mx-auto flex h-dvh max-w-[1600px] flex-col">
      <header className="space-y-2 px-3 pb-2 pt-3 md:px-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 md:flex-nowrap">
          <div className="flex shrink-0 items-center gap-2">
            <div className="grid size-8 place-items-center rounded-xl bg-lima text-sobrelima font-black text-black">€</div>
            <h1 className="hidden text-lg font-extrabold tracking-tight sm:block">Chollómetro</h1>
          </div>
          <form className="order-last flex min-w-0 basis-full gap-2 md:order-none md:flex-1 md:basis-auto md:max-w-3xl" onSubmit={(e) => { e.preventDefault(); void buscar(); }}>
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tenue" size={18} />
              <input className="w-full rounded-2xl border border-borde bg-panel py-2.5 pl-10 pr-3 text-base outline-none transition focus:border-texto focus:ring-4 focus:ring-texto" placeholder="¿Qué chollo buscas? iphone 13 128gb, ps5…" value={consulta} onChange={(e) => setConsulta(e.target.value)} enterKeyHint="search" autoFocus />
            </div>
            <button aria-label="Buscar" className="grid shrink-0 place-items-center rounded-2xl bg-lima text-sobrelima px-3 font-bold text-black transition hover:brightness-110 active:scale-95 md:px-5"><Search size={20} className="md:hidden" /><span className="hidden md:inline">Buscar</span></button>
          </form>
          <span className="flex-1 md:block" />
          <button aria-label="Filtros" className={`rounded-xl p-2 hover:bg-panel2 md:hidden ${filtros ? 'text-texto' : 'text-tenue'}`} onClick={() => setFiltros(!filtros)}><SlidersHorizontal size={20} /></button>
          {total != null && !buscando && lista.length > 0 && !yaGuardada && (
            <button aria-label="Guardar búsqueda" title="Guardar búsqueda: la reviso cada hora y te aviso" className="rounded-xl p-2 text-texto hover:bg-panel2" onClick={() => void guardarBusqueda()}><BookmarkPlus size={20} /></button>
          )}
          <button aria-label="Búsquedas guardadas" className="relative rounded-xl p-2 text-tenue hover:bg-panel2 hover:text-texto" onClick={() => { setAviso(''); setPanel(panel === 'guardadas' ? '' : 'guardadas'); }}>
            <Bookmark size={20} />
            {pendientes > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-lima text-sobrelima px-1 text-[10px] font-bold text-black">{pendientes}</span>}
          </button>
          <button aria-label="Estado de las fuentes" className="rounded-xl p-2 text-tenue hover:bg-panel2 hover:text-texto" onClick={() => setPanel(panel === 'fuentes' ? '' : 'fuentes')}><Activity size={20} /></button>
          <button aria-label="Ajustes" className="rounded-xl p-2 text-tenue hover:bg-panel2 hover:text-texto" onClick={() => setPanel(panel === 'ajustes' ? '' : 'ajustes')}><Settings size={20} /></button>
        </div>
        {nueva && (
          <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-2 text-sm text-amber-200">
            Hay una versión nueva ({nueva.v}). <button className="font-bold underline" onClick={() => plat.abrir(nueva.url)}>Descargarla</button>
          </p>
        )}
        <div className={`${filtros ? 'flex' : 'hidden'} flex-wrap items-center gap-2 text-sm md:flex`}>
          <input className={`${entrada} w-[4.5rem]`} inputMode="numeric" placeholder="Mín €" value={min} onChange={(e) => setMin(e.target.value)} />
          <input className={`${entrada} w-[4.5rem]`} inputMode="numeric" placeholder="Máx €" value={max} onChange={(e) => setMax(e.target.value)} />
          <input className={`${entrada} w-44`} placeholder="Excluir: roto, funda…" value={excluir} onChange={(e) => setExcluir(e.target.value)} />
          <select className={entrada} value={perfil} onChange={(e) => setPerfil(e.target.value as Perfil)} title="Perfil de pesos"><option value="tecnologia">Perfil Tecnología</option><option value="general">Perfil General</option></select>
          <select className={entrada} value={orden} onChange={(e) => setOrden(e.target.value as Orden)}><option value="nota">Mejor nota</option><option value="precio">Más baratos</option><option value="recientes">Más recientes</option></select>
          <label className="flex items-center gap-1.5 text-tenue"><input type="checkbox" checked={ocultarRiesgo} onChange={(e) => setOcultarRiesgo(e.target.checked)} /> Ocultar riesgo</label>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto md:flex-wrap md:overflow-visible">
          {FUENTES.map((f) => {
            const r = resultados[f.id];
            const on = aj.fuentes[f.id];
            const sinClaves = r?.error?.includes('faltan las claves');
            const fallo = r && !(r.ok && r.anuncios.length) && !sinClaves;
            return (
              <button key={f.id} title={r?.error} onClick={() => (fallo && on ? setPanel('fuentes') : setAj({ fuentes: { ...aj.fuentes, [f.id]: !on } }))}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs transition ${on ? 'border-borde bg-panel' : 'border-transparent text-tenue/50 line-through'} ${fallo && on ? 'border-riesgo text-riesgo' : ''}`}>
                <span className={`size-2 rounded-full ${buscando && on && !r ? 'animate-pulse' : ''}`} style={{ background: fallo ? '#fb7185' : COLOR_FUENTE[f.id], opacity: on ? 1 : 0.3 }} />
                {NOMBRE_FUENTE[f.id]}
                {r && on && <span className="text-tenue">{sinClaves ? 'sin claves' : r.ok && r.anuncios.length ? `${r.anuncios.length} · ${(r.ms / 1000).toFixed(1)}s` : '✘'}</span>}
              </button>
            );
          })}
          {total != null && <span className="ml-auto shrink-0 whitespace-nowrap pl-2 text-[11px] text-tenue">1.º en {primero != null ? (primero / 1000).toFixed(2) : '—'} s · todo en {(total / 1000).toFixed(1)} s · v{__VERSION__}</span>}
        </div>
        {fallos.length > 0 && (
          <div className="rounded-xl border border-riesgo bg-riesgofondo p-2 text-xs text-riesgo">
            {fallos.map((r) => (
              <p key={r.fuente}>
                <strong>{NOMBRE_FUENTE[r.fuente]}</strong>: {r.ok ? 'respondió sin anuncios' : r.error}
                {SITIO[r.fuente] && /403|bloquead|captcha|Just a moment|Pardon|verificación/i.test(r.error ?? '') && (
                  <button className="ml-2 rounded bg-riesgofondo px-1.5 py-0.5 font-semibold underline" onClick={() => plat.abrir(SITIO[r.fuente]!)}>Abrir {NOMBRE_FUENTE[r.fuente]} para verificar</button>
                )}
              </p>
            ))}
            {!buscando && <button className="mt-1 rounded bg-riesgofondo px-2 py-0.5 font-semibold" onClick={() => void buscar(true)}>Reintentar ahora</button>}
          </div>
        )}
      </header>

      {panel === 'guardadas' && (
        <>
          {aviso && <p className="mx-3 mb-2 rounded-xl border border-texto bg-lima/10 p-2 text-sm md:mx-5">{aviso}</p>}
          <Guardadas estado={gd.estado} plat={plat} cambiar={gd.cambiar} actualizar={gd.actualizar} borrar={gd.borrar} onBuscar={abrirGuardada} onRevisar={plat.revisarAhora ? () => void revisarYa() : undefined} onProbar={plat.probarAviso ? () => void plat.probarAviso!() : undefined} revisando={revisando} onCerrar={() => setPanel('')} />
        </>
      )}
      {panel === 'fuentes' && <EstadoFuentes resultados={rs} plat={plat} ctx={ctx!} onCerrar={() => setPanel('')} />}
      {panel === 'ajustes' && (
        <section className="mx-3 mb-2 space-y-2 rounded-2xl border border-borde bg-panel p-3 text-sm md:mx-5">
          <h2 className="font-semibold">Claves de eBay</h2>
          <p className="text-tenue">Se guardan solo en este dispositivo. Nunca las pegues en un chat.</p>
          <input className={`${entrada} w-full`} placeholder="Client ID (producción)" value={aj.ebayClientId} onChange={(e) => setAj({ ebayClientId: e.target.value.trim() })} autoComplete="off" spellCheck={false} />
          <input className={`${entrada} w-full`} type="password" placeholder="Client Secret (producción)" value={aj.ebayClientSecret} onChange={(e) => setAj({ ebayClientSecret: e.target.value.trim() })} autoComplete="off" />
          <button className={entrada} onClick={() => vaciarCache()}>Vaciar caché de búsquedas</button>
          <h2 className="pt-2 font-semibold">Sincronización entre aparatos</h2>
          <p className="text-tenue">Token de GitHub (Contents: lectura y escritura solo sobre <code>chollometro-datos</code>). Se guarda solo en este dispositivo; pégalo en cada aparato.</p>
          <div className="flex gap-2">
            <input className={`${entrada} min-w-0 flex-1`} type="password" placeholder="github_pat_…" defaultValue={gd.sync.token} onBlur={(e) => { if (e.target.value.trim() !== gd.sync.token) void gd.guardarToken(e.target.value); }} autoComplete="off" spellCheck={false} />
            <button className={entrada} disabled={!gd.sync.token || gd.sincronizando} onClick={() => void gd.sincronizar()}>{gd.sincronizando ? 'Sincronizando…' : 'Sincronizar'}</button>
          </div>
          {gd.sync.token && (gd.sync.error ? <p className="text-riesgo">{gd.sync.error}</p> : gd.sync.ultimaSync ? <p className="text-bueno">Sincronizado {hace(gd.sync.ultimaSync)}</p> : null)}
        </section>
      )}

      <main className="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-4 px-3 pb-3 md:grid-cols-[27rem_minmax(0,1fr)] md:px-5">
        <div className={`min-h-0 min-w-0 flex-col ${sel ? 'hidden md:flex' : 'flex'}`}>
          {nube && !sel && (
            <div className="mb-2 flex gap-2 overflow-x-auto md:hidden">
              <Dato titulo="Mediana" valor={euros(nube.p50)} sub={`${euros(nube.p25)}–${euros(nube.p75)}`} />
              <Dato titulo="Chollos" valor={String(cuentas.chollo)} color="#22d3a0" sub={`${cuentas.buen_precio} buen precio`} />
              {mejor && <Dato titulo="Mejor" valor={euros(mejor.coste)} color="#ff7a1a" sub={`nota ${mejor.nota}`} />}
            </div>
          )}
          {analisis.analizados.length > 0 && (
            <div className="mb-2 flex items-center gap-1.5 text-xs">
              {([['todos', `Todos ${analisis.analizados.length}`], ['buenos', `Buenos ${cuentas.chollo + cuentas.buen_precio}`], ['chollos', `Chollos ${cuentas.chollo}`], ['favoritos', '♥ Favoritos']] as const).map(([k, t]) => (
                <button key={k} onClick={() => setCorte(k)} className={`rounded-full px-3 py-1 font-semibold transition ${corte === k ? 'bg-lima text-sobrelima text-black' : 'bg-panel text-tenue hover:text-texto'}`}>{t}</button>
              ))}
              <span className="ml-auto text-tenue">{lista.length} mostrados</span>
              {descartadosAqui > 0 && <button className="text-tenue underline" onClick={() => setVerDescartados(!verDescartados)}>{verDescartados ? 'Ocultar' : `+${descartadosAqui} descartados`}</button>}
            </div>
          )}
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
            {buscando && lista.length === 0 && Array.from({ length: 5 }, (_, i) => <div key={i} className="esqueleto h-28 rounded-2xl" />)}
            {lista.map((a, i) => <Tarjeta key={a.anuncio.id} a={a} indice={i} activa={sel?.anuncio.id === a.anuncio.id} marca={gd.estado.marcas?.[a.anuncio.id]?.e} visto={!!gd.estado.vistos?.[a.anuncio.id]} onMarcar={(e) => void gd.marcar(a, e)} onClick={() => { setSelId(a.anuncio.id); gd.verVisto(a.anuncio.id); }} />)}
            {!buscando && total != null && lista.length === 0 && (
              <div className="rounded-2xl border border-borde bg-panel p-6 text-center text-tenue">
                <p className="font-semibold text-texto">Sin resultados</p>
                <p className="mt-1 text-sm">Prueba con otras palabras, quita filtros o revisa el estado de las fuentes.</p>
              </div>
            )}
            {!buscando && total != null && lista.length > 0 && (
              <button className="flex w-full items-center justify-center gap-2 rounded-xl border border-borde py-2 text-sm text-tenue hover:text-texto" onClick={() => void buscar(true)}><RefreshCw size={14} /> Actualizar resultados</button>
            )}
            {sinDatos && !buscando && total == null && (
              <div className="rounded-2xl border border-dashed border-borde p-8 text-center text-tenue">
                <p className="text-lg font-bold text-texto">Busca algo y te digo si es un chollo</p>
                <p className="mt-1 text-sm">Consulto {FUENTES.length} webs a la vez, limpio los anuncios que no son el producto, comparo precios y puntúo cada uno de 0 a 100.</p>
              </div>
            )}
          </div>
        </div>
        <div className={`min-h-0 min-w-0 flex-col ${sel ? 'flex' : 'hidden md:flex'}`}>
          {sel ? (
            <Ficha cargandoDetalle={det === 'cargando'} a={sel} todos={analisis.analizados} nube={analisis.grupos[sel.grupo] ?? nube} perfil={perfil} referencia={analisis.referencia} onVolver={() => setSelId(undefined)} onAbrir={() => plat.abrir(sel.anuncio.url)} onElegir={(a) => setSelId(a.anuncio.id)} />
          ) : nube ? (
            <Mercado analisis={analisis} onElegir={(a) => setSelId(a.anuncio.id)} />
          ) : (
            <div className="grid flex-1 place-items-center rounded-2xl border border-dashed border-borde text-tenue">El análisis del mercado aparecerá aquí</div>
          )}
        </div>
      </main>
    </div>
  );
}

export type { Analizado };

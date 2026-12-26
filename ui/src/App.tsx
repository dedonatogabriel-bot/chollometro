import { analizar, buscarEnTodas, FUENTES, juntarAnuncios, ubicacionDePostal } from '@chollometro/core';
import type { Analizado, BusquedaGuardada, DetalleAnuncio, Marca, Filtros, FuenteId, ResultadoFuente } from '@chollometro/core';
import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAjustes } from './ajustes';
import { Ajustes } from './componentes/Ajustes';
import { BarraBusqueda, type Vista } from './componentes/BarraBusqueda';
import { EstadoFuentes } from './componentes/EstadoFuentes';
import { Favoritos } from './componentes/Favoritos';
import { FiltrosMovil } from './componentes/Filtros';
import { Ficha } from './componentes/Ficha';
import { Guardadas } from './componentes/Guardadas';
import { Hoja } from './componentes/Hoja';
import { Fila, FilaEsqueleto } from './componentes/Fila';
import { FranjaMercado, Mercado } from './componentes/Mercado';
import { Comparar, Tabla } from './componentes/Tabla';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { atras, useCapaAtras } from './atras';
import { Inicio, SinResultados } from './componentes/Estados';
import { Navegacion, type Seccion } from './componentes/Navegacion';
import { resultadosDemo } from './demo';
import { etiquetasExcluir, FILTROS_VACIOS, type Corte, type EstadoFiltros } from './filtros';
import { euros, NOMBRE_FUENTE } from './formato';
import { guardarClaves, useGuardadas } from './guardadas';
import { detectarPlataforma } from './plataformas/detectar';
import type { Plataforma } from './plataformas/tipos';
import { temaEfectivo } from './tema';
import { useAncho, useEscritorio } from './useEscritorio';

const REPO = 'dedonatogabriel-bot/chollometro';
/** Si una web pide verificación («¿eres humano?»), abrirla en el navegador la resuelve y se guardan las cookies. */
const SITIO: Partial<Record<string, string>> = { milanuncios: 'https://www.milanuncios.com/', todocoleccion: 'https://www.todocoleccion.net/', backmarket: 'https://www.backmarket.es/', vinted: 'https://www.vinted.es/' };

/** Las coordenadas de los anuncios son aproximadas: sin margen se perderían los del borde que Wallapop sí da por buenos. */
const MARGEN_RADIO = 1.1;

export function App() {
  const escritorio = useEscritorio();
  const ancho = useAncho();
  const [plat, setPlat] = useState<Plataforma>();
  const [aj, setAj] = useAjustes();
  const [consulta, setConsulta] = useState(aj.ultimaBusqueda);
  const [f, setF] = useState<EstadoFiltros>(FILTROS_VACIOS);
  const onF = (c: Partial<EstadoFiltros>) => setF((x) => ({ ...x, ...c }));
  const { min, max, excluir, perfil, orden, ocultarRiesgo } = f;
  const [corte, setCorte] = useState<Corte>('todos');
  const [resultados, setResultados] = useState<Record<string, ResultadoFuente>>({});
  const [buscando, setBuscando] = useState(false);
  const [buscado, setBuscado] = useState('');
  const [total, setTotal] = useState<number>();
  const [selId, setSelId] = useState<string>();
  const [grupoSel, setGrupoSel] = useState('todos');
  const [rango, setRango] = useState<[number, number]>();
  const [hojaMercado, setHojaMercado] = useState(false);
  const [seccion, setSeccion] = useState<Seccion>('buscar');
  const [hojaFiltros, setHojaFiltros] = useState(false);
  const [nueva, setNueva] = useState<{ v: string; url: string }>();
  const gd = useGuardadas(plat);
  const [revisando, setRevisando] = useState(false);
  const [aviso, setAviso] = useState('');
  const vista = aj.vista;
  const [comparar, setComparar] = useState<string[]>([]);
  const [hojaComparar, setHojaComparar] = useState(false);
  const [toast, setToast] = useState<{ texto: string; deshacer: () => void }>();
  const toastT = useRef<number | undefined>(undefined);
  const scrollLista = useRef(0);
  useEffect(() => { if (plat) void guardarClaves(plat, { ebayClientId: aj.ebayClientId, ebayClientSecret: aj.ebayClientSecret }); }, [plat, aj.ebayClientId, aj.ebayClientSecret]);
  const pendientes = gd.estado.busquedas.reduce((n, b) => n + (b.pendientes?.length ?? 0), 0);
  const yaGuardada = gd.estado.busquedas.some((b) => b.consulta.trim().toLowerCase() === consulta.trim().toLowerCase());
  const idBusqueda = useRef(0);

  useEffect(() => void detectarPlataforma().then(setPlat), []);

  // ?demo → datos de ejemplo sin red (para ver y probar la interfaz). ?demo&sel=ID abre la ficha de ese anuncio.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (!q.has('demo')) return;
    const rs = resultadosDemo();
    setResultados(Object.fromEntries(rs.map((r) => [r.fuente, r])));
    setConsulta('iphone 13');
    setBuscado('iphone 13');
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

  const filtrosZona = useMemo<Filtros>(() => {
    const u = ubicacionDePostal(aj.cp);
    return u ? { lat: u.lat, lon: u.lon, radioKm: aj.radioKm } : {};
  }, [aj.cp, aj.radioKm]);

  const buscar = useCallback(
    async (forzar = false) => {
      const q = consulta.trim();
      if (!q || !ctx || !plat) return;
      const id = ++idBusqueda.current;
      setSeccion('buscar');
      setBuscando(true);
      setBuscado(q);
      setResultados({});
      setSelId(undefined);
      setGrupoSel('todos');
      setRango(undefined);
      setTotal(undefined);
      setAj({ ultimaBusqueda: q });
      const t0 = performance.now();
      const filtros: Filtros = { precioMin: min ? Number(min) : undefined, precioMax: max ? Number(max) : undefined, ...filtrosZona, ...(filtrosZona.radioKm ? { ampliarSiVacio: true } : {}) };
      const activas = (Object.keys(aj.fuentes) as FuenteId[]).filter((x) => aj.fuentes[x]);
      await buscarEnTodas(q, filtros, ctx, {
        fuentes: activas,
        plan: plat.plan,
        forzar,
        alResponder: (r) => {
          if (id !== idBusqueda.current) return;
          setResultados((x) => ({ ...x, [r.fuente]: r }));
        },
      });
      if (id === idBusqueda.current) {
        setTotal(performance.now() - t0);
        setBuscando(false);
      }
    },
    [consulta, ctx, plat, min, max, aj.fuentes, setAj, filtrosZona],
  );

  const [verDescartados, setVerDescartados] = useState(false);
  const [lanzar, setLanzar] = useState(0);
  useEffect(() => { if (lanzar) void buscar(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lanzar]);
  const abrirGuardada = (b: BusquedaGuardada) => {
    setConsulta(b.consulta);
    setF((x) => ({ ...x, min: b.filtros.precioMin != null ? String(b.filtros.precioMin) : '', max: b.filtros.precioMax != null ? String(b.filtros.precioMax) : '', perfil: b.perfil }));
    setSeccion('buscar');
    setLanzar((n) => n + 1);
  };

  // El análisis se recalcula cada vez que llega una fuente, sin bloquear la lista.
  const analisis = useMemo(() => {
    const { anuncios, referencias } = juntarAnuncios(Object.values(resultados));
    const palabras = etiquetasExcluir(excluir).map((p) => p.toLowerCase());
    const filtrados = anuncios.filter((a) => !palabras.some((p) => `${a.titulo} ${a.descripcion ?? ''}`.toLowerCase().includes(p)));
    return analizar(filtrados, buscado, { perfil, referencias });
  }, [resultados, buscado, perfil, excluir]);

  const marcas = gd.estado.marcas;
  // Nada dentro del radio: lo que llega es de fuera y con envío, así que el filtro de cercanía no se aplica.
  const ampliada = !!resultados.wallapop?.ampliada;
  const lista = useMemo(() => {
    let l = analisis.analizados;
    if (grupoSel !== 'todos') l = l.filter((a) => a.grupo === grupoSel);
    if (rango) l = l.filter((a) => a.coste >= rango[0] && a.coste <= rango[1]);
    if (!verDescartados) l = l.filter((a) => marcas?.[a.anuncio.id]?.e !== 'descartado');
    if (corte === 'favoritos') l = l.filter((a) => marcas?.[a.anuncio.id]?.e === 'fav');
    if (ocultarRiesgo) l = l.filter((a) => !a.banderas.some((b) => b.grave));
    if (aj.soloCerca && filtrosZona.lat != null && !ampliada) l = l.filter((a) => a.anuncio.distanciaKm == null || a.anuncio.distanciaKm <= aj.radioKm * MARGEN_RADIO);
    if (corte === 'chollos') l = l.filter((a) => a.etiqueta === 'chollo');
    if (corte === 'buenos') l = l.filter((a) => a.etiqueta === 'chollo' || a.etiqueta === 'buen_precio');
    const o = [...l];
    if (orden === 'precio') o.sort((a, b) => a.coste - b.coste);
    else if (orden === 'cerca') o.sort((a, b) => (a.anuncio.distanciaKm ?? Infinity) - (b.anuncio.distanciaKm ?? Infinity));
    else if (orden === 'recientes') o.sort((a, b) => (b.anuncio.publicado ?? 0) - (a.anuncio.publicado ?? 0));
    return o;
  }, [analisis, ocultarRiesgo, corte, orden, verDescartados, marcas, grupoSel, rango, aj.soloCerca, aj.radioKm, filtrosZona, ampliada]);

  const selBase = lista.find((a) => a.anuncio.id === selId) ?? analisis.analizados.find((a) => a.anuncio.id === selId);
  // Detalle bajo demanda (todas las fotos y la descripción), solo para el anuncio abierto.
  const [detalles, setDetalles] = useState<Record<string, DetalleAnuncio | 'cargando' | 'error'>>({});
  useEffect(() => {
    const an = selBase?.anuncio;
    if (!an || !ctx || detalles[an.id]) return;
    const fu = FUENTES.find((x) => x.id === an.fuente);
    if (!fu?.detalle) return;
    setDetalles((d) => ({ ...d, [an.id]: 'cargando' }));
    fu.detalle(an, ctx).then(
      (r) => setDetalles((d) => ({ ...d, [an.id]: r })),
      () => setDetalles((d) => ({ ...d, [an.id]: 'error' })),
    );
  }, [selBase?.anuncio.id, ctx]); // eslint-disable-line react-hooks/exhaustive-deps
  const det = selBase ? detalles[selBase.anuncio.id] : undefined;
  const sel = selBase && det && typeof det === 'object'
    ? { ...selBase, anuncio: { ...selBase.anuncio, fotos: det.fotos?.length ? det.fotos : selBase.anuncio.fotos, descripcion: det.descripcion ?? selBase.anuncio.descripcion } }
    : selBase;
  const descartadosAqui = analisis.analizados.filter((a) => marcas?.[a.anuncio.id]?.e === 'descartado').length;
  const cuentas = useMemo(() => {
    const nBuenos = analisis.analizados.filter((a) => a.etiqueta === 'chollo' || a.etiqueta === 'buen_precio').length;
    return {
      todos: analisis.analizados.length,
      buenos: nBuenos,
      chollos: analisis.analizados.filter((a) => a.etiqueta === 'chollo').length,
      favoritos: analisis.analizados.filter((a) => marcas?.[a.anuncio.id]?.e === 'fav').length,
    };
  }, [analisis, marcas]);
  const nube = analisis.nube;
  const rs = Object.values(resultados);
  const fallos = rs.filter((r) => !(r.ok && r.anuncios.length) && aj.fuentes[r.fuente] && !r.error?.includes('faltan las claves'));
  const nFiltros = (min || max ? 1 : 0) + (etiquetasExcluir(excluir).length ? 1 : 0) + (ocultarRiesgo ? 1 : 0) + (perfil !== 'tecnologia' ? 1 : 0) + (Object.values(aj.fuentes).some((v) => !v) ? 1 : 0);

  const guardarBusqueda = async () => {
    const q = (buscado || consulta).trim();
    if (!q) return;
    const filtros: Filtros = { ...(min ? { precioMin: parseFloat(min) } : {}), ...(max ? { precioMax: parseFloat(max) } : {}), ...filtrosZona };
    await gd.guardar({ consulta: q, filtros, perfil, fuentes: FUENTES.filter((x) => aj.fuentes[x.id]).map((x) => x.id), precioObjetivo: nube ? Math.round(nube.p25) : undefined });
    setAviso(`Guardada. Aviso si sale algo por ${nube ? euros(Math.round(nube.p25)) : 'debajo de tu precio'} o un chollo; puedes cambiar el precio aquí.`);
    setSeccion('guardadas');
  };
  const revisarYa = async () => {
    if (!plat?.revisarAhora) return;
    setRevisando(true);
    try { await plat.revisarAhora(); await gd.recargar(); } finally { setRevisando(false); }
  };

  // Deslizar / X: marca con «Deshacer» durante 5 s.
  const marcarDeshacer = (a: Analizado, e: Marca['e'], texto: string) => {
    const antes = marcas?.[a.anuncio.id]?.e ?? 'ninguna';
    void gd.marcar(a, e);
    window.clearTimeout(toastT.current);
    setToast({ texto, deshacer: () => { void gd.marcar(a, antes); setToast(undefined); } });
    toastT.current = window.setTimeout(() => setToast(undefined), 5000);
  };

  const fichaMovilAhora = !escritorio && seccion === 'buscar' && !!selId;
  // «Atrás»: en Android, pila propia de capas (ver atras.ts); en la web, historial del navegador.
  const nativo = Capacitor.isNativePlatform();
  useCapaAtras(nativo && fichaMovilAhora, () => setSelId(undefined));
  useCapaAtras(nativo && seccion !== 'buscar', () => setSeccion('buscar'));
  useEffect(() => {
    if (nativo || !fichaMovilAhora) return;
    history.pushState({ ficha: 1 }, '');
    const volver = () => setSelId(undefined);
    window.addEventListener('popstate', volver, { once: true });
    return () => window.removeEventListener('popstate', volver);
  }, [nativo, fichaMovilAhora]);
  useEffect(() => {
    if (nativo || seccion === 'buscar') return;
    history.pushState({ seccion }, '');
    const volver = () => setSeccion('buscar');
    window.addEventListener('popstate', volver, { once: true });
    return () => window.removeEventListener('popstate', volver);
  }, [nativo, seccion]);
  useEffect(() => {
    if (!nativo) return;
    const h = CapApp.addListener('backButton', () => { if (!atras()) void CapApp.exitApp(); });
    return () => void h.then((x) => x.remove());
  }, [nativo]);
  // Conserva el scroll de la lista al volver de la ficha en móvil.
  useEffect(() => {
    if (fichaMovilAhora) return;
    const l = document.querySelector('[data-lista]');
    if (l && scrollLista.current) requestAnimationFrame(() => { l.scrollTop = scrollLista.current; });
  }, [fichaMovilAhora]);

  // Atajos de teclado (PC): / buscar · ↑ ↓ moverse · Enter abrir anuncio · F favorito · X descartar · Esc cerrar
  useEffect(() => {
    if (!escritorio || seccion !== 'buscar') return;
    const t = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const escribiendo = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') { if (escribiendo) el.blur(); else setSelId(undefined); return; }
      if (escribiendo || document.querySelector('[role=dialog]')) return;
      const i = lista.findIndex((a) => a.anuncio.id === selId);
      const ir = (j: number) => {
        const a = lista[Math.max(0, Math.min(lista.length - 1, j))];
        if (!a) return;
        setSelId(a.anuncio.id);
        gd.verVisto(a.anuncio.id);
        document.getElementById(`fila-${a.anuncio.id}`)?.scrollIntoView({ block: 'nearest' });
      };
      if (e.key === '/') { e.preventDefault(); document.querySelector<HTMLInputElement>('input[placeholder^="¿Qué chollo"]')?.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); ir(i + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); ir(i < 0 ? 0 : i - 1); }
      else if (e.key === 'Enter' && i >= 0) plat?.abrir(lista[i]!.anuncio.url);
      else if ((e.key === 'f' || e.key === 'F') && i >= 0) { const a = lista[i]!; marcarDeshacer(a, marcas?.[a.anuncio.id]?.e === 'fav' ? 'ninguna' : 'fav', 'Favorito actualizado'); }
      else if ((e.key === 'x' || e.key === 'X') && i >= 0) { const a = lista[i]!; marcarDeshacer(a, 'descartado', 'Descartado'); ir(i); }
    };
    window.addEventListener('keydown', t);
    return () => window.removeEventListener('keydown', t);
  });

  if (!plat) return <div className="grid h-full place-items-center text-tenue">Cargando…</div>;

  const noche = temaEfectivo(aj.tema) === 'noche';
  const abrirFuentes = () => setSeccion('fuentes');
  const marcar = (a: Parameters<typeof gd.marcar>[0], e: Parameters<typeof gd.marcar>[1]) => void gd.marcar(a, e);
  const fichaMovil = !escritorio && seccion === 'buscar' && !!sel;

  const banners = (
    <>
      {nueva && (
        <p className="mx-4 mt-2 rounded-[10px] border border-borde bg-panel2 p-2.5 text-[13px] md:mx-5">
          Hay una versión nueva ({nueva.v}). <button className="font-bold underline" onClick={() => plat.abrir(nueva.url)}>Descargarla</button>
        </p>
      )}
      {ampliada && (
        <p className="mx-4 mt-2 rounded-[10px] border border-borde bg-panel2 p-2.5 text-[13px] md:mx-5">
          Wallapop no tiene nada a menos de {aj.radioKm} km de {aj.cp}. Te enseño los del resto de España que admiten envío.
        </p>
      )}
      {fallos.length > 0 && (
        <div className="mx-4 mt-2 rounded-[10px] border border-riesgo/40 bg-riesgofondo p-3 text-[13px] text-riesgo md:mx-5">
          {fallos.map((r) => (
            <p key={r.fuente} className="mb-1">
              <strong>{NOMBRE_FUENTE[r.fuente]}</strong> <span>✘</span> {r.ok ? 'no tiene anuncios para esta búsqueda' : r.error}
              {SITIO[r.fuente] && /403|bloquead|captcha|Just a moment|Pardon|verificación/i.test(r.error ?? '') && (
                <button className="ml-2 min-h-8 rounded-[10px] bg-tinta px-3 font-semibold text-sobretinta" onClick={() => plat.abrir(SITIO[r.fuente]!)}>Abrir {NOMBRE_FUENTE[r.fuente]} para verificar</button>
              )}
            </p>
          ))}
          {!buscando && <button className="mt-1 min-h-8 rounded-[10px] border border-riesgo/50 px-3 font-semibold" onClick={() => void buscar(true)}>Reintentar ahora</button>}
        </div>
      )}
    </>
  );

  const columnaLista = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {!escritorio && nube && !sel && <FranjaMercado analisis={analisis} onAbrir={() => setHojaMercado(true)} />}
      {rango && (
        <div className="flex items-center gap-2 border-b border-borde bg-panel2 px-3.5 py-2 text-[13px]">
          <span className="font-semibold">Precio {euros(rango[0])}–{euros(rango[1])}</span>
          <button className="ml-auto min-h-9 rounded-[10px] border border-borde bg-panel px-3 font-semibold" onClick={() => setRango(undefined)}>Quitar filtro de precio</button>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto" data-lista>
        {buscando && lista.length === 0 && Array.from({ length: 5 }, (_, i) => <FilaEsqueleto key={i} escritorio={escritorio} />)}
        {escritorio && vista === 'tabla' && lista.length > 0 && (
          <>
            <Tabla compacta={!!sel} lista={lista} selId={sel?.anuncio.id} marcas={marcas} comparar={comparar} onComparar={(id) => setComparar((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(0, 3)))} onElegir={(a) => { setSelId(a.anuncio.id); gd.verVisto(a.anuncio.id); }} />
            {comparar.length > 0 && (
              <div className="sticky bottom-0 flex items-center gap-2 border-t border-borde bg-panel p-2">
                <span className="text-[13px] text-tenue">{comparar.length} de 3 seleccionados</span>
                <button className="ml-auto min-h-11 rounded-[10px] bg-tinta px-4 text-[13px] font-bold text-sobretinta disabled:opacity-40" disabled={comparar.length < 2} onClick={() => setHojaComparar(true)}>Comparar</button>
                <button className="min-h-11 rounded-[10px] border border-borde px-3 text-[13px]" onClick={() => setComparar([])}>Limpiar</button>
              </div>
            )}
          </>
        )}
        {!(escritorio && vista === 'tabla') && lista.map((a) => (
          <Fila key={a.anuncio.id} id={`fila-${a.anuncio.id}`} a={a} nube={nube} grupo={analisis.grupos[a.grupo]} escritorio={escritorio} activa={sel?.anuncio.id === a.anuncio.id} marca={marcas?.[a.anuncio.id]?.e} visto={!!gd.estado.vistos?.[a.anuncio.id]} onMarcar={(e) => marcar(a, e)} onDeslizar={(d) => (d === 'izq' ? marcarDeshacer(a, 'descartado', 'Descartado') : marcarDeshacer(a, 'fav', 'Guardado en favoritos'))} onClick={() => { scrollLista.current = document.querySelector('[data-lista]')?.scrollTop ?? 0; setSelId(a.anuncio.id); gd.verVisto(a.anuncio.id); }} />
        ))}
        {!buscando && total != null && lista.length === 0 && <SinResultados hayFiltros={nFiltros > 0 || corte !== 'todos' || !!rango} onQuitar={() => { setF(FILTROS_VACIOS); setCorte('todos'); setRango(undefined); setGrupoSel('todos'); }} />}
        {!buscando && total != null && lista.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-3 p-3 text-[13px]">
            {descartadosAqui > 0 && <button className="min-h-11 text-tenue underline" onClick={() => setVerDescartados(!verDescartados)}>{verDescartados ? 'Ocultar descartados' : `+${descartadosAqui} descartados`}</button>}
            <button className="flex min-h-11 items-center gap-2 rounded-[10px] border border-borde px-4 text-tenue hover:text-texto" onClick={() => void buscar(true)}><RefreshCw size={14} /> Actualizar resultados</button>
          </div>
        )}
        {total == null && !buscando && lista.length === 0 && <Inicio guardadas={gd.estado.busquedas} onAbrir={abrirGuardada} />}
      </div>
    </div>
  );

  const detalle = sel ? (
    <Ficha cargandoDetalle={det === 'cargando'} a={sel} todos={analisis.analizados} nube={analisis.grupos[sel.grupo] ?? nube} perfil={perfil} referencia={analisis.referencia} onVolver={() => (escritorio || Capacitor.isNativePlatform() ? setSelId(undefined) : history.back())} onAbrir={() => plat.abrir(sel.anuncio.url)} onElegir={(a) => setSelId(a.anuncio.id)} />
  ) : nube ? (
    <Mercado analisis={analisis} grupoSel={grupoSel} onGrupo={setGrupoSel} onElegir={(a) => setSelId(a.anuncio.id)} plat={plat} rango={rango} onRango={setRango} consulta={buscado} />
  ) : (
    <div className="grid flex-1 place-items-center border-l border-borde text-tenue">El análisis del mercado aparecerá aquí</div>
  );

  const anchoLista = !escritorio ? undefined : ancho ? (sel ? 420 : 508) : 360;
  const buscarVista = (
    <>
      <BarraBusqueda
        escritorio={escritorio} consulta={consulta} onConsulta={setConsulta} onBuscar={() => void buscar()} buscando={buscando}
        puedeGuardar={total != null && !buscando && lista.length > 0 && !yaGuardada} onGuardar={() => void guardarBusqueda()}
        resultados={resultados} fuentes={aj.fuentes} onFuentes={(fu) => setAj({ fuentes: fu })} total={total} onAbrirFuentes={abrirFuentes}
        corte={corte} onCorte={setCorte} cuentas={cuentas} f={f} onF={onF} nFiltros={nFiltros} onAbrirFiltros={() => setHojaFiltros(true)}
        vista={vista} onVista={(v: Vista) => setAj({ vista: v })}
      />
      {banners}
      <main className="flex min-h-0 min-w-0 flex-1">
        {escritorio ? (
          <>
            {vista !== 'mercado' && <div className={`flex min-h-0 flex-col ${vista === 'tabla' && !sel ? 'min-w-0 flex-1' : 'shrink-0 border-r border-borde'}`} style={vista === 'tabla' && !sel ? undefined : { width: vista === 'tabla' ? 620 : anchoLista }}>{columnaLista}</div>}
            {!(vista === 'tabla' && !sel) && <div className="flex min-h-0 min-w-0 flex-1 flex-col">{detalle}</div>}
          </>
        ) : (
          columnaLista
        )}
      </main>
      {!escritorio && nube && (
        <Hoja abierta={hojaMercado} onCerrar={() => setHojaMercado(false)} titulo="Mercado">
          <Mercado analisis={analisis} grupoSel={grupoSel} onGrupo={setGrupoSel} onElegir={(a) => { setHojaMercado(false); setSelId(a.anuncio.id); }} plat={plat} rango={rango} onRango={setRango} consulta={buscado} />
        </Hoja>
      )}
      <Comparar abierta={hojaComparar} items={lista.filter((a) => comparar.includes(a.anuncio.id))} onCerrar={() => setHojaComparar(false)} onAbrir={(a) => { setHojaComparar(false); setSelId(a.anuncio.id); }} />
      {toast && (
        <div role="status" className="pie-seguro fixed inset-x-3 bottom-20 z-50 mx-auto flex max-w-sm items-center gap-3 rounded-[12px] bg-tinta px-4 py-2 text-[13px] font-semibold text-sobretinta shadow-lg md:bottom-6">
          <span className="flex-1">{toast.texto}</span>
          <button className="min-h-11 font-bold underline" onClick={toast.deshacer}>Deshacer</button>
        </div>
      )}
      <Hoja abierta={hojaFiltros && !escritorio} onCerrar={() => setHojaFiltros(false)} titulo="Filtros">
        <FiltrosMovil f={f} onF={onF} fuentes={aj.fuentes} onFuentes={(fu) => setAj({ fuentes: fu })} />
        <button className="mt-4 h-12 w-full rounded-[10px] bg-tinta text-[15px] font-bold text-sobretinta" onClick={() => setHojaFiltros(false)}>Ver {lista.length} anuncios</button>
      </Hoja>
    </>
  );

  return (
    <div className="mx-auto flex h-full max-w-[1920px] flex-col md:flex-row">
      {escritorio && <Navegacion escritorio seccion={seccion} onSeccion={setSeccion} pendientes={pendientes} noche={noche} onTema={() => setAj({ tema: noche ? 'dia' : 'noche' })} />}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {fichaMovil ? (
          <div className="flex min-h-0 flex-1 flex-col">{detalle}</div>
        ) : seccion === 'buscar' ? (
          buscarVista
        ) : seccion === 'guardadas' ? (
          <>
            {aviso && <p className="mx-4 mt-3 rounded-[10px] border border-borde bg-panel2 p-3 text-[13px] md:mx-8">{aviso}</p>}
            <Guardadas estado={gd.estado} plat={plat} cambiar={gd.cambiar} actualizar={gd.actualizar} borrar={gd.borrar} onBuscar={abrirGuardada} onRevisar={plat.revisarAhora ? () => void revisarYa() : undefined} onProbar={plat.probarAviso ? () => void plat.probarAviso!() : undefined} revisando={revisando} onCerrar={() => setSeccion('buscar')} />
          </>
        ) : seccion === 'favoritos' ? (
          <Favoritos estado={gd.estado} plat={plat} onQuitar={(id) => void gd.cambiar((e) => ({ ...e, marcas: { ...e.marcas, [id]: { ...e.marcas![id]!, e: 'ninguna', t: Date.now() } } }))} />
        ) : seccion === 'fuentes' ? (
          <EstadoFuentes resultados={rs} plat={plat} ctx={ctx!} onCerrar={() => setSeccion('buscar')} total={total} />
        ) : (
          <Ajustes aj={aj} onAj={setAj} sync={gd.sync} sincronizando={gd.sincronizando} onToken={(t) => void gd.guardarToken(t)} onSincronizar={() => void gd.sincronizar()} escritorio={escritorio} onFuentes={abrirFuentes} />
        )}
      </div>
      {!escritorio && !fichaMovil && <Navegacion escritorio={false} seccion={seccion === 'fuentes' ? 'ajustes' : seccion} onSeccion={setSeccion} pendientes={pendientes} noche={noche} onTema={() => setAj({ tema: noche ? 'dia' : 'noche' })} />}
    </div>
  );
}

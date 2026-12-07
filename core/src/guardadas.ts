import { analizar, type Analizado, type Perfil } from './analisis';
import { buscarEnTodas, juntarAnuncios, type PlanMetodos } from './buscador';
import type { Contexto, Filtros, FuenteId, Metodo, ResultadoFuente } from './tipos';

/** Una búsqueda que se revisa sola cada hora. */
export interface BusquedaGuardada {
  id: string;
  nombre: string;
  consulta: string;
  filtros: Filtros;
  /** Avisar si hay algo nuevo con coste total ≤ este precio (€). */
  precioObjetivo?: number;
  /** Avisar también de cualquier anuncio nuevo con etiqueta Chollo. */
  avisarChollos: boolean;
  perfil: Perfil;
  /** Fuentes a revisar; vacío = todas las activas. */
  fuentes?: FuenteId[];
  activa: boolean;
  creada: number;
  /** Última edición de la configuración (para sincronizar entre aparatos: gana la más reciente). */
  modificada?: number;
  ultimaRevision?: number;
  /** Resultado de la última revisión: para la pantalla de estado y los avisos de fallo. */
  ultimoError?: string;
  fallosSeguidos?: number;
  /** Anuncios ya avisados (id → cuándo), para no repetir. Se poda a 60 días. */
  avisados: Record<string, number>;
  /** Cuántos anuncios nuevos que cumplen hay sin ver (para la insignia). */
  pendientes?: PendienteAviso[];
  /** Una muestra del mercado por día (gráfica de evolución del precio). Máximo 120 días. */
  historial?: PuntoHistorial[];
}

export interface PuntoHistorial {
  /** Inicio del día (ms). */
  t: number;
  n: number;
  min: number;
  p25: number;
  p50: number;
}

export interface Bajada {
  id: string;
  titulo: string;
  antes: number;
  ahora: number;
  url: string;
  fuente: FuenteId;
}

export interface PendienteAviso {
  id: string;
  titulo: string;
  coste: number;
  nota: number;
  fuente: FuenteId;
  url: string;
  foto?: string;
  etiqueta: Analizado['etiqueta'];
  desde: number;
}

export interface AjustesAvisos {
  activos: boolean;
  /** Horas de silencio en formato HH:MM (hora local). Si desde = hasta, no hay silencio. */
  silencioDesde: string;
  silencioHasta: string;
  /** Minutos entre revisiones automáticas (mínimo 30). */
  cadenciaMin: number;
}

/** Favorito o descartado de un anuncio (sincronizado). 'ninguna' = se quitó la marca (queda como borrado). */
export interface Marca {
  e: 'fav' | 'descartado' | 'ninguna';
  t: number;
  titulo?: string;
  url?: string;
  foto?: string;
  precio?: number;
  fuente?: FuenteId;
}

/** Salud de una fuente en un origen (`wallapop@servidor`, `milanuncios@app`…): cuántas revisiones seguidas ha fallado. */
export interface SaludFuente {
  t: number;
  fallosSeguidos: number;
  ultimoOk?: number;
  ultimoError?: string;
}

export interface EstadoGuardadas {
  version: 1;
  busquedas: BusquedaGuardada[];
  avisos: AjustesAvisos;
  /** Cuándo se editaron los ajustes de avisos (sincronización). */
  avisosModificado?: number;
  /** Búsquedas borradas (id → cuándo), para que el borrado llegue a los demás aparatos. */
  borradas?: Record<string, number>;
  /** Favoritos y descartados por id de anuncio. */
  marcas?: Record<string, Marca>;
  /** Anuncios ya abiertos (id → cuándo); se poda a 90 días. */
  vistos?: Record<string, number>;
  /** Estado de cada fuente según las revisiones automáticas. */
  salud?: Record<string, SaludFuente>;
}

export const AVISOS_POR_DEFECTO: AjustesAvisos = { activos: true, silencioDesde: '23:00', silencioHasta: '08:00', cadenciaMin: 60 };

export const estadoVacio = (): EstadoGuardadas => ({ version: 1, busquedas: [], avisos: { ...AVISOS_POR_DEFECTO } });

export function nuevaBusqueda(p: Partial<BusquedaGuardada> & { consulta: string }, ahora = Date.now()): BusquedaGuardada {
  return {
    id: `b${ahora.toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    nombre: p.nombre?.trim() || p.consulta.trim(),
    filtros: {},
    avisarChollos: true,
    perfil: 'tecnologia',
    activa: true,
    creada: ahora,
    modificada: ahora,
    avisados: {},
    ...p,
  };
}

const minutos = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** ¿Estamos en horas de silencio? Soporta tramos que cruzan la medianoche (23:00 → 08:00). */
export function enSilencio(a: AjustesAvisos, fecha: Date): boolean {
  const d = minutos(a.silencioDesde);
  const h = minutos(a.silencioHasta);
  if (d === h) return false;
  const ahora = fecha.getHours() * 60 + fecha.getMinutes();
  return d < h ? ahora >= d && ahora < h : ahora >= d || ahora < h;
}

export interface OpcionesRevision {
  plan?: PlanMetodos;
  entorno?: 'dispositivo' | 'servidor';
  /** Métodos permitidos. En segundo plano, solo 'http' (sin pestañas ni WebViews ocultos). */
  metodos?: Metodo[];
  ahora?: number;
  silencio?: boolean;
  /** Favoritos conocidos, para detectar bajadas de precio. */
  marcas?: Record<string, Marca>;
  /** Pausa entre búsquedas, para ser respetuosos con las webs. */
  pausaMs?: number;
  /** Quién revisa: 'app' (móvil/PC) o 'servidor' (Actions). Cada origen lleva su propia cuenta de fallos. */
  origen?: string;
  esperar?: (ms: number) => Promise<void>;
}

export interface ResultadoRevision {
  busqueda: BusquedaGuardada;
  /** Nuevos que cumplen y hay que avisar (vacío en silencio). */
  nuevos: PendienteAviso[];
  fuentes: ResultadoFuente[];
  /** Las fuentes realmente consultadas (sin las que este modo no puede usar). */
  consultadas: ResultadoFuente[];
  analizados: number;
  /** Favoritos cuyo precio ha bajado desde que se guardaron (≥5 % y ≥2 €). */
  bajadas: Bajada[];
}

const DIA = 86_400_000;

export function cumple(b: BusquedaGuardada, a: Analizado): boolean {
  if (a.banderas.some((x) => x.grave)) return false;
  if (a.anuncio.reservado || a.anuncio.vendido) return false;
  if (b.precioObjetivo != null && a.coste <= b.precioObjetivo) return true;
  return b.avisarChollos && a.etiqueta === 'chollo';
}

/** Revisa UNA búsqueda guardada: busca, analiza y separa los anuncios nuevos que cumplen. */
export async function revisarBusqueda(b: BusquedaGuardada, ctx: Contexto, op: OpcionesRevision = {}): Promise<ResultadoRevision> {
  const ahora = op.ahora ?? Date.now();
  const permitidos = op.metodos;
  const plan: PlanMetodos = {};
  if (permitidos) {
    // Cada fuente solo con los métodos permitidos, respetando el orden del plan.
    for (const f of ['wallapop', 'vinted', 'milanuncios', 'ebay', 'todocoleccion', 'backmarket'] as FuenteId[]) {
      const orden = op.plan?.[f] ?? ['http', 'navegador'];
      plan[f] = orden.filter((m) => permitidos.includes(m));
    }
  }
  const fuentes = await buscarEnTodas(b.consulta, b.filtros, ctx, {
    fuentes: b.fuentes?.length ? b.fuentes : undefined,
    plan: permitidos ? plan : op.plan,
    entorno: op.entorno,
    forzar: true,
    cacheMin: 0,
  });
  // Una fuente sin ningún método permitido (p. ej. Todocolección en PC sin pestañas) no cuenta como fallo.
  const consultadas = fuentes.filter((r) => !(permitidos && plan[r.fuente]?.length === 0));
  const { anuncios, referencias } = juntarAnuncios(consultadas);
  const an = analizar(anuncios, b.consulta, { perfil: b.perfil, referencias, ahora });

  const avisados = { ...b.avisados };
  for (const [k, t] of Object.entries(avisados)) if (ahora - t > 60 * DIA) delete avisados[k];

  const candidatos = an.analizados.filter((a) => cumple(b, a) && !avisados[a.anuncio.id]);
  const nuevos: PendienteAviso[] = candidatos.map((a) => ({
    id: a.anuncio.id,
    titulo: a.anuncio.titulo,
    coste: a.coste,
    nota: a.nota,
    fuente: a.anuncio.fuente,
    url: a.anuncio.url,
    foto: a.anuncio.fotos[0],
    etiqueta: a.etiqueta,
    desde: ahora,
  }));
  // En silencio no se marcan como avisados: saldrán en la primera revisión fuera del silencio.
  if (!op.silencio) for (const n of nuevos) avisados[n.id] = ahora;

  const bajadas: Bajada[] = [];
  for (const a of an.analizados) {
    const m = op.marcas?.[a.anuncio.id];
    if (m?.e === 'fav' && m.precio != null && m.precio - a.coste >= Math.max(2, 0.05 * m.precio) && !a.anuncio.vendido)
      bajadas.push({ id: a.anuncio.id, titulo: a.anuncio.titulo, antes: m.precio, ahora: a.coste, url: a.anuncio.url, fuente: a.anuncio.fuente });
  }
  // Historial: una muestra por día del mercado completo de la búsqueda.
  const dia = Math.floor(ahora / DIA) * DIA;
  let historial = b.historial ?? [];
  if (an.nube && an.nube.n >= 5) {
    historial = historial.filter((h) => h.t !== dia && ahora - h.t < 120 * DIA);
    historial.push({ t: dia, n: an.nube.n, min: an.nube.min, p25: an.nube.p25, p50: an.nube.p50 });
  }
  const algunaOk = consultadas.some((r) => r.ok && r.anuncios.length > 0);
  const error = algunaOk ? undefined : consultadas.map((r) => `${r.fuente}: ${r.error ?? 'sin resultados'}`).join(' · ') || 'Sin fuentes disponibles';
  const pend = [...(b.pendientes ?? []), ...(op.silencio ? [] : nuevos)].filter((p, i, l) => l.findIndex((q) => q.id === p.id) === i).slice(-50);
  const resultado: BusquedaGuardada = {
    ...b,
    avisados,
    ultimaRevision: ahora,
    ultimoError: error,
    fallosSeguidos: error ? (b.fallosSeguidos ?? 0) + 1 : 0,
    pendientes: pend,
    historial,
  };
  return { busqueda: resultado, nuevos: op.silencio ? [] : nuevos, fuentes, consultadas, analizados: an.analizados.length, bajadas: op.silencio ? [] : bajadas };
}

export interface Aviso {
  titulo: string;
  cuerpo: string;
  /** Notificación de fallo (no de chollos). */
  tipo: 'chollos' | 'bajada' | 'fallo';
  url?: string;
  /** Cuántos anuncios nuevos agrupa. */
  total: number;
}

const euros = (n: number) => `${Math.round(n)} €`;
const NOMBRE: Record<string, string> = { wallapop: 'Wallapop', vinted: 'Vinted', milanuncios: 'Milanuncios', ebay: 'eBay', todocoleccion: 'Todocolección', backmarket: 'Back Market' };

/** Agrupa todos los nuevos de todas las búsquedas en UN solo aviso. */
export function avisoChollos(rs: ResultadoRevision[]): Aviso | undefined {
  const todos = rs.flatMap((r) => r.nuevos.map((n) => ({ n, b: r.busqueda })));
  if (!todos.length) return undefined;
  todos.sort((a, b) => b.n.nota - a.n.nota || a.n.coste - b.n.coste);
  const mejor = todos[0]!;
  const chollos = todos.filter((t) => t.n.etiqueta === 'chollo').length;
  const busquedas = [...new Set(todos.map((t) => t.b.nombre))];
  const titulo = chollos ? `${chollos === 1 ? '1 chollo nuevo' : `${chollos} chollos nuevos`}` : `${todos.length === 1 ? '1 anuncio nuevo' : `${todos.length} anuncios nuevos`} en tu precio`;
  const resto = todos.length - 1;
  const cuerpo =
    `${mejor.n.titulo.slice(0, 60)} · ${euros(mejor.n.coste)} (${NOMBRE[mejor.n.fuente] ?? mejor.n.fuente}, nota ${mejor.n.nota})` +
    (resto > 0 ? ` y ${resto} más` : '') +
    (busquedas.length > 1 ? ` · ${busquedas.slice(0, 3).join(', ')}` : ` · ${busquedas[0]}`);
  return { titulo, cuerpo, tipo: 'chollos', url: mejor.n.url, total: todos.length };
}

/** Aviso de bajadas de precio de tus favoritos (uno solo, agrupado). */
export function avisoBajadas(bajadas: Bajada[]): Aviso | undefined {
  if (!bajadas.length) return undefined;
  const b = [...bajadas].sort((x, y) => y.antes - y.ahora - (x.antes - x.ahora))[0]!;
  return {
    titulo: bajadas.length === 1 ? 'Un favorito ha bajado de precio' : `${bajadas.length} favoritos han bajado de precio`,
    cuerpo: `${b.titulo.slice(0, 60)}: de ${euros(b.antes)} a ${euros(b.ahora)} (${NOMBRE[b.fuente] ?? b.fuente})` + (bajadas.length > 1 ? ` y ${bajadas.length - 1} más` : ''),
    tipo: 'bajada',
    url: b.url,
    total: bajadas.length,
  };
}

const URL_FUENTE: Record<string, string> = { milanuncios: 'https://www.milanuncios.com/', vinted: 'https://www.vinted.es/', todocoleccion: 'https://www.todocoleccion.net/', backmarket: 'https://www.backmarket.es/' };

/**
 * Actualiza la salud de cada fuente con lo que respondió en esta ronda y devuelve los avisos de cambio:
 * uno al llegar a `umbral` fallos seguidos y otro cuando se recupera. Sin claves de eBay no cuenta como fallo.
 */
export function actualizarSalud(salud: Record<string, SaludFuente> = {}, rs: ResultadoRevision[], origen: string, ahora: number, umbral = 3): { salud: Record<string, SaludFuente>; avisos: Aviso[] } {
  const por = new Map<string, ResultadoFuente[]>();
  for (const r of rs) for (const f of r.consultadas) (por.get(f.fuente) ?? por.set(f.fuente, []).get(f.fuente)!).push(f);
  const nueva = { ...salud };
  const avisos: Aviso[] = [];
  for (const [fuente, lista] of por) {
    if (lista.every((f) => f.error?.includes('faltan las claves'))) continue;
    const clave = `${fuente}@${origen}`;
    const antes = nueva[clave];
    const bien = lista.some((f) => f.ok);
    const err = lista.find((f) => !f.ok)?.error;
    const n = bien ? 0 : (antes?.fallosSeguidos ?? 0) + 1;
    nueva[clave] = { t: ahora, fallosSeguidos: n, ultimoOk: bien ? ahora : antes?.ultimoOk, ultimoError: bien ? undefined : err };
    const nombre = NOMBRE[fuente] ?? fuente;
    if (!bien && n === umbral) {
      const verificar = /verificaci|Pardon|captcha|403/i.test(err ?? '') && URL_FUENTE[fuente];
      avisos.push({ titulo: `${nombre} no responde`, cuerpo: `Lleva ${umbral} revisiones seguidas fallando (${origen}). ${(err ?? '').slice(0, 100)}${verificar ? ' Ábrela en el navegador y resuelve la verificación.' : ''}`, tipo: 'fallo', url: verificar ? URL_FUENTE[fuente] : undefined, total: 0 });
    } else if (bien && (antes?.fallosSeguidos ?? 0) >= umbral) {
      avisos.push({ titulo: `${nombre} vuelve a funcionar`, cuerpo: `Había fallado ${antes!.fallosSeguidos} revisiones seguidas (${origen}).`, tipo: 'fallo', total: 0 });
    }
  }
  return { salud: nueva, avisos };
}

/** Aviso de fallo cuando una búsqueda falla `umbral` veces seguidas (solo en el cruce, no cada hora). */
export function avisosFallo(rs: ResultadoRevision[], umbral = 3): Aviso[] {
  return rs
    .filter((r) => r.busqueda.ultimoError && (r.busqueda.fallosSeguidos ?? 0) === umbral)
    .map((r) => ({
      titulo: `No consigo revisar «${r.busqueda.nombre}»`,
      cuerpo: `Ha fallado ${umbral} veces seguidas. ${r.busqueda.ultimoError!.slice(0, 120)}`,
      tipo: 'fallo' as const,
      total: 0,
    }));
}

export interface ResultadoRonda {
  estado: EstadoGuardadas;
  avisos: Aviso[];
  revisadas: number;
}

/** Revisa todas las búsquedas activas (una tras otra, con pausa) y devuelve el estado nuevo y los avisos a enviar. */
export async function revisarTodas(estado: EstadoGuardadas, ctx: Contexto, op: OpcionesRevision & { fecha?: Date } = {}): Promise<ResultadoRonda> {
  const fecha = op.fecha ?? new Date(op.ahora ?? Date.now());
  const silencio = op.silencio ?? (estado.avisos.activos ? enSilencio(estado.avisos, fecha) : true);
  const esperar = op.esperar ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const resultados: ResultadoRevision[] = [];
  let i = 0;
  for (const b of estado.busquedas) {
    if (!b.activa) continue;
    if (i++ > 0) await esperar(op.pausaMs ?? 1500);
    resultados.push(await revisarBusqueda(b, ctx, { ...op, marcas: estado.marcas, silencio, ahora: op.ahora ?? fecha.getTime() }));
  }
  const por = new Map(resultados.map((r) => [r.busqueda.id, r.busqueda]));
  const nuevo: EstadoGuardadas = { ...estado, busquedas: estado.busquedas.map((b) => por.get(b.id) ?? b) };
  // Cada bajada se avisa una vez: el favorito pasa a recordar el precio nuevo.
  const bajadas = [...new Map(resultados.flatMap((r) => r.bajadas).map((x) => [x.id, x])).values()];
  if (bajadas.length) {
    const t = op.ahora ?? fecha.getTime();
    const marcas = { ...estado.marcas };
    for (const x of bajadas) marcas[x.id] = { ...marcas[x.id]!, precio: x.ahora, t };
    nuevo.marcas = marcas;
  }
  const avisos: Aviso[] = [];
  if (estado.avisos.activos && !silencio) {
    const a = avisoChollos(resultados);
    if (a) avisos.push(a);
    const bj = avisoBajadas(bajadas);
    if (bj) avisos.push(bj);
  }
  if (estado.avisos.activos) avisos.push(...avisosFallo(resultados));
  const sa = actualizarSalud(estado.salud, resultados, op.origen ?? 'app', op.ahora ?? fecha.getTime());
  nuevo.salud = sa.salud;
  if (estado.avisos.activos) avisos.push(...sa.avisos);
  return { estado: nuevo, avisos, revisadas: resultados.length };
}

/**
 * La revisión en segundo plano y la pantalla pueden editar a la vez. Al guardar el resultado de una
 * revisión se parte del estado ACTUAL (con lo que haya editado el usuario) y solo se copian los campos
 * que cambia la revisión; las búsquedas borradas durante la revisión no reaparecen.
 */
function fusionMarcas(a: Record<string, Marca> = {}, b: Record<string, Marca> = {}): Record<string, Marca> | undefined {
  const m = { ...a };
  for (const [k, x] of Object.entries(b)) if (!m[k] || x.t > m[k]!.t) m[k] = x;
  return Object.keys(m).length ? m : undefined;
}

export function fusionSalud(a: Record<string, SaludFuente> = {}, b: Record<string, SaludFuente> = {}): Record<string, SaludFuente> | undefined {
  const m = { ...a };
  for (const [k, x] of Object.entries(b)) if (!m[k] || x.t > m[k]!.t) m[k] = x;
  return Object.keys(m).length ? m : undefined;
}

export function fusionarRevisiones(actual: EstadoGuardadas, revisado: EstadoGuardadas): EstadoGuardadas {
  const por = new Map(revisado.busquedas.map((b) => [b.id, b]));
  return {
    ...actual,
    busquedas: actual.busquedas.map((b) => {
      const r = por.get(b.id);
      if (!r || r.ultimaRevision == null || r.ultimaRevision === b.ultimaRevision) return b;
      // Los avisados se unen (nunca se "des-avisa" nada); los pendientes los que dejó la revisión.
      return { ...b, avisados: { ...b.avisados, ...r.avisados }, ultimaRevision: r.ultimaRevision, ultimoError: r.ultimoError, fallosSeguidos: r.fallosSeguidos, pendientes: r.pendientes, historial: r.historial };
    }),
    marcas: fusionMarcas(actual.marcas, revisado.marcas),
    salud: fusionSalud(actual.salud, revisado.salud),
  };
}

/** Lee el estado guardado (JSON) con tolerancia a datos viejos o corruptos. */
export function leerEstado(texto: string | null | undefined): EstadoGuardadas {
  try {
    const e = JSON.parse(texto ?? '') as Partial<EstadoGuardadas>;
    return { version: 1, busquedas: Array.isArray(e.busquedas) ? e.busquedas : [], avisos: { ...AVISOS_POR_DEFECTO, ...e.avisos } };
  } catch {
    return estadoVacio();
  }
}

export const CLAVE_GUARDADAS = 'chollometro.guardadas.v1';
export const CLAVE_CLAVES = 'chollometro.claves.v1';

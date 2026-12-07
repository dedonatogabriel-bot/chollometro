import type { Anuncio } from '../tipos';
import { normalizar } from '../util/texto';
import { extraerAtributos, type Atributos } from './atributos';
import { limitar, nubeDe, ordenar, rango, sinExtremos, type Nube } from './estadistica';
import { contiene, LISTAS_POR_DEFECTO, type ListasPalabras } from './palabras';

export type Perfil = 'tecnologia' | 'general';
export type Etiqueta = 'chollo' | 'buen_precio' | 'normal' | 'caro';
export type Componente = 'precio' | 'estado' | 'encaje' | 'vendedor' | 'seguridad' | 'frescura' | 'referencia';

export const PESOS: Record<Perfil, Record<Componente, number>> = {
  tecnologia: { precio: 0.38, estado: 0.14, encaje: 0.1, vendedor: 0.1, seguridad: 0.1, frescura: 0.06, referencia: 0.12 },
  general: { precio: 0.45, estado: 0.15, encaje: 0.12, vendedor: 0.1, seguridad: 0.1, frescura: 0.08, referencia: 0 },
};

export const NOMBRE_COMPONENTE: Record<Componente, string> = {
  precio: 'Precio',
  estado: 'Estado',
  encaje: 'Encaje',
  vendedor: 'Vendedor',
  seguridad: 'Pago seguro',
  frescura: 'Frescura',
  referencia: 'Vs. reacondicionado',
};

export interface Chip {
  texto: string;
  /** bueno / malo / neutro: para colorear. */
  tono: 'bueno' | 'malo' | 'neutro';
}

export interface Bandera {
  codigo: 'precio_bajo' | 'trampa' | 'cuenta_nueva' | 'una_foto' | 'sin_fotos' | 'pago_riesgo';
  texto: string;
  grave: boolean;
}

export interface Analizado {
  anuncio: Anuncio;
  atributos: Atributos;
  /** Precio + envío/protección, en euros. */
  coste: number;
  nota: number;
  etiqueta: Etiqueta;
  componentes: Partial<Record<Componente, number>>;
  chips: Chip[];
  banderas: Bandera[];
  /** Diferencia del coste frente a la mediana, en fracción (−0,22 = 22 % más barato). */
  vsMediana?: number;
  /** Percentil (0-100) del coste dentro de su grupo: 0 = el más barato. */
  posicion?: number;
  /** Grupo comparable con el que se ha medido (p. ej. «128 GB»). */
  grupo: string;
  /** Días publicado. */
  dias?: number;
}

export interface OpcionesAnalisis {
  perfil?: Perfil;
  pesos?: Partial<Record<Componente, number>>;
  listas?: Partial<ListasPalabras>;
  /** Anuncios de referencia (Back Market reacondicionado). */
  referencias?: Anuncio[];
  ahora?: number;
  /** Tolerancia: fracción de palabras de la búsqueda que debe aparecer en el título. */
  encajeMinimo?: number;
}

export interface ResultadoAnalisis {
  analizados: Analizado[];
  /** Anuncios fuera del análisis, con el motivo. */
  descartados: { anuncio: Anuncio; motivo: string }[];
  /** Nube global y por grupo. */
  nube?: Nube;
  grupos: Record<string, Nube>;
  /** Precio del reacondicionado de referencia más parecido, si hay. */
  referencia?: { precio: number; titulo: string; url: string };
}

const MINIMO_GRUPO = 6;

export const coste = (a: Anuncio) => a.precio + (a.envio ?? 0) + (a.comision ?? 0);

const STOP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'con', 'para', 'y', 'en', 'a']);
const tokens = (s: string) => normalizar(s).split(' ').filter((w) => w && !STOP.has(w));

/** Fracción de palabras de la búsqueda que están en el título (los números cuentan como palabra exacta). */
function encajaConsulta(consulta: string, titulo: string, desc = ''): number {
  const q = tokens(consulta);
  if (!q.length) return 1;
  const t = ` ${normalizar(titulo)} `;
  const td = `${t} ${normalizar(desc)} `;
  let n = 0;
  for (const w of q) {
    if (t.includes(` ${w} `) || (w.length > 3 && t.includes(w))) n += 1;
    else if (td.includes(` ${w} `)) n += 0.5;
  }
  return n / q.length;
}

/** Modelos «hermanos» que no son lo que se pide: pedir «iphone 13» no es «iphone 13 pro» si no se dijo pro/mini/max. */
function esVariante(consulta: string, titulo: string): string | undefined {
  const q = ` ${normalizar(consulta)} `;
  const t = ` ${normalizar(titulo)} `;
  for (const v of ['pro max', 'pro', 'max', 'mini', 'plus', 'ultra', 'fe', 'lite']) {
    const dentro = t.includes(` ${v} `);
    if (dentro && !q.includes(` ${v} `)) return v;
  }
  return undefined;
}

function dias(a: Anuncio, ahora: number): number | undefined {
  return a.publicado ? Math.max(0, (ahora - a.publicado) / 86_400_000) : undefined;
}

export function analizar(anuncios: Anuncio[], consulta: string, op: OpcionesAnalisis = {}): ResultadoAnalisis {
  const ahora = op.ahora ?? Date.now();
  const perfil = op.perfil ?? 'tecnologia';
  const pesos = { ...PESOS[perfil], ...op.pesos };
  const L: ListasPalabras = { ...LISTAS_POR_DEFECTO, ...op.listas };
  const minEncaje = op.encajeMinimo ?? 0.6;

  // 1) Limpieza: lo que no es el producto.
  const descartados: ResultadoAnalisis['descartados'] = [];
  const validos: { a: Anuncio; at: Atributos; texto: string }[] = [];
  const qNorm = normalizar(consulta);
  for (const a of anuncios) {
    const texto = normalizar(`${a.titulo} ${a.descripcion ?? ''}`);
    const tituloN = normalizar(a.titulo);
    const queDescarta = contiene(tituloN, L.descartar);
    // Descripción larga: solo descartamos por frases de "no es el producto" que también están en el título.
    if (queDescarta && !contiene(qNorm, [queDescarta])) {
      descartados.push({ anuncio: a, motivo: `Es «${queDescarta}», no el producto` });
      continue;
    }
    if (!Number.isFinite(a.precio) || a.precio <= 0) {
      descartados.push({ anuncio: a, motivo: 'Sin precio válido' });
      continue;
    }
    const variante = esVariante(consulta, a.titulo);
    if (variante) {
      descartados.push({ anuncio: a, motivo: `Es otro modelo («${variante}»)` });
      continue;
    }
    if (encajaConsulta(consulta, a.titulo, a.descripcion) < minEncaje) {
      descartados.push({ anuncio: a, motivo: 'No coincide con la búsqueda' });
      continue;
    }
    validos.push({ a, at: extraerAtributos(a.titulo, a.descripcion), texto });
  }

  // 1b) Duplicados: el mismo vendedor republica el anuncio (mismo título, precio ±5 %, misma web). Se queda el más reciente.
  {
    const vistos = new Map<string, typeof validos>();
    const ordenados = [...validos].sort((x, y) => (y.a.publicado ?? 0) - (x.a.publicado ?? 0) || y.a.fotos.length - x.a.fotos.length);
    const quedan = new Set<(typeof validos)[number]>();
    for (const v of ordenados) {
      if (!v.a.vendedor?.id) {
        quedan.add(v); // sin vendedor conocido no se puede saber que sea el mismo: no se toca
        continue;
      }
      const k = `${v.a.fuente}|${v.a.vendedor?.id ?? ''}|${normalizar(v.a.titulo).replace(/[^a-z0-9]+/g, ' ').trim()}`;
      const grupo = vistos.get(k) ?? vistos.set(k, []).get(k)!;
      const igual = grupo.find((g) => Math.abs(g.a.precio - v.a.precio) <= 0.05 * Math.max(g.a.precio, v.a.precio));
      if (igual) descartados.push({ anuncio: v.a, motivo: `Duplicado de otro anuncio del mismo vendedor (${igual.a.id})` });
      else {
        grupo.push(v);
        quedan.add(v);
      }
    }
    validos.splice(0, validos.length, ...validos.filter((v) => quedan.has(v)));
  }

  // 2) Valores extremos (MAD) sobre el coste, por grupo de capacidad.
  const capPedida = extraerAtributos(consulta).capacidadGb;
  const clave = (v: { at: Atributos }) => (capPedida ? `${capPedida} GB` : v.at.capacidadGb ? `${v.at.capacidadGb} GB` : 'general');
  const porGrupo = new Map<string, typeof validos>();
  for (const v of validos) {
    const k = clave(v);
    (porGrupo.get(k) ?? porGrupo.set(k, []).get(k)!).push(v);
  }
  // Grupos pequeños se funden en «general» para no medir con 2-3 datos.
  const general = validos;
  const medidas = new Map<string, Nube>();
  const costesPorGrupo = new Map<string, number[]>();
  const filtrar = (lista: typeof validos) => {
    const cs = lista.map((v) => coste(v.a));
    const ok = sinExtremos(cs);
    return cs.filter((_, i) => ok[i]);
  };
  for (const [k, lista] of porGrupo) {
    if (lista.length >= MINIMO_GRUPO) {
      const cs = filtrar(lista);
      costesPorGrupo.set(k, cs);
      const nube = nubeDe(cs);
      if (nube) medidas.set(k, nube);
    }
  }
  const csGeneral = filtrar(general);
  const nubeGeneral = nubeDe(csGeneral);
  const ordGeneral = ordenar(csGeneral);

  // Referencia (Back Market): la más barata cuyo título contenga lo pedido y la misma capacidad si se conoce.
  let referencia: ResultadoAnalisis['referencia'];
  if (op.referencias?.length) {
    const cand = op.referencias
      .filter((r) => encajaConsulta(consulta, r.titulo) >= 0.99 && !esVariante(consulta, r.titulo) && Number.isFinite(r.precio))
      .sort((a, b) => a.precio - b.precio)[0];
    if (cand) referencia = { precio: cand.precio, titulo: cand.titulo, url: cand.url };
  }

  // 3) Puntuación.
  const analizados: Analizado[] = validos.map(({ a, at, texto }) => {
    const k = clave({ at });
    const nube = medidas.get(k) ?? nubeGeneral;
    const ord = costesPorGrupo.has(k) && medidas.has(k) ? ordenar(costesPorGrupo.get(k)!) : ordGeneral;
    const grupo = medidas.has(k) ? k : 'general';
    const c = coste(a);
    const d = dias(a, ahora);
    const chips: Chip[] = [];
    const banderas: Bandera[] = [];
    const comp: Partial<Record<Componente, number>> = {};

    // Precio
    let vsMediana: number | undefined;
    let posicion: number | undefined;
    if (nube && nube.n >= 3) {
      vsMediana = (c - nube.p50) / nube.p50;
      posicion = Math.round(rango(ord, c) * 100);
      comp.precio = limitar(50 - vsMediana * 200);
      const pct = Math.round(Math.abs(vsMediana) * 100);
      if (pct >= 3) chips.push({ texto: `${vsMediana < 0 ? '−' : '+'}${pct}% vs mediana`, tono: vsMediana < 0 ? 'bueno' : 'malo' });
      else chips.push({ texto: 'en la mediana', tono: 'neutro' });
    }

    // Estado
    const base: Record<Anuncio['estado'], number> = { nuevo: 95, como_nuevo: 85, muy_bueno: 72, bueno: 58, aceptable: 40, para_piezas: 5, desconocido: 55 };
    let estado = base[a.estado];
    const pos = contiene(texto, L.positivas);
    const neg = contiene(texto, L.negativas);
    if (pos) estado += 8;
    if (at.precintado) estado += 6;
    if (neg) estado -= 18;
    if (at.bateria != null) {
      estado += at.bateria >= 90 ? 6 : at.bateria < 80 ? -14 : 0;
      chips.push({ texto: `batería ${at.bateria}%`, tono: at.bateria >= 85 ? 'bueno' : at.bateria < 80 ? 'malo' : 'neutro' });
    }
    comp.estado = limitar(estado);
    if (a.estado === 'nuevo' || at.precintado) chips.push({ texto: at.precintado ? 'precintado' : 'nuevo', tono: 'bueno' });
    else if (a.estado === 'como_nuevo') chips.push({ texto: 'como nuevo', tono: 'bueno' });
    else if (a.estado === 'aceptable') chips.push({ texto: 'estado aceptable', tono: 'malo' });
    if (neg) chips.push({ texto: `menciona «${neg}»`, tono: 'malo' });

    // Encaje
    let encaje = encajaConsulta(consulta, a.titulo, a.descripcion) * 70;
    if (capPedida) {
      if (at.capacidadGb === capPedida) encaje += 15;
      else if (at.capacidadGb && at.capacidadGb !== capPedida) encaje -= 25;
    } else encaje += 8;
    const extras = [at.conCaja, at.conCargador, at.conFactura, at.conGarantia].filter(Boolean).length;
    encaje += extras * 4;
    comp.encaje = limitar(encaje);
    if (at.capacidadGb) chips.push({ texto: at.capacidadGb >= 1024 ? `${at.capacidadGb / 1024} TB` : `${at.capacidadGb} GB`, tono: 'neutro' });
    if (at.conCaja) chips.push({ texto: 'con caja', tono: 'bueno' });
    if (at.conFactura) chips.push({ texto: 'con factura', tono: 'bueno' });
    if (at.conGarantia) chips.push({ texto: 'con garantía', tono: 'bueno' });

    // Vendedor
    const v = a.vendedor;
    if (v?.valoracion != null) {
      const n = v.numValoraciones ?? 0;
      comp.vendedor = limitar((v.valoracion / 5) * 75 + Math.min(20, Math.log10(1 + n) * 10) + (v.verificado ? 5 : 0));
      chips.push({ texto: `vendedor ${v.valoracion.toFixed(1).replace('.', ',')}★${n ? ` (${n})` : ''}`, tono: v.valoracion >= 4.5 ? 'bueno' : v.valoracion < 3.5 ? 'malo' : 'neutro' });
      if (n === 0 && nube && c < nube.p25) banderas.push({ codigo: 'cuenta_nueva', texto: 'Cuenta sin valoraciones y precio bajo', grave: true });
    } else if (v?.profesional) {
      comp.vendedor = 65;
      chips.push({ texto: 'tienda profesional', tono: 'neutro' });
    }

    // Seguridad del pago
    let seg: number;
    if (a.fuente === 'vinted') seg = 92;
    else if (a.fuente === 'ebay') seg = 85;
    else if (a.fuente === 'todocoleccion') seg = 72;
    else if (a.fuente === 'wallapop') seg = a.aceptaEnvio ? 74 : 45;
    else seg = 40; // Milanuncios: sin protección de pago
    const pagoRiesgo = contiene(texto, L.pagoRiesgo);
    if (pagoRiesgo) {
      seg = Math.min(seg, 15);
      banderas.push({ codigo: 'pago_riesgo', texto: `Menciona «${pagoRiesgo}»`, grave: false });
    }
    comp.seguridad = seg;
    if (a.fuente === 'vinted' || a.fuente === 'ebay') chips.push({ texto: 'pago protegido', tono: 'bueno' });
    else if (a.fuente === 'wallapop' && a.aceptaEnvio) chips.push({ texto: 'envío protegido', tono: 'bueno' });
    else if (a.fuente === 'milanuncios' || (a.fuente === 'wallapop' && !a.aceptaEnvio)) chips.push({ texto: 'pago sin protección', tono: 'neutro' });

    // Frescura
    if (d != null) {
      comp.frescura = d < 0.5 ? 100 : d < 2 ? 88 : d < 7 ? 72 : d < 30 ? 50 : 30;
      if (d < 1) chips.push({ texto: 'recién publicado', tono: 'bueno' });
      else if (d > 30) chips.push({ texto: `${Math.round(d)} días publicado · negociable`, tono: 'neutro' });
    }
    if (a.reservado) chips.push({ texto: 'reservado', tono: 'malo' });

    // Referencia (solo tecnología con referencia)
    if (referencia && perfil === 'tecnologia') {
      const r = c / referencia.precio;
      comp.referencia = limitar(100 - (r - 0.7) * (70 / 0.3));
      const pct = Math.round((1 - r) * 100);
      chips.push({ texto: pct >= 0 ? `−${pct}% vs reacondicionado` : `+${-pct}% vs reacondicionado`, tono: pct >= 10 ? 'bueno' : pct < 0 ? 'malo' : 'neutro' });
    }

    // Banderas
    const trampa = contiene(texto, L.trampa);
    if (trampa) banderas.push({ codigo: 'trampa', texto: `Menciona «${trampa}»`, grave: true });
    if (nubeGeneral && c < nubeGeneral.p10 * 0.5) banderas.push({ codigo: 'precio_bajo', texto: 'Precio por debajo de la mitad de lo normal', grave: true });
    if (a.fotos.length === 0 && a.fuente !== 'backmarket') banderas.push({ codigo: 'sin_fotos', texto: 'Sin fotos', grave: false });
    else if (a.fotos.length === 1 && a.fuente === 'wallapop') {
      // Solo Wallapop devuelve todas las fotos en la lista; en Vinted y Milanuncios la lista trae una sola aunque haya más.
      banderas.push({ codigo: 'una_foto', texto: 'Una sola foto', grave: false });
    }
    for (const b of banderas) chips.push({ texto: `⚠ ${b.texto}`, tono: 'malo' });

    // Nota: suma ponderada de los componentes disponibles (se reparte el peso de los que faltan).
    let sw = 0;
    let s = 0;
    for (const [k2, val] of Object.entries(comp) as [Componente, number][]) {
      const w = pesos[k2] ?? 0;
      s += val * w;
      sw += w;
    }
    let nota = sw > 0 ? s / sw : 50;
    for (const b of banderas) nota -= b.grave ? 28 : 7;
    nota = Math.round(limitar(nota));

    // Etiqueta
    const grave = banderas.some((b) => b.grave);
    let etiqueta: Etiqueta = 'normal';
    if (nube) {
      if (c <= nube.p25 && !grave && nota >= 75) etiqueta = 'chollo';
      else if (c <= Math.min(nube.p50 * 0.95, nube.p40) && !grave && nota >= 60) etiqueta = 'buen_precio';
      else if (c >= nube.p75 || (vsMediana ?? 0) > 0.15) etiqueta = 'caro';
    }

    return { anuncio: a, atributos: at, coste: c, nota, etiqueta, componentes: comp, chips, banderas, vsMediana, posicion, grupo, dias: d };
  });

  const grupos: Record<string, Nube> = {};
  for (const [k, n] of medidas) grupos[k] = n;
  analizados.sort((a, b) => b.nota - a.nota || a.coste - b.coste);
  return { analizados, descartados, nube: nubeGeneral, grupos, referencia };
}

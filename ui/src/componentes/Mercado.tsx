import type { Analizado, Nube, ResultadoAnalisis } from '@chollometro/core';
import { HelpCircle, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { euros, miniatura, nivelDe, NOMBRE_FUENTE } from '../formato';
import type { Plataforma } from '../plataformas/tipos';
import { Hoja } from './Hoja';
import { Nota } from './Nota';
import { NubePrecios } from './NubePrecios';
import { Foto } from './Pieza';
import { Segmentado } from './Segmentado';

export function ComoLeerLaNota() {
  return (
    <div className="space-y-3 text-[14px] leading-relaxed text-tenue">
      <p><strong className="text-texto">Chollo:</strong> el coste total está en el 25 % más barato, sin banderas de riesgo y con nota de 75 o más.</p>
      <p><strong className="text-texto">Buen precio:</strong> por debajo de la mediana. <strong className="text-texto">Caro:</strong> en el 25 % más caro.</p>
      <p><strong className="text-texto">Riesgo:</strong> algo no cuadra (trampa, pago fuera de la plataforma, precio absurdo). Pregunta antes de comprar.</p>
      <p>La nota (0–100) suma precio, estado, encaje con lo buscado, vendedor, seguridad del pago, frescura y, en tecnología, la comparación con el reacondicionado. El color solo indica el nivel.</p>
    </div>
  );
}

function Cifra({ valor, texto, color, href, onAbrir }: { valor: string; texto: string; color?: string; href?: string; onAbrir?: () => void }) {
  const cuerpo = (
    <>
      <div className="num text-[34px] font-extrabold leading-none" style={{ color }}>{valor}</div>
      <div className="mt-1 text-[13px] text-tenue">{texto}{href && <ArrowUpRight size={13} className="ml-0.5 inline" />}</div>
    </>
  );
  return (
    <div className="border-l-2 border-borde pl-3">
      {href ? <button type="button" className="text-left" onClick={onAbrir}>{cuerpo}</button> : cuerpo}
    </div>
  );
}

/** Mercado sin anuncio abierto: titular, grupos, nube de puntos, la mejor compra y 4 cifras. */
export function Mercado({ analisis, grupoSel, onGrupo, onElegir, plat, rango, onRango, activo, consulta }: {
  analisis: ResultadoAnalisis; grupoSel: string; onGrupo: (g: string) => void; onElegir: (a: Analizado) => void; plat: Plataforma;
  rango?: [number, number]; onRango?: (r: [number, number] | undefined) => void; activo?: Analizado; consulta?: string;
}) {
  const [ayuda, setAyuda] = useState(false);
  const nube = analisis.nube!;
  const grupos = Object.entries(analisis.grupos);
  const g: Nube = grupoSel !== 'todos' ? analisis.grupos[grupoSel] ?? nube : nube;
  const datos = grupoSel === 'todos' ? analisis.analizados : analisis.analizados.filter((a) => a.grupo === grupoSel);
  const mejor = datos.find((a) => !a.banderas.some((b) => b.grave));
  const buenos = datos.filter((a) => a.etiqueta === 'chollo' || a.etiqueta === 'buen_precio').length;
  const chollos = datos.filter((a) => a.etiqueta === 'chollo').length;
  const riesgo = datos.filter((a) => a.banderas.some((b) => b.grave)).length;
  const ref = analisis.referencia;
  return (
    <section className="entra min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-[13px] text-tenue">{consulta ? `${consulta} · ` : ''}{analisis.analizados.length} anuncios</p>
          <div className="flex items-center gap-2">
            <h2 className="ancho text-[38px] font-extrabold leading-tight">Se paga a {euros(g.p50)}</h2>
            <button aria-label="Cómo leer la nota" onClick={() => setAyuda(true)} className="grid size-11 place-items-center rounded-full text-tenue hover:bg-panel2"><HelpCircle size={20} /></button>
          </div>
        </div>
        {grupos.length > 1 && (
          <Segmentado className="ml-auto overflow-x-auto" etiqueta="Grupo" valor={grupoSel} onCambiar={onGrupo} opciones={[['todos', 'Todos'], ...grupos.map(([k, n]): [string, string] => [k, `${k} · ${euros(n.p50)}`])]} />
        )}
      </div>

      <div className="rounded-[14px] border border-borde bg-panel p-4">
        <NubePrecios datos={datos} nube={g} activo={activo} onElegir={onElegir} rango={rango} onRango={onRango} />
      </div>

      {mejor && (
        <div className="flex items-center gap-4 rounded-[14px] border border-borde bg-panel p-4">
          <Foto src={mejor.anuncio.fotos[0] ? miniatura(mejor.anuncio.fotos[0]) : undefined} className="hidden h-[130px] w-[128px] shrink-0 rounded-[10px] sm:block" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-chollo">La mejor compra ahora</p>
            <p className="truncate text-[18px] font-bold">{mejor.anuncio.titulo}</p>
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="num text-[52px] font-extrabold leading-none">{euros(mejor.coste)}</span>
              <span className="text-[13px] text-tenue">
                {mejor.coste > mejor.anuncio.precio + 0.5 ? `${euros(mejor.anuncio.precio)} + ${euros(mejor.coste - mejor.anuncio.precio)} ${mejor.anuncio.comision ? 'protección' : 'envío'} · ` : ''}
                {euros(Math.abs(g.p50 - mejor.coste))} {mejor.coste <= g.p50 ? 'bajo' : 'sobre'} la mediana
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button className="h-11 rounded-[10px] bg-tinta px-4 text-[14px] font-bold text-sobretinta" onClick={() => onElegir(mejor)}>Ver ficha</button>
              <button className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-borde px-4 text-[14px] font-bold" onClick={() => plat.abrir(mejor.anuncio.url)}><ArrowUpRight size={16} /> Abrir en {NOMBRE_FUENTE[mejor.anuncio.fuente]}</button>
            </div>
          </div>
          <Nota nota={mejor.nota} nivel={nivelDe(mejor)} tam={84} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Cifra valor={String(chollos)} texto={`chollo${chollos === 1 ? '' : 's'} de ${datos.length} anuncios`} color="var(--color-chollo)" />
        <Cifra valor={String(buenos)} texto="buenos o mejores" color="var(--color-bueno)" />
        <Cifra valor={String(riesgo)} texto="con riesgo grave" color="var(--color-riesgo)" />
        <Cifra valor={ref ? euros(ref.precio) : '—'} texto={ref ? 'reacondicionado en Back Market' : 'sin referencia de reacondicionado'} href={ref?.url} onAbrir={() => ref && plat.abrir(ref.url)} />
      </div>

      <Hoja abierta={ayuda} onCerrar={() => setAyuda(false)} titulo="Cómo leer la nota"><ComoLeerLaNota /></Hoja>
    </section>
  );
}

/** Móvil: franja con la mediana y un histograma; al tocarla abre el mercado en una hoja. */
export function FranjaMercado({ analisis, onAbrir }: { analisis: ResultadoAnalisis; onAbrir: () => void }) {
  const nube = analisis.nube!;
  const N = 18;
  const lo = nube.p10 * 0.8, hi = nube.p90 * 1.1;
  const cubos = Array.from({ length: N }, () => ({ n: 0, c: 0, riesgo: 0 }));
  for (const a of analisis.analizados) {
    const i = Math.min(N - 1, Math.max(0, Math.floor(((a.coste - lo) / (hi - lo)) * N)));
    cubos[i]!.n++;
  }
  const max = Math.max(1, ...cubos.map((c) => c.n));
  return (
    <button type="button" aria-label="Abrir el mercado" onClick={onAbrir} className="flex w-full items-center gap-4 border-b border-borde bg-panel px-4 py-2.5 text-left">
      <div>
        <div className="num text-[30px] font-extrabold leading-none">{euros(nube.p50)}</div>
        <div className="text-[12px] text-tenue">mediana de {analisis.analizados.length}</div>
      </div>
      <div className="flex h-10 flex-1 items-end gap-[3px]" aria-hidden>
        {cubos.map((c, i) => {
          const medio = lo + ((i + 0.5) / N) * (hi - lo);
          const color = medio < nube.p25 ? 'var(--color-bueno)' : medio > nube.p75 ? 'var(--color-caro)' : 'var(--color-tenue)';
          return <span key={i} className="flex-1 rounded-sm" style={{ height: `${Math.max(c.n ? 12 : 3, (c.n / max) * 100)}%`, background: c.n ? color : 'var(--color-borde)' }} />;
        })}
      </div>
      <span className="text-[13px] font-bold">Mercado</span>
    </button>
  );
}

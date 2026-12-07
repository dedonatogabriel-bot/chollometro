import type { Analizado, ResultadoAnalisis } from '@chollometro/core';
import { Flame, Gauge, Scale, ShieldCheck } from 'lucide-react';
import { euros, miniatura, NOMBRE_FUENTE } from '../formato';
import { Nota } from './Nota';
import { nivelDe } from '../formato';
import { NubePrecios } from './NubePrecios';
import { Foto, Insignia } from './Pieza';

function Tile({ icono, titulo, valor, sub, color }: { icono: React.ReactNode; titulo: string; valor: string; sub?: string; color?: string }) {
  return (
    <div className="rounded-2xl border border-borde bg-panel p-3">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-tenue">{icono}{titulo}</div>
      <div className="mt-1 text-2xl font-extrabold tabular-nums" style={{ color }}>{valor}</div>
      {sub && <div className="truncate text-[11px] text-tenue">{sub}</div>}
    </div>
  );
}

/** Panel de mercado: lo que se ve cuando no hay ningún anuncio abierto. */
export function Mercado({ analisis, activo, onElegir }: { analisis: ResultadoAnalisis; activo?: Analizado; onElegir: (a: Analizado) => void }) {
  const nube = analisis.nube!;
  const sinRiesgo = analisis.analizados.filter((a) => !a.banderas.some((b) => b.grave));
  const top = sinRiesgo.slice(0, 3);
  const chollos = analisis.analizados.filter((a) => a.etiqueta === 'chollo').length;
  const riesgo = analisis.analizados.length - sinRiesgo.length;
  const grupos = Object.entries(analisis.grupos);
  return (
    <section className="entra min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Tile icono={<Scale size={13} />} titulo="Mediana" valor={euros(nube.p50)} sub={`entre ${euros(nube.p25)} y ${euros(nube.p75)} lo normal`} />
        <Tile icono={<Flame size={13} />} titulo="Chollos" valor={String(chollos)} color="#22d3a0" sub={`de ${analisis.analizados.length} anuncios analizados`} />
        <Tile icono={<ShieldCheck size={13} />} titulo="Con riesgo" valor={String(riesgo)} color={riesgo ? '#fb7185' : undefined} sub="bloqueados, trampas, precio absurdo" />
        <Tile icono={<Gauge size={13} />} titulo="Reacondicionado" valor={analisis.referencia ? euros(analisis.referencia.precio) : '—'} sub="Back Market, referencia" />
      </div>

      <div className="rounded-2xl border border-borde bg-panel p-4">
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="text-sm font-semibold">Nube de precios</h3>
          <span className="text-xs text-tenue">{analisis.analizados.length} anuncios · pulsa un punto para abrirlo</span>
        </div>
        <NubePrecios datos={analisis.analizados} nube={nube} activo={activo} onElegir={onElegir} alto={170} />
        {grupos.length > 1 && (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {grupos.map(([g, n]) => (
              <div key={g} className="rounded-xl bg-panel2 px-3 py-2 text-xs"><div className="font-semibold">{g}</div><div className="text-tenue">mediana {euros(n.p50)} · {n.n} anuncios</div></div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-borde bg-panel p-4">
        <h3 className="mb-2 text-sm font-semibold">Las mejores opciones ahora</h3>
        <div className="grid gap-2 lg:grid-cols-3">
          {top.map((a, i) => (
            <button key={a.anuncio.id} onClick={() => onElegir(a)} className="flex items-center gap-3 rounded-xl border border-borde bg-panel2 p-2 text-left transition hover:border-texto">
              <span className="text-lg font-black text-texto">{i + 1}</span>
              <Foto src={a.anuncio.fotos[0] ? miniatura(a.anuncio.fotos[0]) : undefined} className="size-14 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">{a.anuncio.titulo}</p>
                <p className="text-base font-extrabold tabular-nums">{euros(a.coste)}</p>
                <div className="flex items-center gap-1.5"><Insignia e={a.etiqueta} /><span className="truncate text-[10px] text-tenue">{NOMBRE_FUENTE[a.anuncio.fuente]}</span></div>
              </div>
              <Nota nota={a.nota} nivel={nivelDe(a)} tam={44} />
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-borde bg-panel p-4 text-xs leading-relaxed text-tenue">
        <h3 className="mb-1 text-sm font-semibold text-texto">Cómo leer la nota</h3>
        <p><strong className="text-chollo">Chollo</strong>: coste en el 25 % más barato, sin banderas de riesgo y nota ≥ 75. <strong className="text-bueno">Buen precio</strong>: por debajo de la mediana. <strong className="text-riesgo">Caro</strong>: en el 25 % más caro. La nota (0-100) suma precio, estado, encaje con lo buscado, vendedor, seguridad del pago, frescura y, en tecnología, la comparación con el reacondicionado.</p>
      </div>
    </section>
  );
}

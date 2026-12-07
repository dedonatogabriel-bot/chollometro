import type { Analizado } from '@chollometro/core';
import { euros, hace, miniatura, NOMBRE_ESTADO, ETIQUETA } from '../formato';
import { Anillo } from './Anillo';
import { ChipEl, Foto, Fuente, Insignia } from './Pieza';

export function Tarjeta({ a, activa, onClick, indice }: { a: Analizado; activa: boolean; onClick: () => void; indice: number }) {
  const x = a.anuncio;
  const extra = a.coste - x.precio;
  const riesgo = a.banderas.some((b) => b.grave);
  const chips = [...a.chips.filter((c) => c.tono === 'malo' && c.texto.startsWith('⚠')), ...a.chips.filter((c) => !c.texto.startsWith('⚠'))].slice(0, 4);
  return (
    <button
      onClick={onClick}
      style={{ animationDelay: `${Math.min(indice, 12) * 25}ms` }}
      className={`entra group relative flex w-full gap-3 rounded-2xl border p-2.5 text-left transition ${
        activa ? 'border-acento/60 bg-panel2' : 'border-borde bg-panel hover:border-white/20 hover:bg-panel2'
      } ${a.etiqueta === 'chollo' && !riesgo ? 'brillo-chollo' : ''}`}
    >
      <div className="relative shrink-0">
        <Foto src={x.fotos[0] ? miniatura(x.fotos[0]) : undefined} className="size-24 rounded-xl" />
        {x.reservado && <span className="absolute inset-x-1 bottom-1 rounded bg-black/70 py-0.5 text-center text-[10px] font-bold text-amber-300">RESERVADO</span>}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="line-clamp-2 text-[13px] font-medium leading-snug">{x.titulo}</p>
          <Anillo nota={a.nota} tam={46} grosor={5} />
        </div>
        <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
          <span className="text-xl font-extrabold tabular-nums">{euros(x.precio)}</span>
          {extra > 0.5 && <span className="text-[11px] text-tenue">{euros(a.coste)} con {x.comision ? 'protección' : 'envío'}</span>}
          <Insignia e={a.etiqueta} />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-tenue">
          <Fuente f={x.fuente} />
          {NOMBRE_ESTADO[x.estado] && <span>{NOMBRE_ESTADO[x.estado]}</span>}
          {x.ubicacion && <span className="truncate">{x.ubicacion}</span>}
          {x.publicado && <span>{hace(x.publicado)}</span>}
        </div>
        {chips.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {chips.map((c, i) => <ChipEl key={i} c={c} />)}
          </div>
        )}
      </div>
      <span className="pointer-events-none absolute right-2 top-2 hidden" style={{ color: ETIQUETA[a.etiqueta].color }} />
    </button>
  );
}

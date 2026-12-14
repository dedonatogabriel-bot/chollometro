import type { Analizado, Marca, Nube } from '@chollometro/core';
import { Heart, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { euros, hace, miniatura, NIVEL, nivelDe, NOMBRE_ESTADO } from '../formato';
import { Nota } from './Nota';
import { Foto } from './Pieza';
import { ReglaMercado } from './ReglaMercado';
import { COLOR_FUENTE, NOMBRE_FUENTE } from '../formato';

const pct = (v?: number) => (v == null ? '' : `${v < 0 ? '−' : '+'}${Math.abs(Math.round(v * 100))} %`);

interface Props {
  a: Analizado;
  nube?: Nube;
  grupo?: Nube;
  activa: boolean;
  escritorio: boolean;
  marca?: Marca['e'];
  visto?: boolean;
  onClick: () => void;
  onMarcar?: (e: Marca['e']) => void;
  /** Gestos en móvil: izquierda = descartar, derecha = favorito (la App muestra «Deshacer»). */
  onDeslizar?: (dir: 'izq' | 'der') => void;
  /** Para el atajo de teclado (↑ ↓) y el desplazamiento a la fila activa. */
  id?: string;
}

/** Una fila de resultados: foto, título + nota, precio total + % vs mediana, regla de mercado y metadatos. Sin tarjeta: solo una línea de 1 px. */
export function Fila({ a, nube, grupo, activa, escritorio, marca, visto, onClick, onMarcar, onDeslizar, id }: Props) {
  const x0 = useRef<{ x: number; y: number } | undefined>(undefined);
  const [dx, setDx] = useState(0);
  const arrastro = useRef(false);
  const x = a.anuncio;
  const nivel = nivelDe(a);
  const color = NIVEL[nivel].color;
  const grave = a.banderas.find((b) => b.grave);
  const bateria = a.atributos.bateria;
  const meta = escritorio
    ? [NOMBRE_ESTADO[x.estado], bateria != null ? `Batería ${bateria} %` : '']
    : [bateria != null ? `Batería ${bateria} %` : ''];
  return (
    <div
      id={id}
      data-fila
      style={dx ? { transform: `translateX(${dx}px)` } : undefined}
      onPointerDown={onDeslizar && !escritorio ? (e) => { arrastro.current = false; x0.current = e.clientX < 32 || e.clientX > window.innerWidth - 32 ? undefined : { x: e.clientX, y: e.clientY }; /* los bordes son del gesto «Atrás» del sistema */ } : undefined}
      onPointerMove={onDeslizar && !escritorio ? (e) => {
        if (!x0.current) return;
        const mx = e.clientX - x0.current.x;
        if (Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(e.clientY - x0.current.y) * 1.5) { arrastro.current = true; setDx(Math.max(-120, Math.min(120, mx))); }
      } : undefined}
      onPointerUp={onDeslizar && !escritorio ? () => { if (arrastro.current && Math.abs(dx) >= 80) onDeslizar(dx < 0 ? 'izq' : 'der'); x0.current = undefined; setDx(0); } : undefined}
      onPointerCancel={onDeslizar && !escritorio ? () => { x0.current = undefined; setDx(0); } : undefined}
      onClickCapture={(e) => { if (arrastro.current) { e.stopPropagation(); e.preventDefault(); arrastro.current = false; } }}
      className={`group relative touch-pan-y border-b border-borde ${activa ? 'bg-panel2 outline outline-2 -outline-offset-2 outline-texto' : 'hover:bg-panel2/50'}`}>
      <button type="button" onClick={onClick} aria-current={activa || undefined} className={`flex w-full gap-3 px-3.5 py-3 text-left ${escritorio ? '' : 'pr-3'}`}>
        <div className="relative shrink-0">
          <Foto src={x.fotos[0] ? miniatura(x.fotos[0]) : undefined} className={`h-[104px] rounded-[10px] ${escritorio ? 'w-[88px]' : 'w-20'}`} />
          {x.reservado && <span className="absolute inset-x-1 bottom-1 rounded-[5px] bg-black/75 py-0.5 text-center text-[10px] font-bold text-white">RESERVADO</span>}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className={`min-w-0 flex-1 truncate text-[14px] font-semibold leading-[22px] ${visto && !activa ? 'text-tenue' : ''}`}>{x.titulo}</p>
            <Nota nota={a.nota} nivel={nivel} tam={44} />
          </div>
          <div className="-mt-1.5 flex items-baseline gap-2">
            <span className="num text-[30px] font-extrabold leading-tight">{euros(a.coste)}</span>
            {a.vsMediana != null && <span className="num text-[15px] font-bold" style={{ color }}>{pct(a.vsMediana)}</span>}
          </div>
          <ReglaMercado a={a} nube={nube} grupo={grupo} className="my-1" />
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] font-medium text-tenue">
            {nivel === 'chollo' ? (
              <span className="rounded-[5px] bg-lima px-1.5 py-px text-[12px] font-bold text-sobrelima">Chollo</span>
            ) : (
              <span className="font-bold" style={{ color }}>{NIVEL[nivel].texto}</span>
            )}
            {nivel === 'riesgo' && grave ? (
              <span className="font-semibold text-riesgo">{grave.texto}</span>
            ) : (
              meta.filter(Boolean).map((m) => <span key={m}>{m}</span>)
            )}
            <span className="inline-flex items-center gap-1"><span className="size-1.5 rounded-full" style={{ background: COLOR_FUENTE[x.fuente] }} />{NOMBRE_FUENTE[x.fuente]}</span>
            {x.distanciaKm != null ? <span>{x.distanciaKm < 10 ? x.distanciaKm.toFixed(1) : Math.round(x.distanciaKm)} km</span> : escritorio && x.ubicacion && <span className="max-w-[110px] truncate">{x.ubicacion}</span>}
            {x.publicado && <span>{hace(x.publicado).replace('hace ', '').replace(' min', ' min').replace(' h', ' h').replace(' d', ' d')}</span>}
          </div>
        </div>
      </button>
      {onMarcar && (
        <div className={`absolute bottom-2 right-3 flex gap-1 ${escritorio ? 'opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100' : 'sr-only'}`}>
          <button aria-label={marca === 'fav' ? 'Quitar de favoritos' : 'Favorito'} className={`grid size-11 place-items-center rounded-[10px] border border-borde bg-panel ${marca === 'fav' ? 'text-riesgo' : 'text-tenue'} hover:text-texto`} onClick={() => onMarcar(marca === 'fav' ? 'ninguna' : 'fav')}><Heart size={17} fill={marca === 'fav' ? 'currentColor' : 'none'} /></button>
          <button aria-label={marca === 'descartado' ? 'Restaurar' : 'Descartar'} className="grid size-11 place-items-center rounded-[10px] border border-borde bg-panel text-tenue hover:text-texto" onClick={() => onMarcar(marca === 'descartado' ? 'ninguna' : 'descartado')}><X size={17} /></button>
        </div>
      )}
      {marca === 'fav' && <Heart size={13} fill="currentColor" className="pointer-events-none absolute left-1.5 top-1.5 text-riesgo" aria-hidden />}
    </div>
  );
}

export function FilaEsqueleto({ escritorio }: { escritorio: boolean }) {
  return (
    <div className="flex gap-3 border-b border-borde px-3.5 py-3" aria-hidden>
      <div className={`esqueleto h-[104px] shrink-0 rounded-[10px] ${escritorio ? 'w-[88px]' : 'w-20'}`} />
      <div className="flex-1 space-y-2.5 pt-1">
        <div className="esqueleto h-4 w-4/5 rounded" />
        <div className="esqueleto h-8 w-2/5 rounded" />
        <div className="esqueleto h-3 w-full rounded" />
        <div className="esqueleto h-3 w-3/5 rounded" />
      </div>
    </div>
  );
}

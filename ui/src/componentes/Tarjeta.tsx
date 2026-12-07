import type { Anuncio } from '@chollometro/core';
import { COLOR_FUENTE, costeTotal, euros, hace, NOMBRE_ESTADO } from '../formato';

export function Tarjeta({ a, activa, onClick }: { a: Anuncio; activa: boolean; onClick: () => void }) {
  const extra = (a.envio ?? 0) + (a.comision ?? 0);
  return (
    <button
      onClick={onClick}
      className={`flex w-full gap-3 border-b border-zinc-100 p-3 text-left hover:bg-zinc-50 dark:border-zinc-900 dark:hover:bg-zinc-900 ${activa ? 'bg-orange-50 dark:bg-zinc-900' : ''}`}
    >
      {a.fotos[0] ? (
        <img src={a.fotos[0]} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-20 w-20 shrink-0 rounded-lg bg-zinc-200 object-cover" />
      ) : (
        <div className="h-20 w-20 shrink-0 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
      )}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-medium">{a.titulo}</p>
        <p className="mt-0.5 text-lg font-bold">
          {euros(a.precio)}
          {extra > 0 && <span className="ml-1 text-xs font-normal text-zinc-500">({euros(costeTotal(a))} con {a.comision ? 'protección' : 'envío'})</span>}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-zinc-500">
          <span className={`rounded px-1.5 py-0.5 text-white ${COLOR_FUENTE[a.fuente] ?? 'bg-zinc-600'}`}>{a.fuente}</span>
          {NOMBRE_ESTADO[a.estado] && <span>{NOMBRE_ESTADO[a.estado]}</span>}
          {a.ubicacion && <span>{a.ubicacion}</span>}
          {a.publicado && <span>{hace(a.publicado)}</span>}
          {a.reservado && <span className="font-semibold text-amber-600">Reservado</span>}
        </p>
      </div>
    </button>
  );
}

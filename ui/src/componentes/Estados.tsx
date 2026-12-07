import type { BusquedaGuardada } from '@chollometro/core';
import { Bookmark } from 'lucide-react';
import { FUENTES } from '@chollometro/core';

/** Pantalla de inicio: el texto de siempre y accesos a las búsquedas guardadas. */
export function Inicio({ guardadas, onAbrir }: { guardadas: BusquedaGuardada[]; onAbrir: (b: BusquedaGuardada) => void }) {
  return (
    <div className="m-4 rounded-[14px] border border-borde bg-panel p-6">
      <p className="ancho text-[22px] font-extrabold">Busca algo y te digo si es un chollo</p>
      <p className="mt-1 text-[14px] text-tenue">Consulto {FUENTES.length} webs a la vez, limpio los anuncios que no son el producto, comparo precios y puntúo cada uno de 0 a 100.</p>
      {guardadas.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {guardadas.slice(0, 6).map((b) => (
            <button key={b.id} onClick={() => onAbrir(b)} className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-borde bg-panel px-3.5 text-[14px] font-semibold hover:border-texto"><Bookmark size={15} /> {b.nombre}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export function SinResultados({ hayFiltros, onQuitar }: { hayFiltros: boolean; onQuitar: () => void }) {
  return (
    <div className="m-4 rounded-[14px] border border-borde bg-panel p-6 text-center">
      <p className="text-[16px] font-bold">Sin resultados</p>
      <p className="mt-1 text-[14px] text-tenue">Prueba con otras palabras, quita filtros o revisa el estado de las fuentes.</p>
      {hayFiltros && <button className="mt-3 min-h-11 rounded-[10px] bg-tinta px-4 text-[14px] font-bold text-sobretinta" onClick={onQuitar}>Quitar filtros</button>}
    </div>
  );
}

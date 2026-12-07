import type { EstadoGuardadas } from '@chollometro/core';
import { Heart, X } from 'lucide-react';
import { euros, NOMBRE_FUENTE } from '../formato';
import type { Plataforma } from '../plataformas/tipos';
import { Foto } from './Pieza';
import { Caja, Pantalla } from './Pantalla';

/** Favoritos guardados (estado.marcas): siguen aquí aunque la búsqueda ya no los devuelva. */
export function Favoritos({ estado, plat, onQuitar }: { estado: EstadoGuardadas; plat: Plataforma; onQuitar: (id: string) => void }) {
  const favs = Object.entries(estado.marcas ?? {}).filter(([, m]) => m.e === 'fav').sort((a, b) => b[1].t - a[1].t);
  return (
    <Pantalla titulo="Favoritos">
      {favs.length === 0 ? (
        <Caja><p className="flex items-center gap-2 text-tenue"><Heart size={18} /> Aún no tienes favoritos. Pulsa el corazón de un anuncio para guardarlo aquí; te aviso si baja de precio.</p></Caja>
      ) : (
        <ul className="divide-y divide-borde rounded-[14px] border border-borde bg-panel">
          {favs.map(([id, m]) => (
            <li key={id} className="flex items-center gap-3 p-3">
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => m.url && plat.abrir(m.url)}>
                <Foto src={m.foto} className="size-16 shrink-0 rounded-[10px]" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[14px] font-semibold">{m.titulo}</span>
                  {m.fuente && <span className="text-[12px] text-tenue">{NOMBRE_FUENTE[m.fuente]}</span>}
                </span>
                {m.precio != null && <span className="num text-[26px] font-extrabold">{euros(m.precio)}</span>}
              </button>
              <button aria-label="Quitar de favoritos" className="grid size-11 place-items-center rounded-[10px] text-tenue hover:bg-panel2" onClick={() => onQuitar(id)}><X size={18} /></button>
            </li>
          ))}
        </ul>
      )}
    </Pantalla>
  );
}

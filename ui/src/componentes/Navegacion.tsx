import { Activity, Heart, Moon, Search, Settings, Sun, Bookmark } from 'lucide-react';
import type { ReactNode } from 'react';

export type Seccion = 'buscar' | 'guardadas' | 'favoritos' | 'fuentes' | 'ajustes';

const ITEMS: { id: Seccion; etiqueta: string; aria: string; icono: ReactNode }[] = [
  { id: 'buscar', etiqueta: 'Buscar', aria: 'Ir a búsqueda', icono: <Search size={21} strokeWidth={1.8} /> },
  { id: 'guardadas', etiqueta: 'Guardadas', aria: 'Ir a guardadas', icono: <Bookmark size={21} strokeWidth={1.8} /> },
  { id: 'favoritos', etiqueta: 'Favoritos', aria: 'Ir a favoritos', icono: <Heart size={21} strokeWidth={1.8} /> },
  { id: 'fuentes', etiqueta: 'Fuentes', aria: 'Ir a fuentes', icono: <Activity size={21} strokeWidth={1.8} /> },
  { id: 'ajustes', etiqueta: 'Ajustes', aria: 'Ir a ajustes', icono: <Settings size={21} strokeWidth={1.8} /> },
];

export function Marca({ tam = 40 }: { tam?: number }) {
  return (
    <svg role="img" aria-label="Chollómetro" width={tam} height={tam} viewBox="0 0 36 36" className="flex-none">
      <rect width="36" height="36" rx="9" fill="var(--color-lima)" />
      <path d="M6 18h24" stroke="var(--color-sobrelima)" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="17" y="12" width="10" height="12" rx="2" fill="var(--color-sobrelima)" opacity=".35" />
      <circle cx="11.5" cy="18" r="5.5" fill="var(--color-sobrelima)" />
    </svg>
  );
}

function Boton({ activo, aria, etiqueta, icono, insignia, onClick, movil }: { activo?: boolean; aria: string; etiqueta: string; icono: ReactNode; insignia?: number; onClick: () => void; movil?: boolean }) {
  return (
    <button
      type="button"
      aria-label={aria}
      aria-current={activo ? 'page' : undefined}
      onClick={onClick}
      className={`relative flex flex-none flex-col items-center justify-center gap-1 rounded-[10px] text-[11px] font-[650] transition ${movil ? 'h-14 flex-1' : 'h-[58px] w-[72px]'} ${activo ? (movil ? 'text-texto' : 'bg-panel2 text-texto') : 'text-tenue hover:bg-panel2/60'}`}
    >
      {movil ? <span className={`grid h-8 w-14 place-items-center rounded-full ${activo ? 'bg-tinta text-sobretinta' : ''}`}>{icono}</span> : icono}
      <span className={movil && activo ? 'font-extrabold text-texto' : ''}>{etiqueta}</span>
      {!!insignia && <span className="absolute right-3 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-[9px] bg-lima px-1 text-[11px] font-extrabold text-sobrelima">{insignia}</span>}
    </button>
  );
}

/** Lateral de 88 px en PC; barra inferior en móvil (sin «Fuentes»: ahí va dentro de Ajustes). */
export function Navegacion({ escritorio, seccion, onSeccion, pendientes, noche, onTema }: { escritorio: boolean; seccion: Seccion; onSeccion: (s: Seccion) => void; pendientes: number; noche: boolean; onTema: () => void }) {
  if (!escritorio) {
    return (
      <nav aria-label="Principal" className="pie-seguro flex shrink-0 gap-1 border-t border-borde bg-panel px-2 pt-1">
        {ITEMS.filter((i) => i.id !== 'fuentes').map((i) => (
          <Boton key={i.id} movil activo={seccion === i.id} aria={i.aria} etiqueta={i.etiqueta} icono={i.icono} insignia={i.id === 'guardadas' ? pendientes : undefined} onClick={() => onSeccion(i.id)} />
        ))}
      </nav>
    );
  }
  const arriba = ITEMS.filter((i) => i.id !== 'ajustes');
  return (
    <nav aria-label="Principal" className="flex w-[88px] shrink-0 flex-col items-center gap-1.5 border-r border-borde bg-panel py-4">
      <Marca />
      <div className="h-3" />
      {arriba.map((i) => (
        <Boton key={i.id} activo={seccion === i.id} aria={i.aria} etiqueta={i.etiqueta} icono={i.icono} insignia={i.id === 'guardadas' ? pendientes : undefined} onClick={() => onSeccion(i.id)} />
      ))}
      <div className="flex-1" />
      <Boton aria="Cambiar tema" etiqueta="Tema" icono={noche ? <Sun size={21} strokeWidth={1.8} /> : <Moon size={21} strokeWidth={1.8} />} onClick={onTema} />
      <Boton activo={seccion === 'ajustes'} aria="Ir a ajustes" etiqueta="Ajustes" icono={<Settings size={21} strokeWidth={1.8} />} onClick={() => onSeccion('ajustes')} />
    </nav>
  );
}

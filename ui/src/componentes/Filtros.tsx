import * as Popover from '@radix-ui/react-popover';
import { FUENTES } from '@chollometro/core';
import type { FuenteId, Perfil } from '@chollometro/core';
import { AlertTriangle, ChevronDown, Plus, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { etiquetasExcluir, type EstadoFiltros, type Orden } from '../filtros';
import { COLOR_FUENTE, NOMBRE_FUENTE } from '../formato';

export const entrada = 'h-11 rounded-[10px] border border-borde bg-panel px-3 text-[14px] font-medium outline-none focus:border-texto';
const boton = 'inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-[10px] border px-3.5 text-[14px] font-semibold transition';

interface Props {
  f: EstadoFiltros;
  onF: (c: Partial<EstadoFiltros>) => void;
  fuentes: Record<FuenteId, boolean>;
  onFuentes: (f: Record<FuenteId, boolean>) => void;
}

export function CampoPrecio({ f, onF }: Pick<Props, 'f' | 'onF'>) {
  return (
    <div className="flex items-center gap-2">
      <input aria-label="Precio mínimo" className={`${entrada} w-28`} inputMode="numeric" placeholder="Mín €" value={f.min} onChange={(e) => onF({ min: e.target.value })} />
      <span className="text-tenue">–</span>
      <input aria-label="Precio máximo" className={`${entrada} w-28`} inputMode="numeric" placeholder="Máx €" value={f.max} onChange={(e) => onF({ max: e.target.value })} />
    </div>
  );
}

/** Excluir con etiquetas; se guarda el mismo texto separado por comas. */
export function CampoExcluir({ f, onF }: Pick<Props, 'f' | 'onF'>) {
  const [t, setT] = useState('');
  const tags = etiquetasExcluir(f.excluir);
  const poner = (lista: string[]) => onF({ excluir: lista.join(', ') });
  const añadir = () => {
    const n = t.trim().replace(/,$/, '');
    if (n && !tags.includes(n)) poner([...tags, n]);
    setT('');
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {tags.map((x) => (
          <span key={x} className="inline-flex items-center gap-1 rounded-[5px] bg-panel2 py-1 pl-2 pr-1 text-[13px] font-medium">
            {x}
            <button aria-label={`Quitar ${x}`} className="grid size-6 place-items-center rounded text-tenue hover:text-texto" onClick={() => poner(tags.filter((y) => y !== x))}><X size={14} /></button>
          </span>
        ))}
      </div>
      <input
        aria-label="Excluir palabras"
        className={`${entrada} w-full`}
        placeholder="roto, funda… (Intro para añadir)"
        value={t}
        onChange={(e) => (e.target.value.endsWith(',') ? (setT(e.target.value), setTimeout(añadir)) : setT(e.target.value))}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); añadir(); } else if (e.key === 'Backspace' && !t && tags.length) poner(tags.slice(0, -1)); }}
        onBlur={añadir}
      />
    </div>
  );
}

export function CampoPerfil({ f, onF }: Pick<Props, 'f' | 'onF'>) {
  const opciones: [Perfil, string][] = [['tecnologia', 'Tecnología'], ['general', 'General']];
  return (
    <div role="radiogroup" aria-label="Perfil de pesos" className="flex gap-1 rounded-[10px] bg-panel2 p-[3px]">
      {opciones.map(([k, t]) => (
        <button key={k} role="radio" aria-checked={f.perfil === k} onClick={() => onF({ perfil: k })} className={`h-9 flex-1 rounded-lg px-3 text-[13px] font-semibold ${f.perfil === k ? 'bg-panel text-texto' : 'text-tenue'}`}>{t}</button>
      ))}
    </div>
  );
}

export function CampoOrden({ f, onF, className = '' }: Pick<Props, 'f' | 'onF'> & { className?: string }) {
  return (
    <select aria-label="Ordenar por" className={`${entrada} ${className}`} value={f.orden} onChange={(e) => onF({ orden: e.target.value as Orden })}>
      <option value="nota">Mejor nota</option>
      <option value="precio">Más baratos</option>
      <option value="recientes">Más recientes</option>
      <option value="cerca">Más cerca</option>
    </select>
  );
}

export function CampoFuentes({ fuentes, onFuentes }: Pick<Props, 'fuentes' | 'onFuentes'>) {
  return (
    <ul className="space-y-1">
      {FUENTES.map((x) => (
        <li key={x.id}>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-2 hover:bg-panel2">
            <input type="checkbox" checked={fuentes[x.id]} onChange={(e) => onFuentes({ ...fuentes, [x.id]: e.target.checked })} className="size-4" />
            <span className="size-2.5 rounded-full" style={{ background: COLOR_FUENTE[x.id] }} />
            <span className="text-[14px] font-medium">{NOMBRE_FUENTE[x.id]}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

export function CampoRiesgo({ f, onF }: Pick<Props, 'f' | 'onF'>) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[14px] font-medium">
      <input type="checkbox" checked={f.ocultarRiesgo} onChange={(e) => onF({ ocultarRiesgo: e.target.checked })} className="size-4" /> Ocultar riesgo
    </label>
  );
}

function Pop({ etiqueta, valor, activo, icono, children }: { etiqueta: string; valor?: string; activo?: boolean; icono?: ReactNode; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger className={`${boton} ${activo ? 'border-texto bg-panel text-texto' : 'border-borde bg-panel text-texto'}`}>
        {icono}
        {etiqueta}{valor ? <span className="font-bold">: {valor}</span> : null}
        <ChevronDown size={16} className="text-tenue" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={6} align="start" className="z-50 w-[300px] rounded-[14px] border border-borde bg-panel p-4 shadow-none outline-none">{children}</Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Filtros en PC: cada uno en un popover; el botón muestra su valor cuando está activo. */
export function FiltrosPC({ f, onF, fuentes, onFuentes }: Props) {
  const precio = f.min || f.max ? `${f.min || '0'}–${f.max || '∞'} €` : undefined;
  const excl = etiquetasExcluir(f.excluir);
  const activas = Object.values(fuentes).filter(Boolean).length;
  return (
    <div className="flex shrink-0 items-center gap-2">
      <Pop etiqueta="Precio" valor={precio} activo={!!precio}><CampoPrecio f={f} onF={onF} /></Pop>
      <Pop etiqueta="Excluir" valor={excl.length ? String(excl.length) : undefined} activo={!!excl.length} icono={<Plus size={16} />}><CampoExcluir f={f} onF={onF} /></Pop>
      <Pop etiqueta={f.perfil === 'tecnologia' ? 'Tecnología' : 'General'}><CampoPerfil f={f} onF={onF} /></Pop>
      <Pop etiqueta="Fuentes" valor={activas < 6 ? `${activas} de 6` : undefined} activo={activas < 6}><CampoFuentes fuentes={fuentes} onFuentes={onFuentes} /></Pop>
      <button aria-pressed={f.ocultarRiesgo} onClick={() => onF({ ocultarRiesgo: !f.ocultarRiesgo })} className={`${boton} ${f.ocultarRiesgo ? 'border-texto bg-texto text-sobretinta' : 'border-borde bg-panel'}`}>
        <AlertTriangle size={16} /> Ocultar riesgo
      </button>
    </div>
  );
}

/** Los mismos filtros en una columna, para la hoja inferior del móvil. */
export function FiltrosMovil({ f, onF, fuentes, onFuentes }: Props) {
  const Seccion = ({ t, children }: { t: string; children: ReactNode }) => (
    <section className="space-y-2 py-3"><h3 className="text-[12px] font-bold uppercase tracking-wide text-tenue">{t}</h3>{children}</section>
  );
  return (
    <div className="divide-y divide-borde">
      <Seccion t="Precio"><CampoPrecio f={f} onF={onF} /></Seccion>
      <Seccion t="Excluir"><CampoExcluir f={f} onF={onF} /></Seccion>
      <Seccion t="Perfil"><CampoPerfil f={f} onF={onF} /></Seccion>
      <Seccion t="Orden"><CampoOrden f={f} onF={onF} className="w-full" /></Seccion>
      <Seccion t="Riesgo"><CampoRiesgo f={f} onF={onF} /></Seccion>
      <Seccion t="Fuentes"><CampoFuentes fuentes={fuentes} onFuentes={onFuentes} /></Seccion>
    </div>
  );
}

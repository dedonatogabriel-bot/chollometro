import { FUENTES } from '@chollometro/core';
import type { FuenteId, ResultadoFuente } from '@chollometro/core';
import { Bell, Search, SlidersHorizontal } from 'lucide-react';
import type { Corte, EstadoFiltros } from '../filtros';
import { COLOR_FUENTE, NOMBRE_FUENTE } from '../formato';
import { CampoOrden, FiltrosPC } from './Filtros';
import { Segmentado } from './Segmentado';

export type Vista = 'lista' | 'tabla' | 'mercado';

interface Props {
  escritorio: boolean;
  consulta: string;
  onConsulta: (q: string) => void;
  onBuscar: () => void;
  buscando: boolean;
  puedeGuardar: boolean;
  onGuardar: () => void;
  resultados: Record<string, ResultadoFuente>;
  fuentes: Record<FuenteId, boolean>;
  onFuentes: (f: Record<FuenteId, boolean>) => void;
  total?: number;
  onAbrirFuentes: () => void;
  corte: Corte;
  onCorte: (c: Corte) => void;
  cuentas: { todos: number; buenos: number; chollos: number; favoritos: number };
  f: EstadoFiltros;
  onF: (c: Partial<EstadoFiltros>) => void;
  nFiltros: number;
  onAbrirFiltros: () => void;
  vista: Vista;
  onVista: (v: Vista) => void;
}

/** Estado de las 6 fuentes: barritas de color + «N de 6 fuentes · T s». Las caídas salen con su nombre y ✘. */
function EstadoBarra({ resultados, fuentes, total, onClick }: Pick<Props, 'resultados' | 'fuentes' | 'total'> & { onClick: () => void }) {
  const ok = FUENTES.filter((x) => resultados[x.id]?.ok && resultados[x.id]!.anuncios.length).length;
  const caidas = FUENTES.filter((x) => fuentes[x.id] && resultados[x.id] && !(resultados[x.id]!.ok && resultados[x.id]!.anuncios.length) && !resultados[x.id]!.error?.includes('faltan las claves'));
  return (
    <button type="button" aria-label="Estado de las fuentes" onClick={onClick} className="flex min-h-11 items-center gap-2.5 rounded-[10px] px-2 text-[13px] text-tenue hover:bg-panel2">
      <span className="flex gap-[3px]" aria-hidden>
        {FUENTES.map((x) => {
          const r = resultados[x.id];
          const bien = r?.ok && r.anuncios.length;
          return <span key={x.id} className="h-[18px] w-1.5 rounded-sm" style={{ background: bien ? COLOR_FUENTE[x.id] : 'var(--color-borde)' }} />;
        })}
      </span>
      <span><strong className="text-texto">{ok} de 6 fuentes</strong>{total != null && ` · ${(total / 1000).toFixed(1).replace('.', ',')} s`}</span>
      {caidas.map((x) => (
        <span key={x.id} className="font-semibold text-riesgo">{NOMBRE_FUENTE[x.id]} <span>✘</span></span>
      ))}
    </button>
  );
}

export function BarraBusqueda(p: Props) {
  const cortes: [Corte, string][] = [['todos', `Todos ${p.cuentas.todos}`], ['buenos', `Buenos ${p.cuentas.buenos}`], ['chollos', `Chollos ${p.cuentas.chollos}`], ['favoritos', `Favoritos ${p.cuentas.favoritos}`]];
  const campo = (
    <label className={`flex h-12 min-w-0 items-center gap-2.5 rounded-xl border-2 border-texto bg-panel px-3.5 text-tenue ${p.escritorio ? 'max-w-[520px] flex-1 basis-40' : 'flex-1'}`}>
      <Search size={20} strokeWidth={1.8} className="flex-none" />
      <input
        data-buscador
        aria-label="¿Qué chollo buscas?"
        className="min-w-0 flex-1 border-0 bg-transparent text-[17px] font-semibold text-texto outline-none"
        placeholder="¿Qué chollo buscas? iphone 13 128gb, ps5…"
        value={p.consulta}
        onChange={(e) => p.onConsulta(e.target.value)}
        enterKeyHint="search"
      />
      {p.escritorio && <kbd className="rounded-[5px] border border-borde px-[7px] py-px text-[12px] text-tenue">/</kbd>}
    </label>
  );

  return (
    <header className="shrink-0 border-b border-borde bg-panel">
      <form onSubmit={(e) => { e.preventDefault(); p.onBuscar(); }} className={`flex items-center gap-3 ${p.escritorio ? 'px-5 pb-2.5 pt-3.5' : 'px-4 pb-2 pt-3'}`}>
        {campo}
        {p.escritorio ? (
          <>
            <button type="submit" className="inline-flex h-12 flex-none items-center gap-2 rounded-[10px] border border-tinta bg-tinta px-4 text-[14px] font-[650] text-sobretinta">Buscar</button>
            {p.puedeGuardar && (
              <button type="button" onClick={p.onGuardar} className="inline-flex h-12 flex-none items-center gap-2 whitespace-nowrap rounded-[10px] border border-borde bg-panel px-4 text-[14px] font-[650]"><Bell size={18} strokeWidth={1.8} /> Guardar búsqueda</button>
            )}
            <div className="hidden flex-1 lg:block" />
            <div className="hidden flex-none lg:block"><EstadoBarra resultados={p.resultados} fuentes={p.fuentes} total={p.total} onClick={p.onAbrirFuentes} /></div>
          </>
        ) : (
          <>
            <button type="submit" className="sr-only">Buscar</button>
            <button type="button" aria-label="Filtros" onClick={p.onAbrirFiltros} className="relative grid size-12 flex-none place-items-center rounded-xl border border-borde bg-panel">
              <SlidersHorizontal size={20} strokeWidth={1.8} />
              {p.nFiltros > 0 && <span className="absolute right-1.5 top-1.5 grid size-4 place-items-center rounded-full bg-lima text-[10px] font-extrabold text-sobrelima">{p.nFiltros}</span>}
            </button>
            {p.puedeGuardar && <button type="button" aria-label="Guardar búsqueda" onClick={p.onGuardar} className="grid size-12 flex-none place-items-center rounded-xl border border-borde bg-panel"><Bell size={20} strokeWidth={1.8} /></button>}
          </>
        )}
      </form>

      <div className={`flex items-center gap-2.5 ${p.escritorio ? 'overflow-x-auto px-5 pb-3' : 'overflow-x-auto px-4 pb-3'}`}>
        <Segmentado etiqueta="Mostrar" opciones={cortes} valor={p.corte} onCambiar={p.onCorte} className={p.escritorio ? '' : 'flex-1'} />
        {p.escritorio && (
          <>
            <FiltrosPC f={p.f} onF={p.onF} fuentes={p.fuentes} onFuentes={p.onFuentes} />
            <div className="flex-1" />
            <CampoOrden f={p.f} onF={p.onF} className="w-32 shrink-0" />
            <Segmentado etiqueta="Vista" opciones={[['lista', 'Lista'], ['tabla', 'Tabla'], ['mercado', 'Mercado']]} valor={p.vista} onCambiar={p.onVista} />
          </>
        )}
      </div>
      {!p.escritorio && (
        <div className="flex items-center justify-between px-3 pb-1.5">
          <EstadoBarra resultados={p.resultados} fuentes={p.fuentes} total={p.total} onClick={p.onAbrirFuentes} />
        </div>
      )}
    </header>
  );
}

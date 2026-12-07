import type { Analizado, Marca } from '@chollometro/core';
import { Heart } from 'lucide-react';
import { euros, hace, NIVEL, nivelDe, NOMBRE_ESTADO, NOMBRE_FUENTE } from '../formato';
import { Hoja } from './Hoja';
import { Nota } from './Nota';
import { Foto } from './Pieza';

const pct = (v?: number) => (v == null ? '–' : `${v < 0 ? '−' : '+'}${Math.abs(Math.round(v * 100))} %`);

/** Vista de tabla (PC): una fila por anuncio, con casilla para comparar hasta 3. */
export function Tabla({ lista, selId, marcas, comparar, onComparar, onElegir, compacta }: {
  compacta?: boolean;
  lista: Analizado[];
  selId?: string;
  marcas?: Record<string, Marca>;
  comparar: string[];
  onComparar: (id: string) => void;
  onElegir: (a: Analizado) => void;
}) {
  return (
    <table className="w-full border-collapse text-left text-[13px]">
      <thead className="sticky top-0 z-10 bg-fondo text-[11px] uppercase tracking-wide text-tenue">
        <tr>
          <th className="w-10 px-2 py-2"><span className="sr-only">Comparar</span></th>
          <th className="px-2 py-2">Nota</th>
          <th className="px-2 py-2">Anuncio</th>
          <th className="px-2 py-2 text-right">Coste</th>
          <th className="px-2 py-2 text-right">vs mediana</th>
          <th className={`px-2 py-2 ${compacta ? 'hidden' : ''}`}>Estado</th>
          <th className={`px-2 py-2 ${compacta ? 'hidden' : ''}`}>Fuente</th>
          <th className={`px-2 py-2 ${compacta ? 'hidden' : ''}`}>Publicado</th>
        </tr>
      </thead>
      <tbody>
        {lista.map((a) => {
          const x = a.anuncio;
          const nv = nivelDe(a);
          const marcado = comparar.includes(x.id);
          return (
            <tr key={x.id} id={`fila-${x.id}`} data-fila className={`cursor-pointer border-t border-borde ${selId === x.id ? 'bg-panel2' : 'hover:bg-panel2/50'}`} onClick={() => onElegir(a)}>
              <td className="px-2 py-1.5" onClick={(e) => e.stopPropagation()}>
                <input type="checkbox" aria-label={`Comparar ${x.titulo}`} className="size-4" checked={marcado} disabled={!marcado && comparar.length >= 3} onChange={() => onComparar(x.id)} />
              </td>
              <td className="px-2 py-1.5"><Nota nota={a.nota} nivel={nv} tam={44} /></td>
              <td className="max-w-[320px] px-2 py-1.5">
                <span className="flex items-center gap-2">
                  <Foto src={x.fotos[0]} className="size-9 shrink-0 rounded-md" />
                  <span className="truncate font-semibold">{x.titulo}</span>
                  {marcas?.[x.id]?.e === 'fav' && <Heart size={13} fill="currentColor" className="shrink-0 text-riesgo" aria-label="Favorito" />}
                </span>
              </td>
              <td className="num px-2 py-1.5 text-right text-[16px] font-bold">{euros(a.coste)}</td>
              <td className="num px-2 py-1.5 text-right font-bold" style={{ color: NIVEL[nv].color }}>{pct(a.vsMediana)}</td>
              <td className={`px-2 py-1.5 ${compacta ? 'hidden' : ''}`}>{NOMBRE_ESTADO[x.estado] ?? '–'}</td>
              <td className={`px-2 py-1.5 ${compacta ? 'hidden' : ''}`}>{NOMBRE_FUENTE[x.fuente]}</td>
              <td className={`px-2 py-1.5 text-tenue ${compacta ? 'hidden' : ''}`}>{x.publicado ? hace(x.publicado) : '–'}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Comparación lado a lado (2 o 3 anuncios). */
export function Comparar({ abierta, items, onCerrar, onAbrir }: { abierta: boolean; items: Analizado[]; onCerrar: () => void; onAbrir: (a: Analizado) => void }) {
  const filas: [string, (a: Analizado) => string][] = [
    ['Precio', (a) => euros(a.anuncio.precio)],
    ['Coste total', (a) => euros(a.coste)],
    ['vs mediana', (a) => pct(a.vsMediana)],
    ['Nivel', (a) => NIVEL[nivelDe(a)].texto],
    ['Estado', (a) => NOMBRE_ESTADO[a.anuncio.estado] ?? '–'],
    ['Batería', (a) => (a.atributos.bateria != null ? `${a.atributos.bateria} %` : '–')],
    ['Fuente', (a) => NOMBRE_FUENTE[a.anuncio.fuente] ?? ''],
    ['Ubicación', (a) => a.anuncio.ubicacion ?? '–'],
    ['Riesgos', (a) => (a.banderas.length ? a.banderas.map((b) => b.texto).join('; ') : 'ninguno')],
  ];
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo="Comparar" lado="derecha" ancho={760}>
      <table className="w-full table-fixed text-left text-[13px]">
        <thead>
          <tr>
            <th className="w-24" />
            {items.map((a) => (
              <th key={a.anuncio.id} className="px-2 pb-3 align-top">
                <Foto src={a.anuncio.fotos[0]} className="mb-2 h-28 w-full rounded-[10px]" />
                <button className="line-clamp-2 text-left text-[13px] font-semibold underline" onClick={() => onAbrir(a)}>{a.anuncio.titulo}</button>
                <div className="mt-2"><Nota nota={a.nota} nivel={nivelDe(a)} tam={44} /></div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map(([n, f]) => (
            <tr key={n} className="border-t border-borde">
              <th className="py-2 pr-2 text-[12px] font-medium text-tenue">{n}</th>
              {items.map((a) => <td key={a.anuncio.id} className="num px-2 py-2 font-semibold">{f(a)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </Hoja>
  );
}

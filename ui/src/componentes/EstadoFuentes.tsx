import { diagnosticar, informeMarkdown, nombreFuente } from '@chollometro/core';
import type { Contexto, FilaDiagnostico, ResultadoFuente } from '@chollometro/core';
import { Check, Copy, Play, X } from 'lucide-react';
import { useState } from 'react';
import type { Plataforma } from '../plataformas/tipos';
import { entrada } from './Filtros';
import { Caja, Pantalla } from './Pantalla';

function Fila({ ok, nombre, detalle, error }: { ok: boolean; nombre: string; detalle: string; error?: string }) {
  return (
    <li className="flex flex-wrap items-center gap-2 border-b border-borde py-2 text-sm last:border-0">
      {ok ? <Check size={16} className="text-bueno" aria-label="Funciona" /> : <X size={16} className="text-riesgo" aria-label="Falla" />}
      <strong>{nombre}</strong>
      <span className="num text-tenue">{detalle}</span>
      {error && <span className="w-full text-[13px] text-riesgo">{error}</span>}
    </li>
  );
}

/** Estado de las fuentes: lo último que pasó en la búsqueda actual + una prueba completa con todos los métodos. */
export function EstadoFuentes({ resultados, plat, ctx, total }: { resultados: ResultadoFuente[]; plat: Plataforma; ctx: Contexto; onCerrar?: () => void; total?: number }) {
  const [filas, setFilas] = useState<FilaDiagnostico[]>([]);
  const [probando, setProbando] = useState(false);
  const [informe, setInforme] = useState('');
  const [copiado, setCopiado] = useState(false);

  async function probar() {
    setProbando(true);
    setFilas([]);
    const inf = await diagnosticar(ctx, { entorno: plat.nombre, alLlegar: (f) => setFilas((x) => [...x, f]) });
    setInforme(informeMarkdown(inf));
    setProbando(false);
  }

  return (
    <Pantalla
      titulo="Estado de las fuentes"
      acciones={
        <button className={`${entrada} flex min-h-11 items-center gap-2`} disabled={probando} onClick={() => void probar()}>
          <Play size={14} /> {probando ? 'Probando…' : 'Probar todas'}
        </button>
      }
    >
      <div className="grid gap-4">
        <Caja titulo="Última búsqueda">
          <p className="mb-1 text-[13px] text-tenue">{total != null ? `Todo en ${(total / 1000).toFixed(1)} s · ` : ''}v{__VERSION__}</p>
          {resultados.length === 0 ? <p className="text-sm text-tenue">Aún no has buscado nada en esta sesión.</p> : (
            <ul>
              {resultados.map((r) => (
                <Fila key={r.fuente} ok={r.ok && r.anuncios.length > 0} nombre={nombreFuente(r.fuente)} detalle={`${r.metodo} · ${(r.ms / 1000).toFixed(2)} s · ${r.anuncios.length} anuncios`} error={r.error} />
              ))}
            </ul>
          )}
        </Caja>
        {(filas.length > 0 || probando) && (
          <Caja titulo="Prueba con todos los métodos">
            <ul>
              {filas.map((f, i) => (
                <Fila key={i} ok={f.ok} nombre={nombreFuente(f.fuente)} detalle={`${f.metodo} · ${(f.ms / 1000).toFixed(2)} s · ${f.resultados}`} error={f.error} />
              ))}
            </ul>
          </Caja>
        )}
        {informe && (
          <button className={`${entrada} flex min-h-11 w-fit items-center gap-2`} onClick={() => void navigator.clipboard.writeText(informe).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1800); })}>
            {copiado ? <Check size={15} /> : <Copy size={15} />} {copiado ? 'Copiado' : 'Copiar informe'}
          </button>
        )}
      </div>
    </Pantalla>
  );
}

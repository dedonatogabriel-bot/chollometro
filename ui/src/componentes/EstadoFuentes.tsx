import { diagnosticar, informeMarkdown, nombreFuente } from '@chollometro/core';
import type { Contexto, FilaDiagnostico, ResultadoFuente } from '@chollometro/core';
import { useState } from 'react';
import type { Plataforma } from '../plataformas/tipos';

/** Estado de las fuentes: lo último que pasó en la búsqueda actual + una prueba completa con todos los métodos. */
export function EstadoFuentes({ resultados, plat, ctx, onCerrar }: { resultados: ResultadoFuente[]; plat: Plataforma; ctx: Contexto; onCerrar: () => void }) {
  const [filas, setFilas] = useState<FilaDiagnostico[]>([]);
  const [probando, setProbando] = useState(false);
  const [informe, setInforme] = useState('');

  async function probar() {
    setProbando(true);
    setFilas([]);
    const inf = await diagnosticar(ctx, { entorno: plat.nombre, alLlegar: (f) => setFilas((x) => [...x, f]) });
    setInforme(informeMarkdown(inf));
    setProbando(false);
  }

  return (
    <section className="space-y-2 border-b border-zinc-200 p-3 text-sm dark:border-zinc-800">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold">Estado de las fuentes</h2>
        <span className="flex-1" />
        <button onClick={onCerrar}>Cerrar</button>
      </div>
      {resultados.length > 0 && (
        <ul>
          {resultados.map((r) => (
            <li key={r.fuente}>
              {r.ok && r.anuncios.length ? '✅' : '❌'} <strong>{nombreFuente(r.fuente)}</strong> ({r.metodo}, {(r.ms / 1000).toFixed(2)} s, {r.anuncios.length}) {r.error && <span className="text-red-700">{r.error}</span>}
            </li>
          ))}
        </ul>
      )}
      <button className="rounded border border-zinc-300 px-2 py-1 dark:border-zinc-700" disabled={probando} onClick={() => void probar()}>
        {probando ? 'Probando…' : 'Probar todas las fuentes con todos los métodos'}
      </button>
      {filas.map((f, i) => (
        <div key={i}>
          {f.ok ? '✅' : '❌'} {nombreFuente(f.fuente)} · {f.metodo} · {(f.ms / 1000).toFixed(2)} s · {f.resultados} {f.error && `· ${f.error}`}
        </div>
      ))}
      {informe && (
        <button className="rounded border border-zinc-300 px-2 py-1 dark:border-zinc-700" onClick={() => void navigator.clipboard.writeText(informe)}>
          Copiar informe
        </button>
      )}
    </section>
  );
}

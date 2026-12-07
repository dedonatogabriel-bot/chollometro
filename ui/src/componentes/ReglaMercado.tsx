import type { Analizado, Nube } from '@chollometro/core';
import { euros, NIVEL, nivelDe } from '../formato';

/**
 * La regla de mercado: firma visual de la app. Escala común (P10×0,8 … P90×1,1 de la nube global);
 * banda = mitad central (P25–P75) del grupo del anuncio, raya = mediana, punto = lo que cuesta.
 */
export function ReglaMercado({ a, nube, grupo, alto = 18, className = '' }: { a: Analizado; nube?: Nube; grupo?: Nube; alto?: number; className?: string }) {
  if (!nube) return null;
  const lo = nube.p10 * 0.8;
  const hi = nube.p90 * 1.1;
  const pos = (v: number) => Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100));
  const g = grupo ?? nube;
  const nivel = nivelDe(a);
  const x = pos(a.coste);
  return (
    <div
      role="img"
      aria-label={`Cuesta ${Math.round(a.coste)} euros; mediana ${Math.round(g.p50)} euros`}
      className={`relative w-full ${className}`}
      style={{ height: alto }}
      title={`${euros(a.coste)} · mediana ${euros(g.p50)}`}
    >
      <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded bg-borde" />
      <div className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-[3px] bg-banda" style={{ left: `${pos(g.p25)}%`, width: `${Math.max(1, pos(g.p75) - pos(g.p25))}%` }} />
      <div className="absolute top-1/2 h-[14px] w-0.5 -translate-y-1/2 bg-texto" style={{ left: `${pos(g.p50)}%` }} />
      <div
        className="absolute top-1/2 size-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-panel"
        style={{ left: `${x}%`, background: nivel === 'chollo' ? 'var(--color-lima)' : NIVEL[nivel].color, boxShadow: nivel === 'chollo' ? '0 0 0 1.5px var(--color-chollo)' : '0 0 0 1px var(--color-panel)' }}
      />
    </div>
  );
}

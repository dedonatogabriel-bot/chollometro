import type { Analizado, Nube } from '@chollometro/core';
import { useMemo } from 'react';
import { euros, ETIQUETA } from '../formato';

/**
 * Nube de precios: un punto por anuncio sobre el eje del coste total, banda P25–P75, mediana marcada y
 * el anuncio elegido resaltado. Los puntos se reparten en vertical de forma determinista (sin azar) para no tapar.
 */
export function NubePrecios({ datos, nube, activo, onElegir, alto = 120 }: { datos: Analizado[]; nube: Nube; activo?: Analizado; onElegir?: (a: Analizado) => void; alto?: number }) {
  const W = 600;
  const px = 18;
  const min = Math.min(nube.min, activo?.coste ?? Infinity);
  const max = Math.max(nube.p90 * 1.15, activo?.coste ?? 0);
  const x = (v: number) => px + ((v - min) / Math.max(1, max - min)) * (W - 2 * px);

  const puntos = useMemo(() => {
    // Apila los puntos cercanos en columnas para evitar solapes (beeswarm sencillo).
    const orden = [...datos].sort((a, b) => a.coste - b.coste);
    const colocados: { a: Analizado; cx: number; cy: number }[] = [];
    const base = alto - 28;
    const r = 4.2;
    for (const a of orden) {
      const cx = x(a.coste);
      let nivel = 0;
      while (colocados.some((p) => Math.abs(p.cx - cx) < r * 2 && Math.abs(p.cy - (base - nivel * r * 2.1)) < r * 2)) nivel++;
      colocados.push({ a, cx, cy: base - nivel * r * 2.1 });
    }
    return colocados;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datos, nube, activo?.coste, alto]);

  const eje = [nube.p10, nube.p25, nube.p50, nube.p75, nube.p90];
  return (
    <svg viewBox={`0 0 ${W} ${alto}`} className="w-full" role="img" aria-label="Nube de precios">
      <rect x={x(nube.p25)} y={6} width={Math.max(2, x(nube.p75) - x(nube.p25))} height={alto - 34} rx={8} fill="rgba(56,189,248,.09)" stroke="rgba(56,189,248,.28)" />
      <line x1={x(nube.p50)} x2={x(nube.p50)} y1={4} y2={alto - 22} stroke="#38bdf8" strokeWidth={1.5} strokeDasharray="4 3" />
      <text x={x(nube.p50)} y={alto - 8} textAnchor="middle" fontSize="10" fill="#38bdf8" fontWeight="600">mediana {euros(nube.p50)}</text>
      <line x1={px} x2={W - px} y1={alto - 22} y2={alto - 22} stroke="#232838" />
      {eje.map((v, i) => (
        <text key={i} x={x(v)} y={alto - 22 + 0} dy={-3} textAnchor="middle" fontSize="0" fill="none">{v}</text>
      ))}
      <text x={x(nube.p25)} y={16} textAnchor="middle" fontSize="9.5" fill="#8b93a7">P25 {euros(nube.p25)}</text>
      <text x={x(nube.p75)} y={16} textAnchor="middle" fontSize="9.5" fill="#8b93a7">P75 {euros(nube.p75)}</text>
      {puntos.map(({ a, cx, cy }) => {
        const esActivo = activo?.anuncio.id === a.anuncio.id;
        return (
          <circle
            key={a.anuncio.id}
            cx={cx}
            cy={cy}
            r={esActivo ? 0 : 4.2}
            fill={ETIQUETA[a.etiqueta].color}
            fillOpacity={0.8}
            onClick={() => onElegir?.(a)}
            style={{ cursor: onElegir ? 'pointer' : 'default' }}
          >
            <title>{`${a.anuncio.titulo} · ${euros(a.coste)} · nota ${a.nota}`}</title>
          </circle>
        );
      })}
      {activo && (() => {
        const p = puntos.find((q) => q.a.anuncio.id === activo.anuncio.id);
        if (!p) return null;
        return (
          <g>
            <circle cx={p.cx} cy={p.cy} r={11} fill="none" stroke="#ff7a1a" strokeOpacity={0.35} strokeWidth={6} />
            <circle cx={p.cx} cy={p.cy} r={6.5} fill="#ff7a1a" stroke="#fff" strokeWidth={1.6} />
            <text x={Math.min(W - 40, Math.max(40, p.cx))} y={Math.max(11, p.cy - 16)} textAnchor="middle" fontSize="11" fontWeight="700" fill="#ff7a1a">{euros(activo.coste)}</text>
          </g>
        );
      })()}
    </svg>
  );
}

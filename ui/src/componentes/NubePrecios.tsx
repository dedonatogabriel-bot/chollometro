import type { Analizado, Nube } from '@chollometro/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { euros, NIVEL as ETIQUETA, nivelDe } from '../formato';

function useAncho<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e!.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/**
 * Nube de precios: un punto por anuncio sobre el eje del coste total, banda P25–P75, mediana marcada y
 * el anuncio elegido resaltado. Se dibuja en píxeles reales (sin escalar) y los puntos se apilan sin tapar.
 */
export function NubePrecios({ datos, nube, activo, onElegir, alto = 150 }: { datos: Analizado[]; nube: Nube; activo?: Analizado; onElegir?: (a: Analizado) => void; alto?: number }) {
  const [ref, W] = useAncho<HTMLDivElement>();
  const px = 14;
  const min = Math.min(nube.min, activo?.coste ?? Infinity);
  const max = Math.max(nube.p90 * 1.08, activo?.coste ?? 0);
  const x = (v: number) => px + ((v - min) / Math.max(1, max - min)) * (W - 2 * px);
  const base = alto - 30;
  const r = 4.5;

  const puntos = useMemo(() => {
    const colocados: { a: Analizado; cx: number; cy: number }[] = [];
    for (const a of [...datos].sort((p, q) => p.coste - q.coste)) {
      const cx = x(a.coste);
      let nivel = 0;
      while (colocados.some((p) => Math.hypot(p.cx - cx, p.cy - (base - nivel * r * 2.1)) < r * 2.05)) nivel++;
      colocados.push({ a, cx, cy: base - nivel * r * 2.1 });
    }
    return colocados;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datos, nube, activo?.coste, W, alto]);

  const act = activo && puntos.find((q) => q.a.anuncio.id === activo.anuncio.id);
  return (
    <div ref={ref} className="w-full">
      <svg width={W} height={alto} role="img" aria-label="Nube de precios" className="block">
        <rect x={x(nube.p25)} y={4} width={Math.max(2, x(nube.p75) - x(nube.p25))} height={base - 2} rx={8} fill="rgba(56,189,248,.08)" stroke="rgba(56,189,248,.25)" />
        <line x1={x(nube.p50)} x2={x(nube.p50)} y1={2} y2={base + 6} stroke="#38bdf8" strokeWidth={1.5} strokeDasharray="4 3" />
        <line x1={px} x2={W - px} y1={base + 8} y2={base + 8} stroke="#2a3042" />
        {([[nube.p25, 'P25'], [nube.p75, 'P75']] as const).map(([v, t]) => (
          <text key={t} x={x(v)} y={base + 22} textAnchor="middle" fontSize="10.5" fill="#8b93a7">{t} {euros(v)}</text>
        ))}
        <text x={x(nube.p50)} y={base + 22} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#38bdf8" style={{ display: Math.abs(x(nube.p50) - x(nube.p25)) < 70 || Math.abs(x(nube.p75) - x(nube.p50)) < 70 ? 'none' : undefined }}>mediana {euros(nube.p50)}</text>
        {puntos.map(({ a, cx, cy }) => (
          <circle key={a.anuncio.id} cx={cx} cy={cy} r={act && a === act.a ? 0 : r} fill={ETIQUETA[nivelDe(a)].color} fillOpacity={a.banderas.some((b) => b.grave) ? 0.35 : 0.85} onClick={() => onElegir?.(a)} style={{ cursor: onElegir ? 'pointer' : 'default' }}>
            <title>{`${a.anuncio.titulo} · ${euros(a.coste)} · nota ${a.nota}`}</title>
          </circle>
        ))}
        {act && (
          <g>
            <circle cx={act.cx} cy={act.cy} r={12} fill="none" stroke="#ff7a1a" strokeOpacity={0.3} strokeWidth={6} />
            <circle cx={act.cx} cy={act.cy} r={6.5} fill="#ff7a1a" stroke="#fff" strokeWidth={1.6} />
            <text x={Math.min(W - 30, Math.max(30, act.cx))} y={Math.max(11, act.cy - 17)} textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#ff7a1a">{euros(activo!.coste)}</text>
          </g>
        )}
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10.5px] text-tenue">
        {(['chollo', 'buen_precio', 'normal', 'caro'] as const).map((e) => (
          <span key={e} className="flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: ETIQUETA[e].color }} />{ETIQUETA[e].texto}</span>
        ))}
        <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-white/30" />tenue = con riesgo</span>
      </div>
    </div>
  );
}

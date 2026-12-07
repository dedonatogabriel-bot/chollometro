import type { Analizado, Nube } from '@chollometro/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { euros, NIVEL, nivelDe, type Nivel } from '../formato';

function useAnchoCaja<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e!.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

const LEYENDA: Nivel[] = ['chollo', 'buen_precio', 'normal', 'caro', 'riesgo'];

/**
 * Nube de precios: un punto por anuncio sobre el coste total, banda P25–P75, mediana marcada y el anuncio abierto resaltado.
 * Se dibuja en píxeles reales; los puntos se apilan sin taparse. Arrastrar sobre la nube filtra la lista por precio (`onRango`).
 */
export function NubePrecios({ datos, nube, activo, onElegir, alto = 190, rango, onRango }: {
  datos: Analizado[]; nube: Nube; activo?: Analizado; onElegir?: (a: Analizado) => void; alto?: number;
  rango?: [number, number]; onRango?: (r: [number, number] | undefined) => void;
}) {
  const [ref, W] = useAnchoCaja<HTMLDivElement>();
  const px = 16;
  const min = Math.min(nube.min, activo?.coste ?? Infinity);
  const max = Math.max(nube.p90 * 1.08, activo?.coste ?? 0);
  const x = (v: number) => px + ((v - min) / Math.max(1, max - min)) * (W - 2 * px);
  const valor = (cx: number) => min + ((cx - px) / (W - 2 * px)) * (max - min);
  const base = alto - 34;
  const r = 5;
  const arrastre = useRef<number>(undefined);
  const [prov, setProv] = useState<[number, number]>();

  const puntos = useMemo(() => {
    const colocados: { a: Analizado; cx: number; cy: number }[] = [];
    for (const a of [...datos].sort((p, q) => p.coste - q.coste)) {
      const cx = x(a.coste);
      let n = 0;
      while (colocados.some((p) => Math.hypot(p.cx - cx, p.cy - (base - n * r * 2.1)) < r * 2.05)) n++;
      colocados.push({ a, cx, cy: base - n * r * 2.1 });
    }
    return colocados;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datos, nube, activo?.coste, W, alto]);

  const act = activo && puntos.find((q) => q.a.anuncio.id === activo.anuncio.id);
  const sel = prov ?? rango;
  const pos = (e: React.PointerEvent) => e.clientX - (ref.current?.getBoundingClientRect().left ?? 0);

  return (
    <div ref={ref} className="w-full select-none">
      <svg
        width={W} height={alto} role="img" aria-label="Nube de precios" className="block touch-pan-y"
        onPointerDown={(e) => { if (!onRango) return; arrastre.current = pos(e); (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (arrastre.current == null) return; const a = arrastre.current, b = pos(e); if (Math.abs(a - b) > 6) setProv([valor(Math.min(a, b)), valor(Math.max(a, b))]); }}
        onPointerUp={() => { if (arrastre.current != null && prov) onRango?.([Math.floor(prov[0]), Math.ceil(prov[1])]); arrastre.current = undefined; setProv(undefined); }}
      >
        <rect x={x(nube.p25)} y={4} width={Math.max(2, x(nube.p75) - x(nube.p25))} height={base - 2} rx={6} fill="var(--color-banda)" />
        <line x1={x(nube.p50)} x2={x(nube.p50)} y1={14} y2={base + 6} stroke="var(--color-texto)" strokeWidth={2} />
        <text x={x(nube.p50)} y={11} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--color-texto)">Mediana {euros(nube.p50)}</text>
        <line x1={px} x2={W - px} y1={base + 8} y2={base + 8} stroke="var(--color-borde)" strokeWidth={2} />
        {([[nube.p25, 'P25'], [nube.p75, 'P75']] as const).map(([v, t]) => (
          <text key={t} x={x(v)} y={base + 24} textAnchor="middle" fontSize="11" fill="var(--color-tenue)">{t} {euros(v)}</text>
        ))}
        <text x={px} y={base + 24} fontSize="11" fill="var(--color-tenue)" style={{ display: x(nube.p25) - px < 90 ? 'none' : undefined }}>{euros(nube.min)}</text>
        {sel && <rect x={x(sel[0])} y={0} width={Math.max(2, x(sel[1]) - x(sel[0]))} height={base + 10} fill="var(--color-bueno)" fillOpacity={0.12} stroke="var(--color-bueno)" strokeDasharray="4 3" />}
        {puntos.map(({ a, cx, cy }) => {
          const n = nivelDe(a);
          const fuera = sel && (a.coste < sel[0] || a.coste > sel[1]);
          return (
            <circle key={a.anuncio.id} cx={cx} cy={cy} r={act && a === act.a ? 0 : r} fill={n === 'chollo' ? 'var(--color-lima)' : NIVEL[n].color} stroke={n === 'chollo' ? 'var(--color-chollo)' : 'none'} strokeWidth={1.5} fillOpacity={fuera ? 0.25 : 1} onClick={() => onElegir?.(a)} style={{ cursor: onElegir ? 'pointer' : 'default' }}>
              <title>{`${a.anuncio.titulo} · ${euros(a.coste)} · nota ${a.nota}`}</title>
            </circle>
          );
        })}
        {act && (
          <g>
            <circle cx={act.cx} cy={act.cy} r={9} fill={NIVEL[nivelDe(activo!)].color} stroke="var(--color-panel)" strokeWidth={3} />
            <text x={Math.min(W - 30, Math.max(30, act.cx))} y={Math.max(24, act.cy - 15)} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--color-texto)">{euros(activo!.coste)}</text>
          </g>
        )}
      </svg>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] font-medium text-tenue">
        {LEYENDA.map((e) => (
          <span key={e} className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: e === 'chollo' ? 'var(--color-lima)' : NIVEL[e].color, boxShadow: e === 'chollo' ? '0 0 0 1px var(--color-chollo)' : undefined }} />{NIVEL[e].texto}</span>
        ))}
        {onRango && <span className="ml-auto">Arrastra sobre la gráfica para filtrar por precio</span>}
      </div>
    </div>
  );
}

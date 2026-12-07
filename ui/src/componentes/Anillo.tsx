import { colorNota } from '../formato';

/** Medidor circular de la nota 0-100. */
export function Anillo({ nota, tam = 56, grosor = 6 }: { nota: number; tam?: number; grosor?: number }) {
  const r = (tam - grosor) / 2;
  const c = 2 * Math.PI * r;
  const color = colorNota(nota);
  return (
    <div className="relative shrink-0" style={{ width: tam, height: tam }} role="img" aria-label={`Puntuación ${nota} sobre 100`}>
      <svg width={tam} height={tam} className="-rotate-90">
        <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="#232838" strokeWidth={grosor} />
        <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke={color} strokeWidth={grosor} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - nota / 100)} style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-bold tabular-nums" style={{ color, fontSize: tam * 0.34 }}>
        {nota}
      </span>
    </div>
  );
}

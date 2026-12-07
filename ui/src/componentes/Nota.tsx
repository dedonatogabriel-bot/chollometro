import { NIVEL, type Nivel } from '../formato';

const TAM: Record<number, string> = { 44: 'text-[22px]', 60: 'text-[30px]', 76: 'text-[40px]', 84: 'text-[46px]' };

/** Nota 0–100 como cuadrado redondeado. El color informa del nivel: lima relleno = chollo; borde = el resto. */
export function Nota({ nota, nivel, tam = 44 }: { nota: number; nivel: Nivel; tam?: 44 | 60 | 76 | 84 }) {
  const color = NIVEL[nivel].color;
  const chollo = nivel === 'chollo';
  return (
    <div
      role="img"
      aria-label={`Puntuación ${nota} sobre 100`}
      className={`num grid shrink-0 place-items-center font-extrabold leading-none ${TAM[tam]} ${chollo ? 'bg-lima text-sobrelima' : nivel === 'riesgo' ? 'bg-riesgofondo' : 'bg-panel'}`}
      style={{ width: tam, height: tam, borderRadius: Math.round(tam * 0.22), border: chollo ? 0 : `2px solid ${color}`, color: chollo ? undefined : color }}
    >
      {nota}
    </div>
  );
}

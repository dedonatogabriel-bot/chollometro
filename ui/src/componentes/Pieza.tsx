import type { Chip, Etiqueta } from '@chollometro/core';
import { useState } from 'react';
import { ETIQUETA, COLOR_FUENTE, NOMBRE_FUENTE } from '../formato';

export function Insignia({ e, grande }: { e: Etiqueta; grande?: boolean }) {
  const x = ETIQUETA[e];
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full font-bold tracking-wide ${grande ? 'px-3 py-1 text-sm' : 'px-2 py-0.5 text-[11px]'}`} style={{ color: x.color, background: x.fondo }}>
      {x.texto}
    </span>
  );
}

const TONO: Record<Chip['tono'], string> = {
  bueno: 'bg-chollo/10 text-chollo ring-chollo/25',
  malo: 'bg-malo/10 text-malo ring-malo/25',
  neutro: 'bg-white/5 text-tenue ring-white/10',
};
export function ChipEl({ c }: { c: Chip }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${TONO[c.tono]}`}>{c.texto}</span>;
}

export function Fuente({ f }: { f: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-tenue">
      <span className="size-2 rounded-full" style={{ background: COLOR_FUENTE[f] ?? '#888' }} />
      {NOMBRE_FUENTE[f] ?? f}
    </span>
  );
}

/** Imagen con marcador si falla (hotlink, caducada…). */
export function Foto({ src, className = '', alt = '' }: { src?: string; className?: string; alt?: string }) {
  const [mala, setMala] = useState(false);
  if (!src || mala) {
    return (
      <div className={`grid place-items-center bg-panel2 text-tenue ${className}`}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="m4 18 5-5 4 4 3-3 4 4" /></svg>
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setMala(true)} className={`bg-panel2 object-cover ${className}`} />;
}

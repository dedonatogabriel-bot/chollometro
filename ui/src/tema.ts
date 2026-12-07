import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';

export type Tema = 'sistema' | 'dia' | 'noche';

const consulta = () => window.matchMedia?.('(prefers-color-scheme: dark)');
let oyente: (() => void) | undefined;

/** Tema que se ve de verdad (resuelve «sistema» con la preferencia del aparato). */
export function temaEfectivo(t: Tema): 'dia' | 'noche' {
  return t === 'sistema' ? (consulta()?.matches ? 'noche' : 'dia') : t;
}

function pintar(t: Tema) {
  const e = temaEfectivo(t);
  document.documentElement.dataset.tema = e;
  const meta = document.querySelector('meta[name=theme-color]');
  const panel = getComputedStyle(document.documentElement).getPropertyValue('--color-panel').trim();
  if (meta && panel) meta.setAttribute('content', panel);
  if (Capacitor.isNativePlatform()) void SystemBars.setStyle({ style: e === 'noche' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined);
}

/** Aplica el tema y, si es «sistema», sigue los cambios del aparato. Llamar antes de renderizar. */
export function aplicarTema(t: Tema) {
  const mq = consulta();
  if (oyente) mq?.removeEventListener?.('change', oyente);
  oyente = undefined;
  pintar(t);
  if (t === 'sistema' && mq) {
    oyente = () => pintar('sistema');
    mq.addEventListener?.('change', oyente);
  }
}

/** Lee el tema guardado sin esperar a React (evita el parpadeo del primer pintado). */
export function temaGuardado(): Tema {
  try {
    const t = (JSON.parse(localStorage.getItem('chollometro.ajustes.v1') ?? '{}') as { tema?: Tema }).tema;
    return t === 'dia' || t === 'noche' ? t : 'sistema';
  } catch {
    return 'sistema';
  }
}

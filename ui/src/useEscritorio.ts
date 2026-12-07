import { useEffect, useState } from 'react';

const consulta = '(min-width: 768px)';
const hoy = () => window.matchMedia?.(consulta).matches ?? false;

/** ¿Pantalla de escritorio (≥ 768 px)? Se renderiza UNA sola variante; no se ocultan duplicados con CSS. */
export function useEscritorio(): boolean {
  const [e, setE] = useState(hoy);
  useEffect(() => {
    const mq = window.matchMedia?.(consulta);
    if (!mq) return;
    const al = () => setE(mq.matches);
    mq.addEventListener?.('change', al);
    return () => mq.removeEventListener?.('change', al);
  }, []);
  return e;
}

/** ¿Pantalla ancha (≥ 1200 px)? Aquí valen las medidas de la referencia; entre 768 y 1199 la ficha va en una columna. */
export function useAncho(): boolean {
  const [e, setE] = useState(() => window.matchMedia?.('(min-width: 1200px)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(min-width: 1200px)');
    if (!mq) return;
    const al = () => setE(mq.matches);
    mq.addEventListener?.('change', al);
    return () => mq.removeEventListener?.('change', al);
  }, []);
  return e;
}

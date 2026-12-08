import { useEffect, useRef } from 'react';

/**
 * Pila de «capas» que se cierran con Atrás (hojas, visor de fotos, ficha en móvil, secciones).
 * Cada capa se apunta al abrirse y se quita al cerrarse; Atrás cierra la última. Si no queda ninguna, la app sale.
 * Así no depende del historial del WebView (que en Android no cuenta bien las entradas de pushState).
 */
interface Capa { cerrar: () => void }
const pila: Capa[] = [];

export function useCapaAtras(activa: boolean, cerrar: () => void): void {
  const ref = useRef(cerrar);
  ref.current = cerrar;
  useEffect(() => {
    if (!activa) return;
    const c: Capa = { cerrar: () => ref.current() };
    pila.push(c);
    return () => {
      const i = pila.indexOf(c);
      if (i >= 0) pila.splice(i, 1);
    };
  }, [activa]);
}

/** Cierra la capa de más arriba. Devuelve false si no había ninguna (entonces toca salir de la app). */
export function atras(): boolean {
  const c = pila[pila.length - 1];
  if (!c) return false;
  c.cerrar();
  return true;
}

export const capasAbiertas = () => pila.length;

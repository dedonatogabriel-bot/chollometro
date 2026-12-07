import type { HttpFn, NavegadorFn } from '@chollometro/core';

/** Lo que cada plataforma (Android, extensión, navegador normal) aporta a la UI. */
export interface Plataforma {
  nombre: string;
  http: HttpFn;
  navegador?: NavegadorFn;
  /** Abre una URL fuera de la app (navegador del sistema o pestaña nueva). */
  abrir(url: string): void;
}

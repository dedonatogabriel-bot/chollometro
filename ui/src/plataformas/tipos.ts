import type { HttpFn, NavegadorFn, PlanMetodos } from '@chollometro/core';

/** Lo que cada plataforma (Android, extensión, navegador normal) aporta a la UI. */
export interface Plataforma {
  nombre: string;
  http: HttpFn;
  /** Métodos preferidos por fuente en esta plataforma (según la Fase 0). */
  plan: PlanMetodos;
  navegador?: NavegadorFn;
  /** Abre una URL fuera de la app (navegador del sistema o pestaña nueva). */
  abrir(url: string): void;
  /** Almacén clave→texto que también ve la revisión en segundo plano (no localStorage en Android/extensión). */
  leer(clave: string): Promise<string | null>;
  escribir(clave: string, valor: string): Promise<void>;
  /** Pide permiso de notificaciones y/o ajusta la cadencia de la revisión (Android). */
  prepararAvisos?(o: { activos: boolean; cadenciaMin: number }): Promise<{ permiso: boolean }>;
  /** Lanza ya una revisión (extensión). */
  revisarAhora?(): Promise<number>;
  /** Muestra una notificación de prueba. */
  probarAviso?(): Promise<void>;
}

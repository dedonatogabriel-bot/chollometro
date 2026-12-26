import type { Perfil } from '@chollometro/core';

export type Orden = 'nota' | 'precio' | 'recientes' | 'cerca';
export type Corte = 'todos' | 'buenos' | 'chollos' | 'favoritos';

export interface EstadoFiltros {
  min: string;
  max: string;
  /** Palabras a excluir, separadas por comas (el mismo texto que antes). */
  excluir: string;
  perfil: Perfil;
  orden: Orden;
  ocultarRiesgo: boolean;
}

export const FILTROS_VACIOS: EstadoFiltros = { min: '', max: '', excluir: '', perfil: 'tecnologia', orden: 'nota', ocultarRiesgo: false };

export const etiquetasExcluir = (t: string) => t.split(/[,]+/).map((x) => x.trim()).filter(Boolean);

import { useEffect, useState } from 'react';
import type { FuenteId } from '@chollometro/core';
import { aplicarTema, type Tema } from './tema';

export interface Ajustes {
  fuentes: Record<FuenteId, boolean>;
  ebayClientId: string;
  ebayClientSecret: string;
  ultimaBusqueda: string;
  tema: Tema;
  vista: 'lista' | 'tabla' | 'mercado';
  /** Código postal de casa; de aquí salen las coordenadas para buscar cerca. */
  cp: string;
  radioKm: number;
  /** Quitar los anuncios que se sabe que están más lejos que el radio. */
  soloCerca: boolean;
}

const POR_DEFECTO: Ajustes = {
  fuentes: { wallapop: true, vinted: true, milanuncios: true, ebay: true, todocoleccion: true, backmarket: true },
  ebayClientId: '',
  ebayClientSecret: '',
  ultimaBusqueda: '',
  tema: 'sistema',
  vista: 'lista',
  cp: '15002',
  radioKm: 50,
  soloCerca: true,
};
const CLAVE = 'chollometro.ajustes.v1';

function cargar(): Ajustes {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Ajustes>;
    return { ...POR_DEFECTO, ...g, fuentes: { ...POR_DEFECTO.fuentes, ...g.fuentes } };
  } catch {
    return POR_DEFECTO;
  }
}

export function useAjustes(): [Ajustes, (c: Partial<Ajustes>) => void] {
  const [a, setA] = useState<Ajustes>(cargar);
  useEffect(() => localStorage.setItem(CLAVE, JSON.stringify(a)), [a]);
  useEffect(() => aplicarTema(a.tema), [a.tema]);
  return [a, (c) => setA((x) => ({ ...x, ...c }))];
}

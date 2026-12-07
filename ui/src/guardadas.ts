import { CLAVE_CLAVES, CLAVE_GUARDADAS, estadoVacio, leerEstado, nuevaBusqueda } from '@chollometro/core';
import type { BusquedaGuardada, EstadoGuardadas } from '@chollometro/core';
import { useCallback, useEffect, useState } from 'react';
import type { Plataforma } from './plataformas/tipos';

/**
 * Estado de las búsquedas guardadas, en el almacén de la plataforma (que también lee la revisión en
 * segundo plano). Se recarga al volver a la pantalla, porque la revisión guarda mientras la app duerme.
 */
export function useGuardadas(plat: Plataforma | undefined) {
  const [estado, setEstado] = useState<EstadoGuardadas>(estadoVacio);
  const [listo, setListo] = useState(false);

  const recargar = useCallback(async () => {
    if (!plat) return;
    const actual = leerEstado(await plat.leer(CLAVE_GUARDADAS));
    setEstado(actual);
    setListo(true);
  }, [plat]);

  useEffect(() => {
    void recargar();
    const al = () => document.visibilityState === 'visible' && void recargar();
    document.addEventListener('visibilitychange', al);
    return () => document.removeEventListener('visibilitychange', al);
  }, [recargar]);

  /** Aplica un cambio sobre el estado MÁS RECIENTE del almacén (no el de la pantalla) y lo guarda. */
  const cambiar = useCallback(
    async (f: (e: EstadoGuardadas) => EstadoGuardadas) => {
      if (!plat) return;
      const nuevo = f(leerEstado(await plat.leer(CLAVE_GUARDADAS)));
      await plat.escribir(CLAVE_GUARDADAS, JSON.stringify(nuevo));
      setEstado(nuevo);
      await plat.prepararAvisos?.({ activos: nuevo.avisos.activos && nuevo.busquedas.some((b) => b.activa), cadenciaMin: nuevo.avisos.cadenciaMin });
    },
    [plat],
  );

  const guardar = useCallback((p: Partial<BusquedaGuardada> & { consulta: string }) => cambiar((e) => ({ ...e, busquedas: [...e.busquedas, nuevaBusqueda(p)] })), [cambiar]);
  const actualizar = useCallback((id: string, c: Partial<BusquedaGuardada>) => cambiar((e) => ({ ...e, busquedas: e.busquedas.map((b) => (b.id === id ? { ...b, ...c } : b)) })), [cambiar]);
  const borrar = useCallback((id: string) => cambiar((e) => ({ ...e, busquedas: e.busquedas.filter((b) => b.id !== id) })), [cambiar]);

  return { estado, listo, guardar, actualizar, borrar, cambiar, recargar };
}

/** Las claves de eBay viajan aparte para que las lea también la revisión en segundo plano. */
export async function guardarClaves(plat: Plataforma, claves: { ebayClientId?: string; ebayClientSecret?: string }) {
  await plat.escribir(CLAVE_CLAVES, JSON.stringify(claves));
}

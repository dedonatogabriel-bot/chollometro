import { CLAVE_CLAVES, CLAVE_GUARDADAS, CLAVE_SYNC, estadoVacio, leerAjustesSync, leerEstado, nuevaBusqueda, sincronizarAlmacen } from '@chollometro/core';
import type { AjustesSync, Analizado, Marca } from '@chollometro/core';
import type { BusquedaGuardada, EstadoGuardadas } from '@chollometro/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Plataforma } from './plataformas/tipos';

/**
 * Estado de las búsquedas guardadas, en el almacén de la plataforma (que también lee la revisión en
 * segundo plano). Se recarga al volver a la pantalla, porque la revisión guarda mientras la app duerme.
 */
export function useGuardadas(plat: Plataforma | undefined) {
  const [estado, setEstado] = useState<EstadoGuardadas>(estadoVacio);
  const [listo, setListo] = useState(false);
  const ref = useRef(estado);
  ref.current = estado;
  const sincRef = useRef<() => Promise<void>>(undefined);
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);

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
      clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => void sincRef.current?.(), 2000);
      await plat.prepararAvisos?.({ activos: nuevo.avisos.activos && nuevo.busquedas.some((b) => b.activa), cadenciaMin: nuevo.avisos.cadenciaMin });
    },
    [plat],
  );

  const guardar = useCallback((p: Partial<BusquedaGuardada> & { consulta: string }) => cambiar((e) => ({ ...e, busquedas: [...e.busquedas, nuevaBusqueda(p)] })), [cambiar]);
  const actualizar = useCallback((id: string, c: Partial<BusquedaGuardada>) => cambiar((e) => ({ ...e, busquedas: e.busquedas.map((b) => (b.id === id ? { ...b, ...c, modificada: Date.now() } : b)) })), [cambiar]);
  const borrar = useCallback((id: string) => cambiar((e) => ({ ...e, busquedas: e.busquedas.filter((b) => b.id !== id), borradas: { ...e.borradas, [id]: Date.now() } })), [cambiar]);

  const marcar = useCallback(
    (a: Analizado, e: Marca['e']) =>
      cambiar((st) => ({ ...st, marcas: { ...st.marcas, [a.anuncio.id]: { e, t: Date.now(), titulo: a.anuncio.titulo, url: a.anuncio.url, foto: a.anuncio.fotos[0], precio: a.coste, fuente: a.anuncio.fuente } } })),
    [cambiar],
  );
  const verVisto = useCallback((id: string) => {
    if (ref.current.vistos?.[id]) return;
    setEstado((st) => ({ ...st, vistos: { ...st.vistos, [id]: Date.now() } }));
    void cambiar((st) => ({ ...st, vistos: { ...st.vistos, [id]: Date.now() } }));
  }, [cambiar]);

  // Sincronización con el repo privado: al abrir, al volver a la app y tras cada cambio.
  const [sync, setSync] = useState<AjustesSync>({ token: '' });
  const [sincronizando, setSincronizando] = useState(false);
  const sincronizar = useCallback(async () => {
    if (!plat) return;
    setSincronizando(true);
    try {
      const r = await sincronizarAlmacen(plat, plat.http);
      setSync(r);
      await recargar();
    } finally {
      setSincronizando(false);
    }
  }, [plat, recargar]);
  sincRef.current = sincronizar;
  useEffect(() => {
    if (!plat) return;
    void plat.leer(CLAVE_SYNC).then((t) => setSync(leerAjustesSync(t)));
    void sincronizar();
    const al = () => document.visibilityState === 'visible' && void sincronizar();
    document.addEventListener('visibilitychange', al);
    return () => document.removeEventListener('visibilitychange', al);
  }, [plat]); // eslint-disable-line react-hooks/exhaustive-deps
  const guardarToken = useCallback(async (token: string) => {
    if (!plat) return;
    await plat.escribir(CLAVE_SYNC, JSON.stringify({ token: token.trim() }));
    setSync({ token: token.trim() });
    if (token.trim()) await sincronizar();
  }, [plat, sincronizar]);

  return { marcar, verVisto, estado, listo, guardar, actualizar, borrar, cambiar, recargar, sync, sincronizando, sincronizar, guardarToken };
}

/** Las claves de eBay viajan aparte para que las lea también la revisión en segundo plano. */
export async function guardarClaves(plat: Plataforma, claves: { ebayClientId?: string; ebayClientSecret?: string }) {
  await plat.escribir(CLAVE_CLAVES, JSON.stringify(claves));
}

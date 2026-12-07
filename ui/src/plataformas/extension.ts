import type { HttpFn, NavegadorFn, PeticionHttp, RespuestaHttp } from '@chollometro/core';
import { PLAN_EXTENSION } from '@chollometro/core';
import type { Plataforma } from './tipos';

/*
 * En la extensión, la página pide al service worker (background.ts) que haga la petición
 * con sus host_permissions, o que cargue la página en una pestaña oculta.
 */

type Respuesta<T> = { ok: true; valor: T } | { ok: false; error: string };

async function enviar<T>(mensaje: unknown): Promise<T> {
  const r = (await chrome.runtime.sendMessage(mensaje)) as Respuesta<T> | undefined;
  if (!r) throw new Error('El service worker no responde');
  if (!r.ok) throw new Error(r.error);
  return r.valor;
}

const http: HttpFn = (p: PeticionHttp) => enviar<RespuestaHttp>({ tipo: 'http', peticion: p });
const navegador: NavegadorFn = (o) => enviar<{ html: string; url: string }>({ tipo: 'navegador', ...o });

export const extension: Plataforma = {
  nombre: 'Extensión · service worker + pestaña oculta',
  http,
  plan: PLAN_EXTENSION,
  navegador,
  abrir: (url) => void chrome.tabs.create({ url }),
};

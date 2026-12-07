/// <reference types="chrome" />
/*
 * Service worker de la extensión Chollómetro.
 *  - Al pulsar el icono abre la app a página completa.
 *  - Hace las peticiones HTTP de la app con sus host_permissions (sin CORS, con la conexión del PC).
 *  - Para webs con protección anti-bots, carga la página en una pestaña en segundo plano y extrae el HTML.
 */

import { CLAVE_CLAVES, CLAVE_GUARDADAS, fusionarRevisiones, leerEstado, PLAN_EXTENSION, revisarTodas, sincronizarAlmacen } from '@chollometro/core';
import type { Aviso, Contexto } from '@chollometro/core';

type Peticion = { url: string; method?: string; headers?: Record<string, string>; body?: string; timeoutMs?: number };

const APP = chrome.runtime.getURL('app/index.html');

chrome.action.onClicked.addListener(async () => {
  const [abierta] = await chrome.tabs.query({ url: APP + '*' });
  if (abierta?.id != null) {
    await chrome.tabs.update(abierta.id, { active: true });
    if (abierta.windowId != null) await chrome.windows.update(abierta.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url: APP });
  }
});

/**
 * Las peticiones del service worker salen con Origin chrome-extension://…; algunas APIs lo rechazan.
 * Con reglas de sesión de declarativeNetRequest ponemos Origin/Referer de la propia web, solo para
 * peticiones que no vienen de ninguna pestaña (tabId -1 = la extensión).
 */
const ORIGENES: Record<string, string> = {
  'api.wallapop.com': 'https://es.wallapop.com',
  'www.vinted.es': 'https://www.vinted.es',
  'www.milanuncios.com': 'https://www.milanuncios.com',
  'searchapi.gw.milanuncios.com': 'https://www.milanuncios.com',
  'www.todocoleccion.net': 'https://www.todocoleccion.net',
  'www.backmarket.es': 'https://www.backmarket.es',
};

async function configurarCabeceras() {
  const reglas: chrome.declarativeNetRequest.Rule[] = Object.entries(ORIGENES).map(([host, origen], i) => ({
    id: i + 1,
    priority: 1,
    action: {
      type: 'modifyHeaders' as chrome.declarativeNetRequest.RuleActionType,
      requestHeaders: [
        { header: 'origin', operation: 'set' as chrome.declarativeNetRequest.HeaderOperation, value: origen },
        { header: 'referer', operation: 'set' as chrome.declarativeNetRequest.HeaderOperation, value: origen + '/' },
      ],
    },
    condition: { requestDomains: [host], tabIds: [chrome.tabs.TAB_ID_NONE] },
  }));
  const actuales = await chrome.declarativeNetRequest.getSessionRules();
  await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: actuales.map((r) => r.id), addRules: reglas });
}
chrome.runtime.onInstalled.addListener(() => void configurarCabeceras());
chrome.runtime.onStartup.addListener(() => void configurarCabeceras());
void configurarCabeceras();

async function http(p: Peticion) {
  // Cabeceras prohibidas en fetch (el navegador pone las suyas, que son las de un Chrome real).
  const headers = Object.fromEntries(Object.entries(p.headers ?? {}).filter(([k]) => !/^(user-agent|origin|referer)$/i.test(k)));
  const r = await fetch(p.url, {
    method: p.method ?? 'GET',
    headers,
    body: p.body,
    credentials: 'include',
    redirect: 'follow',
    signal: AbortSignal.timeout(p.timeoutMs ?? 10000),
  });
  const h: Record<string, string> = {};
  r.headers.forEach((v, k) => (h[k] = v));
  return { status: r.status, headers: h, body: await r.text(), url: r.url };
}

function esperarCarga(tabId: number, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(oyente);
      reject(new Error('La pestaña oculta no terminó de cargar a tiempo'));
    }, timeoutMs);
    const oyente = (id: number, info: { status?: string }) => {
      if (id === tabId && info.status === 'complete') {
        clearTimeout(t);
        chrome.tabs.onUpdated.removeListener(oyente);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(oyente);
  });
}

/** Carga la URL en una pestaña en segundo plano (no activa), espera y devuelve el HTML renderizado. */
async function navegador(o: { url: string; timeoutMs?: number; esperaMs?: number }) {
  const tab = await chrome.tabs.create({ url: o.url, active: false });
  if (tab.id == null) throw new Error('No se pudo abrir la pestaña oculta');
  try {
    await esperarCarga(tab.id, o.timeoutMs ?? 20000);
    await new Promise((r) => setTimeout(r, o.esperaMs ?? 1200));
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({ html: document.documentElement.outerHTML, url: location.href }),
    });
    if (!res?.result) throw new Error('No se pudo leer la página');
    return res.result as { html: string; url: string };
  } finally {
    await chrome.tabs.remove(tab.id).catch(() => undefined);
  }
}

chrome.runtime.onMessage.addListener((msg: { tipo: string; peticion?: Peticion; url?: string; timeoutMs?: number; esperaMs?: number }, _s, responder) => {
  if (msg.tipo === 'revisar-ahora' || msg.tipo === 'probar-aviso') return false;
  const tarea =
    msg.tipo === 'http'
      ? http(msg.peticion!)
      : msg.tipo === 'navegador'
        ? navegador({ url: msg.url!, timeoutMs: msg.timeoutMs, esperaMs: msg.esperaMs })
        : Promise.reject(new Error(`Mensaje desconocido: ${msg.tipo}`));
  tarea.then(
    (valor) => responder({ ok: true, valor }),
    (e: unknown) => responder({ ok: false, error: e instanceof Error ? e.message : String(e) }),
  );
  return true; // respuesta asíncrona
});


/* ───────── Búsquedas guardadas: revisión periódica con alarmas ───────── */

const ALARMA = 'revision';
const ICONO = chrome.runtime.getURL('iconos/icono-128.png');
const urlsAviso = new Map<string, string>();

const almacen = {
  leer: async (k: string) => ((await chrome.storage.local.get(k))[k] as string | undefined) ?? null,
  escribir: (k: string, v: string) => chrome.storage.local.set({ [k]: v }),
};

async function leerAlmacen(clave: string): Promise<string | undefined> {
  return ((await chrome.storage.local.get(clave))[clave] as string | undefined);
}

/** Crea/ajusta la alarma según los ajustes (cadencia mínima 30 min; la API permite 30 en MV3). */
async function programar() {
  const e = leerEstado(await leerAlmacen(CLAVE_GUARDADAS));
  const hay = e.avisos.activos && e.busquedas.some((b) => b.activa);
  const actual = await chrome.alarms.get(ALARMA);
  if (!hay) return void (actual && (await chrome.alarms.clear(ALARMA)));
  const periodo = Math.max(30, e.avisos.cadenciaMin || 60);
  if (!actual || actual.periodInMinutes !== periodo) await chrome.alarms.create(ALARMA, { delayInMinutes: 1, periodInMinutes: periodo });
}

function notificar(a: Aviso) {
  const id = `${a.tipo}:${Date.now()}`;
  if (a.url) urlsAviso.set(id, a.url);
  void chrome.notifications.create(id, { type: 'basic', iconUrl: ICONO, title: a.titulo, message: a.cuerpo, priority: a.tipo === 'chollos' ? 2 : 1 });
}

let revisando = false;
/** Una ronda: solo HTTP (nunca abre pestañas por sorpresa), y guarda mezclando con lo que haya editado el usuario. */
async function revisarAhora(): Promise<number> {
  if (revisando) return 0;
  revisando = true;
  try {
    await sincronizarAlmacen(almacen, (p) => http(p)); // trae lo que cambió en otros aparatos
    const estado = leerEstado(await leerAlmacen(CLAVE_GUARDADAS));
    if (!estado.busquedas.some((b) => b.activa)) return 0;
    const claves = JSON.parse((await leerAlmacen(CLAVE_CLAVES)) ?? '{}') as Contexto['claves'];
    const ctx: Contexto = { http: (p) => http(p), claves };
    const r = await revisarTodas(estado, ctx, { plan: PLAN_EXTENSION, metodos: ['http'], entorno: 'dispositivo' });
    const fusion = fusionarRevisiones(leerEstado(await leerAlmacen(CLAVE_GUARDADAS)), r.estado);
    await chrome.storage.local.set({ [CLAVE_GUARDADAS]: JSON.stringify(fusion) });
    r.avisos.forEach(notificar);
    await sincronizarAlmacen(almacen, (p) => http(p)); // sube avisados y cambios
    await actualizarInsignia(fusion.busquedas.reduce((n, b) => n + (b.pendientes?.length ?? 0), 0));
    return r.revisadas;
  } finally {
    revisando = false;
  }
}

async function actualizarInsignia(n: number) {
  await chrome.action.setBadgeText({ text: n ? String(Math.min(n, 99)) : '' });
  await chrome.action.setBadgeBackgroundColor({ color: '#ff7a1a' });
}

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === ALARMA) void revisarAhora().catch(() => undefined);
});
chrome.notifications.onClicked.addListener(async (id) => {
  const url = urlsAviso.get(id);
  await chrome.notifications.clear(id);
  if (url) await chrome.tabs.create({ url });
  else await chrome.tabs.create({ url: APP });
});
chrome.storage.onChanged.addListener((c, area) => {
  if (area === 'local' && c[CLAVE_GUARDADAS]) void programar();
});
chrome.runtime.onInstalled.addListener(() => void programar());
chrome.runtime.onStartup.addListener(() => void programar());
void programar();

chrome.runtime.onMessage.addListener((msg: { tipo: string }, _s, responder) => {
  if (msg.tipo === 'probar-aviso') {
    notificar({ titulo: 'Chollómetro: aviso de prueba', cuerpo: 'Si ves esto, las notificaciones funcionan.', tipo: 'chollos', total: 0 });
    responder({ ok: true, valor: 0 });
    return false;
  }
  if (msg.tipo !== 'revisar-ahora') return false;
  revisarAhora().then((n) => responder({ ok: true, valor: n }), (e: unknown) => responder({ ok: false, error: e instanceof Error ? e.message : String(e) }));
  return true;
});

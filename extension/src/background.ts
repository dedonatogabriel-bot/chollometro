/// <reference types="chrome" />
/*
 * Service worker de la extensión Chollómetro.
 *  - Al pulsar el icono abre la app a página completa.
 *  - Hace las peticiones HTTP de la app con sus host_permissions (sin CORS, con la conexión del PC).
 *  - Para webs con protección anti-bots, carga la página en una pestaña en segundo plano y extrae el HTML.
 */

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

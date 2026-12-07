import { CapacitorHttp, registerPlugin } from '@capacitor/core';
import type { HttpFn, NavegadorFn } from '@chollometro/core';
import { PLAN_ANDROID } from '@chollometro/core';
import type { Plataforma } from './tipos';

/** Plugin nativo propio (android/app/src/main/java/.../NavegadorPlugin.java): WebView oculto. */
interface NavegadorPlugin {
  cargar(o: { url: string; timeoutMs?: number; esperaMs?: number }): Promise<{ html: string; url: string }>;
  leer(o: { clave: string }): Promise<{ valor: string | null }>;
  escribir(o: { clave: string; valor: string }): Promise<void>;
  prepararAvisos(o: { activos: boolean; cadenciaMin: number }): Promise<{ permiso: boolean }>;
  revisarAhora(): Promise<void>;
  probarAviso(): Promise<void>;
}
const Navegador = registerPlugin<NavegadorPlugin>('Navegador');

/**
 * HTTP NATIVO de Android (no el fetch del WebView): sin CORS y con la conexión del móvil.
 */
const http: HttpFn = async (p) => {
  const headers = { ...(p.headers ?? {}) };
  let data: unknown = p.body;
  const ct = Object.entries(headers).find(([k]) => k.toLowerCase() === 'content-type')?.[1] ?? '';
  // CapacitorHttp espera un objeto para application/x-www-form-urlencoded.
  if (typeof p.body === 'string' && ct.includes('x-www-form-urlencoded')) data = Object.fromEntries(new URLSearchParams(p.body));
  const r = await CapacitorHttp.request({
    url: p.url,
    method: p.method ?? 'GET',
    headers,
    data,
    responseType: 'text',
    connectTimeout: p.timeoutMs ?? 10000,
    readTimeout: p.timeoutMs ?? 10000,
  });
  const body = typeof r.data === 'string' ? r.data : JSON.stringify(r.data);
  const h: Record<string, string> = {};
  for (const [k, v] of Object.entries(r.headers ?? {})) h[k.toLowerCase()] = String(v);
  return { status: r.status, headers: h, body, url: r.url };
};

const navegador: NavegadorFn = (o) => Navegador.cargar({ esperaMs: 1500, ...o });

export const android: Plataforma = {
  nombre: 'Android · HTTP nativo + WebView oculto',
  http,
  plan: PLAN_ANDROID,
  navegador,
  abrir: (url) => window.open(url, '_system'),
  leer: async (clave) => (await Navegador.leer({ clave })).valor,
  escribir: (clave, valor) => Navegador.escribir({ clave, valor }),
  prepararAvisos: (o) => Navegador.prepararAvisos(o),
  revisarAhora: async () => { await Navegador.revisarAhora(); return 0; },
  probarAviso: () => Navegador.probarAviso(),
};

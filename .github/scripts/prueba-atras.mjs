// Prueba del botón Atrás de Android en el emulador (APK debug, con depuración del WebView).
// Abre la ficha de un anuncio de demo, pulsa Atrás del sistema (KEYCODE_BACK) y comprueba que
// vuelve a la lista sin cerrar la app. Igual con el visor de fotos: Atrás cierra el visor, luego la ficha.
// Uso: node prueba-atras.mjs <puerto-devtools>
import { execSync } from 'node:child_process';

const PUERTO = process.argv[2] ?? '9222';
const APP = 'es.chollometro.app';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (c) => execSync(`adb ${c}`, { encoding: 'utf8' }).trim();
const viva = () => { try { return adb(`shell pidof ${APP}`) !== ''; } catch { return false; } };
const delante = () => adb('shell dumpsys activity activities').split('\n').some((l) => /ResumedActivity/.test(l) && l.includes(APP));

const paginas = await (await fetch(`http://127.0.0.1:${PUERTO}/json`)).json();
const pag = paginas.find((p) => p.type === 'page');
if (!pag) throw new Error('No hay página del WebView en devtools: ' + JSON.stringify(paginas));
const ws = new WebSocket(pag.webSocketDebuggerUrl);
await new Promise((ok, mal) => { ws.onopen = ok; ws.onerror = mal; });
let n = 0;
const pendientes = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); pendientes.get(d.id)?.(d); pendientes.delete(d.id); };
const evalua = (expr) => new Promise((ok, mal) => {
  const id = ++n;
  pendientes.set(id, (d) => (d.result?.exceptionDetails ? mal(new Error(JSON.stringify(d.result.exceptionDetails))) : ok(d.result?.result?.value)));
  ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
});

const estado = () => evalua(`({
  ficha: !!document.querySelector('[aria-label="Volver a resultados"]'),
  visor: !!document.querySelector('[aria-label="Foto ampliada"]'),
  filas: document.querySelectorAll('[data-fila]').length,
})`);
const fallos = [];
const compruebo = async (paso, quiero) => {
  const e = await estado();
  const ok = viva() && delante() && Object.entries(quiero).every(([k, v]) => (k === 'filas' ? e.filas > 0 : e[k] === v));
  console.log(`${ok ? '✔' : '✘'} ${paso}: ${JSON.stringify(e)} app delante=${delante()}`);
  if (!ok) fallos.push(paso);
};
const atras = async () => { adb('shell input keyevent KEYCODE_BACK'); await espera(1500); };
const abrirFicha = async () => {
  await evalua(`location.href = location.origin + '/?demo&sel=' + encodeURIComponent('wallapop:chollo')`);
  await espera(4000);
};

// 1) Ficha → Atrás → lista
await abrirFicha();
await compruebo('ficha abierta', { ficha: true });
await atras();
await compruebo('Atrás desde la ficha vuelve a la lista', { ficha: false, filas: true });

// 2) Ficha → visor de fotos → Atrás cierra el visor → Atrás vuelve a la lista
await abrirFicha();
await evalua(`document.querySelector('[aria-label="Ampliar foto"]').click()`);
await espera(800);
await compruebo('visor de fotos abierto', { ficha: true, visor: true });
await atras();
await compruebo('Atrás cierra el visor y deja la ficha', { ficha: true, visor: false });
await atras();
await compruebo('Atrás desde la ficha vuelve a la lista', { ficha: false, filas: true });

ws.close();
if (fallos.length) { console.error(`::error::Atrás de Android falla: ${fallos.join('; ')}`); process.exit(1); }
console.log('Atrás de Android OK.');
process.exit(0);

// Prueba del pie fijo de la ficha en el emulador: el botón «Abrir el anuncio en…» se ve entero,
// por encima de la barra de navegación/gesto de Android, y mide al menos 48 px de alto.
// Uso: node prueba-pie.mjs <puerto-devtools>
const PUERTO = process.argv[2] ?? '9222';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const pag = (await (await fetch(`http://127.0.0.1:${PUERTO}/json`)).json()).find((p) => p.type === 'page');
if (!pag) throw new Error('No hay página del WebView en devtools');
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

await evalua(`location.href = location.origin + '/?demo&sel=' + encodeURIComponent('wallapop:chollo')`);
await espera(4000);
const m = await evalua(`(() => {
  const css = getComputedStyle(document.documentElement);
  const px = (v) => parseFloat(v) || 0;
  const sonda = document.createElement('div');
  sonda.style.cssText = 'position:fixed;bottom:0;height:var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))';
  document.body.appendChild(sonda);
  const abajo = sonda.getBoundingClientRect().height; sonda.remove();
  const b = [...document.querySelectorAll('button')].find((x) => /Abrir el anuncio en/.test(x.textContent));
  const r = b?.getBoundingClientRect();
  return { alto: innerHeight, docAlto: document.documentElement.scrollHeight, margenAbajo: abajo, margenArriba: px(css.getPropertyValue('--safe-area-inset-top')), boton: r && { top: r.top, bottom: r.bottom, alto: r.height } };
})()`);
console.log(JSON.stringify(m));
ws.close();
const fallos = [];
if (!m.boton) fallos.push('no encuentro el botón «Abrir el anuncio en»');
else {
  if (m.boton.alto < 48) fallos.push(`el botón mide ${m.boton.alto} px (< 48)`);
  if (m.boton.bottom + m.margenAbajo > m.alto + 0.5) fallos.push(`el botón acaba en ${m.boton.bottom} px y la zona libre de la barra del sistema en ${m.alto - m.margenAbajo} px`);
}
if (m.docAlto > m.alto + 1) fallos.push(`la página mide ${m.docAlto} px y la pantalla ${m.alto} px: el pie queda fuera`);
if (fallos.length) { console.error(`::error::Pie de la ficha: ${fallos.join('; ')}`); process.exit(1); }
console.log('Pie de la ficha OK: botón entero y por encima de la barra del sistema.');
process.exit(0);

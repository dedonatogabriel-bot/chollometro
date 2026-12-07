import { diagnosticar, informeMarkdown, nombreFuente, type FilaDiagnostico } from '@chollometro/core';
import type { Plataforma } from './plataformas/tipos';

const REPO = 'dedonatogabriel-bot/chollometro';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function detectarPlataforma(): Promise<Plataforma> {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform(): boolean } }).Capacitor;
  if (cap?.isNativePlatform()) return (await import('./plataformas/android')).android;
  if (typeof chrome !== 'undefined' && chrome.runtime?.id) return (await import('./plataformas/extension')).extension;
  return (await import('./plataformas/web')).web;
}

function fila(f: FilaDiagnostico): string {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  const detalle = f.ok
    ? f.muestra.map((m) => `${esc(m.titulo.slice(0, 40))} · ${m.precio} €`).join('<br>')
    : esc(f.error ?? 'error');
  return `<tr><td>${nombreFuente(f.fuente)}</td><td>${f.metodo}</td><td class="${f.ok ? 'ok' : 'err'}">${f.ok ? '✔' : '✘'}</td>
    <td>${f.status ?? '–'}</td><td>${(f.ms / 1000).toFixed(2)} s</td><td>${f.resultados}</td></tr>
    <tr class="detalle"><td colspan="6">${detalle}</td></tr>`;
}

/** Compara con la última Release publicada en GitHub y avisa si hay versión nueva. */
async function comprobarActualizacion(p: Plataforma) {
  try {
    const r = await p.http({ url: `https://api.github.com/repos/${REPO}/releases?per_page=1`, headers: { Accept: 'application/vnd.github+json' } });
    if (r.status !== 200) return;
    // /releases (no /latest) para incluir las versiones previas de las fases.
    const [rel] = JSON.parse(r.body) as { tag_name: string; html_url: string }[];
    if (!rel) return;
    const ultima = rel.tag_name.replace(/^v/, '');
    if (ultima !== __VERSION__ && ultima.localeCompare(__VERSION__, undefined, { numeric: true }) > 0) {
      const el = $('actualizacion');
      el.hidden = false;
      el.innerHTML = `Hay una versión nueva (${ultima}). <a href="#">Descargarla</a>`;
      el.querySelector('a')!.onclick = (e) => {
        e.preventDefault();
        p.abrir(rel.html_url);
      };
    }
  } catch {
    /* sin red: no pasa nada */
  }
}

async function iniciar() {
  const p = await detectarPlataforma();
  $('plataforma').textContent = `${p.nombre} · versión ${__VERSION__}`;
  const id = $<HTMLInputElement>('ebayId');
  const secreto = $<HTMLInputElement>('ebaySecret');
  id.value = localStorage.getItem('ebayClientId') ?? '';
  secreto.value = localStorage.getItem('ebayClientSecret') ?? '';
  $('guardarClaves').onclick = () => {
    localStorage.setItem('ebayClientId', id.value.trim());
    localStorage.setItem('ebayClientSecret', secreto.value.trim());
    $<HTMLDetailsElement>('claves').open = false;
  };
  void comprobarActualizacion(p);

  $('form').onsubmit = async (e) => {
    e.preventDefault();
    const boton = $<HTMLButtonElement>('probar');
    boton.disabled = true;
    const tbody = $('filas');
    tbody.innerHTML = '';
    $('informe').hidden = true;
    $('copiar').hidden = true;
    const t0 = performance.now();
    let primera: number | undefined;
    const inf = await diagnosticar(
      {
        http: p.http,
        navegador: p.navegador,
        claves: { ebayClientId: id.value.trim() || undefined, ebayClientSecret: secreto.value.trim() || undefined },
      },
      {
        entorno: p.nombre,
        consulta: $<HTMLInputElement>('consulta').value.trim() || 'iphone 13',
        alLlegar: (f) => {
          if (f.ok && primera == null) primera = performance.now() - t0;
          tbody.insertAdjacentHTML('beforeend', fila(f));
        },
      },
    );
    const total = performance.now() - t0;
    $('total').textContent = `Primeros resultados en ${primera != null ? (primera / 1000).toFixed(2) + ' s' : '—'} · todo en ${(total / 1000).toFixed(2)} s`;
    const md = informeMarkdown(inf) + `\n\nPrimeros resultados: ${primera != null ? (primera / 1000).toFixed(2) : '—'} s · total: ${(total / 1000).toFixed(2)} s`;
    $('informe').textContent = md;
    $('informe').hidden = false;
    const copiar = $<HTMLButtonElement>('copiar');
    copiar.hidden = false;
    copiar.onclick = async () => {
      await navigator.clipboard.writeText(md);
      copiar.textContent = 'Copiado ✔';
    };
    boton.disabled = false;
  };
}

void iniciar();

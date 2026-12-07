import { NOMBRE_COMPONENTE, PESOS, sugerirOferta } from '@chollometro/core';
import type { Analizado, Componente, Nube, Perfil } from '@chollometro/core';
import { useEffect, useState } from 'react';
import { colorNota, euros, hace, NOMBRE_ESTADO, NOMBRE_FUENTE, veredicto } from '../formato';
import { Anillo } from './Anillo';
import { NubePrecios } from './NubePrecios';
import { ChipEl, Foto, Fuente, Insignia } from './Pieza';

function Visor({ fotos, inicio, onCambiar, onCerrar }: { fotos: string[]; inicio: number; onCambiar: (i: number) => void; onCerrar: () => void }) {
  const ir = (d: number) => onCambiar((inicio + d + fotos.length) % fotos.length);
  useEffect(() => {
    const t = (e: KeyboardEvent) => (e.key === 'Escape' ? onCerrar() : e.key === 'ArrowRight' ? ir(1) : e.key === 'ArrowLeft' ? ir(-1) : undefined);
    window.addEventListener('keydown', t);
    return () => window.removeEventListener('keydown', t);
  });
  return (
    <div role="dialog" aria-label="Foto ampliada" className="fixed inset-0 z-50 flex items-center justify-center bg-black/90" onClick={onCerrar}>
      <img src={fotos[inicio]} alt="" referrerPolicy="no-referrer" className="max-h-[92dvh] max-w-[96vw] object-contain" onClick={(e) => e.stopPropagation()} />
      {fotos.length > 1 && (
        <>
          <button aria-label="Anterior" className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 px-3 py-2 text-2xl text-white" onClick={(e) => { e.stopPropagation(); ir(-1); }}>‹</button>
          <button aria-label="Siguiente" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 px-3 py-2 text-2xl text-white" onClick={(e) => { e.stopPropagation(); ir(1); }}>›</button>
          <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs text-white">{inicio + 1} / {fotos.length}</span>
        </>
      )}
      <button aria-label="Cerrar" className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xl text-white" onClick={onCerrar}>✕</button>
    </div>
  );
}

const ORDEN: Componente[] = ['precio', 'estado', 'encaje', 'vendedor', 'seguridad', 'frescura', 'referencia'];

export function Ficha({ cargandoDetalle, a, todos, nube, perfil, referencia, onVolver, onAbrir, onElegir }: {
  cargandoDetalle?: boolean;
  a: Analizado;
  todos: Analizado[];
  nube?: Nube;
  perfil: Perfil;
  referencia?: { precio: number; titulo: string; url: string };
  onVolver: () => void;
  onAbrir: () => void;
  onElegir: (a: Analizado) => void;
}) {
  const x = a.anuncio;
  const [foto, setFoto] = useState(0);
  const [ampliada, setAmpliada] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const oferta = sugerirOferta(a, nube);
  const mismoGrupo = todos.filter((t) => t.grupo === a.grupo);
  const pesos = PESOS[perfil];

  return (
    <section className="entra min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
      {ampliada && <Visor fotos={x.fotos} inicio={foto} onCambiar={setFoto} onCerrar={() => setAmpliada(false)} />}
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-borde bg-fondo/90 px-3 py-2 backdrop-blur md:hidden">
        <button onClick={onVolver} className="rounded-lg px-2 py-1 text-sm text-acento">← Resultados</button>
      </div>
      <div className="space-y-4 p-1 pb-6 md:pr-2">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div>
        {/* Galería */}
        <div className="overflow-hidden rounded-2xl border border-borde bg-panel">
          <button type="button" aria-label="Ampliar foto" className="block w-full cursor-zoom-in" onClick={() => setAmpliada(true)}>
            <Foto src={x.fotos[foto]} className="h-72 w-full object-contain md:h-96" alt={x.titulo} />
          </button>
          {cargandoDetalle && <p className="px-3 pb-1 text-[11px] text-tenue">Cargando todas las fotos y la descripción…</p>}
          {x.fotos.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto p-2">
              {x.fotos.slice(0, 20).map((f, i) => (
                <button key={f + i} onClick={() => setFoto(i)} className={`shrink-0 overflow-hidden rounded-lg ring-2 ${i === foto ? 'ring-acento' : 'ring-transparent'}`}>
                  <Foto src={f} className="size-14" />
                </button>
              ))}
            </div>
          )}
        </div>

          </div>
          <div className="space-y-4">
        {/* Cabecera */}
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-2"><Insignia e={a.etiqueta} grande /><Fuente f={x.fuente} /></div>
            <h2 className="text-lg font-bold leading-snug">{x.titulo}</h2>
            <p className="mt-1 text-3xl font-extrabold tabular-nums">{euros(x.precio)}
              {a.coste - x.precio > 0.5 && <span className="ml-2 text-sm font-medium text-tenue">{euros(a.coste)} total</span>}
            </p>
          </div>
          <Anillo nota={a.nota} tam={84} grosor={8} />
        </div>

        {/* Veredicto */}
        <div className="rounded-2xl border p-3 text-sm leading-relaxed" style={{ borderColor: colorNota(a.nota) + '55', background: colorNota(a.nota) + '12' }}>
          <strong style={{ color: colorNota(a.nota) }}>Veredicto · </strong>{veredicto(a, nube)}
        </div>

        {a.banderas.length > 0 && (
          <div className="space-y-1.5 rounded-2xl border border-malo/30 bg-malo/10 p-3">
            {a.banderas.map((b) => (
              <p key={b.codigo} className="text-sm text-malo">⚠ {b.texto}{b.grave ? ' · grave' : ''}</p>
            ))}
          </div>
        )}

        {/* Chips */}
        <div className="flex flex-wrap gap-1.5">{a.chips.filter((c) => !c.texto.startsWith('⚠')).map((c, i) => <ChipEl key={i} c={c} />)}</div>

            <button className="w-full rounded-xl bg-acento px-4 py-3 font-bold text-black shadow-lg shadow-acento/20 transition hover:brightness-110" onClick={onAbrir}>
              Abrir el anuncio en {NOMBRE_FUENTE[x.fuente]} ↗
            </button>
          </div>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-2">
          <div className="space-y-4">
        {/* Desglose */}
        <div className="rounded-2xl border border-borde bg-panel p-4">
          <h3 className="mb-3 text-sm font-semibold">Cómo se calcula la nota</h3>
          <div className="space-y-2.5">
            {ORDEN.filter((k) => a.componentes[k] != null && pesos[k] > 0).map((k) => {
              const v = Math.round(a.componentes[k]!);
              return (
                <div key={k}>
                  <div className="mb-1 flex justify-between text-xs"><span>{NOMBRE_COMPONENTE[k]} <span className="text-tenue">· peso {Math.round(pesos[k] * 100)}%</span></span><span className="font-bold tabular-nums" style={{ color: colorNota(v) }}>{v}</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-borde"><div className="h-full rounded-full transition-all" style={{ width: `${v}%`, background: colorNota(v) }} /></div>
                </div>
              );
            })}
          </div>
          {a.banderas.length > 0 && <p className="mt-3 text-xs text-malo">Las banderas de riesgo restan puntos a la nota final.</p>}
        </div>

        {/* Negociación */}
        <div className="rounded-2xl border border-borde bg-panel p-4">
          <h3 className="mb-2 text-sm font-semibold">Negociación</h3>
          {oferta.negociable ? (
            <>
              <p className="text-sm">Ofrece <strong className="text-lg text-acento">{euros(oferta.oferta)}</strong> <span className="text-tenue">(−{oferta.descuento}% sobre {euros(x.precio)})</span></p>
              <ul className="mt-1 list-disc pl-5 text-xs text-tenue">{oferta.motivos.map((m) => <li key={m}>{m}</li>)}</ul>
              <p className="mt-3 rounded-xl bg-panel2 p-3 text-sm leading-relaxed">{oferta.mensaje}</p>
              <button
                className="mt-2 rounded-lg bg-white/10 px-3 py-1.5 text-sm font-medium hover:bg-white/15"
                onClick={() => void navigator.clipboard.writeText(oferta.mensaje).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1800); })}
              >{copiado ? 'Copiado ✔' : 'Copiar mensaje'}</button>
            </>
          ) : (
            <p className="text-sm text-tenue">{oferta.motivos[0] ?? 'No hay margen claro para regatear.'}</p>
          )}
        </div>

          </div>
          <div className="space-y-4">
        {/* Mercado */}
        {nube && (
          <div className="rounded-2xl border border-borde bg-panel p-4">
            <div className="mb-1 flex items-baseline justify-between">
              <h3 className="text-sm font-semibold">Dónde está frente al mercado</h3>
              <span className="text-xs text-tenue">{a.grupo === 'general' ? 'todos' : a.grupo} · {mismoGrupo.length} anuncios</span>
            </div>
            <NubePrecios datos={mismoGrupo} nube={nube} activo={a} onElegir={onElegir} />
            <div className="mt-2 grid grid-cols-5 gap-1 text-center text-[11px]">
              {([['P10', nube.p10], ['P25', nube.p25], ['Mediana', nube.p50], ['P75', nube.p75], ['P90', nube.p90]] as const).map(([n, v]) => (
                <div key={n} className="rounded-lg bg-panel2 py-1.5"><div className="text-tenue">{n}</div><div className="font-bold tabular-nums">{euros(v)}</div></div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-tenue">
              {a.posicion != null && <span>Más barato que el <strong className="text-texto">{100 - a.posicion}%</strong> de los anuncios</span>}
              {a.vsMediana != null && <span>{a.vsMediana < 0 ? 'Ahorro' : 'Sobreprecio'} vs mediana: <strong className="text-texto">{euros(Math.abs(a.coste - nube.p50))}</strong></span>}
              {referencia && <span>Reacondicionado Back Market: <a className="font-semibold text-texto underline" href={referencia.url} target="_blank" rel="noreferrer">desde {euros(referencia.precio)}</a></span>}
            </div>
          </div>
        )}

        {/* Datos */}
        <div className="rounded-2xl border border-borde bg-panel p-4">
          <h3 className="mb-2 text-sm font-semibold">Datos del anuncio</h3>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {x.envio != null && <><dt className="text-tenue">Envío</dt><dd>{euros(x.envio)}</dd></>}
            {x.comision != null && <><dt className="text-tenue">Protección comprador</dt><dd>{euros(x.comision)}</dd></>}
            {NOMBRE_ESTADO[x.estado] && <><dt className="text-tenue">Estado</dt><dd>{x.estadoTexto ?? NOMBRE_ESTADO[x.estado]}</dd></>}
            {x.ubicacion && <><dt className="text-tenue">Ubicación</dt><dd>{x.ubicacion}{x.distanciaKm != null ? ` · ${x.distanciaKm.toFixed(1)} km` : ''}</dd></>}
            {x.aceptaEnvio != null && <><dt className="text-tenue">Entrega</dt><dd>{x.aceptaEnvio ? 'Admite envío' : 'Solo en mano'}</dd></>}
            {x.publicado && <><dt className="text-tenue">Publicado</dt><dd>{hace(x.publicado)}</dd></>}
            {x.vendedor?.valoracion != null && <><dt className="text-tenue">Vendedor</dt><dd>{x.vendedor.valoracion.toFixed(1)} ★{x.vendedor.numValoraciones ? ` (${x.vendedor.numValoraciones})` : ''}</dd></>}
            {x.vendedor?.profesional && <><dt className="text-tenue">Tipo</dt><dd>Profesional</dd></>}
            <dt className="text-tenue">Fuente</dt><dd>{NOMBRE_FUENTE[x.fuente]}</dd>
          </dl>
          {x.descripcion && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-tenue">{x.descripcion}</p>}
        </div>

          </div>
        </div>
      </div>
    </section>
  );
}

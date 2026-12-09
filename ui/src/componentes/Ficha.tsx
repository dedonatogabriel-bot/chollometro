import { NOMBRE_COMPONENTE, PESOS, sugerirOferta } from '@chollometro/core';
import type { Analizado, Componente, Nube, Perfil } from '@chollometro/core';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Copy, ExternalLink, X } from 'lucide-react';
import { euros, hace, nivelDe, NOMBRE_ESTADO, NOMBRE_FUENTE, veredicto } from '../formato';
import { Nota } from './Nota';
import { NubePrecios } from './NubePrecios';
import { useCapaAtras } from '../atras';
import { useEscritorio } from '../useEscritorio';
import { Foto, Fuente, Insignia } from './Pieza';
import { ReglaMercado } from './ReglaMercado';

function Visor({ fotos, inicio, onCambiar, onCerrar }: { fotos: string[]; inicio: number; onCambiar: (i: number) => void; onCerrar: () => void }) {
  const ir = (d: number) => onCambiar((inicio + d + fotos.length) % fotos.length);
  const x0 = useRef<number | undefined>(undefined);
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    const t = (e: KeyboardEvent) => (e.key === 'Escape' ? onCerrar() : e.key === 'ArrowRight' ? ir(1) : e.key === 'ArrowLeft' ? ir(-1) : undefined);
    window.addEventListener('keydown', t);
    return () => window.removeEventListener('keydown', t);
  });
  return (
    <div
      role="dialog"
      aria-label="Foto ampliada"
      className="fixed inset-0 z-50 flex touch-pan-y items-center justify-center overflow-auto bg-black/90"
      onClick={onCerrar}
      onPointerDown={(e) => { x0.current = e.clientX; }}
      onPointerUp={(e) => {
        if (x0.current != null && !zoom && fotos.length > 1 && Math.abs(e.clientX - x0.current) > 60) ir(e.clientX < x0.current ? 1 : -1);
        x0.current = undefined;
      }}
    >
      <img
        src={fotos[inicio]}
        alt=""
        referrerPolicy="no-referrer"
        draggable={false}
        className={zoom ? 'max-w-none cursor-zoom-out' : 'max-h-[92dvh] max-w-[96vw] cursor-zoom-in object-contain'}
        onClick={(e) => { e.stopPropagation(); setZoom(!zoom); }}
      />
      {fotos.length > 1 && (
        <>
          <button aria-label="Anterior" className="fixed left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-white" onClick={(e) => { e.stopPropagation(); ir(-1); }}><ChevronLeft size={22} /></button>
          <button aria-label="Siguiente" className="fixed right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-white" onClick={(e) => { e.stopPropagation(); ir(1); }}><ChevronRight size={22} /></button>
          <span className="num fixed bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs text-white">{inicio + 1} / {fotos.length}</span>
        </>
      )}
      <button aria-label="Cerrar" className="fixed right-3 top-3 grid size-11 place-items-center rounded-full bg-black/60 text-white" onClick={onCerrar}><X size={20} /></button>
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

  const pc = useEscritorio();
  useCapaAtras(ampliada, () => setAmpliada(false));
  const [verMas, setVerMas] = useState(false);
  const [descCompleta, setDescCompleta] = useState(false);
  const descLarga = (x.descripcion?.length ?? 0) > 320 || (x.descripcion?.split('\n').length ?? 0) > 6;
  const nv = nivelDe(a);
  const vd = veredicto(a, nube);
  const comps = ORDEN.filter((k) => a.componentes[k] != null && pesos[k] > 0).sort((p, q) => pesos[q] - pesos[p]);
  const mostrados = verMas ? comps : comps.slice(0, 5);
  const favor = a.chips.filter((c) => c.tono === 'bueno').map((c) => c.texto);
  const ojo = [...a.banderas.map((b) => b.texto), ...a.chips.filter((c) => c.tono === 'malo' && !a.banderas.some((b) => c.texto.replace(/^⚠\s*/, '') === b.texto)).map((c) => c.texto.replace(/^⚠\s*/, ''))];
  const copiar = () => void navigator.clipboard.writeText(oferta.mensaje).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1800); });
  const abrir = (
    <button className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-lima px-4 text-[15px] font-bold text-sobrelima hover:brightness-105 md:w-auto md:min-w-80" onClick={onAbrir}>
      Abrir el anuncio en {NOMBRE_FUENTE[x.fuente]} <ExternalLink size={15} />
    </button>
  );

  return (
    <section className="entra flex min-h-0 min-w-0 flex-1 flex-col bg-fondo">
      {ampliada && x.fotos.length > 0 && <Visor fotos={x.fotos} inicio={foto} onCambiar={setFoto} onCerrar={() => setAmpliada(false)} />}
      <div data-ficha-scroll className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-borde bg-fondo/90 px-2 py-1 backdrop-blur">
        <button onClick={onVolver} aria-label="Volver a resultados" className="flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-texto md:hidden"><ArrowLeft size={18} /> Resultados</button>
        <span className="ml-auto pr-2 text-xs text-tenue"><Fuente f={x.fuente} /></span>
      </div>
      <div className="space-y-4 p-3 pb-6 md:pb-8">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="overflow-hidden rounded-[14px] border border-borde bg-panel">
            <button type="button" aria-label="Ampliar foto" className="block w-full cursor-zoom-in" onClick={() => setAmpliada(true)}>
              <Foto src={x.fotos[foto]} className="h-72 w-full !object-contain md:h-96" alt={x.titulo} />
            </button>
            {cargandoDetalle && <p className="px-3 pb-1 text-[11px] text-tenue">Cargando todas las fotos y la descripción…</p>}
            {x.fotos.length > 1 && (
              <div className="flex gap-1.5 overflow-x-auto p-2">
                {x.fotos.slice(0, 20).map((f, i) => (
                  <button key={f + i} aria-label={`Foto ${i + 1}`} onClick={() => setFoto(i)} className={`shrink-0 overflow-hidden rounded-lg ring-2 ${i === foto ? 'ring-texto' : 'ring-transparent'}`}>
                    <Foto src={f} className="size-14" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1">
                <div className="mb-1"><Insignia e={nv} grande /></div>
                <h2 className="text-lg font-bold leading-snug">{x.titulo}</h2>
                <p className="num mt-1 text-[34px] font-bold leading-none">{euros(x.precio)}</p>
                {a.coste - x.precio > 0.5 && <p className="mt-1 text-xs text-tenue">{euros(a.coste)} con envío y protección</p>}
                {a.vsMediana != null && <p className="num mt-0.5 text-xs font-semibold" style={{ color: a.vsMediana <= 0 ? 'var(--color-bueno)' : 'var(--color-caro)' }}>{a.vsMediana > 0 ? '+' : '−'}{Math.abs(Math.round(a.vsMediana * 100))} % vs mediana</p>}
              </div>
              <Nota nota={a.nota} nivel={nv} tam={84} />
            </div>
            {nube && <ReglaMercado a={a} nube={nube} alto={22} />}

            <p className="rounded-[14px] border border-borde bg-panel p-3 text-sm leading-relaxed">
              <strong>Veredicto: {vd.titular}</strong> {vd.detalle}
            </p>

            {x.descripcion && (
              <div className="rounded-[14px] border border-borde bg-panel p-3">
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-tenue">Descripción</h3>
                <p className={`whitespace-pre-line text-sm leading-relaxed ${descLarga && !descCompleta ? 'line-clamp-6' : ''}`}>{x.descripcion}</p>
                {descLarga && <button className="mt-1 min-h-11 text-xs font-semibold text-tenue underline" onClick={() => setDescCompleta(!descCompleta)}>{descCompleta ? 'Ver menos' : 'Ver descripción completa'}</button>}
              </div>
            )}

            {(favor.length > 0 || ojo.length > 0) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {favor.length > 0 && (
                  <div>
                    <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-tenue">A favor</h3>
                    <div className="flex flex-wrap gap-1.5">{favor.map((t) => <span key={t} className="rounded-md px-1.5 py-0.5 text-[12px] font-medium text-bueno ring-1 ring-inset ring-bueno/40">{t}</span>)}</div>
                  </div>
                )}
                {ojo.length > 0 && (
                  <div>
                    <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-tenue">Ojo con</h3>
                    <div className="flex flex-wrap gap-1.5">{ojo.map((t) => <span key={t} className="rounded-md bg-riesgofondo px-1.5 py-0.5 text-[12px] font-medium text-riesgo ring-1 ring-inset ring-riesgo/40">{t}</span>)}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-2">
          <div className="space-y-4">
            <div className="rounded-[14px] border border-borde bg-panel p-4">
              <h3 className="mb-3 text-sm font-semibold">Cómo se calcula la nota</h3>
              <div className="space-y-2.5">
                {mostrados.map((k) => {
                  const v = Math.round(a.componentes[k]!);
                  return (
                    <div key={k}>
                      <div className="mb-1 flex justify-between text-xs"><span>{NOMBRE_COMPONENTE[k]} <span className="text-tenue">· peso {Math.round(pesos[k] * 100)} %</span></span><span className="num font-bold">{v}</span></div>
                      <div className="h-2 overflow-hidden rounded-full bg-borde"><div className="h-full rounded-full" style={{ width: `${v}%`, background: v < 65 ? 'var(--color-caro)' : 'var(--color-texto)' }} /></div>
                    </div>
                  );
                })}
              </div>
              {comps.length > 5 && <button className="mt-3 min-h-11 text-xs font-semibold text-tenue underline" onClick={() => setVerMas(!verMas)}>{verMas ? 'Ver menos' : 'Ver más'}</button>}
              {a.banderas.length > 0 && <p className="mt-2 text-xs text-riesgo">Las banderas de riesgo restan puntos a la nota final.</p>}
            </div>

            <div className="rounded-[14px] border border-borde bg-panel p-4">
              <h3 className="mb-2 text-sm font-semibold">Negociación</h3>
              {oferta.negociable ? (
                <>
                  <p className="text-sm">Ofrece <strong className="num text-lg">{euros(oferta.oferta)}</strong> <span className="text-tenue">(−{oferta.descuento} % sobre {euros(x.precio)})</span></p>
                  <ul className="mt-1 list-disc pl-5 text-xs text-tenue">{oferta.motivos.map((m) => <li key={m}>{m}</li>)}</ul>
                  <p className="mt-3 rounded-xl bg-panel2 p-3 text-sm leading-relaxed">{oferta.mensaje}</p>
                  <button className="mt-2 hidden min-h-11 items-center gap-2 rounded-[10px] border border-borde px-3 text-sm font-medium hover:bg-panel2 md:flex" onClick={copiar}>
                    {copiado ? <Check size={15} /> : <Copy size={15} />}{copiado ? 'Copiado' : 'Copiar mensaje'}
                  </button>
                </>
              ) : (
                <p className="text-sm text-tenue">{oferta.motivos[0] ?? 'No hay margen claro para regatear.'}</p>
              )}
            </div>
          </div>

          <div className="space-y-4">
            {nube && (
              <div className="rounded-[14px] border border-borde bg-panel p-4">
                <div className="mb-1 flex items-baseline justify-between">
                  <h3 className="text-sm font-semibold">Dónde está frente al mercado</h3>
                  <span className="text-xs text-tenue">{a.grupo === 'general' ? 'todos' : a.grupo} · {mismoGrupo.length} anuncios</span>
                </div>
                <NubePrecios datos={mismoGrupo} nube={nube} activo={a} onElegir={onElegir} />
                <div className="mt-2 grid grid-cols-5 gap-1 text-center text-[11px]">
                  {([['P10', nube.p10], ['P25', nube.p25], ['Mediana', nube.p50], ['P75', nube.p75], ['P90', nube.p90]] as const).map(([n, v]) => (
                    <div key={n} className="rounded-lg bg-panel2 py-1.5"><div className="text-tenue">{n}</div><div className="num font-bold">{euros(v)}</div></div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-tenue">
                  {a.posicion != null && <span>Más barato que el <strong className="text-texto">{100 - a.posicion} %</strong> de los anuncios</span>}
                  {a.vsMediana != null && <span>{a.vsMediana < 0 ? 'Ahorro' : 'Sobreprecio'} vs mediana: <strong className="text-texto">{euros(Math.abs(a.coste - nube.p50))}</strong></span>}
                  {referencia && <span>Reacondicionado Back Market: <a className="font-semibold text-texto underline" href={referencia.url} target="_blank" rel="noreferrer">desde {euros(referencia.precio)}</a></span>}
                </div>
              </div>
            )}

            <div className="rounded-[14px] border border-borde bg-panel p-4">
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
            </div>
          </div>
        </div>
      </div>

      </div>

      <div data-pie-ficha className="pie-seguro-holgado z-20 flex shrink-0 gap-2 border-t border-borde bg-panel p-2 md:justify-end md:px-3">
        {!pc && oferta.negociable && (
          <button className="flex min-h-12 items-center gap-2 rounded-[10px] border border-borde px-3 text-sm font-semibold" onClick={copiar}>
            {copiado ? <Check size={15} /> : <Copy size={15} />}{copiado ? 'Copiado' : 'Copiar mensaje'}
          </button>
        )}
        <div className="min-w-0 flex-1 md:flex-none">{abrir}</div>
      </div>
    </section>
  );
}

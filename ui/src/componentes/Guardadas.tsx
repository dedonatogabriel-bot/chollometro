import { enSilencio } from '@chollometro/core';
import type { BusquedaGuardada, EstadoGuardadas } from '@chollometro/core';
import { Bell, BellOff, Moon, Play, Trash2, X } from 'lucide-react';
import { euros, hace, NOMBRE_FUENTE } from '../formato';
import { entrada } from './Filtros';
import { Caja, Pantalla } from './Pantalla';
import type { Plataforma } from '../plataformas/tipos';

/** Evolución del mercado de una búsqueda: precio mínimo (naranja) y mediana (gris) por día. */
function Evolucion({ h }: { h: NonNullable<BusquedaGuardada['historial']> }) {
  if (h.length < 2) return <p className="text-[11px] text-tenue">Evolución del precio: se dibuja cuando haya 2 días de datos.</p>;
  const W = 260, H = 44, P = 3;
  const ys = h.flatMap((x) => [x.min, x.p50]);
  const lo = Math.min(...ys), hi = Math.max(...ys), dy = hi - lo || 1;
  const x = (i: number) => P + (i * (W - 2 * P)) / (h.length - 1);
  const y = (v: number) => H - P - ((v - lo) / dy) * (H - 2 * P);
  const linea = (k: 'min' | 'p50') => h.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' ');
  const ult = h[h.length - 1]!, pri = h[0]!;
  return (
    <div className="flex items-center gap-2 text-[11px] text-tenue">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-11 min-w-0 flex-1" role="img" aria-label="Evolución del precio">
        <path d={linea('p50')} fill="none" stroke="var(--color-tenue)" strokeWidth="1.5" />
        <path d={linea('min')} fill="none" stroke="var(--color-caro)" strokeWidth="2" />
      </svg>
      <span className="shrink-0">Mín. {euros(ult.min)} ({ult.min <= pri.min ? '↓' : '↑'} desde {euros(pri.min)})<br />Mediana {euros(ult.p50)}</span>
    </div>
  );
}


interface Props {
  estado: EstadoGuardadas;
  plat: Plataforma;
  cambiar: (f: (e: EstadoGuardadas) => EstadoGuardadas) => Promise<void>;
  actualizar: (id: string, c: Partial<BusquedaGuardada>) => Promise<void>;
  borrar: (id: string) => Promise<void>;
  onBuscar: (b: BusquedaGuardada) => void;
  onRevisar?: () => void;
  onProbar?: () => void;
  revisando: boolean;
  onCerrar: () => void;
}

export function Guardadas({ estado, plat, cambiar, actualizar, borrar, onBuscar, onRevisar, onProbar, revisando, onCerrar }: Props) {
  const av = estado.avisos;
  const silencio = enSilencio(av, new Date());
  const salud = Object.entries(estado.salud ?? {}).sort((a, b) => a[0].localeCompare(b[0]));
  const favs = Object.entries(estado.marcas ?? {}).filter(([, m]) => m.e === 'fav').sort((a, b) => b[1].t - a[1].t);
  const setAv = (c: Partial<typeof av>) => void cambiar((e) => ({ ...e, avisos: { ...e.avisos, ...c }, avisosModificado: Date.now() }));
  return (
    <Pantalla
      titulo={`Búsquedas guardadas (${estado.busquedas.length})`}
      acciones={
        <>
          {onProbar && <button className={`${entrada} min-h-11`} onClick={onProbar}>Probar aviso</button>}
          {onRevisar && estado.busquedas.length > 0 && (
            <button className={`${entrada} flex min-h-11 items-center gap-1.5`} disabled={revisando} onClick={onRevisar}><Play size={14} /> {revisando ? 'Revisando…' : 'Revisar ahora'}</button>
          )}
        </>
      }
    >
    <div className="space-y-4 text-sm">
      {estado.busquedas.length === 0 && <p className="text-tenue">Aún no tienes ninguna. Haz una búsqueda y pulsa «Guardar búsqueda»: la reviso sola cada hora y te aviso si sale un chollo.</p>}

      <ul className="space-y-3">
        {estado.busquedas.map((b) => (
          <li key={b.id} className="space-y-2 rounded-[14px] border border-borde bg-panel p-3">
            <div className="flex items-center gap-2">
              <button className="min-w-0 flex-1 truncate text-left font-semibold hover:text-texto" onClick={() => onBuscar(b)} title="Buscar ahora">{b.nombre}</button>
              {(b.pendientes?.length ?? 0) > 0 && <span className="rounded-[5px] bg-lima text-sobrelima px-2 py-0.5 text-[11px] font-bold text-black">{b.pendientes!.length} nuevos</span>}
              <button aria-label={b.activa ? 'Pausar' : 'Activar'} className={`rounded-lg p-1.5 ${b.activa ? 'text-texto' : 'text-tenue'}`} onClick={() => void actualizar(b.id, { activa: !b.activa })}>{b.activa ? <Bell size={16} /> : <BellOff size={16} />}</button>
              <button aria-label="Borrar" className="rounded-lg p-1.5 text-tenue hover:text-riesgo" onClick={() => void borrar(b.id)}><Trash2 size={16} /></button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-tenue">
              <label className="flex items-center gap-1">Avisar si ≤
                <input className={`${entrada} w-20`} inputMode="numeric" placeholder="€" defaultValue={b.precioObjetivo ?? ''} onBlur={(e) => { const n = parseFloat(e.target.value.replace(',', '.')); void actualizar(b.id, { precioObjetivo: Number.isFinite(n) && n > 0 ? n : undefined }); }} /> €
              </label>
              <label className="flex items-center gap-1"><input type="checkbox" checked={b.avisarChollos} onChange={(e) => void actualizar(b.id, { avisarChollos: e.target.checked })} /> y cualquier chollo</label>
              <span className="ml-auto">{b.ultimaRevision ? `revisada ${hace(b.ultimaRevision)}` : 'sin revisar aún'}</span>
            </div>
            {b.historial && <Evolucion h={b.historial} />}
            {b.ultimoError && <p className="rounded-lg bg-riesgofondo p-1.5 text-xs text-riesgo">{(b.fallosSeguidos ?? 0) > 1 ? `Falla desde hace ${b.fallosSeguidos} revisiones: ` : ''}{b.ultimoError}</p>}
            {(b.pendientes?.length ?? 0) > 0 && (
              <ul className="space-y-1">
                {b.pendientes!.slice(-5).reverse().map((p) => (
                  <li key={p.id}><button className="flex w-full items-center gap-2 rounded-lg bg-panel2 p-1.5 text-left hover:bg-panel2" onClick={() => plat.abrir(p.url)}>
                    {p.foto && <img src={p.foto} alt="" className="size-9 rounded object-cover" loading="lazy" />}
                    <span className="min-w-0 flex-1 truncate">{p.titulo}</span>
                    <span className="shrink-0 font-bold">{euros(p.coste)}</span>
                    <span className="shrink-0 text-[11px] text-tenue">{NOMBRE_FUENTE[p.fuente]} · {p.nota}</span>
                  </button></li>
                ))}
                <li><button className="text-xs text-tenue underline" onClick={() => void actualizar(b.id, { pendientes: [] })}>Marcar como vistos</button></li>
              </ul>
            )}
          </li>
        ))}
      </ul>

      {salud.length > 0 && (
        <Caja titulo="Salud de las fuentes (revisiones automáticas)">
          <ul className="grid gap-1 sm:grid-cols-2">
            {salud.map(([k, v]) => {
              const [f, origen] = k.split('@');
              const mal = v.fallosSeguidos > 0;
              return (
                <li key={k} className="flex items-center gap-2 rounded-lg bg-panel2 px-2 py-1 text-xs" title={v.ultimoError}>
                  <span className={`size-2 rounded-full ${mal ? (v.fallosSeguidos >= 3 ? 'bg-riesgo' : 'bg-caro') : 'bg-chollo'}`} />
                  <span className="font-semibold">{NOMBRE_FUENTE[f!] ?? f}</span>
                  <span className="text-tenue">{origen === 'servidor' ? 'servidor' : 'este aparato'}</span>
                  <span className="ml-auto text-tenue">{mal ? `${v.fallosSeguidos} fallos` : `OK ${hace(v.t)}`}</span>
                </li>
              );
            })}
          </ul>
        </Caja>
      )}

      {favs.length > 0 && (
        <Caja titulo={`Favoritos (${favs.length})`}>
          <ul className="space-y-1">
            {favs.map(([id, m]) => (
              <li key={id} className="flex items-center gap-2 rounded-lg bg-panel2 p-1.5">
                <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => m.url && plat.abrir(m.url)}>
                  {m.foto && <img src={m.foto} alt="" className="size-9 rounded object-cover" loading="lazy" referrerPolicy="no-referrer" />}
                  <span className="min-w-0 flex-1 truncate">{m.titulo}</span>
                  {m.precio != null && <span className="shrink-0 font-bold">{euros(m.precio)}</span>}
                </button>
                <button aria-label="Quitar de favoritos" className="text-tenue hover:text-riesgo" onClick={() => void cambiar((e) => ({ ...e, marcas: { ...e.marcas, [id]: { ...m, e: 'ninguna', t: Date.now() } } }))}><X size={14} /></button>
              </li>
            ))}
          </ul>
        </Caja>
      )}

      <Caja titulo="Avisos" className="space-y-2">
        <label className="flex items-center gap-2"><input type="checkbox" checked={av.activos} onChange={(e) => setAv({ activos: e.target.checked })} /> Revisar y avisar automáticamente</label>
        <div className="flex flex-wrap items-center gap-2 text-tenue">
          <Moon size={14} /> Sin avisos de
          <input type="time" className={entrada} value={av.silencioDesde} onChange={(e) => setAv({ silencioDesde: e.target.value })} /> a
          <input type="time" className={entrada} value={av.silencioHasta} onChange={(e) => setAv({ silencioHasta: e.target.value })} />
          {av.activos && silencio && <span className="text-caro">(ahora en silencio)</span>}
        </div>
        <label className="flex items-center gap-2 text-tenue">Revisar cada
          <select className={entrada} value={av.cadenciaMin} onChange={(e) => setAv({ cadenciaMin: Number(e.target.value) })}>
            <option value={30}>30 min</option><option value={60}>1 hora</option><option value={120}>2 horas</option><option value={360}>6 horas</option>
          </select>
        </label>
        {plat.nombre.startsWith('Android') && <p className="text-xs text-tenue">En Android, para que no se pare: Ajustes del móvil → Apps → Chollómetro → Batería → «Sin restricciones».</p>}
        <p className="text-xs text-tenue">En silencio no se pierde nada: lo que salga entonces te lo aviso al terminar el silencio. Cada anuncio se avisa una sola vez.</p>
      </Caja>
    </div>
    </Pantalla>
  );
}

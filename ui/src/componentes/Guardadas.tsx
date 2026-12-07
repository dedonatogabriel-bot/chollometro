import { enSilencio } from '@chollometro/core';
import type { BusquedaGuardada, EstadoGuardadas } from '@chollometro/core';
import { Bell, BellOff, Moon, Play, Trash2, X } from 'lucide-react';
import { euros, hace, NOMBRE_FUENTE } from '../formato';
import type { Plataforma } from '../plataformas/tipos';

const entrada = 'rounded-lg border border-borde bg-panel2 px-2.5 py-1.5 text-sm outline-none focus:border-acento/60';

interface Props {
  estado: EstadoGuardadas;
  plat: Plataforma;
  cambiar: (f: (e: EstadoGuardadas) => EstadoGuardadas) => Promise<void>;
  actualizar: (id: string, c: Partial<BusquedaGuardada>) => Promise<void>;
  borrar: (id: string) => Promise<void>;
  onBuscar: (b: BusquedaGuardada) => void;
  onRevisar?: () => void;
  revisando: boolean;
  onCerrar: () => void;
}

export function Guardadas({ estado, plat, cambiar, actualizar, borrar, onBuscar, onRevisar, revisando, onCerrar }: Props) {
  const av = estado.avisos;
  const silencio = enSilencio(av, new Date());
  const setAv = (c: Partial<typeof av>) => void cambiar((e) => ({ ...e, avisos: { ...e.avisos, ...c }, avisosModificado: Date.now() }));
  return (
    <section className="mx-3 mb-2 max-h-[60vh] space-y-3 overflow-y-auto rounded-2xl border border-borde bg-panel p-3 text-sm md:mx-5">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 font-semibold">Búsquedas guardadas ({estado.busquedas.length})</h2>
        {onRevisar && estado.busquedas.length > 0 && (
          <button className={`${entrada} flex items-center gap-1.5`} disabled={revisando} onClick={onRevisar}><Play size={14} /> {revisando ? 'Revisando…' : 'Revisar ahora'}</button>
        )}
        <button aria-label="Cerrar" className="rounded-lg p-1 text-tenue hover:text-texto" onClick={onCerrar}><X size={18} /></button>
      </div>

      {estado.busquedas.length === 0 && <p className="text-tenue">Aún no tienes ninguna. Haz una búsqueda y pulsa «Guardar búsqueda»: la reviso sola cada hora y te aviso si sale un chollo.</p>}

      <ul className="space-y-2">
        {estado.busquedas.map((b) => (
          <li key={b.id} className="space-y-2 rounded-xl border border-borde bg-bg/40 p-2.5">
            <div className="flex items-center gap-2">
              <button className="min-w-0 flex-1 truncate text-left font-semibold hover:text-acento" onClick={() => onBuscar(b)} title="Buscar ahora">{b.nombre}</button>
              {(b.pendientes?.length ?? 0) > 0 && <span className="rounded-full bg-acento px-2 py-0.5 text-[11px] font-bold text-black">{b.pendientes!.length} nuevos</span>}
              <button aria-label={b.activa ? 'Pausar' : 'Activar'} className={`rounded-lg p-1.5 ${b.activa ? 'text-acento' : 'text-tenue'}`} onClick={() => void actualizar(b.id, { activa: !b.activa })}>{b.activa ? <Bell size={16} /> : <BellOff size={16} />}</button>
              <button aria-label="Borrar" className="rounded-lg p-1.5 text-tenue hover:text-malo" onClick={() => void borrar(b.id)}><Trash2 size={16} /></button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-tenue">
              <label className="flex items-center gap-1">Avisar si ≤
                <input className={`${entrada} w-20`} inputMode="numeric" placeholder="€" defaultValue={b.precioObjetivo ?? ''} onBlur={(e) => { const n = parseFloat(e.target.value.replace(',', '.')); void actualizar(b.id, { precioObjetivo: Number.isFinite(n) && n > 0 ? n : undefined }); }} /> €
              </label>
              <label className="flex items-center gap-1"><input type="checkbox" checked={b.avisarChollos} onChange={(e) => void actualizar(b.id, { avisarChollos: e.target.checked })} /> y cualquier chollo</label>
              <span className="ml-auto">{b.ultimaRevision ? `revisada ${hace(b.ultimaRevision)}` : 'sin revisar aún'}</span>
            </div>
            {b.ultimoError && <p className="rounded-lg bg-malo/10 p-1.5 text-xs text-malo">{(b.fallosSeguidos ?? 0) > 1 ? `Falla desde hace ${b.fallosSeguidos} revisiones: ` : ''}{b.ultimoError}</p>}
            {(b.pendientes?.length ?? 0) > 0 && (
              <ul className="space-y-1">
                {b.pendientes!.slice(-5).reverse().map((p) => (
                  <li key={p.id}><button className="flex w-full items-center gap-2 rounded-lg bg-panel2 p-1.5 text-left hover:bg-white/5" onClick={() => plat.abrir(p.url)}>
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

      <div className="space-y-2 border-t border-borde pt-3">
        <h3 className="font-semibold">Avisos</h3>
        <label className="flex items-center gap-2"><input type="checkbox" checked={av.activos} onChange={(e) => setAv({ activos: e.target.checked })} /> Revisar y avisar automáticamente</label>
        <div className="flex flex-wrap items-center gap-2 text-tenue">
          <Moon size={14} /> Sin avisos de
          <input type="time" className={entrada} value={av.silencioDesde} onChange={(e) => setAv({ silencioDesde: e.target.value })} /> a
          <input type="time" className={entrada} value={av.silencioHasta} onChange={(e) => setAv({ silencioHasta: e.target.value })} />
          {av.activos && silencio && <span className="text-amber-300">(ahora en silencio)</span>}
        </div>
        <label className="flex items-center gap-2 text-tenue">Revisar cada
          <select className={entrada} value={av.cadenciaMin} onChange={(e) => setAv({ cadenciaMin: Number(e.target.value) })}>
            <option value={30}>30 min</option><option value={60}>1 hora</option><option value={120}>2 horas</option><option value={360}>6 horas</option>
          </select>
        </label>
        {plat.nombre.startsWith('Android') && <p className="text-xs text-tenue">En Android, para que no se pare: Ajustes del móvil → Apps → Chollómetro → Batería → «Sin restricciones».</p>}
        <p className="text-xs text-tenue">En silencio no se pierde nada: lo que salga entonces te lo aviso al terminar el silencio. Cada anuncio se avisa una sola vez.</p>
      </div>
    </section>
  );
}

import { ubicacionDePostal, vaciarCache } from '@chollometro/core';
import type { AjustesSync } from '@chollometro/core';
import { Activity } from 'lucide-react';
import type { Ajustes as TAjustes } from '../ajustes';
import type { Tema } from '../tema';
import { hace } from '../formato';
import { entrada } from './Filtros';
import { Caja, Pantalla } from './Pantalla';
import { Segmentado } from './Segmentado';

interface Props {
  aj: TAjustes;
  onAj: (c: Partial<TAjustes>) => void;
  sync: AjustesSync;
  sincronizando: boolean;
  onToken: (t: string) => void;
  onSincronizar: () => void;
  escritorio: boolean;
  onFuentes: () => void;
}

export function Ajustes({ aj, onAj, sync, sincronizando, onToken, onSincronizar, escritorio, onFuentes }: Props) {
  return (
    <Pantalla titulo="Ajustes">
      <div className="grid gap-4">
        <Caja titulo="Tema">
          <Segmentado<Tema> etiqueta="Tema" opciones={[['sistema', 'Sistema'], ['dia', 'Día'], ['noche', 'Noche']]} valor={aj.tema} onCambiar={(tema) => onAj({ tema })} />
        </Caja>

        {!escritorio && (
          <Caja titulo="Fuentes">
            <button className={`${entrada} flex w-full items-center gap-2 text-left`} onClick={onFuentes}><Activity size={18} /> Estado de las fuentes</button>
          </Caja>
        )}

        <Caja titulo="Mi zona">
          <p className="mb-2 text-[13px] text-tenue">
            Wallapop busca dentro del radio; si no hay nada, enseña lo del resto de España con envío.{' '}
            {ubicacionDePostal(aj.cp) ? `Zona: ${ubicacionDePostal(aj.cp)!.nombre}.` : 'Código postal no reconocido.'} Las demás fuentes no dicen la distancia: sus anuncios se mantienen.
          </p>
          <div className="flex gap-2">
            <input className={`${entrada} w-28`} inputMode="numeric" maxLength={5} aria-label="Código postal" placeholder="15002" value={aj.cp} onChange={(e) => onAj({ cp: e.target.value.replace(/\D/g, '') })} />
            <select className={`${entrada} flex-1`} aria-label="Radio" value={aj.radioKm} onChange={(e) => onAj({ radioKm: Number(e.target.value) })}>
              {[10, 25, 50, 100, 200, 500].map((k) => <option key={k} value={k}>{k} km</option>)}
            </select>
          </div>
          <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-[14px] font-medium">
            <input type="checkbox" checked={aj.soloCerca} onChange={(e) => onAj({ soloCerca: e.target.checked })} className="size-4" /> Ocultar lo que está más lejos del radio
          </label>
        </Caja>

        <Caja titulo="Claves de eBay">
          <p className="mb-2 text-[13px] text-tenue">Se guardan solo en este dispositivo. Nunca las pegues en un chat.</p>
          <div className="grid gap-2">
            <input className={`${entrada} w-full`} placeholder="App ID / Client ID (producción)" value={aj.ebayClientId} onChange={(e) => onAj({ ebayClientId: e.target.value.trim() })} autoComplete="off" spellCheck={false} />
            <input className={`${entrada} w-full`} type="password" placeholder="Cert ID / Client Secret (producción)" value={aj.ebayClientSecret} onChange={(e) => onAj({ ebayClientSecret: e.target.value.trim() })} autoComplete="off" />
          </div>
        </Caja>

        <Caja titulo="Sincronización entre aparatos">
          <p className="mb-2 text-[13px] text-tenue">Token de GitHub (Contents: lectura y escritura solo sobre <code>chollometro-datos</code>). Se guarda solo en este dispositivo; pégalo en cada aparato.</p>
          <div className="flex gap-2">
            <input className={`${entrada} min-w-0 flex-1`} type="password" placeholder="github_pat_…" defaultValue={sync.token} onBlur={(e) => { if (e.target.value.trim() !== sync.token) onToken(e.target.value); }} autoComplete="off" spellCheck={false} />
            <button className={entrada} disabled={!sync.token || sincronizando} onClick={onSincronizar}>{sincronizando ? 'Sincronizando…' : 'Sincronizar'}</button>
          </div>
          {sync.token && (sync.error ? <p className="mt-2 text-[13px] text-riesgo">{sync.error}</p> : sync.ultimaSync ? <p className="mt-2 text-[13px] text-chollo">Sincronizado {hace(sync.ultimaSync)}</p> : null)}
        </Caja>

        <Caja titulo="Caché">
          <button className={entrada} onClick={() => vaciarCache()}>Vaciar caché de búsquedas</button>
        </Caja>
      </div>
    </Pantalla>
  );
}

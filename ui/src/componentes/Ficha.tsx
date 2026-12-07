import type { Anuncio } from '@chollometro/core';
import { costeTotal, euros, hace, NOMBRE_ESTADO } from '../formato';

export function Ficha({ a, refMin, onVolver, onAbrir }: { a: Anuncio; refMin?: number; onVolver: () => void; onAbrir: () => void }) {
  const total = costeTotal(a);
  return (
    <section className="min-h-0 flex-1 overflow-y-auto p-4">
      <button className="mb-3 text-sm text-orange-600 md:hidden" onClick={onVolver}>
        ← Volver a la lista
      </button>
      {a.fotos.length > 0 && (
        <div className="mb-3 flex gap-2 overflow-x-auto">
          {a.fotos.slice(0, 8).map((f) => (
            <img key={f} src={f} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-56 rounded-lg bg-zinc-200 object-cover" />
          ))}
        </div>
      )}
      <h2 className="text-lg font-semibold">{a.titulo}</h2>
      <p className="mt-1 text-2xl font-bold">{euros(a.precio)}</p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {a.envio != null && <><dt className="text-zinc-500">Envío</dt><dd>{euros(a.envio)}</dd></>}
        {a.comision != null && <><dt className="text-zinc-500">Protección del comprador</dt><dd>{euros(a.comision)}</dd></>}
        {total !== a.precio && <><dt className="text-zinc-500">Total aprox.</dt><dd className="font-semibold">{euros(total)}</dd></>}
        {refMin != null && <><dt className="text-zinc-500">Reacondicionado (Back Market)</dt><dd>desde {euros(refMin)}</dd></>}
        {NOMBRE_ESTADO[a.estado] && <><dt className="text-zinc-500">Estado</dt><dd>{a.estadoTexto ?? NOMBRE_ESTADO[a.estado]}</dd></>}
        {a.ubicacion && <><dt className="text-zinc-500">Ubicación</dt><dd>{a.ubicacion}{a.distanciaKm != null ? ` · ${a.distanciaKm.toFixed(1)} km` : ''}</dd></>}
        {a.aceptaEnvio != null && <><dt className="text-zinc-500">Envío</dt><dd>{a.aceptaEnvio ? 'Sí' : 'Solo en mano'}</dd></>}
        {a.publicado && <><dt className="text-zinc-500">Publicado</dt><dd>{hace(a.publicado)}</dd></>}
        {a.vendedor?.valoracion != null && <><dt className="text-zinc-500">Vendedor</dt><dd>{a.vendedor.valoracion.toFixed(1)} ★{a.vendedor.numValoraciones ? ` (${a.vendedor.numValoraciones})` : ''}</dd></>}
        {a.vendedor?.profesional && <><dt className="text-zinc-500">Tipo</dt><dd>Profesional</dd></>}
        <dt className="text-zinc-500">Fuente</dt><dd>{a.fuente}</dd>
      </dl>
      {a.descripcion && <p className="mt-3 whitespace-pre-line text-sm text-zinc-700 dark:text-zinc-300">{a.descripcion}</p>}
      <button className="mt-4 rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white" onClick={onAbrir}>
        Abrir el anuncio
      </button>
      <p className="mt-2 text-xs text-zinc-500">La puntuación y los consejos de negociación llegan en la Fase 2.</p>
    </section>
  );
}

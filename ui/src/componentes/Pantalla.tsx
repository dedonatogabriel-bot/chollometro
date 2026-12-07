import type { ReactNode } from 'react';

/** Contenedor de las pantallas completas (Guardadas, Favoritos, Fuentes, Ajustes). */
export function Pantalla({ titulo, acciones, children }: { titulo: string; acciones?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-[920px] px-4 pb-8 pt-5 md:px-8">
        <div className="mb-5 flex items-center gap-3">
          <h1 className="ancho flex-1 text-[28px] font-extrabold leading-tight">{titulo}</h1>
          {acciones}
        </div>
        {children}
      </div>
    </div>
  );
}

export function Caja({ titulo, children, className = '' }: { titulo?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[14px] border border-borde bg-panel p-4 ${className}`}>
      {titulo && <h2 className="mb-2 text-[15px] font-bold">{titulo}</h2>}
      {children}
    </section>
  );
}

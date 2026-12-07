/** Grupo de opciones tipo pestañas: una activa, 3 px de margen interior, altura de 36 px. */
export function Segmentado<T extends string>({ opciones, valor, onCambiar, etiqueta, className = '' }: { opciones: [T, string][]; valor: T; onCambiar: (v: T) => void; etiqueta: string; className?: string }) {
  return (
    <div role="group" aria-label={etiqueta} className={`inline-flex gap-0.5 rounded-[10px] bg-panel2 p-[3px] ${className}`}>
      {opciones.map(([k, t]) => (
        <button key={k} type="button" aria-pressed={valor === k} onClick={() => onCambiar(k)} className={`h-9 whitespace-nowrap rounded-lg px-3 text-[13px] font-[650] transition ${valor === k ? 'bg-panel text-texto' : 'text-tenue hover:text-texto'}`}>{t}</button>
      ))}
    </div>
  );
}

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCapaAtras } from '../atras';

/**
 * Hoja sobre Radix Dialog: inferior en móvil (radio 22 px) o lateral derecha en PC.
 * Se anima 250 ms y respeta prefers-reduced-motion (ver estilo.css).
 */
export function Hoja({ abierta, onCerrar, titulo, lado = 'abajo', ancho = 480, children }: { abierta: boolean; onCerrar: () => void; titulo: string; lado?: 'abajo' | 'derecha'; ancho?: number; children: ReactNode }) {
  useCapaAtras(abierta, onCerrar);
  return (
    <Dialog.Root open={abierta} onOpenChange={(o) => !o && onCerrar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="hoja-velo fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className={`fixed z-50 flex flex-col bg-panel text-texto outline-none ${lado === 'abajo' ? 'hoja-abajo inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[22px] border-t border-borde' : 'hoja-derecha inset-y-0 right-0 max-w-full border-l border-borde'}`}
          style={lado === 'derecha' ? { width: ancho } : undefined}
        >
          <div className="flex items-center gap-2 px-5 pb-2 pt-4">
            {lado === 'abajo' && <span className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded bg-borde" />}
            <Dialog.Title className="ancho flex-1 text-[20px] font-extrabold">{titulo}</Dialog.Title>
            <Dialog.Close aria-label="Cerrar" className="grid size-11 place-items-center rounded-[10px] text-tenue hover:bg-panel2"><X size={20} /></Dialog.Close>
          </div>
          <div className="pie-seguro min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

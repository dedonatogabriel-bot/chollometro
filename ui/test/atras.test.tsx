import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { atras, capasAbiertas, useCapaAtras } from '../src/atras';

describe('Atrás', () => {
  it('cierra primero la capa de más arriba y solo sale cuando no queda ninguna', () => {
    const ficha = vi.fn();
    const hoja = vi.fn();
    const a = renderHook(() => useCapaAtras(true, ficha));
    const b = renderHook(() => useCapaAtras(true, hoja));
    expect(capasAbiertas()).toBe(2);
    expect(atras()).toBe(true);
    expect(hoja).toHaveBeenCalledTimes(1);
    expect(ficha).not.toHaveBeenCalled();
    b.unmount(); // la hoja se cierra de verdad
    expect(atras()).toBe(true);
    expect(ficha).toHaveBeenCalledTimes(1);
    a.unmount();
    expect(atras()).toBe(false); // sin capas: la app puede salir
  });

  it('una capa que se cierra por otro camino deja de contar', () => {
    const f = vi.fn();
    const { rerender, unmount } = renderHook(({ on }) => useCapaAtras(on, f), { initialProps: { on: true } });
    rerender({ on: false });
    expect(atras()).toBe(false);
    expect(f).not.toHaveBeenCalled();
    unmount();
  });
});

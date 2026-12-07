import { estadoVacio, nuevaBusqueda } from '@chollometro/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Guardadas } from '../src/componentes/Guardadas';

const plat = { nombre: 'Android · x', abrir: vi.fn() } as never;

describe('panel de guardadas', () => {
  it('muestra nuevos, permite borrar y cambiar el silencio', () => {
    const b = { ...nuevaBusqueda({ consulta: 'iphone 13', precioObjetivo: 250 }), pendientes: [{ id: 'x', titulo: 'iPhone 13 128GB', coste: 240, nota: 88, fuente: 'wallapop' as const, url: 'https://x', etiqueta: 'chollo' as const, desde: 1 }] };
    const e = { ...estadoVacio(), busquedas: [b] };
    const cambiar = vi.fn(async () => {});
    const borrar = vi.fn(async () => {});
    render(<Guardadas estado={e} plat={plat} cambiar={cambiar} actualizar={vi.fn(async () => {})} borrar={borrar} onBuscar={vi.fn()} revisando={false} onCerrar={vi.fn()} />);
    expect(screen.getByText('1 nuevos')).toBeTruthy();
    expect(screen.getByText('iPhone 13 128GB')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Borrar'));
    expect(borrar).toHaveBeenCalledWith(b.id);
    fireEvent.change(screen.getAllByDisplayValue('23:00')[0]!, { target: { value: '22:00' } });
    expect(cambiar).toHaveBeenCalled();
    expect(screen.getByText(/Batería/)).toBeTruthy();
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { vaciarCache } from '@chollometro/core';
import { App } from '../src/App';

const fx = (n: string) => readFileSync(join(__dirname, '../../core/test/fixtures', n), 'utf8');

beforeEach(() => {
  vaciarCache();
  localStorage.clear();
  localStorage.setItem('chollometro.ajustes.v1', JSON.stringify({ cp: '28001' })); // los anuncios de prueba están en Madrid
  // Wallapop y Vinted responden; el resto da 403 (como desde un servidor).
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const u = String(url);
      const ok = (body: string, ct = 'text/html') => new Response(body, { status: 200, headers: { 'content-type': ct } });
      if (u.includes('api.wallapop.com')) return ok(fx('wallapop.json'), 'application/json');
      if (u.includes('vinted.es')) return ok(fx('vinted.html'));
      if (u.includes('api.github.com')) return ok('[]', 'application/json');
      return new Response('no', { status: 403 });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('busca, analiza y muestra los anuncios de las fuentes que responden y marca las que fallan', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(await screen.findByPlaceholderText(/qué chollo buscas/i), 'iphone 13');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => expect(screen.getAllByText('iPhone 13 128GB').length).toBeGreaterThan(0));
    expect(screen.getAllByText('iphone 13 128gb perfecto estado 86%').length).toBeGreaterThan(0);
    // la funda no es el producto: se descarta del análisis
    expect(screen.queryByText('Funda iPhone 13')).toBeNull();
    // cada tarjeta lleva su puntuación
    expect(screen.getAllByRole('img', { name: /Puntuación \d+ sobre 100/ }).length).toBeGreaterThanOrEqual(2);
    // las fuentes que fallan salen marcadas
    await waitFor(() => expect(screen.getAllByText('✘').length).toBeGreaterThan(0));
  });

  it('muestra la distancia de los anuncios de Wallapop y oculta los que están fuera del radio', async () => {
    const buscar = async () => {
      const user = userEvent.setup();
      render(<App />);
      await user.type(await screen.findByPlaceholderText(/qué chollo buscas/i), 'iphone 13');
      await user.click(screen.getByRole('button', { name: 'Buscar' }));
      await waitFor(() => expect(screen.getAllByText('iphone 13 128gb perfecto estado 86%').length).toBeGreaterThan(0));
    };
    await buscar();
    await waitFor(() => expect(screen.getAllByText('3.1 km').length).toBeGreaterThan(0));
    cleanup();
    localStorage.setItem('chollometro.ajustes.v1', JSON.stringify({ cp: '15002' }));
    await buscar();
    await waitFor(() => expect(screen.getAllByText('✘').length).toBeGreaterThan(0));
    expect(screen.queryByText('iPhone 13 128GB')).toBeNull();
  });

  it('si Wallapop no tiene nada en el radio, enseña los de fuera con envío y lo avisa', async () => {
    localStorage.setItem('chollometro.ajustes.v1', JSON.stringify({ cp: '15002' }));
    const base = globalThis.fetch;
    vi.stubGlobal('fetch', vi.fn(async (url: string) =>
      String(url).includes('distance_in_km') ? new Response('{"data":{"section":{"payload":{"items":[]}}}}', { status: 200 }) : base(url)));
    const user = userEvent.setup();
    render(<App />);
    await user.type(await screen.findByPlaceholderText(/qué chollo buscas/i), 'iphone 13');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => expect(screen.getAllByText('iPhone 13 128GB').length).toBeGreaterThan(0));
    expect(screen.getByText(/no tiene nada a menos de 50 km de 15002/)).toBeTruthy();
  });

  it('al pulsar un anuncio abre la ficha con veredicto, desglose y negociación', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(await screen.findByPlaceholderText(/qué chollo buscas/i), 'iphone 13');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => expect(screen.getAllByText('iPhone 13 128GB').length).toBeGreaterThan(0));
    await user.click(screen.getAllByText('iPhone 13 128GB')[0]!);
    expect(await screen.findByText(/Cómo se calcula la nota/)).toBeTruthy();
    expect(screen.getByText(/Veredicto/)).toBeTruthy();
    expect(screen.getByText('Negociación')).toBeTruthy();
    expect(screen.getByText(/Abrir el anuncio en/)).toBeTruthy();
  });

  it('la ficha deja el botón de abrir en un pie fijo fuera del scroll y sube la descripción bajo el veredicto', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(await screen.findByPlaceholderText(/qué chollo buscas/i), 'iphone 13');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => expect(screen.getAllByText('iPhone 13 128GB').length).toBeGreaterThan(0));
    await user.click(screen.getAllByText('iPhone 13 128GB')[0]!);
    await screen.findByText(/Cómo se calcula la nota/);
    const abrir = screen.getByRole('button', { name: /Abrir el anuncio en/ });
    const pie = abrir.closest('[data-pie-ficha]')!;
    expect(pie).toBeTruthy();
    // el pie es hermano del área con scroll, no está dentro: siempre visible
    expect(pie.closest('[data-ficha-scroll]')).toBeNull();
    expect(pie.className).not.toMatch(/\bfixed\b/);
    expect(screen.getByText('Batería 90%')).toBeTruthy();
    const desc = screen.getByText('Descripción');
    {
      const veredicto = screen.getByText(/Veredicto/);
      const datos = screen.getByText('Datos del anuncio');
      expect(veredicto.compareDocumentPosition(desc) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(desc.compareDocumentPosition(datos) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      const favor = screen.queryByText('A favor') ?? screen.queryByText('Ojo con');
      if (favor) expect(desc.compareDocumentPosition(favor) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });
});

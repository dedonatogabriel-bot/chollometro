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
});

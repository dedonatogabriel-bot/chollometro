import { describe, expect, it } from 'vitest';
import { distanciaKm, ubicacionDePostal } from '../src/util/geo';

describe('geo', () => {
  it('A Coruña 15002 se resuelve', () => {
    const u = ubicacionDePostal('15002')!;
    expect(u.nombre).toContain('A Coruña');
    expect(distanciaKm(u, { lat: 43.3623, lon: -8.4115 })).toBeLessThan(3);
  });
  it('CP desconocido cae a la capital de provincia; inválido da undefined', () => {
    expect(ubicacionDePostal('36201')?.nombre).toBe('Pontevedra');
    expect(ubicacionDePostal('abc')).toBeUndefined();
    expect(ubicacionDePostal('99999')).toBeUndefined();
  });
  it('A Coruña–Madrid ≈ 510 km', () => {
    const d = distanciaKm({ lat: 43.3623, lon: -8.4115 }, { lat: 40.4168, lon: -3.7038 });
    expect(d).toBeGreaterThan(500);
    expect(d).toBeLessThan(520);
  });
});

import type { Fuente, FuenteId } from '../tipos';
import { backmarket } from './backmarket';
import { ebay } from './ebay';
import { milanuncios } from './milanuncios';
import { todocoleccion } from './todocoleccion';
import { vinted } from './vinted';
import { wallapop } from './wallapop';

export const FUENTES: Fuente[] = [wallapop, vinted, milanuncios, ebay, todocoleccion, backmarket];

export function fuente(id: FuenteId): Fuente {
  const f = FUENTES.find((x) => x.id === id);
  if (!f) throw new Error(`Fuente desconocida: ${id}`);
  return f;
}

export { backmarket, ebay, milanuncios, todocoleccion, vinted, wallapop };
export { parseBackmarket } from './backmarket';
export { parseEbay } from './ebay';
export { parseMilanuncios } from './milanuncios';
export { parseTodocoleccion } from './todocoleccion';
export { parseVinted, flightDeHtml } from './vinted';
export { parseWallapop } from './wallapop';

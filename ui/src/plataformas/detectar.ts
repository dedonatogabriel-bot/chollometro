import type { Plataforma } from './tipos';

export async function detectarPlataforma(): Promise<Plataforma> {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform(): boolean } }).Capacitor;
  if (cap?.isNativePlatform()) return (await import('./android')).android;
  if (typeof chrome !== 'undefined' && chrome.runtime?.id) return (await import('./extension')).extension;
  return (await import('./web')).web;
}

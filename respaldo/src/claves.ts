/**
 * Claves de eBay desde el entorno (secretos de GitHub Actions).
 * Nombres principales: EBAY_APP_ID (App ID / Client ID) y EBAY_CERT_ID (Cert ID / Client Secret).
 * También acepta los nombres antiguos EBAY_CLIENT_ID y EBAY_CLIENT_SECRET.
 */
export function clavesEbayEntorno(env: NodeJS.ProcessEnv = process.env): { ebayClientId?: string; ebayClientSecret?: string } {
  const id = (env.EBAY_APP_ID || env.EBAY_CLIENT_ID || '').trim();
  const secreto = (env.EBAY_CERT_ID || env.EBAY_CLIENT_SECRET || '').trim();
  return { ebayClientId: id || undefined, ebayClientSecret: secreto || undefined };
}

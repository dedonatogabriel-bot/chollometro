/** Listas de palabras configurables. Se comparan sobre texto normalizado (minúsculas, sin tildes). */

export interface ListasPalabras {
  /** El anuncio NO es el producto (accesorio, búsqueda, cambio…): se descarta. */
  descartar: string[];
  /** Trampas o problemas graves: bandera de riesgo. */
  trampa: string[];
  positivas: string[];
  negativas: string[];
  /** Formas de pago poco seguras. */
  pagoRiesgo: string[];
}

export const LISTAS_POR_DEFECTO: ListasPalabras = {
  descartar: [
    'funda', 'fundas', 'carcasa', 'protector de pantalla', 'cristal templado', 'caja vacia', 'solo caja', 'solo la caja',
    'busco', 'compro', 'cambio por', 'cambio x', 'permuto', 'solo cargador', 'cargador solo', 'solo el cargador', 'solo cable',
    'para piezas', 'solo piezas', 'despiece', 'repuesto', 'repuestos', 'pantalla de repuesto', 'bateria compatible', 'soporte para',
    'manual de', 'libro', 'pegatina', 'skin', 'correa', 'alquiler', 'se alquila',
  ],
  trampa: [
    'bloqueado', 'bloqueo', 'icloud', 'cuenta de icloud', 'blacklist', 'lista negra', 'imei', 'replica', 'copia', 'clon', 'falso',
    'no funciona', 'no enciende', 'no carga', 'averiado', 'estropeado', 'placa base', 'para piezas', 'solo piezas', 'sin placa',
    'liberar', 'operador', 'financiado', 'vodafone bloqueado', 'robado',
  ],
  positivas: [
    'precintado', 'sin abrir', 'sin estrenar', 'factura', 'garantia', 'impecable', 'perfecto estado', 'como nuevo', 'sin usar',
    'a estrenar', 'sin ningun aranazo', 'sin aranazos', 'caja original', 'bateria 100',
  ],
  negativas: [
    'rayado', 'aranazo', 'aranazos', 'golpe', 'golpes', 'roto', 'rota', 'grieta', 'cristal roto', 'pantalla rota', 'bateria baja',
    'mala bateria', 'desgastado', 'defecto', 'detalle', 'marcas de uso', 'sin garantia', 'tocado', 'abollado', 'quemado',
  ],
  pagoRiesgo: ['bizum', 'transferencia', 'whatsapp', 'telegram', 'paypal amigos', 'paypal familiares', 'fuera de la plataforma', 'contactame por', 'mi correo', 'mi email'],
};

/** true si alguna palabra/frase aparece como palabra completa en el texto normalizado. */
export function contiene(texto: string, palabras: string[]): string | undefined {
  for (const p of palabras) {
    const re = new RegExp(`(^|[^a-z0-9ñ])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9ñ]|$)`);
    if (re.test(texto)) return p;
  }
  return undefined;
}

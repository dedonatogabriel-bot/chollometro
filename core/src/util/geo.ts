/** Geografía mínima sin red: distancia entre dos puntos y coordenadas aproximadas a partir de un código postal. */

export interface Punto {
  lat: number;
  lon: number;
}

export interface UbicacionPostal extends Punto {
  /** Nombre legible: ciudad si se conoce, si no la capital de la provincia. */
  nombre: string;
}

/** Distancia en línea recta (km) por la fórmula de haversine. */
export function distanciaKm(a: Punto, b: Punto): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Capital de cada provincia, por los dos primeros dígitos del código postal. */
const PROVINCIAS: Record<string, [string, number, number]> = {
  '01': ['Vitoria-Gasteiz', 42.8467, -2.6727], '02': ['Albacete', 38.9943, -1.8585], '03': ['Alicante', 38.3452, -0.4810],
  '04': ['Almería', 36.8340, -2.4637], '05': ['Ávila', 40.6564, -4.7003], '06': ['Badajoz', 38.8794, -6.9707],
  '07': ['Palma', 39.5696, 2.6502], '08': ['Barcelona', 41.3874, 2.1686], '09': ['Burgos', 42.3439, -3.6969],
  '10': ['Cáceres', 39.4765, -6.3722], '11': ['Cádiz', 36.5271, -6.2886], '12': ['Castellón', 39.9864, -0.0513],
  '13': ['Ciudad Real', 38.9848, -3.9274], '14': ['Córdoba', 37.8882, -4.7794], '15': ['A Coruña', 43.3623, -8.4115],
  '16': ['Cuenca', 40.0704, -2.1374], '17': ['Girona', 41.9794, 2.8214], '18': ['Granada', 37.1773, -3.5986],
  '19': ['Guadalajara', 40.6337, -3.1669], '20': ['San Sebastián', 43.3183, -1.9812], '21': ['Huelva', 37.2614, -6.9447],
  '22': ['Huesca', 42.1401, -0.4089], '23': ['Jaén', 37.7796, -3.7849], '24': ['León', 42.5987, -5.5671],
  '25': ['Lleida', 41.6176, 0.6200], '26': ['Logroño', 42.4627, -2.4449], '27': ['Lugo', 43.0097, -7.5568],
  '28': ['Madrid', 40.4168, -3.7038], '29': ['Málaga', 36.7213, -4.4214], '30': ['Murcia', 37.9922, -1.1307],
  '31': ['Pamplona', 42.8125, -1.6458], '32': ['Ourense', 42.3358, -7.8639], '33': ['Oviedo', 43.3614, -5.8494],
  '34': ['Palencia', 42.0096, -4.5288], '35': ['Las Palmas', 28.1235, -15.4363], '36': ['Pontevedra', 42.4310, -8.6444],
  '37': ['Salamanca', 40.9701, -5.6635], '38': ['Santa Cruz de Tenerife', 28.4636, -16.2518], '39': ['Santander', 43.4623, -3.8100],
  '40': ['Segovia', 40.9429, -4.1088], '41': ['Sevilla', 37.3891, -5.9845], '42': ['Soria', 41.7664, -2.4790],
  '43': ['Tarragona', 41.1189, 1.2445], '44': ['Teruel', 40.3456, -1.1065], '45': ['Toledo', 39.8628, -4.0273],
  '46': ['Valencia', 39.4699, -0.3763], '47': ['Valladolid', 41.6523, -4.7245], '48': ['Bilbao', 43.2630, -2.9350],
  '49': ['Zamora', 41.5035, -5.7440], '50': ['Zaragoza', 41.6488, -0.8891], '51': ['Ceuta', 35.8894, -5.3213],
  '52': ['Melilla', 35.2923, -2.9381],
};

/** Zonas más finas que la capital de provincia (CP completo). Se pueden ir ampliando. */
const CP_CONCRETOS: Record<string, [string, number, number]> = {
  '15002': ['A Coruña (Ciudad Vieja)', 43.3715, -8.3990],
};

/** Coordenadas aproximadas del código postal: exactas si lo conocemos, si no la capital de su provincia. */
export function ubicacionDePostal(cp: string): UbicacionPostal | undefined {
  const limpio = cp.trim();
  if (!/^\d{5}$/.test(limpio)) return undefined;
  const f = CP_CONCRETOS[limpio] ?? PROVINCIAS[limpio.slice(0, 2)];
  return f ? { nombre: f[0], lat: f[1], lon: f[2] } : undefined;
}

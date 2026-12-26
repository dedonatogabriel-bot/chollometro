// Tipos compartidos por todo Chollómetro. Sin dependencias de plataforma.

export type FuenteId =
  | 'wallapop'
  | 'vinted'
  | 'milanuncios'
  | 'ebay'
  | 'todocoleccion'
  | 'backmarket';

/** Desde dónde puede ejecutarse un adaptador. */
export type Entorno = 'dispositivo' | 'servidor';

/** Cómo se obtienen los datos: petición HTTP directa o cargando la página en un navegador oculto. */
export type Metodo = 'http' | 'navegador';

export interface PeticionHttp {
  url: string;
  method?: 'GET' | 'POST' | 'PUT';
  headers?: Record<string, string>;
  body?: string;
  /** Milisegundos antes de abortar. */
  timeoutMs?: number;
}

export interface RespuestaHttp {
  status: number;
  headers: Record<string, string>;
  /** Cuerpo siempre como texto; el adaptador decide si es JSON o HTML. */
  body: string;
  /** URL final tras redirecciones, si la plataforma la conoce. */
  url?: string;
}

/** Función HTTP inyectada: CapacitorHttp en Android, fetch del service worker en la extensión, fetch de Node en Actions. */
export type HttpFn = (p: PeticionHttp) => Promise<RespuestaHttp>;

/**
 * Carga una URL en un navegador real oculto (WebView en Android, pestaña en segundo plano en la extensión)
 * y devuelve el HTML ya renderizado. Solo existe en dispositivos.
 */
export type NavegadorFn = (p: { url: string; timeoutMs?: number; esperaMs?: number }) => Promise<{ html: string; url: string }>;

export interface Contexto {
  http: HttpFn;
  navegador?: NavegadorFn;
  /** Claves que el usuario pega en la app o que vienen de secretos de GitHub. */
  claves?: { ebayClientId?: string; ebayClientSecret?: string };
  ahora?: () => number;
}

export interface Filtros {
  precioMin?: number;
  precioMax?: number;
  /** Ubicación para búsquedas cercanas. */
  lat?: number;
  lon?: number;
  radioKm?: number;
  /** Si dentro del radio no hay nada, buscar en toda España lo que admite envío (solo en búsquedas al momento). */
  ampliarSiVacio?: boolean;
  orden?: 'relevancia' | 'recientes' | 'precio_asc' | 'precio_desc';
}

export type EstadoProducto = 'nuevo' | 'como_nuevo' | 'muy_bueno' | 'bueno' | 'aceptable' | 'para_piezas' | 'desconocido';

export interface Vendedor {
  id?: string;
  nombre?: string;
  valoracion?: number; // 0-5
  numValoraciones?: number;
  ventas?: number;
  antiguedadDias?: number;
  verificado?: boolean;
  profesional?: boolean;
}

export interface Anuncio {
  /** Único global: `${fuente}:${idFuente}`. */
  id: string;
  fuente: FuenteId;
  idFuente: string;
  titulo: string;
  descripcion?: string;
  /** Euros. */
  precio: number;
  /** Coste de envío estimado en euros, si se conoce. */
  envio?: number;
  /** Comisión de protección de la plataforma (p. ej. Vinted), si se conoce. */
  comision?: number;
  ubicacion?: string;
  distanciaKm?: number;
  aceptaEnvio?: boolean;
  estado: EstadoProducto;
  /** Texto original del estado en la plataforma. */
  estadoTexto?: string;
  fotos: string[];
  vendedor?: Vendedor;
  /** Epoch ms. */
  publicado?: number;
  actualizado?: number;
  url: string;
  reservado?: boolean;
  vendido?: boolean;
  /** Si el anuncio es de referencia (p. ej. reacondicionado de Back Market o nuevo de eBay). */
  referencia?: 'reacondicionado' | 'nuevo';
}

export interface ResultadoFuente {
  fuente: FuenteId;
  metodo: Metodo;
  ok: boolean;
  status?: number;
  ms: number;
  anuncios: Anuncio[];
  error?: string;
  /** No había nada dentro del radio: estos anuncios son de fuera de la zona y admiten envío. */
  ampliada?: boolean;
  /** Total que dice la plataforma, si lo dice. */
  total?: number;
}

export interface Fuente {
  id: FuenteId;
  nombre: string;
  /** Entornos donde funciona (según la Fase 0). */
  entornos: Entorno[];
  /** Métodos que implementa, en orden de preferencia. */
  metodos: Metodo[];
  buscar(consulta: string, filtros: Filtros, ctx: Contexto, metodo?: Metodo): Promise<ResultadoFuente>;
  /** Completa un anuncio con lo que la lista no trae (todas las fotos, descripción). Se pide al abrir la ficha. */
  detalle?(anuncio: Anuncio, ctx: Contexto): Promise<DetalleAnuncio>;
}

export interface DetalleAnuncio {
  fotos?: string[];
  descripcion?: string;
}

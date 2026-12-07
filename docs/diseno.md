# Encargo de diseño · Chollómetro

## Qué es
App personal para encontrar chollos de segunda mano. Busca a la vez en Wallapop, Vinted, Milanuncios, eBay, Todocolección y Back Market,
junta los anuncios y los puntúa con reglas fijas (sin IA) de 0 a 100. Las búsquedas guardadas se revisan cada hora y avisan por notificación.
Una sola persona la usa, en su móvil Android (app) y en su PC (extensión de Chrome/Edge a página completa). Misma interfaz en los dos.

## Lo que la interfaz debe conseguir
1. **Decidir «sí o no» en segundos.** La nota (0–100), la etiqueta (Chollo / Buen precio / Normal / Caro) y el veredicto en una frase.
2. **Mucha información sin agobiar:** precio y coste total (con envío o protección), % frente a la mediana, estado, batería, ubicación, antigüedad, banderas de riesgo (trampa, pago fuera de la plataforma, precio absurdo) y chips.
3. **Contexto de mercado:** nube de precios (percentiles P10–P90 con el anuncio marcado), mediana, cuántos chollos, referencia de reacondicionado.
4. **Negociación:** oferta sugerida con suelo razonable y mensaje listo para copiar.
5. **Rapidez percibida:** las fuentes aparecen según responden; esqueletos de carga; cada fuente muestra tiempo y estado (OK, sin claves, falla, pausada por verificación).
6. **Búsquedas guardadas** con precio objetivo, insignia de nuevos, gráfica de evolución del precio, salud de las fuentes y ajustes de avisos.
7. **Favoritos, descartados y vistos** (sincronizados entre aparatos).

## Rediseño aplicado (rama `rediseno`, referencia en `docs/rediseno/`)
La interfaz se rehízo siguiendo `docs/rediseno/referencia.html`: tema día/noche (por defecto día, ajustable en Ajustes), fuente Archivo variable local, nota cuadrada con sistema de niveles (chollo en lima), regla de mercado en cada fila, ficha con veredicto/«A favor»/«Ojo con», hojas laterales/inferiores, Tabla y Comparar (hasta 3) en PC, atajos de teclado (`/ ↑ ↓ Enter F X Esc`), gestos en móvil (deslizar para descartar o guardar, con «Deshacer» 5 s), historial del navegador y botón «atrás» de Android.

| Pantalla | PC (1440×900) | Móvil (390×844) |
|---|---|---|
| Resultados día | `pc-lista-dia.png` | `movil-lista-dia.png` |
| Resultados noche | `pc-lista-noche.png` | `movil-lista-noche.png` |
| Ficha día | `pc-ficha-dia.png` | `movil-ficha-dia.png` |
| Ficha noche | `pc-ficha-noche.png` | `movil-ficha-noche.png` |

## Qué no gusta ahora (de Gabi y de revisar las capturas)
- «Demasiado básico»: falta sensación premium, jerarquía y personalidad.
- Usabilidad floja: demasiados iconos sueltos en la cabecera, paneles que empujan el contenido hacia abajo (guardadas, fuentes, ajustes) en vez de abrirse como hoja o lateral.
- Información plana: cuesta distinguir de un vistazo lo importante (nota, veredicto, riesgo).
- En móvil la lista y la ficha deberían sentirse como una app nativa (hoja inferior, gestos, barra de navegación).
- [Gabi: añade aquí tus 3–4 quejas concretas y la app que te gustaría imitar.]

## Restricciones técnicas
- React 19 + Vite + **Tailwind 4**, `lucide-react` para iconos, `motion` disponible. Código en `ui/src` (componentes en `ui/src/componentes`, tokens de color en `ui/src/estilo.css`).
- Tema oscuro actual (fondo casi negro, acento naranja `#ff7a1a`, chollo verde `#22d3a0`). Se puede cambiar, pero debe verse bien en OLED y con poca luz.
- Debe funcionar dentro de un WebView de Android y en una página de extensión (sin servidor, sin fuentes web externas, sin llamadas a CDNs).
- Móvil primero; en PC ≥ 768 px, lista a la izquierda y ficha/mercado a la derecha a la vez.
- Todo el texto en español. Accesible: contraste, tamaños táctiles ≥ 44 px, etiquetas ARIA ya presentes en los botones (los tests las usan).
- Los datos de ejemplo se activan con `?demo` en la URL (`ui/src/demo.ts`): sirven para ver la interfaz sin red.

## Cómo devolverlo
Cambios sobre `ui/src` (idealmente solo componentes y estilos, sin tocar `core/`). Después se integran aquí con tests y una release.

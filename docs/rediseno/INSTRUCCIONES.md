# Rediseño de Chollómetro · instrucciones para Claude Code

## Resumen
Rehacé la interfaz de `ui/` para que sea igual a `referencia.html`.
Conservá toda la funcionalidad actual.
Trabajá en la rama `rediseno`, en 6 fases, con un commit por fase.

## 0. Reglas

1. Leé este archivo entero antes de tocar código.
2. Abrí `docs/rediseno/referencia.html` y mirá `docs/rediseno/capturas/`.
3. Copiá medidas, colores y jerarquía de la referencia.
4. No modifiques `core/`, `respaldo/` ni los adaptadores.
5. No uses CDN, fuentes remotas ni scripts inline. La extensión MV3 los bloquea.
6. Ante conflicto, manda este orden: tests, funcionalidad, este archivo, referencia.
7. Los datos de la referencia son de ejemplo. Usá siempre los datos reales.
8. Los textos de la app usan «tú», como hoy.
9. Ejecutá `npm test`, `npm run typecheck` y los dos builds tras cada fase.
10. No publiques una release sin permiso de Gabi.

## 1. Principios

- **El color solo informa.** La interfaz es monocroma. El color indica veredicto o riesgo.
- **La lima significa chollo.** Usala también en la marca, insignia de nuevos y «Comparar».
- **El precio total manda.** Mostrá `a.coste` grande. Mostrá el desglose pequeño.
- **Cada anuncio lleva su regla de mercado.** Es la firma visual de la app.
- Eliminá degradados de fondo, brillos, sombras de color y anillos.
- Separá filas con líneas de 1 px. No metas cada anuncio en una tarjeta.

## 2. Sistema visual

### 2.1 Colores (`ui/src/estilo.css`)

```css
@theme {
  --color-fondo: #F2F3EF;  --color-panel: #FFFFFF;   --color-panel2: #E9EBE5;
  --color-borde: #D9DCD3;  --color-texto: #121511;   --color-tenue: #545C54;
  --color-tinta: #121511;  --color-sobretinta: #FFFFFF;
  --color-lima: #C6F24E;   --color-sobrelima: #141A05;
  --color-chollo: #3D6600; --color-bueno: #1D55C4;   --color-normal: #545C54;
  --color-caro: #9A4600;   --color-riesgo: #B02A20;  --color-riesgofondo: #FBEAE7;
  --color-banda: #DCE0D5;
  --font-sans: 'Archivo Variable', system-ui, sans-serif;
}
:root { color-scheme: light; }
:root[data-tema='noche'] {
  color-scheme: dark;
  --color-fondo: #000000;  --color-panel: #0E100E;   --color-panel2: #181B18;
  --color-borde: #292E29;  --color-texto: #F0F3EC;   --color-tenue: #9CA59B;
  --color-tinta: #F0F3EC;  --color-sobretinta: #0A0C0A;
  --color-chollo: #C6F24E; --color-bueno: #85ACFF;   --color-normal: #9CA59B;
  --color-caro: #FFA659;   --color-riesgo: #FF7B6E;  --color-riesgofondo: #2A1210;
  --color-banda: #262B25;
}
.num   { font-stretch: 72%; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
.ancho { font-stretch: 115%; letter-spacing: -0.02em; }
```

- Eliminá `acento` y `malo`. Reemplazá todos sus usos.
- Eliminá los hex sueltos de TSX. Usá `var(--color-*)`.
- Conservá `COLOR_FUENTE`. Es la única excepción.

### 2.2 Tipografía
- Instalá: `npm i @fontsource-variable/archivo -w ui`.
- Importá en `main.tsx`: `@fontsource-variable/archivo/standard.css`.

| Uso | Tamaño | Peso | Clase |
|---|---|---|---|
| Precio de ficha PC / móvil | 72 / 60 px | 850 | `num` |
| Precio destacado | 52 px | 850 | `num` |
| Precio en fila / tabla | 30 / 26 px | 800 | `num` |
| Titular de mercado | 38 px | 800 | `ancho` |
| Título de pantalla | 28 px | 800 | `ancho` |
| Título de ficha PC / móvil | 22 / 18 px | 700 | |
| Texto | 13–15 px | 400–650 | |
| Metadatos | 12 px | 500 | |

### 2.3 Formas y movimiento
- Radios: controles 10 px, cajas 14 px, hoja inferior 22 px, etiqueta 5 px.
- Bordes de 1 px. Buscador y fila activa: 2 px `texto`.
- Objetivos táctiles de 44 px como mínimo.
- Foco visible: `outline: 2px solid var(--color-bueno); outline-offset: 2px`.
- Transiciones de 150 ms. Hojas de 250 ms con `motion`.
- Respetá `prefers-reduced-motion`.

## 3. Tema día y noche

- Añadí `tema: 'sistema' | 'dia' | 'noche'` a `Ajustes`. Por defecto `sistema`.
- Creá `ui/src/tema.ts` con `aplicarTema(tema)`.
- Poné `data-tema` en `<html>`. Actualizá `meta[name=theme-color]` con `panel`.
- Llamá a `aplicarTema` en `main.tsx` antes de renderizar. Evitás el parpadeo.
- Usá `window.matchMedia?.(...)`. jsdom no tiene `matchMedia`.
- Escuchá cambios del sistema cuando el tema sea `sistema`.
- En Android, ajustá las barras con `SystemBars` de `@capacitor/core`.
  - Noche: `SystemBarsStyle.Dark`. Día: `SystemBarsStyle.Light`.
  - Hacelo solo si `Capacitor.isNativePlatform()`.
- Márgenes seguros: `var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))`.
- El botón «Tema» del lateral alterna Día y Noche. Ajustes ofrece las 3 opciones.

## 4. Estructura

Dividí `App.tsx`. Dejá en `App.tsx` la lógica. Mové la vista a componentes.

| Archivo en `ui/src/componentes` | Contenido |
|---|---|
| `Navegacion.tsx` | Lateral de 88 px (≥768) o barra inferior (<768) |
| `BarraBusqueda.tsx` | Buscador, guardar, estado de fuentes, cortes, filtros, vista |
| `Filtros.tsx` | Popovers en PC, hoja inferior en móvil |
| `Hoja.tsx` | Hoja o lateral sobre `@radix-ui/react-dialog` |
| `Nota.tsx` | Sustituye `Anillo.tsx` |
| `ReglaMercado.tsx` | Nuevo |
| `Fila.tsx` | Sustituye `Tarjeta.tsx` |
| `Tabla.tsx`, `Comparar.tsx` | Nuevos |
| `Mercado.tsx`, `NubePrecios.tsx`, `Ficha.tsx` | Rehacer |
| `Guardadas.tsx`, `Favoritos.tsx` | Pantallas completas |
| `EstadoFuentes.tsx`, `Ajustes.tsx` | Pantallas completas |

- Creá `useEscritorio()`: `window.matchMedia?.('(min-width: 768px)').matches ?? false`.
- Renderizá una sola variante. No ocultes duplicados con CSS.
- Los paneles ya no empujan el contenido. Son secciones de navegación.
- PC: Buscar, Guardadas, Favoritos, Fuentes, Tema, Ajustes.
- Móvil: Buscar, Guardadas, Favoritos, Ajustes. Fuentes va dentro de Ajustes.
- 768–1199 px: lista de 360 px y ficha en una columna.
- ≥1200 px: medidas de la referencia. Lista 508 px, o 420 px con ficha abierta.

## 5. Componentes

### 5.1 Nivel visual
`nivel = a.banderas.some(b => b.grave) ? 'riesgo' : a.etiqueta`

| Nivel | Texto | `Nota` | Color |
|---|---|---|---|
| chollo | Chollo | relleno lima | `chollo` |
| buen_precio | Buen precio | borde 2 px | `bueno` |
| normal | Normal | borde 2 px | `normal` |
| caro | Caro | borde 2 px | `caro` |
| riesgo | Riesgo | borde y fondo | `riesgo` |

- `Nota` es un cuadrado redondeado: 44, 60, 76 u 84 px.
- Conservá `role="img"` y `aria-label="Puntuación N sobre 100"`.
- Eliminá `colorNota()`. El color depende del nivel.

### 5.2 `ReglaMercado`
- Escala común: `lo = nube.p10 * 0.8`, `hi = nube.p90 * 1.1`, con la nube global.
- Banda y mediana: `analisis.grupos[a.grupo] ?? analisis.nube`.
- Punto: `a.coste`, limitado a 0–100 %.
- Banda = P25–P75. Raya = P50. Punto = color del nivel.
- Añadí `aria-label`: «Cuesta X euros; mediana Y euros».
- Sin nube, no dibujes la regla.

### 5.3 `Fila`
- Foto 88×104 px (móvil 80×104). Usá `miniatura()`.
- Línea 1: título en una línea y `Nota`.
- Línea 2: `a.coste` y diferencia con la mediana (`a.vsMediana`).
- Línea 3: `ReglaMercado`.
- Línea 4 PC: nivel, estado, batería, fuente, ubicación, antigüedad.
- Línea 4 móvil: nivel, batería, fuente, antigüedad.
- Batería sale de `a.atributos.bateria`. Omitila si falta.
- Riesgo: mostrá el texto de la bandera grave en la línea 4.
- Conservá «RESERVADO» sobre la foto.
- Visto: título en `tenue`. No bajes la opacidad.
- PC: botones Favorito y Descartar al pasar el ratón o enfocar.
- Móvil: deslizá a la derecha para favorito, a la izquierda para descartar.
- Mostrá un aviso con «Deshacer» durante 5 segundos.
- Mantené los botones accesibles para lector de pantalla.

### 5.4 Mercado (sin ficha abierta)
- Titular: «Se paga a {p50}».
- Selector de grupos con su mediana. Filtra gráfica y lista.
- Nube de puntos con banda, mediana y leyenda.
- «La mejor compra ahora»: primer anuncio sin riesgo.
- 4 cifras: chollos, buenos o mejores, con riesgo, reacondicionado.
- El reacondicionado enlaza a `analisis.referencia.url`.
- «Cómo leer la nota» pasa a un botón de ayuda junto al titular.
- Móvil: franja con mediana e histograma. Al tocar, abre una hoja.

### 5.5 Ficha
Orden PC: galería de 332 px y resumen; después 2 columnas.
Orden móvil: foto, resumen, regla, a favor y ojo, resto con scroll.

- Resumen: nivel, fuente, lugar, título, `Nota`, precio total, desglose.
- Veredicto: cambiá `veredicto()` para devolver `{ titular, detalle }`.

| Nivel | Titular |
|---|---|
| chollo | cómpralo. |
| buen_precio | buena opción. |
| normal | precio normal. |
| caro | caro. |
| riesgo | pregunta antes de comprar. |

- Pintá `<strong>Veredicto: {titular}</strong> {detalle}`.
- Detalle: «Cuesta X € menos (o más) que la mediana de N anuncios».
- En riesgo, el detalle lista las banderas graves.
- «A favor»: chips con tono `bueno`.
- «Ojo con»: chips `malo`, banderas y «pago sin protección».
- Quitá el prefijo «⚠», evitá repetidos y poné mayúscula inicial.
- Los demás chips neutros van en «Datos del anuncio».
- «Cómo se calcula la nota»: barras en `texto`; menos de 65 en `caro`.
- Mostrá 5 componentes. El resto va tras «Ver más».
- «Negociación»: mostrá oferta y motivos. Mostrá siempre `oferta.mensaje`.
- «Dónde está frente al mercado»: nube, P10–P90, posición y ahorro.
- Conservá datos, descripción, aviso de carga y enlace a Back Market.
- Pie fijo (fuera del scroll, móvil y PC) con «Abrir el anuncio en {fuente}»; en móvil también Copiar mensaje.
- Descripción en su propio bloque, justo bajo el veredicto y encima de A favor / Ojo con (se recorta a 6 líneas con «Ver descripción completa»).
- Renderizá un solo botón «Abrir el anuncio en».
- Visor: conservá teclado. Añadí deslizar y pellizcar para ampliar.

### 5.6 Barra y filtros
- Estado: 6 barritas y «N de 6 fuentes · T s». Al tocar, abre Fuentes.
- Para cada fuente caída, mostrá nombre y un `<span>✘</span>`.
- Conservá errores, «Abrir X para verificar» y «Reintentar ahora».
- Conservá activar y desactivar fuentes dentro de Filtros.
- Conservá Mín, Máx, Excluir, Perfil, Orden y Ocultar riesgo.
- Excluir usa etiquetas. Guardá el mismo texto separado por comas.
- Los filtros activos muestran su valor en el botón.
- «Guardar búsqueda» aparece con la misma condición que hoy.
- Móvil: botón de campana con `aria-label="Guardar búsqueda"`.
- Mantené «+N descartados», «Actualizar resultados» y el aviso de versión.
- Mostrá los tiempos y la versión en la pantalla Fuentes.

### 5.7 Tabla y comparar (solo PC)
- Vistas: Lista, Tabla, Mercado. Recordá la elegida en `Ajustes`.
- Columnas: como la referencia. Cabeceras ordenables.
- Casilla al pasar el ratón. Máximo 3 anuncios.
- Comparar: lateral con columnas de foto, total, nota, regla, componentes y banderas.
- Marcá el mejor valor de cada fila en negrita.

### 5.8 Guardadas, Favoritos, Fuentes, Ajustes
- Guardada: nombre, nuevos, interruptor, mínimo, mediana, gráfica y objetivo.
- La gráfica añade la línea «Tu precio».
- Con menos de 2 puntos, conservá el texto actual.
- Conservá: borrar, pendientes, «Marcar como vistos», errores, revisar y probar aviso.
- Conservá avisos, silencio, cadencia y nota de batería de Android.
- Usá `<input type="time">` nativo.
- Favoritos: pantalla propia desde `estado.marcas`.
- El corte «Favoritos» de resultados sigue igual.
- Fuentes: salud, último resultado, «Probar todas» y «Copiar informe».
- Ajustes: tema, claves eBay, caché y sincronización.

### 5.9 Estados
- Inicio: texto actual y accesos a búsquedas guardadas.
- Cargando: esqueletos con la forma de `Fila`.
- Mostrá cada fuente según responde. No bloquees la lista.
- Sin resultados: explicá y ofrecé «Quitar filtros».

## 6. Interacción

- Teclado PC: `/` buscar, `↑ ↓` mover, `Enter` abrir, `F` favorito, `X` descartar, `Esc` cerrar.
- Ignorá atajos mientras haya un campo enfocado.
- Atrás cierra primero visor, hoja o ficha. Usá `history.pushState` y `popstate`.
- Probá Atrás en Android. Si falla, usá `backButton` de `@capacitor/app`.
- Conservá la posición de la lista al volver de la ficha.
- Quitá `autoFocus` en móvil. Hoy abre el teclado al entrar.
- Arrastrar sobre la nube filtra la lista por precio, sin relanzar la búsqueda.
- Mostrá un botón para quitar ese filtro.

## 7. Contratos de los tests (no romper)

| Contrato | Detalle |
|---|---|
| Buscador | placeholder contiene «¿Qué chollo buscas?» |
| Botón | exactamente un botón llamado `Buscar` |
| Navegación | `aria-label="Ir a búsqueda"`, `"Ir a guardadas"`, etc. |
| Fallo de fuente | texto exacto `✘` presente sin abrir nada |
| Nota | `Puntuación N sobre 100` |
| Ficha | «Cómo se calcula la nota», un solo «Veredicto» |
| Ficha | un solo texto exacto «Negociación», un solo «Abrir el anuncio en» |
| Guardadas | texto «1 nuevos», un `aria-label="Borrar"` por búsqueda |
| Guardadas | input con valor `23:00`; en Android, texto con «Batería» |

Si un test debe cambiar, explicá por qué a Gabi antes.

## 8. Fases

1. **Base:** colores, fuente, tema, `Nota`, `ReglaMercado`.
2. **Estructura:** navegación, barra, filtros, hojas.
3. **Resultados:** `Fila`, Mercado, estados.
4. **Ficha:** resumen, a favor y ojo, negociación, visor.
5. **Pantallas:** Guardadas, Favoritos, Fuentes, Ajustes.
6. **Extra:** tabla, comparar, atajos, gestos, filtro por arrastre.

## 9. Verificación final

1. `npm ci && npm test && npm run typecheck`.
2. `npm run build:ui && npm run build:extension`.
3. Arrancá `npm run dev -w ui` y abrí `/?demo` y `/?demo&sel=wallapop:chollo`.
4. Capturá 1440×900 y 390×844, en día y noche.
5. Compará cada captura con `docs/rediseno/capturas/`. Corregí diferencias.
6. Revisá 768, 1024 y 1600 px. No debe haber scroll horizontal.
7. Comprobá contraste 4,5:1 y navegación completa con teclado.
8. Cargá la extensión y revisá la consola: sin errores de CSP.
9. Subí la rama y esperá el CI, incluido el emulador Android.
10. Guardá las capturas nuevas en `docs/diseno/capturas/`.
11. Actualizá `docs/diseno.md`.
12. Entregá a Gabi un resumen y las diferencias que queden.

## Chollómetro 0.8.1 — Wallapop: búsquedas sin anuncios y distancia

- Si Wallapop no tiene nada dentro de tu radio, la búsqueda al momento enseña los anuncios del resto de España que admiten envío, y te lo avisa. En la 0.8.0 solo salía «respondió sin anuncios».
- Las búsquedas guardadas y sus avisos siguen limitados a tu radio.
- Los anuncios de Wallapop ya muestran a cuántos kilómetros están. Wallapop no envía la distancia, así que en la 0.8.0 no salía nunca; ahora se calcula con las coordenadas del anuncio.
- Con eso funcionan de verdad el orden «Más cerca» y «Ocultar lo que está más lejos del radio», que en la 0.8.0 no hacían nada.
- Se instala encima de la versión anterior sin perder nada.

## Chollómetro 0.8.0 — Búsqueda cerca de casa

- Nuevo en Ajustes: «Mi zona», con tu código postal (viene el 15002 de A Coruña) y un radio de 10 a 500 km.
- Wallapop busca solo dentro del radio, también en las búsquedas guardadas y sus avisos.
- Nuevo orden «Más cerca», y cada anuncio con distancia la muestra en kilómetros.
- Se puede ocultar lo que se sabe que está fuera del radio. Vinted, Milanuncios, eBay, Todocolección y Back Market no dicen la distancia, así que sus anuncios se mantienen.
- Las distancias son aproximadas: salen del código postal, y fuera del 15002 se toma la capital de la provincia.
- Se instala encima de la versión anterior sin perder nada.

## Chollómetro 0.7.3 — Botón «Abrir el anuncio» entero en el móvil

- El botón fijo de la ficha ya se ve entero, por encima de la barra de gestos de Android. Antes la app medía la pantalla más la barra de estado, así que el pie (y también la barra de navegación de abajo) quedaba medio escondido.
- El botón es algo más alto (48 px) y con letra más grande.
- Una prueba en un emulador Android comprueba en cada cambio que el botón queda entero y visible.
- Se instala encima de la versión anterior sin perder nada.

## Chollómetro 0.7.2 — Atrás de Android, arreglado de verdad, y ficha más cómoda

- Al abrir un anuncio y pulsar Atrás (botón o gesto), vuelves a la lista de resultados en vez de salir de la app. Con el visor de fotos abierto, Atrás primero cierra las fotos y luego la ficha.
- La causa: el APK se generaba sin el módulo nativo que avisa a la app de que has pulsado Atrás, así que Android cerraba la app directamente. Ahora va incluido y una prueba automática en un emulador Android lo comprueba en cada cambio.
- Ficha del anuncio: el botón «Abrir el anuncio en…» queda fijo abajo (móvil y PC) y siempre visible al bajar.
- La descripción del anuncio sube: ahora va justo debajo del veredicto, antes de «A favor / Ojo con». Si es larga, se recorta y puedes verla completa.
- Se instala encima de la versión anterior sin perder nada.

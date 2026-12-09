## Chollómetro 0.7.2 — Atrás de Android, arreglado de verdad, y ficha más cómoda

- Al abrir un anuncio y pulsar Atrás (botón o gesto), vuelves a la lista de resultados en vez de salir de la app. Con el visor de fotos abierto, Atrás primero cierra las fotos y luego la ficha.
- La causa: el APK se generaba sin el módulo nativo que avisa a la app de que has pulsado Atrás, así que Android cerraba la app directamente. Ahora va incluido y una prueba automática en un emulador Android lo comprueba en cada cambio.
- Ficha del anuncio: el botón «Abrir el anuncio en…» queda fijo abajo (móvil y PC) y siempre visible al bajar.
- La descripción del anuncio sube: ahora va justo debajo del veredicto, antes de «A favor / Ojo con». Si es larga, se recorta y puedes verla completa.
- Se instala encima de la versión anterior sin perder nada.

# Fuentes: cómo se obtienen los datos

Investigado en diciembre de 2026 abriendo cada web en un navegador real desde una conexión doméstica española
y mirando de dónde salen los anuncios. La tabla de resultados reales (tiempos, qué funciona desde dónde) se
completa con el diagnóstico de la Fase 0.

| Fuente | Petición | Dónde están los datos | Notas |
|---|---|---|---|
| Wallapop | `GET api.wallapop.com/api/v3/search?keywords=…` con `x-deviceos: 0` | JSON `data.section.payload.items` | Funciona desde servidor (Actions) |
| Vinted | `GET www.vinted.es/catalog?search_text=…` | HTML de Next.js: flight RSC `self.__next_f.push([1,"…"])` → `"items":{"items":[{productItem…}]}` | `/api/v2/catalog/items` ya da 404. HTML grande (~4 MB, ~0,5 s). Protegido por DataDome + Cloudflare |
| Milanuncios | `GET www.milanuncios.com/anuncios/?s=…` | `window.__INITIAL_PROPS__ = JSON.parse("…")` → `adListPagination.adList.ads` (41 por página) | 403 desde EE. UU.; 200 desde casa |
| eBay.es | API oficial Browse `item_summary/search`, `X-EBAY-C-MARKETPLACE-ID: EBAY_ES` | JSON `itemSummaries` | Necesita Client ID/Secret (gratis) |
| Todocolección | `GET www.todocoleccion.net/buscador?bu=…` | HTML: `div.card-lote[data-testid=ID]`, `#lot-title-ID`, `.card-price` | 403 con curl; 200 en navegador real (~0,3 s) |
| Back Market | `GET www.backmarket.es/es-es/search?q=…` | HTML: `<a href="/es-es/p/…">… Desde X € … Y € nuevo</a>` | Solo precio de referencia. 403 con curl; 200 en navegador real (~0,7 s) |

Si un formato cambia, el parser lanza un error con el texto "¿ha cambiado el formato?" y la fuente aparece en
rojo en el diagnóstico y en "Estado de las fuentes"; el resto sigue funcionando.

## Resultados de la Fase 0 (7 dic 2026, búsqueda «iphone 13», v0.0.1)

Tiempos de una sola ejecución; "HTTP" = petición directa, "Navegador" = WebView/pestaña oculta.

| Fuente | Servidor (Actions, EE. UU.) | PC (extensión) HTTP / Navegador | Android HTTP nativo / WebView | Decisión |
|---|---|---|---|---|
| Wallapop | ✅ HTTP 0,4 s · 40 | ✅ 0,26 s / – | ✅ 0,33 s / – | HTTP en todos los sitios |
| Vinted | ✅ HTTP 1,4 s · 96 | ✅ 0,87 s / ✅ 5,4 s | ✅ 1,26 s / ✅ 6,9 s | HTTP; navegador solo de respaldo |
| Milanuncios | ❌ 403 (Imperva) | ✅ 0,94 s / ✅ 4,6 s | ✅ 0,97 s / ✅ 7,2 s · 41 | HTTP desde dispositivo; no en servidor |
| Todocolección | ❌ 403 (Cloudflare) | ❌ 403 / ✅ 2,6 s · 24 | ✅ 0,44 s / ✅ 5,2 s · 24 | Android HTTP; PC con pestaña oculta |
| Back Market | ❌ 403 (Cloudflare) | ✅ 0,5 s · 31 / ✅ 5,4 s (0.0.2) | ❌ 403 / ✅ 3,1 s · 31 (0.0.2) | PC HTTP; móvil WebView oculto |
| eBay | pendiente de claves | pendiente | pendiente | API oficial Browse |

**Conclusión Fase 0:** 5 de las 6 fuentes funcionan gratis y de forma estable desde los dispositivos (eBay pendiente de claves).
Desde servidor solo Wallapop y Vinted (y eBay con claves). Primeros resultados en 0,2-0,3 s; lo más lento (WebView/pestaña oculta) tarda 3-9 s.
Vinted devuelve 94-96 anuncios por búsqueda; el HTML pesa ~4 MB.

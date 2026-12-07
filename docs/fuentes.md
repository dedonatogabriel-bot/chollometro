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

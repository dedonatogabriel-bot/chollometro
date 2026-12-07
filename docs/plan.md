# Plan por fases

Cada fase termina con APK y extensión en Releases y la lista de lo pendiente.

0. **Diagnóstico** — APK + extensión mínimos que prueban cada fuente con HTTP nativo y navegador oculto;
   la misma prueba desde Actions; pipeline de firma y Releases; tabla final.
1. **Búsqueda al momento** — `core` (adaptadores, normalización) + `ui/` (React + Vite + Tailwind) en Android y
   extensión, todas las fuentes en paralelo, cada una aparece al responder, caché de minutos.
2. **Puntuación y nube de precios** — limpieza (listas + IQR/MAD), atributos por regex, percentiles,
   puntuación ponderada (perfiles Tecnología/General), banderas de riesgo, etiquetas, negociación por fórmula.
3. **Búsquedas guardadas** — revisión cada hora en segundo plano (WorkManager / alarms), notificaciones
   agrupadas, horas de silencio, sin repetidos.
4. **Sincronización** — repo privado `chollometro-datos` (JSON), token fine-grained, último cambio gana por
   elemento, compactación diaria del historial.
5. **Respaldo en Actions + push** — revisión horaria desde servidor (Wallapop, Vinted, eBay); push con FCM
   (o ntfy.sh si Firebase pidiera tarjeta) si el móvil lleva > 90 min sin revisar; commit semanal "latido".
6. **Extras** — historial P25/P50/P75, duplicados (título + precio ±5 % + dHash), favoritos/descartados/vistos,
   bajadas de precio, vendidos/retirados.
7. **Monitorización** — "Estado de las fuentes", aviso tras fallos seguidos, prueba real diaria.

## Fase 3 · Búsquedas guardadas y avisos (v0.3.0)
- `core/src/guardadas.ts`: modelo, `revisarBusqueda/revisarTodas`, avisos agrupados, silencio, fusión con ediciones concurrentes.
- Extensión: `chrome.alarms` + `chrome.notifications` en el service worker. Android: `RevisionWorker` (WorkManager) carga `ui/dist/bg.js` en un WebView sin pantalla; red/almacén/avisos por el puente `Nativo`.
- Almacén compartido UI↔fondo: `chrome.storage.local` (extensión) / SharedPreferences (Android) con claves `chollometro.guardadas.v1` y `chollometro.claves.v1`.

## Fase 4 · Sincronización (v0.4.0)
- `core/src/sync.ts`: archivo `datos.json` en el repo privado `<usuario>/chollometro-datos` vía API de contenidos de GitHub (sha como control de concurrencia, reintento ante 409/422). Fusión simétrica (`fusionarAparatos`): unión de búsquedas, gana `modificada` más reciente, borrados con marca (`borradas`), `avisados` se unen.
- Token fine-grained (solo Contents sobre ese repo) pegado en Ajustes de cada aparato (clave `chollometro.sync.v1`, nunca en el repo ni en chat). Sincroniza al abrir, al volver a la app, 2 s tras cada cambio y antes/después de cada revisión en segundo plano.

## Fase 5 · Respaldo en Actions + push (v0.5.0)
- `revisar.yml` (cada hora) y `latido.yml` (lunes): `respaldo/src/revisar.ts` y `latido.ts`. Leen/escriben `datos.json` con `sincronizarAlmacen` (misma fusión que las apps, sin repetir avisos) y avisan por **ntfy.sh** (gratis, sin tarjeta; el tema secreto es el secreto `NTFY_TOPIC`).
- Secretos necesarios en el repo: `DATOS_TOKEN` (el mismo token fine-grained de chollometro-datos), `NTFY_TOPIC` (texto largo aleatorio). Desde servidor solo responden Wallapop, Vinted y eBay (con claves).
- El latido vuelve a activar los workflows programados (GitHub los apaga tras 60 días sin actividad).

## Fase 7 · Monitorización (v0.6.0)
- Salud por fuente y origen (`salud` en el estado sincronizado): aviso al 3.º fallo seguido y al recuperarse; se ve en el panel de guardadas. Las búsquedas que fallan 3 veces seguidas también avisan.
- Prueba real diaria: `diagnostico.yml` (cron 06:17 UTC); si falla, aviso por ntfy además del correo de GitHub.
- Latido semanal (`latido.yml`) con el estado del respaldo. «Revisar ahora» y «Probar aviso» en Android y extensión.

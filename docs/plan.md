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

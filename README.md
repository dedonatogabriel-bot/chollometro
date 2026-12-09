# Chollómetro

Buscador personal de chollos de segunda mano. Busca a la vez en Wallapop, Vinted, Milanuncios, eBay.es,
Todocolección y Back Market, junta los anuncios, los puntúa con **reglas fijas (sin IA)** y avisa cuando
aparece un chollo en una búsqueda guardada.

- **App Android** (Capacitor) y **extensión de Chrome/Edge** (Manifest V3) con la misma interfaz.
- **Cada dispositivo busca desde su propia conexión**: rápido y sin servidores propios.
- **Nada vive solo en un aparato**: el código está aquí, los APK y la extensión los compila y publica
  GitHub Actions en [Releases](../../releases), y los datos se sincronizan con un repo privado.
- **Coste 0 €.**

> Estado: fases 0 a 7 hechas (búsqueda al momento, puntuación, búsquedas guardadas con avisos, sincronización,
> respaldo en Actions, favoritos/historial, monitorización). Ver [docs/plan.md](docs/plan.md) y [docs/fuentes.md](docs/fuentes.md).

## Arquitectura

```
core/        TypeScript puro: adaptadores de fuentes, normalización y motor de puntuación (core/src/analisis).
             No depende de ninguna plataforma: recibe una función `http` (y opcionalmente `navegador`) inyectada.
ui/          React + Vite + Tailwind, mobile-first, compartida por la app y la extensión. Detecta la plataforma
             (Android / extensión / web) y le pide el HTTP y el navegador oculto a cada una.
android/     Proyecto Capacitor. android/nativo es el proyecto Gradle.
             - HTTP NATIVO (CapacitorHttp), nunca fetch del WebView: sin CORS y con la conexión del móvil.
             - Plugin propio `Navegador` (NavegadorPlugin.java): WebView oculto para webs que exigen JS o detectan bots.
extension/   Extensión MV3. El service worker hace las peticiones con host_permissions; para webs protegidas
             abre una pestaña en segundo plano, extrae el HTML y la cierra.
respaldo/    Scripts para GitHub Actions: diagnóstico diario, revisión horaria de respaldo (revisar.ts, avisa por ntfy)
             y latido semanal (latido.ts).
.github/     CI, diagnóstico de fuentes, firma del APK y Releases.
```

### Búsquedas guardadas, avisos y sincronización

- `core/src/guardadas.ts`: modelo, revisión (`revisarTodas`), avisos agrupados sin repetidos, horas de silencio,
  favoritos/descartados/vistos, historial de precios, bajadas de precio y salud de cada fuente.
- **Revisión automática cada hora** (solo HTTP, sin abrir pestañas ni WebViews por sorpresa):
  extensión → `chrome.alarms` en el service worker; Android → `RevisionWorker` (WorkManager) que carga
  `ui/dist/bg.js` (el mismo núcleo) en un WebView sin pantalla; servidor → workflow `revisar.yml`.
- **Sincronización** (`core/src/sync.ts`): `datos.json` en el repo privado `chollometro-datos`, por la API de
  contenidos de GitHub con control de versión (sha). La fusión es simétrica: unión de búsquedas, gana la edición más
  reciente, los borrados se recuerdan y los anuncios ya avisados se unen, así ningún aparato repite avisos.
- **Avisos push de respaldo:** [ntfy.sh](https://ntfy.sh) (gratis y sin cuenta); el tema secreto es un secreto de GitHub.

Cada fuente implementa la misma interfaz (`core/src/tipos.ts`):

```ts
buscar(consulta, filtros, ctx, metodo?) → { ok, ms, status, anuncios: Anuncio[], error? }
buscarEnTodas(consulta, filtros, ctx, opciones)   // en paralelo, cada fuente avisa al responder, caché, plan de métodos por plataforma
```

declara desde dónde funciona (`dispositivo` / `servidor`) y con qué métodos (`http` / `navegador`).
Si una fuente falla, devuelve `ok: false` con el motivo; nunca tumba a las demás.

## Instalar

### Android
1. Abre en el móvil la última [Release](../../releases) y descarga `chollometro-X.Y.Z.apk`.
2. Ábrelo. Android pedirá permitir "instalar apps desconocidas" para tu navegador: acéptalo solo para él.
3. Las versiones nuevas se instalan **encima** (misma firma) y no pierdes datos. La app avisa cuando hay una nueva.

### Extensión (Chrome o Edge en Windows)
1. Descarga `chollometro-extension-X.Y.Z.zip` de la última Release y descomprímelo en una carpeta fija,
   por ejemplo `Documentos\Chollometro\extension`.
2. Abre `chrome://extensions` (o `edge://extensions`), activa **Modo de desarrollador** y pulsa
   **Cargar descomprimida**; elige esa carpeta.
3. Fija el icono y púlsalo: se abre Chollómetro a página completa.

**Actualizaciones:** las extensiones cargadas así no se actualizan solas. La extensión avisa cuando hay
versión nueva; descarga el zip, **descomprímelo encima de la misma carpeta** (sustituyendo archivos) y pulsa
el botón de recargar de la tarjeta en `chrome://extensions`. El identificador de la extensión está fijado
en el manifiesto (`key`), así que tus datos locales se conservan aunque cambies de carpeta.
Chrome puede mostrar al arrancar un aviso de "extensiones en modo desarrollador": es normal, ciérralo.

## Reconstruir todo desde cero

Nada se compila en local; basta con una cuenta de GitHub.

1. **Repo:** haz fork o clona este repo como público (minutos de Actions ilimitados).
2. **Firma del APK** (una vez):
   - Crea el secreto de Actions `ANDROID_KEYSTORE_PASSWORD` (Settings → Secrets and variables → Actions)
     con una contraseña larga y aleatoria. **Guárdala también en tu gestor de contraseñas.**
   - Ejecuta el workflow **"Crear clave de firma del APK"** (Actions → Run workflow). Genera la keystore dentro
     de Actions, la cifra con AES-256 y guarda solo `android/firma.jks.enc` en el repo.
   - Si ya existía `android/firma.jks.enc`, consérvalo: cambiar la firma obliga a desinstalar la app.
3. **eBay (opcional):** secretos `EBAY_APP_ID` (App ID / Client ID) y `EBAY_CERT_ID` (Cert ID / Client Secret)
   del keyset de **producción** de [developer.ebay.com](https://developer.ebay.com/my/keys). Compruébalos con el
   workflow **"Probar eBay"** (Actions → Run workflow). Los nombres antiguos `EBAY_CLIENT_ID`/`EBAY_CLIENT_SECRET` también valen en el código.
4. **Sincronización y respaldo (opcional, recomendable):**
   - Crea un repo **privado** `chollometro-datos` (vacío).
   - Crea un token fine-grained (Settings → Developer settings → Fine-grained tokens) solo sobre ese repo con
     **Contents: Read and write**. Pégalo en la app: Ajustes → Sincronización entre aparatos (en cada aparato).
   - Para el respaldo horario: instala la app ntfy, suscríbete a un tema largo e inventado y crea los secretos
     `DATOS_TOKEN` (el mismo token) y `NTFY_TOPIC` (ese tema).
5. **Publicar:** ejecuta el workflow **Release** (Actions → Run workflow, con el número de versión `X.Y.Z`):
   prueba, compila, firma, crea la etiqueta y publica el APK y el zip de la extensión.

### Workflows

| Workflow | Cuándo | Qué hace |
|---|---|---|
| `ci.yml` | cada push | tests, tipos, builds y arranque del APK en un emulador |
| `release.yml` | a mano | APK firmado + zip de la extensión en Releases |
| `diagnostico.yml` | diario | prueba real de las fuentes desde servidor; si falla, correo y aviso ntfy |
| `revisar.yml` | cada hora | revisa tus búsquedas guardadas desde servidor (Wallapop, Vinted, eBay) |
| `latido.yml` | lunes | «sigo vivo» por ntfy y reactiva los workflows programados (GitHub los apaga a los 60 días sin actividad) |
| `probar-ebay.yml` | a mano | prueba la API de eBay con los secretos y muestra el resultado en el log |
| `crear-firma.yml` | una vez | crea la clave de firma cifrada |

### Desarrollo

```bash
npm ci            # Node ≥ 24
npm test          # tests de contrato de las fuentes (respuestas grabadas)
npm run typecheck
npm run diagnostico   # prueba real de las fuentes desde tu máquina
```

## Secretos

El repo es público: **ninguna clave va en el código**. O son secretos de GitHub Actions o se pegan en la app
(y se guardan solo en ese dispositivo).

| Secreto | Para qué |
|---|---|
| `ANDROID_KEYSTORE_PASSWORD` | Descifrar `android/firma.jks.enc` y firmar el APK |
| `EBAY_APP_ID`, `EBAY_CERT_ID` | API Browse de eBay en el diagnóstico, el latido, el respaldo y «Probar eBay» |
| `DATOS_TOKEN` | Token de `chollometro-datos` para la revisión de respaldo |
| `NTFY_TOPIC` | Tema secreto de ntfy para los avisos push del servidor |

Pegados en la app (nunca en el repo): token de sincronización y claves de eBay, en Ajustes de cada aparato.

## Uso respetuoso

Las búsquedas al momento las lanza la persona; las automáticas, como mucho cada hora. Cabeceras de navegador
normales, reintentos con backoff solo ante errores transitorios, sin saltarse inicios de sesión y sin escribir
nunca a vendedores automáticamente.

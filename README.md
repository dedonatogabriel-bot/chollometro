# Chollómetro

Buscador personal de chollos de segunda mano. Busca a la vez en Wallapop, Vinted, Milanuncios, eBay.es,
Todocolección y Back Market, junta los anuncios, los puntúa con **reglas fijas (sin IA)** y avisa cuando
aparece un chollo en una búsqueda guardada.

- **App Android** (Capacitor) y **extensión de Chrome/Edge** (Manifest V3) con la misma interfaz.
- **Cada dispositivo busca desde su propia conexión**: rápido y sin servidores propios.
- **Nada vive solo en un aparato**: el código está aquí, los APK y la extensión los compila y publica
  GitHub Actions en [Releases](../../releases), y los datos se sincronizan con un repo privado.
- **Coste 0 €.**

> Estado: **Fase 2 (puntuación y nube de precios)**. Ver [docs/plan.md](docs/plan.md) y [docs/fuentes.md](docs/fuentes.md).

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
respaldo/    Scripts para GitHub Actions (diagnóstico diario; luego la revisión horaria de respaldo).
.github/     CI, diagnóstico de fuentes, firma del APK y Releases.
```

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
3. **eBay (opcional):** secretos `EBAY_CLIENT_ID` y `EBAY_CLIENT_SECRET` (keyset de producción de
   [developer.ebay.com](https://developer.ebay.com/my/keys)).
4. **Publicar:** crea una etiqueta `vX.Y.Z` en `main`. El workflow **Release** prueba, compila, firma y publica
   el APK y el zip de la extensión.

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
| `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET` | API Browse de eBay en el diagnóstico y el respaldo |

## Uso respetuoso

Las búsquedas al momento las lanza la persona; las automáticas, como mucho cada hora. Cabeceras de navegador
normales, reintentos con backoff solo ante errores transitorios, sin saltarse inicios de sesión y sin escribir
nunca a vendedores automáticamente.

#!/usr/bin/env bash
# Instala el APK en el emulador, abre la app y comprueba que no se cae y que carga la interfaz.
set -uo pipefail
APK="$1"
mkdir -p salida-emulador
adb install -r "$APK"
adb logcat -c
adb shell am start -W -n es.chollometro.app/.MainActivity
sleep 20
adb exec-out screencap -p > salida-emulador/pantalla.png
adb logcat -d > salida-emulador/logcat.txt
if grep -E "FATAL EXCEPTION|AndroidRuntime: Process: es.chollometro.app" salida-emulador/logcat.txt; then
  echo "::error::La app se ha cerrado en el emulador"; exit 1
fi
if ! adb shell pidof es.chollometro.app >/dev/null; then
  echo "::error::La app no sigue abierta tras 20 s"; exit 1
fi
grep -E "Capacitor|chollometro" salida-emulador/logcat.txt | tail -40
echo "La app arranca y sigue abierta en el emulador."

# Botón Atrás: abrir ficha (y visor de fotos) y volver a la lista sin salir de la app.
SOCK=$(adb shell cat /proc/net/unix | grep -o 'webview_devtools_remote_[0-9]*' | head -1)
if [ -z "$SOCK" ]; then echo "::error::No encuentro el devtools del WebView"; exit 1; fi
adb forward tcp:9222 "localabstract:$SOCK"
node .github/scripts/prueba-atras.mjs 9222 2>&1 | tee salida-emulador/atras.txt
R=${PIPESTATUS[0]}
adb exec-out screencap -p > salida-emulador/pantalla-atras.png

# Pie fijo de la ficha: botón «Abrir el anuncio en…» entero, sobre la barra del sistema.
node .github/scripts/prueba-pie.mjs 9222 2>&1 | tee salida-emulador/pie.txt
P=${PIPESTATUS[0]}
adb exec-out screencap -p > salida-emulador/pantalla-pie.png
[ "$R" -ne 0 ] && exit "$R"
exit "$P"

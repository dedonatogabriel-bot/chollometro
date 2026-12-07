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

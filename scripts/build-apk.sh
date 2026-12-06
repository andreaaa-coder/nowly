#!/usr/bin/env bash
# Construye el APK de Nowly en tu ordenador (lo normal es dejar que lo haga
# GitHub Actions: .github/workflows/android.yml).
#
# Requisitos: Node 22+, JDK 21 (JAVA_HOME) y el SDK de Android (ANDROID_HOME)
# con "platforms;android-36" y "build-tools;36.0.0".
set -euo pipefail
cd "$(dirname "$0")/.."

: "${JAVA_HOME:?Define JAVA_HOME con la ruta de un JDK 21}"
: "${ANDROID_HOME:?Define ANDROID_HOME con la ruta del SDK de Android}"
export PATH="$JAVA_HOME/bin:$PATH"

echo "1/3 Exportación estática de la web (dist/)"
npm run build:web-android

echo "2/3 Sincronización con el proyecto Android"
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
npx cap sync android

echo "3/3 Compilación del APK (firmado con la clave propia de android/keystore/)"
(cd android && ./gradlew assembleRelease --no-daemon)

mkdir -p apk
cp android/app/build/outputs/apk/release/app-release.apk apk/nowly.apk
echo "APK listo: apk/nowly.apk"
echo "Instalar con el móvil conectado por USB: adb install -r apk/nowly.apk"

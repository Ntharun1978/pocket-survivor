#!/usr/bin/env bash
# Builds the signed Wickwarden APK straight from the Android SDK build-tools
# (aapt2 -> javac -> d8 -> zipalign -> apksigner). No Gradle and no Maven
# downloads are needed: the shell is a dependency-free WebView host and the game
# is the self-contained page produced by `npm run build` in ../game.
#
# Usage: android/build.sh            (expects game/dist/index.html to exist)
# Env:   ANDROID_HOME / ANDROID_SDK_ROOT  SDK location (default /opt/android-sdk)
#        OUT_APK                           output path (default dist/wickwarden.apk)
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/opt/android-sdk}}"
OUT_APK="${OUT_APK:-$ROOT/dist/wickwarden.apk}"
WEB_DIST="$ROOT/game/dist"
WORK="$HERE/build"
MIN_SDK=26
TARGET_SDK=36

[ -f "$WEB_DIST/index.html" ] || { echo "error: $WEB_DIST/index.html missing - run 'npm run build' in game/ first" >&2; exit 1; }

# --- locate tools -----------------------------------------------------------
pick_latest() { ls -1 "$1" 2>/dev/null | sort -V | tail -n 1; }
BT_VER="${BUILD_TOOLS_VERSION:-}"
if [ -z "$BT_VER" ]; then
  if [ -d "$SDK/build-tools/36.0.0" ]; then BT_VER=36.0.0; else BT_VER="$(pick_latest "$SDK/build-tools")"; fi
fi
BT="$SDK/build-tools/$BT_VER"
PLATFORM="${ANDROID_PLATFORM:-}"
if [ -z "$PLATFORM" ]; then
  if [ -d "$SDK/platforms/android-$TARGET_SDK" ]; then PLATFORM="android-$TARGET_SDK"
  else PLATFORM="$(ls -1 "$SDK/platforms" | grep -E '^android-[0-9]+$' | sort -V | tail -n 1)"; fi
fi
ANDROID_JAR="$SDK/platforms/$PLATFORM/android.jar"
for f in "$BT/aapt2" "$BT/d8" "$BT/zipalign" "$BT/apksigner" "$ANDROID_JAR"; do
  [ -e "$f" ] || { echo "error: missing $f (SDK=$SDK)" >&2; exit 1; }
done
echo "SDK=$SDK build-tools=$BT_VER platform=$PLATFORM"

# --- version ----------------------------------------------------------------
VERSION_CODE="$(grep '^versionCode=' "$HERE/version.properties" | cut -d= -f2)"
VERSION_NAME="$(grep '^versionName=' "$HERE/version.properties" | cut -d= -f2)"
echo "version $VERSION_NAME ($VERSION_CODE)"

rm -rf "$WORK"
mkdir -p "$WORK/res-compiled" "$WORK/gen" "$WORK/classes" "$WORK/dex" "$WORK/assets/www" "$(dirname "$OUT_APK")"

# --- assets: the built game -------------------------------------------------
cp -R "$WEB_DIST/." "$WORK/assets/www/"
# licence texts for the bundled fonts (SIL OFL) and the renderer (MIT) travel with the app
mkdir -p "$WORK/assets/licenses"
cp "$ROOT"/docs/licenses/*.txt "$WORK/assets/licenses/"

# --- resources + manifest ---------------------------------------------------
"$BT/aapt2" compile --dir "$HERE/res" -o "$WORK/res-compiled/res.zip"
"$BT/aapt2" link \
  -o "$WORK/base.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$HERE/AndroidManifest.xml" \
  --java "$WORK/gen" \
  -A "$WORK/assets" \
  --min-sdk-version "$MIN_SDK" \
  --target-sdk-version "$TARGET_SDK" \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION_NAME" \
  --auto-add-overlay \
  "$WORK/res-compiled/res.zip"

# --- java -> dex ------------------------------------------------------------
find "$HERE/src" "$WORK/gen" -name '*.java' > "$WORK/sources.txt"
javac -source 8 -target 8 -encoding UTF-8 -nowarn -Xlint:-options \
  -bootclasspath "$ANDROID_JAR" -classpath "$BT/core-lambda-stubs.jar" \
  -d "$WORK/classes" @"$WORK/sources.txt"
find "$WORK/classes" -name '*.class' > "$WORK/classes.txt"
"$BT/d8" --release --min-api "$MIN_SDK" --lib "$ANDROID_JAR" --output "$WORK/dex" @"$WORK/classes.txt"

# --- package, align, sign ---------------------------------------------------
cp "$WORK/base.apk" "$WORK/unaligned.apk"
(cd "$WORK/dex" && zip -q -X "$WORK/unaligned.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$WORK/unaligned.apk" "$WORK/aligned.apk"
# Throwaway, deliberately public test key - see android/keystore/README.md
"$BT/apksigner" sign \
  --ks "$HERE/keystore/wickwarden-test.keystore" \
  --ks-key-alias wickwarden-test \
  --ks-pass pass:wickwarden-test --key-pass pass:wickwarden-test \
  --min-sdk-version "$MIN_SDK" \
  --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true \
  --out "$OUT_APK" "$WORK/aligned.apk"
rm -f "$OUT_APK.idsig"

# --- verify -----------------------------------------------------------------
"$BT/zipalign" -c -p 4 "$OUT_APK"
"$BT/apksigner" verify --verbose --print-certs --min-sdk-version "$MIN_SDK" "$OUT_APK" | grep -E 'Verifies|Verified using v[23]|certificate DN|SHA-256' || true
"$BT/aapt2" dump badging "$OUT_APK" | grep -E "^package:|^sdkVersion|^targetSdkVersion|^application-label:|^launchable-activity|^native-code|^uses-permission" || true
SIZE="$(stat -c %s "$OUT_APK" 2>/dev/null || stat -f %z "$OUT_APK")"
echo "APK: $OUT_APK"
echo "size: $SIZE bytes"
echo "sha256: $(sha256sum "$OUT_APK" | cut -d' ' -f1)"

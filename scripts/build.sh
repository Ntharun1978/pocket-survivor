#!/usr/bin/env bash
# One command: test + bundle the game, then package and sign the APK.
#   scripts/build.sh            -> dist/wickwarden.apk
# Needs Node 20+, a JDK (17+) and an Android SDK with build-tools + a platform
# (ANDROID_HOME, default /opt/android-sdk). See README.md for how to get one.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/game"
if [ ! -d node_modules ]; then npm ci; fi
npm test
npm run build
cd "$ROOT"
android/build.sh

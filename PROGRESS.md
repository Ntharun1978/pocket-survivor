# Wickwarden — progress

- **Branch:** `claude/tender-davinci-pvap9r` (the session's working branch; the game lives only here)
- **Current milestone:** 1 — delivery proof (done) → starting 2 — a complete run
- **Current working build:** `dist/wickwarden.apk` — v0.1.0 (versionCode 1), 418423 bytes, sha256 `dfb779088f3cc0a591e15186c8b722ee0e6e8ae8a4ff982b7492f5ca77494569`
  - Link: https://github.com/Ntharun1978/pocket-survivor/blob/claude/tender-davinci-pvap9r/dist/wickwarden.apk
- **Next concrete action:** write DESIGN.md, then build milestone 2 (starter choice, timed waves, elite, boss, results, saving).

## Key decisions

- **Game:** *Wickwarden* — you are the last lamplighter of the Gloamfen, holding a clearing against the Gloam until the Hollow Moon arrives. Portrait, one-thumb floating stick, auto-attacks.
- **Engine:** TypeScript + PixiJS 8 (WebGL), bundled by Vite into one self-contained `index.html`; a dependency-free Java `WebView` activity hosts it from `file:///android_asset`. The same bundle runs in headless Chrome here for playtests and screenshots.
- **Simulation is separate from rendering** (`game/src/sim`), deterministic and seedable, so whole runs can be played headlessly in tests.
- **All art is procedural** Canvas2D drawn at boot into a sprite atlas (`game/src/art`); audio will be WebAudio synthesis. Fonts: Grenze Gotisch + Nunito (OFL, bundled from npm `@fontsource`).
- **Build route:** `dl.google.com` is blocked here (and `maven.google.com` redirects to it, so Gradle/AGP cannot download). The Android SDK comes from the Docker Hub image `cimg/android:2026.11.4` (copied to `/opt/android-sdk`), and the APK is built directly with the SDK build-tools (`aapt2` → `javac` → `d8` → `zipalign` → `apksigner`) by `android/build.sh`. No Gradle.
- **Signing:** committed throwaway test key `android/keystore/wickwarden-test.keystore` (not a secret; see its README). Same signature on every machine and in Actions.
- **Backup route:** `.github/workflows/android.yml` builds on every push to the branch and uploads the APK artifact.

## Test results (label = platform)

- *Node (vitest), cloud machine:* slice tests pass — nothing runs before a starter is chosen; bot reaches first level-up in 8–35 s on 5 seeds.
- *Headless Chromium, cloud machine, production bundle via file://, real touch events:* title → run → joystick → two level-ups → card pick → resume, no console errors.
- *APK static checks, cloud machine:* `apksigner verify` OK (v2+v3), package `com.wickwarden.game`, minSdk 26, targetSdk 36, no native code (ABI-independent, runs on ARM64), no permissions.
- *Android device:* **not tested** — install, offline play, touch feel, audio and frame rate are unverified until reported.

## Cuts

None yet.

## Outstanding issues

- Milestone 1 build is a slice: one starter (Stormcall), two enemy types, no boss, no audio, no saving yet.

## Follow-up candidates (out of scope this session)

- To be listed at handover.

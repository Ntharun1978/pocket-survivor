# Wickwarden — progress

- **Branch:** `claude/tender-davinci-pvap9r` (the session's working branch; the game lives only here)
- **Current milestone:** 3 — full content (done; gate passed) → 4 — polish
- **Current working build:** `dist/wickwarden.apk` — v0.3.0 (versionCode 3), 459383 bytes, sha256 `6fbc3926f66a00793d94268eba24b46c07893f3c5db3663be87d162c88663f68`
  - Link: https://github.com/Ntharun1978/pocket-survivor/blob/claude/tender-davinci-pvap9r/dist/wickwarden.apk
- **Next concrete action:** polish — world landmarks and rim dressing, title scene, two rounds of visual review with screenshots committed to `docs/screenshots/` (two aspect ratios), performance stress test and reduced-effects check, then the final rebuild.

## Key decisions

- **Game:** *Wickwarden* — you are the last lamplighter of the Gloamfen, holding a clearing against the Gloam until the Hollow Moon arrives. Portrait, one-thumb floating stick, auto-attacks.
- **Engine:** TypeScript + PixiJS 8 (WebGL), bundled by Vite into one self-contained `index.html`; a dependency-free Java `WebView` activity hosts it from `file:///android_asset`. The same bundle runs in headless Chrome here for playtests and screenshots.
- **Simulation is separate from rendering** (`game/src/sim`), deterministic and seedable, so whole runs can be played headlessly in tests.
- **All art is procedural** Canvas2D drawn at boot into a sprite atlas (`game/src/art`); audio is WebAudio synthesis (`game/src/audio`), verified by `game/tools/audio-check.mjs`. Fonts: Grenze Gotisch + Nunito (OFL, bundled from npm `@fontsource`).
- **Build route:** `dl.google.com` is blocked here (and `maven.google.com` redirects to it, so Gradle/AGP cannot download). The Android SDK comes from the Docker Hub image `cimg/android:2026.11.4` (copied to `/opt/android-sdk`), and the APK is built directly with the SDK build-tools (`aapt2` → `javac` → `d8` → `zipalign` → `apksigner`) by `android/build.sh`. No Gradle.
- **Signing:** committed throwaway test key `android/keystore/wickwarden-test.keystore` (not a secret; see its README). Same signature on every machine and in Actions.
- **Backup route:** `.github/workflows/android.yml` builds on every push to the branch and uploads the APK artifact.

## Test results (label = platform)

- *Node (vitest), cloud machine:* 47 tests pass — every one of the 8 skills deals damage alone at tier 1 and clearly more at tier 5; the 3 evolutions out-damage tier 5; Hush Bell chill/freeze/brittle; wisps fetch crystals; Bog Eye, Thornback, Mire Bloat and Snuffer attacks are marked for 0.5–1.1 s before they land; Tangle splits in three; early waves leave an escape gap; lightning strike counts for tiers 1–5 and the evolution, bolt = damage on the same tick, lone-target stacking, signature interactions, frozen combat during level-up, XP overflow and queued level-ups, card eligibility down to repeatable boons, evolution guarantee, boss arrival / phases at 65% and 30% / victory, defeat, deterministic restart, all three starters viable alone for 150 s, save round-trip and damaged-save recovery.
- *Node, automated player (bot), cloud machine:* 18 full runs (3 starters × 6 seeds): 15 victories in 642–769 s; first level-up 10–33 s; evolution reached in every winning run (133–502 s).
- *Headless Chromium, cloud machine, production bundle via file://, real touch events:* title → starter choice → joystick → two level-ups → card pick → resume, no console errors.
- *Headless Chromium, cloud machine, dev bundle with bot:* full flow to a defeat at 4:37 incl. the Snuffer, results screen, save written.
- *Headless Chromium, cloud machine, dev bundle, staged scenes:* every skill at tier 5 and each evolution, every enemy telegraph, the whole boss fight (arrival, shards, shot rings, dive, roar, moonbeams, spiral) and the victory screen were captured frame-exact and reviewed; no console errors.
- *Audio, headless Chromium, cloud machine:* all 46 effects and 5 music tracks render without clipping, silence or NaN; 600-call stress test stays at the 28-voice cap. Not listened to by a person.
- *APK static checks, cloud machine:* `apksigner verify` OK (v2+v3), package `com.wickwarden.game`, versionCode 2, minSdk 26, targetSdk 36, no native code (ABI-independent, runs on ARM64), no permissions.
- *Android device:* **not tested** — install, offline play, touch feel, audio on a real speaker and frame rate are unverified until reported.

## Cuts

None yet.

## Outstanding issues

- World art is still plain ground (landmarks and rim dressing come in milestone 4).
- No screenshots committed yet (`docs/screenshots/` is filled in milestone 4).

## Follow-up candidates (out of scope this session)

- To be listed at handover.

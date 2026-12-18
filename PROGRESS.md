# Wickwarden — progress

- **Branch:** `claude/tender-davinci-pvap9r` (the session's working branch; the game lives only here)
- **Current milestone:** 5 — final rebuild and handover (done)
- **Current working build:** `dist/wickwarden.apk` — v1.0.0 (versionCode 5), 471906 bytes, sha256 `43426d9183e16a3d812a60b3d085078858925332ea9ed79a81ac0df4093c4594`
  - Link: https://github.com/Ntharun1978/pocket-survivor/blob/claude/tender-davinci-pvap9r/dist/wickwarden.apk
  - Backup route: Actions run for the v1.0.0 build commit `768a5b7` succeeded — https://github.com/Ntharun1978/pocket-survivor/actions/runs/50213233259 (artifact `wickwarden-apk`, a zip holding `wickwarden.apk`). Every push on this branch since milestone 1 has a green run.
- **Next concrete action:** install on a real phone and report back (fresh install, offline play, touch feel, sound, the Show FPS numbers). Then pick from the follow-up list below.

## Key decisions

- **Game:** *Wickwarden* — you are the last lamplighter of the Gloamfen, holding a clearing against the Gloam until the Hollow Moon arrives. Portrait, one-thumb floating stick, auto-attacks.
- **Engine:** TypeScript + PixiJS 8 (WebGL), bundled by Vite into one self-contained `index.html`; a dependency-free Java `WebView` activity hosts it from `file:///android_asset`. The same bundle runs in headless Chrome here for playtests and screenshots.
- **Simulation is separate from rendering** (`game/src/sim`), deterministic and seedable, so whole runs can be played headlessly in tests.
- **All art is procedural** Canvas2D drawn at boot into a sprite atlas (`game/src/art`); audio is WebAudio synthesis (`game/src/audio`). Fonts: Grenze Gotisch + Nunito (OFL, bundled from npm `@fontsource`). Full record: `docs/CREDITS.md`.
- **Build route:** `dl.google.com` is blocked here (and `maven.google.com` redirects to it, so Gradle/AGP cannot download). The Android SDK comes from the Docker Hub image `cimg/android:2026.11.4` (copied to `/opt/android-sdk`), and the APK is built directly with the SDK build-tools (`aapt2` → `javac` → `d8` → `zipalign` → `apksigner`) by `android/build.sh`. No Gradle.
- **Signing:** committed throwaway test key `android/keystore/wickwarden-test.keystore` (not a secret; see its README). Same signature on every machine and in Actions.
- **Backup route:** `.github/workflows/android.yml` builds on every push to the branch and uploads the APK artifact.
- **Bulk content** (enemy, boss, skill and world sprites, sound effects and music) was drawn/written by subagents from `DESIGN.md` and then reviewed by me on contact sheets and with the audio check; integration, tuning and fixes are mine.

## Test results (label = platform)

- *Node (vitest), cloud machine:* 49 tests pass — all 8 skills at tier 1 and tier 5, the 3 evolutions, Hush Bell chill/freeze/brittle, wisps fetching crystals, enemy attack warnings (0.5–1.1 s), Tangle split, early escape gap, lightning strike counts for tiers 1–5 and the evolution, bolt = damage on the same tick, lone-target stacking, signature interactions, frozen combat during level-up, XP overflow and queued level-ups, card eligibility down to repeatable boons, evolution guarantee, boss arrival / phases at 65% and 30% / victory, defeat, deterministic restart, all three starters viable alone for 150 s, save round-trip and damaged-save recovery, lamps.
- *Node, automated player (bot), cloud machine:* 18 full nights (3 starters × 6 seeds): 16 victories in 651–813 s (boss fights 51–213 s), 2 defeats near 4:15; first level-up 10–33 s; an evolution in every winning night (165–480 s).
- *Headless Chromium, cloud machine, production bundle via file://, real touch events:* title → starter choice → joystick → two level-ups → card pick → resume, then the Android lifecycle through the same bridge calls the Java shell makes: backgrounding mid-drag pauses and releases the stick, returning stays paused with the clock stopped, Back resumes, Back pauses, and the save survives a restart. No console errors (`tools/smoke.mjs`; captures in `docs/screenshots/production-smoke/`).
- *Headless Chromium, cloud machine, dev bundle with bot:* twelve complete bot-played nights across the review rounds at 412×915 and 360×640 (11 victories, 1 defeat at 8:03); the victorious nights each went through level-up cards, elites, the three boss phases, results, Grimoire, pause and settings with no console errors.
- *Visual review, headless Chromium, cloud machine:* four capture rounds (`tools/screenshots.mjs`), each inspected at both sizes; the last one was made with the final v1.0.0 source. Fixed between rounds: crystals stranded in the water beyond the rim (they now wash ashore), the boss whited-out by constant hit flash (now a blink), health text unreadable on the empty part of the bar, HUD showing through the settings screen, the boss banner covering the boss bar, too many lamps on one screen, stacked danger marks turning into a solid sheet, and the hero lost under evolved effects (now drawn over every glow). Final set and a recording: `docs/screenshots/`.
- *Stress test, headless Chromium with software WebGL, cloud machine, 412×915 (`tools/perf.mjs`; cloud measurements only, they say nothing reliable about a phone):* 185–208 tough enemies + five maxed skills (three evolved): simulation 1.6–1.9 ms and draw submission 2.5–2.8 ms per frame on average (p95 4.7 / 3.9 ms); with the boss on top 1.2–1.6 / 2.1–2.5 ms. Reduced effects: 1.5–1.7 / 1.9–2.2 ms. Frame interval was 33 ms in every case, set by software rasterisation, not by the game's script time. With 4× CPU throttling: 11.9 / 11.6 ms, 50 ms frames.
- *Audio, headless Chromium, cloud machine:* all 46 effects and 5 music tracks render without clipping, silence or NaN; 600-call stress test stays at the 28-voice cap. Not listened to by a person.
- *APK static checks, cloud machine:* `apksigner verify` OK (v2+v3), package `com.wickwarden.game`, versionCode 5, versionName 1.0.0, minSdk 26, targetSdk 36, no native code (ABI-independent, runs on ARM64), no permissions; contents: manifest, icons, `assets/www/index.html`, three licence texts, `classes.dex`. The production bundle contains no test hooks, and the `index.html` inside the APK is byte-identical to the bundle the smoke test played. The committed APK's sha256 was re-checked after the build.
- *Android device:* **not tested** — fresh install, offline play, touch feel, audio on a real speaker and frame rate are unverified until reported. Nothing here is an Android result.

## Cuts

None. All targets are in: 8 active skills × 5 tiers, 6 passives, 3 evolutions, 6 enemy behaviours, an elite, a three-phase boss.

## Outstanding issues

- Never run on a real phone (see above). The Show FPS setting is there so real numbers can be reported.
- The automated player hugs the rim of the clearing, so many review screenshots show the reed bank; a person will likely play more centrally.
- With a strong build the late waves thin out quickly (25–90 enemies alive at once in bot nights); the staged stress test covers the crowded case.

## Follow-up candidates (out of scope this session)

- **Endless mode** after the first dawn: the Hollow Moon returns stronger every ten minutes, with a best-time board.
- **Second hero — the Bellringer:** starts with Hush Bell, slower but with a wider pickup reach; unlocked by lighting all 22 lamps in one night.
- **Second arena — the Drowned Chapel:** narrow causeways between black water, so positioning matters more.
- **New enemy family — the Tide:** foes that only move while unlit by lamps, to make relit lamps tactically useful.
- Evolutions for Hush Bell, Will-o'-Wisps, Sunlance, Cinder Flask and Moonglaive; a second elite; floating damage numbers as an option.

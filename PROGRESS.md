# Wickwarden — progress

- **Branch:** `claude/tender-davinci-pvap9r` (the game lives only here; `release/v1.0.0` is the frozen v1 checkpoint, never committed to again)
- **Phase:** 2 — mode selection and a second world (brief: `PHASE2_BRIEF.md`; `GAME_BRIEF.md` still applies)
- **Current milestone:** Phase 2, milestone 3 — Mode 2 vertical slice. Milestones 1 (analysis and baseline) and 2 (multi-mode shell, v1.1.0) are done.
- **Current working build:** `dist/wickwarden.apk` — **v1.1.0** (versionCode 6), 480098 bytes, sha256 `7df89a6b31b5764f0f68851794ff2171cb2d703994bb628a027754777bd7f1a9`. Interim build: the mode selection screen with Mode 1 alone. Signed by the same certificate as v1.0.0 (SHA-256 `2291ab1a…566bfb07`), so it installs over it. v1.0.0 is kept at `dist/archive/wickwarden-v1.0.0.apk`.
  - Link: https://github.com/Ntharun1978/pocket-survivor/blob/claude/tender-davinci-pvap9r/dist/wickwarden.apk
- **Next concrete action:** write `docs/MODE_DIFFERENTIATION.md`, extend DESIGN.md with Mode 2 (working title *The Rimepass*: escort a walking hearth up a frozen pass; the warm ring around it is the defining mechanic), then build the slice: the road world, the Hearthring and Rime, three enemies, two exclusive skills. Mode 2 goes in `game/src/modes/rimepass/` and is listed in `modes/rules.ts` and `modes/index.ts`.

## Phase 2 log

### Milestone 1 — analysis and baseline (done)

- Read both briefs, PROGRESS.md, DESIGN.md, the README, all of `game/src`, the tests and tools. No source file of the game was changed in this milestone.
- **v1 checkpoint:** branch `release/v1.0.0` pushed at commit `1fd9af5`; APK copied to `dist/archive/wickwarden-v1.0.0.apk`.
- **Build toolchain in this session:** `dl.google.com` is blocked again, so the SDK was copied out of `cimg/android:2026.11.4` exactly as in v1. A rebuild of the untouched v1 source is signed by the same certificate (SHA-256 `2291ab1a…566bfb07`) as the shipped APK, so later builds install over v1.0.0.
- **Mode 1 baseline** (*Node, cloud machine*): `game/tests/fixtures/mode1-baseline.json`, recorded from the untouched v1.0.0 source by `game/tests/baseline/mode1.ts`. Nine seeded nights: six played by the bot (two per starter) and three steered by a fixed formula so a bot change cannot hide a game change. Each trace holds every level-up time, kills, elite kills, crystals, bolts, lamps, damage per power, damage taken, Noctua's arrival / phase 2 / phase 3 / fall times, the final build and a snapshot every 30 s (hero position, health, level, enemy and crystal counts, kills). `game/tests/baseline.test.ts` replays them and requires exact equality.
- **Real v1.0.0 saves** (*headless Chromium, cloud machine*): `game/tests/fixtures/save-v1.0.0.json` was written by the v1.0.0 dev bundle after three bot-played nights (3 victories, 3 evolutions, a secret, settings changed through the real settings screen); `save-v1.0.0-first-night.json` was written by the production page taken out of the shipped v1.0.0 APK after one touch-driven first night.
- **Reference screenshots** (*headless Chromium, cloud machine, v1.0.0 dev bundle, 412×915, seed 11*): `docs/screenshots/baseline-v1/` — title, the night at 20 / 150 / 330 / 500 s, the three boss phases, results. `game/tools/baseline-v1.mjs` made them.

### Milestone 2 — multi-mode shell, v1.1.0 (done)

- **A mode is one folder.** `game/src/modes/<id>/` holds a mode's rules (pacing, enemy behaviour, world, card pool), its view (sprites, scenery, boss puppet), its sound mapping and its menu definition (strings, achievements, card illustration). `modes/rules.ts` lists the rule sets for the simulation, `modes/index.ts` lists the complete definitions for the app. The engine (`sim/`, `render/`, `audio/`, `main.ts`) never switches on a mode id. Mode 1 is `modes/gloamfen/`: the v1.0.0 director, enemy behaviours, Noctua, lamps, arena, sprites and scenery moved there unchanged.
- **Ready for the next phase:** pacing is a `Pacer` (timed waves or a script of encounters), `sim.offerCards()` puts three cards in front of the player at any moment and queues behind level-ups, boss bars / phase banners / music are chosen per boss kind by the mode, enemies can carry armour and redirect damage to an owner (multi-part bosses).
- **Loading:** only the core atlas (hero, skills, crystals, effects) lives for the whole session. Entering a mode bakes its own atlas, ground and scenery; leaving destroys them together with every pooled sprite and effect, the simulation and the mode's sound hooks. No mode is loaded on the mode selection screen.
- **Mode selection screen** replaces the title screen: one card per mode with an animated illustration, description, difficulty, best time, most kills, final boss status, achievement medals (the row opens the mode's journal) and the play button. It is a swipeable rail that opens on the mode played last; with one mode the card sits alone. No slots for future modes.
- **Save v2** (`wickwarden.save.v2`): settings + one record per mode (runs, victories, best time / level / kills, fastest win, elites, mid-bosses, final bosses, evolutions, secrets, wins per starter, achievements, unlocks, coach seen, last run). A v1.0.0 save is migrated on first launch into the Gloamfen's record; the old `wickwarden.save.v1` entry is never changed or deleted and is the fallback if the v2 entry is ever unreadable.
- **Results (platform-labelled):**
  - *Node (vitest), cloud machine:* 81 tests pass, 1 skipped (the balance report). That is the 49 v1 tests (two saving tests moved to the v2 format), the 10 baseline replays — **Mode 1 through the new structure reproduces all nine recorded v1.0.0 nights exactly** (every level-up time, kill count, damage total per power, Noctua's arrival and phase times, 30-second snapshots) — 13 save tests (the real v1.0.0 fixture, the first-night fixture, fresh install, corrupted v1, corrupted v2 with and without a v1 record, field-by-field repair, migrate-once, per-mode separation) and 9 mode tests (registry, pool ownership, a wave-less scripted mode, card offers between encounters).
  - *Headless Chromium, cloud machine, dev bundle (`tools/shell-check.mjs`):* 38 of 38 checks — mode selection on a fresh install, card contents, moving illustration, play from first launch, entering loads one mode, Back from every screen, pause, background and return, give up, results, return to mode selection, the journal, the run saved under its mode, a v1.0.0 save arriving through the page (records on the card, settings, redraw unlock, no repeated coach, still there after a reload), corrupted v1 and v2 saves, and the card fitting 320×568, 360×640, 412×915 and 600×960 with nothing cut off.
  - *Leaks, same platform:* after every one of 7 enter → play → leave cycles the stage is back at its idle 33 display objects and 0 mode textures (a first version of the check found pooled sprites surviving the exit; they are destroyed now). JS heap after each cycle: 11.7, 11.7, 11.7, 11.9, 12.0, 11.9 MB (cloud measurement).
  - *Headless Chromium, cloud machine, production bundle via file://, touch only (`tools/smoke.mjs`):* mode selection → starter → two level-ups → pause on background → Back → save survives a restart; Back on mode selection is left to Android; no test hooks in the bundle; no console errors.
  - *Visual comparison, headless Chromium, cloud machine:* the seed-11 Stormcall night captured through the new shell at the same clock times as `docs/screenshots/baseline-v1/` (victory at 658 s; v1.0.0 took 668 s on the same seed — frame timing differs between browser runs, the Node baselines are the exact comparison). Side by side: `docs/screenshots/shell-v1.1.0/mode1-v1.0.0-vs-v1.1.0.png`. Same world, HUD, banners and boss.
  - *Audio, headless Chromium, cloud machine:* all effects and tracks still render clean; 600-call stress stays at the 28-voice cap.
  - *APK static checks, cloud machine:* `apksigner verify` OK (v2+v3), same signer certificate as v1.0.0, `com.wickwarden.game`, versionCode 6, versionName 1.1.0, minSdk 26, targetSdk 36, no permissions, no native code; the `index.html` inside the APK is byte-identical to the bundle the smoke test played.
  - *Android device:* **not tested.** Installing over v1.0.0 and the migration on a phone are unverified; the migration is verified only in Node tests and in headless Chromium.
- Screenshots: `docs/screenshots/shell-v1.1.0/` (headless Chromium, cloud machine).

### Mode 1 changes and bug fixes in Phase 2

Changes for multi-mode integration (none of them touches how a night plays; the baselines prove that):

1. **The title screen became the mode selection screen.** The live clearing behind the old title is gone, because no mode is loaded there; the Gloamfen card carries an animated illustration instead. *Grimoire* is opened from the card's achievement row, *Settings* from the bottom of the screen. The results screen's *Title* button is now *Modes*.
2. **Achievements were added for Mode 1** (v1.0.0 had records, evolutions and secrets but no achievement list): First Dawn, Tempest Crown, Pyre Halo, Dawnpiercer, Shatter, Flashfire, Three Lights (a dawn with each starter), Every Lamp Burns. All but the last are credited from an existing v1.0.0 save; the lamp one needs a new night, because v1.0.0 did not keep that fact.
3. **The Grimoire** now also lists achievements, elites and Noctua felled, under the same records as before.
4. **Results screen:** new achievements are announced; the first-dawn line reads "Unlocked: Second Thoughts" instead of "Boon earned: Second Thoughts".
5. **Starter choice** plays the title music until a power is chosen (it used to be the title screen's music carrying over; same sound, now set explicitly).
6. **Saving** moved to the v2 format described above.
7. **Leaving a night** (to mode selection) now frees the fen's sprites and scenery; coming back rebuilds them (a fraction of a second on the cloud machine).

Bug fixes: none were needed so far.

Test changes: the two v1 saving tests in `tests/run.test.ts` were rewritten for the v2 format (same assertions, per-mode fields). No other existing test was changed.

### Phase 2 cuts

None yet.

---

## Phase 1 record (v1.0.0, kept for reference)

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

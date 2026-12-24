# Wickwarden — progress

## Phase 3 — The Ten Wards (Boss Rush), in progress

- **Branch:** `claude/loving-cerf-063z6p` (cut from `claude/tender-davinci-pvap9r`). Brief: `PHASE3_BRIEF.md` (GAME_BRIEF.md and PHASE2_BRIEF.md still apply). No pull request, no merge to the default branch, no tags.
- **v2 checkpoint:** branch `release/v2.0.0` at `8d1252c`, never committed to again. APK kept at `dist/archive/wickwarden-v2.0.0.apk`.
- **The difficulty work (v2.1.0) is merged in.** Another session finished Normal / Hard / Brutal on `claude/tender-davinci-pvap9r`; its commit `1ad911e` is merged here and that branch is not touched from here. It had already used the version name 2.1.0 (codes 11 and 12), so **the first Boss Rush build is v2.2.0, code 13**, not the brief's "v2.1.0". Every later gate moves up from there; the final build is 3.0.0. Boss Rush itself has one difficulty (`oneDifficulty`).
- **Toolchain this session:** Android SDK build-tools 36.0.0 + platform android-36 copied out of `cimg/android:2026.11.4` into `/opt/android-sdk`. Every build so far carries the same certificate (SHA-256 `2291ab1a…566bfb07`).

### Gates

| Milestone | State | Build |
|---|---|---|
| 1 analysis, Mode 2 baselines, design + audit | done | none |
| 2 shell + levels 1–2 | **done** | v2.2.0 (13), 742242 bytes, sha256 `8776ad59f46eb08911c602a7b1a35337da0341f1100c1392d5b8c4711e69463c` |
| 3 levels 3–6 | **done** | v2.3.0 (14), 795490 bytes, sha256 `abfba33e8319c1ab618577a1c16229ca0616551e685d31af06bc3e4f69ff92f8` |
| 4 levels 7–9 | **done** | v2.4.0 (15), 820066 bytes, sha256 `04e25e872fe41a2649be199245d237e886422d2efc7ec67f014e9642d85b2441` |
| 5 level 10 | **done** | v2.5.0 (16), 832354 bytes, sha256 `7847a16b201710ce45e988ca7dd8f745ab8e117d5d03511a3fae804a7dd3c85d` |
| 6 balance, second audit, proof | whole-run balance done once (below) | |
| 7 final v3.0.0 | | |

`READY` in `game/src/modes/bossrush/levels.ts` is how many wards a build opens (all 10 now). Every ward's code is in the bundle; a ward above `READY` shows as sealed.

### Milestone 2 log (v2.2.0)

- **What is in it:** the third mode card (furthest ward, fastest clear, wards broken, six achievements, ward-book), level select from the first launch with a quick draft, starter choice, two fights, intermission with trophy + two picks + 50% of missing health, save and resume at the intermission, pause, defeat, results, three exclusive actives × 5 tiers, two exclusive passives, one exclusive evolution, ten trophies.
- **Whole-run balance** (*Node, cloud machine; automated player that cannot die, 3 starters × 5 seeds, all ten wards; `BOSSRUN=1 npx vitest run tests/report/bossrun.test.ts`*). Before: a run took 7 to 17 minutes and wards 3–9 fell in 16–50 s. After per-tier damage values for every power (`DAMAGE_MUL`; single-target damage per second now 17 / 32 / 52 / 78 / 115 and 230 evolved for every damage power, `tests/report/bossdps.test.ts`) and health per ward (`BOSS_HP_MUL`): 17 to 36 minutes, median about 26. Every run holds an evolution by ward 7, 13 of 15 by ward 5.
- **Rule changes found by testing:** Vigil Flame now also gathers (slower) while walking, it did almost no damage before; the Abbess heals 2% per candle instead of 4%; an intermission always offers the passive a tier-3 power still needs to evolve; Ward-Sense no longer stretches danger marks (a boss's own charge kept its timing, so a stretched mark could lie) and softens blows by 5% a level instead.
- **Camera:** in this mode only, the camera frames Wick and the boss together (zoom 0.74–1), and stays on a falling boss.
- **Changes to Modes 1 and 2 and shared code:** `main.ts` (third mode, prerun and interlude screens, `oneDifficulty`; **bug fix for all modes: an announcement no longer shows through the pause screen**), `save.ts` (a `modes.bossrush` record; nothing else moves), `sim/sim.ts`, `sim/rng.ts` (state can be saved and restored), `sim/bossfw.ts` (optional `rhythm`), `sim/upgrades.ts` (one export), `sim/bot.ts` (a card policy for reports), `modes/index.ts`, `modes/rules.ts`, `modes/types.ts`, `render/renderer.ts` (optional camera hook, art swap), `art/atlas.ts` (a hit flash can be partly white; default unchanged), `styles.css` (Boss Rush rules only). Test change: `tests/rimepass.test.ts` checks the first two modes instead of "exactly two"; `testTimeout` raised to 120 s because the long simulations share a busy machine (no assertion changed).
- **Checks:** unit and simulation tests (*Node, cloud machine*): 428 passed, 11 skipped (the skipped ones are report tools), including all ten Mode 1 and nine Mode 2 baseline replays, exact. Browser checks (*headless Chromium, dev bundle*): 98 of 98 (fresh install, mode switching, v1.0.0 and damaged saves, four phone sizes). Touch-only smoke test of the production bundle (*headless Chromium*): all three modes pass, no test hooks in the bundle.
- **Heap** (*headless Chromium, after forced garbage collection*): DOM nodes and listeners stay flat over 14 enter/leave cycles in every mode. The JS heap still gains about 0.1 MB per run in all three modes, flattening; to be traced with heap snapshots in milestone 6.
- **Not verified on Android:** nothing in this file is an Android result.

### Milestone 3 log (v2.3.0)

- Wards 3–6 open: Sexton Marrowbell, Sir Pellam, Veyra, Grist. Each has view, art, music, effects, tests and NOTES.md (measured warnings, weak spots).
- Shared: a level may set how far its camera draws back (`zoomFar`: Grist 0.63, Veyra 0.66); the player's lightning is drawn at 45% in this mode so it does not hide the boss (`ModeView.boltAlpha`; Modes 1 and 2 keep 100%); a descent saved by an older build goes on through wards opened since.
- `tests/bossrush-full.test.ts`: whole descents over all ten real bosses with three starters, saved and resumed at every one of the nine intermissions and identical to an uninterrupted run, an empty field after every fight, every ward winnable from the level-select draft.
- Checks: 436 unit and simulation tests passed, 10 report tools skipped (*Node, cloud*); 98 of 98 browser checks and the touch-only smoke test (*headless Chromium, cloud*).
- The v2.2.0 commit's Actions run failed (two Canticle tests wrote debug files to a path that exists only on this machine; ward 7 was sealed in that build). Fixed in the next commit, whose run passed.
- Whole-run times after the merges (15 bot descents): 18 to 33 minutes, median about 25; every ward's median within 15 s of its target window or inside it.

### Milestone 4 log (v2.4.0)

- Wards 7–9 open: Canticle, Mother Sorrel, the Wyrd Three (camera draws back to 0.6 there so the acting sister stays in the frame).
- Sorrel's bot walks back within its powers' reach of her: an automated-player fix, not a balance change.
- Checks: 436 passed, 10 report tools skipped (*Node, cloud*); 98 of 98 browser checks and the touch-only smoke (*headless Chromium, cloud*).

### Milestone 5 log (v2.5.0)

- Ward 10 open: Umbra, four phases, eleven attacks, four arenas. The descent is complete: ten wards, victory at the end.
- Phase banners in this mode stay two seconds and leave when a boss falls (`briefBanners`; Modes 1 and 2 unchanged).
- Checks: 436 passed, 10 report tools skipped (*Node, cloud*); 98 of 98 browser checks, touch-only smoke, and the mode's fifteen screens at 412x915 and 360x640 without page errors (*headless Chromium, cloud*).

### How to resume

- Re-read the three briefs, this file and DESIGN.md. `git log --oneline` shows which level branches are merged. Per level: `game/src/modes/bossrush/levels/lNN_<id>/NOTES.md` when it is finished.
- Useful tools (from `game/`, after `npm run build:dev`): `node tools/bossrush/shots.mjs <level> out.png` (contact sheet of a fight), `node tools/bossrush/screens.mjs <dir>` (the mode's screens), `PART=fresh|switch|saves|phones node tools/shell-check.mjs` (parts can run side by side), `MODE=bossrush node tools/smoke.mjs <dir>/` (production bundle, touch only).
- **Next concrete action:** milestone 6: visual rounds, second audit in the design documents, performance, the small Rimepass memory growth, screenshots in `docs/screenshots/v3/`; then v3.0.0 (code 17).

---

## Phase 2 record (v2.0.0)

- **Branch:** `claude/tender-davinci-pvap9r` (the game lives only here; `release/v1.0.0` is the frozen v1 checkpoint, never committed to again)
- **Phase:** 2 — mode selection and a second world (brief: `PHASE2_BRIEF.md`; `GAME_BRIEF.md` still applies)
- **Current milestone:** Phase 2 is complete (v2.0.0). **v2.1.0 adds three difficulty levels to both modes** (requested after playing v2.0.0) and is the delivered build.
- **Current working build:** `dist/wickwarden.apk` — **v2.1.0** (versionCode 12), 594786 bytes, sha256 `10ecbc05d63676479f325760f186bbd959662497170dee5c43ae1dbaeabdf9b3`. Signed by the same certificate as v1.0.0 (SHA-256 `2291ab1a…566bfb07`), so it installs over v1.0.0, v2.0.0 and every interim build. v1.0.0 is kept at `dist/archive/wickwarden-v1.0.0.apk`.
  - Link: https://github.com/Ntharun1978/pocket-survivor/blob/claude/tender-davinci-pvap9r/dist/wickwarden.apk
  - Actions runs: v2.1.0 build commit `a69ceef` https://github.com/Ntharun1978/pocket-survivor/actions/runs/50330455061 (success); v2.0.0 final source `b7bc0b4` https://github.com/Ntharun1978/pocket-survivor/actions/runs/50298941428 and final commit `8d1252c` https://github.com/Ntharun1978/pocket-survivor/actions/runs/50302048450 (both success).
- **Not verified on Android:** nothing in this file is an Android result.
- **Next concrete action:** milestone 6: visual rounds, second audit in the design documents, performance, the small Rimepass memory growth, screenshots in `docs/screenshots/v3/`; then v3.0.0 (code 17).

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

### Milestone 3 — Mode 2 vertical slice, v1.2.0 (done)

- **Mode 2 is *The Rimepass*** (`game/src/modes/rimepass/`): Wick escorts the Emberwain, a walking iron hearth, up a frozen road. Design: DESIGN.md "Mode 2 — The Rimepass" and `docs/MODE_DIFFERENTIATION.md`.
- **In the slice:** the road world (five legs laid out, the first two playable: Pinefoot and the Frozen Tarn), the **Hearthring** (the wain walks only while Wick is in its ring; Heat 0–100 burns as it walks and sets the ring's size; Rime builds outside the ring, slows in two steps and bites at 100), coal caches, icebound caches, deep snow off the road, the First Waystone (a gate that offers one of seven gifts through the card flow), three enemies (Rimeling packs that circle then close, Cinderthieves that steal Heat from the wain and run, Hailcallers whose marked hail leaves cold ground), two exclusive skills with five tiers each (Emberleash → Sunwheel with Banked Coals; Rimepick), three exclusive passives (Banked Coals, Wool & Wax, Hobnail Boots), the Thermal Shock synergy, its own HUD (road bar, Heat, Rime), its own sound effects, climb music and wind ambience, its own mode card. The wain stops for good at the Tarn (height 4200): the run then lasts until defeat, so no victory, unlock or false record can be saved by this build.
- **Reusable for the next phase:** `game/src/sim/encounters.ts` (`EncounterScript`: a run as marks on any growing measure, gates that hold until done) drives the road; gifts go through `sim.offerCards()`.
- **Design changes made while building (DESIGN.md still shows the old numbers — sync first thing in milestone 4):** wain speed 16 (was 24), Heat burn 0.8/s (was 0.5); Emberleash damages on touch (14/19/20/22/24, 28 evolved; 0.4 s per foe) instead of per second; Rimepick swings at the nearest foe and only *leans* the way Wick walks (walking-direction aiming made it unusable for the bot and would be for a thumb), arc half-angle 1.13/1.4 rad, cooldown 0.95–0.8 s; Rimelings hop 35% faster while taking their place and close after 11 s at the latest; pressure ramps from 45% over the first 70 s; on a first climb Rime builds and bites at half strength for 75 s; the snow is drawn at blue hour (violet dusk at the foot, paling toward the summit) instead of daylight so fire and the ring read strongly; slice pool: actives Emberleash, Rimepick, Stormcall, Will-o'-Wisps, Cinder Flask, passives Banked Coals, Wool & Wax, Hobnail Boots, Bright Wick, Quick Hands, Hearthstone, boons Hearth Ember, Kindle, Stoke (+25 Heat).
- **Delegated to Opus 5.5 subagents and reviewed by me:** world sprites, all eight standard enemies' and both elites' sprites, icons (contact sheets), and all Mode 2 sound: 77 effects, climb / gate / final-boss music, wind ambience, two stingers (checked with my own run of `tools/audio-check.mjs`: PASS; not listened to by a person). Boss sprites are not drawn yet.
- **Results (platform-labelled):**
  - *Node (vitest), cloud machine:* 116 tests pass, 2 skipped (balance reports). 35 new in `tests/rimepass.test.ts`: registration and pool, ring / Heat / Rime / frostbite, snow, pass limits, coal and both cache kinds, `EncounterScript`, the Waystone gate and every gift, Kindled Start, spawning by height, the three enemies, every tier of both skills, Sunwheel, shards, Thermal Shock, no pool leakage either way, Mode 1 unchanged after a Mode 2 run, whole bot climbs, defeat and restart, determinism. **All ten Mode 1 baseline replays still match v1.0.0 exactly.**
  - *Node, bot, cloud machine (`RIME_REPORT=1 npx vitest run tests/report/rime`):* 15 climbs (3 starters × 5 seeds, 420 s): 14 reach the Tarn gate alive, first level-up 10–31 s. Bot results, not human play.
  - *Headless Chromium, cloud machine, dev bundle (`tools/shell-check.mjs`):* 60 of 60 with both modes (cards, play, pause, Back, background, give up, results, journal, release of the mode on exit, repeated switching, v1.0.0 save, four screen sizes). Re-run on the final slice code: 60 of 60.
  - *Headless Chromium, cloud machine, production bundle, touch only (`tools/smoke.mjs`, `MODE=rimepass tools/smoke.mjs`):* both modes: two level-ups, pause on background, Back, save survives a restart, no test hooks, no console errors.
  - *APK static checks, cloud machine:* `apksigner verify` OK (v2+v3), same certificate, `com.wickwarden.game`, versionCode 7, versionName 1.2.0, minSdk 26, targetSdk 36; `index.html` inside the APK byte-identical to the bundle the smoke tests played.
  - *Android device:* **not tested.**
- Screenshots (*headless Chromium, cloud machine*): `docs/screenshots/slice-v1.2.0/`.
- **Known gaps in the slice:** Stormcall is the safest starter here until armoured enemies arrive; the bot evolves Sunwheel as early as 2:30; no crowded-combat performance run for Mode 2 yet (milestone 5).

### Milestone 4 — Mode 2 full content, v1.3.0 (done)

- **The whole pass is playable.** Five legs, two Waystones, two elites, two gatekeepers and the final boss on the summit; a climb can be won, and a won climb saves its records, achievements and the Kindled Start. The "preview build" notice is gone.
- **Enemies (8 standard, all in):** Rimeling, Cinderthief, Hailcaller (from the slice), Rimeskater (shows a line, skates it, leaves black ice), Galewing (circles, dives a marked lane, throws Wick), Bergback (plate that only melts in warmth; stomp band), Driftmaw (buried in the road; bites if stepped on in the cold, wakes harmlessly in the ring), Hushflake (threads that shield other Rime until warmth cuts them). **Elites (2):** the Quencher (drinks Heat, chokes if hurt enough while inhaling, a breath that can choke the ring) and the Whitestag (three marked charges that leave walls of ice pillars).
- **Gatekeepers (2):** the Tarnmother (under the lake ice; breach, icicle fan, tail sweep, floes, undertow) and Auld Cairn (armoured unless warm; boulders that stay as walls, stomp bands, a rebounding roll, and it steals the Hearthring). **Final boss:** Vhaldrim, the Winter Coil (a head and fifteen body lengths that are a moving wall; three phases; eight attacks: frost breath, tail whip, spine burst, lunge, eggs, quench, burrow, and the ultimate Stillwinter; three sky-braziers to light, which are shelter and burn the coil; entrance, own bar and music, defeat and the Skyhearth scene).
- **Environment and events:** black ice (leg 2), wind lanes (leg 3 and the Coil's last phase), blocking pillars and boulders, open water, Whiteout (twice), Avalanche (twice).
- **Skills:** Thawburst (third starter) and Coalpot with five tiers each, Geyser Heart (Thawburst + Wool & Wax), Web of Embers (Emberleash + Coalpot). With the slice's content that is 4 exclusive actives, 3 exclusive passives, 2 exclusive evolutions (Sunwheel, Geyser Heart), 2 synergies (Thermal Shock, Web of Embers). Pool: 7 actives for 5 slots, 6 passives for 4.
- **Boss framework for any mode:** `game/src/sim/bossfw.ts` (`BossSpec` / `BossBrain`: introduction, health-mark phases, weighted attack table with cooldowns and readiness, forced specials, interrupt), used by all three Rimepass bosses; `EncounterScript.skip()` for scripted starts.
- **Design changes made while building (DESIGN.md is synced):** the wain walks 18 u/s and burns 0.7 Heat/s; **the fire mends** 0.5 health/s inside the ring (a 15-minute climb with 120 health needed a steady way back that belongs to the mode's own mechanic); **fire softens armour** (a heated foe has lost half its armour, so fire builds are not locked out of armoured targets while the pick still ignores armour); elites and bosses have fixed health instead of health that grows with the clock (fights were up to nine minutes long for slow climbs); boss health 3400 / 8000 / 22000 (was 9000 / 14000 / 52000 on paper); the summit is paving r 520 with the wain 450 from the Skyhearth, coil radii 330 → 215, braziers at r 250, 15 lengths; the Tarnmother surfaces for 4.2 s, may breach twice in a row and never under the wain; one roll of Auld Cairn can hurt only once; the Quencher drains 3 Heat/s within 320 and chokes the ring to ×0.55; Thawburst charges by the fire from tier 1 (20/s, 34/s in the cold) and hits harder (100–210); Coalpot tiers 3 and 5 really keep two and three pots alive; kinds that wait to be hunted are capped alive (2 Hailcallers, 2 Hushflakes, 2 Bergbacks, 3 Galewings, 3 Cinderthieves, 5 Rimeskaters); alive cap 22 + 5 per leg; pressure ×0.6 beside an elite, ×0.3 at a gate (no thieves or heavy kinds), none during the Coil; a heart ember at each of the Coil's phase changes; avalanche lanes no longer leave drifts; Hushflake threads only reduce damage; taking a gift mends 30; the camera looks at the Skyhearth during the closing scene.
- **Delegated to Opus 5.5 subagents and reviewed by me on contact sheets:** the Tarnmother and Auld Cairn sprite sets (`art/midbosses.ts`), the Winter Coil, Skyhearth, pot and geyser sprites (`art/coil.ts`). All simulation, view, sound mapping, balance and tests are mine.
- **Results (platform-labelled):**
  - *Node (vitest), cloud machine:* **178 tests pass**, 3 skipped (balance reports). 62 new in `tests/rimepass-full.test.ts`: the boss framework, `EncounterScript.skip`, each new enemy's movement and attack with its warning time, both elites, each gatekeeper's every attack, special, armour rule, reward and the gate opening after the gift, the Winter Coil's entrance, body, each attack of each phase, braziers, Stillwinter with and without shelter, eggs, defeat and victory, "every damaging mark in the three boss fights warns for at least 0.9 s", the Tarnmother being up for more than a third of a fight, wind, whiteout, avalanche, black ice, pillars, every tier of Thawburst and Coalpot, Geyser Heart, Web of Embers, fire softening armour, the pool and no leakage into Mode 1, nine whole bot climbs, determinism. **All ten Mode 1 baseline replays still match v1.0.0 exactly.**
  - *Node, bot, cloud machine (`RIME_DBG=1 BRIEF=1 SEEDS=1,2,3,4,5,6 npx vitest run tests/report/rimedbg`):* 18 whole climbs (3 starters × 6 seeds): **12 victories** in 697–1074 s (emberleash 4 of 6, rimepick 4 of 6, thawburst 4 of 6); the 6 defeats: 4 at the Winter Coil (17–37% left), 1 at Auld Cairn, 1 near the Whitestag. An exclusive evolution in 11 of 18 climbs (Sunwheel 4, Geyser Heart 7). Bot results, not human play.
  - *Headless Chromium, cloud machine, dev bundle:* one complete bot climb through the real app (Emberleash): victory at 18:59, level 23, both gatekeepers and the Coil recorded in the save, six achievements, Kindled Start unlocked, Sunwheel in the Waybook, no console errors. Staged scenes of every enemy, elite, boss attack, phase, event and new skill were captured and reviewed (four capture scripts, no console errors); fixed from them: decorative ice that looked like black ice, the Tarnmother breaching onto the wain, a pale lake, pink Mode 1 boss bars (each boss has its own bar now), banners over the Heat gauge during boss fights, the coil's path running over the wain, the camera missing the Skyhearth at victory.
  - *Headless Chromium, cloud machine, dev bundle (`tools/shell-check.mjs`):* 60 of 60 (both mode cards, play, pause, Back, background, give up, results, journal, release on exit, repeated switching, v1.0.0 save, four screen sizes).
  - *Headless Chromium, cloud machine, production bundle, touch only (`tools/smoke.mjs`, `MODE=rimepass tools/smoke.mjs`):* both modes: two level-ups, pause on background, Back, save survives a restart, no test hooks, no console errors.
  - *Audio, headless Chromium, cloud machine (`tools/audio-check.mjs`):* PASS (all effects and tracks render clean; 600-call stress stays at the 28-voice cap). Not listened to by a person.
  - *APK static checks, cloud machine:* `apksigner verify` OK (v2+v3), same certificate, `com.wickwarden.game`, versionCode 8, versionName 1.3.0, targetSdk 36; `index.html` inside the APK byte-identical to the bundle the smoke tests played.
  - *Android device:* **not tested.**
- Screenshots (*headless Chromium, cloud machine, dev bundle, 412×915*): `docs/screenshots/full-v1.3.0/` — four from the real bot climb and its results screen, four staged scenes of the Winter Coil (marked "staged": the hero was given 9000 health and the boss's health was set by the capture script). The full v2 set comes in milestone 5.
- **Known gaps going into milestone 5:** the Part 3 audit is not written yet; no crowded-combat performance run for Mode 2 yet; the bot loses a third of its climbs, mostly in the Coil's last phase; the first-climb coach tips can still be on screen when a staged capture jumps ahead (not in a real climb); `docs/BOSS_RUSH_NOTES.md` is not written yet.

### Milestone 5 — polish and proof (done)

- **Originality audit repeated after implementation:** `docs/MODE_DIFFERENTIATION.md` Part 3 answers the five questions for every new enemy, elite, boss, environmental mechanic, event, exclusive skill, passive, synergy and gift, and lists the building blocks the two modes share. Two enemies came out too close to something existing and were **redesigned**: the Galewing (its dive was a Thornback charge with wings; it now takes its station on the fire's side of Wick and dives outward, so a hit throws him out of the warmth) and the Hailcaller (a Bog Eye lob with cold ground; when Wick is out in the cold its hail now falls on his way back to the fire).
- **Balance changes** (DESIGN.md is synced): the fire mends 0.6 health/s (was 0.5) and the Hearth Kettle adds 1.2/s; the Winter Coil's body can bruise at most once per 1.2 s (three hits in a second were possible); **an elite still alive 170 below a gate breaks off** without its reward, so an elite and a gatekeeper are never fought at once (a browser climb died to the Quencher draining Heat during the Tarnmother fight); a heart ember lies by the wain when each gatekeeper wakes.
- **Automated player:** no longer camps in its own Coalpots, meets the Tarnmother on the ice instead of from the shore, holds the Emberleash chain across a gatekeeper, and walks to coal when the fire is nearly out. Before these last three changes one climb in 36 neither won nor lost within 25 minutes (the bot stood where neither side could reach the other); now every climb ends.
- **Performance work:** the Hearthring outline was re-tessellated every frame (about 360 KB of vertex data per frame) and the footprints likewise; the ring is now drawn once and animated by transform, footprints are redrawn 8 times a second. Buffer upload on an empty road fell from about 719 to 233 KB per frame (headless Chromium, cloud). Lightning bolts are the largest remaining upload in a crowded scene and are the same code as in Mode 1.
- **Three rounds of visual review** on contact sheets of real bot climbs (headless Chromium, cloud machine). Round 1 found and fixed: announcement text showing through the level-up heading, Rimeskater trails reading as stepping stones, the wrong leg named on the defeat line, the Quencher overlapping the Tarnmother. Round 2 confirmed those fixes, the Sunwheel and the trails. Round 3 (the final set and the Mode 1 / Mode 2 pairs): the "victory" frame was really the results screen and the Geyser Heart frame came from a stalled fight; both were recaptured (the second led to the bot changes above). Side by side the two modes do not look alike: a dark fen with pink danger marks against a pale blue-hour snow road with an orange ring and crimson marks.
- **Screenshots, sequence and recording:** `docs/screenshots/v2/` (its README says which climb each frame comes from): mode selection, the empty pass, early combat, seven of the eight standard enemies in frames of their own (the Hushflake has none), both elites, both mid-bosses (three frames each), the four new skills, a synergy, both exclusive evolutions, late combat, the Winter Coil's entrance and two frames of each of its three phases, victory scene and results, defeat and results, four Mode 1 / Mode 2 pairs, an eight-frame Thawburst sequence, a one-minute recording, two staged stress frames.
- `docs/BOSS_RUSH_NOTES.md` written (one page: what a mode is, the three things already in place for Boss Rush, a suggested shape, open decisions).

### Milestone 6 — final rebuild and handover, v2.0.0 (done)

Results on the final source (commit `b7bc0b4`), each labelled with its platform:

- *Node (vitest), cloud machine:* **180 tests pass**, 3 skipped (balance reports). **All ten Mode 1 baseline replays still match v1.0.0 exactly.**
- *Node, bot, cloud machine (`RIME_DBG=1 BRIEF=1 SEEDS=1,…,12 npx vitest run tests/report/rimedbg`):* 36 whole climbs (3 starters × 12 seeds): **31 victories** in 705–1441 s, median 844 s (Emberleash 9 of 12, Rimepick 11, Thawburst 11); 5 defeats: 3 at the Winter Coil, 1 at the Tarnmother, 1 on leg 4; none unfinished. An exclusive evolution in 18 of 36 climbs (Sunwheel 11, Geyser Heart 8). Bot results, not human play.
- *Headless Chromium, cloud machine, dev bundle, whole bot climbs through the real app:* six climbs for the screenshot set (five victories at 12:43–17:23, one defeat on the summit at 14:30) and one Mode 1 night (victory at 10:57; the same seed took 10:58 through the v1.1.0 shell). No console errors in any of them. A seventh climb, on the earlier bot, was stopped by me after 19 minutes with the bot stuck at the Tarnmother; that is the stall the bot changes removed.
- *Headless Chromium, cloud machine, dev bundle (`tools/shell-check.mjs`):* 60 of 60 (both mode cards, play, pause, Back, background and return, give up, results, journal, release of the mode on exit, repeated switching, a v1.0.0 save arriving through the page, corrupted saves, four screen sizes).
- *Leaks, same platform:* after every enter → play → leave cycle the stage is back at its idle display-object count with 0 mode textures. JS heap after a forced collection, 12 alternating cycles: 18.8 → 22.0 MB. Per mode: ten Gloamfen cycles 11.7 → 13.4 MB and flat by the end; 36 Rimepass cycles 13.4 → 22.6 MB, slowing all the way (+5.4, +2.4, +1.4 MB per twelve cycles) but not yet flat. No retained simulation, sprite or texture was found; what still grows was not identified.
- *Headless Chromium, cloud machine, production bundle via file://, touch only (`tools/smoke.mjs`, `MODE=rimepass tools/smoke.mjs`):* both modes: two level-ups, pause on background, the stick released, Back, save survives a restart, no test hooks, no console errors.
- *Stress, headless Chromium with software WebGL, cloud machine, 412×915 (`tools/perf-rimepass.mjs`; cloud measurements only, they say nothing reliable about a phone):* 200 mixed Rime + five maxed skills (three evolved) in a whiteout: simulation 2.3 ms and draw submission 6.2 ms per frame on average (p95 4.6 / 10.1 ms), frame interval 60 ms; the Winter Coil's third phase with braziers and a crowd: 1.2 / 3.7 ms (p95 2.7 / 6.1), 45 ms. Measured one build earlier: with 4× CPU throttling 16.0 / 26.6 ms and 6.4 / 15.1 ms; with reduced effects 2.6 / 5.9 ms and 1.1 / 3.0 ms. The frame interval is set by software rasterisation. Mode 1's own stress run for comparison: 1.6–1.9 / 2.5–2.8 ms. Mode 2 submits more than twice the draw work of Mode 1 in its worst scene.
- *Audio, headless Chromium, cloud machine (`tools/audio-check.mjs`):* PASS (every effect and track of both modes renders clean; 600-call stress stays at the 28-voice cap). Not listened to by a person.
- *APK static checks, cloud machine:* `apksigner verify` OK (v2+v3), same signer certificate as v1.0.0, `com.wickwarden.game`, versionCode 10, versionName 2.0.0, minSdk 26, targetSdk 36; the `index.html` inside the APK is byte-identical to the bundle the smoke tests played; only the four Android bridge names, no test hooks. The committed file's sha256 was re-checked after the commit.
- *Android device:* **not tested.** Installing over v1.0.0 and the save migration are verified only in Node tests (the real v1.0.0 save fixture, a fresh install, corrupted saves) and in headless Chromium (a v1.0.0 save arriving through the page).

### v2.1.0 — difficulty levels for both modes (done)

Asked for after v2.0.0 was played: more mobs and faster elites, mid-bosses and final bosses, selectable, for both modes. Design: DESIGN.md "Difficulty levels".

- **Three levels per mode: Normal, Hard, Brutal**, picked with three buttons on the mode card and remembered per mode. The card's pips, best time, most kills and boss status follow the level picked; a small diamond marks a level that has been won. The pause and results screens name the level; the journal has a "By difficulty" table.
- **Six dials** (`game/src/sim/difficulty.ts`): spawn rate (and surge sizes), alive cap, pace of elites and bosses, tempo of their attacks (rests and cooldowns shorten), health of everything hostile, damage to the hero. Normal is all ones.
- **Why health and damage were added to what was asked:** with only more mobs and faster bosses the bot won Mode 1 about as often as on Normal (14 and 15 of 18), because the extra kills carried it to level 36–40 instead of 32. A bigger crowd has to be tougher to be a threat.
- **Each mode has its own values.** The Rimepass uses smaller crowd, health and damage steps than the Gloamfen: tied to the Hearthring, Wick cannot outrun a crowd there, and the shared values left the bot 1 win in 18 on Brutal with deaths inside the first minute.
- **Fairness rules kept:** warning times are never shortened (tested for every boss mark on Brutal); the extra crowd swells in over the first 90 seconds; a marked charge ends where its mark ends. A test written by a subagent caught the Whitestag's charge running 78–156 units past its mark on Hard and Brutal; fixed before the build.
- **Saving:** each mode's record gained `difficulty` and `levels[3]`; the existing fields stay totals and bests over all levels; everything saved before v2.1.0 is read as Normal. Same format version and key, so v2.0.0 and v1.0.0 saves carry over.
- **Mode 1 changes:** on Normal, none (all ten recorded v1.0.0 replays still match exactly). Hard and Brutal are new. The mode card gained the level buttons; on the smallest screens (under 600 px tall) the card's art, padding and stat tiles are a few pixels tighter to make room; the description is not shortened.
- **Delegated to Opus 5.5 subagents and reviewed by me:** `game/tests/difficulty.test.ts` (21 tests) and the DESIGN.md / README.md sections. The simulation, save, interface and `tests/difficulty-save.test.ts` are mine.
- **Results (platform-labelled):**
  - *Node (vitest), cloud machine:* **208 tests pass**, 3 skipped (balance reports): the 180 from v2.0.0, 21 on the dials (identical runs with and without the option on Normal, determinism on Brutal, more arrivals per level in both modes, alive caps, elite and boss pace, shorter rests for the Snuffer, Noctua, the Quencher, the Whitestag and all three Rimepass bosses, unchanged warning times, the Coil's faster circle, health and damage dials, the Rimepass's own values, the 90-second swell) and 7 on saving (v2.0.0 and real v1.0.0 saves read as Normal, records per level, first win on a level, repair of damaged values).
  - *Node, bot, cloud machine, 18 runs per cell (3 starters × 6 seeds; `DIFF=n` with the two report commands in the README):* victories — **Gloamfen:** Normal 16, Hard 9, Brutal 5. **Rimepass:** Normal 15 or 16 (31 of 36 over twelve seeds), Hard 11, Brutal 3. Most enemies alive at once in the Gloamfen rose from 54–107 on Normal to about 100–190 on Brutal. The Rimepass Hard and Brutal figures were measured before the Whitestag charge fix (which only shortens that charge to its mark) and were not re-run after it. Bot results on small samples (a cell can move by two or three wins between seeds), not human play; the Hard figure for the Gloamfen was measured before Brutal's last adjustment and Hard itself did not change after it.
  - *Headless Chromium, cloud machine:* `shell-check` **60 of 60** on the dev bundle of the final source (mode selection, both modes start to finish, switching, leak and heap checks, v1.0.0 and corrupted saves, card fit at 360×640, 320×568, 412×915 and 600×960). Its first run on this build failed one check: with the level buttons added, the Gloamfen card at 320×568 cut the description to three lines. The smallest-phone layout was tightened instead (art, padding, stat tiles), the check passes, and the card was measured at Normal and Brutal on both modes at three sizes. Both production smoke runs (Gloamfen and `MODE=rimepass`) pass all nine checks with no console errors and no test hooks. Audio was not re-run (no audio change).
  - *APK static checks, cloud machine:* `apksigner verify` OK (v2+v3), same certificate, `com.wickwarden.game`, versionCode 12, versionName 2.1.0, targetSdk 36; `index.html` inside the APK byte-identical to the production bundle; no test hooks. Committed file's sha256 re-checked after the commit.
  - *Android device:* **not tested.**
- **Version codes:** 11 was an interim v2.1.0 build pushed in commit `a10bd61` before the card fix; the delivered build is 12, so it installs over 11 as well.
- **Not done in this build, said plainly:** no new screenshots of Hard or Brutal play were committed; the levels were tuned with the bot only and have not been felt by a person; the bot's Mode 2 stalls seen once on Brutal before the per-mode values (a climb that neither won nor lost in 25 minutes) were not re-checked over twelve seeds.

### Outstanding after Phase 2

- Never run on a phone (see above).
- The Tarnmother fight is uneven for the bot: 30 of 34 fights took 42–149 s, four took 194–602 s, all with fire-led builds (Emberleash, or Thawburst with little else) that rarely touch her while she is under the ice. Whether a person has the same trouble is unknown; if so, the first lever is how long she stays surfaced (`TARN.up`, 4.2 s).
- The slow JS-heap growth across Rimepass sessions described above.
- Hatchlings from the Winter Coil's eggs that are still alive when it falls stay standing through the Skyhearth scene (harmless; they should break with it).
- The bot wins 31 of 36 climbs; a first-time player will find Mode 2 harder than that suggests, as its difficulty label (3 of 5, "Demanding") says.

### Mode 1 changes and bug fixes in Phase 2

Changes for multi-mode integration (none of them touches how a night plays; the baselines prove that):

1. **The title screen became the mode selection screen.** The live clearing behind the old title is gone, because no mode is loaded there; the Gloamfen card carries an animated illustration instead. *Grimoire* is opened from the card's achievement row, *Settings* from the bottom of the screen. The results screen's *Title* button is now *Modes*.
2. **Achievements were added for Mode 1** (v1.0.0 had records, evolutions and secrets but no achievement list): First Dawn, Tempest Crown, Pyre Halo, Dawnpiercer, Shatter, Flashfire, Three Lights (a dawn with each starter), Every Lamp Burns. All but the last are credited from an existing v1.0.0 save; the lamp one needs a new night, because v1.0.0 did not keep that fact.
3. **The Grimoire** now also lists achievements, elites and Noctua felled, under the same records as before.
4. **Results screen:** new achievements are announced; the first-dawn line reads "Unlocked: Second Thoughts" instead of "Boon earned: Second Thoughts".
5. **Starter choice** plays the title music until a power is chosen (it used to be the title screen's music carrying over; same sound, now set explicitly).
6. **Saving** moved to the v2 format described above.
7. **Leaving a night** (to mode selection) now frees the fen's sprites and scenery; coming back rebuilds them (a fraction of a second on the cloud machine).

8. **Shared engine additions for Mode 2** (Mode 1 does not use any of them; the baselines prove its nights are unchanged): enemies have a stun timer and remember which power set them burning; a mode can own pickups (crystal kind 3+), ground effects, skills (`registerSkill`), run perks, frame and pose overrides and a ground tint; line-shaped danger marks can hurt enemies; a banner steps aside when a mode offers reward cards.

9. **Shared engine additions in milestone 4** (again unused by Mode 1): `sim/bossfw.ts` (new file), `EncounterScript.skip()`, an optional camera focus a mode's view may give the renderer (`ModeView.focus`), boss-bar styles keyed by boss kind and a lower banner position while a mode with extra gauges shows a boss bar (`styles.css`; Mode 1's bar and banner rules are unchanged).

10. **Announcements wait behind card choices** (milestone 5; `main.ts`, `styles.css`): while level-up or gift cards are on screen the announcement banner is hidden, so its text can no longer show through the card heading. This is shared interface code, so it applies to Mode 1 too; it changes nothing in how a night plays (baselines exact).

Bug fixes: none were needed in Mode 1.

Test changes: the two v1 saving tests in `tests/run.test.ts` were rewritten for the v2 format (same assertions, per-mode fields). No other existing test was changed.

### Phase 2 cuts

None. All targets are in: 8 standard enemies, 2 elites, 2 mid-bosses, a three-phase final boss with eight attacks, 4 exclusive active skills × 5 tiers, 3 exclusive passives, 2 exclusive evolutions, 2 synergies, 2 environmental mechanics and more, 2 dynamic events. No third-mode content exists in the build.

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

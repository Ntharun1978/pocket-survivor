# Wickwarden — screenshots and recording

**v3.0.0, the Ten Wards (ten bosses): see [v3/](v3/README.md).** **v2.0.0, Mode 2 (the Rimepass), and Mode 1 beside Mode 2: see [v2/](v2/README.md).** Earlier Phase 2 sets: [baseline-v1/](baseline-v1/), [shell-v1.1.0/](shell-v1.1.0/), [slice-v1.2.0/](slice-v1.2.0/), [full-v1.3.0/](full-v1.3.0/). The rest of this page is the v1.0.0 set (Mode 1).

**Platform for everything in this folder: headless Chromium on the cloud build machine (software WebGL), running the same game bundle that is packed into the APK, at phone viewport sizes. None of these are Android captures.** The game has not been run on an Android device yet.

Each numbered set is one ordinary night played start to finish by the automated player (it only steers and picks cards; no cheats), captured by `game/tools/screenshots.mjs`.

| | 412×915 (tall, 20:9) — Stormcall start | 360×640 (16:9) — Ember Moths start |
|---|---|---|
| Menu | [01-title](412x915/01-title.jpg) | [01-title](360x640/01-title.jpg) |
| Starter choice | [02-starter-choice](412x915/02-starter-choice.jpg) | [02-starter-choice](360x640/02-starter-choice.jpg) |
| Early combat | [03-early-combat](412x915/03-early-combat.jpg) | [03-early-combat](360x640/03-early-combat.jpg) |
| Upgrade cards | [04-upgrade-cards](412x915/04-upgrade-cards.jpg) | [04-upgrade-cards](360x640/04-upgrade-cards.jpg) |
| Late wave | [05-crowded-late-wave](412x915/05-crowded-late-wave.jpg) | [05-crowded-late-wave](360x640/05-crowded-late-wave.jpg) |
| Evolved lightning (Tempest Crown) | [06-evolved-lightning](412x915/06-evolved-lightning.jpg) | [06-evolved-lightning](360x640/06-evolved-lightning.jpg) (from a second 360×640 night started with Stormcall) |
| Boss arrives | [07-boss-arrives](412x915/07-boss-arrives.jpg) | [07-boss-arrives](360x640/07-boss-arrives.jpg) |
| Boss, phase 2 (Eclipse) | [08-boss-eclipse](412x915/08-boss-eclipse.jpg) | [08-boss-eclipse](360x640/08-boss-eclipse.jpg) |
| Boss, phase 3 (Hollow) | [09-boss-hollow](412x915/09-boss-hollow.jpg) | [09-boss-hollow](360x640/09-boss-hollow.jpg) |
| Results | [10-results](412x915/10-results.jpg) | [10-results](360x640/10-results.jpg) |
| Grimoire | [11-grimoire](412x915/11-grimoire.jpg) | [11-grimoire](360x640/11-grimoire.jpg) |
| Pause | [12-pause](412x915/12-pause.jpg) | [12-pause](360x640/12-pause.jpg) |
| Settings | [13-settings](412x915/13-settings.jpg) | [13-settings](360x640/13-settings.jpg) |

- **Frame sequence:** [412x915/sequence-thunderclap.jpg](412x915/sequence-thunderclap.jpg) — eight consecutive frozen frames (about 30 ms of game time apart) of an evolved lightning cast: charge marks, bolts, impact flash, fading sparks.
- **Recording:** [recording-first-minute.webm](recording-first-minute.webm) — the opening of a night with the first level-up cards picked by real taps, 412×915. Recorded in software-rendered headless Chromium at about 25–30 frames per second; its smoothness says nothing about a phone.
- **Stress test (staged, not ordinary play):** [stress-test/crowd-200-enemies.jpg](stress-test/crowd-200-enemies.jpg) and [stress-test/boss-plus-crowd.jpg](stress-test/boss-plus-crowd.jpg) — `game/tools/perf.mjs` gives the hero five maxed skills (three evolved) and fills the field with 200+ deliberately tough enemies, then brings the boss in on top. Used for the performance measurements and to check that the hero and the danger marks stay readable.
- **Production bundle, real touch events:** [production-smoke/](production-smoke/) — captures from `game/tools/smoke.mjs`, which plays the exact page packed into the APK (no test hooks) with synthetic touch input. The files there now come from the v2.0.0 page, last run in Mode 2 (`MODE=rimepass`): mode selection, starter choice, combat, both level-up card screens, the frames right after resuming, and the pause screen after a simulated trip to the background. 412×915.

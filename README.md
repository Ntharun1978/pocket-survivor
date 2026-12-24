# Wickwarden

An original one-thumb survival game for Android, with two modes chosen from a mode selection screen (v2.1.0).

- **The Gloamfen.** You are Wick, the last lamplighter: hold the clearing through one long night while the Gloam pours out of the black water, until Noctua, the Hollow Moon, comes down to put your lantern out. A night lasts about 11 to 13 minutes. This is the v1.0.0 game, unchanged.
- **The Rimepass.** Walk the Emberwain, an iron hearth on legs, up a frozen pass to relight the Skyhearth. The wain only walks while you stand in its ring of warmth; the cold outside it slows, numbs and bites; the ring is as large as the fire is fed. Two gatekeepers hold the road and the Winter Coil is wound around the summit. A climb lasts about 12 to 18 minutes.
- **Three difficulty levels per mode: Normal, Hard, Brutal.** Picked on the mode card; Hard and Brutal bring more enemies at once, tougher and harder-hitting foes, and elites and bosses that move faster and rest less between attacks (warning times stay the same). Records are kept per level.

- **Download:** [`dist/wickwarden.apk`](dist/wickwarden.apk) (test-signed, personal use only)
- **Design sheet:** [`DESIGN.md`](DESIGN.md) · **Progress and test log:** [`PROGRESS.md`](PROGRESS.md)
- **Screenshots and recording:** [`docs/screenshots/`](docs/screenshots/README.md) (v2 set: [`docs/screenshots/v2/`](docs/screenshots/v2/README.md))
- **How the two modes differ, and the originality audit:** [`docs/MODE_DIFFERENTIATION.md`](docs/MODE_DIFFERENTIATION.md) · **Notes for the next mode:** [`docs/BOSS_RUSH_NOTES.md`](docs/BOSS_RUSH_NOTES.md)
- **What was made and what was sourced:** [`docs/CREDITS.md`](docs/CREDITS.md)

## Install on a phone

1. On the phone, open `dist/wickwarden.apk` on GitHub while signed in and tap **Download raw file** (the download icon, or **View raw**).
2. Open the downloaded file. Android asks to allow installs from your browser or file manager: tap **Settings**, turn on **Allow from this source**, go back and tap **Install**.
3. Play Protect may warn that it does not recognise the developer, because the app is signed with a throwaway test key. Choose **Install anyway** (sometimes under **More details**).
4. Open **Wickwarden**. It needs no account, no network and no permissions.

A newer build installs over an older one and keeps your save, because every build is signed with the same committed test key. v2.0.0 installs over v1.0.0 and carries its records, unlocks and settings into the Gloamfen's record (checked in tests and in headless Chromium against a real v1.0.0 save; not yet on a phone). The v1.0.0 APK is kept at [`dist/archive/wickwarden-v1.0.0.apk`](dist/archive/wickwarden-v1.0.0.apk).

## How it is built

| Part | Where | What |
|---|---|---|
| Game | `game/` | TypeScript + PixiJS 8, bundled by Vite into one self-contained `game/dist/index.html` |
| Simulation | `game/src/sim` | Deterministic and seedable; no rendering, so whole runs are played in tests |
| Modes | `game/src/modes` | One folder per mode (rules, world, sprites, sounds, menu text); `modes/index.ts` lists them. The game opens on a mode selection screen and loads only the mode being played |
| Art | `game/src/art` | Every sprite is drawn by code (Canvas2D) into an atlas when the game starts |
| Audio | `game/src/audio` | Every sound and all music is synthesised with WebAudio |
| Android shell | `android/` | A dependency-free Java `WebView` activity that loads the page from the APK's assets |
| APK | `dist/wickwarden.apk` | Built by `android/build.sh`: `aapt2` → `javac` → `d8` → `zipalign` → `apksigner` (no Gradle) |

### Local route

Needs Node 20+, a JDK 17+ and an Android SDK with `build-tools` and one `platforms/android-NN`.

```bash
ANDROID_HOME=/path/to/android-sdk scripts/build.sh
```

That runs the tests, bundles the game, packages and signs `dist/wickwarden.apk`. Where `dl.google.com` is unreachable (as in the cloud session this was made in), the SDK can be copied out of a Docker Hub image that already contains it:

```bash
docker pull cimg/android:2026.11.4
```

```bash
id=$(docker create cimg/android:2026.11.4) && docker cp "$id":/home/circleci/android-sdk /opt/android-sdk && docker rm "$id"
```

Verify a build:

```bash
/opt/android-sdk/build-tools/36.0.0/apksigner verify --verbose --print-certs dist/wickwarden.apk
```

```bash
sha256sum dist/wickwarden.apk
```

Bump `android/version.properties` before every build you hand to someone.

### GitHub Actions route

`.github/workflows/android.yml` runs on every push to `claude/**` and `game/**` branches on a GitHub-hosted runner (which already has an Android SDK): it runs the tests, bundles the game, packages, signs and verifies the APK and uploads it as the artifact **wickwarden-apk**. Download the artifact from the run page and unzip it to get `wickwarden.apk`.

### Signing

`android/keystore/wickwarden-test.keystore` is a throwaway test key made for this project and committed on purpose (see the README next to it). It is not a secret, has no other use and must never be used to publish anything.

## Working on the game

```bash
cd game && npm ci && npm run dev
```

| Command (in `game/`) | What it does | Platform |
|---|---|---|
| `npm test` | Simulation tests: skills, tiers, enemies, bosses, level-up freeze, saving and the v1 save migration, the mode registry, exact replays of the recorded v1.0.0 nights, and everything in the Rimepass (ring, Heat and Rime, every enemy, elite and boss attack, events, skills, gifts, whole bot climbs) | Node |
| `RIME_DBG=1 BRIEF=1 SEEDS=1,2,3 npx vitest run tests/report/rimedbg` | Automated player climbs the Rimepass and prints what happened where; add `DIFF=0\|1\|2` to play at a difficulty level | Node |
| `BALANCE=1 SEEDS=1,2,3 npx vitest run tests/report --reporter=verbose --silent=false` | Automated player runs whole nights and prints a balance table | Node |
| `DIFF=1 BALANCE=1 npx vitest run tests/report/balance --disable-console-intercept` | Bot runs of the Gloamfen at a difficulty level (`DIFF=0\|1\|2`), with a balance table | Node |
| `npm run build:dev` | Bundle with test hooks (`dist-dev/`, never packaged) | — |
| `node tools/smoke.mjs` | Plays the production bundle with real touch events | headless Chromium |
| `node tools/shell-check.mjs [dir]` | Mode selection, entering and leaving every mode, pause / Back / background, leaks, a v1.0.0 save arriving | headless Chromium |
| `node tools/mode1-shots.mjs <dir>` | Mode 1 at the same moments as the v1.0.0 reference screenshots | headless Chromium |
| `node tools/screenshots.mjs <dir> <w> <h>` | One bot-played night, captured for review | headless Chromium |
| `node tools/record.mjs <out.webm>` | Short recording of ordinary play | headless Chromium |
| `node tools/perf.mjs 1 full` | Stress test, Gloamfen: 200+ enemies, five maxed skills, the boss | headless Chromium |
| `node tools/perf-rimepass.mjs 1 full` | Stress test, Rimepass: 200 Rime around the wain in a whiteout, then the Winter Coil's last phase | headless Chromium |
| `node tools/v2-shots.mjs <dir> [starter]` | The v2 screenshot set from real bot climbs of the Rimepass, frames caught on game events | headless Chromium |
| `node tools/audio-check.mjs` | Renders every sound and track and checks levels | headless Chromium |

Test hooks (`window.__ww`) exist only in the dev bundle; the production bundle that goes into the APK is compiled without them.

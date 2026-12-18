# Wickwarden v2.0.0 — Mode 2 (the Rimepass) screenshots, sequence and recording

**Platform for everything in this folder: headless Chromium on the cloud build machine (software WebGL), dev bundle of the v2.0.0 source, 412×915 viewport. None of these are Android captures.** The game has not been run on an Android device.

Unless marked *staged*, every frame comes from an ordinary climb played start to finish by the automated player (it only steers and picks cards; nothing is given to the hero). `game/tools/v2-shots.mjs` freezes the frame on a game event (an attack being marked, a phase beginning). The climbs:

| Climb | Starter | Seed | Outcome | Frames |
|---|---|---|---|---|
| A | Emberleash | 4 | victory at 14:28, level 19 | 01–30, 35, `evolved-sunwheel`, `level-up-cards` |
| B | Emberleash | 8 | victory at 13:13, level 20 | 31–33 |
| C | Emberleash | 6 | victory at 17:23, level 20 | 34, `skill-coalpot`, `synergy-web-of-embers` |
| D | Emberleash | 11 | defeat at 14:30 on the summit | 36, 37 |
| E | Thawburst | 3 | victory at 12:44, level 16 | `evolved-geyser-heart` (`skill-thawburst-release` is from an earlier climb on the same seed) |
| F | Rimepick | 8 | victory at 12:43, level 15 | `skill-rimepick-smash` |

Climbs A, B, D and F and the Thawburst release were captured a few commits before the final one; the game's rules did not change after them (only the automated player's steering did). Climbs C and E are from the final build.

## The set

| What | Frame |
|---|---|
| Mode selection | [01-mode-selection](01-mode-selection.jpg) |
| Starter choice | [02-starter-choice](02-starter-choice.jpg) |
| The empty environment: the pass and the Emberwain | [03-the-pass-and-the-emberwain](03-the-pass-and-the-emberwain.jpg) |
| Early combat (Rimelings, the Hearthring) | [04-early-combat](04-early-combat.jpg) |
| Out in the cold (Rime building) | [05-out-in-the-cold](05-out-in-the-cold.jpg) |
| Level-up cards · Waystone gift cards | [level-up-cards](level-up-cards.jpg) · [09-waystone-gift](09-waystone-gift.jpg) |
| Standard enemies: Cinderthief on the wain | [07-cinderthief-on-the-wain](07-cinderthief-on-the-wain.jpg) |
| Hailcaller (marked hail) | [08-hailcaller](08-hailcaller.jpg) |
| Rimeskaters and black ice | [10-rimeskaters-and-black-ice](10-rimeskaters-and-black-ice.jpg) |
| Wind lanes and Galewings | [17-wind-and-galewings](17-wind-and-galewings.jpg) |
| Bergback stomp | [18-bergback-stomp](18-bergback-stomp.jpg) |
| Driftmaw waking in the warmth | [21-driftmaw-wakes](21-driftmaw-wakes.jpg) |
| Events: Whiteout · Avalanche | [11-whiteout](11-whiteout.jpg) · [19-avalanche](19-avalanche.jpg) |
| Elites: the Quencher inhaling · the Whitestag | [12-elite-quencher-inhale](12-elite-quencher-inhale.jpg) · [22-elite-whitestag](22-elite-whitestag.jpg) |
| Mid-boss 1, the Tarnmother: arrival, breach, undertow | [13](13-tarnmother-arrives.jpg) · [14](14-tarnmother-breach.jpg) · [15](15-tarnmother-undertow.jpg) |
| Mid-boss 2, Auld Cairn: boulders, roll, stealing the fire | [23](23-auld-cairn-boulders.jpg) · [24](24-auld-cairn-roll.jpg) · [25](25-auld-cairn-steals-the-fire.jpg) |
| New skills: Emberleash flare · Rimepick smash · Thawburst release · Coalpot | [06-emberleash-flare](06-emberleash-flare.jpg) · [skill-rimepick-smash](skill-rimepick-smash.jpg) · [skill-thawburst-release](skill-thawburst-release.jpg) · [skill-coalpot](skill-coalpot.jpg) (the pot is at the left edge; the banner is the Web of Embers being found) |
| Synergy: Web of Embers | [synergy-web-of-embers](synergy-web-of-embers.jpg) |
| Evolved skills: Sunwheel · Geyser Heart (during the Tarnmother fight) | [evolved-sunwheel](evolved-sunwheel.jpg) · [evolved-geyser-heart](evolved-geyser-heart.jpg) |
| Late combat (leg 5) | [26-late-combat](26-late-combat.jpg) |
| Final boss, Vhaldrim: entrance | [27-winter-coil-entrance](27-winter-coil-entrance.jpg) |
| Phase 1, the Coil: frost breath · a lit sky-brazier burning the body | [28](28-winter-coil-phase1-frost-breath.jpg) · [29](29-winter-coil-phase1-brazier.jpg) |
| Phase 2, the Tightening: lunge · eggs | [30](30-winter-coil-phase2-lunge.jpg) · [31](31-winter-coil-phase2-eggs.jpg) |
| Phase 3, the Long Frost: Stillwinter warning · burrow | [32](32-winter-coil-phase3-stillwinter-warning.jpg) · [33](33-winter-coil-phase3-burrow.jpg) |
| Victory: the Skyhearth scene · results | [34-victory-the-skyhearth-lit](34-victory-the-skyhearth-lit.jpg) · [35-results-victory](35-results-victory.jpg) |
| Defeat: the moment · results | [36-defeat](36-defeat.jpg) · [37-results-defeat](37-results-defeat.jpg) |

The numbering has gaps (16, 20) where a planned frame was dropped; nothing is missing from the list above.

## Mode 1 beside Mode 2

Left: Mode 1 (the Gloamfen) from one bot-played night on the same build (Stormcall, seed 11, victory at 10:57, `game/tools/mode1-shots.mjs`; its frame-rate counter is switched on and shows the software-rendered cloud machine's rate, not a phone's). Right: Mode 2 from the climbs above.

- [side-by-side-early-combat](side-by-side-early-combat.jpg)
- [side-by-side-late-combat](side-by-side-late-combat.jpg)
- [side-by-side-final-boss](side-by-side-final-boss.jpg)
- [side-by-side-results](side-by-side-results.jpg)

## Motion

- **Frame sequence:** [sequence-thawburst-release](sequence-thawburst-release.jpg) — eight consecutive frozen frames of a Thawburst release (`game/tools/v2-sequence.mjs`).
- **Recording:** [recording-rimepass-first-minute.webm](recording-rimepass-first-minute.webm) — the first minute of a climb (Emberleash, seed 5), level-up cards picked by real taps. Recorded in software-rendered headless Chromium; its smoothness says nothing about a phone.

## Stress test (staged, not ordinary play)

[stress-crowd](stress-crowd.jpg) and [stress-crowd-coil](stress-crowd-coil.jpg) — `game/tools/perf-rimepass.mjs` gives the hero five maxed skills (three evolved) and a health pool that cannot run out, fills the Cairnfield with 200 mixed Rime during a whiteout, then moves to the Winter Coil's third phase with a crowd on top. Used for the performance measurements in PROGRESS.md.

# Wickwarden — design sheet

Source of truth for numbers is `game/src/sim/data.ts` (shared skills, Mode 1 enemies) and each mode's own data file; this file mirrors them so a reset can pick up fast. Everything down to *Audio* describes **Mode 1, the Gloamfen**, unchanged since v1.0.0 except for the saving and screens sections.

## Identity

- **Title:** Wickwarden. **App id:** `com.wickwarden.game`. **APK:** `dist/wickwarden.apk`.
- **Premise:** You are Wick, the last lamplighter of the Gloamfen. Hold the clearing through one long night while the Gloam pours out of the black water, until Noctua, the Hollow Moon, comes down to put your lantern out.
- **Look:** storybook cut-outs with thick dark outlines on a deep night-blue fen; everything friendly is warm amber, lightning is cyan-white, the Gloam is violet with magenta rim-light and pink eyes, danger markers are hot pink-red, crystals are mint. Glow, additive particles, soft vignette of lanternlight around the hero.
- **Palette:** `game/src/art/palette.ts` (night `#090c1a…#1d2d55`, fen `#12263a…#2f7a78`, amber `#f08a2c/#ffb347/#ffd98a/#fff3cf`, rust cloak `#a8412a`, storm `#53c8ff/#9ff0ff/#e9fdff`, violet `#a98bff`, gloam `#1b1030…#47297a`, rim `#ff5fa8`, danger `#ff3564`, mint `#5dffc8`, gold `#ffd75d`).
- **Fonts:** Grenze Gotisch 700 (display), Nunito variable (body). Both SIL OFL, bundled.
- **Hero silhouette:** wide-brimmed bent witch-hat (indigo, amber band), cream face, rust bell-cloak with amber hem, amber scarf, crook staff with a hanging lantern.

## Controls and camera

- Portrait. One thumb: touch anywhere on the field, a floating stick appears; drag to move. Full speed at 70% deflection; stick base follows the thumb. Attacks are automatic.
- Hero sits at 44% of screen height (above centre) so the thumb never covers them. Visible world area is constant across aspect ratios (~420×880 world units).
- Android Back: playing → pause; pause → resume; menus → back; title → leave app. Backgrounding pauses. Level-up cards ignore taps for 0.42 s after appearing, and the stick is released when cards open.
- Arena: circular clearing, radius 1000, closed by a reed bank and black water. Only the hero is confined to it. Crystals that drop in the water wash back to the shore.
- Landmarks: 22 old lamps stand in the same places every night (one beside the start, rings at about 340 / 600 / 840). Walking within 46 of an unlit lamp relights it: +3 HP, a chime that climbs with each lamp, and a pool of light that stays. All 22 lit → full heal and "Every lamp burns". Lamps relit are shown on the results screen. Pools, reeds, stones, stumps, mushrooms and bones are scattered from a fixed seed; fireflies drift through the view.
- Draw order: ground → scenery → ground glows → crystals → characters (y-sorted) → shots → additive effects → the hero → danger marks → health bars. The hero is drawn over every glow so a storm never hides him, and danger marks are drawn over everything. When many marks overlap their fills thin out so they never become a solid sheet.

## Run structure (survival clock; frozen during level-up/pause)

| Time | Event |
|---|---|
| 0:00 | Choose 1 of 3 starters (nothing can hurt you before that). Shades trickle in, leaving an escape gap (gap closes by 4:00). |
| 0:40 | Duskflits (fast weaving packs) |
| 1:30 | Surge: ring of shades |
| 2:00 | Bog Eyes (lobbed, telegraphed shots) |
| 3:00 | Surge: flit swarm |
| 3:10 | Thornbacks (telegraphed charges) |
| 4:00 | **Elite: The Snuffer** (slam + summons). Drops a heart, big crystals, pulls all crystals in. |
| 5:00 | Mire Bloats (telegraphed death blast, also hurts the Gloam) |
| 5:30 | Surge: Thornback herd |
| 6:00 | Tangles (split into three Tanglets) |
| 7:00 | Surge: encirclement |
| 7:45 | Elite: Snuffer twins |
| 9:00 | The Long Dark (+50% spawns) |
| 10:00 | **Boss: Noctua, the Hollow Moon** — spawns drop to a trickle |

Enemy types also unlock early by level (flit 4, spitter 7, boar 10, bloat 14, tangle 17) at half weight; density follows the clock only. Enemy health ×(1 + 0.20·min + 0.03·min²). Spawn rate 0.9 + 0.014·t per second; alive cap 26 + 0.4·t (max 240; 36 during the boss). Stragglers far off-screen are recycled to the screen edge.

Hero: 120 HP, speed 152, pickup reach 72. XP to next level: `floor(4 + 3·L + 0.55·L²)`. First level-up lands at 10–30 s depending on the starter (measured with the bot). A full run is 11–13 minutes and ends around level 30–32. Slots: 5 active skills, 4 passives. Pool exhausted → boons (Hearth Ember heal 40%, Kindle +4% dmg repeatable, Moth Call vacuum + heal 15%).

## Active skills (5 tiers; first three are the starters and can evolve)

| Skill | Role | T1 | T2 | T3 | T4 | T5 | Evolution (needs passive) |
|---|---|---|---|---|---|---|---|
| **Stormcall** | Lightning | 1 bolt / 1.5 s, 24 dmg, r36 | 2 bolts, separate targets | 3 bolts, 28 dmg | bolts arc to 3 more foes (60%; a lone target takes a 35% ground arc instead) | storm: every 4th cast = 4-bolt drum-roll + Thunderclap (×2.8 dmg, r96) | **Tempest Crown** (Quick Hands): 4 bolts / 0.95 s, 5 arcs, every 3rd cast a 5-bolt roll and twin Thunderclaps that leave charged ground (34 dps, 2.6 s) |
| **Ember Moths** | Close guard | 2 orbiting moths, 13 dmg | 3 moths | wider, 16 dmg, shove | 4 moths, faster | 6 moths, two counter-rings | **Pyre Halo** (Wide Glow): firebirds, burn DoT, flame nova (r190, 60 dmg) every 5 s |
| **Wickshot** | Long range | 1 dart / 0.95 s, 20 dmg | 2 darts | 26 dmg, pierce 1 | 3 darts, 0.8 s | pierce 2, burst on end | **Dawnpiercer** (Bright Wick): infinite-pierce lances, 52 dmg, every 3rd volley a 7-fan |
| **Hush Bell** | Crowd control | ring r150: 10 dmg, chill 2.5 s, shove | r190, chill 3.5 s | freezes 0.8 s | tolls twice | r260, frozen foes brittle (+25% dmg taken) | — |
| **Will-o'-Wisps** | Summon | 1 wisp, 14 dmg / 0.8 s | 2 wisps | hits splash | 3 wisps, faster | 4 wisps; between strikes they fly out and fetch stray crystals | — |
| **Sunlance** | Burst | charged beam 90 dmg / 7 s | 130 dmg / 6.5 s | wider + scorch trail | second beam | 220 dmg / 5.5 s, wide | — |
| **Cinder Flask** | Area denial | burning pool r52, 14 dps, 4 s | 2 flasks | r68, 19 dps | 6 s, slows | 3 flasks, r78 | — |
| **Moonglaive** | Sweep | out-and-back blade, 20 dmg | bigger, faster, 28 | 2 blades | return cut ×2 | 3 blades | — |

Lightning rules: each bolt has a 0.16 s charge marker, then the bolt and its damage land on the same tick. Spare bolts stack on remaining targets (useful on a lone boss). With no arc target, the arc grounds through the same target for the arc damage.

**Signature interactions (discoverable):**
- *Shatter* — lightning on a chilled/frozen foe deals +50% and bursts ice.
- *Flashfire* — lightning landing on a Cinder Flask pool detonates it (75 dmg, radius ×1.7).

## Passives (5 levels)

| Passive | Per level | Evolves |
|---|---|---|
| Bright Wick | +10% damage | Wickshot → Dawnpiercer |
| Quick Hands | −7% cooldowns | Stormcall → Tempest Crown |
| Wide Glow | +9% area | Ember Moths → Pyre Halo |
| Fleet Boots | +7% move speed | — |
| Hearthstone | +20 max HP, +0.4 HP/s | — |
| Moth Charm | +25% pickup reach, +6% crystal value | — |

Evolution: skill at Tier 5 + partner passive owned (any level) → evolution card is guaranteed in the next card set. Cards show the hint on both the skill and the passive.

## Enemies (base stats before time scaling)

| Enemy | HP | Speed | Dmg | Behaviour |
|---|---|---|---|---|
| Gloam Shade | 16 | 46 | 8 | walks at you |
| Duskflit | 8 | 96 | 5 | fast, weaving, in packs of 3 |
| Bog Eye | 34 | 42 | 8 / shot 12 | keeps range, lobs a shot at a telegraphed circle (1.0 s warning) |
| Thornback | 70 | 52 / dash 430 | 16 | telegraphed line, then charges |
| Mire Bloat | 60 | 34 | 6 / blast 22 | swells and bursts (telegraphed circle r78) on death or when close; blast hurts enemies too |
| Tangle → 3 Tanglets | 80 / 18 | 42 / 74 | 12 / 6 | splits on death |
| **The Snuffer** (elite) | 1500 | 46 | 22 / slam 22 | slam every 3.8 s (circle r92, 1.1 s warning), summons shades; drops a heart and 3 big crystals and pulls every crystal in |
| **Noctua** (boss) | 48000 | 40 | 26 | see below |

## Boss: Noctua, the Hollow Moon

- **Phase 1 — Waxing (100–65%)**: drifts after you. Moonshard volleys (3 telegraphed circles), radial rings of slow shots with gaps, summons Duskflits.
- **Phase 2 — Eclipse (65–30%)**: telegraphed line, then a dive across the field; 5-shard volleys; double shot rings.
- **Phase 3 — Hollow (below 30%)**: anchors (but closes in if you walk more than 300 away) and fires crossing moonbeams (two waves of telegraphed lines), a spiral shot stream, faster shards.
- Arrival banner: "Moonfall". Hit flash is a short blink with a gap after it (bosses and elites 0.3 s), so sustained damage never hides a foe behind white.
- A phase change is a roar that wipes its own marks and shots and shoves nearby Gloam away. The boss never leaves the clearing.
- Death: everything left on the field burns away, victory after a beat.

## Saving (localStorage)

Key `wickwarden.save.v2` (since v1.1.0): `{ v: 2, settings, lastMode, modes: { <modeId>: record } }`. Settings are shared (music, effects, shake, reduced flashes, reduced effects — fewer particles and fireflies, no trails, render scale capped at 1.5× instead of 2× — show FPS, vibration). Each mode's record: runs, victories, best time / level / kills, fastest win, elites felled, mid-bosses felled, final bosses felled, evolutions, secrets, wins per starter, achievements, unlocks, coach seen, last run. A v1.0.0 save (`wickwarden.save.v1`, flat) is migrated into the Gloamfen's record on first launch and left in place as the fallback. Gloamfen unlock: the first dawn grants *Second Thoughts* (one card redraw per night). Since v2.1.0 each record also holds `difficulty` and `levels[3]` (see *Difficulty levels* below).

## Screens

Mode selection (one illustrated card per mode: description, difficulty pips, Normal / Hard / Brutal level buttons (since v2.1.0), best time, most kills, boss status, achievement medals, play) → starter choice (3 illustrated cards; the mode's world is loaded behind it and nothing runs until one is picked) → run (HUD: XP bar, level, health, clock, pause, carried powers with tiers, boss bar with phase ticks, announcement banner, first-run coach, the mode's own HUD) → level-up cards (and gift cards a mode offers between encounters) → pause (build, settings, give up) → results (stats, records, unlocks, achievements, damage by power, build) → replay or mode selection. Journal per mode (the Gloamfen's is the Grimoire): records, achievements, evolutions with recipes, secrets, unlock.

## Code map (since v1.1.0)

- `game/src/sim/` — the engine every mode shares: hero, combat, skills, crystals, level-ups and card flow, hazards. `sim/mode.ts` is the contract a mode's rules implement.
- `game/src/modes/<id>/` — one mode: `rules.ts` (pacing, enemy behaviour, world, pool), `view.ts` + `art/` (sprites, scenery, boss puppet), `ui.ts` (menu strings, achievements, card illustration), `index.ts` (the `ModeDef`, including sound mapping). `modes/rules.ts` and `modes/index.ts` list the modes.
- `game/src/render/` — renderer with a core atlas and one mode atlas loaded at a time. `game/src/audio/` — synth engine; a mode can register its own effects, songs and an ambience bed while loaded.

## Audio (all synthesized, `game/src/audio`)

46 effects with per-sound re-trigger gaps and voice limits, global cap 28 voices, compressor + limiter. Crystal pickups climb a pentatonic run. Music: title (D minor music-box waltz), night (A minor, layers and tempo 88→112 BPM rise with the clock), boss (D Phrygian, 140 BPM), victory and defeat stingers.

## Out of scope (follow-ups)

More heroes, more arenas, more enemy families, endless mode.

---

# Difficulty levels (both modes, since v2.1.0)

Source of truth: `game/src/sim/difficulty.ts` (shared levels), `RIME_DIFFICULTY` in `game/src/modes/rimepass/data.ts` (the Rimepass's own values). Chosen with three buttons on each mode's card before playing; remembered per mode. Normal is the game exactly as balanced before (all dials 1; the recorded v1.0.0 replays still match). The pips on the card show the mode's base difficulty plus the level (at most 5).

| Dial | What it does | Gloamfen N / H / B (shared) | Rimepass N / H / B |
|---|---|---|---|
| `spawn` | How fast ordinary enemies arrive; size of scripted surges and boss broods | 1 / 1.4 / 1.85 | 1 / 1.3 / 1.6 |
| `cap` | How many may be alive at once | 1 / 1.3 / 1.6 | 1 / 1.25 / 1.5 |
| `pace` | Move speed of elites, mid-bosses and final bosses | 1 / 1.15 / 1.3 | 1 / 1.15 / 1.3 (shared) |
| `tempo` | How quickly they attack again (rests and cooldowns divided by it) | 1 / 1.25 / 1.55 | 1 / 1.25 / 1.55 (shared) |
| `tough` | Health of everything hostile | 1 / 1.25 / 1.6 | 1 / 1.15 / 1.3 |
| `hurt` | Damage the hero takes from enemies and their attacks | 1 / 1.15 / 1.35 | 1 / 1.1 / 1.2 |

Rules:
- The extra crowd swells in over the first 90 s of a run (`Sim.SWELL`): the spawn-rate and alive-cap dials rise linearly from 1 to their full value (`spawnMul`, `capMul`).
- Warning times of attacks are never shortened; only rests between attacks are.
- A marked charge still ends where its mark ends: the Whitestag's charge is not lengthened by pace.
- Pace applies to elites, mid-bosses and final bosses only.
- Scripted surges and per-kind caps use the full dial from the start (never below the original count).

Where each dial is applied:
- **Gloamfen:** spawn rate and cap in `director.ts`, surge rings and sides scaled by `spawn`; snuffer rests (`rules.ts`) and Noctua's rests (`boss.ts`) by `tempo`; Noctua's broods by `spawn`; `tough`, `hurt` and each enemy's `pace` set in `sim/sim.ts`, pace applied in the shared movement (`sim/enemies.ts`).
- **Rimepass:** spawn rate, cap and per-kind caps (by `cap`) in `journey.ts`; `QUENCH.rest` / `STAG.rest` by `tempo` (`enemies.ts`); mid-boss and final boss rests and cooldowns by `tempo` (`sim/bossfw.ts`); the Coil's `orbit` by pace (`bosses.ts`); `tough`, `hurt` and pace as in the Gloamfen.

Saving: each mode's record gains `difficulty` (the level chosen) and `levels[3]` (runs, victories, best time, best level, best kills, fastest win per level). The existing fields stay the totals and bests over all levels. A save from before v2.1.0 is read as all-Normal (its records copied into `levels[0]`). The save stays format v2 under the same key.

Screens: level buttons and per-level stats on the mode card (a small diamond marks a level that has been won); the level named on the pause and results screens; "First <victory> on <level>" on the results; a "By difficulty" table in each mode's journal.

---

# Mode 2 — The Rimepass

Source of truth for numbers: `game/src/modes/rimepass/data.ts`. Comparison with Mode 1 and the originality audit: `docs/MODE_DIFFERENTIATION.md`.

## Identity

- **Card:** "The Rimepass" · kicker "Bring the fire to the summit" · difficulty 3 of 5 ("Demanding").
- **Premise:** The Skyhearth on the summit has gone out and winter is coming down the mountain. Wick walks the **Emberwain**, an old iron hearth on four legs, up the pass to relight it. The wain follows his lantern and stops when he strays.
- **Look:** snow at blue hour (violet dusk at the foot, paling toward the summit, peach morning after the victory), so fire and the ring read strongly. Ground `#e4eef8` with blue shadow `#b6cbe4` and `#8fa9cc`; road ruts `#c9d6e6`; slate rock `#4a5670 / #2e3850`; pines `#1d4347 / #2f6b63` with snow caps; sky-glow peach `#ffd9b8` at the far edge. The Rime (enemies): clear ice `#bff3ff / #7fd4f2 / #3f8fc4` over a navy core `#172a52`, white-cyan eyes `#eaffff`. The wain: iron `#2a2433 / #4b4257`, brass `#c9973f`, fire `#ff7a1f / #ffb347 / #fff0c2`. Danger marks on snow: crimson `#d81e5b` fill with a `#7a0f33` edge (Mode 1 uses pink on dark). Coal `#1c1a22` with ember glints. Edge of view: cold white fog instead of Mode 1's darkness.
- **HUD additions:** Heat gauge (wain icon, orange), Rime gauge (frost, under the health bar), journey bar (five legs with station and gate marks).

## World

- A road climbing north. Height `u = -y`, road centre `x = road(u) = 170·sin(u/620) + 90·sin(u/260 + 1.3)`. Total height 9600.
- Road half-width 70 (normal speed). Deep snow beyond it: hero speed ×0.78, heavy enemies ×0.6. Corridor half-width 430, closed by rock and pines.
- The hero may be at most 760 behind and 820 ahead of the wain (the storm closes in).
- **Legs:** 1 Pinefoot (0–2200), 2 the Frozen Tarn (2200–4200), 3 the Howling Shelf (4200–6400), 4 the Cairnfield (6400–8600), 5 the Summit (8600–9600).

## Defining mechanic: the Hearthring and Rime

| | |
|---|---|
| Emberwain | walks the road at 18 u/s while Wick is inside the ring; stops otherwise, at waystations until the gift is taken, and at gates until the mid-boss falls. Radius 26; it shoulders Wick aside. |
| Heat | 0–100, starts at 60. Burns 0.7/s while the wain walks. Coal lump +10. |
| The fire mends | inside the Hearthring, while Heat is above 0, Wick regains 0.6 health/s (the Hearth Kettle gift adds 1.2/s). |
| Hearthring radius | (120 + 1.3·Heat) × ring bonuses → 120 at Heat 0, 250 at Heat 100. At Heat 0 the wain crawls at half speed. |
| Rime | 0–100. Outside every warm zone +10/s; inside −35/s. Warm zones: the ring, a Coalpot, a lit sky-brazier. On a first climb Rime builds and bites at half strength for 75 s. |
| Rime effects | ≥40 Chilled: move −12%. ≥75 Numb: move −24%. 100 Frostbite: 7 health/s until warm. |
| Ring effects | thaws black ice 3× faster, melts Bergback plate, cuts Hushflake threads, wakes Driftmaws harmlessly, melts Whitestag pillars, thaws icebound caches. |
| Fire softens armour | a foe heated by fire in the last 2 s (Emberleash, Cinder Flask, Coalpot, Thawburst, the wain's trample, a brazier) has lost half of whatever armour it has (Bergback plate, the Tarnmother's ice, Auld Cairn's cold stone). Rimepick ignores that armour altogether. |

Coal sources: coal caches beside the road (3 lumps, every ~520 of height, 150–330 off the road, alternating sides), Cinderthieves (what they stole plus one lump), elites and mid-bosses (a pile of 3), Coalpot tier 5.

## Environment

| Mechanic | From | Rules |
|---|---|---|
| Deep snow | start | off the road: hero ×0.78, heavy enemies ×0.6; Hobnail Boots reduce it |
| Coal caches | start | walk onto them to collect |
| Icebound caches | 900 | 5 s inside the ring thaws one: 10 crystals and, every second cache, a heart ember |
| Black ice | 2320–4080 | sheets r 52–80 every ~230 of height on and beside the road, and Rimeskater trails (r 24, 9 s). On ice the hero's velocity follows the stick at 2.4/s instead of at once (Hobnail Boots: +25% grip per level). A sheet is gone after 10 s inside the ring |
| Wind lanes | 4350–6350, and the last phase of the Coil | every 6–9 s: 1.4 s of streaks, then 2.6 s pushing the hero and light enemies at 140 u/s across the road. Width 180 |
| Blocking ice and stone | Whitestag, Auld Cairn | pillars (r 20, 8 s, 1 s in warmth) and boulders (r 26, 10 s, broken by the Cairn's own roll) are walls for Wick; nothing ever lands on Wick or the wain |

## Events

| Event | When (height) | Rules |
|---|---|---|
| Whiteout | 3000 and 8000 | 3 s warning, 25 s: ring ×0.7, Rime gain ×1.6, the view whitens, arrivals ×1.3 and mostly Rimeling packs |
| Avalanche | 5200 and 9000 | rumble 2 s, then 4 lanes (half-width 75, 2.2 s warning each, 0.9 s apart) down the pass (four of five slots across it, so one is always clear): 30 damage and a shove downhill to the hero, 400 to enemies |

## Run structure (by wain height, not by clock)

| Height | Encounter |
|---|---|
| 0 | choose a starter; Rimelings |
| 600 | Cinderthieves |
| 1300 | Hailcallers |
| 2200 | **Waystone I** — gift (1 of 3) |
| 2300 | black ice (from 2320); Rimeskaters |
| 3000 | Whiteout |
| 3600 | **Elite: the Quencher** |
| 4030 | if the Quencher still lives it breaks off and is gone, without its reward: an elite and a gatekeeper are never fought at once |
| 4200 | **Gate: Tarnmother** (frozen lake, centre 440 above the gate) → gift, heart, coal, +10 max health |
| 4300 | wind lanes; Galewings; Bergbacks from 4800 |
| 5200 | Avalanche |
| 6400 | **Waystone II** — gift |
| 6500 | Driftmaws (buried on the road until 8450); Hushflakes from 7000 |
| 7400 | **Elite: the Whitestag** |
| 8000 | Whiteout |
| 8430 | the same for the Whitestag |
| 8600 | **Gate: Auld Cairn** (cairnfield) → gift, heart, coal |
| 9000 | Avalanche; everything mixed |
| 9340 | the summit comes into view (music and sky change) |
| 9600 | **Summit: Vhaldrim, the Winter Coil** |

Pressure: spawn rate per leg `base[leg] × (1 + 0.25·minutesInLeg)` with base 0.62 / 0.85 / 1.0 / 1.15 / 1.3, ramping from 45% over the first 70 s; alive cap 22 + 5·leg (+ up to 16 for dawdling); ×0.6 while an elite is on the road, ×0.3 during a gatekeeper fight (Rimelings, Rimeskaters and Galewings only), nothing at all during the Coil. Standard enemies' health ×(1 + 0.16·min + 0.02·min²) by the run clock; elites and bosses have fixed health, so their fights are the same length whenever the wain arrives. Kinds that wait to be hunted are capped alive: Hailcallers 2, Hushflakes 2, Bergbacks 2, Galewings 3, Cinderthieves 3, Rimeskaters 5. Dawdling makes a leg harder, so the road cannot be farmed. Bot climbs that win take 11–24 minutes (median 14).

## Enemies (base stats)

| Enemy | HP | Speed | Dmg | r | XP | Behaviour |
|---|---|---|---|---|---|---|
| Rimeling | 14 | 62 | 7 | 11 | 1 | hops (0.34 s on, 0.3 s rest); a pack takes evenly spaced places around the hero (35% faster while taking them) and closes the circle, after 11 s at the latest |
| Cinderthief | 22 | 86 | 5 | 12 | 3 | runs for the wain, latches 1.2 s (orange thread), steals 8 Heat, flees; killed carrying: drops the Heat it took + 1 lump; escapes at 700 |
| Hailcaller | 40 | 40 | 6 | 14 | 4 | holds 300–380 from the hero; every 4.5 s hail on a marked circle (r 70, 1.1 s, 12 dmg) leaving a patch for 6 s: Rime +15/s even in the ring. Aimed at Wick while he is in the ring; when he is more than 60 outside it, the hail falls just inside the ring's edge on his way back to the fire |
| Bergback | 150 | 30 | 18 | 22 | 8 | Rimeplate: takes 20% damage until 1.5 s in a warm zone, regrows 3 s after leaving; stomp every 5 s when within 230: a band at r 96 (58 wide), 1.0 s warning; step in close or back out |
| Rimeskater | 26 | 120 | 9 | 11 | 3 | circles at 300, shows a faint line for 0.6 s, then skates along it at 2.1× speed through where Wick was heading and 300 beyond, leaving black ice (9 s); rests 1.1 s |
| Driftmaw | 60 | hop 120 | 20 | 16 | 6 | terrain, not an arrival: buried on the road every 230 of height between 6500 and 8450, a mound. Warmth makes it steam and wake groggy after 1.5 s (no bite); stepping within 60 of a hidden one in the cold: bite circle r 60, 0.7 s, 20 dmg. Awake it hops every 1.7 s onto a marked circle (r 34, 0.6 s, 16 dmg) |
| Hushflake | 30 | 50 | 0 | 12 | 5 | threads to up to 3 other Rime within 200: they take 60% less damage; a thread cannot hold when either end is in warmth (ring, Coalpot, brazier); keeps 240–320 from the hero |
| Galewing | 34 | 150 | 10 | 13 | 4 | takes its station 230 from Wick on the fire's side of him (it waits for that, 1.6 s longer at most), then dives a marked lane outward through him (half-width 34, 440 long, 1.0 s warning); a hit throws him 260 along the lane, out of the warmth. Only the dive hurts |
| **The Quencher** (elite) | 2000 | 34 | 20 | 30 | 60 | Inhale 2.2 s: pulls the hero, drains 3 Heat/s from a wain within 320; 180 damage during an inhale staggers it (2.5 s, takes ×1.5) and there is no breath. Otherwise Breath: a marked lane 360 long, half-width 62, aimed at the hero, 1.0 s: 20 dmg, +50 Rime; if it covers the wain the ring is ×0.55 for 6 s. Rests 2 s. Drops coal pile, heart |
| **The Whitestag** (elite) | 3000 | 60 | 22 | 26 | 70 | three charges in turn (marked lines, 0.7 s each, 520 long, re-aimed each time); each leaves a wall of ice pillars for 8 s that blocks the hero; pillars in a warm zone melt in 1 s. Then rests 2.5 s. Drops coal pile, heart |

## Mid-bosses

A heart ember lies by the wain when each gatekeeper wakes, so nobody begins one of these fights on their last legs. Both run on the shared boss framework (`game/src/sim/bossfw.ts`): an introduction during which the boss cannot be hurt (2.6 s / 2.6 s / 3.4 s) and no other invulnerable time, a weighted attack table (never the same attack twice in a row unless marked), specials forced once at health marks, an own bar. Every damaging mark gives at least 0.9 s of warning.

**Tarnmother** (HP 3400, fixed; frozen lake r 380 whose centre is 440 above the gate; the wain waits on the south shore). Moves under the ice as a shadow (takes 30% damage there; heated by fire 65%; the pick 100%).
1. *Breach:* her shadow settles under the hero (never within 130 of the wain), cracks spread (circle r 70, 1.0 s, 24 dmg), she bursts out leaving a hole of open water (r 60, 12 s: Rime +40/s and 40% slower in it). Surfaced 4.2 s: full damage. May follow itself.
2. *Icicle fan:* 0.6 s after surfacing, five shots in a fan (12 dmg).
3. *Tail sweep:* 1.6 s after surfacing, a band around her (r 112, 60 wide, 1.0 s, 22 dmg): safe close in or far out.
4. *Floes:* three slabs slide across the lake along marked lines (half-width 40, 1.2 s + 0.5 s each, 20 dmg).
5. *Undertow (special, at 60% and 30%):* she circles below; for 3 s the hero is drawn toward the middle of the lake while six holes open in a spiral (0.9 s each).
Reward: Waystone gift, heart ember, coal pile (3), 14 crystals, +10 max health.

**Auld Cairn** (HP 8000, fixed; the cairnfield, 240 above the gate). Walks at 38; takes 50% damage unless it stands in a warm zone (fire softens that too).
1. *Boulders:* three marked circles (r 56, 1.1 / 1.4 / 1.7 s, 22 dmg) at Wick, where he is heading and beside him; each leaves a boulder (r 26, 10 s) that blocks the hero.
2. *Stomp bands:* three bands at r 92 / 152 / 212 (44 wide) landing after 0.9 / 1.45 / 2.0 s; step across where one has already landed.
3. *Roll:* folds into a boulder and rolls a marked line (0.9 s, 430 long, 28 dmg), rebounds twice (0.7 s marks); one roll can hurt once; it shatters its own boulders. Afterwards scattered for 3 s: core bare, takes ×2.
4. *Steal the fire (special, at 70% and 35%):* tears the flame from the wain. For 12 s the Hearthring is centred on Auld Cairn. It is warm, so it takes full damage, and the only warm ground is at its feet.
Reward: Waystone gift, heart ember, coal pile (3), 14 crystals.

## Final boss: Vhaldrim, the Winter Coil

HP 22000, fixed. Summit plateau: paving r 520 around the dead Skyhearth (which blocks, r 40); the wain waits 450 south of it. A serpent of ice: a head (weak point, full damage) and 15 body lengths that follow its path (35% of damage passes to the head; 12 contact damage, at most once every 1.2 s; a wall for Wick). Three **sky-braziers** stand at r 250, 120° apart: standing beside one for 1.2 s lights it for 10 Heat. A lit brazier burns 20 s: a warm zone r 110 that also burns any length of the coil within 130 (40/s to Vhaldrim, credited to "Sky-braziers"). No other Rime arrives during this fight; what is left on the road breaks when the Coil wakes. A heart ember is left by the wain at each phase change.

- **Entrance (3.4 s, cannot be hurt):** the body uncoils from the Skyhearth out to its circle; the name banner; its own bar (frost segments, ticks at 66% and 33%) and its own music.
- **Phase 1 — The Coil (100–66%).** Circles at r 330; its body is a moving wall. *Frost breath:* the head stops; a sector is shown for 1.1 s, then a beam (400 long) turns through 90° in 2.8 s starting 0.4 rad behind Wick on the side it turns away from: step behind where it starts or out of reach (14 dmg, +30 Rime per touch). *Tail whip:* marked circle r 95 at the tail, 1.1 s, 22 dmg (only when Wick is near the tail). *Spine burst:* every other length glows 1 s, then throws icicles inward and outward; then the lengths between.
- **Phase 2 — The Tightening (66–33%).** The coil's radius shrinks to 215: the arena closes around the braziers. *Lunge:* a marked line across the summit (1.2 s, half-width 36, 26 dmg); the head dives along it and the body follows, cutting the ground in two. *Eggs:* three rime eggs (70 HP) that hatch four Rimelings each after 5 s unless broken or lying in warmth. *Quench:* the tail slams a lit brazier (marked, 1.2 s, 20 dmg) and puts it out. Breath, whip and spines continue.
- **Phase 3 — The Long Frost (below 33%).** Opens with the **ultimate — Stillwinter:** the sky whitens for 4 s while the warm shelters are marked; then everything outside a warm zone takes 60 damage and full Rime. Vhaldrim lies spent for 6 s and takes ×2. It returns every 30 s. *Burrow:* it goes under the snow and three marked circles (r 80, 1.15 s, 0.8 s apart, 24 dmg) follow Wick; it erupts from the last. Wind lanes cross the summit. Whip and spines continue.
- **Signature:** the Coil itself — a boss whose body is the terrain, fought by lighting fires beside it.
- **Defeat:** it shatters from tail to head, every brazier lights, embers fly from the wain to the Skyhearth, the fire leaps up, the snow stops and morning spreads (the camera leaves Wick for the hearth); results after 6.5 s. Reward: the Kindled Start (begin each climb at Heat 90 and with one Waystone gift).

## Exclusive skills

| Skill | Role | T1 | T2 | T3 | T4 | T5 | Evolution |
|---|---|---|---|---|---|---|---|
| **Emberleash** (starter) | Line | a burning chain from Wick to the wain, up to 260 long: 14 dmg on touch (0.4 s per foe) | 19 dmg, thicker | every 3 s a flare runs the chain: 30 dmg and a shove | 340 long; sets foes burning for 3 s | flares leave a wall of fire on the ground for 2 s | **Sunwheel** (Banked Coals): three more chains turn like spokes around the wain, all four flare |
| **Rimepick** (starter) | Melee | swings at the nearest foe in reach, leaning the way Wick walks: 130° × 74, 26 dmg / 0.95 s; ignores armour | 34 dmg, 160° | every 3rd swing is an overhead smash: a shock 160 forward, stuns 0.6 s | foes it kills burst into 3 shards (12 dmg) | swings front and back; reach 94 | — |
| **Thawburst** (starter) | Risk | charges 34/s out in the cold and 20/s by the fire; stepping back into warmth (or a full charge with a foe near) releases steam: up to 100 dmg, r 150; ×1.5 if Wick comes back Chilled | 125 dmg; scalds: burn 3 s | 140 dmg; charges 25/s by the fire | 155 dmg; leaves a cloud 3 s that slows 40% | 180 dmg, r 230; clears all Rime and holds it off for 2 s | **Geyser Heart** (Wool & Wax): 210 dmg; three geysers erupt along your way back in (60% each), and every second in the cold sprays a scalding jet (45) at the nearest foe within 300 |
| **Coalpot** | Ground | every 9 s sets down a pot where Wick stands (not in the middle of the ring): a warm zone r 70 for 6 s that burns 8 dps | r 85, 8 s, 10 dps | two pots live (every 6 s, 9 s each) | 12 dps; pots burst when they go out: 40 dmg, r 110 | three pots (every 4.5 s, 12 s each, 14 dps, burst 46); kills beside a pot may drop a small coal (15%, +5 Heat) | — |

**Synergies (discoverable):** *Web of Embers* — with Emberleash and Coalpot, a chain also runs from Wick to every live pot within the leash's length. *Thermal Shock* — Rimepick on a foe heated by fire in the last 2 s deals +60% and cracks for 20 in r 50.

**Passives:** Banked Coals (+8% ring radius and −6% Heat burn per level; evolves Emberleash), Wool & Wax (−12% Rime gain per level; evolves Thawburst), Hobnail Boots (−20% of the snow slow, +25% grip on ice, −15% wind push per level).

**Card pool:** actives Emberleash, Rimepick, Thawburst, Coalpot, Stormcall, Will-o'-Wisps, Cinder Flask (7 for 5 slots); passives Banked Coals, Wool & Wax, Hobnail Boots, Bright Wick, Quick Hands, Hearthstone (6 for 4 slots). Stormcall can still evolve here (Quick Hands is in the pool). Burning from any fire skill, Cinder Flask included, counts as heating for Thermal Shock.

## Waystone gifts (the mode's own progression)

Four picks a climb (Waystone I, Tarnmother, Waystone II, Auld Cairn), three offered each time, none repeated:

| Gift | Effect |
|---|---|
| Wide Grate | Hearthring +15% |
| Iron Runners | the wain walks 18% faster and tramples: 20 dps to foes it touches |
| Steam Whistle | every 12 s the wain whistles: foes in the ring are thrown out and stunned 1 s |
| Coal Scuttle | Heat burns 30% slower; coal gives +4 more |
| Warm Stones | Rime thaws twice as fast; 3 s of grace before Rime starts outside |
| Ember Lanterns | two lanterns on the wain each throw an ember at a foe in the ring every 1.2 s (20 dmg) |
| Hearth Kettle | the fire mends three times as fast inside the ring (+1.2 health/s) |

Taking a gift also mends 30 health.

## Achievements (9)

Skyhearth Lit (reach the summit and win), Icebreaker (Tarnmother), Stonebreaker (Auld Cairn), Sunwheel, Geyser Heart, Web of Embers, Thermal Shock, Full Blaze (win without Heat ever falling below 25), Cache Breaker (thaw 6 icebound caches in one climb).

## Audio

Own songs registered while the mode is loaded: *the climb* (6/8, D Dorian, hand drum and low reed, layers with height), *gatekeeper* (mid-bosses, 5/4), *the Winter Coil* (final boss, slow 3+3+2), *summit* and *frozen* stingers. Ambience bed: wind that rises with Rime. Own effects for the wain (footfalls, firebox, whistle), coal, thaw, ice, each enemy, elites, bosses and the four skills. None of Mode 1's songs is used during a climb.

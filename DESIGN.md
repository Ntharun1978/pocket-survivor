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


---

# Mode 3 — The Ten Wards (Boss Rush)

Source of truth: `docs/BOSS_RUSH_DESIGN.md` (this section mirrors it).

**Premise.** Beneath the Gloamfen lies the Undercroft, where the old lamplighters sealed what they could not kill behind ten warded doors. The wards are failing. Wick goes down, door by door, and puts each ward-keeper's prisoner out for good. At the bottom waits the thing the wards were built around: Wick's own unlit shadow.

**Run.** Ten levels in order; one boss per level, each in its own chamber. Starter choice before anything can hurt you (Stormcall, Ember Moths, Wickshot). Growth inside fights: the boss sheds **ward-shards** (XP crystals) when struck hard (every 4% of its health lost drops shards worth a fixed share of the level's XP budget) and helpers drop ordinary crystals; a full clear reaches roughly level 26–30 with one evolution by level 7–8. Between fights: a safe **intermission** (no hazards) that heals 50% of missing health, offers the trophy, then two card picks; the run is saved there. Defeat ends the run (results + replay). Level select from the first launch: starting at level N gives the hero level and the number of powers a full run usually has there: the player chooses 6 to 11 of the picks (more the deeper the start), the rest deepen what was chosen, and the trophies of every ward above are granted (as built; the first plan had 2 × (N−1) picks). At an intermission, a power of tier 3 or more that still lacks its evolution passive always finds that passive among the cards. Full runs and level-select attempts are recorded separately.

**Pacing targets.** L1–3 ≈ 1.5–2.5 min each, L4–6 ≈ 2–3 min, L7–9 ≈ 2.5–3.5 min, L10 ≈ 4–5 min; full run 20–30 min.

**Rules that apply to every boss.** Every damaging attack is a hazard (`sim.addHazard`) or a visible projectile with a mark, warning ≥ 0.7 s (L1–3 ≥ 0.9 s), drawn above every effect. Attacks follow a per-phase rhythm (`BossSpec.rhythm`) with small variation (`vary` 0.15–0.3), never a pure random draw. No attack fills the whole arena without a marked safe zone. Invulnerability only during the entrance (≤ 3.5 s) and at most 1.5 s at a phase change. Hazard kinds: level × 100 + n.

## The table

| # | Boss | Core idea | What it demands | Movement | Phases | Arena (mechanic) | Trophy |
|---|---|---|---|---|---|---|---|
| 1 | **Mossjaw, the Lantern Toad** | Every shape tells you where to stand | Reading warnings: circle → step out, line → step aside, cone → step behind | Hops between five lily pads only (the pad it will land on glows first) | 1 | **The Lily Cistern**: shallow water slows the hero ×0.7 except on the stone ring path and the pads; the toad only lands on pads | **Pad-Hopper**: +10% move speed; 0.6 s of untouchability after a hit is extended to 0.9 s |
| 2 | **The Tallow Abbess** | Kill the candles before their hymn ends | Target priority | Glides slowly on a wax trail; never chases | 1 | **The Wax Chapel**: rows of pews block movement and stop candle rays (cover) | **Snuffer's Mercy**: helpers and summons take +25% damage from you |
| 3 | **Sexton Marrowbell** | Hazards that go off later, in an order you must read | Delayed strikes; reading fuse timers | Walks between graves; stops to sow | 1 | **The Belled Yard**: four iron lamp-posts; standing beside an unlit post 1 s lights it, and a lit post silences every bell within 140 for 12 s | **Gravebell**: every 8 s a bell drops where you stand and rings 1.2 s later for 60 damage to foes |
| 4 | **Sir Pellam, the Iron Prior** | It is armoured where it faces | Flanking: get behind; later, face it | Plods, turns slowly toward the hero (limited turn rate) | 2 | **The Prior's Yard**: four stone pillars; a shield charge into a pillar stuns him 2.5 s (×1.5 damage) | **Iron Vow**: take 20% less damage from anything in front of you (the way you walk) |
| 5 | **Veyra of the Hundred Panes** | Only one of her is real | Finding the true body among reflections (only she casts a shadow) | Blinks between mirror points; reflections shuffle | 2 | **The Mirror Hall**: eight panes on the rim reflect her prism beam (the bounce is drawn) | **Pane of Truth**: your skills prefer the strongest foe in reach over the nearest |
| 6 | **Grist, the Ash-Miller** | The ground itself moves | Walking against a turning floor; hazards ride the floor | Stands at the hopper on the rim; walks the rim in phase 2 | 2 | **The Millstone**: the floor turns (carries the hero); grooves ride it; the hopper chute is fixed | **Millwheel**: +1 projectile turn: orbiting and returning skills +15% damage, area +10% |
| 7 | **Canticle, the Organ-Saint** | Remember the order, then follow it | Memory of a sequence | Fixed at the organ (P1–2); walks its pipes out (P3) | 3 | **The Choir Rotunda**: six floor sectors that sound a note each; held notes stay as hazards in P2 | **Last Hymn**: every 5th skill cast echoes once for 50% damage |
| 8 | **Mother Sorrel, the Briar Queen** | Space is the resource: win it back | Managing space that shrinks; clearing it by killing blooms | Rooted in P1; uproots and walks dragging a thorn trail in P2–3 | 3 | **The Overgrown Conservatory**: thorn growth spreads from the rim on marked lanes and stays; killing a bloom burns back thorn within 160 | **Thornward**: foes that touch you take 30 damage and are slowed 1 s |
| 9 | **The Wyrd Three** (Brannoch, Síle, Old Murrin) | Three bodies, one life, taking turns | Tracking several threats; reading whose turn it is | Each their own: Brannoch plods, Síle darts, Murrin drifts at range | 3 | **The Loom Room**: threads between the three are walls when strung; cut a thread by damaging its anchor | **Three-Fold Cord**: one more card offered at every intermission pick (4 instead of 3) |
| 10 | **Umbra, the Wick Unmade** | Your own movement is its weapon | Steering: you place its attacks by where you stand; then all you learned, at once | Mirrors the hero through the centre (P1), stalks (P2), anchors (P3), everywhere (P4) | 4 | **The Undercroft Heart**: transforms each phase (mirror floor → lamps out → the ten doors → the collapsing wick) | — (the last ward) |

## Attack patterns, warnings and counters

*(The plan as first written. What the second audit changed is listed at the end of this document.)*

Warning times are design targets; the measured values are in the tests and PROGRESS.md.

### 1 · Mossjaw, the Lantern Toad (HP base 2600)
Lore: a toad that swallowed a ward-lamp and grew around it. Its belly still glows; it croaks the lamp's last hymn.
Rhythm P1: tongue, tongue, hop, croak (vary 0.2).
1. **Tongue lash** — a straight marked line from its mouth to the hero (half-width 22, 1.1 s). *Counter:* step sideways.
2. **Belly flop** — it leaps to the glowing pad nearest the hero; the landing circle (r 90) shows 1.3 s. It then sits stuck 2 s (takes ×1.5). *Counter:* step out of the circle, then punish.
3. **Croak** — a cone in front of it (90°, 300 long, 1.0 s) that hurts and shoves. *Counter:* get behind or beside it.
Entrance: surfaces from the water with its belly-lamp lit. Defeat: the lamp floats free and goes out.

### 2 · The Tallow Abbess (HP base 3400)
Lore: an abbess who kept vigil so long she became candle. She still lights her sisters, and every finished hymn burns brighter.
Rhythm P1: kindle, drip, trail, drip.
1. **Kindle the sisters** — lights three Tallow Candles (helpers, 90 HP, stationary) at chapel sconces. A candle that lives 7 s finishes its hymn and fires a **Vesper ray**: a marked line candle → hero (half-width 26, 1.0 s); pews stop it. *Counter:* kill candles (priority) or put a pew between.
2. **Wax drip** — five small circles (r 46) around and ahead of the hero, 1.0 s. *Counter:* move through the gaps.
3. **Hot trail** — she glides a marked path (shown 1.0 s) leaving molten wax (slows ×0.6, 8 dps while standing in it, 6 s). *Counter:* don't stand in it; it cuts the chapel.
4. **Snuff** — when two or more candles are lit, a circle on her (r 150, 1.2 s) as she drinks their light (the candles go out, she heals 4% per candle). *Counter:* step out; killing candles first denies the heal.

### 3 · Sexton Marrowbell (HP base 4200)
Lore: the gravedigger of the warded yard. He buries bells instead of the dead, and they ring when he says.
Rhythm P1: sow, shovel, sow, toll.
1. **Sow bells** — throws 5 bells that stick in the ground, each with a visible fuse ring (1.6 / 2.4 / 3.2 s, different bell sizes); each rings a circle r 70. *Counter:* read which goes first; walk where one has already rung.
2. **Toll** — rings his hand-bell: every sown bell's fuse drops to 1.0 s (shown by all fuse rings snapping). *Counter:* clear the bells' circles at once.
3. **Shovel toss** — lobs grave-dirt at where the hero will be in 1 s (leads the hero), circle r 60, 1.0 s. *Counter:* change direction.
4. **Grave rise** — a line of three grave mounds bursts toward the hero (successive circles along a line, 0.9 s each, 0.25 s apart). *Counter:* step off the line.
Lit lamp-posts silence bells near them (arena mechanic).

### 4 · Sir Pellam, the Iron Prior (HP base 6500)
Lore: a knight who swore to guard the door and never turned his back on it. He never has; his back is all he cannot guard.
Armour: hits from within ±65° of his facing deal 20% (phase 1). Turns 1.2 rad/s.
Rhythm P1: sweep, bash, sweep, heelkick (vary 0.2). P2: sweep, javelin, bash, javelin, guardflip.
1. **Halberd sweep** — a 140° arc in front (r 170, 1.0 s). *Counter:* be behind him.
2. **Shield charge** — a marked line ahead (0.9 s, 520 long); stunned if he meets a pillar. *Counter:* step aside; bait him into a pillar.
3. **Heel kick** — if the hero lingers behind him > 2 s: circle r 90 behind him, 0.8 s. *Counter:* keep circling, don't park.
4. **Javelins** (P2) — throws two javelins along marked lines that stay stuck as short walls 6 s. *Counter:* step aside; mind the walls.
5. **Turnabout** (P2 opens with it) — he reverses his armour: his **back** is now armoured and his front is bare, and his sweeps get faster. *New problem:* you must now fight face to face and dodge forward attacks.

### 5 · Veyra of the Hundred Panes (HP base 7000)
Lore: a duchess who would only look at herself. The ward made her reflections real enough to fight.
Reflections (helpers): copies of her, 1 HP each... a reflection takes no damage but cracks after 60 damage dealt to it and vanishes; only Veyra casts a shadow on the floor and only she has a lantern glint. Hitting reflections wastes damage.
Rhythm P1: panes, shuffle, prism, panes. P2: kaleido, panes, prism, shuffle, shards.
1. **Pane volley** — every image (real and reflections) throws a glass shard along a marked line at the hero (1.0 s). *Counter:* find the gap between the lines.
2. **Shuffle** — all images blink and swap places (0.6 s flash): track the shadow.
3. **Prism beam** — the real Veyra fires a beam that bounces off a rim pane (the whole bent path is marked 1.2 s). *Counter:* read the bounce.
4. **Kaleidoscope** (P2) — five images circle the centre and each fires in turn (marked lines in a turning order). *Counter:* move with the gap.
5. **Glass rain** (P2) — falling panes: three large circles at once (r 80, 1.1 s). *Counter:* step out.

### 6 · Grist, the Ash-Miller (HP base 8000)
Lore: the miller ground the bones of the dead fen into ash for the wards. Now the stone grinds on with no one to stop it.
Floor: turns at 0.22 rad/s (hero carried; walking against it is slower).
Rhythm P1: chute, groove, sack, groove. P2: lever, chute, groove, sack, split.
1. **Ash chute** — a fixed lane from the hopper toward the centre fills with ash (marked 1.2 s, lasts 3 s); the floor carries the hero toward it. *Counter:* walk against the turn.
2. **Grooves** — three radial groove lines on the floor flare (1.2 s); they turn with the floor. *Counter:* stand between grooves, moving with them.
3. **Flour sack** — a thrown sack (circle r 70, 1.0 s) leaves a choking cloud that rides the floor (hurts while inside, 2 s). *Counter:* step out, watch it come round.
4. **Lever** (P2) — reverses the floor (announced 1.5 s with the lever's clank and arrows on the floor). *Counter:* change your footing.
5. **Split** (P2) — the inner disc (r < 220) and the outer ring turn opposite ways for 8 s; the seam is marked. *Counter:* pick a ring and keep to it; crossing the seam throws you.

### 7 · Canticle, the Organ-Saint (HP base 11000)
Lore: a saint whose body is an organ. It remembers every hymn sung in the Undercroft and asks you to sing them back.
Floor: six sectors around the organ; each sector has its own note and colour.
Rhythm P1: canticle, notes, canticle, chord. P2: canticle, held, reprise, notes, chord. P3: march, canticle, reprise, notes, held.
1. **Canticle** — shows 3–5 sectors lighting one after another (0.6 s each, with their notes), then after 0.8 s they erupt in the same order 0.5 s apart (each sector also glows hot 0.7 s before it erupts). *Counter:* remember the order; stand in a sector that has already erupted or is not in the song.
2. **Reprise** — the same, but erupts in reverse order. *Counter:* go to where the song began.
3. **Chord** — three sectors at once (1.2 s). *Counter:* any other sector.
4. **Note orbs** — four slow homing notes (seek for 3 s then fly straight), each with a marked trail ahead. *Counter:* outrun and turn sharply.
5. **Held notes** (P2) — the last sector of each song stays sounding as a hazard for 8 s. *Counter:* fewer safe sectors; plan routes.
6. **Processional** (P3) — it walks out from the organ; sectors now light in **rows** across the hall following it. *Counter:* memory plus a moving boss.

### 8 · Mother Sorrel, the Briar Queen (HP base 12500)
Lore: a gardener who fed her roses on ward-light. They never stopped growing.
Thorn: marked lanes from the rim grow thorn that stays (touching it: 10 damage, slowed). Blooms (helpers, 150 HP) open on the thorn; killing one burns back all thorn within 160.
Rhythm P1: creep, bloom, snare, creep, pollen. P2: drag, creep, wheel, bloom, snare. P3: overgrow, wheel, bloom, creep, snare.
1. **Creeping thorn** — three lanes from the rim inward (marked 1.2 s), become thorn walls. *Counter:* stay out of the lanes; keep space open by killing blooms.
2. **Bloom** — two blooms open on thorn and spit seeds (marked lines, 0.9 s) until killed. *Counter:* kill blooms (also reclaims ground).
3. **Root snare** — a marked circle at the hero (r 60, 1.0 s) that roots him 1.2 s and hurts. *Counter:* step out.
4. **Pollen gust** — a marked wide lane (1.1 s) that pushes the hero toward the thorn. *Counter:* step out of the lane or face away from the thorn.
5. **Rose wheel** (P2+) — four thorn spokes turn slowly around her (marked rotating lines; the leading edge warns 0.8 s). *Counter:* walk with the gap.
6. **Drag** (P2) — she uproots and walks; her path leaves a thorn trail. *Counter:* do not let her wall you in.
7. **Overgrowth** (P3 opens with it) — the outer third of the hall becomes thorn (marked 2 s); only blooms reopen it.

### 9 · The Wyrd Three (shared HP base 15000)
Lore: three sisters who spun the threads that tie the wards together. Cut one thread, the other two pull tighter.
Brannoch (hammer, slow), Síle (needle, fast), Old Murrin (weaver, ranged). One health pool (each body passes its damage to it). They act in turn; a coloured crown above the one whose turn it is.
Rhythm P1: B-slam, S-dart, M-thread, B-slam, S-dart. P2: M-thread, S-dart, B-quake, M-weave, S-dart. P3: all act together.
1. **Brannoch: slam** — a marked line in front of her (half-width 50, 380 long, 1.1 s). *Counter:* step aside.
2. **Síle: needle darts** — three quick dashes, each to a marked point near the hero (0.7 s each), leaving a needle line for 3 s. *Counter:* keep moving; don't get boxed by needle lines.
3. **Murrin: thread** — strings a thread between two sisters (marked 1.0 s); the strung thread is a wall that hurts on touch until its anchor sister takes 300 damage. *Counter:* stay out of the triangle; cut threads.
4. **Brannoch: quake** (P2) — three expanding cracks from her (marked lines that extend). *Counter:* step out of their path.
5. **Murrin: weave** (P2) — threads all three together into a triangle that slowly shrinks toward its middle. *Counter:* get out of the triangle before it closes.
6. **Together** (P3) — the three act at once on a shared count (each telegraph keeps its colour). *Counter:* tracking three threats.

### 10 · Umbra, the Wick Unmade (HP base 30000)
Lore: every ward was a lamp, and every lamp casts a shadow. Umbra is Wick's — what he would be if the light went out.
Signature: **Mirrorstep** — in phase 1 Umbra stands at the hero's position mirrored through the centre; you place it by where you stand, and to reach it with short-range skills you must come to the middle.
Ultimate: **Lights Out** (P4) — the arena goes dark except a small light around the hero; Umbra marks the whole floor except the four lamps Wick has relit this phase; stand in a lit lamp's circle.
Rhythm P1: mirror-mark, beam, trail, mirror-mark, beam. P2: stalk, snuff, grasp, beam, trail. P3: doors, grasp, trail, snuff, doors. P4: lights-out, mirror-mark, grasp, beam, doors.
1. **Mirror marks** — a circle marks at Umbra's feet and the same circle at the hero's (r 70, 1.0 s). *Counter:* step aside (and it steps with you).
2. **Shadow beam** — a line from Umbra through the centre to the hero (1.1 s). *Counter:* step off the line.
3. **Trail of ash** — the path the hero walked in the last 2 s erupts in order (marked as it is laid). *Counter:* don't double back.
4. **Stalk** (P2) — Umbra stops mirroring and walks after the hero; the arena's lamps go out and the light shrinks; standing by a lamp 1 s relights it (a lit lamp is a circle Umbra won't enter). *New problem:* light management.
5. **Snuff** (P2) — puts out the lamp nearest the hero (marked circle at it, 1.0 s). *Counter:* leave the lamp, relight another.
6. **Grasping hands** (P2) — hands rise in a spreading pattern from Umbra (successive marked circles outward, 0.8 s each). *Counter:* move across the spread.
7. **The Ten Doors** (P3) — ten doors open on the rim, one per ward: each opening door marks a lane across the arena from it (1.2 s), several in turn. *Counter:* read the order of doors.
8. **Lights Out** (P4 ultimate, then every 25 s) — see above.
P3 transforms the arena (doors on the rim); P4 transforms it again (the floor cracks into a ring that shrinks to r 300 while the four lamps stand inside).
Defeat: Umbra folds back into Wick's shadow; every ward-lamp in the Undercroft lights; dawn light falls through the shaft.

## Card pool for The Ten Wards

Shared actives offered: Stormcall, Ember Moths, Wickshot (starters), Sunlance, Moonglaive, Will-o'-Wisps. Left out (built for crowds): Hush Bell, Cinder Flask. Shared passives: Bright Wick, Quick Hands, Wide Glow, Fleet Boots, Hearthstone. Left out: Moth Charm (nothing to farm). Rebalance in this mode only (by `damageMod` on source): Stormcall ×1.15 (spare bolts already stack on a lone target), Ember Moths ×1.35 on bosses, Wickshot ×1.0, Sunlance ×1.2 and its charge shortened, Moonglaive ×1.25, Wisps ×1.2.

**Exclusive actives (5 tiers each):**
- **Wardbreaker** — a sigil marks the boss; every 3 s it detonates for damage that grows with how long the boss has been marked by you without you being hit (tiers: dmg 40→120, max stacks 3→6, T5: detonation spreads a brittle mark: +10% damage taken for 3 s).
- **Lamplighter's Hook** — a hook flies to the boss and pulls Wick a short way toward it (or away when the hero moves away), dealing damage; tiers add damage, a second hook, a stun at T4 (0.4 s, once per 8 s), T5 the hook leaves a chain that deals damage over time.
- **Vigil Flame** — a slow flame that grows while Wick stands still (or nearly) and is spent in a burst when he moves (risk/reward): 30→180 damage, r 90→160.

**Exclusive passives:** **Steady Hand** (+8% damage per level while no hit has been taken for 5 s), **Ward-Sense** (blows land 5% softer, and +4% move speed while a hazard is marked under you, per level; it never stretches the marks, because a boss's own swing keeps its timing).

**Exclusive evolution:** **Dawnward** = Wardbreaker T5 + Steady Hand: the sigil never fades; every detonation also strikes every helper; hit-free stacks are kept through one hit.

**Trophies** (one per boss, listed above) are offered on their own card at each intermission and are permanent for the run.

## Audit (before implementation)

Compared against the ten new bosses, Noctua (drift + shard volleys + shot rings + dive + crossing beams + spiral), the Snuffer (slam + summons), the Quencher (inhale pull + breath lane + counter stagger), the Whitestag (charges leaving pillar walls), the Tarnmother (under the ice, breach, fan, tail band, floes, undertow), Auld Cairn (blocking boulders, stomp bands, roll, steal the ring) and the Winter Coil (a body that is a wall, sweeping breath, eggs, braziers as shelter, Stillwinter, burrow).

| Boss | 1 What is unique | 2 How you recognise attacks | 3 How you counter | 4 Same fight elsewhere? | 5 Same under new art? |
|---|---|---|---|---|---|
| Mossjaw | a fight about telegraph shape: one attack per shape, landing spots pre-announced by glowing pads | line / circle / cone marks, pad glow | step aside / out / behind | No: Noctua mixes volleys and rings; no boss lands only on pre-lit points | No: the pad-only movement and the cone-behind lesson are not elsewhere |
| Tallow Abbess | helpers are clocks: kill them before their hymn completes; pews are cover | candles' hymn rings fill; lines from candles | kill candles, use pews | The Snuffer summons fodder; no helper is a countdown; Hushflake shields — different (no timer, no cover) | No |
| Sexton Marrowbell | layered fuses: hazards placed now, firing later in a readable order; lamp-posts defuse | bell sizes + fuse rings, toll snap | read order, light posts | Cairn's bands are sequential but fixed in place around him and immediate; nobody leaves timed mines | No |
| Iron Prior | directional armour; turn rate is the opening; P2 inverts the rule | facing, front arc, charge line | flank, bait charges into pillars, then face him | No boss has facing armour | No |
| Veyra | a hidden real target among copies, told by shadow | shadow + glint; bounce path | track the real one, read the bounce | No decoys anywhere in the game | No |
| Grist | the floor moves the hero and the hazards | arrows on the floor, groove flares, chute | walk against/with the turn | Wind lanes push (Mode 2) but the ground never turns; hazards never ride the floor | No |
| Canticle | memory: the warning is a sequence to remember | sectors light with notes, hot glow before eruption | remember order, stand where it has erupted | No sequence memory elsewhere | No |
| Mother Sorrel | territory: thorn stays; killing blooms reclaims it | lanes marked from rim, blooms | keep space, kill blooms | Boulders/pillars block briefly (Mode 2) but never accumulate; no reclaim | No |
| Wyrd Three | three bodies sharing one life acting in turns; threads between them | coloured crown on the acting sister; thread marks | track turns, cut threads | Coil is one body; no multi-body turn-taking boss | No |
| Umbra | the boss mirrors the hero, so the hero places it; light management; doors | mirror position, trail marks, lamp light | steer it, relight lamps, read doors | Coil braziers are shelter from one ultimate; here lamps are relit under attack and are the ultimate's only safety, and the mirror steering is unique | No |

Redesigns made during this audit: the Abbess's candles were first "shield the boss" (too close to the Hushflake's threads) — now they are countdowns with cover; Sexton's first idea was burrowing (the Tarnmother and the Coil burrow) — replaced by sown fuses; Umbra's P3 first replayed earlier bosses' attacks — replaced by the Ten Doors so it keeps its own identity.

## Audit (after implementation)

Repeated on the finished build (v2.5.0) by a reviewer who had not designed or built the bosses, from the code, contact sheets of every attack, and small experiments on the real simulation. All ten met the brief's minimum phases and patterns. What it found, and what was done:

| Finding | Seriousness | What was changed |
|---|---|---|
| **Umbra / the Winter Coil (Mode 2):** both had lights you stand by to light, an attack that puts one out, and a whole-floor blow survived only beside a lit light | must change | **Lights Out** now turns on Mirrorstep, which no other boss has: Umbra mirrors Wick through the centre, and the wave breaks only if Wick leads *Umbra* into a lit lamp |
| **Umbra's Ten Doors** never crossed the middle, so nobody had to read them | must change | every volley now has two lanes through the middle and two on either side of it; standing still is hit everywhere, a walking player always gets out |
| **Mother Sorrel's second snare** landed while the first still held Wick; bloom seeds were quicker than the root | must change | nothing new is aimed at Wick while he is rooted, nor just after |
| **Sorrel's drag** hurt after its mark had gone and outside it | must change | the mark is as wide as her body and stays until she has passed |
| **Umbra's blink** could land on Wick with no warning; the shelter ring was drawn larger than the rule | must change | no contact damage just after a blink; the ring is drawn at the radius that is tested |
| **Umbra / Sexton:** the same four lamp-posts lit by standing beside them | worth changing | the Sexton's posts catch when Wick runs past, burn 7 s, then smoulder 5 s |
| **Sexton's toll** changed little | worth changing | it follows every second sowing and halves what is left on each fuse (never under 0.9 s, never without a way out) |
| **Abbess's drip / Sexton's sowing / Noctua's shards:** circles scattered about Wick | worth changing | the wax now falls drop after drop along a line from her sleeve |
| **Abbess / Canticle:** two pale, veiled women under a crown of upright candles or pipes | worth changing | the Abbess is stooped, melting and off centre, in tallow yellow and smoke brown |
| **Veyra's kaleidoscope / Noctua's crossing beams** | worth changing | her lanes bounce off the panes on the rim |
| **Umbra's beam / Mossjaw's tongue** | worth changing | it fires both ways at once through Umbra, the whole line marked |
| **Umbra's face** (pointed hat, black face, glowing eyes) recalled a character from another game | worth changing | a guttering flame behind cracked lantern glass takes the place of the face |
| **The Wyrd Three** stood in one heap in phase 3, too close for a thread, so "three at once" was two | worth changing | they first take three places around Wick; slam, dart and thread all happen |
| Readability: Umbra covering Wick in phase 2; Brannoch acting from behind the HUD; Grist's live fire darker than his bare furrows; small bell tallies; phase banners over the next attack; lightning over the boss's hands | worth changing | each changed; banners stay two seconds in this mode and leave when a boss falls; the player's lightning is drawn at 45% here |

Judged fine and left alone: Grist's grooves beside the Wyrd's quake (one rides the floor, the other runs out along it); the Sexton's rising graves beside Umbra's ash; Sorrel's thorn beside the Whitestag's pillars (thorn stays and is won back); Pellam's charge beside the Whitestag's; Pellam's armour (by direction) beside the Bergback's and Auld Cairn's (by warmth). Several bosses share "a marked lane towards Wick: step aside"; each uses it differently (a pillar to bait, a bounce, a wall it leaves, a thread to cut), and the lane is the game's basic danger mark.

**One boss, one demand, as built.** Mossjaw: read a shape. Abbess: kill the candles in time. Sexton: read an order of fuses. Pellam: be on the side without plates. Veyra: find the one with a shadow. Grist: walk against the floor. Canticle: remember an order. Sorrel: win space back. The Wyrd Three: know whose turn it is. Umbra: move it by moving yourself.

### Where the build differs from the design above

- **Health** was set by measuring whole descents, not by the figures in the headings: each level's own base times `BOSS_HP_MUL` in `game/src/modes/bossrush/data.ts`. The Wyrd Three pass on only part of the damage each body takes, and Sorrel takes less the more of the floor her thorn holds; both act as health when tuning.
- **Pellam** changes the side of his plates at *every* turnabout, not once. **The Sexton** has two phases; the rising graves belong to the second. **Mossjaw's** croak is 270 long with 1.35 s of warning. **The Abbess** heals 2% per candle, and her candles sing again, stronger, if left alone.
- **Later phases** repeat some attacks in a heavier form (a second bounce of the prism, a second sack, a second snare). Sexton, Grist, Sorrel and Umbra hurt on contact.
- Measured fight times are in PROGRESS.md.
- The Sexton's posts, the Abbess's drip and look, Veyra's kaleidoscope, the Wyrd Three's shared turn and Umbra's beam, doors, face and Lights Out are as the audit table above says, not as the sections above first planned them.

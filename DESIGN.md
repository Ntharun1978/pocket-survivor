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

Key `wickwarden.save.v2` (since v1.1.0): `{ v: 2, settings, lastMode, modes: { <modeId>: record } }`. Settings are shared (music, effects, shake, reduced flashes, reduced effects — fewer particles and fireflies, no trails, render scale capped at 1.5× instead of 2× — show FPS, vibration). Each mode's record: runs, victories, best time / level / kills, fastest win, elites felled, mid-bosses felled, final bosses felled, evolutions, secrets, wins per starter, achievements, unlocks, coach seen, last run. A v1.0.0 save (`wickwarden.save.v1`, flat) is migrated into the Gloamfen's record on first launch and left in place as the fallback. Gloamfen unlock: the first dawn grants *Second Thoughts* (one card redraw per night).

## Screens

Mode selection (one illustrated card per mode: description, difficulty, best time, most kills, boss status, achievement medals, play) → starter choice (3 illustrated cards; the mode's world is loaded behind it and nothing runs until one is picked) → run (HUD: XP bar, level, health, clock, pause, carried powers with tiers, boss bar with phase ticks, announcement banner, first-run coach, the mode's own HUD) → level-up cards (and gift cards a mode offers between encounters) → pause (build, settings, give up) → results (stats, records, unlocks, achievements, damage by power, build) → replay or mode selection. Journal per mode (the Gloamfen's is the Grimoire): records, achievements, evolutions with recipes, secrets, unlock.

## Code map (since v1.1.0)

- `game/src/sim/` — the engine every mode shares: hero, combat, skills, crystals, level-ups and card flow, hazards. `sim/mode.ts` is the contract a mode's rules implement.
- `game/src/modes/<id>/` — one mode: `rules.ts` (pacing, enemy behaviour, world, pool), `view.ts` + `art/` (sprites, scenery, boss puppet), `ui.ts` (menu strings, achievements, card illustration), `index.ts` (the `ModeDef`, including sound mapping). `modes/rules.ts` and `modes/index.ts` list the modes.
- `game/src/render/` — renderer with a core atlas and one mode atlas loaded at a time. `game/src/audio/` — synth engine; a mode can register its own effects, songs and an ambience bed while loaded.

## Audio (all synthesized, `game/src/audio`)

46 effects with per-sound re-trigger gaps and voice limits, global cap 28 voices, compressor + limiter. Crystal pickups climb a pentatonic run. Music: title (D minor music-box waltz), night (A minor, layers and tempo 88→112 BPM rise with the clock), boss (D Phrygian, 140 BPM), victory and defeat stingers.

## Out of scope (follow-ups)

More heroes, more arenas, more enemy families, endless mode.

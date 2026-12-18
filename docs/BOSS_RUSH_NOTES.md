# Boss Rush: how the third mode should plug in

Nothing of Boss Rush is built. This page says where it goes and what it can reuse, as the code stands at v2.0.0.

## What a mode is

- **Rules** (`game/src/modes/<id>/rules.ts`, contract in `game/src/sim/mode.ts`): `ModeRules { id, actives, starters, passives, boons?, init }` and the per-run `ModeRuntime` (the pacer, hero movement, enemy behaviour, death hooks, environment in `late`, `damageMod`, own pickups, own card kinds through `applyCard`, summary fields). Registered by one import line in `game/src/modes/rules.ts`.
- **App side** (`game/src/modes/<id>/index.ts`, contract in `game/src/modes/types.ts`): `ModeDef { id, ui, view, audio }`: menu strings, achievements and the animated card for the mode selection screen; sprites, scenery and the view hooks; songs, ambience and the event-to-sound map. Registered by one line in `game/src/modes/index.ts`.
- The engine (`sim/`, `render/`, `audio/`, `main.ts`) never tests a mode id. The mode selection screen, the journal, the save record (`save.ts`: one record per mode id, created on first use) and loading and release on exit all work from the registry. A third folder and two import lines are the whole wiring.

## The three things the brief asked to be ready

1. **A mode can be a scripted sequence of encounters.** `game/src/sim/encounters.ts`: `EncounterScript` runs encounters at marks on any measure that only grows; an encounter with a `done` test is a gate. The Rimepass uses the wain's height. Boss Rush uses the fight number: encounter `n` spawns boss `n` in its arena and is done when it falls; encounter `n + 0.5` offers the picks and is done when one is taken. A `Pacer` only has to implement `update(dt)` and `hpMul()`; `tests/modes.test.ts` already runs a wave-less scripted mode through the engine.
2. **The boss framework is not tied to a mode.** `game/src/sim/bossfw.ts`: a boss is a `BossSpec` (entrance time, phase marks, a weighted attack table with cooldowns and readiness tests, specials forced at health marks, idle movement, `onPhase`, `always`) driven by a `BossBrain` (`update`, `force`, `interrupt`). Warnings are ordinary engine hazards (`sim.addHazard`: circle, line, ring, each with a warning time and optional damage to enemies). `sim.boss` feeds the health bar and the music; the bar's name, phase ticks and phase banner are chosen per boss kind by the mode (`ModeUi.bossBar(kind)` and the phase-banner table; bar styles are keyed by kind in `styles.css`), so ten bosses can have ten bars. Arena mechanics live in the mode's `late` hook and state (the Rimepass's lake holes, boulders, braziers are examples). Multi-part bosses exist already (an enemy can pass damage to an owner; see the Winter Coil's body).
3. **Cards between encounters.** `sim.offerCards(cards, title, sub)` opens the three-card choice at any moment, queues behind level-ups, and freezes the run like a level-up. The cards may be the ordinary pool (`rollCards(sim)` from `sim/upgrades.ts`) or the mode's own kind handled in `applyCard` (the Rimepass's Waystone gifts work this way).

## Suggested shape

- `modes/bossrush/rules.ts`: state `{ stage, arena, script }`; a pacer that advances an `EncounterScript` over `stage`; `moveHero` clamps to the current arena; `behave` dispatches to one `BossBrain` per living boss; between fights, `offerCards` twice or three times (no crystals are needed: either grant levels directly or offer picks only), heal a share of health, then build the next arena.
- One file per boss (`bosses/<name>.ts`) exporting a `BossSpec` and its arena rules, so rising complexity is a matter of ordering the list. Reusing Noctua, the Tarnmother, Auld Cairn or Vhaldrim there would mean moving their specs out of their modes first; the brief asks for ten different bosses, so new ones are the expectation.
- `modes/bossrush/view.ts`: one arena backdrop and one boss puppet per stage; `ModeView.focus` lets the camera frame an arena or an entrance instead of the hero.
- Save: the per-mode record already counts runs, victories, best time, mid-bosses and final bosses felled, achievements and unlocks. "Furthest stage reached" would be one new numeric field with a default in `save.ts`'s field-by-field repair.

## Things to decide then, not now

- Whether level-ups from crystals exist at all in that mode, or only picks between fights.
- How much health carries over between fights.
- Loading: a mode's atlas is baked on entry and released on exit. Ten bosses in one atlas may want baking per stage; `Renderer.loadMode` is the single place that would change.

# Level 4: Sir Pellam, the Iron Prior

Core idea: he is armoured on one side. Phase 1 the front, phase 2 (from half health) his back, and every guard flip swaps it again. Armoured hits deal 20%, a stunned knight takes 150%.

Files: `sim.ts` rules, `data.ts` numbers, `rig.ts` where his parts go (shared with the sprite sheet tool), `art.ts` sprites and floor, `view.ts` scene and effects, `audio.ts`.

## How the armoured side is shown
- One colour code: silver with a blue cross turns a blow, red cloth is bitten. The shield is the only big silver thing on him. On his back its steel rim stands clear of his shoulders.
- Five cold steel plates on the flagstones over the armoured cone (`drawPlates`, radius 80, 130 degrees). They follow `shieldAngle`, so they travel with the shield in a flip. Never red, never a full ring. They scatter while he is stunned.
- Glance: the shield blinks white (not the man), a four-point glint, sparks thrown sideways, one plate rings, a dry high ring. Bite: the man blinks (not the shield), a gash, red scraps, a short thick chop. Bites from his far side are drawn over his shoulder, never on the shield he wears toward the camera.

## Patterns (warning measured on the clock by the test)
| Attack | Warning | Drawn | Heard |
|---|---|---|---|
| Halberd Sweep | 1.0 s, phase 2 0.85 s | 140 degree wedge that fills the way the blade will travel; blade cocked, then a white crescent | blade drawn along stone, rising (higher in phase 2); whoosh |
| Shield Charge | 0.9 s and up (the lane lands in 4 pieces) | one lane with large chevrons; he sinks behind the shield and scrapes a boot. Gold ticks on a pillar the lane will hit | plate knock, three scrapes; running iron |
| Heel Kick | 0.85 s | circle behind him, he shifts forward and coils | harness creaking |
| Javelins | 0.9 s and 1.3 s | two lines, arm drawn back twice; each javelin flies in the last 0.25 s | two drawn breaths, a throw, a humming shaft |
| Turnabout | 0.9 s | circle with two chasing hooks, shield and plates swing round | straps, grinding iron, two bolts |

- Pillar stun (2.5 s): halberd on the floor, shield arm down, helm lolling, four stars on a halo that shortens as he comes round. The pillar shakes and splits (first hit), then loses its head (second and later). It always stays solid.
- Javelin walls (6 s): eight flagstones heaved up on edge over a dark trench as wide as what blocks Wick. They shiver in the last second.
- Pillars fade to 42% while he or Wick is behind one.
- Entrance: the camera looks at the gate for 1.8 s while the bars rise (nothing can hurt yet). Defeat, about 2.2 s: knee, shield, halberd, the iron greys, the gate opens.

## Music
`br_prior`: G Dorian, 5/4 (3 + 2), 100-114 BPM, field drum, anvil, men's drone, horn call. Past intensity 0.67 (about half health) the call and its chords are played upside down.

## Seeing it
`node tools/bossrush/prior-sheet.mjs [out.png]` for sprites and poses, `node tools/bossrush/shots.mjs 4 out.png` for the game.

## Weak spots
- When he faces the camera in phase 2 the plates lie behind him and are mostly hidden: the bare red front and the rim over his shoulders carry it there.
- When he stands at the east or west wall the shell's camera limit leaves him close to the edge of the screen; `subjects` draws the view back but cannot move that limit.
- Ward-Sense lengthens engine marks but not the sweep's own arc, nor his run in the charge, which then leaves before its lane lands.
- The song has been measured (levels, no clipping) but not judged by ear.

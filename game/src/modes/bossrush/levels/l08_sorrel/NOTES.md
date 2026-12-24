# Ward 8: Mother Sorrel, the Briar Queen

The Overgrown Conservatory. Space is the resource: her attacks leave standing
thorn, and cutting a bloom burns back everything within 160 of it.

## What is on the floor

| State | Drawn as |
| --- | --- |
| Safe | pale moonlit tile |
| About to grow | crimson ground, shoots rising through it |
| Standing thorn | black thicket with a red edge (slows and stings) |
| Bloom | ivory rose on the thorn, the target |
| What cutting it wins | amber dashed ring, radius 160, true size; thorn inside glows like coals; the dashes run out with its health |
| Bloom off screen | ivory pointer at the screen edge |

## Patterns

Warnings are the values in `data.ts`; the test measures them against its floors
(0.7 s for every mark, 0.8 s before thorn grows).

| Pattern | Phase | Warning | Seen | Heard |
| --- | --- | --- | --- | --- |
| creep | 1+ | 1.2 s | lifts the can and pours; two canes race in from the rim; stamps | water and a wooden creak, then the eruption |
| bloom | 1+ | opens 0.8 s, seed lanes 0.92 s | throws seeds of light; slim lanes with darts | harp run; two ticks, then a spit |
| snare | 1+ | 1.0 s | claw thrust; roots close in a circle; a cage holds the player 1.2 s. Phase 3: a second at 1.05 s, only if the first missed | quickening creak, then a snap |
| pollen | 1 | 1.1 s | rose shuts, swells, blows; wide yellow-green lane (pushes, no damage) | rising in-breath, then the gust |
| wheel | 2, 3 | 0.82 s | arms wide; wedges ahead of four thorned canes | slow heavy creak, a swish per step |
| drag | 2 | 1.0 s | crouches, runs a lane as wide as her body; each length stays marked until she has passed; thorn grows behind | scrape, then footfalls |
| overgrow | 3 | 2.0 s | can upturned overhead; band from the glass in to 413 | glass and wood giving way |

Phase 2 opens with the uprooting (1.4 s): the bed breaks and stays broken.
Her mantle has ten rose canes and shows how much of the floor is thorn: two
always stand, the rest burn off as floor is won back, and her heart brightens.
Defeat (2.3 s): petals burst, she browns and folds, thorn withers from the rim
inward, one ivory bud is left in the moonlight.

## Damage to her

Damage is multiplied by 0.24 + 0.17 x the open share of the floor (`hide`,
`hideOpen`, `mantle()`): 0.41 on bare floor, 0.325 with half of it thorn. So
burning thorn back is also how she is hurt faster.

## Fair marks

- Rooted: no attack begins and no seed is aimed while roots hold the player, in
  the 0.4 s after, or in the last 0.5 s before a snare closes. Rest still counts.
- Seeds: a bloom looks for a walk out of every damaging mark, thorn, her body
  and the turning wheel (`seedLeavesRoom`). If none is left it waits; waiting
  blooms then spit 0.3 s apart.
- Drag: the mark strikes once per run as she passes; her touch does nothing then.
- The pollen puff goes down the marked lane.
- Ward-Sense leaves marks alone (blows 5% softer a level, 4% more speed on a mark).

Files: `rig.ts` is the puppet, `thorn.ts` the thicket (rebuilt only when the floor
changes), `house.ts` the glasshouse. The song `br_sorrel` is a canon in 5/4, G Dorian.

## Known weak spots

- After her defeat the engine stops calling the level: the view runs the withering.
- A seed marked over 0.5 s before a snare closes can still hit a player the
  snare then catches; both could be walked out of.
- Thorn follows a 40-unit grid, so its edge is stepped, and a creep mark is a
  straight lane while the thorn it leaves is blocky.
- With several blooms open, rings and seed lanes overlap and the floor gets busy.
- The balance test drives an automated player; nobody has played her by hand.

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
| snare | 1+ | 1.0 s | claw drawn back and thrust; roots close in a circle; a cage holds the player | quickening creak, then a snap |
| pollen | 1 | 1.1 s | rose shuts, swells, blows; wide yellow-green lane (pushes, no damage) | rising in-breath, then the gust |
| wheel | 2, 3 | 0.82 s | arms wide; wedges ahead of four thorned canes | slow heavy creak, a swish per step |
| drag | 2 | 1.0 s | crouches, runs her lane on eight legs, thorn grows behind | scrape, then eruptions |
| overgrow | 3 | 2.0 s | can upturned overhead; band from the glass in to 413 | glass and wood giving way |

Phase 2 opens with the uprooting (1.4 s): the bed breaks and stays broken.
Her mantle has ten rose canes and shows how much of the floor is thorn: two
always stand, the rest burn off as floor is won back, and her heart brightens.
Defeat (2.3 s): petals burst, she browns and folds, thorn withers from the rim
inward, one ivory bud is left in the moonlight.

## Files

`art.ts` sprites, floor, vignette. `rig.ts` the puppet (springs, two-bone limbs,
planted feet). `thorn.ts` the thicket (pooled sprites and cached shapes, rebuilt
only when the floor changes). `house.ts` glasshouse decor. `view.ts` marks,
blooms, events. `audio.ts` 17 effects and `br_sorrel`: 5/4, G Dorian, a canon.

## Known weak spots

- After her defeat the engine stops calling the level, so the withering is run
  by the view, not by `a.deadT`.
- A longer warning (Ward-Sense) stretches the marks but not `a.pend`: the thorn
  then grows before the stretched mark has run out.
- Thorn follows a 40-unit grid, so its edge is stepped, and a creep mark is a
  straight lane while the thorn it leaves is blocky.
- With several blooms open, rings and seed lanes overlap and the floor gets busy.
- The balance test drives an automated player; nobody has played her by hand.

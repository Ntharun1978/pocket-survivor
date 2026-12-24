# Level 1: Mossjaw, the Lantern Toad

The lesson is "read the shape": a line says step aside, a circle says step out, a cone says
get beside or behind it. One phase. Rhythm: tongue, tongue, hop, croak (varied 20%).

| Pattern | Warning (measured) | Counter | Drawn | Heard |
|---|---|---|---|---|
| Tongue lash (101), 12 | 1.08 s | step sideways | red lane from the mouth, arrows run along it; the toad leans back, then opens its mouth | `tongue_aim` as it is marked, `tongue` as it lands |
| Belly flop (102), 20 | 1.28 s | step out, then punish (stuck 2 s, x1.5) | the pad glows red, the toad's shadow grows on it, crouch 0.38 s then the leap | `pad_glow`, `hop`, `land`, `daze` |
| Croak (103), 12 and a shove | 1.33 s | beside or behind it | 90-degree cone, sound arcs rolling out, the throat sac swells | `croak_swell` (rising hum), `croak` |

Numbers come from `[l01 warnings]` in `tests/bossrush/l01_mossjaw.test.ts` (engine steps of 1/60 s).

## How the marks work
- All three are drawn by `drawHazard` in one language: the full outline at once, a brighter fill that
  grows through the shape, and it lands when the fill meets the edge. The outline turns from red to
  near white for the last 30%. A dark seam under it keeps it readable on water, pads and stone.
- The first two marks of each shape also teach: while Wick stands inside one, white arrows at his feet
  run the shortest way out (`teach`). They restart with every attempt.
- The landing pad glows in the danger colour, not in lamp gold: a gold ring looked like an invitation.
- The tongue is drawn from the boss's attack clock, not from the hazard. It leaves the mouth 0.09 s
  before the line lands, is at full stretch over the whole lane on the step that hurts, holds 0.13 s,
  then reels in slack. Its width is a bit less than half the lane; the red streak shows the full width.

## Fight length (health 3200)
The design table says 2600; it was raised so a starter at tier 2 lands in the 75 to 150 s target.
Measured with the automated player: tier 2 builds 75 to 102 s, tier 1 149 to 174 s, tier 3 51 to 78 s.

## Weak spots
- Seen from behind (facing north) the toad has no open-mouth frame; the tongue comes from behind its head.
- The hit flash whitens the whole toad for a frame or two, most visibly in the air.
- A croak close to the wall covers part of the stone path, so one of the two ways out can be slower water.

# Level 2: the Tallow Abbess

The candles are the fight. Each sings for 7 s, then fires a Vesper ray at Wick and starts again, 3 damage
stronger each time (16 up to 28). Kill them, or put a pew between. One phase. Rhythm: kindle, drip, trail,
drip, snuff (varied 20%); at half health she kindles at once.

| Pattern | Warning (measured) | Counter | Drawn | Heard |
|---|---|---|---|---|
| Vesper ray (201), 16 to 28 | 0.98 s, after the 7 s hymn | a pew, or a step aside | see below | `last` 2 s before the mark, `hymn` as it is marked, `ray` |
| Wax drip (202), 14 | 0.98 s | walk through the gaps | five circles, a drop falling on each | `drip` |
| Hot trail (203), 12 | 0.98 s | stand off it; the wax burns 8 per s and slows for 6 s | lane with seething wax, then the amber channel | `trail`, `glide` |
| Snuff (204), 22, heals 4% a candle | 1.18 s | leave the circle; kill candles first | rings collapse on her, light streams from the candles into her mouth | `snuff`, `snuffhit`, `heal` |

Numbers come from `[abbess warnings]` in `tests/bossrush/l02_abbess.test.ts` (engine steps of 1/60 s).

## The candles' countdown
- 0 to 5 s: a gold clock over the candle and a gold ring at its foot fill up.
- Last 2 s: the flame stands up tall and violet, the clock grows, a white ring closes on the flame, and a
  dotted "gaze" runs from the candle to Wick, already stopping at any pew between them. The gaze is only
  a hint and does no harm; the ray is aimed when its lane appears.
- While the ray is marked, the clock stays full and violet.
- Out of the frame, every lit candle has a pointer at the frame's edge (`pointer`): a small flame inside
  the same clock, with a beak toward the candle. It turns violet with the same closing ring. It is sized
  in screen pixels, kept below the boss bar, and pointers slide apart when they would overlap.

## The ray and the pews
The lane is violet and fills from the candle. If a pew stops it, the lane breaks on a gold lip, the pew is
outlined in gold and the floor behind it is tinted warm: gold always means shelter here, violet always
means harm. Her trail is also a violet lane but passes through pews; the wax bubbling along it tells them apart.

The simulation emits one extra event, `abLast`, when 2 s of a hymn are left. It feeds the sound and a flash;
no rule reads it.

## Fight length
Automated players win in 97 to 158 s with ordinary builds; moths with storm take 116 to 256 s.

## Weak spots
- With four candles lit and all of them out of view the edge of the frame gets busy.
- Two rays crossing her trail stack several violet layers; the outlines carry it, the fills get heavy.
- The gold pew outline is drawn over Wick when he stands right against the pew.

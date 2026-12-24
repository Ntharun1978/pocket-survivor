# Level 2: the Tallow Abbess

The candles are the fight. Each sings for 7 s, then fires a Vesper ray at Wick and starts again, 3 damage
stronger each time (16 up to 28). Kill them, or put a pew between. One phase. Rhythm: kindle, drip, trail,
drip, snuff (varied 20%); at half health she kindles at once.

| Pattern | Warning (measured) | Counter | Drawn | Heard |
|---|---|---|---|---|
| Vesper ray (201), 16 to 28 | 0.98 s, after the 7 s hymn | a pew, or a step aside | lane with a core of flame orange (see below) | `last` 2 s before the mark, `hymn` as it is marked, `ray` |
| Wax drip (202), 14 | 0.98 s a drop, 0.16 s apart | step over the seam behind a drop that has landed | a run of touching circles, amber wax filling each, a drop falling on it | `drip` |
| Hot trail (203), 12 | 0.98 s | stand off it; the wax burns 8 per s and slows for 6 s | scorched lane, a tongue of pale wax creeping down it, then the amber channel | `trail`, `glide` |
| Snuff (204), 22, heals 2% a candle | 1.18 s | leave the circle; kill candles first | a bank of grey-violet smoke wheels in on her, light streams from the candles into her mouth | `snuff`, `snuffhit`, `heal` |

Numbers come from `[abbess warnings]` in `tests/bossrush/l02_abbess.test.ts` (engine steps of 1/60 s).

Every mark keeps the violet rim that means harm (white-hot for its last 30%); the fill says which one it is.

## Her look
Side on, bent double under five candles rooted in her back (no two alike, all leaning, one out and smoking),
head sunk forward, half her face run away, a long puddle dragged behind. Tallow yellow, smoke brown, flame
orange. She turns to face Wick when she kindles or drips. Nothing about her is frontal, white or symmetrical:
that is Canticle's (ward 7).

## The drip
`dripSeam` lays 3 to 7 drops 90 apart, from beside her, bowing to one side, exactly onto the spot Wick is
heading for, and two past it (the wall cuts it short). The whole seam is drawn as a thread with beads at once;
the drops are marked and fall along it one every 0.16 s. She is free again before the last ones land, so the
attack takes about as long as the old one did.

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
The lane has violet edges and a core of flame that runs out from the candle. If a pew stops it, the lane breaks on a gold lip, the pew is
outlined in gold and the floor behind it is tinted warm: gold always means shelter here, a violet
edge always means harm. Her trail passes through pews: it is brown and full of wax, never orange.

The simulation emits one extra event, `abLast`, when 2 s of a hymn are left. It feeds the sound and a flash;
no rule reads it.

## Fight length
Automated players, 20 seeds a build, medians: storm with wick 94 s, wick with moths 107 s, wick with storm 103 s,
moths with storm 126 s (single fights 66 to 253 s). Target 90 to 170 s.

## Weak spots
- With four candles lit and all of them out of view the edge of the frame gets busy.
- Two rays crossing her trail stack several layers; the outlines carry it, the fills get heavy.
- A drip aimed at a Wick who hugs the wall is only three or four drops long.
- The gold pew outline is drawn over Wick when he stands right against the pew.

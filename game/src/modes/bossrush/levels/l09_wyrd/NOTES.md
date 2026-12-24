# Level 9: The Wyrd Three (Brannoch, Síle, Old Murrin), the Loom Room

Files: `sim.ts` rules, `rig.ts` puppet joints (no Pixi), `art.ts` Canvas2D parts, `view.ts`, `audio.ts`.
`node tools/bossrush/wyrd-sheet.mjs out.png` paints every part and pose without the game.

## The shared life
The boss (`wyrd`) is the life itself: untargetable, parked 2600 units away (the arena
clamp mirrors it, so on either side), never drawn.
The sisters are ordinary enemies with a huge nominal health; each tick `late` moves what they
lost onto the anchor and tops them up again.
How much of a blow counts (`damageMod`, `W.passOn` / `W.passOff`):
- The sister whose turn it is passes **23%** to the shared life, one who waits **10%**; the last to
  act keeps 23% until the next turn. In a together-turn, walk included, all three pass 23%.
- So little, because a skill may strike three bodies at once and the life is 15,000: the shares put
  an ordinary build in the 2:40 to 4:10 target. Unequal, so that it pays to follow the crown.
  They act like health: raising both by 10% is about 10% less life.
- A thread's 300 counts the **full** blow. Nothing counts in the entrance or 1 s after a phase change.
Kill the fight through a sister in tools: `sim.damage(boss, ...)` always does 0 here.
Ward-shards drop at the boss, so `late` brings them to the sister last struck (untested here).

## Reading the picture
| Sister | Colour | Shape | Gait | Her marks |
|---|---|---|---|---|
| Brannoch | red `#ff4b38` | wall of a woman, stone hammer | plods, drags the hammer | blocks lighting up (slam), a splitting crack (quake) |
| Síle | acid green `#c3f53c` | all shins, a needle as long as she is | runs on her toes | running stitches to an arrowhead |
| Old Murrin | orchid `#e36cff` | hump of shawls, tall distaff | floats, head a beat late | slack strands drawing straight |

- Crown and dashed ring on whoever acts; the others are slightly shaded. A crowned or anchor sister
  blinks white when hit, one at a time (the one struck last); a waiting one only sheds wool.
- Strung thread: plaited cord; strands part at 1/3 and 2/3 of the 300 damage. The anchor sister
  carries shears and a ring that empties. All dotted or thin lines are harmless.
- Camera (`subjects`): a thread's anchor and the acting sister first, then the nearest that fit.
  Anyone off the frame gets a coloured pointer with her tool at the screen's edge.

## Patterns and measured warnings (tests)
| Pattern | Phase | Warning | Heard |
|---|---|---|---|
| Hammer Slam | 1, 2 | 1.1 s | oak groan and scrape, then stone |
| Needle Darts x3 | 1, 2 | 0.7 s each | steel ring, rising each time; swish and quiver |
| Thread | 1, 2 | 1.0 s | a string drawn up, then a pluck; a snap when cut |
| Quake | 2 | 0.8 s per segment | rumble, a crack per segment |
| Weave | 2, 3 | 1.6 s (after a 0-1 s gather) | a chord wound tighter |
| Together | 3 | 1.0 s dart and thread, 1.1 s slam (after the walk and a 0.8 s count) | three shuttles, then three knocks, one per sister |

Before slam, darts, thread or quake the crowned sister walks to 250 units from Wick, so she is
below the HUD when she acts; nothing is marked until then. Together: the three first walk to the
corners of a triangle round Wick (346 apart, dotted paths in their colours, following him until they
arrive); by the rim it stays inside and he faces one side of it. The last count's thread frays as
they set off. `planTogether` tries every pair and five darts until Wick has a reachable safe spot.
Entrance 3.0 s: spun out of the loom one by one. Defeat 2.4 s: they unravel into one ball of yarn.
Music `br_wyrd`: a three-voice round in B Dorian, 9/8. One sister's tune at a time while the
fight is cool, all three at once at the end.

## Known weak spots
- Three bodies spread wider than about 440 units cannot all fit a phone; the pointers cover it.
- Between turns the sisters may still bunch up (they only keep 110 units apart).
- In phase 2 the weave often starts with the sisters far apart, so they rush (520 units/s).
- Judged from still frames in headless Chromium; not played on a phone, music not heard by ear.

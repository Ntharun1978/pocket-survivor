# Level 9: The Wyrd Three (Brannoch, Síle, Old Murrin), the Loom Room

Files: `sim.ts` rules, `rig.ts` puppet joints (no Pixi), `art.ts` Canvas2D parts, `view.ts`, `audio.ts`.
`node tools/bossrush/wyrd-sheet.mjs out.png` paints every part and pose without the game.

## The shared life
The boss (`wyrd`) is the life itself: untargetable, parked 2600 units away (the arena
clamp mirrors it, so on either side), never drawn.
The sisters are ordinary enemies with a huge nominal health; each tick `late` moves what they
lost onto the anchor. The crowned sister passes on 23% of a blow, a waiting one 10%.
Kill the fight through a sister in tools: `sim.damage(boss, ...)` always does 0 here.
Ward-shards drop at the boss, so `late` brings them to the sister last struck. The level's test
does not run `rules.ts` and so does not cover this.

## Reading the picture
| Sister | Colour | Shape | Gait | Her marks |
|---|---|---|---|---|
| Brannoch | red `#ff4b38` | wall of a woman, stone hammer | plods, drags the hammer | blocks lighting up (slam), a splitting crack (quake) |
| Síle | acid green `#c3f53c` | all shins, a needle as long as she is | runs on her toes | running stitches to an arrowhead |
| Old Murrin | orchid `#e36cff` | hump of shawls, tall distaff | floats, head a beat late | slack strands drawing straight |

- Crown over whoever acts, plus a dashed ring at her feet; the others stand slightly shaded.
- A crowned (or anchor) sister blinks white when hit, only ever one of them at a time (the one
  struck last); a waiting one only sheds wool.
- Off the frame: a coloured pointer with her tool at the screen's edge.
- Strung thread: plaited cord with a white core. Strands part at 1/3 and 2/3 of the 300 damage,
  ends stick out, the core thins and flickers. The anchor sister carries shears and a ring that
  empties; a dotted slack line runs from her to her peg. All dotted or thin lines are harmless.
- Camera (`subjects`): the anchor of a thread and the acting sister first, then the nearest,
  as many as fit the widest frame; pulls fade in and out.

## Patterns and measured warnings (tests)
| Pattern | Phase | Warning | Heard |
|---|---|---|---|
| Hammer Slam | 1, 2 | 1.1 s | oak groan and scrape, then stone |
| Needle Darts x3 | 1, 2 | 0.7 s each | steel ring, rising each time; swish and quiver |
| Thread | 1, 2 | 1.0 s | a string drawn up, then a pluck; a snap when cut |
| Quake | 2 | 0.8 s per segment | rumble, a crack per segment |
| Weave | 2, 3 | 1.6 s (after a 0-1 s gather) | a chord wound tighter |
| Together | 3 | 1.0 s dart and thread, 1.1 s slam (after a 0.8 s count) | three knocks, one per sister |

Entrance 3.0 s: spun out of the loom one by one. Defeat 2.4 s: the thread drags them together,
parts, and they unravel (the one struck last first) into one ball of yarn.

Music `br_wyrd`: a three-voice round in B Dorian, 9/8. One sister's tune at a time while the
fight is cool, all three at once at the end.

## Known weak spots
- Three bodies spread wider than about 440 units cannot all fit a phone; the pointers cover it.
- The sisters may stand on top of one another in phase 3 (they only keep 110 units apart).
- In phase 2 the weave often starts with the sisters far apart, so they rush (520 units/s).
- Judged from still frames in headless Chromium; not played on a phone, music not heard by ear.

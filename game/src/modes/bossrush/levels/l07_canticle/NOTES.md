# Level 7: Canticle, the Organ-Saint

Remember the order, then follow it. Six floor cells, six voices: ruby circle C4,
amber triangle D4, gold star E4, emerald diamond G4, sapphire crescent A4,
violet cross C5 (`data.ts`, `VOICES`). Phases 1-2: sectors. Phase 3: rows across
the hall, laid out from where the saint stands.

## Patterns (shortest warning the test measures, light to landing)

| Pattern | Warning | Seen | Heard |
|---|---|---|---|
| Canticle | 2.38 s | cells shown one by one, erupt in the same order | two bells up, sung notes, full organ on the same notes |
| Reprise (P2+) | 1.38 s | as above, last shown erupts first | bells reversed and falling, then the same |
| Chord | 1.18 s | three cells hot at once | rolled bells, three voices together |
| Note orbs | 0.88 s hanging | rings that fill, dots along the heading | four rising flutes, a falling chirp as each leaves |
| Held notes (P2+) | 1.38 s | two cells with a fermata, both stay 6 s | the music takes the pitch up as a throbbing reed |
| Processional (P3) | 2.88 s | rows light and erupt along its walk | footfalls; held notes are hushed first |

In phases 2-3 the last cell of a Canticle or Reprise is held for 8 s.

## The floor's language (`view.ts`)

- Shown: clean glass in the cell's colour, large glyph, rolling sound rings
  (inward for a reprise), then dark again.
- About to erupt (0.7 s; the chord its whole 1.2 s): colour gives way to dark
  ember with orange hatching; a white front closes on the edges and lands there.
- Held: own colour, vibrating strings, ember edge, a fermata in a ring that
  runs down; it gutters in the last second. A cell that will be held carries a
  fermata when it is shown.
- Board under the boss bar: "In order", "Reversed" or "Together", chevrons and a
  playhead running that way. A sung slot goes blank: it never gives the order away.
- The halo is a map of the hall, lit pane by pane, for cells off the screen. The
  rays behind it turn backward for a reprise.
- Cell edges are drawn over effects, but cut out round the saint.
- Reduced flashes: no blinking edges, weaker eruption light. Reduced effects:
  fewer shafts and particles.

## Sound (`audio.ts`)

`br_canticle`: 5/4 at a fixed 100 BPM (one shown cell per beat), organ, only the
pitch classes C D E G A, almost nothing between C4 and C5. Hymn and toccata rest
while a song is on. `node tools/bossrush/canticle-audio.mjs` measures every
effect, checks each voice's sung and erupting note, and lists the song's pitches.

## Known weak spots

- With Wick on the far south rim the saint's head is behind the HUD; the board
  is fixed to the screen for that reason.
- Southern sectors show only about 150 units on a phone when Wick is north. Their
  glyphs are moved into view, but a player sees less of them.
- The music's rests and held reeds follow the wall clock, so a pause in the
  middle of a song puts them out by the length of the pause. The sung notes do not.
- The phase banner covers the halo for its three seconds; the board moves below it.

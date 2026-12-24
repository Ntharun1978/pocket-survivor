# Ward 10: Umbra, the Wick Unmade

Wick's own shadow, stood up. Four phases, four arenas, one song in four forms.
Rules are in `sim.ts`, numbers in `data.ts`; the view and the sound only read them.

## Patterns (warning = seconds measured by the level's test)

| Pattern | Phase | Warning | Seen | Heard |
|---|---|---|---|---|
| Mirror marks | 1, 4 | 1.0 | two marks that turn opposite ways, one on Wick, one on his reflection | a glass note rising while its double falls |
| Shadow beam | 1, 2, 4 | 1.1 | crook levelled, chevron lane, then a black blade that closes to a line | air drawn in, then a tear |
| Trail of ash | 1, 2, 3 | 0.8 | rings laid along Wick's own steps | crackle, then soft thuds |
| Snuff | 2, 3 | 1.0 | fingers close on a lamp inside a mark | three notes sliding down |
| Grasping hands | 2, 3, 4 | 0.8 | four waves of hands rising out of small rings | nails on stone |
| The Ten Doors | 3, 4 | 1.2 | the ward's doorway slams up, opens, its lane fires | two knocks, a hinge, a bell pitched per ward |
| Lights Out | 4 | 2.8 | rings close on the arena; lit lamps get a gold ring, a shaft and chevrons | the music drains to a clock; a heart speeds up |

Danger is always magenta going to white. Amber is always the player's light.

## Arenas

1. Lamplit floor with a two-part seal. Umbra's reflection walks opposite Wick.
2. Four lamps out, a sheet of dark with holes for the light, eyes in it. Lamps relight.
3. The floor becomes a ten-petal rose window, one ward's colour and sign to each.
4. The floor splits and falls away; the last ring hangs in front of an eclipse.

## Defeat (about 2.4 s)

When the last boss falls the fight is cleared and the arena stops ticking, so the view runs the scene
on its own clock (`deadT`, times in `END`): lantern breaks, it folds flat, slides home under Wick, the
four lamps light in turn, the floor heals, dawn comes down the shaft. The shell cuts the music at that
moment, so the `defeat` effect *is* the dawn music: the title tune, right way up, in D major.

## Music

The title waltz turned upside down. The song reads a small `cue` (phase, Lights Out, lamps lit) set by
the level's events and changes on the beat; if it starts mid-fight it falls back to intensity.
3/4 at 132, 4/4 at 92, 10/8 at 156, 4/4 at 160. In phase 2 the music box gets louder with each lamp lit.

## Weak spots

- Phase 4's music starts about twice as many voices a second as the shared boss theme (58 against 28).
  If a slow phone crackles, thin `collapseBar` first: the organ run, then the hats.
- Most of the rim is off screen on a phone. A lane whose door is out of sight shows that door where the
  lane comes into view; it is a picture there, not the place the lane starts.
- Phase 4 opens with Lights Out, so the eclipse is only fully seen once that has landed.
- The figure is drawn over the dark and over Wick from phase 2 on. It thins to about 60% when he is
  behind it, and to 40% over a lit lamp during Lights Out; marks under its robe are still partly covered.

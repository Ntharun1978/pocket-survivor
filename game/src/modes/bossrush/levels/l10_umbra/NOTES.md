# Ward 10: Umbra, the Wick Unmade

Wick's own shadow, stood up. Four phases, four arenas, one song in four forms.
Rules are in `sim.ts`, numbers in `data.ts`; the view and the sound only read them.

## Patterns (warning = seconds measured by the level's test)

| Pattern | Phase | Warning | Seen | Heard |
|---|---|---|---|---|
| Mirror marks | 1, 4 | 1.0 | two marks that turn opposite ways, one on Wick, one on his reflection | a glass note rising while its double falls |
| Shadow beam | 1, 2, 4 | 1.1 | a lane through Umbra both ways at once, then a black blade that closes to a line | air drawn in, then a tear |
| Trail of ash | 1, 2, 3 | 0.8 | rings laid along Wick's own steps | crackle, then soft thuds |
| Snuff | 2, 3 | 1.0 | fingers close on a lamp inside a mark | three notes sliding down |
| Grasping hands | 2, 3, 4 | 0.8 | four waves of hands rising out of small rings | nails on stone |
| The Ten Doors | 3, 4 | 1.2 | the ward's doorway slams up, opens, its lane fires | two knocks, a hinge, a bell pitched per ward |
| Lights Out | 4 | 2.8 | see below | the music drains to a clock; a heart speeds up |

Danger is always magenta going to white. Amber is always the player's light.

## Rules worth knowing

- **Lights Out**: Umbra is Wick's exact mirror while it winds up. If its place is within `LIGHTS.pinR` (66)
  of a *lit* lamp when it lands, the wave breaks and it is held for 2.4 s, taking 1.5x damage; then that lamp
  burns out. Otherwise the wave hits. So Wick stands opposite a lit lamp, not in it. If no answer is within
  60% of a walk, the best lamp lights itself. Slowest straight walk in the test: 1.67 s of 2.8.
  Gold ring = the lit lamp, dashed ring with Wick's outline = his place; their outer edge is the radius tested.
- **Ten Doors**: door to opposite door nearest Wick, the shorter line nearest Wick, another through the
  middle, and the shorter one mirrored through the centre (`doorVolley`). All four are fixed when the volley
  begins. Standing still anywhere is hit; the dodger walks out from everywhere tested.
- **Blink**: no contact damage for 0.6 s after, nor during Lights Out, nor while it is held.
- Phases 3 and 4 open with 2.1 s of rest, so no mark is hidden by the 2 s phase banner.
- **Health**: `BOSS.hp` here is the fight alone (about 260 s for the automated player). In the real mode it
  is multiplied by `BOSS_HP_MUL[9]` in the shared `modes/bossrush/data.ts`: change length there.

## Arenas

1. Lamplit floor with a two-part seal. Umbra's reflection walks opposite Wick.
2. Four lamps out, a sheet of dark with holes for the light, eyes in it. Lamps relight.
3. The floor becomes a ten-petal rose window, one ward's colour and sign to each.
4. The floor splits and falls away; the last ring hangs in front of an eclipse.

## Defeat (about 2.4 s)

The arena stops ticking when the last boss falls, so the view runs the scene on its own clock (`deadT`,
times in `END`). The shell cuts the music then, so the `defeat` effect *is* the dawn music.

## Music

The title waltz turned upside down. The song reads a small `cue` (phase, Lights Out, lamps lit) set by
the level's events and changes on the beat; if it starts mid-fight it falls back to intensity.
3/4 at 132, 4/4 at 92, 10/8 at 156, 4/4 at 160. In phase 2 the music box gets louder with each lamp lit.

## Weak spots

- Phase 4's music starts about twice as many voices a second as the shared boss theme (58 against 28).
  If a slow phone crackles, thin `collapseBar` first: the organ run, then the hats.
- Most of the rim is off screen on a phone. A lane whose door is out of sight shows that door where the
  lane comes into view; it is a picture there, not the place the lane starts.
- In phase 2 it is drawn a third smaller and thins to about a third when Wick, a relight ring or a mark is
  behind it, so for moments the boss itself is faint.
- The face (a broken lantern pane with a flame) is small on a phone: at full zoom-out it reads as one light.

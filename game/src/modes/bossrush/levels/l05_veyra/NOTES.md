# Level 5: Veyra of the Hundred Panes

Only one of her is real: 3 images in phase 1, 5 from half health. Skills strike the nearest foe, so Wick has
to stand by the real one; damage on a reflection is wasted (it cracks after 60 and returns with a later blink).
Rhythm: panes, shuffle, prism, panes; then kaleido, panes, prism, shuffle, shards (varied 20%).

| Pattern | Warning (measured) | Counter | Drawn | Heard |
|---|---|---|---|---|
| Pane volley (501), 14 | 0.98 s | stand between the lanes | every image aims a shard down a marked lane | `throw`, `shard` |
| Shuffle, no damage | 0.6 s glide | follow the shadow | all images glide to new points | `shuffle` |
| Prism beam (502, bounces 503), 22 | 1.18 s | read the bend | one lane that turns at the panes, with a cyan core | `prism_charge`, `prism_fire` |
| Kaleidoscope (504), 16, phase 2 | 0.93 s a lane, 0.45 s apart | walk with the gap | images wheel round the centre and fire in turn | `kaleido`, then `shard` for each lane |
| Glass rain (505), 18, phase 2 | 1.08 s | step out | three circles, a pane growing over each | `rain`, `smash` |

Numbers come from `[veyra warnings]` in `tests/bossrush/l05_veyra.test.ts` (engine steps of 1/60 s).

## The two tells
- Shadow: her own outline (gown and fan) thrown down-right over the floor. Nothing else on the floor is black.
- Glint: a small amber star in her hand-mirror; the reflections' mirrors stay cold and blue.
- Everything else is the same for every image: picture, pose, bob, light pool, ribbons, edge pointers.
  Only the real one fires the prism, which is a third, deliberate tell.
- In a shuffle each image glides from its old point to its new one over the full 0.6 s, a pale copy fading
  behind it, and the shadow and a dimmer glint travel with the real one. The simulation still moves her at the
  end, so skills cast during the glide strike the point she left.

## The frame
`subjects` hands the camera every image with the same weight (their destinations while they blink). The
mirror ring is 660 wide and the farthest view shows about 560 on a phone, so all five cannot always fit: the
frame then leans toward the side Wick is on, and every image outside it has the same silver pointer at the edge.

## The marks
Lanes are drawn by `lane`: full outline on a dark seam, a fill that runs down it, hot edge for the last 30%.
The prism's fill runs along the whole bent path, so it reaches each pane, lights it, and turns.

## Fight length (health 7000, target 120 to 210 s)
Automated player, ordinary build, seeds 1 to 3, hit for 0 every time: storm 169, 141, 110 s; moths 231, 133,
262 s; wick 114, 133, 109 s; median 133 s. Reflections cracked: storm 9 to 16, moths 4 to 9, wick 17 to 22.

## Weak spots
- Two of the nine runs (both moths) go past the 210 s target: moths have to stand right beside her.
- When Wick stands far to one side, the real one can be out of frame on the other; the pointers do not say which.
- A phase 2 prism has three legs and two of its bends are often beyond the sides of a phone screen.
- She steps out of the north pane behind the boss bar; she is in clear view from about 1 s.

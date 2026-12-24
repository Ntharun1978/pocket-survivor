# Level 5: Veyra of the Hundred Panes

Only one of her is real: 3 images in phase 1, 5 from half health. Skills strike the nearest foe, so Wick has
to stand by the real one; damage on a reflection is wasted (it cracks after 60 and returns with a later blink).
Rhythm: panes, shuffle, prism, panes; then kaleido, panes, prism, shuffle, shards (varied 20%).

| Pattern | Warning (measured) | Counter | Drawn | Heard |
|---|---|---|---|---|
| Pane volley (501), 14 | 0.98 s | stand between the lanes | every image aims a shard down a marked lane | `throw`, `shard` |
| Shuffle, no damage | 0.6 s glide | follow the shadow | all images glide to new points | `shuffle` |
| Prism beam (502, bounces 503), 22 | 1.18 s | read the bend | one lane that turns at the panes, with a cyan core | `prism_charge`, `prism_fire` |
| Kaleidoscope (504), 16, phase 2 | 0.93 s a lane, 0.45 s apart | step off each bent lane into the gap | images wheel and light the panes in turn; each lane enters at one pane and is turned by another | `kaleido`, then `shard` for each lane |
| Glass rain (505), 18, phase 2 | 1.08 s | step out | three circles, a pane growing over each | `rain`, `smash` |

Numbers come from `[veyra warnings]` in `tests/bossrush/l05_veyra.test.ts` (engine steps of 1/60 s).

## The two tells
- Shadow: her own outline (gown and fan) thrown down-right over the floor. Nothing else on the floor is black.
- Glint: a small amber star in her hand-mirror; the reflections' mirrors stay cold and blue.
- Everything else is the same for every image: picture, pose, bob, light pool, ribbons.
  Only the real one fires the prism, which is a third, deliberate tell.
- Out of the frame every image has the same silver pointer; hers alone casts a small black shadow down-right,
  the shape of the one on the floor.
- In a shuffle each image glides from its old point to its new one over the full 0.6 s, a pale copy fading
  behind it, and the shadow and a dimmer glint travel with the real one. The simulation still moves her at the
  end, so skills cast during the glide strike the point she left.

## The frame
`subjects` hands the camera every image with the same weight (their destinations while they blink). The
mirror ring is 660 wide and the farthest view (`zoomFar` 0.66) shows about 620 on a phone, so with Wick to one
side all five do not fit: the frame leans toward Wick and the rest have pointers.

## The marks
Lanes are drawn by `lane`: full outline on a dark seam, a fill that runs down it, hot edge for the last 30%.
The prism's fill runs along the whole bent path, so it reaches each pane, lights it, and turns.

## The kaleidoscope
`chooseKal`: the image whose turn it is lights the pane behind it; the lane runs from there to a second pane two
or three places on, which turns it through Wick, or (every second lane) 130 to one side. The turn is the pane's
own, not a strict mirror angle, or no lane could reach a Wick standing near the middle. Both legs are marked at
once with the same warning and never move. No lane passes within 26 of the exact middle, a pane turns one lane at
a time, and a lane is only marked if Wick, walking straight at 85% speed, can get clear of it and of all others
(`kalWayOut`); otherwise that beat stays empty. The test checks this again with its own wider search at every mark,
for a Wick who dodges, stands, circles, sits in the middle or hugs the wall.

## Fight length (health 7000, target 120 to 210 s)
Automated player, ordinary build, seeds 1 to 8, median 135 s: storm 96 to 189 s and one of 299 s, moths 123 to
299 s, wick 94 to 160 s. Hit twice in 24 fights, by a kaleidoscope lane or a pane. The test wants the median in
range, nine runs in ten under 273 s, and none over 336 s.

## Weak spots
- Most moths runs go past the 210 s target: moths have to stand right beside her.
- The east and west panes are off a phone's frame, so lanes they turn show their bend only as two lanes.
- A phase 2 prism has three legs and two of its bends are often beyond the sides of a phone screen.
- She steps out of the north pane behind the boss bar; she is in clear view from about 1 s.

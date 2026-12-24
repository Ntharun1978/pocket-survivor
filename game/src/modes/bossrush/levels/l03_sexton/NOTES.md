# 3. Sexton Marrowbell, the Belled Yard

The fight is reading an order: which bell rings first. Scarlet is the only
thing that hurts; gold posts help; the moon, the grass and his coat are cold.

## Patterns (warning times measured by the test)

| Pattern | Phase | Warning | Drawn | Heard |
|---|---|---|---|---|
| Sow bells (301-303) | 1, 2 | 1.6 / 2.4 / 3.2 s | bells fly from his hand in an arc with a fading bronze trail; each ring's edge is its fuse and runs out on one shared 3.2 s clock | a clink and soft earth; quickening ticks; a small bell rings high, a big one low |
| Toll, straight after every second sowing | 1, 2 | at least 0.9 s left after a 0.6 s wind-up | he lifts the hand-bell; pale rings cross the yard, every fuse snaps down with a flash, the tallies jump and struck-off strokes fly away | hand-bell and passing-bell together |
| Shovel toss (310) | 1, 2 | 1.0 s | clods in the air, a ring filling toward the edge | scrape, then a wet thump |
| Grave rise (320) | 2 | 0.9 s | the ground cracks and heaves inside the ring, a mound breaks through | low heave, then rattling bones |

## Reading the order

- Tally strokes under each bell: I rings first, then II, then III. Bells that
  ring within 0.4 s of the first of their group share a number.
- The next to ring is drawn hot (cream edge, red floor, thick strokes), the
  later ones dim. When it rings, the rest move up by one.
- The tallies lie on dark slabs in a layer of their own, above every ring.
- A toll takes half of what each fuse has left, never under 0.9 s. Measured
  over 22 tolls: 0.95 s off a fuse in the middle case, 1.19 s at most. Four
  bells that would have rung over 1.3 s now ring within about 0.3 s, so the
  order he had read is gone. If no walk out would remain it takes a quarter,
  or nothing (`wayOut`).

## The lamp-posts

- Running past a dark post (within 56, faster than 40 a second) makes Wick's
  flame leap to it. Standing beside it does nothing.
- It burns 7 s. The flame shrinks and the gold ring burns away. Bells inside
  that ring are hushed: grey, no fuse, a dull thud. A hushed bell stays hushed
  even if the flame dies first.
- Then it smoulders for 5 s (smoke, a small grey clock) and cannot catch.
  Turning gold dashes at its foot mean it is ready again.

## Scenes

- Entrance, 3 s: light and jumping soil in the grave, two heaves over the lip,
  he stands, vaults out and rings his bell. The camera looks at the grave.
- Defeat, 2.3 s: a grave opens under him, he is pulled down in three jerks, the
  light in his skull rises, the earth closes and a headstone comes up.
- Song `br_sexton`: funeral march, D minor, 4/4, 60-68 BPM, led by hand-bells.

## Low effects and calm

Low drops leaves, mist and most particles; the fuses, tallies and cracks stay.
Calm drops the full-screen flashes; shaking follows the shared setting.

## Weak spots

- Bells close together overlap; the dim rings go muddy where they cross.
- The tallies are drawn over Wick too when he stands on one.
- Lightning in front of him can hide the wind-up of the toll. The sound and
  the snapping fuses still tell it.
- `sprite.texture = x` does not move the anchor in Pixi: always use `setTex`.

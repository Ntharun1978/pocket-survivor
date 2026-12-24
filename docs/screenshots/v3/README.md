# Wickwarden v3.0.0: the Ten Wards (Boss Rush)

**Platform for everything in this folder: headless Chromium on the cloud build machine (software WebGL), dev bundle of the v3.0.0 source, 412×915 viewport at double resolution. None of these are Android captures.** The game has not been run on an Android device.

**[All ten bosses side by side](ten-bosses-side-by-side.jpg)**

Boss frames are staged: `game/tools/bossrush/shots.mjs` starts each ward from the level select with the build that ward's quick draft gives, keeps the hero alive, and asks the boss for each of its attacks in turn, so that every one can be photographed. The boss, its marks and its timing are the game's own. "Every attack" is the contact sheet of the whole fight, labelled with the seconds since each attack began. In these captures the phase banner stays up longer than in play, where it leaves after two seconds.

| Ward | Boss | Frames |
|---|---|---|
| 1 | Mossjaw, the Lantern Toad | [entrance](01-mossjaw-1-entrance.jpg) · [phase 1](01-mossjaw-2-phase1-tongue.jpg) · [signature](01-mossjaw-3-signature-hop.jpg) · [defeat](01-mossjaw-4-defeat.jpg) · [every attack](01-mossjaw-sheet.jpg) |
| 2 | The Tallow Abbess | [entrance](02-abbess-1-entrance.jpg) · [phase 1](02-abbess-2-phase1-drip.jpg) · [signature](02-abbess-3-signature-kindle.jpg) · [defeat](02-abbess-4-defeat.jpg) · [every attack](02-abbess-sheet.jpg) |
| 3 | Sexton Marrowbell | [entrance](03-sexton-1-entrance.jpg) · [phase 1](03-sexton-2-phase1-sow.jpg) · [phase 2](03-sexton-2-phase2-rise.jpg) · [signature](03-sexton-3-signature-toll.jpg) · [defeat](03-sexton-4-defeat.jpg) · [every attack](03-sexton-sheet.jpg) |
| 4 | Sir Pellam, the Iron Prior | [entrance](04-prior-1-entrance.jpg) · [phase 1](04-prior-2-phase1-sweep.jpg) · [phase 2](04-prior-2-phase2-javelin.jpg) · [signature](04-prior-3-signature-bash.jpg) · [defeat](04-prior-4-defeat.jpg) · [every attack](04-prior-sheet.jpg) |
| 5 | Veyra of the Hundred Panes | [entrance](05-veyra-1-entrance.jpg) · [phase 1](05-veyra-2-phase1-panes.jpg) · [phase 2](05-veyra-2-phase2-kaleido.jpg) · [signature](05-veyra-3-signature-prism.jpg) · [defeat](05-veyra-4-defeat.jpg) · [every attack](05-veyra-sheet.jpg) |
| 6 | Grist, the Ash-Miller | [entrance](06-grist-1-entrance.jpg) · [phase 1](06-grist-2-phase1-groove.jpg) · [phase 2](06-grist-2-phase2-split.jpg) · [signature](06-grist-3-signature-lever.jpg) · [defeat](06-grist-4-defeat.jpg) · [every attack](06-grist-sheet.jpg) |
| 7 | Canticle, the Organ-Saint | [entrance](07-canticle-1-entrance.jpg) · [phase 1](07-canticle-2-phase1-canticle.jpg) · [phase 2](07-canticle-2-phase2-held.jpg) · [phase 3](07-canticle-2-phase3-march.jpg) · [signature](07-canticle-3-signature-reprise.jpg) · [defeat](07-canticle-4-defeat.jpg) · [every attack](07-canticle-sheet.jpg) |
| 8 | Mother Sorrel, the Briar Queen | [entrance](08-sorrel-1-entrance.jpg) · [phase 1](08-sorrel-2-phase1-creep.jpg) · [phase 2](08-sorrel-2-phase2-wheel.jpg) · [phase 3](08-sorrel-2-phase3-overgrow.jpg) · [signature](08-sorrel-3-signature-drag.jpg) · [defeat](08-sorrel-4-defeat.jpg) · [every attack](08-sorrel-sheet.jpg) |
| 9 | The Wyrd Three | [entrance](09-wyrd-1-entrance.jpg) · [phase 1](09-wyrd-2-phase1-slam.jpg) · [phase 2](09-wyrd-2-phase2-quake.jpg) · [phase 3](09-wyrd-2-phase3-together.jpg) · [signature](09-wyrd-3-signature-thread.jpg) · [defeat](09-wyrd-4-defeat.jpg) · [every attack](09-wyrd-sheet.jpg) |
| 10 | Umbra, the Wick Unmade | [entrance](10-umbra-1-entrance.jpg) · [phase 1](10-umbra-2-phase1-mirror.jpg) · [phase 2](10-umbra-2-phase2-grasp.jpg) · [phase 3](10-umbra-2-phase3-doors.jpg) · [phase 4](10-umbra-2-phase4-lightsout.jpg) · [signature](10-umbra-3-signature-beam.jpg) · [defeat](10-umbra-4-defeat.jpg) · [every attack](10-umbra-sheet.jpg) |

## The mode's screens

[All fifteen at 412×915](screens-all.jpg) · [all fifteen at 360×640](small-all.jpg), driven by taps through the real interface (`game/tools/bossrush/screens.mjs`). The boss is felled and the hero struck down by hand to reach the later screens, so the times and damage shown are not real scores.

- [Mode card](screen-01-mode-card.jpg)
- Level select: [first launch](screen-02-level-select-fresh.jpg), [another ward chosen](screen-03-level-select-ward2.jpg), [with a saved descent waiting](screen-10-level-select-resume.jpg)
- [Starter choice](screen-04-starter.jpg), [quick draft](screen-05-draft.jpg), [picks after a ward](screen-08-pick.jpg)
- [Intermission](screen-09-intermission.jpg), [the same one resumed](screen-11-resumed.jpg)
- [Pause](screen-12-pause.jpg), [defeat](screen-13-defeat.jpg), [victory](screen-14-victory.jpg), [Ward-book](screen-15-ward-book.jpg)

## Recordings

[Ward 1](recording-ward-1.webm) and [ward 10](recording-ward-10.webm), about 45 seconds each, from the mode card on, played by the automated player. Recorded without sound in software-rendered headless Chromium; their smoothness says nothing about a phone.

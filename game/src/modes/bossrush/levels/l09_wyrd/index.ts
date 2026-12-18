// Level 9 of The Ten Wards: The Wyrd Three (Brannoch, Síle, Old Murrin).
import type { BossLevel } from '../../contract';
import { WYRD_AUDIO } from './audio';
import { ANCHOR, HZ, R, SISTERS, SPEC, behaveSister, botScore, damageMod, initArena, late, moveHero, onDefeat, type WyrdState } from './sim';
import { WYRD_VIEW } from './view';

export const LEVEL: BossLevel<WyrdState> = {
  level: 9,
  id: 'wyrd',
  name: 'The Wyrd Three',
  title: 'Brannoch, Síle and Old Murrin',
  lore: 'Three sisters spun the threads that tie the wards together, and the wards tied them to one life. Cut one thread and the other two pull tighter.',
  arenaName: 'The Loom Room',
  idea: 'Three bodies, one life, taking turns',
  arenaR: R,
  targetTime: [160, 250],
  enemy: ANCHOR,
  helpers: SISTERS,
  spec: SPEC,
  phaseBanners: [
    ['The Weave Tightens', 'Brannoch quakes the floor; Murrin threads all three'],
    ['All Three at Once', 'They act together on a shared count'],
  ],
  bar: { name: 'The Wyrd Three', ticks: [0.66, 0.33] },
  patterns: [
    { id: 'slam', name: 'Brannoch: Hammer Slam', phases: [1, 2], hz: [HZ.slam] },
    { id: 'dart', name: 'Síle: Needle Darts', phases: [1, 2], hz: [HZ.dart] },
    { id: 'thread', name: 'Murrin: Thread', phases: [1, 2], hz: [HZ.thread] },
    { id: 'quake', name: 'Brannoch: Quake', phases: [2], hz: [HZ.quake] },
    { id: 'weave', name: 'Murrin: Weave', phases: [2, 3], hz: [HZ.weave] },
    { id: 'together', name: 'Together, on the Count', phases: [3], hz: [HZ.slam, HZ.dart, HZ.thread] },
  ],
  arena: {
    init: initArena,
    moveHero,
    late,
    behaveHelper: (c, e, dt) => behaveSister(c, e, dt),
    damageMod: (c, e, amount) => damageMod(c, e, amount),
    botScore,
    onDefeat,
  },
  view: WYRD_VIEW,
  audio: WYRD_AUDIO,
  trophy: {
    id: 'threefoldcord',
    name: 'Three-Fold Cord',
    text: 'One more card is offered at every intermission pick (4 instead of 3).',
    icon: 'br_trophy_threefoldcord',
  },
};

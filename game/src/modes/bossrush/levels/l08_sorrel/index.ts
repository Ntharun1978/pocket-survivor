// Level 8 of The Ten Wards: Mother Sorrel, the Briar Queen, in the Overgrown Conservatory.
import type { BossLevel } from '../../contract';
import { SORREL_AUDIO } from './audio';
import { HZ, SR } from './data';
import {
  BLOOM_DEF, SORREL_DEF, SORREL_SPEC, behaveBloom, bindArena, damageMod, botScore, initArena, late, moveHero, onDefeat, onHelperDeath, type SorrelArena,
} from './sim';
import { SORREL_VIEW } from './view';

export const LEVEL: BossLevel<SorrelArena> = {
  level: 8,
  id: 'sorrel',
  name: 'Mother Sorrel',
  title: 'the Briar Queen',
  lore: 'A gardener who fed her roses on ward-light. They never stopped growing, and neither did she. Her briar takes the hall a lane at a time; only her own blooms, cut down, burn it back.',
  arenaName: 'The Overgrown Conservatory',
  idea: 'Space is the resource: win it back',
  arenaR: SR.arenaR,
  targetTime: [150, 240],
  enemy: SORREL_DEF,
  helpers: [BLOOM_DEF],
  spec: SORREL_SPEC,
  phaseBanners: [
    ['Uprooted', 'She walks, and her thorn follows'],
    ['Overgrowth', 'The hall closes in: cut the blooms to win it back'],
  ],
  bar: { name: 'Mother Sorrel, the Briar Queen', ticks: [...SR.phases] },
  patterns: [
    { id: 'creep', name: 'Creeping thorn', phases: [1, 2, 3], hz: [HZ.creep] },
    { id: 'bloom', name: 'Bloom', phases: [1, 2, 3], hz: [HZ.seed] },
    { id: 'snare', name: 'Root snare', phases: [1, 2, 3], hz: [HZ.snare] },
    { id: 'pollen', name: 'Pollen gust', phases: [1], hz: [HZ.pollen] },
    { id: 'wheel', name: 'Rose wheel', phases: [2, 3], hz: [HZ.wheel] },
    { id: 'drag', name: 'Drag', phases: [2], hz: [HZ.drag] },
    { id: 'overgrow', name: 'Overgrowth', phases: [3], hz: [HZ.overgrow] },
  ],
  arena: {
    init(sim) {
      const a = initArena(sim);
      bindArena(sim, a);
      return a;
    },
    moveHero,
    late,
    behaveHelper: behaveBloom,
    damageMod,
    onHelperDeath,
    botScore,
    onDefeat,
  },
  view: SORREL_VIEW,
  audio: SORREL_AUDIO,
  trophy: { id: 'thornward', name: 'Thornward', text: 'Foes that touch you take 30 damage and are slowed for 1 s.', icon: 'thornward' },
};

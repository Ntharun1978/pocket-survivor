// Level 10 of The Ten Wards: Umbra, the Wick Unmade, in the Undercroft Heart.
import type { BossLevel } from '../../contract';
import { UMBRA_AUDIO } from './audio';
import { ARENA_R, HZ, ID } from './data';
import { initArena, UMBRA_ENEMY, UMBRA_SPEC, umbraBotScore, umbraDefeat, umbraLate, umbraMoveHero, type UmbraArena } from './sim';
import { UMBRA_VIEW } from './view';

export const LEVEL: BossLevel<UmbraArena> = {
  level: 10,
  id: ID,
  name: 'Umbra',
  title: 'the Wick Unmade',
  lore: 'Every ward was a lamp, and every lamp casts a shadow. Umbra is Wick\u2019s own \u2014 what he would be if the light went out. It stands where you stand, turned inside out.',
  arenaName: 'The Undercroft Heart',
  idea: 'Your own steps are its weapon',
  arenaR: ARENA_R,
  heroStart: [0, ARENA_R * 0.45],
  targetTime: [240, 300],
  enemy: UMBRA_ENEMY,
  spec: UMBRA_SPEC,
  phaseBanners: [
    ['The Lamps Go Out', 'It stops mirroring and comes for you \u2014 stand by a lamp to relight it'],
    ['The Ten Doors', 'Every ward you broke opens on the rim \u2014 read the order of the doors'],
    ['The Collapsing Wick', 'The floor gives way. When the light dies, stand in a lamp you lit'],
  ],
  bar: { name: 'Umbra, the Wick Unmade', ticks: [0.75, 0.5, 0.25] },
  patterns: [
    { id: 'mirror', name: 'Mirror marks', phases: [1, 4], hz: [HZ.mirrorSelf, HZ.mirrorHero] },
    { id: 'beam', name: 'Shadow beam', phases: [1, 2, 4], hz: [HZ.beam] },
    { id: 'trail', name: 'Trail of ash', phases: [1, 2, 3], hz: [HZ.ash] },
    { id: 'stalk', name: 'Stalk', phases: [2], hz: [] },
    { id: 'snuff', name: 'Snuff', phases: [2, 3], hz: [HZ.snuff] },
    { id: 'grasp', name: 'Grasping hands', phases: [2, 3, 4], hz: [HZ.hands] },
    { id: 'doors', name: 'The Ten Doors', phases: [3, 4], hz: [HZ.door] },
    { id: 'lightsout', name: 'Lights Out', phases: [4], hz: [HZ.lightsOut] },
  ],
  arena: {
    init: initArena,
    moveHero: umbraMoveHero,
    late: umbraLate,
    botScore: umbraBotScore,
    onDefeat: umbraDefeat,
  },
  view: UMBRA_VIEW,
  audio: UMBRA_AUDIO,
  trophy: { id: 'lastward', name: 'The Last Ward', text: 'Every ward is lit.', icon: 'lastward' },
};

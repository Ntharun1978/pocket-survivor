// Level 6 of the Ten Wards: Grist, the Ash-Miller, on the Millstone.
import type { BossLevel } from '../../contract';
import { GRIST_AUDIO } from './audio';
import { G, GRIST_ENEMY, GRIST_SPEC, HZ, botScore, initArena, lateArena, moveHero, onDefeat, type GristArena } from './sim';
import { GRIST_VIEW } from './view';

export const LEVEL: BossLevel<GristArena> = {
  level: 6,
  id: 'grist',
  name: 'Grist',
  title: 'the Ash-Miller',
  lore:
    'The miller ground the bones of the dead fen into ash for the wards. When the last lamplighter left, nobody told him to stop. The stone grinds on, and so does he.',
  arenaName: 'The Millstone',
  idea: 'The ground itself moves',
  arenaR: G.R,
  heroStart: [0, G.R * 0.45],
  targetTime: [120, 210],
  enemy: GRIST_ENEMY,
  spec: GRIST_SPEC,
  phaseBanners: [['The Lever Thrown', 'The stone runs both ways now']],
  bar: { name: 'Grist, the Ash-Miller', ticks: [0.55] },
  patterns: [
    { id: 'chute', name: 'Ash Chute', phases: [1, 2], hz: [HZ.chute] },
    { id: 'groove', name: 'Grooves', phases: [1, 2], hz: [HZ.groove] },
    { id: 'sack', name: 'Flour Sack', phases: [1, 2], hz: [HZ.sack] },
    { id: 'lever', name: 'The Lever', phases: [2], hz: [] },
    { id: 'split', name: 'Split Stone', phases: [2], hz: [] },
  ],
  arena: {
    init: initArena,
    moveHero,
    late: lateArena,
    botScore,
    onDefeat,
  },
  view: GRIST_VIEW,
  audio: GRIST_AUDIO,
  trophy: {
    id: 'millwheel',
    name: 'Millwheel',
    text: 'Orbiting and returning skills deal +15% damage; area +10%.',
    icon: 'millwheel',
  },
};

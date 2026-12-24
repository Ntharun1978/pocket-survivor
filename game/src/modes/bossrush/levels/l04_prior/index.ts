/**
 * Level 4 of The Ten Wards: Sir Pellam, the Iron Prior, in the Prior's Yard.
 * Core idea: he is armoured where he faces.
 */
import type { BossLevel } from '../../contract';
import { PRIOR_AUDIO } from './audio';
import { HZ, PR, PRIOR_ENEMY } from './data';
import { botScore, damageMod, initArena, late, moveHero, onDefeat, PRIOR_SPEC, type PriorArena } from './sim';
import { PRIOR_VIEW } from './view';

export const LEVEL: BossLevel<PriorArena> = {
  level: 4,
  id: 'prior',
  name: 'Sir Pellam',
  title: 'the Iron Prior',
  lore:
    'A knight who swore to guard the door and never turned his back on it. He never has; his back is all he cannot guard. ' +
    'Strike him where his shield is not.',
  arenaName: "The Prior's Yard",
  idea: 'Armoured where it faces',
  arenaR: PR.arenaR,
  targetTime: [110, 200],
  enemy: PRIOR_ENEMY,
  spec: PRIOR_SPEC,
  phaseBanners: [['Turnabout', 'His shield changes sides. Strike where the plates are not']],
  bar: { name: 'Sir Pellam, the Iron Prior', ticks: [0.5] },
  patterns: [
    { id: 'sweep', name: 'Halberd Sweep', phases: [1, 2], hz: [HZ.sweep] },
    { id: 'bash', name: 'Shield Charge', phases: [1, 2], hz: [HZ.bash] },
    { id: 'heelkick', name: 'Heel Kick', phases: [1, 2], hz: [HZ.kick] },
    { id: 'javelin', name: 'Javelins', phases: [2], hz: [HZ.jav] },
    { id: 'guardflip', name: 'Turnabout', phases: [2], hz: [HZ.flip] },
  ],
  arena: {
    init: initArena,
    moveHero,
    late,
    damageMod,
    botScore,
    onDefeat,
  },
  view: PRIOR_VIEW,
  audio: PRIOR_AUDIO,
  trophy: {
    id: 'ironvow',
    name: 'Iron Vow',
    text: 'Take 20% less damage from anything in front of you (the way you walk).',
    icon: 'prior_trophy',
  },
};

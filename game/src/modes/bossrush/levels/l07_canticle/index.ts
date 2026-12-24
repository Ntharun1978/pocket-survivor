// Level 7 of The Ten Wards: Canticle, the Organ-Saint, in the Choir Rotunda.
import type { BossLevel } from '../../contract';
import { CANTICLE_AUDIO } from './audio';
import { CANTICLE_DEF, CANTICLE_SPEC, type CantArena, arenaBotScore, arenaDefeat, arenaLate, initArena } from './boss';
import { HZ, R } from './data';
import { CANTICLE_VIEW } from './view';

export const LEVEL: BossLevel<CantArena> = {
  level: 7,
  id: 'canticle',
  name: 'Canticle',
  title: 'the Organ-Saint',
  lore: 'A saint whose body is an organ. It remembers every hymn sung in the Undercroft, and it asks you to sing them back.',
  arenaName: 'The Choir Rotunda',
  idea: 'Remember the order, then follow it',
  arenaR: R,
  // near enough that the whole saint is in the frame while it wakes
  heroStart: [0, 60],
  targetTime: [140, 230],
  enemy: CANTICLE_DEF,
  spec: CANTICLE_SPEC,
  phaseBanners: [
    ['Held Notes', 'The last note of every song keeps sounding'],
    ['Processional', 'Canticle walks its pipes into the hall'],
  ],
  bar: { name: 'Canticle, the Organ-Saint', ticks: [0.66, 0.33] },
  patterns: [
    { id: 'canticle', name: 'Canticle', phases: [1, 2, 3], hz: [HZ.canticle] },
    { id: 'notes', name: 'Note orbs', phases: [1, 2, 3], hz: [HZ.orb] },
    { id: 'chord', name: 'Chord', phases: [1, 2], hz: [HZ.chord] },
    { id: 'reprise', name: 'Reprise', phases: [2, 3], hz: [HZ.reprise] },
    { id: 'held', name: 'Held notes', phases: [2, 3], hz: [HZ.sustain] },
    { id: 'march', name: 'Processional', phases: [3], hz: [HZ.march] },
  ],
  arena: {
    init: initArena,
    late: arenaLate,
    botScore: arenaBotScore,
    onDefeat: arenaDefeat,
  },
  view: CANTICLE_VIEW,
  audio: CANTICLE_AUDIO,
  trophy: {
    id: 'lasthymn',
    name: 'Last Hymn',
    text: 'Every 5th skill cast echoes once for 50% damage',
    icon: 'canticle_trophy',
  },
};

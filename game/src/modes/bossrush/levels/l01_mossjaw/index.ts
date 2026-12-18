/**
 * Level 1 of The Ten Wards: Mossjaw, the Lantern Toad, in the Lily Cistern.
 */
import type { BossLevel } from '../../contract';
import { AUDIO } from './audio';
import { ARENA, MOSSJAW, SPEC } from './boss';
import { HZ, MJ, type MossState } from './data';
import { VIEW } from './view';

export const LEVEL: BossLevel<MossState> = {
  level: 1,
  id: 'mossjaw',
  name: 'Mossjaw',
  title: 'the Lantern Toad',
  lore: 'A toad that swallowed a ward-lamp and grew around it. Its belly still glows, and it croaks the lamp\'s last hymn over the drowned cistern.',
  arenaName: 'The Lily Cistern',
  idea: 'Read the shape',
  arenaR: MJ.arenaR,
  heroStart: [0, MJ.ringR],
  targetTime: [75, 150],
  enemy: MOSSJAW,
  spec: SPEC,
  phaseBanners: [],
  bar: { name: 'Mossjaw, the Lantern Toad', ticks: [] },
  patterns: [
    { id: 'tongue', name: 'Tongue lash', phases: [1], hz: [HZ.tongue] },
    { id: 'hop', name: 'Belly flop', phases: [1], hz: [HZ.flop] },
    { id: 'croak', name: 'Croak', phases: [1], hz: [HZ.croak] },
  ],
  arena: ARENA,
  view: VIEW,
  audio: AUDIO,
  trophy: {
    id: 'padhopper',
    name: 'Pad-Hopper',
    text: '+10% move speed. After a hit you stay untouchable for 0.9 s instead of 0.6 s.',
    icon: 'fleet',
  },
};

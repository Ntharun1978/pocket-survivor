// Level 2 of The Ten Wards: the Tallow Abbess in the Wax Chapel.
import type { BossLevel } from '../../contract';
import { AUDIO } from './audio';
import { AB, HZ, ID } from './data';
import { ARENA, BOSS_DEF, CANDLE_DEF, SPEC, type AbbessArena } from './sim';
import { VIEW } from './view';

export const LEVEL: BossLevel<AbbessArena> = {
  level: 2,
  id: ID,
  name: 'The Tallow Abbess',
  title: 'Keeper of the Vigil',
  lore: 'An abbess who kept vigil so long she became candle. She still lights her sisters, and every hymn they finish burns brighter.',
  arenaName: 'The Wax Chapel',
  idea: 'Kill the candles before their hymn ends',
  arenaR: AB.arenaR,
  targetTime: [90, 170],
  enemy: BOSS_DEF,
  helpers: [CANDLE_DEF],
  spec: SPEC,
  phaseBanners: [],
  bar: { name: 'The Tallow Abbess', ticks: [] },
  patterns: [
    { id: 'kindle', name: 'Kindle the Sisters (Vesper rays)', phases: [1], hz: [HZ.ray] },
    { id: 'drip', name: 'Wax Drip', phases: [1], hz: [HZ.drip] },
    { id: 'trail', name: 'Hot Trail', phases: [1], hz: [HZ.trail] },
    { id: 'snuff', name: 'Snuff', phases: [1], hz: [HZ.snuff] },
  ],
  arena: ARENA,
  view: VIEW,
  audio: AUDIO,
  trophy: { id: 'snuffersmercy', name: "Snuffer's Mercy", text: 'Helpers and summons take 25% more damage from you.', icon: 'kindle' },
};

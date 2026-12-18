/**
 * Level 5 of The Ten Wards: Veyra of the Hundred Panes, in the Mirror Hall.
 * Only one of her is real: only she casts a shadow and carries a lantern glint.
 */
import type { BossLevel } from '../../contract';
import { VEYRA_AUDIO } from './audio';
import {
  HZ, MIRROR_DEF, V, VEYRA_DEF, VEYRA_SPEC, behaveMirror, botScore, initArena, lateArena, onDefeat, onMirrorDeath, type VeyraArena,
} from './logic';
import { VEYRA_VIEW } from './view';

export const LEVEL: BossLevel<VeyraArena> = {
  level: 5,
  id: 'veyra',
  name: 'Veyra',
  title: 'of the Hundred Panes',
  lore:
    'A duchess who would only look at herself. The ward that sealed her made her reflections real enough to fight. ' +
    'Only one of her casts a shadow.',
  arenaName: 'The Mirror Hall',
  idea: 'Only one of her is real',
  arenaR: V.arenaR,
  heroStart: [0, V.arenaR * 0.55],
  targetTime: [120, 210],
  enemy: VEYRA_DEF,
  helpers: [MIRROR_DEF],
  spec: VEYRA_SPEC,
  phaseBanners: [['The Hundred Panes', 'Five of her now. Follow the shadow']],
  bar: { name: 'Veyra of the Hundred Panes', ticks: [0.5] },
  patterns: [
    { id: 'panes', name: 'Pane volley', phases: [1, 2], hz: [HZ.shard] },
    { id: 'shuffle', name: 'Shuffle', phases: [1, 2], hz: [] },
    { id: 'prism', name: 'Prism beam', phases: [1, 2], hz: [HZ.prism, HZ.prismBounce] },
    { id: 'kaleido', name: 'Kaleidoscope', phases: [2], hz: [HZ.kaleido] },
    { id: 'shards', name: 'Glass rain', phases: [2], hz: [HZ.rain] },
  ],
  arena: {
    init: initArena,
    behaveHelper: (c, e, dt) => behaveMirror(c, e, dt),
    late: lateArena,
    onHelperDeath: onMirrorDeath,
    onDefeat,
    botScore,
  },
  view: VEYRA_VIEW,
  audio: VEYRA_AUDIO,
  trophy: {
    id: 'paneoftruth',
    name: 'Pane of Truth',
    text: 'Your skills prefer the strongest foe in reach over the nearest.',
    icon: 'bright',
  },
};

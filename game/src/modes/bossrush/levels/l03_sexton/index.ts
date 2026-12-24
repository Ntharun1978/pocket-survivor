// Level 3 of The Ten Wards: Sexton Marrowbell in the Belled Yard.
import type { BossLevel } from '../../contract';
import { SEXTON_AUDIO } from './audio';
import { AT, HZ, SEXTON_DEF, SEXTON_SPEC, SX, arenaBotScore, arenaLate, initArena, sev, type SextonArena } from './sim';
import { SEXTON_VIEW } from './view';

export const LEVEL: BossLevel<SextonArena> = {
  level: 3,
  id: 'sexton',
  name: 'Sexton Marrowbell',
  title: 'the Bell-Sower',
  lore:
    'The gravedigger of the warded yard. He buries bells instead of the dead, and they ring when he says. ' +
    'The old lamplighters left their posts standing: run past one and your flame leaps across, and while it burns it hushes his bells.',
  arenaName: 'The Belled Yard',
  idea: 'Read the fuses',
  arenaR: SX.arenaR,
  targetTime: [100, 180],
  enemy: SEXTON_DEF,
  spec: SEXTON_SPEC,
  phaseBanners: [['The Yard Wakes', 'The graves answer his shovel']],
  bar: { name: 'Sexton Marrowbell', ticks: [0.5] },
  patterns: [
    { id: AT.sow, name: 'Sow bells', phases: [1, 2], hz: [HZ.bellS, HZ.bellM, HZ.bellL] },
    { id: AT.shovel, name: 'Shovel toss', phases: [1, 2], hz: [HZ.shovel] },
    { id: AT.toll, name: 'Toll', phases: [1, 2], hz: [HZ.bellS, HZ.bellM, HZ.bellL] },
    { id: AT.rise, name: 'Grave rise', phases: [2], hz: [HZ.mound] },
  ],
  arena: {
    init: initArena,
    late: arenaLate,
    botScore: arenaBotScore,
    onDefeat(c) {
      const { sim, a, boss } = c;
      const bells: [number, number, number][] = [];
      for (const z of sim.hazards) if (z.kind >= HZ.bellS && z.kind <= HZ.bellL) bells.push([z.x, z.y, z.kind]);
      for (const d of a.duds) bells.push([d.x, d.y, d.kind]);
      a.duds.length = 0;
      const x = boss ? boss.x : 0;
      const y = boss ? boss.y : 0;
      a.defeat = { x, y, t: c.t, bells };
      sev(sim, 'sx_defeat', x, y, bells.length);
    },
  },
  view: SEXTON_VIEW,
  audio: SEXTON_AUDIO,
  trophy: {
    id: 'gravebell',
    name: 'Gravebell',
    text: 'Every 8 s a bell drops where you stand and rings 1.2 s later for 60 damage to foes.',
    icon: 'gravebell',
  },
};

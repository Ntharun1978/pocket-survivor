import { BOSS_TIME } from '../../sim/data';
import type { ModeDef } from '../types';
import { GLOAMFEN } from './rules';
import { GLOAMFEN_UI } from './ui';
import { GLOAMFEN_VIEW } from './view';

/** Mode 1: the v1.0.0 game, complete. */
export const GLOAMFEN_MODE: ModeDef = {
  id: GLOAMFEN,
  view: GLOAMFEN_VIEW,
  audio: {
    victory: 'victory',
    defeat: 'defeat',
    ambience: '',
    music: (sim) => (sim.boss ? 'boss' : 'night'),
    intensity: (sim) => Math.min(1, sim.time / (BOSS_TIME - 60)),
    event(ev, sim, play) {
      const pan = (x: number) => Math.max(-0.7, Math.min(0.7, (x - sim.hero.x) / 300));
      switch (ev.t) {
        case 'death':
          if (ev.kind !== 'snuffer') return false;
          play('enemy_die', { pitch: 0.45, gain: 1.8 });
          return true;
        case 'hazardHit':
          if (ev.kind === 4) play('elite_slam', { pan: pan(ev.x) });
          else if (ev.kind === 3) play('bloat_pop', { pan: pan(ev.x) });
          else if (ev.kind === 2) play('boar_charge', { pan: pan(ev.x) });
          else if (ev.kind === 6) play('boss_dive');
          else if (ev.kind === 7) play('boss_beam');
          else return false;
          return true;
        case 'enemyShot':
          if (!(sim.boss && Math.hypot(ev.x - sim.boss.x, ev.y - sim.boss.y) < 90)) return false;
          play('boss_shot', { pan: pan(ev.x) });
          return true;
        case 'lamp':
          play('heart', { pitch: 1 + Math.min(12, ev.n) * 0.03, gain: 0.8 });
          return true;
        default:
          return false;
      }
    },
  },
  ui: GLOAMFEN_UI,
};

import type { LevelViewDef } from '../../contract';
import type { PriorArena } from './sim';
export const PRIOR_VIEW: LevelViewDef<PriorArena> = {
  background: 0x101318,
  sprites: () => ({}),
  groundTile: () => document.createElement('canvas'),
  danger: { fill: 0xff3b3b, hot: 0xffd0c0 },
  create: () => ({ enemyArt: {}, reset() {}, update() {}, destroy() {} }),
};

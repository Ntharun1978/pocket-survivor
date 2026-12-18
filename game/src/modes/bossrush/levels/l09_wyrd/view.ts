import type { LevelViewDef } from '../../contract';
import type { WyrdState } from './sim';
export const WYRD_VIEW: LevelViewDef<WyrdState> = {
  background: 0x120e1c,
  sprites: () => ({}),
  groundTile: () => document.createElement('canvas'),
  danger: { fill: 0xc0304a, hot: 0xffd27a },
  create: () => ({ enemyArt: {}, reset() {}, update() {}, destroy() {} }),
};

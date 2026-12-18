import type { LevelViewDef } from '../../contract';
import type { AbbessArena } from './sim';
export const VIEW: LevelViewDef<AbbessArena> = {
  background: 0x1a0f0a,
  sprites: () => ({}),
  groundTile: () => document.createElement('canvas'),
  danger: { fill: 0x7fd4ff, hot: 0xe8f7ff },
  create: () => ({ enemyArt: {}, reset() {}, update() {}, destroy() {} }),
};

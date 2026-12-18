import type { LevelViewDef } from '../../contract';
import type { CantArena } from './boss';
export const CANTICLE_VIEW: LevelViewDef<CantArena> = {
  background: 0x120c08,
  sprites: () => ({}),
  groundTile: () => document.createElement('canvas'),
  danger: { fill: 0xffd27a, hot: 0xffffff },
  create: () => ({ enemyArt: {}, reset() {}, update() {}, destroy() {} }),
};

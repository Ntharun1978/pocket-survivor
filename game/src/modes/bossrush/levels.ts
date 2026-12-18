/**
 * The ten levels in order. Each level module lives in levels/lNN_<id>/index.ts
 * and exports `LEVEL` (a BossLevel). A level that is not built yet is absent
 * from this list; the run ends cleanly after the last finished level.
 *
 * To add a level: import it here and put it in LEVELS at its position.
 */
import type { BossLevel } from './contract';

export const LEVELS: BossLevel[] = [];

export function levelByNumber(n: number): BossLevel | undefined {
  return LEVELS.find((l) => l.level === n);
}

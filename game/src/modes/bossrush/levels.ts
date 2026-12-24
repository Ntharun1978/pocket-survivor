/**
 * The ten levels in order. Each level module lives in levels/lNN_<id>/index.ts
 * and exports `LEVEL` (a BossLevel). `READY` is how many of them the delivered
 * build contains, from the first ward down; the run ends cleanly after the
 * last one. Test builds can open the rest with window.__wwBrAll() (index.ts).
 */
import type { BossLevel } from './contract';
import { LEVEL as L01 } from './levels/l01_mossjaw';
import { LEVEL as L02 } from './levels/l02_abbess';
import { LEVEL as L03 } from './levels/l03_sexton';
import { LEVEL as L04 } from './levels/l04_prior';
import { LEVEL as L05 } from './levels/l05_veyra';
import { LEVEL as L06 } from './levels/l06_grist';
import { LEVEL as L07 } from './levels/l07_canticle';
import { LEVEL as L08 } from './levels/l08_sorrel';
import { LEVEL as L09 } from './levels/l09_wyrd';
import { LEVEL as L10 } from './levels/l10_umbra';

export const ALL_LEVELS: BossLevel[] = [L01, L02, L03, L04, L05, L06, L07, L08, L09, L10];

/** Levels finished, reviewed and open in the delivered build. */
export const READY = 10;

export const LEVELS: BossLevel[] = ALL_LEVELS.slice(0, READY);

export function levelByNumber(n: number): BossLevel | undefined {
  return LEVELS.find((l) => l.level === n);
}

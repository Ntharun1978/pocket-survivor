import type { ModeDef } from '../types';
import { BOSSRUSH_AUDIO } from './audio';
import { BOSSRUSH } from './data';
import { makeDevLevel } from './devlevel';
import { LEVELS } from './levels';
import './rules';
import { BOSSRUSH_UI } from './ui';
import { BOSSRUSH_VIEW } from './view';

/** Mode 3: the Ten Wards, a descent through ten boss fights. */
export const BOSSRUSH_MODE: ModeDef = {
  id: BOSSRUSH,
  view: BOSSRUSH_VIEW,
  audio: BOSSRUSH_AUDIO,
  ui: BOSSRUSH_UI,
};

// Test builds only: practice dummies, so the shell can be driven in a browser before any real level exists.
if (__DEVHOOKS__ && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__wwBrDummies = (n = 3) => {
    const trophies = ['padhopper', 'snuffersmercy', 'gravebell', 'ironvow', 'paneoftruth', 'millwheel', 'lasthymn', 'thornward', 'threefoldcord'];
    if (LEVELS.length === 0) for (let i = 1; i <= n; i++) LEVELS.push(makeDevLevel(i, trophies[i - 1] ?? 'millwheel'));
  };
}

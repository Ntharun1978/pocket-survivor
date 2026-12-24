import type { ModeDef } from '../types';
import { BOSSRUSH_AUDIO } from './audio';
import { BOSSRUSH } from './data';
import { ALL_LEVELS, LEVELS } from './levels';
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

// Test builds only: opens the levels that are still being finished, so they can be played and captured.
if (__DEVHOOKS__ && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__wwBrAll = () => void LEVELS.splice(0, LEVELS.length, ...ALL_LEVELS);
}

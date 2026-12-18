import type { ModeDef } from '../types';
import { BOSSRUSH_AUDIO } from './audio';
import { BOSSRUSH } from './data';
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

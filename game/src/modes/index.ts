// Every mode the game offers, in menu order. Adding a mode: write its folder,
// add its rules import to modes/rules.ts and its definition to this list.
import { loadSave, modeSave, type SaveData } from '../save';
import { syncAchievements } from './records';
import { GLOAMFEN_MODE } from './gloamfen';
import { RIMEPASS_MODE } from './rimepass';
import { BOSSRUSH_MODE } from './bossrush';
import type { ModeDef } from './types';

export const MODES: ModeDef[] = [GLOAMFEN_MODE, RIMEPASS_MODE, BOSSRUSH_MODE];

export function modeById(id: string): ModeDef {
  return MODES.find((m) => m.id === id) ?? MODES[0];
}

/** Loads the save (migrating a v1.0.0 one) and credits achievements its records already prove. */
export function loadGameSave(): SaveData {
  const s = loadSave();
  syncAchievements(s, MODES);
  return s;
}

export { modeSave };

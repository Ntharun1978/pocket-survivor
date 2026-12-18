// How a mode's menu definition meets the save file. No renderer, no DOM.
import { storeSave, type RunRules, type SaveData } from '../save';
import type { RunSummary } from '../sim/sim';
import type { ModeUi } from './types';

/** What recordRun needs to know about the mode a run was played in. */
export function runRules(ui: ModeUi, sum: RunSummary): RunRules {
  return {
    secrets: ui.runSecrets(sum),
    achievements: (m) => ui.achievements.filter((a) => a.test(m, sum)).map((a) => a.id),
    unlockOnVictory: ui.unlock[0],
  };
}

/**
 * Brings each mode's achievement list up to date with its record, so
 * achievements earned before they were tracked (v1.0.0 saves) show as earned.
 * Returns true when anything changed (and stores the save).
 */
export function syncAchievements(s: SaveData, modes: { id: string; ui: ModeUi }[]): boolean {
  let changed = false;
  for (const mode of modes) {
    const m = s.modes[mode.id];
    if (!m) continue;
    for (const a of mode.ui.achievements) {
      if (!m.achievements.includes(a.id) && a.test(m, null)) {
        m.achievements.push(a.id);
        changed = true;
      }
    }
  }
  if (!modes.some((m) => m.id === s.lastMode)) {
    s.lastMode = modes[0].id;
    changed = true;
  }
  if (changed) storeSave(s);
  return changed;
}

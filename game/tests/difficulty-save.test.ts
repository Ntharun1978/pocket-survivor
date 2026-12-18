// Difficulty levels in the save (v2.1.0): the level chosen per mode and records per level.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { KEY, KEY_V1, defaultModeSave, loadSave, modeSave, recordRun, storeSave, type RunRules } from '../src/save';
import { Sim } from '../src/sim/sim';

const fixture = (name: string): string => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as unknown as { localStorage: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
});
const RULES: RunRules = { secrets: [], achievements: () => [], unlockOnVictory: '' };
function run(mode: string, difficulty: number, time: number, victory: boolean) {
  const sim = new Sim({ mode, seed: 3, difficulty });
  return { ...sim.summary(), time, level: 5 + difficulty, kills: 100 * (difficulty + 1), victory, bossDefeated: victory };
}

describe('difficulty levels in the save', () => {
  it('a fresh record starts on Normal with three empty level records', () => {
    const m = defaultModeSave();
    expect(m.difficulty).toBe(0);
    expect(m.levels.length).toBe(3);
    for (const lv of m.levels) expect(lv).toEqual({ runs: 0, victories: 0, bestTime: 0, bestLevel: 0, bestKills: 0, fastestWin: 0 });
  });

  it('a v2.0.0 save (no levels yet) keeps everything and counts as Normal', () => {
    const old = { v: 2, settings: {}, lastMode: 'rimepass', modes: { rimepass: { runs: 7, victories: 2, bestTime: 900, bestLevel: 21, bestKills: 1300, fastestWin: 760, finalBosses: 2, achievements: ['x'] } } };
    store.set(KEY, JSON.stringify(old));
    const m = modeSave(loadSave(), 'rimepass');
    expect(m.runs).toBe(7);
    expect(m.achievements).toEqual(['x']);
    expect(m.difficulty).toBe(0);
    expect(m.levels[0]).toEqual({ runs: 7, victories: 2, bestTime: 900, bestLevel: 21, bestKills: 1300, fastestWin: 760 });
    expect(m.levels[1].runs).toBe(0);
    expect(m.levels[2].runs).toBe(0);
  });

  it('the real v1.0.0 save lands in the Gloamfen as Normal records', () => {
    store.set(KEY_V1, fixture('save-v1.0.0.json'));
    const m = modeSave(loadSave(), 'gloamfen');
    expect(m.victories).toBe(3);
    expect(m.levels[0].victories).toBe(3);
    expect(m.levels[0].runs).toBe(m.runs);
    expect(m.levels[0].bestTime).toBe(m.bestTime);
    expect(m.levels[1].runs + m.levels[2].runs).toBe(0);
  });

  it('a run is recorded under the level it was played at, and the totals still count it', () => {
    const s = loadSave();
    recordRun(s, run('gloamfen', 0, 300, false), RULES);
    const rec = recordRun(s, run('gloamfen', 2, 200, false), RULES);
    const m = modeSave(s, 'gloamfen');
    expect(m.runs).toBe(2);
    expect(m.levels[0].runs).toBe(1);
    expect(m.levels[2].runs).toBe(1);
    expect(m.levels[2].bestTime).toBe(200);
    expect(m.levels[0].bestTime).toBe(300);
    expect(m.bestTime).toBe(300);
    expect(m.bestKills).toBe(300);
    // the first run on a level sets its records without calling them "new bests"
    expect(rec.newBestTime).toBe(false);
    // a longer Brutal run is a new best there even though Normal has a longer one
    expect(recordRun(s, run('gloamfen', 2, 250, false), RULES).newBestTime).toBe(true);
  });

  it('victories and fastest wins are kept per level; the first win on a harder level is announced', () => {
    const s = loadSave();
    const first = recordRun(s, run('rimepass', 0, 800, true), RULES);
    expect(first.firstVictory).toBe(true);
    expect(first.firstVictoryAtLevel).toBe(false);
    const hard = recordRun(s, run('rimepass', 1, 900, true), RULES);
    expect(hard.firstVictory).toBe(false);
    expect(hard.firstVictoryAtLevel).toBe(true);
    expect(hard.fastestWin).toBe(false);
    const m = modeSave(s, 'rimepass');
    expect(m.victories).toBe(2);
    expect(m.levels[0].victories).toBe(1);
    expect(m.levels[1].victories).toBe(1);
    expect(m.levels[1].fastestWin).toBe(900);
    expect(m.fastestWin).toBe(800);
    expect(recordRun(s, run('rimepass', 1, 850, true), RULES).fastestWin).toBe(true);
  });

  it('the chosen level and the level records survive a restart; damaged values are repaired', () => {
    const s = loadSave();
    modeSave(s, 'gloamfen').difficulty = 2;
    recordRun(s, run('gloamfen', 2, 120, false), RULES);
    storeSave(s);
    const again = modeSave(loadSave(), 'gloamfen');
    expect(again.difficulty).toBe(2);
    expect(again.levels[2].runs).toBe(1);
    const raw = JSON.parse(store.get(KEY)!);
    raw.modes.gloamfen.difficulty = 'x';
    raw.modes.gloamfen.levels = [null, { runs: -4, bestTime: 'no' }, { runs: 1, bestTime: 120 }, { runs: 99 }];
    store.set(KEY, JSON.stringify(raw));
    const fixed = modeSave(loadSave(), 'gloamfen');
    expect(fixed.difficulty).toBe(0);
    expect(fixed.levels.length).toBe(3);
    expect(fixed.levels[0].runs).toBe(0);
    expect(fixed.levels[1]).toEqual({ runs: 0, victories: 0, bestTime: 0, bestLevel: 0, bestKills: 0, fastestWin: 0 });
    expect(fixed.levels[2].runs).toBe(1);
  });

  it('a run started from a saved level plays at that level', () => {
    expect(new Sim({ seed: 1, difficulty: 2 }).diff.name).toBe('Brutal');
    expect(new Sim({ seed: 1, mode: 'rimepass', difficulty: 1 }).summary().difficulty).toBe(1);
  });
});

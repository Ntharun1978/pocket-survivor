// Save format v2 and the v1.0.0 -> v2 migration (Node; the real fixtures were written by v1.0.0 itself).
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { GLOAMFEN_UI } from '../src/modes/gloamfen/ui';
import { runRules, syncAchievements } from '../src/modes/records';
import { KEY, KEY_V1, defaultModeSave, defaultSave, loadSave, migrateV1, modeSave, recordRun, storeSave, type SaveData } from '../src/save';
import { Sim } from '../src/sim/sim';

const fixture = (name: string): string => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const V1_FULL = fixture('save-v1.0.0.json');
const V1_FIRST = fixture('save-v1.0.0-first-night.json');
const MODES = [{ id: 'gloamfen', ui: GLOAMFEN_UI }];

const store = new Map<string, string>();
let writes: string[] = [];
beforeEach(() => {
  store.clear();
  writes = [];
  (globalThis as unknown as { localStorage: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      writes.push(k);
      store.set(k, v);
    },
    removeItem: (k: string) => void store.delete(k),
  };
});

/** What the app does at launch. */
function boot(): SaveData {
  const s = loadSave();
  syncAchievements(s, MODES);
  return s;
}

describe('v1.0.0 save migration', () => {
  it('a fresh install starts empty and writes nothing until there is something to save', () => {
    const s = boot();
    expect(s).toEqual(defaultSave());
    expect(s.v).toBe(2);
    expect(s.modes).toEqual({});
    expect(writes).toEqual([]);
    // both modes read as untouched
    expect(modeSave(s, 'gloamfen')).toEqual(defaultModeSave());
    expect(modeSave(s, 'rimepass')).toEqual(defaultModeSave());
  });

  it('keeps everything from the real v1.0.0 save: settings, records, statistics, unlocks, discoveries', () => {
    const v1 = JSON.parse(V1_FULL);
    store.set(KEY_V1, V1_FULL);
    const s = boot();
    // settings, exactly
    expect(s.settings).toEqual(v1.settings);
    expect(s.settings.music).toBe(0.3);
    expect(s.settings.reducedFlashes).toBe(true);
    expect(s.settings.showFps).toBe(true);
    // statistics and records land in the Gloamfen's record, exactly
    const m = s.modes.gloamfen;
    for (const k of ['runs', 'victories', 'bestTime', 'bestLevel', 'bestKills', 'fastestWin'] as const) expect(m[k], k).toBe(v1[k]);
    expect(m.eliteKills).toBe(0); // v1.0.0 did not keep this count
    expect(m.runs).toBe(3);
    expect(m.bestLevel).toBe(32);
    expect(m.bestKills).toBe(5022);
    expect(m.evolutions).toEqual(v1.evolutions);
    expect(m.secrets).toEqual(v1.secrets);
    expect(m.starterWins).toEqual(v1.starterWins);
    expect(m.last).toEqual(v1.last);
    expect(m.coachDone).toBe(v1.tutorialDone);
    // every v1 victory was Noctua's fall; v1 had no mid-bosses
    expect(m.finalBosses).toBe(v1.victories);
    expect(m.midBosses).toBe(0);
    // the unlock v1 granted for a first dawn
    expect(m.unlocks).toEqual(['second_thoughts']);
    expect(GLOAMFEN_UI.simOptions(m).rerolls).toBe(1);
    // achievements the old records already prove are credited
    expect(m.achievements.sort()).toEqual(['dawn', 'evo_moths', 'evo_storm', 'evo_wick', 'shatter', 'three_lights']);
    // nothing of v1 leaks into the other mode
    expect(s.modes.rimepass).toBeUndefined();
    expect(s.lastMode).toBe('gloamfen');
  });

  it('leaves the v1.0.0 record untouched and writes the new one beside it', () => {
    store.set(KEY_V1, V1_FULL);
    boot();
    expect(store.get(KEY_V1)).toBe(V1_FULL);
    expect(JSON.parse(store.get(KEY)!).v).toBe(2);
    expect(writes.every((k) => k === KEY)).toBe(true);
  });

  it('migrates once: later launches read the v2 record and never the old one', () => {
    store.set(KEY_V1, V1_FULL);
    const a = boot();
    modeSave(a, 'gloamfen').runs = 9;
    storeSave(a);
    // a stale v1 record must not overwrite newer progress
    const b = boot();
    expect(b.modes.gloamfen.runs).toBe(9);
    expect(b).toEqual(a);
  });

  it('keeps a first-night v1.0.0 save (one defeat, no unlocks)', () => {
    const v1 = JSON.parse(V1_FIRST);
    store.set(KEY_V1, V1_FIRST);
    const m = boot().modes.gloamfen;
    expect(m.runs).toBe(1);
    expect(m.victories).toBe(0);
    expect(m.finalBosses).toBe(0);
    expect(m.bestTime).toBe(v1.bestTime);
    expect(m.bestLevel).toBe(4);
    expect(m.bestKills).toBe(48);
    expect(m.secrets).toEqual(['flashfire']);
    expect(m.unlocks).toEqual([]);
    expect(GLOAMFEN_UI.simOptions(m).rerolls).toBe(0);
    expect(m.achievements).toEqual(['flashfire']);
    expect(m.coachDone).toBe(v1.tutorialDone);
  });

  it('a corrupted v1.0.0 save starts clean instead of breaking the launch', () => {
    for (const bad of ['{not json', '', 'null', '[]', '42', '"text"', '{"runs":', '\u0000\u0001']) {
      store.clear();
      store.set(KEY_V1, bad);
      const s = boot();
      expect(s.settings, bad).toEqual(defaultSave().settings);
      expect(modeSave(s, 'gloamfen').runs, bad).toBe(0);
    }
  });

  it('repairs a v1.0.0 save with damaged fields and keeps the good ones', () => {
    const v1 = JSON.parse(V1_FULL);
    v1.bestTime = 'long';
    v1.runs = -4;
    v1.bestKills = null;
    v1.evolutions = ['storm', 7, null];
    v1.starterWins = { storm: 2, moths: 'x' };
    v1.settings.music = 9;
    v1.settings.shake = 'yes';
    delete v1.secrets;
    store.set(KEY_V1, JSON.stringify(v1));
    const s = boot();
    const m = s.modes.gloamfen;
    expect(m.bestTime).toBe(0);
    expect(m.runs).toBe(0);
    expect(m.bestKills).toBe(0);
    expect(m.evolutions).toEqual(['storm']);
    expect(m.starterWins).toEqual({ storm: 2 });
    expect(m.secrets).toEqual([]);
    expect(m.victories).toBe(3); // untouched fields survive
    expect(m.bestLevel).toBe(32);
    expect(s.settings.music).toBe(1);
    expect(s.settings.shake).toBe(true);
    expect(s.settings.reducedFlashes).toBe(true);
  });

  it('a corrupted v2 save falls back to the v1.0.0 record that was kept', () => {
    store.set(KEY_V1, V1_FULL);
    for (const bad of ['{broken', '{"v":2', 'null', '{"v":3,"modes":{}}', '{"v":1}']) {
      store.set(KEY, bad);
      const s = boot();
      expect(s.modes.gloamfen.victories, bad).toBe(3);
      expect(s.settings.music, bad).toBe(0.3);
    }
  });

  it('a corrupted v2 save with no v1.0.0 record starts clean', () => {
    store.set(KEY, '{broken');
    expect(boot()).toEqual(defaultSave());
  });

  it('repairs a damaged v2 save field by field', () => {
    store.set(
      KEY,
      JSON.stringify({ v: 2, settings: { sfx: 'x', haptics: false }, lastMode: 42, modes: { gloamfen: { runs: 5, bestTime: 'x', achievements: 'all', unlocks: ['second_thoughts', 3] }, rimepass: null, other: 'junk' } }),
    );
    const s = boot();
    expect(s.settings.haptics).toBe(false);
    expect(s.settings.sfx).toBeGreaterThanOrEqual(0);
    expect(s.settings.sfx).toBeLessThanOrEqual(1);
    expect(s.lastMode).toBe('gloamfen');
    expect(s.modes.gloamfen.runs).toBe(5);
    expect(s.modes.gloamfen.bestTime).toBe(0);
    expect(s.modes.gloamfen.achievements).toEqual([]);
    expect(s.modes.gloamfen.unlocks).toEqual(['second_thoughts']);
    expect(s.modes.rimepass).toEqual(defaultModeSave());
  });

  it('migrateV1 is a pure function of the old record', () => {
    const a = migrateV1(JSON.parse(V1_FULL));
    const b = migrateV1(JSON.parse(V1_FULL));
    expect(a).toEqual(b);
    expect(migrateV1(null)).toEqual(defaultSave());
    expect(migrateV1('x')).toEqual(defaultSave());
  });

  it('play continues on a migrated save: a new night adds to the old records', () => {
    store.set(KEY_V1, V1_FULL);
    const s = boot();
    const sim = new Sim({ seed: 9, mode: 'gloamfen', ...GLOAMFEN_UI.simOptions(s.modes.gloamfen) });
    expect(sim.hero.rerolls).toBe(1);
    sim.chooseStarter('wick');
    for (let i = 0; i < 600; i++) sim.step(1 / 30, { mx: 0, my: 0 });
    const sum = sim.summary();
    const rec = recordRun(s, sum, runRules(GLOAMFEN_UI, sum));
    expect(rec.newBestTime).toBe(false);
    expect(rec.firstVictory).toBe(false);
    const back = boot().modes.gloamfen;
    expect(back.runs).toBe(4);
    expect(back.victories).toBe(3);
    expect(back.bestKills).toBe(5022);
    expect(back.last?.starter).toBe('wick');
  });
});

describe('per-mode records', () => {
  it('tracks runs, best time, level, kills, bosses, victories, unlocks and achievements separately for each mode', () => {
    const s = boot();
    const sim = new Sim({ seed: 3 });
    sim.chooseStarter('storm');
    for (let i = 0; i < 300; i++) sim.step(1 / 30, { mx: 0, my: 0 });
    const base = sim.summary();
    const none = { secrets: [], achievements: () => [], unlockOnVictory: '' };
    recordRun(s, { ...base, mode: 'gloamfen', time: 100, level: 5, kills: 50 }, none);
    recordRun(s, { ...base, mode: 'rimepass', time: 700, level: 20, kills: 900, midBosses: 2, bossDefeated: true, victory: true }, { secrets: ['x'], achievements: () => ['summit'], unlockOnVictory: 'kindled' });
    recordRun(s, { ...base, mode: 'rimepass', time: 300, level: 9, kills: 200, midBosses: 1 }, none);
    const back = loadSave();
    expect(back.modes.gloamfen).toMatchObject({ runs: 1, victories: 0, bestTime: 100, bestLevel: 5, bestKills: 50, midBosses: 0, finalBosses: 0, unlocks: [], achievements: [] });
    expect(back.modes.rimepass).toMatchObject({ runs: 2, victories: 1, bestTime: 700, bestLevel: 20, bestKills: 900, midBosses: 3, finalBosses: 1, fastestWin: 700, unlocks: ['kindled'], achievements: ['summit'], secrets: ['x'] });
    expect(back.lastMode).toBe('rimepass');
  });
});

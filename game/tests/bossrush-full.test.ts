// The Ten Wards played through: whole descents over all ten real bosses, saved
// and resumed at every intermission, with nothing left behind by any fight.
// Platform: Node (pure simulation).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LEVEL_COUNT } from '../src/modes/bossrush/data';
import { ALL_LEVELS, LEVELS } from '../src/modes/bossrush/levels';
import { brRecord, foldRun, makeCheckpoint, storeCheckpoint, validCheckpoint } from '../src/modes/bossrush/record';
import { brGo, brWaiting } from '../src/modes/bossrush/rules';
import { br } from '../src/modes/bossrush/state';
import '../src/modes/rules';
import { defaultModeSave } from '../src/save';
import { bossPolicy, botInput } from '../src/sim/bot';
import { Sim } from '../src/sim/sim';
import type { Input, SkillId } from '../src/sim/types';

const kept = LEVELS.slice();
beforeAll(() => void LEVELS.splice(0, LEVELS.length, ...ALL_LEVELS));
afterAll(() => void LEVELS.splice(0, LEVELS.length, ...kept));

/** Plays on until the run ends or an intermission is reached. The hero is kept alive: this measures the run, not the bot. */
function playOn(sim: Sim, watch?: (s: Sim) => void): 'wait' | 'victory' | 'defeat' | 'stuck' {
  const input: Input = { mx: 0, my: 0 };
  const from = sim.time;
  while (sim.time - from < 900) {
    if (sim.phase === 'levelup') {
      sim.chooseCard(bossPolicy(sim.cards, sim));
      continue;
    }
    if (sim.phase === 'victory' || sim.phase === 'defeat') return sim.phase;
    if (brWaiting(sim)) return 'wait';
    if (sim.tick % 4 === 0) botInput(sim, input);
    sim.step(1 / 60, input);
    watch?.(sim);
    sim.events.length = 0;
    if (sim.hero.hp < sim.hero.maxHp * 0.5) sim.hero.hp = sim.hero.maxHp;
  }
  return 'stuck';
}

const left = (s: Sim) => ({
  enemies: s.enemies.length,
  hazards: s.hazards.length,
  shots: s.eshots.length,
  crystals: s.gems.length,
  chains: br(s).chains.length,
  bells: br(s).bells.length,
  brittle: br(s).brittle.size,
  pull: br(s).pullT,
});
const EMPTY = { enemies: 0, hazards: 0, shots: 0, crystals: 0, chains: 0, bells: 0, brittle: 0, pull: 0 };

describe('The Ten Wards, all ten', () => {
  it('there are ten, numbered in order, each its own boss', () => {
    expect(ALL_LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(new Set(ALL_LEVELS.map((l) => l.id)).size).toBe(LEVEL_COUNT);
    expect(new Set(ALL_LEVELS.map((l) => l.name)).size).toBe(LEVEL_COUNT);
    expect(new Set(ALL_LEVELS.map((l) => l.arenaName)).size).toBe(LEVEL_COUNT);
  });

  for (const [starter, seed] of [['storm', 2], ['moths', 5], ['wick', 5]] as [SkillId, number][])
    it(`a whole descent with ${starter}: ten fights in order, nine clean intermissions, an evolution before the last wards, victory`, () => {
      const sim = new Sim({ mode: 'bossrush', seed });
      sim.chooseStarter(starter);
      const m = defaultModeSave();
      const peak = { enemies: 0, hazards: 0, shots: 0, crystals: 0 };
      let evolvedAt = 0;
      let end = '';
      for (let ward = 1; ward <= 10; ward++) {
        end = playOn(sim, (s) => {
          peak.enemies = Math.max(peak.enemies, s.enemies.length);
          peak.hazards = Math.max(peak.hazards, s.hazards.length);
          peak.shots = Math.max(peak.shots, s.eshots.length);
          peak.crystals = Math.max(peak.crystals, s.gems.length);
        });
        if (!evolvedAt && sim.stats.evolutions.length) evolvedAt = ward;
        expect(br(sim).fights.length, `ward ${ward}: ${end}`).toBe(ward);
        expect(br(sim).fights[ward - 1]).toMatchObject({ level: ward, won: true });
        if (ward === 10) break;
        expect(end).toBe('wait');
        expect(left(sim), `after ward ${ward}`).toEqual(EMPTY);
        expect(sim.boss).toBeNull();
        expect(br(sim).trophies.length).toBe(ward);
        storeCheckpoint(m, sim);
        brGo(sim);
      }
      expect(end).toBe('victory');
      expect(evolvedAt).toBeGreaterThan(0);
      expect(evolvedAt).toBeLessThanOrEqual(7);
      // 20-30 minutes is the aim for a person; the automated player wastes no time, so its floor is lower
      expect(sim.time).toBeGreaterThan(14 * 60);
      expect(sim.time).toBeLessThan(36 * 60);
      // no fight ever floods the field (the phone draws all of this)
      expect(peak.enemies).toBeLessThan(80);
      expect(peak.hazards).toBeLessThan(160);
      expect(peak.shots).toBeLessThan(200);
      expect(foldRun(m, sim)).toBe(true);
      const rec = brRecord(m);
      expect(rec).toMatchObject({ furthest: 10, defeated: 10, full: { runs: 1, clears: 1 }, checkpoint: null });
      expect(rec.fastestClear).toBe(sim.time);
      expect(Object.values(rec.bosses).every((b) => b.attempts === 1 && b.victories === 1 && b.bestTime > 0)).toBe(true);
    });

  // (several builds: wisps, moths and the mode's own powers each carry something from ward to ward)
  it.each([
    [5, 'storm'],
    [21, 'wick'],
    [22, 'storm'],
    [23, 'moths'],
    [4, 'storm'],
    [8, 'wick'],
  ] as [number, SkillId][])('saved and resumed at every intermission, a descent is the same run as one played straight through (seed %i, %s)', (seed, starter) => {
    const opts = { mode: 'bossrush', seed } as const;
    const a = new Sim(opts);
    a.chooseStarter(starter);
    let b = new Sim(opts);
    b.chooseStarter(starter);
    for (let ward = 1; ward <= 10; ward++) {
      const ea = playOn(a);
      const eb = playOn(b);
      expect(eb, `ward ${ward}`).toBe(ea);
      expect(b.time).toBe(a.time);
      expect(b.hero.level).toBe(a.hero.level);
      expect(b.stats.damageBy).toEqual(a.stats.damageBy);
      if (ea !== 'wait') break;
      // through JSON, as the save file does it
      const cp = validCheckpoint(JSON.parse(JSON.stringify(makeCheckpoint(b))));
      expect(cp).not.toBeNull();
      b = new Sim({ mode: 'bossrush', seed: 1000 + ward, modeData: { resume: cp } });
      expect(brWaiting(b)).toBe(true);
      a.resumeGrace = b.resumeGrace;
      brGo(a);
      brGo(b);
    }
    expect(a.phase).toBe('victory');
  });

  it('a descent saved by a build with fewer wards goes on through the wards opened since', () => {
    LEVELS.splice(0, LEVELS.length, ...ALL_LEVELS.slice(0, 2));
    const old = new Sim({ mode: 'bossrush', seed: 8 });
    old.chooseStarter('wick');
    expect(playOn(old)).toBe('wait');
    const cp = makeCheckpoint(old);
    expect(cp.order.length).toBe(2);
    LEVELS.splice(0, LEVELS.length, ...ALL_LEVELS);
    const now = new Sim({ mode: 'bossrush', seed: 9, modeData: { resume: JSON.parse(JSON.stringify(cp)) } });
    expect(br(now).order.length).toBe(10);
    brGo(now);
    playOn(now);
    expect(br(now).fights.length).toBe(2);
    expect(now.phase).not.toBe('victory');
  });

  it('starting at any ward from the level select, the drafted build can win that fight', () => {
    for (let n = 1; n <= 10; n++) {
      const sim = new Sim({ mode: 'bossrush', seed: 30 + n, modeData: { start: n } });
      sim.chooseStarter('storm');
      const end = playOn(sim);
      expect(end, `ward ${n}`).toBe(n === 10 ? 'victory' : 'wait');
      expect(br(sim).fights[0]).toMatchObject({ level: n, won: true });
      expect(br(sim).full).toBe(n === 1);
    }
  });
});

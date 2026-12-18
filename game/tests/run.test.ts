// Deterministic checks of the whole run. Platform: Node (vitest) on the cloud machine.
import { beforeEach, describe, expect, it } from 'vitest';
import { GLOAMFEN_UI } from '../src/modes/gloamfen/ui';
import { runRules } from '../src/modes/records';
import { defaultSave, loadSave, modeSave, recordRun, storeSave } from '../src/save';
import { greedyPolicy, runBot } from '../src/sim/bot';
import { ACTIVE_POOL, BOSS_TIME, MAX_ACTIVE_SLOTS, MAX_PASSIVE, MAX_PASSIVE_SLOTS, MAX_TIER, PASSIVE_IDS, STORM, STARTERS } from '../src/sim/data';
import { Sim } from '../src/sim/sim';
import type { Card, SimEvent, SkillId } from '../src/sim/types';
import { rollCards } from '../src/sim/upgrades';

const STILL = { mx: 0, my: 0 };
const DT = 1 / 60;

/** A sim with the wave director switched off and an unkillable hero, for controlled scenes. */
function lab(starter: SkillId = 'storm', seed = 11): Sim {
  const sim = new Sim({ seed });
  sim.chooseStarter(starter);
  sim.director.update = () => {};
  sim.hero.maxHp = sim.hero.hp = 1e9;
  return sim;
}

function dummy(sim: Sim, x: number, y: number, hp = 1e7) {
  const e = sim.spawnEnemy('shade', x, y);
  e.hp = e.maxHp = hp;
  e.speed = 0; // stand still so targets stay separate
  return e;
}

/** Steps and returns the events of each storm cast (the cast event plus everything until the next cast). */
function stormCasts(sim: Sim, seconds: number): SimEvent[][] {
  const casts: SimEvent[][] = [];
  for (let i = 0; i < seconds * 60; i++) {
    sim.step(DT, STILL);
    for (const ev of sim.events) {
      if (ev.t === 'cast' && ev.skill === 'storm') casts.push([]);
      if (casts.length) casts[casts.length - 1].push(ev);
    }
    sim.events.length = 0;
  }
  casts.pop(); // the last one may be incomplete
  return casts;
}

const count = (evs: SimEvent[], pred: (e: SimEvent) => boolean) => evs.filter(pred).length;

describe('Stormcall', () => {
  for (let tier = 1; tier <= 4; tier++) {
    it(`tier ${tier} calls ${STORM.strikes[tier - 1]} visible strike(s) per cast`, () => {
      const sim = lab();
      sim.skill('storm')!.tier = tier;
      for (let k = 0; k < 6; k++) dummy(sim, Math.cos(k) * 120, Math.sin(k) * 120);
      const casts = stormCasts(sim, 12);
      expect(casts.length).toBeGreaterThan(5);
      for (const c of casts) {
        expect(count(c, (e) => e.t === 'bolt')).toBe(STORM.strikes[tier - 1]);
        expect(count(c, (e) => e.t === 'boltCharge')).toBe(STORM.strikes[tier - 1]);
        // separate targets when there are enough of them
        const spots = new Set(c.filter((e) => e.t === 'bolt').map((e) => (e.t === 'bolt' ? `${e.x},${e.y}` : '')));
        expect(spots.size).toBe(STORM.strikes[tier - 1]);
        const arcs = count(c, (e) => e.t === 'arc');
        if (tier < 4) expect(arcs).toBe(0);
        else expect(arcs).toBeGreaterThan(0);
      }
    });
  }

  it('every bolt the player sees is a damage event on the same tick', () => {
    const sim = lab();
    sim.skill('storm')!.tier = 3;
    for (let k = 0; k < 5; k++) dummy(sim, Math.cos(k) * 110, Math.sin(k) * 110);
    let bolts = 0;
    for (let i = 0; i < 600; i++) {
      sim.step(DT, STILL);
      const b = count(sim.events, (e) => e.t === 'bolt');
      const hits = count(sim.events, (e) => e.t === 'hit' && e.src === 'storm');
      expect(hits).toBeGreaterThanOrEqual(b);
      if (b === 0) expect(hits).toBe(0);
      bolts += b;
      sim.events.length = 0;
    }
    expect(bolts).toBeGreaterThan(15);
    expect(sim.stats.bolts).toBe(bolts);
  });

  it('spare bolts stack on a lone target, so extra strikes matter against a boss', () => {
    const sim = lab();
    sim.skill('storm')!.tier = 3;
    const e = dummy(sim, 100, 0);
    const casts = stormCasts(sim, 8);
    for (const c of casts) {
      expect(count(c, (x) => x.t === 'bolt')).toBe(3);
      expect(count(c, (x) => x.t === 'hit' && x.src === 'storm')).toBe(3);
    }
    expect(e.hp).toBeLessThan(e.maxHp - casts.length * 3 * STORM.dmg[2] * 0.99);
  });

  it('tier 4 grounds its arc through a lone target', () => {
    const sim = lab();
    sim.skill('storm')!.tier = 4;
    dummy(sim, 100, 0);
    const casts = stormCasts(sim, 6);
    for (const c of casts) {
      expect(count(c, (x) => x.t === 'arc' && x.ground)).toBe(3);
      expect(count(c, (x) => x.t === 'hit' && x.src === 'storm')).toBe(6);
    }
  });

  it('tier 5 keeps a rhythm: every 4th cast is a drum-roll that ends in a Thunderclap', () => {
    const sim = lab();
    sim.skill('storm')!.tier = 5;
    for (let k = 0; k < 8; k++) dummy(sim, Math.cos(k) * 130, Math.sin(k) * 130);
    const casts = stormCasts(sim, 30);
    expect(casts.length).toBeGreaterThan(12);
    casts.forEach((c, i) => {
      const roll = count(c, (e) => e.t === 'stormRoll');
      const big = count(c, (e) => e.t === 'bolt' && e.big > 0);
      const small = count(c, (e) => e.t === 'bolt' && e.big === 0);
      if ((i + 1) % 4 === 0) {
        expect(roll).toBe(1);
        expect(big).toBe(STORM.clapBig[4]);
        expect(small).toBe(STORM.strikes[4] + STORM.clapRoll[4]);
      } else {
        expect(roll).toBe(0);
        expect(big).toBe(0);
        expect(small).toBe(STORM.strikes[4]);
      }
    });
  });

  it('Tempest Crown calls four bolts and leaves charged ground', () => {
    const sim = lab();
    const s = sim.skill('storm')!;
    s.tier = 5;
    s.evolved = true;
    for (let k = 0; k < 8; k++) dummy(sim, Math.cos(k) * 130, Math.sin(k) * 130);
    let charged = 0;
    const casts: number[] = [];
    for (let i = 0; i < 20 * 60; i++) {
      sim.step(DT, STILL);
      for (const ev of sim.events) if (ev.t === 'cast' && ev.skill === 'storm') casts.push(ev.n);
      sim.events.length = 0;
      charged = Math.max(charged, sim.pools.filter((p) => p.kind === 'charged').length);
    }
    expect(casts.every((n) => n === 4)).toBe(true);
    expect(charged).toBeGreaterThan(0);
  });

  it('shatters chilled foes and detonates burning oil', () => {
    const sim = lab();
    sim.skill('storm')!.tier = 3;
    const e = dummy(sim, 90, 0);
    e.chillT = 99;
    sim.pools.push({ id: sim.id(), kind: 'cinder', x: 90, y: 0, r: 52, t: 0, dur: 30, dps: 1, slow: 0, tick: 0, src: 'flask' });
    for (let i = 0; i < 240; i++) sim.step(DT, STILL);
    expect(sim.stats.shatters).toBeGreaterThan(0);
    expect(sim.stats.flashfires).toBeGreaterThan(0);
    expect(sim.stats.damageBy.shatter ?? 0).toBeGreaterThan(0);
    expect(sim.stats.damageBy.flashfire ?? 0).toBeGreaterThan(0);
  });
});

describe('levelling', () => {
  it('freezes everything while cards are up, queues level-ups one at a time and carries spare XP', () => {
    const sim = new Sim({ seed: 5 });
    sim.chooseStarter('wick');
    for (let i = 0; i < 20 * 60; i++) sim.step(DT, { mx: 0.4, my: 0.2 });
    while (sim.phase === 'levelup') sim.chooseCard(0);
    const before = sim.hero.level;
    const need = sim.hero.xpNeed;
    sim.gainXp(need * 3.5 + 7); // several levels at once
    const gained = sim.hero.level - before;
    expect(gained).toBeGreaterThanOrEqual(2);
    expect(sim.pendingLevels).toBe(gained);
    expect(sim.hero.xp).toBeLessThan(sim.hero.xpNeed);
    expect(sim.hero.xp).toBeGreaterThanOrEqual(0);
    sim.step(DT, STILL);
    expect(sim.phase).toBe('levelup');
    expect(sim.cards.length).toBe(3);

    // nothing moves, spawns, hurts or ticks while the choice is open
    const snap = () =>
      JSON.stringify({
        t: sim.time,
        tick: sim.tick,
        hp: sim.hero.hp,
        x: sim.hero.x,
        en: sim.enemies.map((e) => [e.x, e.y, e.hp]),
        sh: sim.shots.length,
        es: sim.eshots.map((s) => [s.x, s.y]),
        hz: sim.hazards.map((h) => h.t),
        gm: sim.gems.map((g) => [g.x, g.y]),
      });
    const a = snap();
    for (let i = 0; i < 600; i++) sim.step(DT, { mx: 1, my: 1 });
    expect(snap()).toBe(a);

    for (let k = gained; k > 0; k--) {
      expect(sim.phase).toBe('levelup');
      expect(sim.pendingLevels).toBe(k);
      expect(sim.cards.length).toBe(3);
      sim.chooseCard(1);
    }
    expect(sim.phase).toBe('playing');
    expect(sim.pendingLevels).toBe(0);
    // a moment of safety on resume, so the selecting tap cannot cost health
    expect(sim.resumeGrace).toBeGreaterThan(0.3);
    const hp = sim.hero.hp;
    const e = sim.spawnEnemy('shade', sim.hero.x, sim.hero.y);
    sim.step(DT, STILL);
    expect(sim.hero.hp).toBeGreaterThanOrEqual(hp);
    e.dead = true;
    // choosing again without a pending level does nothing
    sim.chooseCard(0);
    expect(sim.phase).toBe('playing');
  });

  it('always offers three distinct, eligible cards, down to repeatable boons', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const sim = new Sim({ seed });
      sim.chooseStarter(STARTERS[seed % 3]);
      sim.director.update = () => {};
      let boonRounds = 0;
      for (let lv = 0; lv < 90; lv++) {
        sim.gainXp(sim.hero.xpNeed - sim.hero.xp + 0.01);
        sim.step(DT, STILL);
        expect(sim.phase).toBe('levelup');
        const cards = sim.cards;
        expect(cards.length).toBe(3);
        expect(new Set(cards.map((c) => c.kind + ':' + c.id)).size).toBe(3);
        const h = sim.hero;
        for (const c of cards) {
          expect(c.title.length).toBeGreaterThan(0);
          expect(c.text.length).toBeGreaterThan(8);
          if (c.kind === 'skill') {
            const own = sim.skill(c.id as SkillId);
            expect(own?.evolved ?? false).toBe(false);
            expect(c.from).toBe(own ? own.tier : 0);
            expect(c.to).toBe(c.from + 1);
            expect(c.to).toBeLessThanOrEqual(MAX_TIER);
            if (!own) expect(h.skills.length).toBeLessThan(MAX_ACTIVE_SLOTS);
          } else if (c.kind === 'passive') {
            const lvNow = h.passives[c.id as keyof typeof h.passives] ?? 0;
            expect(c.from).toBe(lvNow);
            expect(c.to).toBeLessThanOrEqual(MAX_PASSIVE);
            if (!lvNow) expect(Object.keys(h.passives).length).toBeLessThan(MAX_PASSIVE_SLOTS);
          } else if (c.kind === 'evolve') {
            const own = sim.skill(c.id as SkillId)!;
            expect(own.tier).toBe(MAX_TIER);
            expect(own.evolved).toBe(false);
          }
        }
        if (cards.every((c) => c.kind === 'boon')) boonRounds++;
        sim.chooseCard(sim.rng.int(3));
        expect(sim.phase).toBe('playing');
      }
      // the pool does run dry, and the game keeps offering something useful
      expect(boonRounds).toBeGreaterThan(0);
      expect(sim.hero.skills.length).toBeLessThanOrEqual(MAX_ACTIVE_SLOTS);
      expect(sim.hero.skills.every((s) => s.tier === MAX_TIER)).toBe(true);
    }
  });

  it('guarantees the evolution card once a skill is mastered with its partner passive', () => {
    for (const id of STARTERS) {
      const sim = new Sim({ seed: 9 });
      sim.chooseStarter(id);
      sim.director.update = () => {};
      const s = sim.skill(id)!;
      s.tier = MAX_TIER;
      expect(rollCards(sim).some((c) => c.kind === 'evolve')).toBe(false);
      const partner = PASSIVE_IDS.find((p) => rollCards(sim).some((c) => c.kind === 'passive' && c.id === p && /evolve/i.test(c.hint))) ?? null;
      // give every passive a point: one of them is the partner
      for (const p of PASSIVE_IDS.slice(0, MAX_PASSIVE_SLOTS)) sim.hero.passives[p] = 1;
      sim.recomputeMods();
      void partner;
      const cards: Card[] = rollCards(sim);
      const evo = cards.find((c) => c.kind === 'evolve');
      if (!evo) continue; // partner passive not among the first four; covered below
      expect(evo.id).toBe(id);
      sim.gainXp(sim.hero.xpNeed);
      sim.step(DT, STILL);
      const idx = sim.cards.findIndex((c) => c.kind === 'evolve');
      expect(idx).toBeGreaterThanOrEqual(0);
      sim.chooseCard(idx);
      expect(s.evolved).toBe(true);
      expect(sim.stats.evolutions).toContain(id);
      expect(rollCards(sim).some((c) => c.id === id)).toBe(false);
    }
  });

  it('each starter has exactly one partner passive that unlocks its evolution', async () => {
    const { SKILLS, PASSIVES } = await import('../src/sim/data');
    for (const id of STARTERS) {
      const partner = SKILLS[id].evoWith!;
      expect(PASSIVES[partner].evoFor).toBe(id);
      const sim = new Sim({ seed: 3 });
      sim.chooseStarter(id);
      sim.skill(id)!.tier = MAX_TIER;
      sim.hero.passives[partner] = 1;
      sim.recomputeMods();
      expect(rollCards(sim).filter((c) => c.kind === 'evolve').map((c) => c.id)).toEqual([id]);
    }
    expect(ACTIVE_POOL.length).toBe(8);
    expect(PASSIVE_IDS.length).toBe(6);
  });
});

describe('the end of the night', () => {
  it('the boss arrives on the clock, changes phase at 65% and 30%, and its fall is a victory', () => {
    const sim = lab('storm', 21);
    sim.director.update = Object.getPrototypeOf(sim.director).update.bind(sim.director);
    sim.time = BOSS_TIME - 0.2;
    const phases: number[] = [];
    let down = 0;
    let victory = 0;
    const run = (frames: number) => {
      for (let i = 0; i < frames && sim.phase === 'playing'; i++) {
        sim.step(DT, STILL);
        for (const ev of sim.events) {
          if (ev.t === 'bossPhase') phases.push(ev.phase);
          if (ev.t === 'bossDown') down++;
          if (ev.t === 'victory') victory++;
        }
        sim.events.length = 0;
      }
    };
    run(60);
    const boss = sim.boss!;
    expect(boss).toBeTruthy();
    expect(boss.kind).toBe('moon');
    run(120);
    sim.damage(boss, boss.maxHp * 0.4, 'storm');
    run(240);
    expect(sim.bossPhase).toBe(2);
    sim.damage(boss, boss.maxHp * 0.35, 'storm');
    run(240);
    expect(sim.bossPhase).toBe(3);
    expect(phases.slice(-2)).toEqual([2, 3]);
    // the fight throws telegraphed danger, not instant damage
    expect(sim.hazards.length + sim.eshots.length).toBeGreaterThan(0);
    sim.damage(boss, boss.hp + 1, 'storm');
    run(60);
    expect(down).toBe(1);
    expect(sim.boss).toBeNull();
    expect(sim.hazards.length).toBe(0);
    expect(sim.phase).toBe('playing'); // a beat before the result
    run(600);
    expect(victory).toBe(1);
    expect(sim.phase).toBe('victory');
    const sum = sim.summary();
    expect(sum.victory).toBe(true);
    // the clock stops with the run
    const t = sim.time;
    sim.step(DT, STILL);
    expect(sim.time).toBe(t);
  });

  it('running out of health is a defeat, and the run stops', () => {
    const sim = new Sim({ seed: 2 });
    sim.chooseStarter('moths');
    sim.hero.hp = 1;
    sim.resumeGrace = 0;
    let defeats = 0;
    for (let i = 0; i < 600 && sim.phase === 'playing'; i++) {
      const e = sim.spawnEnemy('boar', sim.hero.x + 4, sim.hero.y);
      e.hp = 1e6;
      sim.step(DT, STILL);
      defeats += count(sim.events, (e2) => e2.t === 'defeat');
      sim.events.length = 0;
    }
    expect(sim.phase).toBe('defeat');
    expect(defeats).toBe(1);
    expect(sim.summary().victory).toBe(false);
    const t = sim.time;
    sim.step(DT, STILL);
    expect(sim.time).toBe(t);
  });

  it('a restart with the same seed replays identically; a fresh sim starts clean', () => {
    const play = (seed: number) => {
      const sim = new Sim({ seed });
      sim.chooseStarter('storm');
      runBot(sim, 75);
      return [sim.time, sim.hero.level, sim.stats.kills, Math.round(sim.hero.x * 1000)].join('/');
    };
    expect(play(42)).toBe(play(42));
    expect(play(42)).not.toBe(play(43));
    const fresh = new Sim({ seed: 42 });
    expect(fresh.phase).toBe('starter');
    expect(fresh.time).toBe(0);
    expect(fresh.hero.level).toBe(1);
    expect(fresh.hero.skills.length).toBe(0);
    expect(fresh.enemies.length).toBe(0);
  });
});

describe('all three starters carry a run on their own', () => {
  for (const id of STARTERS) {
    it(`${id}: a bot that never takes another skill survives the opening and keeps levelling`, () => {
      const onlyStarter = (cards: Card[]) => {
        const i = cards.findIndex((c) => c.id === id);
        if (i >= 0) return i;
        const p = cards.findIndex((c) => c.kind === 'passive' || c.kind === 'boon');
        return p >= 0 ? p : 0;
      };
      for (const seed of [1, 2, 3]) {
        const sim = new Sim({ seed });
        sim.chooseStarter(id);
        const r = runBot(sim, 150, onlyStarter);
        expect(r.time, `${id} seed ${seed} died at ${r.time.toFixed(0)}s`).toBeGreaterThanOrEqual(150);
        expect(r.level).toBeGreaterThanOrEqual(6);
        expect(r.firstLevelAt).toBeLessThan(50);
      }
    });
  }

  it('greedy bot reaches an evolution before the boss in most runs', () => {
    let evolved = 0;
    for (const seed of [1, 2, 3, 4]) {
      const sim = new Sim({ seed });
      sim.chooseStarter(STARTERS[seed % 3]);
      runBot(sim, BOSS_TIME, greedyPolicy);
      if (sim.stats.evolutions.length > 0) evolved++;
    }
    expect(evolved).toBeGreaterThanOrEqual(2);
  }, 120_000);
});

describe('saving', () => {
  // v2.0.0 keeps one record per mode; these are the v1.0.0 saving tests moved to that shape.
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    (globalThis as unknown as { localStorage: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
  });

  it('round-trips settings, records and unlocks', () => {
    const s = loadSave();
    expect(s).toEqual(defaultSave());
    s.settings.music = 0.25;
    s.settings.reducedEffects = true;
    s.settings.showFps = true;
    modeSave(s, 'gloamfen').coachDone = true;
    expect(storeSave(s)).toBe(true);

    const sim = new Sim({ seed: 4 });
    sim.chooseStarter('storm');
    runBot(sim, 40);
    const sum = { ...sim.summary(), victory: true, bossDefeated: true, evolutions: ['storm' as SkillId], shatters: 2, flashfires: 0 };
    const rec = recordRun(s, sum, runRules(GLOAMFEN_UI, sum));
    expect(rec.firstVictory).toBe(true);
    expect(rec.newEvolutions).toEqual(['storm']);
    expect(rec.newSecrets).toEqual(['shatter']);
    expect(rec.newUnlocks).toEqual(['second_thoughts']);
    expect(rec.newAchievements.sort()).toEqual(['dawn', 'evo_storm', 'shatter']);

    const back = loadSave();
    expect(back.settings.music).toBe(0.25);
    expect(back.settings.reducedEffects).toBe(true);
    expect(back.settings.showFps).toBe(true);
    const m = back.modes.gloamfen;
    expect(m.coachDone).toBe(true);
    expect(m.runs).toBe(1);
    expect(m.victories).toBe(1);
    expect(m.finalBosses).toBe(1);
    expect(m.bestTime).toBeCloseTo(sum.time);
    expect(m.bestLevel).toBe(sum.level);
    expect(m.evolutions).toEqual(['storm']);
    expect(m.secrets).toEqual(['shatter']);
    expect(m.starterWins.storm).toBe(1);

    // a worse run does not lower the records and reports nothing new
    const sum2 = { ...sum, victory: false, bossDefeated: false, time: 1, level: 1, kills: 0, evolutions: [], shatters: 0, flashfires: 0 };
    const rec2 = recordRun(back, sum2, runRules(GLOAMFEN_UI, sum2));
    expect(rec2.newBestTime || rec2.newBestLevel || rec2.newBestKills || rec2.firstVictory).toBe(false);
    expect(rec2.newAchievements).toEqual([]);
    expect(loadSave().modes.gloamfen.bestTime).toBeCloseTo(sum.time);
    expect(loadSave().modes.gloamfen.runs).toBe(2);
  });

  it('survives a damaged or missing save', () => {
    store.set('wickwarden.save.v1', '{not json');
    expect(loadSave()).toEqual(defaultSave());
    store.set('wickwarden.save.v1', JSON.stringify({ settings: { music: 'loud', sfx: 7 }, runs: 'many', evolutions: 'x' }));
    const s = loadSave();
    expect(s.settings.music).toBeGreaterThanOrEqual(0);
    expect(s.settings.music).toBeLessThanOrEqual(1);
    expect(s.settings.sfx).toBe(1);
    expect(s.modes.gloamfen.runs).toBe(0);
    expect(s.modes.gloamfen.evolutions).toEqual([]);
    expect(s.settings.shake).toBe(true);
    (globalThis as unknown as { localStorage: unknown }).localStorage = undefined;
    expect(loadSave()).toEqual(defaultSave());
    expect(storeSave(defaultSave())).toBe(false);
  });
});

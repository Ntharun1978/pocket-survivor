// The Ten Wards (Boss Rush) shell: the run, intermissions, the card pool,
// trophies, the level-select draft, saving and resuming, and isolation from
// the other modes. The levels here are test-only dummies defined in this
// file (a trivial boss), so the shell is tested without any real level.
// Platform: Node (vitest) on the cloud machine.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { BossLevel } from '../src/modes/bossrush/contract';
import { BR_ACTIVES, BR_BOONS, BR_EXCLUSIVE, BR_PASSIVES, BR_STARTERS, DAMAGE_MUL, draftFor, levelXp, LEVEL_AFTER, RUN, SHARDS, TROPHIES, xpToReach } from '../src/modes/bossrush/data';
import { LEVELS } from '../src/modes/bossrush/levels';
import { brRecord, foldRun, makeCheckpoint, storeCheckpoint, validCheckpoint } from '../src/modes/bossrush/record';
import { brGo, brWaiting, pickCards, trophyCard } from '../src/modes/bossrush/rules';
import { br } from '../src/modes/bossrush/state';
import { KEY, KEY_V1, defaultModeSave, loadSave, modeSave, storeSave } from '../src/save';
import { botInput, greedyPolicy } from '../src/sim/bot';
import type { BossSpec } from '../src/sim/bossfw';
import { SKILLS } from '../src/sim/data';
import { applyCard } from '../src/sim/upgrades';
import { Sim } from '../src/sim/sim';
import type { Card, Input } from '../src/sim/types';
import { scriptedTrace, type Trace } from './baseline/mode1';

// ----------------------------------------------------------- a dummy level

interface DummyArena {
  ticks: number;
}

/** A trivial boss: it walks toward the hero and drops a marked circle on him now and then. */
function dummyLevel(level: number, trophy: string, hp = 500): BossLevel<DummyArena> {
  const id = `dummy${level}`;
  const kind = `br_test_${id}`;
  const spec: BossSpec<{ n: number }> = {
    kind,
    intro: 0.5,
    phases: [0.5],
    rest: [1.2, 1.6],
    rhythm: [['slam'], ['slam']],
    state: () => ({ n: 0 }),
    idle: (c, dt) => {
      const h = c.sim.hero;
      const dx = h.x - c.e.x;
      const dy = h.y - c.e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 140) {
        c.e.x += (dx / d) * 40 * dt;
        c.e.y += (dy / d) * 40 * dt;
      }
    },
    attacks: [
      {
        id: 'slam',
        phases: [1, 2],
        begin: (c) => {
          c.s.n++;
          c.sim.addHazard({ shape: 'circle', x: c.sim.hero.x, y: c.sim.hero.y, r: 50, warn: 1.0, dmg: 12, kind: level * 100 + 1 });
        },
        tick: (_c, _dt, t) => t > 1.1,
      },
    ],
  };
  return {
    level,
    id,
    name: `Dummy ${level}`,
    title: 'the Test Boss',
    lore: 'Exists only in a test.',
    arenaName: 'The Test Room',
    idea: 'nothing',
    arenaR: 420,
    targetTime: [10, 120],
    enemy: { kind, name: `Dummy ${level}`, hp, speed: 40, dmg: 10, r: 30, xp: 0, mass: 20, boss: true },
    spec,
    phaseBanners: [['Angry', 'It is angry now']],
    bar: { name: `Dummy ${level}`, ticks: [0.5] },
    patterns: [{ id: 'slam', name: 'Slam', phases: [1, 2], hz: [level * 100 + 1] }],
    arena: {
      init: () => ({ ticks: 0 }),
      late: (c) => {
        c.a.ticks++;
      },
    },
    view: {
      background: 0,
      sprites: () => ({}),
      groundTile: () => {
        throw new Error('no canvas in Node');
      },
      danger: { fill: 0xff0000, hot: 0xffffff },
      create: () => {
        throw new Error('no view in Node');
      },
    },
    audio: { sfx: {}, songs: {}, music: 'night' },
    trophy: { id: trophy, name: TROPHIES[trophy]?.name ?? trophy, text: 'test', icon: trophy },
  };
}

const DUMMIES = [dummyLevel(1, 'padhopper'), dummyLevel(2, 'snuffersmercy'), dummyLevel(3, 'gravebell')];

let real: BossLevel<any>[] = [];
beforeAll(() => {
  real = LEVELS.splice(0, LEVELS.length, ...DUMMIES);
});
afterAll(() => {
  LEVELS.splice(0, LEVELS.length, ...real);
});

// -------------------------------------------------------------- helpers

const still: Input = { mx: 0, my: 0 };

interface Played {
  sim: Sim;
  waits: number;
  cardSets: { title: string; cards: Card[] }[];
  healedAt: { before: number; after: number; max: number }[];
}

/** Plays a run with the automated player, taking cards greedily and going on at every intermission. */
function play(sim: Sim, opts: { seconds?: number; onWait?: (s: Sim, n: number) => boolean; immortal?: boolean } = {}): Played {
  const input: Input = { mx: 0, my: 0 };
  const out: Played = { sim, waits: 0, cardSets: [], healedAt: [] };
  const max = opts.seconds ?? 900;
  let guard = 0;
  let lastStage = '';
  let hpBefore = 0;
  while (sim.time < max && guard++ < max * 60 * 3) {
    const st = br(sim);
    if (st.stage === 'spoils') hpBefore = sim.hero.hp;
    if (st.stage === 'rest' && lastStage !== 'rest') out.healedAt.push({ before: hpBefore, after: sim.hero.hp, max: sim.hero.maxHp });
    lastStage = st.stage;
    if (sim.phase === 'levelup') {
      out.cardSets.push({ title: sim.cardCtx.title, cards: sim.cards.slice() });
      sim.chooseCard(greedyPolicy(sim.cards, sim));
      continue;
    }
    if (sim.phase !== 'playing') break;
    if (brWaiting(sim)) {
      out.waits++;
      if (opts.onWait && !opts.onWait(sim, out.waits)) break;
      brGo(sim);
    }
    if (sim.tick % 4 === 0) botInput(sim, input);
    if (opts.immortal) sim.hero.hp = sim.hero.maxHp;
    sim.step(1 / 60, input);
    sim.events.length = 0;
  }
  return out;
}

function newRun(seed: number, start?: number, starter = 'storm'): Sim {
  const sim = new Sim({ mode: 'bossrush', seed, modeData: start ? { start } : {} });
  sim.chooseStarter(starter);
  return sim;
}

// ------------------------------------------------------------------ tests

describe('Boss Rush run flow', () => {
  it('starter choice first: nothing happens before it', () => {
    const sim = new Sim({ mode: 'bossrush', seed: 3 });
    expect(sim.phase).toBe('starter');
    expect(sim.mode.starters).toEqual(['storm', 'moths', 'wick']);
    sim.step(1 / 60, still);
    expect(sim.enemies.length).toBe(0);
    expect(br(sim).stage).toBe('start');
  });

  it('fights every level in order with intermissions between, and ends in victory after the last', () => {
    const sim = newRun(11);
    const order: string[] = [];
    const r = play(sim, {
      immortal: true,
      onWait: (s) => {
        order.push(br(s).order[br(s).idx].id);
        return true;
      },
    });
    expect(sim.phase).toBe('victory');
    expect(r.waits).toBe(2);
    expect(order).toEqual(['dummy1', 'dummy2']);
    expect(br(sim).fights.map((f) => f.id)).toEqual(['dummy1', 'dummy2', 'dummy3']);
    expect(br(sim).fights.every((f) => f.won)).toBe(true);
    expect(sim.stats.bossDefeated).toBe(true);
    // each intermission: the trophy, then two picks
    const titles = r.cardSets.filter((c) => c.title && c.title !== '').map((c) => c.title);
    expect(titles.filter((t) => t === 'Intermission').length).toBe(4);
    const trophySets = r.cardSets.filter((c) => c.cards.length === 1 && c.cards[0].kind === 'gift');
    expect(trophySets.map((c) => c.cards[0].id)).toEqual(['padhopper', 'snuffersmercy']);
    expect(br(sim).trophies).toEqual(['padhopper', 'snuffersmercy']);
    const s = sim.summary();
    expect(s.extra.bosses).toBe(3);
    expect(s.extra.full).toBe(1);
  }, 60_000);

  it('a boss sheds a ward-shard every 4% of health it loses, worth the level budget in all', () => {
    const sim = newRun(5);
    for (let i = 0; i < 60; i++) sim.step(1 / 60, still); // the fight begins; the entrance ends
    const st = br(sim);
    expect(st.stage).toBe('fight');
    const b = sim.boss!;
    let xp = 0;
    const before = sim.gems.length;
    sim.damage(b, b.maxHp * 0.1, 'other');
    sim.step(1 / 60, still);
    expect(st.shed).toBe(2);
    expect(sim.gems.length - before).toBe(2);
    for (const g of sim.gems) xp += g.value;
    expect(xp).toBeCloseTo((levelXp(1) / SHARDS) * 2, 5);
    // the budget takes an ordinary run from one target level to the next
    expect(xpToReach(LEVEL_AFTER[0])).toBe(levelXp(1));
    let total = 0;
    for (let n = 1; n <= 10; n++) total += levelXp(n);
    expect(total).toBe(xpToReach(LEVEL_AFTER[9]));
    expect(LEVEL_AFTER[9]).toBeGreaterThanOrEqual(26);
    expect(LEVEL_AFTER[9]).toBeLessThanOrEqual(30);
  });

  it('the intermission is safe and heals half the missing health', () => {
    const sim = newRun(7);
    const r = play(sim, { immortal: false, onWait: () => false });
    expect(brWaiting(sim)).toBe(true);
    expect(sim.enemies.length).toBe(0);
    expect(sim.hazards.length).toBe(0);
    expect(sim.eshots.length).toBe(0);
    expect(r.healedAt.length).toBeGreaterThan(0);
    const h = r.healedAt[0];
    expect(h.after).toBeCloseTo(h.before + (h.max - h.before) * RUN.rest, 3);
    // nothing can hurt him while he waits
    const hp = sim.hero.hp;
    for (let i = 0; i < 600; i++) sim.step(1 / 60, { mx: 1, my: 0 });
    expect(sim.hero.hp).toBeGreaterThanOrEqual(hp);
    expect(sim.enemies.length).toBe(0);
    expect(Math.hypot(sim.hero.x, sim.hero.y)).toBeLessThanOrEqual(420);
  }, 60_000);

  it('defeat ends the run with the fight recorded as lost, and a restart is a clean new run', () => {
    const sim = newRun(9);
    for (let i = 0; i < 120; i++) sim.step(1 / 60, still);
    sim.hero.hp = 1;
    sim.resumeGrace = 0;
    sim.hero.iframes = 0;
    sim.hurtHero(50, sim.hero.x, sim.hero.y);
    sim.step(1 / 60, still);
    expect(sim.phase).toBe('defeat');
    const m = defaultModeSave();
    // a lost fight is an attempt without a victory
    br(sim).fights.push({ id: 'dummy1', level: 1, won: false, time: 2, hitless: false });
    expect(foldRun(m, sim)).toBe(true);
    const rec = brRecord(m);
    expect(rec.bosses.dummy1.attempts).toBe(1);
    expect(rec.bosses.dummy1.victories).toBe(0);
    expect(rec.full.runs).toBe(1);
    expect(rec.full.clears).toBe(0);
    // restart
    const again = newRun(9);
    expect(br(again).fights).toEqual([]);
    expect(again.hero.skills.map((s) => s.id)).toEqual(['storm']);
    expect(again.hero.level).toBe(1);
  });

  it('an evolution is reachable: Wardbreaker at Tier 5 with Steady Hand awakens into Dawnward', () => {
    const sim = newRun(13);
    sim.addSkill('wardbreaker').tier = 5;
    sim.hero.passives.steady = 1;
    const cards = rollUntil(sim, (c) => c.kind === 'evolve' && c.id === 'wardbreaker');
    expect(cards).toBe(true);
    expect(SKILLS.wardbreaker.evoName).toBe('Dawnward');
  });
});

function rollUntil(sim: Sim, test: (c: Card) => boolean): boolean {
  for (let i = 0; i < 20; i++) if (pickCards(sim).some(test)) return true;
  return false;
}

describe('Boss Rush card pool', () => {
  it('offers exactly the designed pool', () => {
    const sim = newRun(1);
    expect(sim.mode.actives).toEqual(BR_ACTIVES);
    expect(BR_ACTIVES.sort()).toEqual(['glaive', 'lamphook', 'lance', 'moths', 'storm', 'vigil', 'wardbreaker', 'wick', 'wisps'].sort());
    expect(BR_PASSIVES.sort()).toEqual(['bright', 'fleet', 'hearth', 'quick', 'steady', 'wardsense', 'wide'].sort());
    expect(BR_STARTERS).toEqual(['storm', 'moths', 'wick']);
    const seen = new Set<string>();
    for (let n = 0; n < 200; n++) {
      sim.gainXp(sim.hero.xpNeed);
      sim.step(1 / 60, still);
      while (sim.phase === 'levelup') {
        for (const c of sim.cards) seen.add(`${c.kind}:${c.id}`);
        sim.chooseCard(n % 3);
      }
    }
    for (const k of seen) {
      const [kind, id] = k.split(':');
      if (kind === 'skill' || kind === 'evolve') expect(BR_ACTIVES, k).toContain(id);
      else if (kind === 'passive') expect(BR_PASSIVES, k).toContain(id);
      else expect(['boon', 'gift'], k).toContain(kind);
    }
    expect(seen.has('skill:bell')).toBe(false);
    expect(seen.has('skill:flask')).toBe(false);
    expect(seen.has('passive:charm')).toBe(false);
  });

  it('the exclusive powers never appear in the other modes', () => {
    for (const mode of ['gloamfen', 'rimepass']) {
      const sim = new Sim({ mode, seed: 4 });
      for (const id of BR_EXCLUSIVE) {
        expect(sim.mode.actives, `${mode}:${id}`).not.toContain(id);
        expect(sim.mode.passives, `${mode}:${id}`).not.toContain(id);
        expect(sim.mode.starters, `${mode}:${id}`).not.toContain(id);
      }
      sim.chooseStarter(sim.mode.starters[0]);
      for (let n = 0; n < 120; n++) {
        sim.gainXp(sim.hero.xpNeed);
        sim.hero.hp = sim.hero.maxHp;
        sim.step(1 / 60, still);
        while (sim.phase === 'levelup') {
          for (const c of sim.cards) expect(BR_EXCLUSIVE.has(c.id), `${mode}:${c.id}`).toBe(false);
          sim.chooseCard(n % sim.cards.length);
        }
        if (sim.phase !== 'playing') break;
      }
    }
  });

  it('rebalancing is by damage source in this mode only', () => {
    const sim = newRun(2);
    sim.step(1 / 60, still);
    const b = sim.boss!;
    b.armor = 1;
    const hp = b.hp;
    sim.damage(b, 100, 'storm');
    expect(hp - b.hp).toBeCloseTo(100 * DAMAGE_MUL.storm[0], 5);
    // by tier: the evolved Stormcall is held to the same curve as the rest
    sim.skill('storm')!.tier = 5;
    sim.skill('storm')!.evolved = true;
    const hp1 = b.hp;
    sim.damage(b, 100, 'storm');
    expect(hp1 - b.hp).toBeCloseTo(100 * DAMAGE_MUL.storm[5], 5);
    const hp2 = b.hp;
    sim.damage(b, 100, 'moths');
    expect(hp2 - b.hp).toBeCloseTo(100 * DAMAGE_MUL.moths[0], 5);
    // the same hit in Mode 1 is untouched
    const g = new Sim({ seed: 2 });
    const e = g.spawnEnemy('boar', 0, 0);
    const before = e.hp;
    g.damage(e, 10, 'storm');
    expect(before - e.hp).toBe(10);
  });

  it('the three exclusive actives each deal damage to a boss', () => {
    for (const id of ['wardbreaker', 'lamphook', 'vigil']) {
      const sim = new Sim({ mode: 'bossrush', seed: 21 });
      sim.chooseStarter('wick');
      sim.hero.skills = [];
      sim.addSkill(id);
      let t = 0;
      let moving = false;
      while (sim.time < 30 && (sim.stats.damageBy[id] ?? 0) === 0) {
        t += 1 / 60;
        // the Vigil Flame gathers faster at rest and bursts when full
        moving = Math.floor(t / 3) % 2 === 1;
        sim.hero.hp = sim.hero.maxHp;
        if (sim.boss) {
          sim.hero.x = sim.boss.x;
          sim.hero.y = sim.boss.y + 90;
        }
        sim.step(1 / 60, moving ? { mx: 0.3, my: 0 } : still);
        sim.events.length = 0;
        if (sim.phase === 'levelup') sim.chooseCard(0);
      }
      expect(sim.stats.damageBy[id] ?? 0, id).toBeGreaterThan(0);
    }
  });
});

describe('Boss Rush trophies', () => {
  function fightWith(trophies: string[], seed = 31): Sim {
    const sim = newRun(seed);
    for (const t of trophies) sim.rt.applyCard!(sim, trophyCard(t));
    sim.step(1 / 60, still);
    for (let i = 0; i < 60; i++) sim.step(1 / 60, still); // past the entrance
    sim.events.length = 0;
    return sim;
  }

  it('every trophy in the design has an effect the shell knows', () => {
    expect(Object.keys(TROPHIES).sort()).toEqual(['gravebell', 'ironvow', 'lasthymn', 'millwheel', 'padhopper', 'paneoftruth', 'snuffersmercy', 'thornward', 'threefoldcord'].sort());
  });

  it('Pad-Hopper: faster, and longer untouchable after a hit', () => {
    const a = fightWith([]);
    const b = fightWith(['padhopper']);
    expect(b.hero.speed).toBeCloseTo(a.hero.speed * 1.1, 5);
    b.resumeGrace = 0;
    b.hero.iframes = 0;
    b.hurtHero(5, b.hero.x + 10, b.hero.y);
    expect(b.hero.iframes).toBeCloseTo(0.6, 5);
  });

  it("Snuffer's Mercy: helpers take +25%, the boss does not", () => {
    const sim = fightWith(['snuffersmercy']);
    const helper = sim.spawnEnemy('shade', 100, 100);
    const hp = helper.hp;
    sim.damage(helper, 8, 'other');
    expect(hp - helper.hp).toBeCloseTo(10, 5);
    const b = sim.boss!;
    const bh = b.hp;
    sim.damage(b, 8, 'other');
    expect(bh - b.hp).toBeCloseTo(8, 5);
  });

  it('Gravebell: a bell every 8 seconds that rings for 60', () => {
    const sim = fightWith(['gravebell']);
    const b = sim.boss!;
    sim.hero.x = b.x;
    sim.hero.y = b.y + 10;
    let rung = 0;
    for (let i = 0; i < 60 * 10; i++) {
      sim.hero.hp = sim.hero.maxHp;
      sim.hero.x = b.x;
      sim.hero.y = b.y + 10;
      sim.step(1 / 60, still);
      for (const ev of sim.events) if (ev.t === 'm' && ev.k === 'bellRing') rung++;
      sim.events.length = 0;
      if (sim.phase === 'levelup') sim.chooseCard(0);
    }
    expect(rung).toBe(1);
    expect(sim.stats.damageBy.gravebell ?? 0).toBeGreaterThanOrEqual(60);
  });

  it('Iron Vow: 20% less from the front, full damage from behind', () => {
    const sim = fightWith(['ironvow']);
    const h = sim.hero;
    h.aimX = 1;
    h.aimY = 0;
    const hit = (x: number) => {
      sim.resumeGrace = 0;
      h.iframes = 0;
      const hp = (h.hp = h.maxHp);
      sim.hurtHero(10, h.x + x, h.y);
      return hp - h.hp;
    };
    expect(hit(50)).toBeCloseTo(8, 5);
    expect(hit(-50)).toBeCloseTo(10, 5);
  });

  it('Pane of Truth: single-target powers go for the strongest foe in reach', () => {
    const sim = fightWith(['paneoftruth']);
    const h = sim.hero;
    sim.enemies.length = 0;
    const weak = sim.spawnEnemy('shade', h.x + 30, h.y);
    const strong = sim.spawnEnemy('boar', h.x + 200, h.y);
    sim.rebuildGrid();
    expect(sim.nearest(h.x, h.y, 300)).toBe(strong);
    const plain = fightWith([]);
    plain.enemies.length = 0;
    const w2 = plain.spawnEnemy('shade', plain.hero.x + 30, plain.hero.y);
    plain.spawnEnemy('boar', plain.hero.x + 200, plain.hero.y);
    plain.rebuildGrid();
    expect(plain.nearest(plain.hero.x, plain.hero.y, 300)).toBe(w2);
    expect(weak).toBeTruthy();
  });

  it('Millwheel: +15% for orbiting and returning powers, +10% area', () => {
    const a = fightWith([]);
    const b = fightWith(['millwheel']);
    expect(b.hero.areaMul).toBeCloseTo(a.hero.areaMul * 1.1, 5);
    const e = b.spawnEnemy('boar', 0, 0);
    const hp = e.hp;
    b.damage(e, 10, 'glaive');
    expect(hp - e.hp).toBeCloseTo(10 * DAMAGE_MUL.glaive[0] * 1.15, 5);
  });

  it('Last Hymn: every 5th cast echoes for half', () => {
    const sim = fightWith(['lasthymn']);
    let echoes = 0;
    for (let i = 0; i < 60 * 12; i++) {
      sim.hero.hp = sim.hero.maxHp;
      sim.step(1 / 60, still);
      for (const ev of sim.events) if (ev.t === 'm' && ev.k === 'echo') echoes++;
      sim.events.length = 0;
      if (sim.phase === 'levelup') sim.chooseCard(0);
    }
    expect(echoes).toBeGreaterThan(0);
    expect(sim.stats.damageBy.lasthymn ?? 0).toBeGreaterThan(0);
  });

  it('Thornward: a foe that touches him takes 30 and is slowed', () => {
    const sim = fightWith(['thornward']);
    const h = sim.hero;
    const e = sim.spawnEnemy('boar', h.x + 5, h.y);
    const hp = e.hp;
    sim.resumeGrace = 0;
    h.iframes = 0;
    sim.hurtHero(10, e.x, e.y, 'boar');
    expect(hp - e.hp).toBeCloseTo(30, 5);
    expect(e.slowT).toBeGreaterThan(0);
  });

  it('Three-Fold Cord: four cards at every intermission pick', () => {
    const sim = fightWith(['threefoldcord']);
    expect(pickCards(sim).length).toBe(4);
    const plain = fightWith([]);
    expect(pickCards(plain).length).toBe(3);
  });
});

describe('Boss Rush evolutions can be planned', () => {
  it('an intermission always offers the passive a tier-3 power still needs, while there is a slot for it', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const sim = new Sim({ mode: 'bossrush', seed });
      sim.chooseStarter('storm');
      sim.skill('storm')!.tier = 3;
      const need = SKILLS.storm.evoWith!;
      const cards = pickCards(sim);
      expect(cards.some((c) => c.id === need), `seed ${seed}`).toBe(true);
      expect(new Set(cards.map((c) => c.kind + c.id)).size).toBe(cards.length);
      sim.hero.passives = { [need]: 1 } as typeof sim.hero.passives;
      expect(pickCards(sim).length).toBe(3);
    }
  });
});

describe('Boss Rush level select', () => {
  it('starting at level N gives what a full run would carry there: hero level, trophies, and as many picks', () => {
    const sim = newRun(17, 3);
    const st = br(sim);
    expect(st.full).toBe(false);
    expect(st.startLevel).toBe(3);
    const owed = draftFor(2);
    // one pick per hero level gained, two per intermission
    expect(owed.chosen + owed.honed).toBe(LEVEL_AFTER[1] - 1 + 4);
    let picks = 0;
    let guard = 0;
    while (st.stage !== 'fight' && guard++ < 100) {
      sim.step(1 / 60, still);
      while (sim.phase === 'levelup') {
        if (sim.cardCtx.title === 'Quick draft') picks++;
        sim.chooseCard(0);
      }
    }
    expect(picks).toBe(owed.chosen);
    expect(st.trophies.slice().sort()).toEqual(['padhopper', 'snuffersmercy']);
    const power = sim.hero.skills.reduce((n, s) => n + s.tier + (s.evolved ? 1 : 0), -1) + Object.values(sim.hero.passives).reduce((n, v) => n + (v ?? 0), 0);
    expect(power).toBe(owed.chosen + owed.honed);
    expect(sim.hero.level).toBe(LEVEL_AFTER[1]);
    expect(sim.hero.hp).toBe(sim.hero.maxHp);
    expect(st.order[st.idx].id).toBe('dummy3');
    expect(sim.boss?.kind).toBe('br_test_dummy3');
  });

  it('the draft never asks for more than a dozen taps, however deep it starts', () => {
    for (let i = 1; i < 10; i++) expect(draftFor(i).chosen).toBeLessThanOrEqual(12);
    expect(draftFor(0)).toEqual({ level: 1, chosen: 0, honed: 0 });
  });

  it('a Ward-Stone adds maximum health for good', () => {
    const sim = newRun(5);
    const before = sim.hero.maxHp;
    applyCard(sim, BR_BOONS.find((c) => c.id === 'wardstone')!);
    applyCard(sim, BR_BOONS.find((c) => c.id === 'wardstone')!);
    expect(sim.hero.maxHp).toBe(before + 16);
    sim.recomputeMods();
    expect(sim.hero.maxHp).toBe(before + 16);
  });

  it('level-select attempts are recorded apart from full runs', () => {
    const m = defaultModeSave();
    const full = newRun(1);
    const sel = newRun(1, 2);
    expect(foldRun(m, full)).toBe(true);
    expect(foldRun(m, sel)).toBe(false);
    const rec = brRecord(m);
    expect(rec.full.runs).toBe(1);
    expect(rec.select.runs).toBe(1);
  });
});

// ---------------------------------------------------------------- saving

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as unknown as { localStorage: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
});
const fixture = (name: string): string => fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

describe('Boss Rush saving', () => {
  it('a fresh install has no Boss Rush record until one is made', () => {
    const s = loadSave();
    expect(s.modes.bossrush).toBeUndefined();
    const rec = brRecord(modeSave(s, 'bossrush'));
    expect(rec.checkpoint).toBeNull();
    expect(rec.furthest).toBe(0);
  });

  it('v1.0.0 saves load unchanged, with nothing of Boss Rush', () => {
    for (const f of ['save-v1.0.0.json', 'save-v1.0.0-first-night.json']) {
      store.clear();
      store.set(KEY_V1, fixture(f));
      const s = loadSave();
      expect(s.modes.gloamfen.runs).toBe(JSON.parse(fixture(f)).runs);
      expect(s.modes.bossrush).toBeUndefined();
      expect(s.modes.gloamfen.extra).toBeUndefined();
    }
  });

  it('a v2.0.0 save loads with every value kept', () => {
    const raw = fixture('save-v2.0.0.json');
    store.set(KEY, raw);
    const s = JSON.parse(JSON.stringify(loadSave()));
    // v2.1.0 added the difficulty level and its records (tests/difficulty-save.test.ts); nothing else may appear
    for (const m of Object.values(s.modes) as Record<string, unknown>[]) {
      expect(m.difficulty).toBe(0);
      delete m.difficulty;
      delete m.levels;
    }
    expect(s).toEqual(JSON.parse(raw));
  });

  it('a corrupted save, or a corrupted Boss Rush record, never breaks loading', () => {
    store.set(KEY, '{"v":2,"modes":{"bossrush":{"runs":"x","extra":[1,2,3]}}');
    expect(loadSave().modes).toEqual({});
    store.set(KEY, JSON.stringify({ v: 2, modes: { bossrush: { runs: 2, extra: { bosses: { a: { attempts: -4, victories: 'x' } }, checkpoint: { v: 1, hero: null } } } } }));
    const s = loadSave();
    expect(s.modes.bossrush.runs).toBe(2);
    const rec = brRecord(s.modes.bossrush);
    expect(rec.bosses.a).toEqual({ attempts: 0, victories: 0, bestTime: 0, hitless: false });
    expect(rec.checkpoint).toBeNull();
    // an oversized record is dropped, the rest of the mode record kept
    store.set(KEY, JSON.stringify({ v: 2, modes: { bossrush: { runs: 3, extra: { junk: 'x'.repeat(70000) } } } }));
    const big = loadSave();
    expect(big.modes.bossrush.runs).toBe(3);
    expect(big.modes.bossrush.extra).toBeUndefined();
  });

  it('a run saved at an intermission resumes exactly, through the save file', () => {
    const a = newRun(23, undefined, 'wick');
    play(a, { immortal: true, onWait: () => false });
    expect(brWaiting(a)).toBe(true);
    const s = loadSave();
    const m = modeSave(s, 'bossrush');
    storeCheckpoint(m, a);
    storeSave(s);
    const cp = brRecord(modeSave(loadSave(), 'bossrush')).checkpoint;
    expect(cp).not.toBeNull();
    expect(validCheckpoint(cp)).not.toBeNull();
    const b = new Sim({ mode: 'bossrush', seed: 999, modeData: { resume: cp } });
    expect(b.phase).toBe('playing');
    expect(brWaiting(b)).toBe(true);
    expect(JSON.parse(JSON.stringify(b.hero))).toEqual(JSON.parse(JSON.stringify(a.hero)));
    expect(br(b).trophies).toEqual(br(a).trophies);
    expect(br(b).idx).toBe(br(a).idx);
    expect(b.time).toBe(a.time);
    expect(b.seed).toBe(a.seed);
    expect(b.rng.state).toBe(a.rng.state);
    // carrying on from both gives the same run
    a.resumeGrace = b.resumeGrace;
    const ra = play(a, { immortal: true });
    const rb = play(b, { immortal: true });
    expect(b.phase).toBe(a.phase);
    expect(b.time).toBe(a.time);
    expect(b.hero.level).toBe(a.hero.level);
    expect(b.stats.damageBy).toEqual(a.stats.damageBy);
    expect(rb.waits).toBe(ra.waits);
    expect(makeCheckpoint(b).fights).toEqual(makeCheckpoint(a).fights);
  }, 60_000);

  it('the end of a run clears its checkpoint and folds every fight once', () => {
    const sim = newRun(29);
    play(sim, { immortal: true, onWait: () => false });
    const m = defaultModeSave();
    storeCheckpoint(m, sim);
    expect(brRecord(m).checkpoint).not.toBeNull();
    expect(brRecord(m).bosses.dummy1.victories).toBe(1);
    brGo(sim);
    play(sim, { immortal: true });
    expect(sim.phase).toBe('victory');
    // three dummy levels are not the ten wards: such a clear is kept out of the full-clear records
    expect(foldRun(m, sim)).toBe(false);
    const rec = brRecord(m);
    expect(rec.checkpoint).toBeNull();
    expect(rec.bosses.dummy1.victories).toBe(1);
    expect(rec.bosses.dummy2.victories).toBe(1);
    expect(rec.bosses.dummy3.victories).toBe(1);
    expect(rec.defeated).toBe(3);
    expect(rec.furthest).toBe(3);
    expect(rec.fastestClear).toBe(0);
    expect(rec.full).toEqual({ runs: 1, clears: 0 });
    expect(rec.met.sort()).toEqual(['dummy1', 'dummy2', 'dummy3']);
  }, 60_000);
});

describe('Boss Rush leaves nothing behind', () => {
  it('nothing leaks between levels: each fight starts on an empty field', () => {
    const sim = newRun(41);
    const starts: number[] = [];
    let last = -1;
    play(sim, {
      immortal: true,
      onWait: (s) => {
        starts.push(s.enemies.length + s.hazards.length + s.eshots.length + s.gems.length + br(s).chains.length + br(s).bells.length);
        return true;
      },
    });
    for (const n of starts) expect(n).toBe(0);
    expect(last).toBe(-1);
  }, 60_000);

  it('a Mode 1 night after a Boss Rush run is unchanged', () => {
    const r = newRun(3);
    r.addSkill('wardbreaker');
    r.rt.applyCard!(r, trophyCard('paneoftruth'));
    play(r, { immortal: true, seconds: 120 });
    const now = scriptedTrace('storm', 21, 660);
    const file = fileURLToPath(new URL('./fixtures/mode1-baseline.json', import.meta.url));
    const want = (JSON.parse(fs.readFileSync(file, 'utf8')) as { traces: Trace[] }).traces.find((t) => t.name === 'scripted:storm:21')!;
    expect(now).toEqual(want);
    // the prototype the Boss Rush run patched on its own Sim is untouched
    const g = new Sim({ seed: 1 });
    expect(Object.prototype.hasOwnProperty.call(g, 'hurtHero')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(g, 'nearest')).toBe(false);
  }, 120_000);
});

describe('Ward-Sense', () => {
  it('softens blows by 5% a level and never changes how long a mark warns', () => {
    const run = (lv: number) => {
      const sim = new Sim({ mode: 'bossrush', seed: 4 });
      sim.chooseStarter('storm');
      if (lv) sim.hero.passives = { wardsense: lv } as typeof sim.hero.passives;
      for (let i = 0; i < 30; i++) sim.step(1 / 60, still);
      const z = sim.addHazard({ shape: 'circle', x: 300, y: 0, r: 20, warn: 0.9, dmg: 0, kind: 1 } as Parameters<Sim['addHazard']>[0]);
      sim.step(1 / 60, still);
      sim.hero.iframes = 0;
      sim.resumeGrace = 0;
      const hp = sim.hero.hp;
      sim.hurtHero(20, 0, 0, 'other');
      return { warn: (z ?? sim.hazards[sim.hazards.length - 1]).warn, lost: hp - sim.hero.hp };
    };
    expect(run(0).lost).toBeCloseTo(20, 5);
    expect(run(5).lost).toBeCloseTo(15, 5);
    expect(run(5).warn).toBe(run(0).warn);
  });
});

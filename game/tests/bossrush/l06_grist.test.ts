// Level 6 of the Boss Rush: Grist, the Ash-Miller, on the turning Millstone (Node).
import { describe, expect, it } from 'vitest';
import { fightBehave, fightDamageMod, fightDeath, fightLate, fightMoveHero, startFight, type Fight } from '../../src/modes/bossrush/fight';
import { LEVEL } from '../../src/modes/bossrush/levels/l06_grist';
import { G, HZ, floorVel, inChute, ringOf, type GristArena } from '../../src/modes/bossrush/levels/l06_grist/sim';
import { botInput, greedyPolicy } from '../../src/sim/bot';
import { ACTIVE_POOL, PASSIVE_IDS, STARTERS } from '../../src/sim/data';
import { registerRules } from '../../src/sim/mode';
import { HERO_R, Sim, distToSegment } from '../../src/sim/sim';
import type { Input, SkillId } from '../../src/sim/types';

// ------------------------------------------------------------------ harness

const FIGHTS = new WeakMap<Sim, { f: Fight | null }>();
registerRules({
  id: 'test-br-grist',
  actives: ACTIVE_POOL,
  starters: STARTERS,
  passives: PASSIVE_IDS,
  init(sim) {
    const h: { f: Fight | null } = { f: null };
    FIGHTS.set(sim, h);
    return {
      pacer: { update() {}, hpMul: () => 1 },
      moveHero(s, mx, my, ml, dt) {
        if (h.f) fightMoveHero(h.f, s, mx, my, ml, dt);
      },
      behave: (s, e, dt, dx, dy, d, fr) => (h.f ? fightBehave(h.f, s, e, dt, dx, dy, d, fr) : 0),
      late(s, dt) {
        if (h.f) fightLate(h.f, s, dt);
      },
      damageMod: (s, e, amount, src) => (h.f ? fightDamageMod(h.f, s, e, amount, src) : amount),
      onEnemyDeath(s, e) {
        if (h.f && fightDeath(h.f, s, e)) s.onBossDown(e);
      },
      botScore: (s, px, py) => (h.f && LEVEL.arena.botScore ? LEVEL.arena.botScore(h.f.ctx, px, py) : 0),
    };
  },
});

const DT = 1 / 60;
const still: Input = { mx: 0, my: 0 };

/**
 * An ordinary build for level 6: the level-select draft (2 x 5 = 10 picks)
 * spent plainly: the starter to tier 3, a second skill to tier 2, and five
 * passive levels. Fixed builds keep the timing test about the boss, not about
 * the luck of the cards.
 */
const ORDINARY: Record<string, [SkillId, number][]> = {
  storm: [['storm', 3], ['wick', 2]],
  wick: [['wick', 3], ['lance', 2]],
  moths: [['moths', 3], ['wick', 2]],
};

/** A fresh fight; `ordinary` gives the hero the level-6 build first. */
function setup(seed: number, starter: SkillId = 'storm', ordinary = false, hpMul = 1): { sim: Sim; f: Fight; a: GristArena } {
  const sim = new Sim({ seed, mode: 'test-br-grist' });
  sim.chooseStarter(starter);
  if (ordinary) {
    for (const [id, tier] of ORDINARY[starter]) (sim.skill(id) ?? sim.addSkill(id)).tier = tier;
    Object.assign(sim.hero.passives, { quick: 1, bright: 2, wide: 1, fleet: 1, hearth: 1 });
    sim.hero.level = 11;
    sim.recomputeMods();
  }
  sim.hero.hp = sim.hero.maxHp;
  const f = startFight(sim, LEVEL, hpMul);
  FIGHTS.get(sim)!.f = f;
  sim.events.length = 0;
  return { sim, f, a: f.ctx.a as GristArena };
}

/** Warning time seen for every hazard kind (min over all marks seen). */
const WARN: Record<number, number> = {};
const seenIds = new Set<number>();
function noteHazards(sim: Sim): void {
  for (const z of sim.hazards) {
    if (seenIds.has(z.id)) continue;
    seenIds.add(z.id);
    WARN[z.kind] = Math.min(WARN[z.kind] ?? Infinity, z.warn - z.t + DT);
  }
}

function step(sim: Sim, input: Input): void {
  if (sim.phase === 'levelup') {
    sim.chooseCard(greedyPolicy(sim.cards, sim));
    return;
  }
  sim.step(DT, input);
  noteHazards(sim);
  sim.events.length = 0;
}

function rot(x: number, y: number, d: number): [number, number] {
  const c = Math.cos(d);
  const s = Math.sin(d);
  return [x * c - y * s, x * s + y * c];
}

/**
 * A scripted dodger that uses only movement. It knows the floor turns: every
 * candidate heading is played forward with the floor's carry added, and the
 * marks on the stone are turned with it before they are tested.
 */
function dodge(sim: Sim, a: GristArena, home: [number, number], out: Input): Input {
  const h = sim.hero;
  const N = 24;
  let best = -1;
  let bestS = -Infinity;
  const boss = sim.boss;
  for (let k = 0; k <= N * 2; k++) {
    const ang = (k % N) / N * Math.PI * 2;
    const mag = k === N * 2 ? 0 : k < N ? 1 : 0.45;
    const ux = Math.cos(ang) * mag;
    const uy = Math.sin(ang) * mag;
    let px = h.x;
    let py = h.y;
    let score = 0;
    const sub = 0.05;
    for (let t = sub; t <= 1.0 + 1e-9; t += sub) {
      const [fx, fy] = floorVel(a, px, py);
      px += (ux * h.speed + fx + a.kx * Math.exp(-G.THROW_DECAY * t)) * sub;
      py += (uy * h.speed + fy + a.ky * Math.exp(-G.THROW_DECAY * t)) * sub;
      const d = Math.hypot(px, py);
      if (d > G.R - HERO_R) {
        px *= (G.R - HERO_R) / d;
        py *= (G.R - HERO_R) / d;
      }
      const wNear = t < 0.4 ? 3 : 1;
      for (const z of sim.hazards) {
        const left = z.warn - z.t;
        if (left > t + 0.5) continue; // not landing yet in this window
        const riding = z.kind !== HZ.chute;
        const ringW = riding ? (ringOf((z.x + z.x2) / 2, (z.y + z.y2) / 2) === 0 ? a.wIn : a.wOut) : 0;
        let zx = z.x;
        let zy = z.y;
        let zx2 = z.x2;
        let zy2 = z.y2;
        if (riding) {
          const dd = ringW * Math.min(t, Math.max(0, left));
          [zx, zy] = rot(zx, zy, dd);
          [zx2, zy2] = rot(zx2, zy2, dd);
        }
        const dist = z.shape === 'circle' ? Math.hypot(px - zx, py - zy) : distToSegment(px, py, zx, zy, zx2, zy2);
        const clear = dist - (z.r + HERO_R * 0.6);
        if (clear < 18) score -= (18 - clear) * 40 * wNear * (Math.abs(left - t) < 0.3 ? 3 : 1);
      }
      if ((a.burnT > 0 || a.chute) && inChute(px, py, HERO_R * 0.6 + 16)) score -= 600 * wNear;
      for (const cl of a.clouds) {
        if (cl.t + t > cl.dur) continue;
        const w = ringOf(cl.x, cl.y) === 0 ? a.wIn : a.wOut;
        const [cx, cy] = rot(cl.x, cl.y, w * t);
        const clear = Math.hypot(px - cx, py - cy) - (cl.r + HERO_R * 0.6);
        if (clear < 16) score -= (16 - clear) * 40 * wNear;
      }
      if (boss) {
        const bd = Math.hypot(px - boss.x, py - boss.y);
        if (bd < boss.r + 70) score -= (boss.r + 70 - bd) * 20;
      }
    }
    score -= Math.hypot(px - home[0], py - home[1]) * 0.6;
    if (score > bestS) {
      bestS = score;
      best = k;
    }
  }
  const ang = (best % N) / N * Math.PI * 2;
  const mag = best === N * 2 ? 0 : best < N ? 1 : 0.45;
  out.mx = Math.cos(ang) * mag;
  out.my = Math.sin(ang) * mag;
  return out;
}

/** Forces one attack over and over (a test scenario), dodging with movement only. */
function forceLoop(id: string, phase: number, seconds: number, seed = 3, home: [number, number] = [0, 240]) {
  const { sim, f, a } = setup(seed, 'storm');
  const boss = f.ctx.boss!;
  const brain = f.ctx.brain!;
  boss.maxHp = 1e9;
  boss.hp = phase >= 2 ? 0.5e9 : 1e9;
  const input: Input = { mx: 0, my: 0 };
  let forcedAt = -1;
  let n = 0;
  while (sim.time < seconds && sim.phase !== 'defeat') {
    if (brain.log.length !== forcedAt) {
      brain.force(id);
      forcedAt = brain.log.length + 1;
    }
    if (brain.log.length === forcedAt && brain.log[brain.log.length - 1] === id) n = brain.log.filter((x) => x === id).length;
    if (sim.tick % 2 === 0) dodge(sim, a, home, input);
    step(sim, input);
  }
  return { sim, f, a, n: brain.log.filter((x) => x === id).length, log: brain.log, taken: sim.stats.damageTaken, by: sim.stats.takenBy, _n: n };
}

/** An automated player with an ordinary build fights to the end. */
function botFight(seed: number, starter: SkillId, maxT = 400) {
  const { sim, f, a } = setup(seed, starter, true);
  const input: Input = { mx: 0, my: 0 };
  let p2At = -1;
  while (sim.time < maxT && !f.won && sim.phase !== 'defeat') {
    if (sim.phase === 'playing' && sim.tick % 4 === 0) botInput(sim, input);
    step(sim, input);
    if (p2At < 0 && sim.bossPhase === 2) p2At = f.t;
  }
  return { sim, f, a, won: f.won, t: f.t, p2At, log: f.ctx.brain!.log.slice(), hp: sim.hero.hp, taken: sim.stats.damageTaken };
}

// --------------------------------------------------------------------- tests

describe('Grist, the Ash-Miller: the level as data', () => {
  it('fills the contract: two phases, five patterns, a rhythm per phase, its own hazard range', () => {
    expect(LEVEL.level).toBe(6);
    expect(LEVEL.id).toBe('grist');
    expect(LEVEL.enemy.hp).toBe(G.HP);
    expect(LEVEL.spec.phases.length).toBe(1);
    expect(LEVEL.spec.rhythm!.length).toBe(2);
    expect(LEVEL.spec.intro).toBeLessThanOrEqual(3.5);
    expect(LEVEL.spec.vary).toBeGreaterThanOrEqual(0.15);
    expect(LEVEL.spec.vary).toBeLessThanOrEqual(0.3);
    expect(LEVEL.patterns.length).toBeGreaterThanOrEqual(4);
    expect(LEVEL.phaseBanners.length).toBe(1);
    expect(LEVEL.trophy.id).toBe('millwheel');
    for (const p of LEVEL.patterns) {
      expect(LEVEL.spec.attacks.some((x) => x.id === p.id), p.id).toBe(true);
      for (const k of p.hz) expect(k >= 600 && k < 700).toBe(true);
    }
    for (const r of LEVEL.spec.rhythm!) for (const id of r) expect(LEVEL.spec.attacks.some((x) => x.id === id)).toBe(true);
  });
});

describe('the Millstone turns', () => {
  it('the floor carries a hero who stands still, and walking against it is slower than walking with it', () => {
    const { sim, f, a } = setup(1);
    // past the entrance: the stone has started to turn
    while (f.ctx.brain!.mode === 'intro') step(sim, still);
    for (let i = 0; i < 60; i++) step(sim, still);
    expect(Math.abs(a.wOut)).toBeCloseTo(G.W, 5);
    sim.hero.x = 300;
    sim.hero.y = 0;
    sim.hero.iframes = 99;
    const a0 = Math.atan2(sim.hero.y, sim.hero.x);
    for (let i = 0; i < 60; i++) step(sim, still);
    const a1 = Math.atan2(sim.hero.y, sim.hero.x);
    expect(a1 - a0).toBeCloseTo(G.W * a.dir, 1);
    expect(Math.hypot(sim.hero.x, sim.hero.y)).toBeGreaterThan(290);
    // with and against the turn, from the same spot, for half a second
    const run = (sign: number) => {
      sim.hero.x = 400;
      sim.hero.y = 0;
      const y0 = sim.hero.y;
      for (let i = 0; i < 30; i++) step(sim, { mx: 0, my: sign * a.dir });
      return Math.abs(sim.hero.y - y0);
    };
    const withIt = run(1);
    const against = run(-1);
    expect(withIt).toBeGreaterThan(against * 3);
    expect(a.carried).toBeGreaterThan(50);
  });

  it('marks on the stone turn with it; the hopper chute stays where it is', () => {
    const { sim, f, a } = setup(2);
    const brain = f.ctx.brain!;
    while (brain.mode === 'intro') step(sim, still);
    for (let i = 0; i < 60; i++) step(sim, still);
    sim.hero.iframes = 1e9;
    brain.force('groove');
    while (!sim.hazards.some((z) => z.kind === HZ.groove)) step(sim, still);
    const g = sim.hazards.find((z) => z.kind === HZ.groove && Math.hypot(z.x, z.y) > 10)!;
    const g0 = Math.atan2(g.y, g.x);
    for (let i = 0; i < 40; i++) step(sim, still);
    const turned = Math.atan2(g.y, g.x) - g0;
    expect(turned).toBeCloseTo(G.W * a.dir * (40 / 60), 2);
    while (sim.hazards.length) step(sim, still);
    brain.force('chute');
    while (!sim.hazards.some((z) => z.kind === HZ.chute)) step(sim, still);
    const c = sim.hazards.find((z) => z.kind === HZ.chute)!;
    const cx = c.x;
    const cy = c.y;
    for (let i = 0; i < 40; i++) step(sim, still);
    expect(c.x).toBe(cx);
    expect(c.y).toBe(cy);
    // after the mark lands the lane burns for a while
    while (sim.hazards.some((z) => z.kind === HZ.chute)) step(sim, still);
    step(sim, still);
    expect(a.burnT).toBeGreaterThan(G.BURN - 0.2);
  });

  it('a flour sack leaves a cloud that rides the floor and hurts while you stand in it', () => {
    const { sim, f, a } = setup(4);
    const brain = f.ctx.brain!;
    while (brain.mode === 'intro') step(sim, still);
    brain.force('sack');
    while (!a.clouds.length && sim.time < 30) step(sim, still);
    expect(a.clouds.length).toBe(1);
    const cl = a.clouds[0];
    const c0 = Math.atan2(cl.y, cl.x);
    // stand in it (the hero rides the same floor as the cloud)
    sim.hero.x = cl.x;
    sim.hero.y = cl.y;
    sim.hero.iframes = 0;
    const before = sim.stats.damageTaken;
    for (let i = 0; i < 60; i++) step(sim, still);
    expect(Math.atan2(cl.y, cl.x) - c0).not.toBe(0);
    expect(sim.stats.takenBy['hz' + HZ.cloud] ?? 0).toBeGreaterThan(0);
    expect(sim.stats.damageTaken).toBeGreaterThan(before);
  });

  it('the lever reverses the stone after its announcement; the split turns the halves against each other and the seam throws (no damage)', () => {
    const { sim, f, a } = setup(5);
    const brain = f.ctx.brain!;
    const boss = f.ctx.boss!;
    boss.maxHp = 1e9;
    boss.hp = 0.5e9;
    while (brain.mode === 'intro') step(sim, still);
    for (let i = 0; i < 60; i++) step(sim, still);
    sim.hero.x = 0;
    sim.hero.y = 300;
    const dir0 = a.dir;
    brain.force('lever');
    while (brain.current?.id !== 'lever') step(sim, still);
    // announced, not yet reversed
    for (let i = 0; i < Math.floor((G.LEVER_WARN - 0.1) * 60); i++) step(sim, still);
    expect(a.dir).toBe(dir0);
    expect(a.leverT).toBeGreaterThan(0);
    for (let i = 0; i < 90; i++) step(sim, still);
    expect(a.dir).toBe(-dir0);
    expect(Math.sign(a.wOut)).toBe(-dir0);
    // split
    while (brain.mode === 'attack') step(sim, still);
    brain.force('split');
    while (a.splitT <= 0) step(sim, still);
    for (let i = 0; i < 60; i++) step(sim, still);
    expect(Math.sign(a.wIn)).toBe(-Math.sign(a.wOut));
    // walk across the seam: thrown, unhurt
    sim.hero.x = 0;
    sim.hero.y = G.SEAM - 30;
    sim.hero.iframes = 0;
    const taken = sim.stats.damageTaken;
    sim.hazards.length = 0;
    const thrown = a.throws;
    for (let i = 0; i < 20; i++) step(sim, { mx: 0, my: 1 });
    expect(a.throws).toBe(thrown + 1);
    expect(Math.hypot(a.kx, a.ky)).toBeGreaterThan(30);
    expect(sim.stats.damageTaken).toBe(taken);
    // the split ends and both halves turn one way again
    for (let i = 0; i < 60 * (G.SPLIT_T + 1); i++) step(sim, still);
    expect(a.splitT).toBe(0);
    expect(Math.sign(a.wIn)).toBe(Math.sign(a.wOut));
  });
});

describe('every pattern can be survived with movement alone', () => {
  for (const p of LEVEL.patterns) {
    it(`${p.name} (${p.id}), forced over and over, phase ${p.phases[0]}: no damage`, () => {
      const r = forceLoop(p.id, p.phases[0], 60);
      expect(r.n).toBeGreaterThanOrEqual(10);
      expect(r.taken, JSON.stringify(r.by)).toBe(0);
    });
  }
  it('grooves and sacks while the stone is split: no damage', () => {
    const { sim, f, a } = setup(8);
    const brain = f.ctx.brain!;
    const boss = f.ctx.boss!;
    boss.maxHp = 1e9;
    boss.hp = 0.5e9;
    const input: Input = { mx: 0, my: 0 };
    const order = ['split', 'groove', 'sack', 'groove', 'chute', 'sack'];
    let i = 0;
    let at = -1;
    while (sim.time < 70) {
      if (brain.log.length !== at) {
        brain.force(order[i++ % order.length]);
        at = brain.log.length + 1;
      }
      if (sim.tick % 2 === 0) dodge(sim, a, [0, 330], input);
      step(sim, input);
    }
    expect(brain.log.filter((x) => x === 'split').length).toBeGreaterThanOrEqual(3);
    expect(sim.stats.damageTaken, JSON.stringify(sim.stats.takenBy)).toBe(0);
  });
});

describe('a whole fight', () => {
  const results: { seed: number; starter: string; t: number; won: boolean; hp: number; p2: number }[] = [];
  const cases: [number, SkillId][] = [
    [11, 'storm'],
    [13, 'wick'],
    [14, 'storm'],
    [16, 'wick'],
  ];
  for (const [seed, starter] of cases) {
    it(`an ordinary build (${starter}, seed ${seed}) beats Grist inside the target time, seeing both phases and every pattern`, () => {
      const r = botFight(seed, starter);
      results.push({ seed, starter, t: Math.round(r.t), won: r.won, hp: Math.round(r.hp), p2: Math.round(r.p2At) });
      expect(r.won, `t=${r.t} hp=${r.hp}`).toBe(true);
      expect(r.p2At).toBeGreaterThan(0);
      for (const p of LEVEL.patterns) expect(r.log, p.id).toContain(p.id);
      // phase 1 opens with its rhythm exactly
      expect(r.log.slice(0, 4)).toEqual(LEVEL.spec.rhythm![0]);
      // phase 2 opens with the lever
      const i2 = r.log.indexOf('lever');
      expect(r.log.slice(i2, i2 + 5)).toEqual(LEVEL.spec.rhythm![1]);
      expect(r.t).toBeGreaterThanOrEqual(LEVEL.targetTime[0]);
      expect(r.t).toBeLessThanOrEqual(LEVEL.targetTime[1]);
    }, 60000);
  }
  it('is deterministic', () => {
    const a = botFight(21, 'moths', 90);
    const b = botFight(21, 'moths', 90);
    expect(a.log).toEqual(b.log);
    expect(a.sim.hero.x).toBe(b.sim.hero.x);
    expect(a.f.ctx.boss?.hp).toBe(b.f.ctx.boss?.hp);
    expect(a.a.angOut).toBe(b.a.angOut);
  }, 60000);
  it('every warning is at least 0.8 s (measured)', () => {
    // make sure every kind has been seen at least once
    for (const p of LEVEL.patterns) forceLoop(p.id, p.phases[0], 12, 9);
    const kinds = LEVEL.patterns.flatMap((p) => p.hz);
    for (const k of kinds) {
      expect(WARN[k], String(k)).toBeDefined();
      expect(WARN[k]).toBeGreaterThanOrEqual(0.8);
    }
    process.stderr.write('\n[grist] warnings ' + JSON.stringify(WARN) + ' fights ' + JSON.stringify(results) + '\n');
  }, 60000);
});

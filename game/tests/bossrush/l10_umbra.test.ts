// Level 10 of The Ten Wards: Umbra, the Wick Unmade (Node, headless).
import { describe, expect, it } from 'vitest';
import { fightBehave, fightDamageMod, fightDeath, fightLate, fightMoveHero, startFight, walkInArena, type Fight } from '../../src/modes/bossrush/fight';
import { LEVEL } from '../../src/modes/bossrush/levels/l10_umbra';
import { BEAM, BOSS, HZ, LAMP, LIGHTS, RING } from '../../src/modes/bossrush/levels/l10_umbra/data';
import { leadsInto, nearestLead, type UmbraArena } from '../../src/modes/bossrush/levels/l10_umbra/sim';
import { botInput } from '../../src/sim/bot';
import { registerRules } from '../../src/sim/mode';
import { HERO_R, Sim, distToSegment } from '../../src/sim/sim';
import type { Hazard, Input } from '../../src/sim/types';

const MODE = 'test-br-umbra';
/** The mode's rebalance of the shared powers (design table), applied here as the mode will. */
const REBAL: Record<string, number> = { storm: 1.15, moths: 1.35, wick: 1, lance: 1.2, glaive: 1.25, wisps: 1.2 };

const fightOf = (sim: Sim): Fight | null => sim.ms as Fight | null;

registerRules({
  id: MODE,
  actives: ['storm', 'moths', 'wick', 'wisps', 'lance', 'glaive'],
  starters: ['storm', 'moths', 'wick'],
  passives: ['bright', 'quick', 'wide', 'fleet', 'hearth'],
  init: () => ({
    pacer: { update() {}, hpMul: () => 1 },
    moveHero(sim, mx, my, ml, dt) {
      const f = fightOf(sim);
      if (f) fightMoveHero(f, sim, mx, my, ml, dt);
      else walkInArena(sim, 600, mx, my, dt);
    },
    behave(sim, e, dt, dx, dy, d, frozen) {
      const f = fightOf(sim);
      return f ? fightBehave(f, sim, e, dt, dx, dy, d, frozen) : 0;
    },
    late(sim, dt) {
      const f = fightOf(sim);
      if (f) fightLate(f, sim, dt);
    },
    damageMod(sim, e, amount, src) {
      const f = fightOf(sim);
      const a = amount * (REBAL[src] ?? 1);
      return f ? fightDamageMod(f, sim, e, a, src) : a;
    },
    onEnemyDeath(sim, e) {
      const f = fightOf(sim);
      if (f && fightDeath(f, sim, e)) sim.onBossDown(e);
    },
    botScore(sim, px, py) {
      const f = fightOf(sim);
      return f?.level.arena.botScore ? f.level.arena.botScore(f.ctx, px, py) : 0;
    },
  }),
});

function newFight(seed: number, starter = 'storm'): { sim: Sim; f: Fight } {
  const sim = new Sim({ mode: MODE, seed });
  sim.chooseStarter(starter);
  const f = startFight(sim, LEVEL);
  sim.ms = f;
  sim.resumeGrace = 0;
  return { sim, f };
}

const A = (f: Fight): UmbraArena => f.ctx.a as UmbraArena;
const DT = 1 / 60;

/** Puts the boss in a phase by its health and lets the transformation finish. */
function toPhase(sim: Sim, f: Fight, p: number): void {
  const e = f.ctx.boss!;
  const fr = [1, 0.74, 0.49, 0.24][p - 1];
  // past the entrance first
  while (f.ctx.brain!.mode === 'intro') sim.step(DT, { mx: 0, my: 0 });
  e.hp = e.maxHp * fr;
  for (let i = 0; i < 60 * 6 && f.ctx.brain!.phase < p; i++) sim.step(DT, { mx: 0, my: 0 });
}

// --------------------------------------------------------------- the dodger

/** Would a hero at (x, y) be struck by this mark when it lands? */
function struck(a: UmbraArena, z: Hazard, x: number, y: number, pad: number): boolean {
  if (z.kind === HZ.lightsOut) return nearestLead(a, x, y)[1] > LIGHTS.pinR - pad;
  if (z.dmg <= 0) return false;
  if (z.shape === 'circle') return Math.hypot(x - z.x, y - z.y) < z.r + HERO_R * 0.6 + pad;
  if (z.shape === 'line') return distToSegment(x, y, z.x, z.y, z.x2, z.y2) < z.r + HERO_R * 0.6 + pad;
  return Math.abs(Math.hypot(x - z.x, y - z.y) - z.r) < z.ringW / 2 + HERO_R * 0.6 + pad;
}

const DIRS = 24;
const HOLD = [0.12, 0.3, 0.6, 1.0, 1.6, 2.6];
/**
 * A player that only moves: it tries "walk this way for a while, then stand"
 * for 24 headings and several durations, and takes the plan that no mark
 * will land on (soonest marks count most), keeping clear of the shadow.
 */
function dodge(sim: Sim, f: Fight, out: Input, prev: Input): Input {
  const a = A(f);
  const h = sim.hero;
  const e = f.ctx.boss;
  const lim = a.floorR - HERO_R - 4;
  let best = -Infinity;
  let bx = 0;
  let by = 0;
  const pos = (dx: number, dy: number, hold: number, t: number): [number, number] => {
    const s = Math.min(t, hold) * h.speed;
    let x = h.x + dx * s;
    let y = h.y + dy * s;
    const d = Math.hypot(x, y);
    if (d > lim) {
      x *= lim / d;
      y *= lim / d;
    }
    return [x, y];
  };
  for (let k = 0; k <= DIRS; k++) {
    const dx = k === DIRS ? 0 : Math.cos((k / DIRS) * Math.PI * 2);
    const dy = k === DIRS ? 0 : Math.sin((k / DIRS) * Math.PI * 2);
    for (const hold of k === DIRS ? [0] : HOLD) {
      let sc = 0;
      for (const z of sim.hazards) {
        const tau = Math.max(0, z.warn - z.t);
        const [x, y] = pos(dx, dy, hold, tau);
        if (struck(a, z, x, y, 6)) sc -= 1000 / (tau + 0.25);
        // walking through a mark that lands mid-way is just as bad
        const [mx, my] = pos(dx, dy, hold, tau + 0.08);
        if (struck(a, z, mx, my, 6)) sc -= 300 / (tau + 0.25);
      }
      if (e && e.dmg > 0) {
        for (const t of [0.1, 0.25, 0.5, 0.9]) {
          const [x, y] = pos(dx, dy, hold, t);
          // the shadow follows (mirror or stalk): judge by both where it is and where the mirror puts it
          const d1 = Math.hypot(x - e.x, y - e.y);
          const d2 = a.phase === 1 || a.phase === 4 ? Math.hypot(x + x, y + y) : 999;
          const d = Math.min(d1 + (a.phase === 2 ? -t * 116 : 0), d2);
          if (d < e.r + HERO_R + 40) sc -= (e.r + HERO_R + 40 - d) * 12;
        }
      }
      const [ex, ey] = pos(dx, dy, hold, 3);
      // stay off the rim, and near the place opposite a lit lamp when the light is low
      sc -= Math.max(0, Math.hypot(ex, ey) - (a.floorR - 80)) * 2;
      if (a.phase >= 4) {
        let bd = Infinity;
        for (const l of a.lamps) if (l.lit) bd = Math.min(bd, Math.hypot(ex + l.x, ey + l.y));
        if (bd < Infinity) sc -= bd * 0.05;
      }
      sc += (dx * prev.mx + dy * prev.my) * 3 + hold * 0.5;
      if (sc > best) {
        best = sc;
        bx = dx;
        by = dy;
      }
    }
  }
  out.mx = bx;
  out.my = by;
  return out;
}

/** Runs the fight with the dodger for `sec` seconds. `each` runs every step (keeping the boss in place, etc.). */
function runDodger(sim: Sim, f: Fight, sec: number, each?: () => void): void {
  const inp: Input = { mx: 0, my: 0 };
  const prev: Input = { mx: 0, my: 0 };
  for (let i = 0; i < sec * 60 && sim.phase === 'playing'; i++) {
    if (i % 3 === 0) {
      dodge(sim, f, inp, prev);
      prev.mx = inp.mx;
      prev.my = inp.my;
    }
    sim.step(DT, inp);
    sim.events.length = 0;
    each?.();
  }
}

// ------------------------------------------------------------------ the tests

describe('Umbra, the Wick Unmade (level 10)', () => {
  it('is a four-phase boss with eight distinct patterns and a rhythm for every phase', () => {
    expect(LEVEL.level).toBe(10);
    expect(LEVEL.id).toBe('umbra');
    expect(LEVEL.spec.phases.length + 1).toBe(4);
    expect(LEVEL.spec.intro).toBeLessThanOrEqual(3.5);
    expect(LEVEL.spec.rhythm!.length).toBe(4);
    expect(LEVEL.patterns.length).toBeGreaterThanOrEqual(7);
    for (const p of LEVEL.patterns) for (const k of p.hz) expect(k >= 1000 && k < 1100).toBe(true);
    const ids = new Set(LEVEL.spec.attacks.map((x) => x.id));
    for (const ph of LEVEL.spec.rhythm!) for (const id of ph) expect(ids.has(id), id).toBe(true);
    expect(LEVEL.trophy.id).toBe('lastward');
    expect(LEVEL.targetTime).toEqual([240, 300]);
    expect(BOSS.designHp).toBe(30000);
    expect(LEVEL.enemy.hp).toBe(BOSS.hp);
  });

  it('Mirrorstep: in phase 1 it stands at Wick mirrored through the centre', () => {
    const { sim, f } = newFight(3);
    while (f.ctx.brain!.mode === 'intro') sim.step(DT, { mx: 0, my: 0 });
    const e = f.ctx.boss!;
    // walk a slow arc and let the shadow follow
    for (let i = 0; i < 60 * 4; i++) {
      const t = i / 60;
      sim.step(DT, { mx: Math.cos(t), my: -Math.abs(Math.sin(t)) * 0.4 });
      e.hp = e.maxHp; // stay in phase 1
    }
    const h = sim.hero;
    // stand still: it settles exactly on the mirror point
    for (let i = 0; i < 60 * 2; i++) {
      sim.step(DT, { mx: 0, my: 0 });
      e.hp = e.maxHp;
    }
    if (f.ctx.brain!.current?.id === 'beam') for (let i = 0; i < 90; i++) sim.step(DT, { mx: 0, my: 0 });
    expect(Math.hypot(e.x + h.x, e.y + h.y)).toBeLessThan(6);
    // and it lags a little when Wick moves, so it reads as following
    const before = Math.hypot(e.x + h.x, e.y + h.y);
    sim.step(DT, { mx: 1, my: 0 });
    sim.step(DT, { mx: 1, my: 0 });
    expect(Math.hypot(e.x + h.x, e.y + h.y)).toBeGreaterThan(before);
  });

  it('reaches all four phases deterministically and every pattern occurs; the arena transforms each phase', () => {
    const run = (seed: number) => {
      const { sim, f } = newFight(seed);
      const e = f.ctx.boss!;
      const a = A(f);
      const seen: Record<number, string> = {};
      const inp: Input = { mx: 0, my: 0 };
      // a steady drain on the boss: about a minute per phase
      for (let i = 0; i < 60 * 400 && !f.won && sim.phase === 'playing'; i++) {
        if (i % 4 === 0) botInput(sim, inp);
        sim.step(DT, inp);
        sim.events.length = 0;
        sim.hero.hp = sim.hero.maxHp;
        if (f.ctx.boss && f.ctx.brain!.mode !== 'intro') e.hp -= e.maxHp / (60 * 250);
        const ph = f.ctx.brain?.phase ?? 0;
        if (!seen[ph]) seen[ph] = `${a.floorR.toFixed(0)}|${a.lamps.filter((l) => l.lit).length}|${a.doorsUp.toFixed(1)}`;
        if (e.hp <= 0 && !f.won) sim.damage(e, 1, 'storm');
      }
      return { sim, f, seen, log: f.ctx.brain!.log.join(',') };
    };
    const r1 = run(11);
    const r2 = run(11);
    expect(r1.log).toBe(r2.log);
    expect(r1.sim.hero.x).toBe(r2.sim.hero.x);
    expect(r1.f.won).toBe(true);
    const log = new Set(r1.f.ctx.brain!.log);
    for (const p of LEVEL.patterns) expect(log.has(p.id), p.id).toBe(true);
    expect(Object.keys(r1.seen).length).toBe(4);
    // P2 put the lamps out, P3 raised the doors, P4 cracked the floor down to the ring
    expect(A(r1.f).doorsUp).toBe(1);
    expect(A(r1.f).floorR).toBeCloseTo(RING.r, 0);
    expect(A(r1.f).loCount).toBeGreaterThanOrEqual(2);
    // the automated player knows how to break it
    expect(A(r1.f).pinned).toBe(A(r1.f).loCount);
    // follows its rhythm: phase 1 opens with mirror, beam
    expect(r1.f.ctx.brain!.log.slice(0, 2)).toEqual(['mirror', 'beam']);
  });

  it('every mark warns at least 0.7 s (measured), Lights Out at least 2.5 s', () => {
    const minWarn: Record<number, number> = {};
    const seenIds = new Set<number>();
    for (const seed of [5, 6]) {
      const { sim, f } = newFight(seed);
      const e = f.ctx.boss!;
      const inp: Input = { mx: 0, my: 0 };
      for (let i = 0; i < 60 * 400 && !f.won && sim.phase === 'playing'; i++) {
        if (i % 4 === 0) botInput(sim, inp);
        sim.step(DT, inp);
        sim.events.length = 0;
        sim.hero.hp = sim.hero.maxHp;
        for (const z of sim.hazards) {
          if (seenIds.has(z.id)) continue;
          seenIds.add(z.id);
          minWarn[z.kind] = Math.min(minWarn[z.kind] ?? 99, z.warn - z.t + DT);
        }
        if (f.ctx.boss && f.ctx.brain!.mode !== 'intro') e.hp -= e.maxHp / (60 * 250);
        if (e.hp <= 0 && !f.won) sim.damage(e, 1, 'storm');
      }
    }
    const kinds = LEVEL.patterns.flatMap((p) => p.hz);
    for (const k of kinds) {
      expect(minWarn[k], `kind ${k}`).toBeDefined();
      expect(minWarn[k], `kind ${k}`).toBeGreaterThanOrEqual(0.7);
    }
    expect(minWarn[HZ.lightsOut]).toBeGreaterThanOrEqual(2.5);
    const names: Record<number, string> = {};
    for (const p of LEVEL.patterns) for (const k of p.hz) names[k] = p.name;
    process.stderr.write('umbra warnings ' + JSON.stringify(Object.fromEntries(Object.entries(minWarn).map(([k, v]) => [k + ' ' + (names[+k] ?? ''), +v.toFixed(3)]))) + '\n');
  });

  const DODGE: [string, number][] = [
    ['mirror', 1],
    ['beam', 1],
    ['trail', 1],
    ['stalk', 2],
    ['snuff', 2],
    ['grasp', 2],
    ['beam', 2],
    ['trail', 2],
    ['doors', 3],
    ['grasp', 3],
    ['snuff', 3],
    ['trail', 3],
    ['lightsout', 4],
    ['mirror', 4],
    ['grasp', 4],
    ['beam', 4],
    ['doors', 4],
  ];
  for (const [id, phase] of DODGE) {
    it(`a player who only moves takes no damage from ${id} (phase ${phase}), forced again and again`, () => {
      for (const seed of [1, 2, 3]) {
        const { sim, f } = newFight(seed);
        // no powers: nothing but feet
        sim.hero.skills.length = 0;
        toPhase(sim, f, phase);
        const e = f.ctx.boss!;
        const hp = e.hp;
        const a = A(f);
        // let the transformation settle (phase 4 floor), and light lamps as a player would
        if (phase >= 2) for (const l of a.lamps.slice(0, seed % 2 ? 2 : 1)) l.lit = true;
        runDodger(sim, f, 4.5, () => (e.hp = hp));
        const taken0 = sim.stats.damageTaken;
        const brain = f.ctx.brain!;
        const n = id === 'lightsout' ? 3 : 6;
        let count = brain.log.filter((x) => x === id).length;
        const want = count + n;
        let guard = 0;
        while (count < want && guard++ < 40) {
          if (id === 'lightsout') a.lastLO = -999;
          brain.force(id);
          runDodger(sim, f, id === 'lightsout' ? 4 : 3.2, () => (e.hp = hp));
          count = brain.log.filter((x) => x === id).length;
        }
        runDodger(sim, f, 3, () => (e.hp = hp));
        expect(count, `${id} seed ${seed}`).toBeGreaterThanOrEqual(want);
        expect(sim.stats.damageTaken - taken0, `${id} p${phase} seed ${seed}: ${JSON.stringify(sim.stats.takenBy)}`).toBe(0);
      }
    });
  }

  /** A fight in phase 4 with the floor settled, about to begin a Lights Out with Wick at (x, y) and these lamps lit. */
  function lightsOutAt(sim: Sim, f: Fight, x: number, y: number, lit: number[]): void {
    const a = A(f);
    const e = f.ctx.boss!;
    const idle: Input = { mx: 0, my: 0 };
    sim.hazards.length = 0;
    a.pin = 0;
    e.hp = e.maxHp * 0.2;
    f.ctx.brain!.interrupt(0);
    a.lastLO = -999;
    a.loQueued = false;
    for (let i = 0; i < 60 * 10 && a.lightsOut < 0; i++) {
      sim.hero.x = x;
      sim.hero.y = y;
      sim.hero.hp = sim.hero.maxHp;
      sim.hero.iframes = 0;
      a.lamps.forEach((l, k) => {
        l.lit = lit.includes(k);
        l.prog = 0;
      });
      sim.step(DT, idle);
    }
    expect(a.lightsOut).toBeGreaterThanOrEqual(0);
  }
  const settled = (seed: number): { sim: Sim; f: Fight } => {
    const { sim, f } = newFight(seed);
    sim.hero.skills.length = 0;
    toPhase(sim, f, 4);
    for (let i = 0; i < 60 * 9; i++) {
      sim.hero.hp = sim.hero.maxHp;
      sim.step(DT, { mx: 0, my: 0 });
    }
    return { sim, f };
  };
  const loDamage = (sim: Sim): number => sim.stats.takenBy['hz' + HZ.lightsOut] ?? 0;

  it('Lights Out: led into a lit lamp, Umbra is caught, held and open; anywhere else, the wave strikes', () => {
    const { sim, f } = settled(9);
    const a = A(f);
    const e = f.ctx.boss!;
    const l = a.lamps[0];
    const u = 1 / Math.hypot(l.x, l.y);
    // [where Wick stands, caught?]: opposite the lit lamp; in the lit lamp itself; just inside and just outside the drawn ring
    const cases: [number, number, boolean][] = [
      [-l.x, -l.y, true],
      [l.x, l.y, false],
      [-l.x + l.y * u * (LIGHTS.pinR - 0.5), -l.y - l.x * u * (LIGHTS.pinR - 0.5), true],
      [-l.x + l.y * u * (LIGHTS.pinR + 0.5), -l.y - l.x * u * (LIGHTS.pinR + 0.5), false],
    ];
    for (const [x, y, caught] of cases) {
      lightsOutAt(sim, f, x, y, [0]);
      const before = loDamage(sim);
      const pins = a.pinned;
      while (a.lightsOut >= 0) {
        // hold the lamps as they are: only the place is being tested
        a.lamps.forEach((q, k) => (q.lit = k === 0));
        sim.step(DT, { mx: 0, my: 0 });
        // what is drawn is what is tested: it stands exactly opposite Wick all the way
        expect(Math.hypot(e.x + sim.hero.x, e.y + sim.hero.y)).toBeLessThan(0.01);
      }
      expect(a.pinned - pins, `${x.toFixed(0)},${y.toFixed(0)}`).toBe(caught ? 1 : 0);
      expect(loDamage(sim) > before, `${x.toFixed(0)},${y.toFixed(0)}`).toBe(!caught);
      if (!caught) continue;
      expect(a.pin).toBeGreaterThan(2);
      expect(e.armor).toBe(LIGHTS.open);
      expect(e.dmg).toBe(0);
      const at = [e.x, e.y];
      const log = f.ctx.brain!.log.length;
      while (a.pin > 0) sim.step(DT, { mx: 1, my: 0 });
      expect([e.x, e.y]).toEqual(at);
      expect(f.ctx.brain!.log.length).toBe(log);
      expect(l.lit).toBe(false);
      sim.step(DT, { mx: 0, my: 0 });
      expect(e.armor).toBe(1);
    }
  });

  it('Lights Out can always be solved by walking straight, from anywhere and with any lamps lit or none', () => {
    const { sim, f } = settled(10);
    const a = A(f);
    let slowest = 0;
    const from = loDamage(sim);
    for (const lit of [[], [0], [1, 2], [3]])
      for (let k = 0; k < 8; k++)
        for (const r of [0, 150, RING.r - HERO_R]) {
          const an = 0.2 + (k / 8) * Math.PI * 2;
          lightsOutAt(sim, f, Math.cos(an) * r, Math.sin(an) * r, lit);
          expect(a.lamps.some((l) => l.lit)).toBe(true);
          const h = sim.hero;
          const [i] = nearestLead(a, h.x, h.y);
          const gx = -a.lamps[i].x;
          const gy = -a.lamps[i].y;
          let done = -1;
          while (a.lightsOut >= 0) {
            const d = Math.hypot(gx - h.x, gy - h.y);
            if (done < 0 && leadsInto(a, h.x, h.y) >= 0) done = a.lightsOut;
            sim.step(DT, d > 4 ? { mx: (gx - h.x) / d, my: (gy - h.y) / d } : { mx: 0, my: 0 });
          }
          expect(done).toBeGreaterThanOrEqual(0);
          slowest = Math.max(slowest, done);
        }
    expect(loDamage(sim)).toBe(from);
    // at least a second to see it, decide and turn round
    process.stderr.write(`umbra lights out: slowest straight walk ${slowest.toFixed(2)} s of ${LIGHTS.warn}\n`);
    expect(slowest).toBeLessThan(LIGHTS.warn - 1);
  });

  it('the first Lights Out, while the floor is still falling, can be solved from the old rim', () => {
    for (let k = 0; k < 8; k++) {
      const { sim, f } = newFight(40 + k);
      sim.hero.skills.length = 0;
      toPhase(sim, f, 4);
      const a = A(f);
      const h = sim.hero;
      h.x = Math.cos(k * 0.785) * 620;
      h.y = Math.sin(k * 0.785) * 620;
      sim.hazards.length = 0;
      let at = -1;
      for (let i = 0; i < 60 * 9 && a.loCount + (a.lightsOut >= 0 ? 0 : 1) < 2; i++) {
        if (at < 0 && a.lightsOut >= 0) at = a.phaseT;
        const [q] = nearestLead(a, h.x, h.y);
        const gx = q >= 0 ? -a.lamps[q].x : h.x;
        const gy = q >= 0 ? -a.lamps[q].y : h.y;
        const d = Math.hypot(gx - h.x, gy - h.y);
        sim.step(DT, a.lightsOut >= 0 && d > 4 ? { mx: (gx - h.x) / d, my: (gy - h.y) / d } : { mx: 0, my: 0 });
      }
      expect(a.pinned, `rim ${k}`).toBe(1);
      expect(loDamage(sim)).toBe(0);
    }
  });

  it('the Ten Doors: no spot is safe to stand on through a volley, the middle least of all', () => {
    for (const phase of [3, 4]) {
      const { sim, f } = newFight(12);
      sim.hero.skills.length = 0;
      toPhase(sim, f, phase);
      for (let i = 0; i < 60 * 9; i++) {
        sim.hero.hp = sim.hero.maxHp;
        sim.step(DT, { mx: 0, my: 0 });
      }
      const a = A(f);
      const h = sim.hero;
      const e = f.ctx.boss!;
      const key = 'hz' + HZ.door;
      for (let r = 0; r < a.floorR - HERO_R; r += 58) {
        const n = Math.max(1, Math.round(r / 24));
        for (let k = 0; k < n; k++) {
          const x = Math.cos((k / n) * Math.PI * 2 + r) * r;
          const y = Math.sin((k / n) * Math.PI * 2 + r) * r;
          sim.hazards.length = 0;
          f.ctx.brain!.interrupt(0);
          f.ctx.brain!.force('doors');
          a.lastLO = a.t;
          const before = sim.stats.takenBy[key] ?? 0;
          for (let i = 0; i < 60 * 3 && (sim.stats.takenBy[key] ?? 0) === before; i++) {
            h.x = x;
            h.y = y;
            h.hp = h.maxHp;
            h.iframes = 0;
            e.hp = e.maxHp * (phase === 3 ? 0.49 : 0.24);
            sim.step(DT, { mx: 0, my: 0 });
            sim.events.length = 0;
          }
          expect((sim.stats.takenBy[key] ?? 0) - before, `phase ${phase} at ${x.toFixed(0)},${y.toFixed(0)}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('the Ten Doors: from anywhere on the floor, a volley leaves a way out on foot', () => {
    for (const phase of [3, 4]) {
      const { sim, f } = newFight(13);
      sim.hero.skills.length = 0;
      toPhase(sim, f, phase);
      const e = f.ctx.boss!;
      const hp = e.hp;
      runDodger(sim, f, 7, () => (e.hp = hp));
      const a = A(f);
      const key = 'hz' + HZ.door;
      for (const r of [0, 0.35, 0.7, 0.97])
        for (let k = 0; k < (r ? 6 : 1); k++) {
          sim.hazards.length = 0;
          a.lastLO = a.t;
          sim.hero.x = Math.cos(k * 1.047 + r) * r * (a.floorR - HERO_R);
          sim.hero.y = Math.sin(k * 1.047 + r) * r * (a.floorR - HERO_R);
          f.ctx.brain!.interrupt(0);
          f.ctx.brain!.force('doors');
          runDodger(sim, f, 3, () => (e.hp = hp));
          expect(sim.stats.takenBy[key] ?? 0, `phase ${phase} r ${r} k ${k}`).toBe(0);
        }
    }
  });

  it('marks wait until the phase banner has gone (2 s) in phases 3 and 4', () => {
    for (const p of [3, 4]) {
      const { sim, f } = newFight(15);
      toPhase(sim, f, p);
      const a = A(f);
      const old = new Set(sim.hazards.map((z) => z.id));
      while (!sim.hazards.some((z) => !old.has(z.id))) sim.step(DT, { mx: 0, my: 0 });
      expect(a.phaseT).toBeGreaterThanOrEqual(2);
    }
  });

  it('a blink onto Wick does not hurt him: its touch is harmless for 0.6 s after', () => {
    const { sim, f } = settled(16);
    const a = A(f);
    const h = sim.hero;
    const e = f.ctx.boss!;
    a.lamps.forEach((l) => (l.lit = false));
    const touched = (): number => sim.stats.takenBy['umbra'] ?? 0;
    for (const id of ['mirror', 'grasp', 'beam']) {
      sim.hazards.length = 0;
      e.x = 200;
      e.y = 0;
      f.ctx.brain!.interrupt(0);
      f.ctx.brain!.force(id);
      a.lastLO = a.t;
      const n = f.ctx.brain!.log.length;
      // Wick at the very centre: his mirrored place is his own
      while (f.ctx.brain!.log.length === n) {
        h.x = h.y = 0;
        h.iframes = 0;
        e.x = 200;
        sim.step(DT, { mx: 0, my: 0 });
      }
      expect(Math.hypot(e.x - h.x, e.y - h.y), id).toBeLessThan(5);
      const before = touched();
      for (let i = 0; i < 34; i++) {
        h.iframes = 0;
        sim.step(DT, { mx: 0, my: 0 });
        expect(touched(), `${id} step ${i}`).toBe(before);
      }
      // and it is real again afterwards (the twin mirror marks blink twice)
      for (let i = 0; i < (id === 'mirror' ? 48 : 12); i++) sim.step(DT, { mx: 0, my: 0 });
      expect(e.dmg).toBeGreaterThan(0);
    }
  });

  it('the shadow beam cuts both ways, and all of it is marked', () => {
    const { sim, f } = newFight(17);
    while (!sim.hazards.some((z) => z.kind === HZ.beam)) {
      sim.hero.hp = sim.hero.maxHp;
      sim.step(DT, { mx: 0, my: 0 });
    }
    const two = sim.hazards.filter((z) => z.kind === HZ.beam);
    expect(two.length).toBe(2);
    const e = f.ctx.boss!;
    const [p, q] = two.map((z) => [z.x2 - e.x, z.y2 - e.y]);
    expect(p[0] * q[0] + p[1] * q[1]).toBeLessThan(-(600 ** 2));
    expect(Math.abs(p[0] * q[1] - p[1] * q[0])).toBeLessThan(1e-3 * 600 ** 2);
    for (const z of two) expect(z.warn).toBe(BEAM.warn);
  });

  it('standing by an unlit lamp for a second relights it, and Umbra will not enter a lit lamp', () => {
    const { sim, f } = newFight(4);
    toPhase(sim, f, 2);
    const a = A(f);
    expect(a.lamps.every((l) => !l.lit)).toBe(true);
    const l = a.lamps[0];
    sim.hero.x = l.x;
    sim.hero.y = l.y + 20;
    for (let i = 0; i < 70; i++) sim.step(DT, { mx: 0, my: 0 });
    expect(l.lit).toBe(true);
    expect(a.relit).toBe(1);
    const e = f.ctx.boss!;
    for (let i = 0; i < 60 * 5; i++) {
      sim.step(DT, { mx: 0, my: 0 });
      sim.hero.hp = sim.hero.maxHp;
      e.hp = e.maxHp * 0.7;
      expect(Math.hypot(e.x - l.x, e.y - l.y)).toBeGreaterThanOrEqual(LAMP.keep - 0.5);
    }
  });

  it('an ordinary late-run build, played by the bot, beats Umbra inside the target time', () => {
    const times: number[] = [];
    for (const seed of [21, 22, 23, 24]) {
      const { sim, f } = newFight(seed);
      // level ~26: Stormcall evolved, Moonglaive and Wisps at tier 5, Sunlance tier 3
      const st = sim.skill('storm')!;
      st.tier = 5;
      st.evolved = true;
      sim.addSkill('glaive').tier = 5;
      sim.addSkill('wisps').tier = 5;
      sim.addSkill('lance').tier = 3;
      sim.hero.passives = { quick: 3, bright: 3, wide: 2, hearth: 2 };
      sim.hero.level = 26;
      sim.recomputeMods();
      sim.hero.hp = sim.hero.maxHp;
      const inp: Input = { mx: 0, my: 0 };
      for (let i = 0; i < 60 * 420 && sim.phase === 'playing' && !f.won; i++) {
        if (i % 4 === 0) botInput(sim, inp);
        sim.step(DT, inp);
        sim.events.length = 0;
      }
      expect(f.won, `seed ${seed}: phase ${sim.phase} t ${f.t.toFixed(0)} hp ${sim.hero.hp.toFixed(0)} boss ${(f.ctx.boss?.hp ?? 0).toFixed(0)} taken ${JSON.stringify(sim.stats.takenBy)}`).toBe(true);
      times.push(f.t);
    }
    process.stderr.write('umbra bot times ' + times.map((t) => t.toFixed(1)).join(' ') + '\n');
    for (const t of times) {
      expect(t).toBeGreaterThanOrEqual(LEVEL.targetTime[0] * 0.85);
      expect(t).toBeLessThanOrEqual(LEVEL.targetTime[1] * 1.1);
    }
  });
});

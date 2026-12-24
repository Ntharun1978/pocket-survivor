// Level 2 of The Ten Wards: the Tallow Abbess (Node).
import { describe, expect, it } from 'vitest';
import { fightBehave, fightDamageMod, fightDeath, fightLate, fightMoveHero, startFight, type Fight } from '../../src/modes/bossrush/fight';
import { LEVEL } from '../../src/modes/bossrush/levels/l02_abbess';
import { AB, BOSS_KIND, CANDLE_KIND, HZ, inPew, pushOutOfPews, SCONCES, WAX_SRC } from '../../src/modes/bossrush/levels/l02_abbess/data';
import { arenaOf, candles, dripSeam, waxAt } from '../../src/modes/bossrush/levels/l02_abbess/sim';
import { botInput, greedyPolicy } from '../../src/sim/bot';
import { registerRules } from '../../src/sim/mode';
import { distToSegment, HERO_R, Sim } from '../../src/sim/sim';
import type { Input } from '../../src/sim/types';

const MODE = 'test-br-abbess';
/** The Boss Rush rebalance by damage source, as the design table gives it (the shell owns the real one). */
const REBALANCE: Record<string, number> = { storm: 1.15, moths: 1.35, wick: 1, lance: 1.2, glaive: 1.25, wisps: 1.2 };
const FIGHTS = new WeakMap<Sim, Fight>();

registerRules({
  id: MODE,
  actives: ['storm', 'moths', 'wick', 'lance', 'glaive', 'wisps'],
  starters: ['storm', 'moths', 'wick'],
  passives: ['bright', 'quick', 'wide', 'fleet', 'hearth'],
  init: () => ({
    pacer: { update() {}, hpMul: () => 1 },
    moveHero(sim, mx, my, ml, dt) {
      const f = FIGHTS.get(sim);
      if (f) fightMoveHero(f, sim, mx, my, ml, dt);
    },
    behave(sim, e, dt, dx, dy, d, frozen) {
      const f = FIGHTS.get(sim);
      return f ? fightBehave(f, sim, e, dt, dx, dy, d, frozen) : 0;
    },
    onEnemyDeath(sim, e) {
      const f = FIGHTS.get(sim);
      if (f && fightDeath(f, sim, e)) sim.onBossDown(e);
    },
    late(sim, dt) {
      const f = FIGHTS.get(sim);
      if (f) fightLate(f, sim, dt);
    },
    damageMod(sim, e, amount, src) {
      const f = FIGHTS.get(sim);
      // the mode's rebalance by source (docs/BOSS_RUSH_DESIGN.md, card pool)
      const mul = REBALANCE[src] ?? 1;
      amount *= src === 'moths' && !e.boss ? 1 : mul;
      return f ? fightDamageMod(f, sim, e, amount, src) : amount;
    },
    botScore(sim, px, py) {
      const f = FIGHTS.get(sim);
      return f?.level.arena.botScore ? f.level.arena.botScore(f.ctx, px, py) : 0;
    },
  }),
});

const DT = 1 / 60;

function setup(seed: number, starter = 'storm', hpMul = 1): { sim: Sim; f: Fight } {
  const sim = new Sim({ mode: MODE, seed });
  sim.chooseStarter(starter);
  const f = startFight(sim, LEVEL, hpMul);
  FIGHTS.set(sim, f);
  return { sim, f };
}

/** Wick's path walking straight along (dx, dy): a point every STEP seconds, with the chapel's walls and pews. */
const STEP = 0.05;
const HORIZON = 1.3;
function path(sim: Sim, dx: number, dy: number): { x: number; y: number }[] {
  const h = sim.hero;
  const p = { x: h.x, y: h.y };
  const out = [{ x: p.x, y: p.y }];
  for (let t = STEP; t <= HORIZON + 1e-6; t += STEP) {
    const slow = waxAt(sim, p.x, p.y, HERO_R * 0.6) ? AB.waxSlow : 1;
    p.x += dx * h.speed * slow * STEP;
    p.y += dy * h.speed * slow * STEP;
    const d = Math.hypot(p.x, p.y);
    const lim = AB.arenaR - HERO_R;
    if (d > lim) {
      p.x *= lim / d;
      p.y *= lim / d;
    }
    pushOutOfPews(p, HERO_R);
    out.push({ x: p.x, y: p.y });
  }
  return out;
}

function inside(z: Sim['hazards'][number], x: number, y: number, pad: number): boolean {
  if (z.shape === 'circle') return Math.hypot(x - z.x, y - z.y) < z.r + pad;
  if (z.shape === 'line') return distToSegment(x, y, z.x, z.y, z.x2, z.y2) < z.r + pad;
  return Math.abs(Math.hypot(x - z.x, y - z.y) - z.r) < z.ringW * 0.5 + pad;
}

/** How bad walking this path is for a hazard-aware player who can only walk. */
function danger(sim: Sim, pts: { x: number; y: number }[]): number {
  let s = 0;
  const pad = HERO_R * 0.6 + 8;
  const at = (t: number) => pts[Math.min(pts.length - 1, Math.max(0, Math.round(t / STEP)))];
  for (const z of sim.hazards) {
    const rem = z.warn - z.t;
    // where Wick is when it lands (and a moment either side)
    for (const dt of [-0.05, 0, 0.05]) {
      const p = at(rem + dt);
      if (inside(z, p.x, p.y, pad)) s += rem > HORIZON ? 200 : 1000;
    }
    // a trail that lands becomes wax: be off it by then
  }
  for (let i = 0; i < pts.length && i * STEP <= 0.8; i++) if (waxAt(sim, pts[i].x, pts[i].y, HERO_R * 0.6 + 6)) s += 60;
  const e = at(0.4);
  const d = Math.hypot(e.x, e.y);
  if (d > AB.arenaR - 90) s += (d - (AB.arenaR - 90)) * 0.6;
  const b = sim.boss;
  if (b) {
    const db = Math.hypot(e.x - b.x, e.y - b.y);
    if (db < 210) s += (210 - db) * 0.5;
  }
  if (inPew(e.x, e.y, HERO_R + 14)) s += 8;
  // drift back toward the open middle of the south aisle when nothing threatens
  s += Math.hypot(e.x, e.y - 60) * 0.004;
  return s;
}

const DIRS = 24;
/** A dodging player that only moves. */
function dodge(sim: Sim, out: Input): Input {
  let best = -1;
  let bs = Infinity;
  for (let k = -1; k < DIRS; k++) {
    const dx = k < 0 ? 0 : Math.cos((k / DIRS) * Math.PI * 2);
    const dy = k < 0 ? 0 : Math.sin((k / DIRS) * Math.PI * 2);
    const sc = danger(sim, path(sim, dx, dy)) + (k >= 0 ? 0.4 : 0);
    if (sc < bs) {
      bs = sc;
      best = k;
    }
  }
  out.mx = best < 0 ? 0 : Math.cos((best / DIRS) * Math.PI * 2);
  out.my = best < 0 ? 0 : Math.sin((best / DIRS) * Math.PI * 2);
  return out;
}

/** Runs until `until` is true or `seconds` pass. Cards are taken greedily. */
function run(sim: Sim, seconds: number, input: (sim: Sim, out: Input) => Input, until?: () => boolean, each?: () => void): void {
  const inp: Input = { mx: 0, my: 0 };
  const end = sim.time + seconds;
  let guard = 0;
  while (sim.time < end && guard++ < seconds * 60 * 3) {
    if (sim.phase === 'levelup') {
      sim.chooseCard(greedyPolicy(sim.cards, sim));
      continue;
    }
    if (sim.phase !== 'playing') break;
    if (sim.tick % 3 === 0) input(sim, inp);
    sim.step(DT, inp);
    sim.events.length = 0;
    each?.();
    if (until?.()) break;
  }
}

/** Forces one attack again and again (the next as soon as she is free). */
function forceLoop(f: Fight, ids: string[]): () => void {
  let i = 0;
  let pending = -1;
  return () => {
    const b = f.ctx.brain!;
    if (b.mode === 'intro') return;
    if (pending >= 0 && b.log.length > pending) pending = -1;
    if (pending < 0 && b.mode === 'idle') {
      b.force(ids[i++ % ids.length]);
      pending = b.log.length;
    }
  };
}

describe('the Tallow Abbess: the level', () => {
  it('follows the contract', () => {
    expect(LEVEL.level).toBe(2);
    expect(LEVEL.id).toBe('abbess');
    expect(LEVEL.enemy.kind).toBe(BOSS_KIND);
    expect(LEVEL.enemy.hp).toBe(3400);
    expect(LEVEL.spec.intro).toBeLessThanOrEqual(3.5);
    expect(LEVEL.spec.rhythm![0].length).toBeGreaterThan(0);
    expect(LEVEL.spec.vary).toBeGreaterThanOrEqual(0.15);
    expect(LEVEL.patterns.length).toBeGreaterThanOrEqual(3);
    expect(LEVEL.trophy.id).toBe('snuffersmercy');
    for (const p of LEVEL.patterns) for (const k of p.hz) expect(k >= 200 && k < 300).toBe(true);
    // every pattern is in the rhythm
    for (const p of LEVEL.patterns) expect(LEVEL.spec.rhythm![0]).toContain(p.id);
    // the chapel's furniture fits in the chapel
    for (const [x, y] of SCONCES) {
      expect(Math.hypot(x, y)).toBeLessThan(AB.arenaR - 40);
      expect(inPew(x, y, 30)).toBe(false);
    }
    const [hx, hy] = LEVEL.heroStart ?? [0, AB.arenaR * 0.55];
    expect(inPew(hx, hy, HERO_R + 4)).toBe(false);
  });

  it('pews block walking', () => {
    const { sim } = setup(1);
    sim.hero.skills.length = 0;
    sim.hero.x = -150;
    sim.hero.y = 100; // just below the pew row at y = 130 (y0 = 118)
    run(sim, 1.5, (_s, o) => ((o.mx = 0), (o.my = 1), o));
    expect(sim.hero.y).toBeLessThan(118 - HERO_R + 0.5);
  });

  it('a candle sings for 7 s, then fires a Vesper ray that a pew stops', () => {
    const { sim, f } = setup(2, 'storm', 50);
    sim.hero.skills.length = 0;
    run(sim, AB.intro + 0.1, (_s, o) => ((o.mx = 0), (o.my = 0), o));
    // a candle at the north-west sconce, Wick hiding just behind the pew row at y = -10
    const k = sim.spawnEnemy(CANDLE_KIND, 0, 0);
    k.u = 0;
    const [cx, cy] = SCONCES[0];
    sim.hero.x = -165;
    sim.hero.y = 30;
    f.ctx.brain!.interrupt(30);
    let ray: { x2: number; y2: number } | null = null;
    let at = 0;
    const t0 = sim.time;
    run(
      sim,
      8,
      (_s, o) => ((o.mx = 0), (o.my = 0), o),
      () => {
        const z = sim.hazards.find((h) => h.kind === HZ.ray);
        if (z && !ray) {
          ray = { x2: z.x2, y2: z.y2 };
          at = sim.time - t0;
        }
        return !!ray;
      },
    );
    expect(ray).not.toBeNull();
    expect(at).toBeGreaterThan(AB.hymn - 0.1);
    expect(at).toBeLessThan(AB.hymn + 0.2);
    // the ray ends at the pew, short of Wick
    const r = ray!;
    expect(Math.hypot(r.x2 - cx, r.y2 - cy)).toBeLessThan(Math.hypot(sim.hero.x - cx, sim.hero.y - cy) - 10);
    expect(inPew(r.x2, r.y2, 2)).toBe(true);
    const hp = sim.hero.hp;
    run(sim, 1.5, (_s, o) => ((o.mx = 0), (o.my = 0), o));
    expect(sim.hero.hp).toBe(hp);
  });

  it('snuff drinks lit candles and heals her a little for each', () => {
    const { sim, f } = setup(3, 'storm', 1);
    sim.hero.skills.length = 0;
    run(sim, AB.intro + 0.1, dodge);
    const b = f.ctx.boss!;
    f.ctx.brain!.force('kindle');
    run(sim, 2, dodge);
    expect(candles(sim).length).toBe(3);
    b.hp = b.maxHp * 0.5;
    f.ctx.brain!.force('snuff');
    run(sim, 3, dodge, () => f.ctx.brain!.log[f.ctx.brain!.log.length - 1] === 'snuff' && f.ctx.brain!.mode === 'idle');
    expect(candles(sim).length).toBe(0);
    expect(b.hp / b.maxHp).toBeCloseTo(0.5 + 3 * AB.snuffHeal, 3);
  });
});

describe('the Tallow Abbess: patterns, phases and warnings', () => {
  it('reaches its one phase, follows its rhythm and uses every pattern; the half-health kindle fires', () => {
    const { sim, f } = setup(4, 'storm', 30);
    sim.hero.skills.length = 0;
    run(sim, 70, dodge);
    const log = f.ctx.brain!.log;
    for (const p of LEVEL.patterns) expect(log, p.id).toContain(p.id);
    expect(f.ctx.brain!.phase).toBe(1);
    expect(sim.bossPhase).toBe(1);
    // the rhythm, not a random draw: kindle opens it
    expect(log[0]).toBe('kindle');
    // the special at half health
    const b = f.ctx.boss!;
    const n = log.length;
    b.hp = b.maxHp * 0.49;
    run(sim, 4, dodge, () => log.length > n);
    expect(log[n]).toBe('kindle');
  });

  it('measures every hazard kind: warning ≥ 0.9 s', () => {
    const { sim, f } = setup(5, 'storm', 30);
    sim.hero.skills.length = 0;
    const seen = new Map<number, { kind: number; t0: number }>();
    const warn: Record<number, number[]> = {};
    run(sim, 80, dodge, undefined, () => {
      const live = new Set<number>();
      for (const z of sim.hazards) {
        live.add(z.id);
        if (!seen.has(z.id)) seen.set(z.id, { kind: z.kind, t0: sim.time - DT });
      }
      for (const [id, v] of seen) {
        if (!live.has(id)) {
          (warn[v.kind] ??= []).push(sim.time - DT - v.t0);
          seen.delete(id);
        }
      }
    });
    void f;
    const kinds = new Set(LEVEL.patterns.flatMap((p) => p.hz));
    const lines: string[] = [];
    for (const k of kinds) {
      expect(warn[k]?.length ?? 0, `kind ${k}`).toBeGreaterThan(0);
      const mn = Math.min(...warn[k]);
      lines.push(`${k}: ${mn.toFixed(2)} s (n=${warn[k].length})`);
      expect(mn).toBeGreaterThanOrEqual(0.9);
    }
    console.log('[abbess warnings] ' + lines.join(', '));
  });
});

describe('the Tallow Abbess: the run of wax drops', () => {
  it('falls in order, one every 0.15 to 0.2 s, from her to Wick and on past, each with its full warning', () => {
    let longest = 0;
    for (const seed of [21, 22, 23, 24]) {
      const { sim, f } = setup(seed, 'storm', 40);
      sim.hero.skills.length = 0;
      const boss = f.ctx.boss!;
      const seen = new Map<number, { x: number; y: number; t0: number; t1: number }>();
      let aim: [number, number] = [0, 0];
      let from: [number, number] = [0, 0];
      let forced = false;
      run(sim, 14, (s, out) => ((out.mx = 0), (out.my = 0), s, out), () => forced && seen.size > 0 && !sim.hazards.some((z) => z.kind === HZ.drip) && !arenaOf(sim)!.run, () => {
        sim.hero.hp = sim.hero.maxHp;
        if (!forced && f.ctx.brain!.mode === 'idle') {
          f.ctx.brain!.force('drip');
          forced = true;
          aim = [sim.hero.x, sim.hero.y];
          from = [boss.x, boss.y];
        }
        for (const z of sim.hazards) if (z.kind === HZ.drip) {
          const v = seen.get(z.id);
          if (v) v.t1 = sim.time;
          else seen.set(z.id, { x: z.x, y: z.y, t0: sim.time, t1: sim.time });
        }
      });
      const drops = [...seen.values()];
      longest = Math.max(longest, drops.length);
      expect(drops.length, `seed ${seed}`).toBeGreaterThanOrEqual(4);
      for (const d of drops) expect(d.t1 - d.t0).toBeGreaterThanOrEqual(0.95);
      for (let i = 1; i < drops.length; i++) {
        const gap = drops[i].t1 - drops[i - 1].t1;
        expect(gap).toBeGreaterThan(0.14);
        expect(gap).toBeLessThan(0.21);
        // neighbours touch: the run is one seam, with no scatter to thread
        expect(Math.hypot(drops[i].x - drops[i - 1].x, drops[i].y - drops[i - 1].y)).toBeLessThan(AB.dripR * 2 + 26);
      }
      // it sets out from her side, meets Wick, and goes on past
      const away = drops.map((d) => Math.hypot(d.x - from[0], d.y - from[1]));
      expect(away[0]).toBeLessThan(away[away.length - 1]);
      expect(Math.min(...drops.map((d) => Math.hypot(d.x - aim[0], d.y - aim[1])))).toBeLessThan(20);
    }
    console.log(`[abbess drip] longest run ${longest} drops`);
  });

  it('keeps every seam inside the chapel, on the target and in one piece, from anywhere', () => {
    const r = (k: number) => ((Math.sin(k * 12.9898) * 43758.5453) % 1) * 540;
    for (let k = 1; k < 400; k++) {
      const [x, y, tx, ty] = [r(k), r(k + 1000), r(k + 2000), r(k + 3000)];
      if (Math.hypot(x, y) > 540 || Math.hypot(tx, ty) > 550) continue;
      const pts = dripSeam(x, y, tx, ty, k % 2 ? 1 : -1);
      let hit = Infinity;
      for (let i = 0; i < pts.length; i += 2) {
        expect(Math.hypot(pts[i], pts[i + 1])).toBeLessThan(AB.arenaR);
        hit = Math.min(hit, Math.hypot(pts[i] - tx, pts[i + 1] - ty));
      }
      expect(hit).toBeLessThan(1);
    }
  });
});

describe('the Tallow Abbess: every pattern can be dodged by walking alone', () => {
  const cases: [string, string[]][] = [
    ['kindle (Vesper rays)', ['kindle']],
    ['drip', ['drip']],
    ['trail', ['trail']],
    ['snuff', ['kindle', 'snuff']],
    ['the natural rhythm', []],
  ];
  for (const [name, ids] of cases) {
    it(name, () => {
      for (const seed of [11, 12, 13]) {
        const { sim, f } = setup(seed, 'storm', 40);
        sim.hero.skills.length = 0;
        const fl = ids.length ? forceLoop(f, ids) : undefined;
        const each = () => fl?.();
        run(sim, 50, dodge, undefined, each);
        if (ids.length) for (const id of ids) expect(f.ctx.brain!.log.filter((x) => x === id).length, id).toBeGreaterThanOrEqual(6);
        expect(sim.stats.damageTaken, `${name} seed ${seed}: ${JSON.stringify(sim.stats.takenBy)}`).toBe(0);
      }
    });
  }
});

describe('the Tallow Abbess: an ordinary build beats her in time', () => {
  const builds: { starter: string; tier: number; extra: string; xt: number }[] = [
    { starter: 'storm', tier: 2, extra: 'wick', xt: 1 },
    { starter: 'wick', tier: 3, extra: 'moths', xt: 1 },
    { starter: 'wick', tier: 2, extra: 'storm', xt: 1 },
    { starter: 'moths', tier: 2, extra: 'storm', xt: 2 },
  ];
  it('across seeds and builds', () => {
    const results: string[] = [];
    const outcomes: { won: boolean; t: number; line: string }[] = [];
    let i = 0;
    for (const b of builds) {
      for (const seed of [21, 22, 23, 24]) {
        const { sim, f } = setup(seed + i++ * 10, b.starter);
        sim.skill(b.starter)!.tier = b.tier;
        sim.addSkill(b.extra).tier = b.xt;
        run(sim, 400, (s, o) => botInput(s, o), () => f.won || sim.phase === 'defeat' || sim.phase === 'victory');
        results.push(`${b.starter}${b.tier}+${b.extra}${b.xt} seed ${seed}: ${f.won ? 'won' : 'lost'} ${f.t.toFixed(0)} s, hp ${sim.hero.hp.toFixed(0)}, snuffs ${f.ctx.brain!.log.filter((x) => x === 'snuff').length}, lv ${sim.hero.level}, taken ${JSON.stringify(sim.stats.takenBy)}`);
        outcomes.push({ won: f.won, t: f.t, line: results[results.length - 1] });
      }
    }
    console.log('[abbess bot] ' + results.join(' | '));
    // every fight is won; each build's median lands in the target range, and no single fight is far outside it
    const [lo, hi] = LEVEL.targetTime;
    for (const o of outcomes) {
      expect(o.won, o.line).toBe(true);
      expect(o.t, o.line).toBeGreaterThanOrEqual(lo * 0.6);
      expect(o.t, o.line).toBeLessThanOrEqual(hi * 1.6);
    }
    for (let k = 0; k < builds.length; k++) {
      const ts = outcomes.slice(k * 4, k * 4 + 4).map((o) => o.t).sort((a, b) => a - b);
      const med = (ts[1] + ts[2]) / 2;
      expect(med, `median of build ${k}: ${ts.map((t) => t.toFixed(0)).join(', ')}`).toBeGreaterThanOrEqual(lo);
      expect(med).toBeLessThanOrEqual(hi);
    }
  }, 60000);
});

describe('the Tallow Abbess: determinism', () => {
  it('the same seed plays the same fight', () => {
    const go = () => {
      const { sim, f } = setup(31, 'wick');
      sim.skill('wick')!.tier = 3;
      run(sim, 60, (s, o) => botInput(s, o));
      return JSON.stringify([sim.hero.x, sim.hero.y, sim.hero.hp, f.ctx.boss?.hp, f.ctx.brain!.log, sim.stats.takenBy, candles(sim).length]);
    };
    expect(go()).toBe(go());
  });
});

void WAX_SRC;

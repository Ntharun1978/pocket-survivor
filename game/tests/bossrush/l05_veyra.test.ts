// Level 5 — Veyra of the Hundred Panes: phases, patterns, warnings, a dodging
// player, an automated player with an ordinary build, determinism (Node).
import { describe, expect, it } from 'vitest';
import { fightBehave, fightDamageMod, fightDeath, fightLate, fightMoveHero, startFight, type Fight } from '../../src/modes/bossrush/fight';
import { LEVEL } from '../../src/modes/bossrush/levels/l05_veyra';
import { HZ, MIRROR_KIND, V, arenaOf, images, pathDist, reflections } from '../../src/modes/bossrush/levels/l05_veyra/logic';
import { botInput, greedyPolicy } from '../../src/sim/bot';
import { registerRules } from '../../src/sim/mode';
import { HERO_R, Sim, distToSegment } from '../../src/sim/sim';
import type { Hazard, Input } from '../../src/sim/types';

const DT = 1 / 60;
/** The hero level an ordinary build arrives at (starter + 4 picks), and how far past the target a single run may go. */
const ORDINARY_LEVEL = 5;
const TIME_SLACK = 1.3;
/** No run at all may take longer than this many times the target. */
const TIME_WORST = 1.6;
const MODE = 'test-br-veyra';

/** The fight each test sim is running (looked up by the mode hooks). */
const FIGHTS = new WeakMap<Sim, Fight>();
/** Emulates the mode's ward-shards: XP for every 4% of her health lost. */
const SHARDS = new WeakMap<Sim, number>();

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
    late(sim, dt) {
      const f = FIGHTS.get(sim);
      if (!f) return;
      fightLate(f, sim, dt);
      const b = f.ctx.boss;
      if (b && !b.dead) {
        const lost = Math.floor((1 - b.hp / b.maxHp) / 0.04);
        const got = SHARDS.get(sim) ?? 0;
        if (lost > got) {
          SHARDS.set(sim, lost);
          for (let i = got; i < lost; i++) sim.dropGem(b.x, b.y, 6);
        }
      }
    },
    damageMod(sim, e, amount, src) {
      const f = FIGHTS.get(sim);
      return f ? fightDamageMod(f, sim, e, amount, src) : amount;
    },
    onEnemyDeath(sim, e) {
      const f = FIGHTS.get(sim);
      if (f && fightDeath(f, sim, e)) sim.onBossDown(e);
    },
    botScore(sim, px, py) {
      const f = FIGHTS.get(sim);
      return f && f.level.arena.botScore ? f.level.arena.botScore(f.ctx, px, py) : 0;
    },
  }),
});

/** A fresh fight. `build` levels the hero first with greedy card picks (an ordinary build for level 5). */
function makeFight(seed: number, starter = 'storm', build = 0, ordinary = false): { sim: Sim; f: Fight } {
  const sim = new Sim({ seed, mode: MODE });
  sim.chooseStarter(starter);
  while (sim.hero.level < build) {
    sim.gainXp(sim.hero.xpNeed);
    sim.step(DT, { mx: 0, my: 0 });
    while (sim.phase === 'levelup') sim.chooseCard(ordinary ? ordinaryPick(sim) : greedyPolicy(sim.cards, sim));
  }
  sim.hero.hp = sim.hero.maxHp;
  const f = startFight(sim, LEVEL);
  FIGHTS.set(sim, f);
  sim.events.length = 0;
  return { sim, f };
}

/** An ordinary player's pick: mostly what helps the build, sometimes whatever looks nice. */
function ordinaryPick(sim: Sim): number {
  return sim.rng.next() < 0.5 ? greedyPolicy(sim.cards, sim) : sim.rng.int(sim.cards.length);
}

function step(sim: Sim, input: Input): void {
  if (sim.phase === 'levelup') {
    sim.chooseCard(greedyPolicy(sim.cards, sim));
    return;
  }
  sim.step(DT, input);
}

// ------------------------------------------------------------ a dodging player

const DIRS = 32;
/**
 * Uses only movement. For every heading (and standing still) it plays the
 * next moments forward at full speed and checks each marked attack at the
 * instant it lands; it takes the heading with no hits and the most room.
 */
function dodgeInput(sim: Sim, out: Input): Input {
  const h = sim.hero;
  const lim = V.arenaR - HERO_R;
  let best = -1;
  let bestCost = Infinity;
  const live = sim.hazards.filter((z) => z.dmg > 0);
  const homeX = 0;
  const homeY = 200;
  for (let k = -1; k < DIRS; k++) {
    const dx = k < 0 ? 0 : Math.cos((k / DIRS) * Math.PI * 2);
    const dy = k < 0 ? 0 : Math.sin((k / DIRS) * Math.PI * 2);
    let cost = 0;
    for (const z of live) {
      const tau = Math.max(0, z.warn - z.t);
      // walk this way for tau seconds (stop where the rim stops us)
      let px = h.x + dx * h.speed * tau;
      let py = h.y + dy * h.speed * tau;
      const d = Math.hypot(px, py);
      if (d > lim) {
        px *= lim / d;
        py *= lim / d;
      }
      const clear = clearance(z, px, py);
      if (clear < 4) cost += 1000 / (tau + 0.2);
      else if (clear < 40) cost += (40 - clear) * 0.5;
    }
    // with nothing to fear, drift back toward a roomy spot
    cost += Math.hypot(h.x + dx * 30 - homeX, h.y + dy * 30 - homeY) * 0.01;
    if (k < 0) cost -= 0.05;
    if (cost < bestCost) {
      bestCost = cost;
      best = k;
    }
  }
  out.mx = best < 0 ? 0 : Math.cos((best / DIRS) * Math.PI * 2);
  out.my = best < 0 ? 0 : Math.sin((best / DIRS) * Math.PI * 2);
  return out;
}

/** How far (beyond the hit distance) a point is from a hazard: negative = hit. */
function clearance(z: Hazard, x: number, y: number): number {
  const reach = HERO_R * 0.6;
  if (z.shape === 'circle') return Math.hypot(x - z.x, y - z.y) - z.r - reach;
  if (z.shape === 'ring') return Math.abs(Math.hypot(x - z.x, y - z.y) - z.r) - z.ringW * 0.5 - reach;
  return distToSegment(x, y, z.x, z.y, z.x2, z.y2) - z.r - reach;
}

/** Forces one pattern over and over while a dodger plays; returns damage taken and how often it ran. */
function forceRepeatedly(id: string, phase: number, seconds: number, seed: number): { taken: number; runs: number; hz: Set<number> } {
  const { sim, f } = makeFight(seed, 'wick');
  const boss = f.ctx.boss!;
  const input: Input = { mx: 0, my: 0 };
  const hz = new Set<number>();
  const frac = phase === 2 ? 0.45 : 0.95;
  let runs = 0;
  for (let i = 0; i < seconds * 60; i++) {
    boss.hp = boss.maxHp * frac;
    const br = f.ctx.brain!;
    if (br.mode === 'idle' && br.t > 0.3) {
      br.force(id);
    }
    const before = br.log.length;
    if (sim.tick % 2 === 0) dodgeInput(sim, input);
    step(sim, input);
    if (br.log.length > before && br.log[br.log.length - 1] === id) runs++;
    for (const z of sim.hazards) hz.add(z.kind);
    if (sim.phase !== 'playing' && sim.phase !== 'levelup') break;
  }
  return { taken: sim.stats.damageTaken, runs, hz };
}

describe('Veyra of the Hundred Panes (level 5)', () => {
  it('declares a complete level', () => {
    expect(LEVEL.level).toBe(5);
    expect(LEVEL.spec.rhythm?.length).toBe(2);
    expect(LEVEL.spec.intro).toBeLessThanOrEqual(3.5);
    expect(LEVEL.patterns.length).toBeGreaterThanOrEqual(4);
    expect(LEVEL.spec.phases.length + 1).toBeGreaterThanOrEqual(2);
    for (const p of LEVEL.patterns) for (const k of p.hz) expect(k >= 500 && k < 600).toBe(true);
    for (const r of LEVEL.spec.rhythm!) for (const id of r) expect(LEVEL.spec.attacks.some((a) => a.id === id)).toBe(true);
    expect(LEVEL.trophy.id).toBe('paneoftruth');
  });
});

/** One fight played by the automated player (sim/bot.ts botInput + the arena's botScore). */
function botFight(seed: number, starter: string, build: number, max = 400, ordinary = true) {
  const { sim, f } = makeFight(seed, starter, build, ordinary);
  const input: Input = { mx: 0, my: 0 };
  for (let i = 0; i < max * 60 && !f.won; i++) {
    if (sim.tick % 4 === 0) botInput(sim, input);
    step(sim, input);
    if (sim.phase === 'defeat') break;
  }
  return { won: f.won, t: f.t, taken: sim.stats.damageTaken, level: sim.hero.level, log: f.ctx.brain!.log.slice(), phase: f.ctx.brain!.phase, cracked: arenaOf(sim)!.cracked, hash: `${sim.hero.x.toFixed(3)},${sim.hero.y.toFixed(3)},${sim.tick}` };
}

/** Runs a fight with a dodger, taking her down by script (no skills needed), recording every hazard. */
function scriptedRun(seed: number, seconds: number) {
  const { sim, f } = makeFight(seed, 'wick');
  const input: Input = { mx: 0, my: 0 };
  const born = new Map<number, { kind: number; t: number; warn: number }>();
  const warnings = new Map<number, number[]>();
  const phaseAt: number[] = [];
  const boss = f.ctx.boss!;
  for (let i = 0; i < seconds * 60; i++) {
    for (const z of sim.hazards) if (!born.has(z.id)) born.set(z.id, { kind: z.kind, t: f.t, warn: z.warn });
    // health falls on a fixed clock so the phases arrive on schedule
    if (f.ctx.brain!.mode !== 'intro' && boss.hp > boss.maxHp * 0.3) boss.hp -= boss.maxHp * 0.0012 * 0.25;
    if (sim.tick % 2 === 0) dodgeInput(sim, input);
    const ph = f.ctx.brain!.phase;
    step(sim, input);
    if (f.ctx.brain!.phase > ph) phaseAt.push(f.t);
    for (const ev of sim.events) {
      if (ev.t !== 'hazardHit') continue;
      // the hazard that just landed: find its birth by kind and position
      for (const [id, b] of born) {
        if (b.kind === ev.kind && !sim.hazards.some((z) => z.id === id)) {
          const list = warnings.get(b.kind) ?? [];
          list.push(f.t - b.t);
          warnings.set(b.kind, list);
          born.delete(id);
          break;
        }
      }
    }
    sim.events.length = 0;
  }
  return { sim, f, warnings, phaseAt };
}

describe('Veyra: phases, rhythm and patterns', () => {
  it('reaches both phases deterministically and every listed pattern occurs', () => {
    const run = () => scriptedRun(7, 150);
    const a = run();
    const b = run();
    expect(a.f.ctx.brain!.phase).toBe(2);
    expect(a.phaseAt.length).toBe(1);
    expect(a.phaseAt).toEqual(b.phaseAt);
    expect(a.f.ctx.brain!.log).toEqual(b.f.ctx.brain!.log);
    const log = a.f.ctx.brain!.log;
    for (const p of LEVEL.patterns) expect(log, p.id).toContain(p.id);
    // phase one follows its rhythm (with neighbouring swaps at most)
    const p1 = log.slice(0, 8);
    expect(p1.filter((x) => x === 'panes').length).toBeGreaterThanOrEqual(3);
    expect(p1).not.toContain('kaleido');
    expect(a.sim.stats.damageTaken).toBe(0);
  });

  it('measures the warning of every hazard kind (all at least 0.8 s) and reports them', () => {
    const { warnings } = scriptedRun(11, 150);
    const kinds = new Set(LEVEL.patterns.flatMap((p) => p.hz));
    const rows: string[] = [];
    for (const k of kinds) {
      const w = warnings.get(k);
      expect(w, `hazard ${k} never landed`).toBeDefined();
      const min = Math.min(...w!);
      const max = Math.max(...w!);
      expect(min, `hazard ${k}`).toBeGreaterThanOrEqual(0.8);
      const name = Object.entries(HZ).find(([, v]) => v === k)![0];
      rows.push(`${k} ${name}: ${min.toFixed(2)}-${max.toFixed(2)} s (n=${w!.length})`);
    }
    console.log('[veyra warnings] ' + rows.sort().join(', '));
  });

  it('the real one is the only one with a shadow: exactly one boss among identical images', () => {
    const { sim, f } = makeFight(3, 'wick');
    for (let i = 0; i < 60 * 8; i++) step(sim, { mx: 0, my: 0 });
    const a = arenaOf(sim)!;
    const imgs = images(sim, a);
    expect(imgs.length).toBe(3);
    expect(imgs.filter((e) => e.boss).length).toBe(1);
    for (const r of reflections(sim)) {
      expect(r.r).toBe(f.ctx.boss!.r);
      expect(r.kind).toBe(MIRROR_KIND);
    }
  });

  it('a reflection cracks after 60 damage, gives nothing, and her next shuffle brings it back', () => {
    const { sim, f } = makeFight(4, 'wick');
    for (let i = 0; i < 60 * 4; i++) step(sim, { mx: 0, my: 0 });
    const r = reflections(sim)[0];
    const gems = sim.gems.length;
    sim.damage(r, 59, 'wick');
    expect(r.dead).toBe(false);
    sim.damage(r, 2, 'wick');
    expect(r.dead).toBe(true);
    expect(f.ctx.boss!.hp).toBe(f.ctx.boss!.maxHp);
    expect(sim.gems.length).toBe(gems);
    expect(arenaOf(sim)!.cracked).toBe(1);
    sim.step(DT, { mx: 0, my: 0 });
    expect(reflections(sim).length).toBe(1);
    f.ctx.brain!.force('shuffle');
    for (let i = 0; i < 60 * 6; i++) step(sim, { mx: 0, my: 0 });
    expect(reflections(sim).length).toBe(2);
  });

  it('the prism beam bounces off a rim pane and its whole bent path is marked', () => {
    const { sim, f } = makeFight(5, 'wick');
    for (let i = 0; i < 60 * 4; i++) step(sim, { mx: 0, my: 0 });
    f.ctx.brain!.force('prism');
    let seen = false;
    for (let i = 0; i < 60 * 4 && !seen; i++) {
      step(sim, { mx: 0, my: 0 });
      const legs = sim.hazards.filter((z) => z.kind === HZ.prism || z.kind === HZ.prismBounce);
      if (legs.length >= 2) {
        seen = true;
        const first = legs.find((z) => z.kind === HZ.prism)!;
        const bounce = legs.find((z) => z.kind === HZ.prismBounce)!;
        // the bounce starts where the first leg ends, on the rim, at a pane
        expect(Math.hypot(first.x2 - bounce.x, first.y2 - bounce.y)).toBeLessThan(1);
        expect(Math.hypot(bounce.x, bounce.y)).toBeCloseTo(V.paneR, 0);
        expect(arenaOf(sim)!.panes.some((p) => Math.hypot(p.x - bounce.x, p.y - bounce.y) < 1)).toBe(true);
        // and the hero is on (or near) the bent path, not just the straight one
        expect(pathDist(arenaOf(sim)!.prisms[0].pts, sim.hero.x, sim.hero.y)).toBeLessThan(200);
      }
    }
    expect(seen).toBe(true);
  });
});

describe('Veyra: the kaleidoscope bounces', () => {
  /** Where every kaleidoscope lane on the floor right now would leave Wick, walking freely: is anywhere reachable? */
  function wayOut(sim: Sim): boolean {
    // positions reachable at each landing time, on a 12-unit grid, walking at full speed and never standing in a lane as it fires
    const h = sim.hero;
    const need = HERO_R * 0.6 + 1;
    const lim = V.arenaR - HERO_R;
    const lanes = sim.hazards.filter((z) => z.dmg > 0);
    const times = [...new Set(lanes.map((z) => Math.round((z.warn - z.t) * 60) / 60))].sort((p, q) => p - q);
    let front: [number, number][] = [[h.x, h.y]];
    let t = 0;
    for (const T of times) {
      const reach = h.speed * (T - t);
      const hot = lanes.filter((z) => Math.abs(z.warn - z.t - T) < 0.02);
      const next = new Map<string, [number, number]>();
      for (const [x, y] of front) for (let gx = -Math.floor(reach / 12); gx <= reach / 12; gx++) for (let gy = -Math.floor(reach / 12); gy <= reach / 12; gy++) {
        if (Math.hypot(gx, gy) * 12 > reach) continue;
        const px = x + gx * 12;
        const py = y + gy * 12;
        const key = `${Math.round(px / 12)},${Math.round(py / 12)}`;
        if (next.has(key) || Math.hypot(px, py) > lim) continue;
        if (hot.every((z) => distToSegment(px, py, z.x, z.y, z.x2, z.y2) > z.r + need)) next.set(key, [px, py]);
      }
      // a thin sample is enough to go on from
      front = [...next.values()].filter((_, i, all) => all.length < 60 || i % Math.ceil(all.length / 60) === 0);
      if (!front.length) return false;
      t = T;
    }
    return true;
  }

  it('each lane comes in from a pane, turns at another, is marked whole at once and never moves; there is always a way out', () => {
    let lanes = 0;
    let shots = 0;
    let runs = 0;
    for (const [seed, how] of [[1, 'dodge'], [2, 'still'], [3, 'circle'], [4, 'centre'], [5, 'edge'], [6, 'dodge']] as [number, string][]) {
      const { sim, f } = makeFight(seed, 'wick');
      const boss = f.ctx.boss!;
      const input: Input = { mx: 0, my: 0 };
      const known = new Map<number, string>();
      const seen = new Set<object>();
      let was = 0;
      for (let i = 0; i < 60 * 32; i++) {
        boss.hp = boss.maxHp * 0.45;
        sim.hero.hp = sim.hero.maxHp;
        const br = f.ctx.brain!;
        if (br.mode === 'idle' && br.t > 0.2) br.force('kaleido');
        const h = sim.hero;
        input.mx = input.my = 0;
        if (how === 'dodge') dodgeInput(sim, input);
        if (how === 'circle') [input.mx, input.my] = [Math.cos(sim.time * 0.7), Math.sin(sim.time * 0.7)];
        if (how === 'centre' && Math.hypot(h.x, h.y) > 6) [input.mx, input.my] = [-h.x / Math.hypot(h.x, h.y), -h.y / Math.hypot(h.x, h.y)];
        if (how === 'edge') input.my = 1;
        step(sim, input);
        const a = arenaOf(sim)!;
        const legs = sim.hazards.filter((z) => z.kind === HZ.kaleido);
        for (const z of legs) {
          const at = [z.x, z.y, z.x2, z.y2].join();
          expect(known.get(z.id) ?? at).toBe(at);
          known.set(z.id, at);
        }
        for (const ln of a.lanes) {
          if (seen.has(ln)) continue;
          seen.add(ln);
          lanes++;
          const [ax, ay, bx, by, cx, cy] = ln.pts;
          // both legs are on the floor from the first moment, end to end, with the same warning
          const pair = legs.filter((z) => (z.x === ax && z.y === ay && z.x2 === bx && z.y2 === by) || (z.x === bx && z.y === by && z.x2 === cx && z.y2 === cy));
          expect(pair.length).toBe(2);
          for (const z of pair) expect(z.warn - z.t).toBeGreaterThan(V.kalWarn - 0.03);
          // it enters at a pane and is turned at a different one
          const pane = (x: number, y: number) => a.panes.findIndex((p) => Math.hypot(p.x - x, p.y - y) < 1);
          expect(pane(ax, ay)).toBeGreaterThanOrEqual(0);
          expect(pane(bx, by)).toBeGreaterThanOrEqual(0);
          expect(pane(ax, ay)).not.toBe(pane(bx, by));
          expect(Math.hypot(cx, cy)).toBeCloseTo(V.paneR, 0);
          // never straight across the middle of the hall
          expect(pathDist(ln.pts, 0, 0)).toBeGreaterThan(25);
        }
        // a lane has just been marked: from exactly here, is there a way out of all of them?
        if (legs.length > was) {
          shots++;
          expect(wayOut(sim), `seed ${seed} ${how} at ${sim.time.toFixed(2)}`).toBe(true);
        }
        was = legs.length;
      }
      runs += f.ctx.brain!.log.filter((x) => x === 'kaleido').length;
    }
    console.log(`[veyra kaleidoscope] ${lanes} lanes in ${runs} runs, a way out at each of ${shots} marks`);
    expect(lanes / runs).toBeGreaterThan(5);
    expect(shots).toBeGreaterThan(100);
  }, 60000);
});

describe('Veyra: every pattern can be survived by movement alone', () => {
  const cases: [string, number][] = [
    ['panes', 1],
    ['shuffle', 1],
    ['prism', 1],
    ['panes', 2],
    ['prism', 2],
    ['kaleido', 2],
    ['shards', 2],
  ];
  for (const [id, phase] of cases) {
    it(`${id} in phase ${phase}, forced again and again: no damage`, () => {
      for (const seed of [1, 2, 3]) {
        const r = forceRepeatedly(id, phase, 45, seed);
        expect(r.runs, `${id} ran`).toBeGreaterThanOrEqual(6);
        expect(r.taken, `${id} seed ${seed}`).toBe(0);
      }
    });
  }

  it('a player who stands still is hit (the attacks are real)', () => {
    const { sim } = makeFight(3, 'wick');
    for (let i = 0; i < 60 * 40; i++) step(sim, { mx: 0, my: 0 });
    expect(sim.stats.damageTaken).toBeGreaterThan(40);
  });
});

describe('Veyra: an automated player with an ordinary build', () => {
  it('beats her in the intended time across starters and seeds, and determinism holds', () => {
    const times: number[] = [];
    const rows: string[] = [];
    for (const st of ['storm', 'moths', 'wick']) {
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
        const r = botFight(seed, st, ORDINARY_LEVEL);
        expect(r.won, `${st} ${seed}`).toBe(true);
        expect(r.t, `${st} ${seed}`).toBeLessThanOrEqual(LEVEL.targetTime[1] * TIME_WORST);
        times.push(r.t);
        rows.push(`${st}/${seed}: ${r.t.toFixed(0)} s, hit for ${r.taken}, level ${r.level}, reflections cracked ${r.cracked}`);
      }
    }
    times.sort((x, y) => x - y);
    const median = times[Math.floor(times.length / 2)];
    expect(median).toBeGreaterThanOrEqual(LEVEL.targetTime[0]);
    expect(median).toBeLessThanOrEqual(LEVEL.targetTime[1]);
    // one run in ten may be slow (moths have to stand right beside her); the rest keep near the target
    expect(times[Math.floor(times.length * 0.9) - 1]).toBeLessThanOrEqual(LEVEL.targetTime[1] * TIME_SLACK);
    console.log(`[veyra bot] ${rows.join(' | ')} | median ${median.toFixed(0)} s`);
    const a = botFight(9, 'wick', ORDINARY_LEVEL);
    const b = botFight(9, 'wick', ORDINARY_LEVEL);
    expect(a.log).toEqual(b.log);
    expect(a.t).toBe(b.t);
    expect(a.hash).toBe(b.hash);
  }, 120000);
});

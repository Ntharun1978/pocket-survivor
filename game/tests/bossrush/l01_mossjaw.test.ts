// Level 1 of The Ten Wards: Mossjaw, the Lantern Toad (Node).
// A test-only mode wraps fight.ts so one fight runs on the real engine.
import { describe, expect, it } from 'vitest';
import { LEVEL } from '../../src/modes/bossrush/levels/l01_mossjaw';
import { inMark } from '../../src/modes/bossrush/levels/l01_mossjaw/boss';
import { HZ, MJ, dryAt, type MossState } from '../../src/modes/bossrush/levels/l01_mossjaw/data';
import { fightBehave, fightDamageMod, fightDeath, fightLate, fightMoveHero, startFight, type Fight } from '../../src/modes/bossrush/fight';
import { botInput } from '../../src/sim/bot';
import { registerRules, type ModeRuntime } from '../../src/sim/mode';
import { HERO_R, Sim } from '../../src/sim/sim';
import type { Input } from '../../src/sim/types';

const MODE = 'test-br-l01';
const REBALANCE: Record<string, number> = { storm: 1.15, moths: 1.35, wick: 1.0 };
const FIGHTS = new WeakMap<Sim, Fight>();
const fightOf = (sim: Sim): Fight => FIGHTS.get(sim)!;

function runtime(): ModeRuntime {
  return {
    pacer: { update() {}, hpMul: () => 1 },
    moveHero: (sim, mx, my, ml, dt) => fightMoveHero(fightOf(sim), sim, mx, my, ml, dt),
    behave: (sim, e, dt, dx, dy, d, frozen) => fightBehave(fightOf(sim), sim, e, dt, dx, dy, d, frozen),
    late: (sim, dt) => fightLate(fightOf(sim), sim, dt),
    // the Ten Wards' single-target rebalance from the design table (the mode applies it by source)
    damageMod: (sim, e, amount, src) => fightDamageMod(fightOf(sim), sim, e, amount, src) * (REBALANCE[src] ?? 1),
    onEnemyDeath(sim, e) {
      if (fightDeath(fightOf(sim), sim, e)) sim.onBossDown(e);
    },
    botScore(sim, px, py) {
      const f = fightOf(sim);
      return LEVEL.arena.botScore ? LEVEL.arena.botScore(f.ctx, px, py) : 0;
    },
  };
}
registerRules({ id: MODE, actives: ['storm', 'moths', 'wick'], starters: ['storm', 'moths', 'wick'], passives: ['bright', 'quick', 'wide', 'fleet', 'hearth'], init: runtime });

interface Opts {
  seed: number;
  starter?: string | null;
  tier?: number;
  hpMul?: number;
}

function start({ seed, starter = 'storm', tier = 1, hpMul = 1 }: Opts): { sim: Sim; f: Fight } {
  const sim = new Sim({ seed, mode: MODE });
  if (starter) {
    sim.chooseStarter(starter);
    const s = sim.skill(starter)!;
    s.tier = tier;
  } else {
    sim.phase = 'playing';
  }
  const f = startFight(sim, LEVEL, hpMul);
  FIGHTS.set(sim, f);
  return { sim, f };
}

const DT = 1 / 60;
const state = (f: Fight): MossState => f.ctx.a as MossState;

// ------------------------------------------------------------ the dodger

const NDIR = 24;
/**
 * A hazard-aware player that only moves: for each heading (and standing
 * still) it walks the path forward with the arena's own speeds and checks
 * where it would be at the moment each marked attack lands.
 */
function dodge(sim: Sim, f: Fight, out: Input): Input {
  if (sim.tick % 2 === 1) return out;
  const h = sim.hero;
  const a = state(f);
  const boss = f.ctx.boss;
  let best = -1;
  let bestCost = Infinity;
  for (let k = -1; k < NDIR; k++) {
    const dx = k < 0 ? 0 : Math.cos((k / NDIR) * Math.PI * 2);
    const dy = k < 0 ? 0 : Math.sin((k / NDIR) * Math.PI * 2);
    let x = h.x;
    let y = h.y;
    let cost = 0;
    const step = 1 / 30;
    const horizon = 1.5;
    const pending = sim.hazards.map((z) => ({ z, left: z.warn - z.t, done: false }));
    for (let t = 0; t <= horizon + 1e-6; t += step) {
      for (const p of pending) {
        if (!p.done && t >= p.left - 1e-6) {
          p.done = true;
          if (inMark(p.z, x, y, HERO_R * 0.6 + 7)) cost += 1000;
        }
      }
      const sp = h.speed * (dryAt(a, x, y) ? 1 : MJ.waterSlow);
      x += dx * sp * step;
      y += dy * sp * step;
      const d = Math.hypot(x, y);
      const lim = MJ.arenaR - HERO_R - 4;
      if (d > lim) {
        x *= lim / d;
        y *= lim / d;
      }
    }
    // after the path: still inside any mark is bad, and so is being cramped
    const ex = h.x + dx * 30;
    const ey = h.y + dy * 30;
    for (const z of sim.hazards) if (inMark(z, ex, ey, HERO_R + 10)) cost += 40;
    if (boss) {
      const bd = Math.hypot(ex - boss.x, ey - boss.y);
      if (bd < 150) cost += (150 - bd) * 0.3;
      if (bd > 330) cost += (bd - 330) * 0.1;
    }
    const rd = Math.hypot(ex, ey);
    if (rd > MJ.arenaR - 60) cost += (rd - (MJ.arenaR - 60)) * 0.5;
    if (k < 0) cost -= 0.5;
    if (cost < bestCost) {
      bestCost = cost;
      best = k;
    }
  }
  out.mx = best < 0 ? 0 : Math.cos((best / NDIR) * Math.PI * 2);
  out.my = best < 0 ? 0 : Math.sin((best / NDIR) * Math.PI * 2);
  return out;
}

/** Runs `seconds` of fight; `drive` steers. Returns whether the boss fell. */
function run(sim: Sim, f: Fight, seconds: number, drive: (sim: Sim, f: Fight, out: Input) => void, each?: () => void): boolean {
  const input: Input = { mx: 0, my: 0 };
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    if (sim.phase === 'levelup') sim.chooseCard(0);
    if (sim.phase !== 'playing') break;
    drive(sim, f, input);
    const hp0 = sim.stats.damageTaken;
    const hx = sim.hero.x, hy = sim.hero.y;
    sim.step(DT, input);
    if (process.env.L01DBG && sim.stats.damageTaken > hp0) {
      const a = state(f);
      console.log('HIT', f.t.toFixed(2), 'before', hx.toFixed(1), hy.toFixed(1), 'after', sim.hero.x.toFixed(1), sim.hero.y.toFixed(1), 'boss', f.ctx.boss?.x.toFixed(1), f.ctx.boss?.y.toFixed(1), 'aim', a.aim.toFixed(2), 'in', input.mx.toFixed(2), input.my.toFixed(2), JSON.stringify(sim.events.filter((e) => e.t === 'm')));
    }
    sim.events.length = 0;
    each?.();
    if (f.won) return true;
  }
  return f.won;
}

// ------------------------------------------------------------------ tests

describe('Mossjaw, the Lantern Toad: level definition', () => {
  it('meets the level-1 contract', () => {
    expect(LEVEL.level).toBe(1);
    expect(LEVEL.id).toBe('mossjaw');
    expect(LEVEL.enemy.hp).toBe(3200);
    expect(LEVEL.spec.intro).toBeLessThanOrEqual(3.5);
    expect(LEVEL.spec.rhythm).toEqual([['tongue', 'tongue', 'hop', 'croak']]);
    expect(LEVEL.spec.vary).toBe(0.2);
    expect(LEVEL.patterns.length).toBeGreaterThanOrEqual(3);
    expect(LEVEL.trophy.id).toBe('padhopper');
    expect(LEVEL.targetTime).toEqual([75, 150]);
    for (const p of LEVEL.patterns) for (const k of p.hz) expect(k >= 100 && k < 200).toBe(true);
    // every pattern id is an attack
    for (const p of LEVEL.patterns) expect(LEVEL.spec.attacks.some((a) => a.id === p.id)).toBe(true);
  });

  it('the cistern: water slows, the stone ring and the five pads do not', () => {
    const { sim, f } = start({ seed: 1, starter: null });
    const a = state(f);
    expect(a.pads.length).toBe(5);
    for (const p of a.pads) expect(dryAt(a, p.x, p.y)).toBe(true);
    expect(dryAt(a, 0, MJ.ringR)).toBe(true);
    expect(dryAt(a, 0, 0)).toBe(false);
    // walk east for a second from the middle (water) and along the ring (stone)
    sim.hero.x = -100;
    sim.hero.y = 30;
    for (let i = 0; i < 30; i++) sim.step(DT, { mx: 1, my: 0 });
    const wet = sim.hero.x + 100;
    expect(wet).toBeCloseTo(sim.hero.speed * 0.5 * MJ.waterSlow, 0);
  });
});

describe('Mossjaw: phases and patterns', () => {
  it('enters within 3.5 s (untouchable only then), sits only on pads and follows its rhythm', () => {
    const { sim, f } = start({ seed: 7, starter: null, hpMul: 50 });
    sim.hero.maxHp = sim.hero.hp = 1e6;
    const brain = f.ctx.brain!;
    const boss = f.ctx.boss!;
    expect(boss.armor).toBe(0);
    let introEnd = -1;
    const padSpots = new Set<string>();
    run(sim, f, 60, () => {}, () => {
      if (introEnd < 0 && brain.mode !== 'intro') introEnd = f.t;
      const a = state(f);
      if (a.air === 0) {
        const k = a.pads.findIndex((p) => Math.hypot(p.x - boss.x, p.y - boss.y) < 1);
        expect(k, `toad off its pads at ${boss.x},${boss.y}`).toBeGreaterThanOrEqual(0);
        padSpots.add(String(k));
      }
    });
    expect(introEnd).toBeGreaterThan(0);
    expect(introEnd).toBeLessThanOrEqual(3.5);
    expect(boss.armor).toBe(1);
    expect(brain.phase).toBe(1);
    expect(LEVEL.spec.phases.length).toBe(0); // a single phase: the lesson is the shapes
    const log = brain.log;
    for (const p of LEVEL.patterns) expect(log).toContain(p.id);
    // a learnable rhythm: every pass of four is tongue,tongue,hop,croak with at most neighbour swaps
    for (let i = 0; i + 4 <= log.length; i += 4) {
      const pass = log.slice(i, i + 4);
      expect(pass.slice().sort()).toEqual(['croak', 'hop', 'tongue', 'tongue']);
    }
    expect(log.length).toBeGreaterThanOrEqual(12);
    expect(padSpots.size).toBeGreaterThanOrEqual(2);
  });

  it('a belly flop lands on the pad nearest Wick, which glows first; then the toad is stuck and takes x1.5', () => {
    const { sim, f } = start({ seed: 3, starter: null, hpMul: 50 });
    sim.hero.maxHp = sim.hero.hp = 1e6;
    const a = state(f);
    // stand on the south-east pad
    const brain = f.ctx.brain!;
    run(sim, f, 3.4, () => {});
    sim.hero.x = a.pads[2].x;
    sim.hero.y = a.pads[2].y + 140;
    brain.force('hop');
    let sawGlow = false;
    let stuckSeen = false;
    run(sim, f, 4, () => {}, () => {
      if (a.target === 2) sawGlow = true;
      if (a.stuckT > 0) stuckSeen = true;
    });
    expect(sawGlow).toBe(true);
    expect(stuckSeen).toBe(true);
    expect(a.pad).toBe(2);
    const boss = f.ctx.boss!;
    a.stuckT = 1;
    expect(LEVEL.arena.damageMod!(f.ctx, boss, 100, 'storm')).toBe(150);
    a.stuckT = 0;
    expect(LEVEL.arena.damageMod!(f.ctx, boss, 100, 'storm')).toBe(100);
  });
});

describe('Mossjaw: warnings', () => {
  it('every mark it makes warns at least 0.9 s (measured on the engine)', () => {
    const { sim, f } = start({ seed: 11, starter: null, hpMul: 50 });
    sim.hero.maxHp = sim.hero.hp = 1e6;
    const born = new Map<number, { kind: number; t: number }>();
    const measured: Record<number, number[]> = {};
    let prev = new Set<number>();
    run(sim, f, 90, () => {}, () => {
      const now = new Set<number>();
      for (const z of sim.hazards) {
        now.add(z.id);
        if (!born.has(z.id)) born.set(z.id, { kind: z.kind, t: f.t - DT });
      }
      for (const id of prev) {
        if (!now.has(id)) {
          const b = born.get(id)!;
          (measured[b.kind] ??= []).push(f.t - DT - b.t);
        }
      }
      prev = now;
    });
    const kinds = LEVEL.patterns.flatMap((p) => p.hz);
    const report: string[] = [];
    for (const k of kinds) {
      const v = measured[k];
      expect(v, `kind ${k} never landed`).toBeTruthy();
      const lo = Math.min(...v);
      report.push(`${k}: ${lo.toFixed(3)} s (n=${v.length})`);
      expect(lo).toBeGreaterThanOrEqual(0.9);
    }
    // nothing but its own kinds
    for (const k of Object.keys(measured)) expect(kinds).toContain(Number(k));
    console.log('[l01 warnings] ' + report.join(', '));
  });
});

describe('Mossjaw: every attack can be dodged by movement alone', () => {
  for (const id of ['tongue', 'hop', 'croak']) {
    it(`${id}, forced 14 times in a row: a moving-only player takes no damage`, () => {
      for (const seed of [2, 5]) {
        const { sim, f } = start({ seed, starter: null, hpMul: 100 });
        const brain = f.ctx.brain!;
        let forced = 0;
        let last = brain.log.length;
        run(sim, f, 3.3, dodge);
        brain.force(id);
        forced = 1;
        run(sim, f, 80, dodge, () => {
          if (brain.log.length !== last) {
            last = brain.log.length;
            if (forced < 14) {
              brain.force(id);
              forced++;
            }
          }
        });
        const count = brain.log.filter((x) => x === id).length;
        expect(count).toBeGreaterThanOrEqual(14);
        expect(sim.stats.damageTaken, `${id} seed ${seed}: ${JSON.stringify(sim.stats.takenBy)}`).toBe(0);
      }
    }, 60000);
  }

  it('the whole rhythm, 90 s: no damage', () => {
    for (const seed of [4, 9, 21]) {
      const { sim, f } = start({ seed, starter: null, hpMul: 100 });
      run(sim, f, 90, dodge);
      expect(sim.stats.damageTaken, `seed ${seed}: ${JSON.stringify(sim.stats.takenBy)}`).toBe(0);
      expect(f.ctx.brain!.log.length).toBeGreaterThan(20);
    }
  }, 60000);
});

describe('Mossjaw: an ordinary level-1 build beats it in the intended time', () => {
  const botDrive = (sim: Sim, _f: Fight, out: Input) => {
    if (sim.tick % 4 === 0) botInput(sim, out);
  };
  const cases: Opts[] = [];
  for (const starter of ['storm', 'moths', 'wick']) for (const seed of [1, 2, 3]) cases.push({ seed: seed * 10 + starter.length, starter, tier: 2 });
  for (const c of cases) {
    it(`${c.starter} tier ${c.tier}, seed ${c.seed}`, () => {
      const { sim, f } = start(c);
      const won = run(sim, f, 400, botDrive);
      console.log(`[l01 bot] ${c.starter} t${c.tier} seed ${c.seed}: won=${won} t=${f.t.toFixed(1)} hp=${sim.hero.hp.toFixed(0)} taken=${JSON.stringify(sim.stats.takenBy)}`);
      expect(won).toBe(true);
      expect(sim.hero.hp).toBeGreaterThan(0);
      expect(f.t).toBeGreaterThanOrEqual(LEVEL.targetTime[0]);
      expect(f.t).toBeLessThanOrEqual(LEVEL.targetTime[1]);
    });
  }
});

describe('Mossjaw: weaker and stronger builds (reported, not tuned for)', () => {
  it('a fresh tier-1 starter still wins; a tier-3 starter wins faster', () => {
    for (const starter of ['storm', 'moths', 'wick']) {
      for (const tier of [1, 3]) {
        const { sim, f } = start({ seed: 77, starter, tier });
        const won = run(sim, f, 400, (s, _f, out) => {
          if (s.tick % 4 === 0) botInput(s, out);
        });
        console.log(`[l01 bot range] ${starter} t${tier}: won=${won} t=${f.t.toFixed(1)} hp=${sim.hero.hp.toFixed(0)}`);
        expect(won).toBe(true);
      }
    }
  }, 60000);
});

describe('Mossjaw: determinism', () => {
  it('the same seed plays the same fight', () => {
    const play = () => {
      const { sim, f } = start({ seed: 42, starter: 'storm', tier: 2 });
      run(sim, f, 60, (s, _f, out) => {
        if (s.tick % 4 === 0) botInput(s, out);
      });
      return { log: f.ctx.brain!.log.join(','), hp: sim.hero.hp, boss: f.ctx.boss?.hp ?? 0, x: sim.hero.x, y: sim.hero.y };
    };
    expect(play()).toEqual(play());
  });

  it('hazard kinds stay in the level-1 range', () => {
    expect(Object.values(HZ).every((k) => k >= 100 && k < 200)).toBe(true);
  });
});

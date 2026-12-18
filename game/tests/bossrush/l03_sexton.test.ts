// Level 3 of The Ten Wards: Sexton Marrowbell (Node, headless).
//
// A test-only mode wraps the one-fight runtime (fight.ts) so the level runs on
// the real engine: phases, every pattern, the warning time of every hazard
// kind, a movement-only dodger that takes no damage from any pattern forced
// over and over, the automated player with an ordinary build, determinism.
import { describe, expect, it, vi } from 'vitest';
import { LEVEL } from '../../src/modes/bossrush/levels/l03_sexton';
import { AT, HZ, SX, arenaOf, isBell } from '../../src/modes/bossrush/levels/l03_sexton/sim';
import { fightBehave, fightDamageMod, fightDeath, fightLate, fightMoveHero, startFight, type Fight } from '../../src/modes/bossrush/fight';
import { botInput, greedyPolicy, type CardPolicy } from '../../src/sim/bot';
import { registerRules, type ModeRuntime } from '../../src/sim/mode';
import { HERO_R, Sim, distToSegment } from '../../src/sim/sim';
import type { Hazard, Input } from '../../src/sim/types';

vi.setConfig({ testTimeout: 180_000 });

const MODE = 'test-br-sexton';
const FIGHTS = new WeakMap<Sim, Fight>();

function runtime(): ModeRuntime {
  return {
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
      if (f) fightLate(f, sim, dt);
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
  };
}
registerRules({
  id: MODE,
  actives: ['storm', 'moths', 'wick', 'lance', 'glaive', 'wisps'],
  starters: ['storm', 'moths', 'wick'],
  passives: ['bright', 'quick', 'wide', 'fleet', 'hearth'],
  init: runtime,
});

const DT = 1 / 60;

/** A fresh fight. `level` = hero level of the build (greedy picks), `skills: false` = movement only. */
/**
 * An ordinary player's picks: any card, seeded (not the greedy tier-stacking
 * the bot uses elsewhere, which builds a far stronger single skill).
 */
function ordinaryPolicy(seed: number): CardPolicy {
  let s = seed * 9301 + 49297;
  return (cards) => {
    s = (s * 9301 + 49297) % 233280;
    return Math.floor((s / 233280) * cards.length);
  };
}

function setup(seed: number, opts: { starter?: string; level?: number; skills?: boolean; hpMul?: number } = {}): { sim: Sim; f: Fight } {
  const sim = new Sim({ seed, mode: MODE });
  sim.chooseStarter(opts.starter ?? 'storm');
  const lvl = opts.level ?? 1;
  const pick = ordinaryPolicy(seed);
  while (sim.hero.level < lvl) {
    sim.gainXp(sim.hero.xpNeed - sim.hero.xp);
    sim.step(DT, { mx: 0, my: 0 });
    while (sim.phase === 'levelup') sim.chooseCard(pick(sim.cards, sim));
  }
  if (opts.skills === false) sim.hero.skills.length = 0;
  sim.hero.hp = sim.hero.maxHp;
  const f = startFight(sim, LEVEL, opts.hpMul ?? 1);
  FIGHTS.set(sim, f);
  sim.resumeGrace = 0;
  sim.events.length = 0;
  return { sim, f };
}

// --------------------------------------------------------------- the dodger

const DIRS = 32;
const DURS = [0.2, 0.45, 0.8, 1.2, 1.7];

/**
 * A hazard-aware player that only walks. It plans straight walks (32
 * headings x 5 lengths, or standing still) and keeps the one where it is
 * outside every mark at the instant that mark lands, away from the boss's
 * body, off the rim, and with as much room as possible after.
 */
function dodge(sim: Sim, out: Input): Input {
  const h = sim.hero;
  const sp = h.speed;
  const lim = SX.arenaR - HERO_R - 6;
  const boss = sim.boss;
  let best = -Infinity;
  let bx = 0;
  let by = 0;
  const hz = sim.hazards.filter((z) => z.dmg > 0);
  const posAt = (dx: number, dy: number, dur: number, t: number): [number, number] => {
    const q = Math.min(t, dur) * sp;
    let x = h.x + dx * q;
    let y = h.y + dy * q;
    const d = Math.hypot(x, y);
    if (d > lim) {
      x *= lim / d;
      y *= lim / d;
    }
    return [x, y];
  };
  const reach = (z: Hazard, x: number, y: number): number => {
    const d = z.shape === 'line' ? distToSegment(x, y, z.x, z.y, z.x2, z.y2) : Math.hypot(x - z.x, y - z.y);
    return d - (z.r + HERO_R * 0.6);
  };
  for (let k = 0; k <= DIRS; k++) {
    const still = k === DIRS;
    const dx = still ? 0 : Math.cos((k / DIRS) * Math.PI * 2);
    const dy = still ? 0 : Math.sin((k / DIRS) * Math.PI * 2);
    for (const dur of still ? [0] : DURS) {
      let s = 0;
      for (const z of hz) {
        const rem = Math.max(0, z.warn - z.t);
        // where it will be when the mark lands (and a tick either side)
        let m = Infinity;
        for (const tt of [rem - 0.05, rem, rem + 0.05]) {
          const [x, y] = posAt(dx, dy, dur, Math.max(0, tt));
          m = Math.min(m, reach(z, x, y));
        }
        if (m < 8) s -= 2000 + (8 - m) * 20;
        // after the walk: room from marks still waiting
        const [ex, ey] = posAt(dx, dy, dur, dur);
        const after = reach(z, ex, ey);
        if (after < 12 && rem > dur) s -= 40 + (12 - after) * 2;
      }
      if (boss && !boss.dead) {
        for (const tt of [0, dur * 0.5, dur]) {
          const [x, y] = posAt(dx, dy, dur, tt);
          const d = Math.hypot(x - boss.x, y - boss.y) - boss.r - HERO_R;
          if (d < 40) s -= 600 + (40 - d) * 10;
        }
        const [ex, ey] = posAt(dx, dy, dur, dur);
        s -= Math.abs(Math.hypot(ex - boss.x, ey - boss.y) - 230) * 0.04;
      }
      const [ex, ey] = posAt(dx, dy, dur, dur);
      const rd = Math.hypot(ex, ey);
      if (rd > SX.arenaR - 90) s -= (rd - (SX.arenaR - 90)) * 0.5;
      s -= dur * 2;
      if (s > best) {
        best = s;
        bx = dx;
        by = dy;
      }
    }
  }
  out.mx = bx;
  out.my = by;
  return out;
}

/** Steps a fight; `force` (when set) is queued every time the brain is between attacks. */
function run(sim: Sim, f: Fight, seconds: number, ctl: 'dodge' | 'bot' | 'still', force?: string[], onStep?: () => void): void {
  const input: Input = { mx: 0, my: 0 };
  const brain = f.ctx.brain!;
  let fi = 0;
  let queuedAt = -1;
  const end = sim.time + seconds;
  while (sim.time < end && sim.phase !== 'victory' && sim.phase !== 'defeat') {
    if (sim.phase === 'levelup') {
      sim.chooseCard(greedyPolicy(sim.cards, sim));
      continue;
    }
    if (force && brain.mode === 'idle' && queuedAt !== brain.log.length) {
      brain.force(force[fi++ % force.length]);
      queuedAt = brain.log.length;
    }
    if (ctl === 'dodge') dodge(sim, input);
    else if (ctl === 'bot') {
      if (sim.tick % 4 === 0) botInput(sim, input);
    } else {
      input.mx = 0;
      input.my = 0;
    }
    sim.step(DT, input);
    if (onStep) onStep();
    sim.events.length = 0;
    if (f.won && sim.phase === 'playing' && sim.winT <= 0) break;
  }
}

// ------------------------------------------------------------------- tests

describe.skipIf(!process.env.SX_DIAG)('diag', () => {
  it('bot diag', () => {
    for (const st of ['storm', 'wick', 'moths']) for (const lv of [5, 6]) for (const seed of [21, 22, 23, 24]) {
      const { sim, f } = setup(seed, { starter: st, level: lv });
      run(sim, f, 240, 'bot');
      console.log(st, lv, seed, f.won ? 'WON' : 'lost', f.t.toFixed(0), 'hp', sim.hero.hp.toFixed(0), 'boss', (f.ctx.boss?.hp ?? 0).toFixed(0), JSON.stringify(sim.stats.takenBy), sim.hero.skills.map((k) => k.id + k.tier).join(' '), JSON.stringify(sim.hero.passives));
    }
  });
});

describe('Sexton Marrowbell (level 3)', () => {
  it('is a complete level: contract fields, rhythm for every phase, hazard kinds in 300..399', () => {
    expect(LEVEL.level).toBe(3);
    expect(LEVEL.id).toBe('sexton');
    expect(LEVEL.enemy.hp).toBe(4200);
    expect(LEVEL.spec.intro).toBeLessThanOrEqual(3.5);
    expect(LEVEL.spec.rhythm!.length).toBe(LEVEL.spec.phases.length + 1);
    expect(LEVEL.spec.vary).toBeGreaterThanOrEqual(0.15);
    expect(LEVEL.phaseBanners.length).toBe(LEVEL.spec.phases.length);
    expect(LEVEL.trophy.id).toBe('gravebell');
    expect(new Set(LEVEL.patterns.map((p) => p.id)).size).toBeGreaterThanOrEqual(3);
    for (const p of LEVEL.patterns) for (const k of p.hz) expect(k >= 300 && k < 400).toBe(true);
    for (const id of LEVEL.patterns.map((p) => p.id)) expect(LEVEL.spec.attacks.some((a) => a.id === id)).toBe(true);
  });

  it('reaches every phase deterministically and uses every pattern, in rhythm', () => {
    const { sim, f } = setup(3, { skills: false, hpMul: 1 });
    const brain = f.ctx.brain!;
    run(sim, f, 40, 'dodge');
    expect(brain.phase).toBe(1);
    const p1 = brain.log.slice();
    expect(p1).toContain(AT.sow);
    expect(p1).toContain(AT.shovel);
    expect(p1).toContain(AT.toll);
    expect(p1).not.toContain(AT.rise);
    // the hero walks out of the toll's reach of nothing: phase 2 at half health
    const boss = f.ctx.boss!;
    boss.hp = boss.maxHp * 0.49;
    run(sim, f, 45, 'dodge');
    expect(brain.phase).toBe(2);
    expect(sim.bossPhase).toBe(2);
    const p2 = brain.log.slice(p1.length);
    for (const id of [AT.sow, AT.shovel, AT.toll, AT.rise]) expect(p2, id).toContain(id);
    // rhythm: sows are the most common beat in both phases
    const n = (l: string[], id: string) => l.filter((x) => x === id).length;
    expect(n(p1, AT.sow)).toBeGreaterThanOrEqual(n(p1, AT.shovel));
  });

  it('measures the warning time of every hazard kind (all >= 0.9 s)', () => {
    const warn = new Map<number, number>();
    const tollLeft: number[] = [];
    for (const seed of [1, 2, 3]) {
      const { sim, f } = setup(seed, { skills: false, hpMul: 30 });
      const seen = new Set<number>();
      const w0 = new Map<number, number>();
      const brain = f.ctx.brain!;
      run(sim, f, 25, 'dodge', [AT.sow, AT.shovel, AT.sow, AT.toll], () => {
        for (const z of sim.hazards) {
          if (seen.has(z.id)) continue;
          seen.add(z.id);
          warn.set(z.kind, Math.min(warn.get(z.kind) ?? Infinity, z.warn));
        }
      });
      f.ctx.boss!.hp = f.ctx.boss!.maxHp * 0.4;
      const a = arenaOf(sim)!;
      let lastToll = a.tollT;
      run(sim, f, 25, 'dodge', [AT.rise, AT.sow, AT.toll], () => {
        for (const z of sim.hazards) {
          if (seen.has(z.id)) continue;
          seen.add(z.id);
          w0.set(z.id, z.warn);
          warn.set(z.kind, Math.min(warn.get(z.kind) ?? Infinity, z.warn));
        }
        if (a.tollT !== lastToll) {
          lastToll = a.tollT;
          for (const z of sim.hazards) if (isBell(z.kind) && z.warn !== w0.get(z.id)) tollLeft.push(z.warn - z.t);
        }
      });
      expect(brain.log).toContain(AT.rise);
    }
    for (const p of LEVEL.patterns) for (const k of p.hz) expect(warn.has(k), `kind ${k}`).toBe(true);
    for (const [k, w] of warn) expect(w, `kind ${k}`).toBeGreaterThanOrEqual(0.9);
    // the toll leaves every waiting bell one second (plus the 0.9 s wind-up before it)
    expect(tollLeft.length).toBeGreaterThan(0);
    for (const t of tollLeft) expect(t).toBeLessThanOrEqual(SX.tollFuse + 1e-6);
    for (const t of tollLeft) expect(t).toBeGreaterThan(SX.tollFuse - 0.02);
    const rows = [...warn.entries()].sort((a, b) => a[0] - b[0]).map(([k, w]) => `${k}: ${w.toFixed(2)} s`);
    console.log('[sexton] measured warnings:', rows.join(', '), `| toll: fuses left ${Math.min(...tollLeft).toFixed(2)}-${Math.max(...tollLeft).toFixed(2)} s after a ${SX.tollWind} s wind-up`);
  });

  const forced: [string, string[], boolean][] = [
    ['sow bells', [AT.sow], false],
    ['shovel toss', [AT.shovel], false],
    ['toll (after a sow)', [AT.sow, AT.toll], false],
    ['grave rise', [AT.rise], true],
    ['the full phase-1 rhythm', [AT.sow, AT.shovel, AT.sow, AT.toll], false],
    ['the full phase-2 rhythm', [AT.sow, AT.rise, AT.shovel, AT.sow, AT.toll, AT.rise], true],
  ];
  for (const [name, ids, p2] of forced) {
    it(`a movement-only dodger takes no damage from ${name}, forced over and over`, () => {
      for (const seed of [11, 12, 13]) {
        const { sim, f } = setup(seed, { skills: false, hpMul: 40 });
        if (p2) f.ctx.boss!.hp = f.ctx.boss!.maxHp * 0.45;
        run(sim, f, 50, 'dodge', ids);
        const log = f.ctx.brain!.log;
        for (const id of ids) expect(log.filter((x) => x === id).length, id).toBeGreaterThanOrEqual(3);
        expect(sim.stats.damageTaken, `seed ${seed}: ${JSON.stringify(sim.stats.takenBy)}`).toBe(0);
      }
    });
  }

  it('the lamp-posts light after a second beside them and hush nearby bells', () => {
    const { sim, f } = setup(5, { skills: false, hpMul: 40 });
    const a = arenaOf(sim)!;
    const p = a.posts[0];
    sim.hero.x = p.x;
    sim.hero.y = p.y + 30;
    run(sim, f, 1.1, 'still');
    expect(p.lit).toBeGreaterThan(SX.postLit - 0.2);
    // a bell sown beside the lit post is hushed
    sim.addHazard({ shape: 'circle', x: p.x + 60, y: p.y, r: SX.bellR, warn: 2.4, dmg: SX.bellDmg, kind: HZ.bellM });
    run(sim, f, 0.1, 'still');
    expect(sim.hazards.some((z) => z.kind === HZ.bellM && Math.hypot(z.x - p.x, z.y - p.y) < SX.hushR)).toBe(false);
    expect(a.duds.length).toBeGreaterThan(0);
    sim.hero.x = 0;
    sim.hero.y = 0;
    run(sim, f, 13, 'still');
    expect(p.lit).toBe(0);
  });

  it('the automated player with an ordinary level-3 build beats him inside the target time', () => {
    // ordinary build at level 3: starter + four picks (the level-select draft), chosen at random
    const times: number[] = [];
    const hp: number[] = [];
    const starters = ['storm', 'wick'];
    for (const seed of [21, 22, 23, 24, 25, 26, 27, 28]) {
      const st = starters[seed % 2];
      const { sim, f } = setup(seed, { starter: st, level: 5 });
      run(sim, f, 240, 'bot');
      expect(f.won, `seed ${seed} (${st}): ${JSON.stringify(sim.stats.takenBy)} t ${f.t.toFixed(0)} hp ${sim.hero.hp.toFixed(0)} boss ${(f.ctx.boss?.hp ?? 0).toFixed(0)}`).toBe(true);
      times.push(f.t);
      hp.push(sim.hero.hp);
    }
    console.log('[sexton] bot fight times (s):', times.map((t) => t.toFixed(0)).join(', '), '| hero hp left:', hp.map((h) => h.toFixed(0)).join(', '));
    for (const t of times) expect(t).toBeLessThanOrEqual(LEVEL.targetTime[1]);
    const sorted = times.slice().sort((a, b) => a - b);
    const median = (sorted[3] + sorted[4]) / 2;
    expect(median).toBeGreaterThanOrEqual(LEVEL.targetTime[0]);
    expect(median).toBeLessThanOrEqual(LEVEL.targetTime[1]);
  });

  it('is deterministic', () => {
    const go = () => {
      const { sim, f } = setup(31, { starter: 'wick', level: 5 });
      run(sim, f, 60, 'bot');
      return [sim.hero.x, sim.hero.y, sim.hero.hp, f.ctx.boss?.hp ?? -1, f.ctx.brain!.log.join(','), sim.hazards.length].join('|');
    };
    expect(go()).toBe(go());
  });
});

// Boss Rush level 9: The Wyrd Three (Brannoch, Síle, Old Murrin).
// Platform: Node (vitest), cloud machine. Nothing here ran on Android.
//
// The fight runs on the engine through a test-only mode whose runtime wraps
// fight.ts exactly as the Boss Rush rules do.
import { describe, expect, it } from 'vitest';
import { fightBehave, fightDamageMod, fightDeath, fightLate, fightMoveHero, startFight, type Fight } from '../../src/modes/bossrush/fight';
import { LEVEL } from '../../src/modes/bossrush/levels/l09_wyrd';
import { HZ, R, W, insideTri, isActing, safeSpot, weaveCorners, wyrdState, type Strip, type WyrdState } from '../../src/modes/bossrush/levels/l09_wyrd/sim';
import { botInput, greedyPolicy } from '../../src/sim/bot';
import { registerRules } from '../../src/sim/mode';
import { HERO_R, Sim, distToSegment } from '../../src/sim/sim';
import type { Input } from '../../src/sim/types';
import { applyCard, rollCards } from '../../src/sim/upgrades';

const DT = 1 / 60;
const MODE = 'test-bossrush-wyrd';
const REBALANCE: Record<string, number> = { storm: 1.15, moths: 1.35, lance: 1.2, glaive: 1.25, wisps: 1.2 };
const FIGHTS = new WeakMap<Sim, Fight>();
const F = (sim: Sim): Fight => FIGHTS.get(sim)!;

registerRules({
  id: MODE,
  actives: ['storm', 'moths', 'wick', 'lance', 'glaive', 'wisps'],
  starters: ['storm', 'moths', 'wick'],
  passives: ['bright', 'quick', 'wide', 'fleet', 'hearth'],
  init: () => ({
    pacer: { update() {}, hpMul: () => 1 },
    moveHero: (sim, mx, my, ml, dt) => fightMoveHero(F(sim), sim, mx, my, ml, dt),
    behave: (sim, e, dt, dx, dy, d, fr) => fightBehave(F(sim), sim, e, dt, dx, dy, d, fr),
    late: (sim, dt) => fightLate(F(sim), sim, dt),
    // the mode's documented single-target rebalance (docs/BOSS_RUSH_DESIGN.md, card pool)
    damageMod: (sim, e, a, src) => fightDamageMod(F(sim), sim, e, a * (REBALANCE[src] ?? 1), src),
    onEnemyDeath: (sim, e) => {
      if (fightDeath(F(sim), sim, e)) sim.onBossDown(e);
    },
    botScore: (sim, px, py) => LEVEL.arena.botScore!(F(sim).ctx, px, py),
  }),
});

function fight(seed: number, starter = 'storm'): { sim: Sim; f: Fight; a: WyrdState } {
  const sim = new Sim({ seed, mode: MODE });
  sim.chooseStarter(starter);
  const f = startFight(sim, LEVEL);
  FIGHTS.set(sim, f);
  sim.resumeGrace = 0;
  return { sim, f, a: wyrdState(sim)! };
}

/** An ordinary build for level 9: the starter plus the level-select draft (2 x 8 picks), chosen greedily. */
function ordinaryBuild(sim: Sim): void {
  for (let i = 0; i < 16; i++) {
    const cards = rollCards(sim);
    applyCard(sim, cards[greedyPolicy(cards, sim)]);
  }
  sim.hero.hp = sim.hero.maxHp;
}

// ----------------------------------------------------------------- dodger

/** Danger of standing at (px, py) `t` seconds from now. */
function danger(sim: Sim, a: WyrdState, px: number, py: number, t: number): number {
  let s = 0;
  const pad = HERO_R * 0.6 + 8;
  for (const z of sim.hazards) {
    const left = z.warn - z.t;
    let d: number;
    if (z.shape === 'line') d = distToSegment(px, py, z.x, z.y, z.x2, z.y2) - z.r;
    else if (z.shape === 'circle') d = Math.hypot(px - z.x, py - z.y) - z.r;
    else d = Math.abs(Math.hypot(px - z.x, py - z.y) - z.r) - z.ringW / 2;
    if (d < pad + 14) {
      const deep = (pad + 14 - d) / (pad + 14);
      s += (deep * 80 + (d < pad ? 120 : 0)) * (left < t + 0.15 ? 2.5 : 1) / (0.3 + Math.max(0, left));
    }
  }
  for (const n of a.needles) {
    const d = distToSegment(px, py, n.x1, n.y1, n.x2, n.y2) - W.needleHalf;
    if (d < pad + 12) s += 400 + (pad + 12 - d) * 10;
  }
  for (const th of a.threads) {
    const d = distToSegment(px, py, th.x1, th.y1, th.x2, th.y2) - W.threadWall;
    if (d < HERO_R + 10) s += 400 + (HERO_R + 10 - d) * 10;
  }
  if (a.pend) {
    const p = a.pend;
    const d = distToSegment(px, py, p.x1, p.y1, p.x2, p.y2) - W.threadHalf;
    if (d < pad + 14) s += 150;
  }
  const w = a.weave;
  if (w) {
    const cs = weaveCorners({ ...w, k: w.step === 2 ? w.k : 1.08 });
    if (insideTri(px, py, cs)) {
      let edge = Infinity;
      for (let i = 0; i < 3; i++) edge = Math.min(edge, distToSegment(px, py, cs[i][0], cs[i][1], cs[(i + 1) % 3][0], cs[(i + 1) % 3][1]));
      s += (w.step === 0 ? 120 : 600) + edge * 6;
    }
  }
  const rim = Math.hypot(px, py);
  if (rim > R - 70) s += (rim - (R - 70)) * 2;
  // sisters' bodies are harmless, but keep a little room
  for (const si of a.sis) {
    const d = Math.hypot(px - si.e.x, py - si.e.y);
    if (d < 70) s += (70 - d) * 0.5;
  }
  s += rim * 0.01;
  return s;
}

/** A player that only moves: picks the heading whose path stays clearest. */
function dodge(sim: Sim, a: WyrdState, out: Input): Input {
  const h = sim.hero;
  let best = -1;
  let bs = Infinity;
  const N = 24;
  for (let k = 0; k <= N; k++) {
    const dx = k === N ? 0 : Math.cos((k / N) * Math.PI * 2);
    const dy = k === N ? 0 : Math.sin((k / N) * Math.PI * 2);
    let s = 0;
    for (const t of [0.1, 0.25, 0.45]) s += danger(sim, a, h.x + dx * h.speed * t, h.y + dy * h.speed * t, t) * (t === 0.1 ? 1.4 : 1);
    if (k === N) s -= 2;
    if (s < bs) {
      bs = s;
      best = k;
    }
  }
  out.mx = best === N ? 0 : Math.cos((best / N) * Math.PI * 2);
  out.my = best === N ? 0 : Math.sin((best / N) * Math.PI * 2);
  return out;
}

/** Runs the fight with the hero only moving, forcing one pattern again and again. */
function forcePattern(seed: number, id: string, phase: number, seconds: number): { sim: Sim; a: WyrdState; count: number } {
  const { sim, f, a } = fight(seed);
  sim.hero.skills.length = 0;
  const boss = f.ctx.boss!;
  boss.hp = boss.maxHp * (phase === 1 ? 0.99 : phase === 2 ? 0.6 : 0.3);
  const brain = f.ctx.brain!;
  const inp: Input = { mx: 0, my: 0 };
  let seen = brain.log.length;
  brain.force(id);
  let count = 0;
  for (let i = 0; i < seconds * 60 && sim.phase === 'playing'; i++) {
    if (brain.log.length !== seen) {
      seen = brain.log.length;
      if (brain.log[seen - 1] === id) count++;
      brain.force(id);
    }
    dodge(sim, a, inp);
    sim.step(DT, inp);
  }
  return { sim, a, count };
}

// ------------------------------------------------------------------ tests

describe('The Wyrd Three: contract', () => {
  it('is level 9 with three phases, the design-table attacks and its trophy', () => {
    expect(LEVEL.level).toBe(9);
    expect(LEVEL.id).toBe('wyrd');
    expect(LEVEL.bar.name).toBe('The Wyrd Three');
    expect(LEVEL.spec.intro).toBeLessThanOrEqual(3.5);
    expect(LEVEL.spec.phases.length + 1).toBeGreaterThanOrEqual(3);
    expect(LEVEL.spec.rhythm!.length).toBe(3);
    expect(LEVEL.spec.vary).toBeGreaterThanOrEqual(0.15);
    expect(LEVEL.patterns.length).toBeGreaterThanOrEqual(5);
    expect(LEVEL.trophy.id).toBe('threefoldcord');
    expect(LEVEL.enemy.hp).toBe(15000);
    for (const p of LEVEL.patterns) for (const k of p.hz) expect(k >= 900 && k < 1000).toBe(true);
    expect(LEVEL.spec.rhythm![0]).toEqual(['slam', 'dart', 'thread', 'slam', 'dart']);
    expect(LEVEL.spec.rhythm![1]).toEqual(['thread', 'dart', 'quake', 'weave', 'dart']);
  });
});

describe('The Wyrd Three: shared life', () => {
  it('damage to any sister comes off the one life, and the life itself cannot be struck', () => {
    const { sim, f, a } = fight(3);
    sim.hero.skills.length = 0;
    const boss = f.ctx.boss!;
    for (let i = 0; i < 4 * 60; i++) sim.step(DT, { mx: 0, my: 0 });
    expect(f.ctx.brain!.mode).not.toBe('intro');
    // out of every skill's reach
    expect(Math.hypot(boss.x, boss.y)).toBeGreaterThan(R * 3);
    expect(boss.r).toBeLessThan(100);
    const before = boss.hp;
    let total = 0;
    let want = 0;
    for (const s of a.sis) {
      total += sim.damage(s.e, 100, 'wick');
      // the sister whose turn it is passes more of the blow
      want += 100 * (isActing(a, s.who) ? W.passOn : W.passOff);
    }
    expect(total).toBeCloseTo(want, 5);
    expect(sim.damage(boss, 500, 'wick')).toBe(0);
    sim.step(DT, { mx: 0, my: 0 });
    expect(before - boss.hp).toBeCloseTo(want, 5);
    // crowned or not makes a difference
    a.crown = 0;
    const b0 = boss.hp;
    sim.damage(a.sis[0].e, 100, 'wick');
    sim.damage(a.sis[1].e, 100, 'wick');
    sim.step(DT, { mx: 0, my: 0 });
    expect(b0 - boss.hp).toBeCloseTo(100 * (W.passOn + W.passOff), 5);
    for (const s of a.sis) expect(s.e.hp).toBe(s.e.maxHp);
    // the life ends where the last blow fell
    sim.damage(a.sis[1].e, (boss.hp + 5) / W.passOff, 'wick');
    sim.step(DT, { mx: 0, my: 0 });
    expect(f.won).toBe(true);
    expect(sim.boss).toBeNull();
    expect(sim.enemies.filter((e) => !e.dead).length).toBe(0);
  });

  it('nothing hurts them during the entrance', () => {
    const { sim, f, a } = fight(4);
    sim.hero.skills.length = 0;
    sim.step(DT, { mx: 0, my: 0 });
    sim.damage(a.sis[0].e, 400, 'wick');
    sim.step(DT, { mx: 0, my: 0 });
    expect(f.ctx.boss!.hp).toBe(f.ctx.boss!.maxHp);
  });

  it('a thread is cut by 300 damage to its anchor sister', () => {
    const { sim, f, a } = fight(5);
    sim.hero.skills.length = 0;
    sim.hero.maxHp = sim.hero.hp = 1e9;
    f.ctx.brain!.force('thread');
    for (let i = 0; i < 10 * 60 && a.threads.length === 0; i++) sim.step(DT, { mx: 0, my: 0 });
    expect(a.threads.length).toBe(1);
    const th = a.threads[0];
    expect(th.anchor).not.toBe(2);
    sim.damage(a.sis[th.anchor].e, 290, 'wick');
    sim.step(DT, { mx: 0, my: 0 });
    expect(a.threads.length).toBe(1);
    sim.damage(a.sis[th.anchor].e, 20, 'wick');
    sim.step(DT, { mx: 0, my: 0 });
    expect(a.threads.length).toBe(0);
    expect(a.cuts).toBe(1);
  });

  it('a strung thread is a wall the hero cannot walk through', () => {
    const { sim, f, a } = fight(6);
    sim.hero.skills.length = 0;
    sim.hero.maxHp = sim.hero.hp = 1e9;
    f.ctx.brain!.force('thread');
    for (let i = 0; i < 10 * 60 && a.threads.length === 0; i++) sim.step(DT, { mx: 0, my: 0 });
    const th = a.threads[0];
    // stand just off the middle of the thread and walk straight at it
    const mx = (th.x1 + th.x2) / 2;
    const my = (th.y1 + th.y2) / 2;
    const l = Math.hypot(th.x2 - th.x1, th.y2 - th.y1);
    const nx = -(th.y2 - th.y1) / l;
    const ny = (th.x2 - th.x1) / l;
    sim.hero.x = mx + nx * 60;
    sim.hero.y = my + ny * 60;
    const side0 = Math.sign((th.x2 - th.x1) * (sim.hero.y - th.y1) - (th.y2 - th.y1) * (sim.hero.x - th.x1));
    const before = sim.stats.takenBy['hz' + HZ.thread] ?? 0;
    for (let i = 0; i < 60; i++) {
      sim.step(DT, { mx: -nx, my: -ny });
      if (a.threads.length === 0) break;
    }
    const side1 = Math.sign((th.x2 - th.x1) * (sim.hero.y - th.y1) - (th.y2 - th.y1) * (sim.hero.x - th.x1));
    expect(side1).toBe(side0);
    expect((sim.stats.takenBy['hz' + HZ.thread] ?? 0) - before).toBeGreaterThan(0);
  });
});

describe('The Wyrd Three: phases, patterns, warnings', () => {
  it('every phase is reached and every pattern occurs (deterministically)', () => {
    const { sim, f } = fight(7);
    sim.hero.skills.length = 0;
    sim.hero.maxHp = sim.hero.hp = 1e9;
    const boss = f.ctx.boss!;
    const brain = f.ctx.brain!;
    const seen = new Set<string>();
    const phases = new Set<number>();
    for (let i = 0; i < 150 * 60; i++) {
      const t = i * DT;
      // bleed the life down at a steady rate so each phase lasts ~45 s
      if (brain.mode !== 'intro' && boss.hp > 40) boss.hp -= (boss.maxHp / 135) * DT;
      sim.step(DT, botInput(sim));
      phases.add(brain.phase);
      for (const id of brain.log) seen.add(id);
      void t;
    }
    expect([...phases].sort()).toEqual([1, 2, 3]);
    for (const p of LEVEL.patterns) expect(seen.has(p.id), p.id).toBe(true);
  });

  it('warnings: every hazard kind is marked at least 0.7 s ahead (measured)', () => {
    const minWarn: Record<number, number> = {};
    for (const p of LEVEL.patterns) {
      const phase = Math.max(...p.phases);
      const { sim } = forcePatternMeasure(11, p.id, phase, 25, minWarn);
      void sim;
    }
    // print for NOTES.md
    console.log('[wyrd] measured minimum warning by hazard kind:', JSON.stringify(minWarn));
    for (const k of [HZ.slam, HZ.dart, HZ.thread, HZ.quake, HZ.weave]) {
      expect(minWarn[k], String(k)).toBeGreaterThanOrEqual(0.7);
    }
  });
});

function forcePatternMeasure(seed: number, id: string, phase: number, seconds: number, minWarn: Record<number, number>): { sim: Sim } {
  const { sim, f, a } = fight(seed);
  sim.hero.skills.length = 0;
  sim.hero.maxHp = sim.hero.hp = 1e9;
  const boss = f.ctx.boss!;
  boss.hp = boss.maxHp * (phase === 1 ? 0.99 : phase === 2 ? 0.6 : 0.3);
  const brain = f.ctx.brain!;
  let seen = brain.log.length;
  brain.force(id);
  const inp: Input = { mx: 0, my: 0 };
  const known = new Set<number>();
  for (let i = 0; i < seconds * 60; i++) {
    if (brain.log.length !== seen) {
      seen = brain.log.length;
      brain.force(id);
    }
    sim.step(DT, dodge(sim, a, inp));
    for (const z of sim.hazards) {
      if (known.has(z.id)) continue;
      known.add(z.id);
      // time from when the mark appeared to when it lands
      const w = z.warn - z.t + DT;
      minWarn[z.kind] = Math.min(minWarn[z.kind] ?? Infinity, Math.round(w * 1000) / 1000);
    }
  }
  return { sim };
}

describe('The Wyrd Three: avoidable (a player who only moves takes no damage)', () => {
  const cases: [string, number][] = [
    ['slam', 1],
    ['dart', 1],
    ['thread', 1],
    ['quake', 2],
    ['weave', 2],
    ['dart', 2],
    ['together', 3],
    ['weave', 3],
  ];
  for (const [id, phase] of cases) {
    it(`${id} in phase ${phase}, forced again and again`, () => {
      for (const seed of [1, 2, 3]) {
        const { sim, count } = forcePattern(seed, id, phase, 40);
        expect(count, `${id} seed ${seed}`).toBeGreaterThanOrEqual(4);
        expect(sim.stats.damageTaken, `${id} seed ${seed}: ${JSON.stringify(sim.stats.takenBy)}`).toBe(0);
      }
    });
  }

  it('the phase-3 rhythm as written (together-turns and weaves) is survivable untouched', () => {
    for (const seed of [4, 5]) {
      const { sim, f, a } = fight(seed);
      sim.hero.skills.length = 0;
      f.ctx.boss!.hp = f.ctx.boss!.maxHp * 0.3;
      const inp: Input = { mx: 0, my: 0 };
      for (let i = 0; i < 60 * 60 && sim.phase === 'playing'; i++) sim.step(DT, dodge(sim, a, inp));
      expect(sim.stats.damageTaken, JSON.stringify(sim.stats.takenBy)).toBe(0);
    }
  });

  it('together: they stand apart around Wick before the count, all three act, and a reachable safe spot is left', () => {
    let turns = 0;
    let falls = 0;
    // walkers: the bot, one who keeps to the rim, one who runs from side to side, one who stands still
    const walk = [
      (sim: Sim) => botInput(sim),
      (sim: Sim): Input => {
        const t = Math.atan2(sim.hero.y, sim.hero.x);
        return { mx: Math.cos(t) * 0.5 - Math.sin(t), my: Math.sin(t) * 0.5 + Math.cos(t) };
      },
      (sim: Sim): Input => ({ mx: Math.sin(sim.time * 0.5) > 0 ? 1 : -1, my: 0.2 }),
      (): Input => ({ mx: 0, my: 0 }),
    ];
    for (const [w, go] of walk.entries()) {
      for (const seed of [8, 9, 10]) {
        const { sim, f, a } = fight(seed);
        sim.hero.skills.length = 0;
        sim.hero.maxHp = sim.hero.hp = 1e9;
        f.ctx.boss!.hp = f.ctx.boss!.maxHp * 0.3;
        const brain = f.ctx.brain!;
        let counted = -1;
        let marked = -1;
        let begun = -1;
        let at = 0;
        const tag = `walker ${w} seed ${seed}`;
        for (let i = 0; i < 40 * 60; i++) {
          sim.step(DT, go(sim));
          const n = brain.log.length;
          if (brain.current?.id !== 'together') continue;
          if (begun !== n) {
            begun = n;
            at = sim.time;
          }
          if (a.count === 0 && a.step === 0) expect(sim.hazards.length, `${tag}: nothing is marked while they walk`).toBe(0);
          if (a.count === 1 && counted !== n) {
            // the count begins: three separate places, all inside, none on top of Wick, reached without dawdling
            counted = n;
            expect(sim.time - at, tag).toBeLessThan(2.5);
            for (let p = 0; p < 3; p++) {
              const e = a.sis[p].e;
              const q = a.sis[(p + 1) % 3].e;
              expect(Math.hypot(e.x - q.x, e.y - q.y), tag).toBeGreaterThanOrEqual(260);
              expect(Math.hypot(e.x, e.y), tag).toBeLessThanOrEqual(R - 36);
              expect(Math.hypot(e.x - sim.hero.x, e.y - sim.hero.y), tag).toBeGreaterThan(120);
              expect(Math.hypot(e.x - sim.hero.x, e.y - sim.hero.y), tag).toBeLessThan(460);
            }
          }
          if (a.step === 1 && marked !== n) {
            marked = n;
            turns++;
            expect(counted, tag).toBe(n);
            expect(sim.hazards.map((z) => z.kind).sort(), tag).toEqual([HZ.slam, HZ.dart, HZ.thread]);
            const strips: Strip[] = sim.hazards.map((z) => ({ x1: z.x, y1: z.y, x2: z.x2, y2: z.y2, r: z.r }));
            const reach = sim.hero.speed * (W.togetherDartWarn - 0.25);
            expect(safeSpot(a, sim.hero.x, sim.hero.y, strips, reach), tag).not.toBeNull();
          }
        }
        falls += sim.stats.extra.wyrdPlanFallback ?? 0;
      }
    }
    console.log(`[wyrd] together-turns checked: ${turns}`);
    expect(turns).toBeGreaterThan(30);
    expect(falls).toBe(0);
  });

  it('a sister comes near Wick before a turn of her own, however far off he is', () => {
    for (const [id, who, phase] of [['slam', 0, 1], ['dart', 1, 1], ['thread', 2, 1], ['quake', 0, 2]] as [string, number, number][]) {
      for (const run of [0, 1]) {
        const { sim, f, a } = fight(12);
        sim.hero.skills.length = 0;
        sim.hero.maxHp = sim.hero.hp = 1e9;
        const boss = f.ctx.boss!;
        const brain = f.ctx.brain!;
        for (let i = 0; i < 3.2 * 60; i++) sim.step(DT, { mx: 0, my: 0 });
        boss.hp = boss.maxHp * (phase === 1 ? 0.99 : 0.6);
        // far south, against the rim (and running along it the second time)
        sim.hero.x = 0;
        sim.hero.y = R - 30;
        sim.hazards.length = 0;
        brain.interrupt(0);
        brain.force(id);
        let i = 0;
        for (; i < 5 * 60 && sim.hazards.length === 0; i++) sim.step(DT, { mx: run, my: 0.3 * run });
        const e = a.sis[who].e;
        expect(sim.hazards.length, `${id} is marked within ${(i / 60).toFixed(1)} s`).toBeGreaterThan(0);
        expect(Math.hypot(e.x - sim.hero.x, e.y - sim.hero.y), id).toBeLessThan(320);
      }
    }
  });
});

describe('The Wyrd Three: an ordinary build beats them in the intended time', () => {
  it('twelve seeds, automated player, ordinary level-9 build (starter + 16 draft picks)', () => {
    const times: number[] = [];
    let wins = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const starter = ['storm', 'moths', 'wick'][seed % 3];
      const { sim, f } = fight(seed, starter);
      ordinaryBuild(sim);
      const inp: Input = { mx: 0, my: 0 };
      let guard = 0;
      while (!f.won && sim.phase !== 'defeat' && f.t < 400 && guard++ < 400 * 60 * 2) {
        if (sim.phase === 'levelup') {
          sim.chooseCard(greedyPolicy(sim.cards, sim));
          continue;
        }
        sim.step(DT, botInput(sim, inp));
      }
      const build = sim.hero.skills.map((s) => s.id + s.tier + (s.evolved ? 'E' : '')).join(',');
      console.log(`[wyrd] seed ${seed} ${starter}: won=${f.won} t=${f.t.toFixed(1)} hp=${sim.hero.hp.toFixed(0)}/${sim.hero.maxHp} build=${build} life=${(f.ctx.boss?.hp ?? 0).toFixed(0)} ph=${f.ctx.brain?.phase} taken=${JSON.stringify(sim.stats.takenBy)}`);
      if (f.won) wins++;
      times.push(f.won ? f.t : Infinity);
    }
    const sorted = [...times].sort((x, y) => x - y);
    const median = (sorted[5] + sorted[6]) / 2;
    const inside = times.filter((t) => t >= LEVEL.targetTime[0] && t <= LEVEL.targetTime[1]).length;
    console.log(`[wyrd] wins ${wins}/12, median ${median.toFixed(1)} s, inside target ${inside}/12`);
    expect(wins).toBeGreaterThanOrEqual(11);
    expect(median).toBeGreaterThanOrEqual(LEVEL.targetTime[0]);
    expect(median).toBeLessThanOrEqual(LEVEL.targetTime[1]);
    expect(inside).toBeGreaterThanOrEqual(6);
  }, 120_000);
});

describe('The Wyrd Three: determinism', () => {
  it('the same seed and inputs give the same fight', () => {
    const run = () => {
      const { sim, f } = fight(21, 'wick');
      ordinaryBuild(sim);
      for (let i = 0; i < 60 * 60; i++) {
        if (sim.phase === 'levelup') sim.chooseCard(0);
        sim.step(DT, botInput(sim));
      }
      return [f.ctx.boss?.hp ?? 0, sim.hero.x, sim.hero.y, sim.hero.hp, f.ctx.brain!.log.join(',')];
    };
    expect(run()).toEqual(run());
  });
});

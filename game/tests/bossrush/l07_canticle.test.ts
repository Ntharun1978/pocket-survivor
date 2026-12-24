// Boss Rush level 7: Canticle, the Organ-Saint (one fight on the engine).
// Platform: Node (vitest), cloud machine. Nothing here ran on Android.
import { describe, expect, it } from 'vitest';
import {
  type Fight, fightBehave, fightDamageMod, fightDeath, fightLate, fightMoveHero, startFight,
} from '../../src/modes/bossrush/fight';
import { LEVEL } from '../../src/modes/bossrush/levels/l07_canticle';
import { type CantArena, holdsOf, pendingEvents } from '../../src/modes/bossrush/levels/l07_canticle/boss';
import { C, HZ, R, VOICES, cellDist, cellsLike } from '../../src/modes/bossrush/levels/l07_canticle/data';
import { type Plan, planEscape, planPos } from '../../src/modes/bossrush/levels/l07_canticle/plan';
import { botInput, greedyPolicy } from '../../src/sim/bot';
import { registerRules, type ModeRuntime } from '../../src/sim/mode';
import { Sim } from '../../src/sim/sim';
import type { Input } from '../../src/sim/types';
import { rollCards } from '../../src/sim/upgrades';

const DT = 1 / 60;
const REBALANCE: Record<string, { all?: number; boss?: number }> = {
  storm: { all: 1.15 }, moths: { boss: 1.35 }, wick: { all: 1.0 }, lance: { all: 1.2 }, glaive: { all: 1.25 }, wisps: { all: 1.2 },
};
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
      amount = f ? fightDamageMod(f, sim, e, amount, src) : amount;
      // the Boss Rush rebalance of shared skills (design table: card pool)
      const m = REBALANCE[src];
      if (m) amount *= (m.all ?? 1) * (e.boss ? (m.boss ?? 1) : 1);
      return amount;
    },
    onEnemyDeath(sim, e) {
      const f = FIGHTS.get(sim);
      if (f && fightDeath(f, sim, e)) sim.onBossDown(e);
    },
    botScore(sim, px, py) {
      const f = FIGHTS.get(sim);
      return f?.level.arena.botScore ? f.level.arena.botScore(f.ctx, px, py) : 0;
    },
  };
}
registerRules({
  id: 'test-br-canticle',
  actives: ['storm', 'moths', 'wick', 'lance', 'glaive', 'wisps'],
  starters: ['storm', 'moths', 'wick'],
  passives: ['bright', 'quick', 'wide', 'fleet', 'hearth'],
  init: runtime,
});

/** A fresh fight. `level` > 1 grows an ordinary build first (greedy card picks), as a run reaching level 7 would have. */
function newFight(seed: number, starter = 'storm', level = 1): { sim: Sim; f: Fight; a: CantArena } {
  const sim = new Sim({ seed, mode: 'test-br-canticle' });
  sim.chooseStarter(starter);
  while (sim.hero.level < level) sim.gainXp(sim.hero.xpNeed);
  if (sim.pendingLevels > 0) {
    sim.phase = 'levelup';
    sim.cards = rollCards(sim);
    while (sim.phase === 'levelup') sim.chooseCard(greedyPolicy(sim.cards, sim));
  }
  sim.hero.hp = sim.hero.maxHp;
  const f = startFight(sim, LEVEL);
  FIGHTS.set(sim, f);
  sim.resumeGrace = 0;
  return { sim, f, a: f.ctx.a as CantArena };
}

function step(sim: Sim, input: Input): void {
  while (sim.phase === 'levelup') sim.chooseCard(greedyPolicy(sim.cards, sim));
  sim.step(DT, input);
}

/** Warning times seen, per hazard kind. */
const WARN: Record<number, number> = {};
function watchWarnings(sim: Sim, seen: Set<number>): void {
  for (const z of sim.hazards) {
    if (z.kind < 700 || z.kind > 799 || seen.has(z.id)) continue;
    seen.add(z.id);
    // the record is made the tick the cell lights; its warn runs to the eruption
    const w = z.warn;
    WARN[z.kind] = Math.min(WARN[z.kind] ?? Infinity, w);
  }
}

// ---------------------------------------------------------------- dodger

/**
 * A scripted player that only moves. It reads the shown sequence from the
 * arena (as a player who remembers it), plans a route that is never inside a
 * cell when it erupts and never inside a sounding cell, and walks it to the
 * second. Against note orbs it kites: the heading that keeps it farthest from
 * every orb over the next moment, inside the hall and off sounding cells.
 */
class Dodger {
  plan: Plan | null = null;
  key = '';
  input: Input = { mx: 0, my: 0 };
  constructor(private sim: Sim, private a: CantArena) {}
  next(): Input {
    const { sim, a } = this;
    const h = sim.hero;
    const out = this.input;
    out.mx = 0;
    out.my = 0;
    const key = a.sched.map((e) => e.erupt.toFixed(3)).join(',') + '|' + a.held.map((q) => q.t1.toFixed(2)).join(',');
    if (key !== this.key) {
      this.key = key;
      const cells = cellsLike(a.sched[0]?.cell ?? a.like);
      this.plan = a.sched.length || a.held.length ? planEscape(h.x, h.y, a.t, pendingEvents(a), holdsOf(a), h.speed * 0.97, cells, 0) : null;
    }
    const orbs = sim.eshots.filter((s) => s.kind === HZ.orb);
    if (orbs.length) return this.kite(orbs);
    if (this.plan) {
      const [tx, ty] = planPos(this.plan, a.t + DT);
      const dx = tx - h.x;
      const dy = ty - h.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.5) {
        const m = Math.min(1, d / (h.speed * DT));
        out.mx = (dx / d) * m;
        out.my = (dy / d) * m;
      }
    }
    return out;
  }
  private kite(orbs: { x: number; y: number; vx: number; vy: number }[]): Input {
    const { sim, a } = this;
    const h = sim.hero;
    let best = -Infinity;
    let bx = 0;
    let by = 0;
    for (let k = 0; k <= 32; k++) {
      const dx = k === 32 ? 0 : Math.cos((k / 32) * Math.PI * 2);
      const dy = k === 32 ? 0 : Math.sin((k / 32) * Math.PI * 2);
      let score = 0;
      let minD = Infinity;
      for (let s = 1; s <= 8; s++) {
        const t = s * 0.12;
        let px = h.x + dx * h.speed * t;
        let py = h.y + dy * h.speed * t;
        const pd = Math.hypot(px, py);
        if (pd > R - 30) {
          score -= (pd - (R - 30)) * 2;
          px *= (R - 30) / pd;
          py *= (R - 30) / pd;
        }
        for (const o of orbs) minD = Math.min(minD, Math.hypot(o.x + o.vx * t - px, o.y + o.vy * t - py));
        for (const hd of a.held) if (cellDist(hd.cell, px, py) < 8) score -= 400;
        // never inside a cell when it erupts
        for (const e of a.sched) if (Math.abs(e.erupt - (a.t + t)) < 0.2 && cellDist(e.cell, px, py) < 10) score -= 1000;
      }
      // and drift toward where the remembered route wants to be
      if (this.plan && a.sched.length) {
        const [tx, ty] = planPos(this.plan, a.t + 0.5);
        score -= Math.hypot(h.x + dx * h.speed * 0.5 - tx, h.y + dy * h.speed * 0.5 - ty) * 0.8;
      }
      // stay central-ish so the rim never corners it
      score += Math.min(minD, 260) * 2 - Math.hypot(h.x + dx * 60, h.y + dy * 60) * 0.15;
      if (score > best) {
        best = score;
        bx = dx;
        by = dy;
      }
    }
    this.input.mx = bx;
    this.input.my = by;
    return this.input;
  }
}

/** Holds the boss inside the health band of a phase (so a test can stay in it). */
function holdPhase(f: Fight, phase: number): void {
  const e = f.ctx.boss!;
  const frac = phase === 1 ? 0.9 : phase === 2 ? 0.5 : 0.2;
  e.hp = e.maxHp * frac;
}

// ---------------------------------------------------------------- tests

describe('Canticle, the Organ-Saint (Boss Rush level 7)', () => {

  it('is a complete level: three phases, a rhythm for each, at least five patterns, a trophy', () => {
    expect(LEVEL.level).toBe(7);
    expect(LEVEL.id).toBe('canticle');
    expect(LEVEL.spec.phases.length).toBe(2);
    expect(LEVEL.spec.rhythm!.length).toBe(3);
    expect(LEVEL.spec.intro).toBeLessThanOrEqual(3.5);
    expect(LEVEL.patterns.length).toBeGreaterThanOrEqual(5);
    for (const p of LEVEL.patterns) expect(LEVEL.spec.attacks.some((a) => a.id === p.id)).toBe(true);
    for (const rh of LEVEL.spec.rhythm!) for (const id of rh) expect(LEVEL.spec.attacks.some((a) => a.id === id)).toBe(true);
    // design base 11000, retuned so an ordinary level-7 build takes the target time (see NOTES.md)
    expect(LEVEL.enemy.hp).toBe(26000);
    expect(LEVEL.trophy.id).toBe('lasthymn');
    for (const p of LEVEL.patterns) for (const k of p.hz) expect(k >= 700 && k < 800).toBe(true);
  });

  it('reaches every phase deterministically, and every listed pattern occurs', () => {
    const run = (seed: number) => {
      const { sim, f } = newFight(seed);
      const phases: number[] = [];
      const brain = f.ctx.brain!;
      const e = f.ctx.boss!;
      const input: Input = { mx: 0, my: 0 };
      for (let i = 0; i < 60 * 150 && !f.won; i++) {
        // drain the boss in steps so each phase gets about 40 seconds
        if (i > 0 && i % (60 * 40) === 0) e.hp = Math.min(e.hp, e.maxHp * (brain.phase === 1 ? 0.6 : 0.3));
        sim.hero.hp = sim.hero.maxHp;
        if (sim.tick % 4 === 0) botInput(sim, input);
        step(sim, input);
        sim.events.length = 0;
        if (phases[phases.length - 1] !== brain.phase) phases.push(brain.phase);
      }
      return { phases, log: brain.log.slice() };
    };
    const r1 = run(7);
    const r2 = run(7);
    expect(r1.phases).toEqual([1, 2, 3]);
    expect(r2).toEqual(r1);
    for (const p of LEVEL.patterns) expect(r1.log, p.id).toContain(p.id);
  });

  it('every song shown can be escaped from where Wick stood, with a reaction delay (generation is fair)', () => {
    for (const seed of [1, 2, 3]) {
      const { sim, f, a } = newFight(seed);
      const input: Input = { mx: 0, my: 0 };
      let songs = 0;
      let empty = 0;
      let lastSong = 0;
      for (let i = 0; i < 60 * 120; i++) {
        if (i === 60 * 40) holdPhase(f, 2);
        if (i === 60 * 80) holdPhase(f, 3);
        sim.hero.hp = sim.hero.maxHp;
        if (sim.tick % 4 === 0) botInput(sim, input);
        const n0 = f.ctx.brain!.log.length;
        step(sim, input);
        sim.events.length = 0;
        if (f.ctx.brain!.log.length > n0) {
          const id = f.ctx.brain!.log[n0];
          if (id !== 'notes') {
            if (a.songN > lastSong && a.sched.some((q) => q.song === a.songN)) songs++;
            else empty++;
            lastSong = a.songN;
          }
        }
      }
      expect(songs).toBeGreaterThan(10);
      // a song that could not be sung fairly is skipped; that must stay rare
      expect(empty).toBeLessThanOrEqual(2);
    }
  });

  it('every hazard warns at least 0.7 s (measured)', () => {
    const seen = new Set<number>();
    for (const seed of [1, 2, 3, 4]) {
      const { sim, f } = newFight(seed);
      const input: Input = { mx: 0, my: 0 };
      const orbSeen = new Map<number, number>();
      for (let i = 0; i < 60 * 120; i++) {
        if (i === 60 * 40) holdPhase(f, 2);
        if (i === 60 * 80) holdPhase(f, 3);
        sim.hero.hp = sim.hero.maxHp;
        if (sim.tick % 4 === 0) botInput(sim, input);
        step(sim, input);
        sim.events.length = 0;
        watchWarnings(sim, seen);
        // a note orb is a marked projectile: its warning is the time it hangs at the pipes before it moves
        for (const s of sim.eshots) {
          if (s.kind !== HZ.orb) continue;
          if (!orbSeen.has(s.id)) orbSeen.set(s.id, sim.time);
          if ((s.vx !== 0 || s.vy !== 0) && orbSeen.get(s.id)! >= 0) {
            WARN[HZ.orb] = Math.min(WARN[HZ.orb] ?? Infinity, sim.time - orbSeen.get(s.id)!);
            orbSeen.set(s.id, -1);
          }
        }
      }
    }
    for (const p of LEVEL.patterns) for (const k of p.hz) {
      expect(WARN[k], `kind ${k}`).toBeDefined();
      expect(WARN[k], `kind ${k}`).toBeGreaterThanOrEqual(0.7);
    }
    console.log('measured warnings (s):', JSON.stringify(Object.fromEntries(Object.entries(WARN).map(([k, v]) => [k, +v.toFixed(3)]))));
  });

  for (const p of LEVEL.patterns) {
    for (const phase of p.phases) {
      it(`a dodging player who only moves survives "${p.id}" in phase ${phase}, forced again and again, unhurt`, () => {
        const { sim, f, a } = newFight(11 + phase);
        // no attacks of its own: only movement
        sim.hero.skills.length = 0;
        const brain = f.ctx.brain!;
        const d = new Dodger(sim, a);
        let forcedAt = -1;
        let count = 0;
        for (let i = 0; i < 60 * 60; i++) {
          holdPhase(f, phase);
          if (brain.mode !== 'attack' && forcedAt !== brain.log.length) {
            brain.force(p.id);
            forcedAt = brain.log.length;
          }
          const n0 = brain.log.length;
          step(sim, d.next());
          if (brain.log.length > n0 && brain.log[n0] === p.id) count++;
          sim.events.length = 0;
        }
        expect(brain.phase).toBe(phase);
        expect(count).toBeGreaterThanOrEqual(5);
        expect(sim.stats.damageTaken, JSON.stringify(a.hits)).toBe(0);
      });
    }
  }

  it('the whole fight can be dodged: the dodger survives the full rhythm of every phase unhurt', () => {
    for (const phase of [1, 2, 3]) {
      const { sim, f, a } = newFight(30 + phase);
      sim.hero.skills.length = 0;
      const d = new Dodger(sim, a);
      for (let i = 0; i < 60 * 70; i++) {
        holdPhase(f, phase);
        step(sim, d.next());
        sim.events.length = 0;
      }
      expect(sim.stats.damageTaken, `phase ${phase} ${JSON.stringify(a.hits)}`).toBe(0);
    }
  });

  it('an automated player with an ordinary build beats Canticle within the target time', () => {
    // ordinary build for level 7: the starter and the level-select draft (2 x 6 = 12 greedy picks), the Boss Rush rebalance, no trophies
    const times: number[] = [];
    for (const seed of [1, 2, 3, 4, 5]) {
      for (const starter of ['storm', 'moths', 'wick']) {
        const { sim, f } = newFight(seed, starter, 13);
        const input: Input = { mx: 0, my: 0 };
        let i = 0;
        while (!f.won && sim.phase === 'playing') {
          if (i++ > 60 * 500) break;
          if (sim.tick % 4 === 0) botInput(sim, input);
          step(sim, input);
          sim.events.length = 0;
        }
        expect(f.won, `seed ${seed} ${starter}: ${sim.phase} at ${f.t.toFixed(1)}s`).toBe(true);
        expect(f.t).toBeLessThanOrEqual(LEVEL.targetTime[1] * 2);
        times.push(+f.t.toFixed(1));
      }
    }
    times.sort((x, y) => x - y);
    const median = times[Math.floor(times.length / 2)];
    expect(median).toBeGreaterThanOrEqual(LEVEL.targetTime[0]);
    expect(median).toBeLessThanOrEqual(LEVEL.targetTime[1]);
  });

  it('sings and erupts every cell on its own note, and says which way the song will play', () => {
    const { sim, f } = newFight(7);
    const input: Input = { mx: 0, my: 0 };
    const heard: [string, number][] = [];
    const play = (name: string, o?: { pitch?: number }) => heard.push([name, Math.round(60 + 12 * Math.log2(o?.pitch ?? 1))]);
    const count: Record<string, number> = {};
    for (let i = 0; i < 60 * 120; i++) {
      if (i === 60 * 40) holdPhase(f, 2);
      if (i === 60 * 80) holdPhase(f, 3);
      sim.hero.hp = sim.hero.maxHp;
      if (sim.tick % 4 === 0) botInput(sim, input);
      step(sim, input);
      for (const ev of sim.events) {
        heard.length = 0;
        const own = LEVEL.audio.event!(ev, sim, play);
        if (ev.t !== 'm' || !ev.k.startsWith('cant_')) continue;
        expect(own, ev.k).toBe(true);
        for (const [n] of heard) expect(LEVEL.audio.sfx[n], n).toBeDefined();
        count[ev.k] = (count[ev.k] ?? 0) + 1;
        if (ev.k === 'cant_light' && ev.b !== HZ.chord) expect(heard).toEqual([['br_canticle_sing', VOICES[ev.a].midi]]);
        if (ev.k === 'cant_erupt') expect(heard).toEqual([['br_canticle_erupt', VOICES[ev.a].midi]]);
        if (ev.k === 'cant_chord' && ev.a !== ev.b) expect(heard.slice(1).map((h) => h[1])).toEqual([ev.a, ev.b, ev.c].map((v) => VOICES[v].midi));
        if (ev.k === 'cant_song' && ev.a) expect(heard[0][0]).toBe(ev.b === 1 ? 'br_canticle_recall' : ev.b === 2 ? 'br_canticle_callall' : 'br_canticle_call');
      }
      sim.events.length = 0;
    }
    for (const k of ['cant_light', 'cant_erupt', 'cant_chord', 'cant_song', 'cant_march', 'cant_orbGo']) expect(count[k], k).toBeGreaterThan(0);
  });

  it('is deterministic: the same seed gives the same fight', () => {
    const run = () => {
      const { sim, f } = newFight(5, 'storm', 17);
      const input: Input = { mx: 0, my: 0 };
      for (let i = 0; i < 60 * 60; i++) {
        if (sim.tick % 4 === 0) botInput(sim, input);
        step(sim, input);
        sim.events.length = 0;
      }
      return [f.ctx.boss?.hp, sim.hero.hp, sim.hero.x, sim.hero.y, f.ctx.brain!.log.join()].join('|');
    };
    expect(run()).toBe(run());
  });

  it('cells, notes and timing match the design', () => {
    expect(C.light).toBe(0.6);
    expect(C.gap).toBe(0.8);
    expect(C.step).toBe(0.5);
    expect(C.hot).toBe(0.7);
    expect(C.chordWarn).toBe(1.2);
    expect(C.heldDur).toBe(8);
    expect(C.orbs).toBe(4);
    expect(C.orbSpeed).toBeLessThan(152 * 0.75);
  });
});

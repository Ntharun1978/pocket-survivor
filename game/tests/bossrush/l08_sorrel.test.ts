// Level 8 of The Ten Wards: Mother Sorrel, the Briar Queen (Node, vitest).
// A test-only mode wraps one Boss Rush fight (fight.ts) so the engine runs it.
import { describe, expect, it } from 'vitest';
import { fightDamageMod, fightDeath, fightBehave, fightLate, fightMoveHero, startFight, walkInArena, type Fight } from '../../src/modes/bossrush/fight';
import { LEVEL } from '../../src/modes/bossrush/levels/l08_sorrel';
import { cellAt, cellXY, mantle, reachable, type SorrelArena } from '../../src/modes/bossrush/levels/l08_sorrel/sim';
import { HZ, SR, THORN_SRC } from '../../src/modes/bossrush/levels/l08_sorrel/data';
import { botInput, greedyPolicy } from '../../src/sim/bot';
import { hasRules, registerRules, type ModeRuntime } from '../../src/sim/mode';
import { HERO_R, Sim, distToSegment } from '../../src/sim/sim';
import type { Input } from '../../src/sim/types';

const MODE = 'test-br-sorrel';
const FIGHTS = new WeakMap<Sim, Fight>();

function runtime(): ModeRuntime {
  return {
    pacer: { update() {}, hpMul: () => 1 },
    moveHero(sim, mx, my, ml, dt) {
      const f = FIGHTS.get(sim);
      if (f) fightMoveHero(f, sim, mx, my, ml, dt);
      else walkInArena(sim, LEVEL.arenaR, mx, my, dt);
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
      return f && LEVEL.arena.botScore ? LEVEL.arena.botScore(f.ctx, px, py) : 0;
    },
  };
}

if (!hasRules(MODE))
  registerRules({
    id: MODE,
    actives: ['storm', 'moths', 'wick', 'wisps', 'lance', 'glaive'],
    starters: ['storm', 'moths', 'wick'],
    passives: ['bright', 'quick', 'wide', 'fleet', 'hearth'],
    init: runtime,
  });

const still: Input = { mx: 0, my: 0 };

/** A fresh fight. `picks` level-ups are taken (greedy) before it begins: the build. */
function makeFight(seed: number, starter = 'storm', picks = 0): { sim: Sim; f: Fight } {
  const sim = new Sim({ seed, mode: MODE });
  sim.chooseStarter(starter);
  for (let n = 0; n < picks; n++) {
    sim.gainXp(sim.hero.xpNeed);
    sim.step(1 / 60, still);
    while (sim.phase === 'levelup') sim.chooseCard(greedyPolicy(sim.cards, sim));
  }
  sim.hero.hp = sim.hero.maxHp;
  const f = startFight(sim, LEVEL);
  FIGHTS.set(sim, f);
  return { sim, f };
}

/**
 * Ordinary builds for level 8: the level-select draft gives 2 x 7 = 14 picks;
 * these spend 15 (three actives at tiers 4 / 3 / 2 and four passives), no evolution.
 */
const BUILDS: Record<string, [Record<string, number>, Record<string, number>]> = {
  storm: [{ storm: 3, wick: 3, glaive: 2 }, { bright: 2, quick: 2, hearth: 2, fleet: 2 }],
  wick: [{ wick: 4, lance: 3, wisps: 2 }, { bright: 2, quick: 2, hearth: 2, fleet: 1 }],
  moths: [{ moths: 4, storm: 3, glaive: 2 }, { bright: 2, quick: 2, hearth: 2, fleet: 1 }],
};

/** A fresh fight with one of the ordinary builds. */
function makeBuiltFight(seed: number, build: string): { sim: Sim; f: Fight } {
  const sim = new Sim({ seed, mode: MODE });
  const [act, pas] = BUILDS[build];
  const ids = Object.keys(act);
  sim.chooseStarter(ids[0]);
  for (const id of ids) {
    const s = sim.skill(id) ?? sim.addSkill(id);
    s.tier = act[id];
  }
  for (const id in pas) sim.hero.passives[id] = pas[id];
  sim.hero.level = 15;
  sim.recomputeMods();
  sim.hero.hp = sim.hero.maxHp;
  const f = startFight(sim, LEVEL);
  FIGHTS.set(sim, f);
  return { sim, f };
}

const arenaOf = (f: Fight): SorrelArena => f.ctx.a as SorrelArena;

/** Runs the ordinary automated player until the boss falls, the hero falls or time runs out. */
function runBot(sim: Sim, f: Fight, maxT: number, onStep?: () => void): void {
  const input: Input = { mx: 0, my: 0 };
  const dt = 1 / 60;
  let guard = 0;
  while (f.t < maxT && guard++ < maxT * 60 * 3) {
    if (sim.phase === 'levelup') {
      sim.chooseCard(greedyPolicy(sim.cards, sim));
      continue;
    }
    if (sim.phase !== 'playing') break;
    if (sim.tick % 4 === 0) botInput(sim, input);
    sim.step(dt, input);
    sim.events.length = 0;
    onStep?.();
  }
}

// ------------------------------------------------------------ the dodger

const DIRS = 24;

/**
 * A scripted player that only moves. It looks at every marked hazard and the
 * marked and standing thorn and walks where nothing will land; during the rose
 * wheel it keeps beyond the spokes' reach.
 */
function dodgeInput(sim: Sim, f: Fight, out: Input): Input {
  const h = sim.hero;
  const a = arenaOf(f);
  const boss = f.ctx.boss;
  let best = -1;
  let bs = -Infinity;
  const sp = h.speed;
  const hereK = cellAt(h.x, h.y);
  const onMark = hereK >= 0 && a.pend[hereK] > 0;
  for (let k = 0; k <= DIRS; k++) {
    const dx = k < DIRS ? Math.cos((k / DIRS) * Math.PI * 2) : 0;
    const dy = k < DIRS ? Math.sin((k / DIRS) * Math.PI * 2) : 0;
    let score = 0;
    for (const s of [0.1, 0.25, 0.45, 0.7]) {
      let px = h.x + dx * sp * s;
      let py = h.y + dy * sp * s;
      const r = Math.hypot(px, py);
      if (r > SR.arenaR - HERO_R - 4) {
        score -= 30;
        px *= (SR.arenaR - HERO_R - 4) / r;
        py *= (SR.arenaR - HERO_R - 4) / r;
      }
      const c = cellAt(px, py);
      if (c >= 0) {
        if (a.thorn[c]) score -= 2000;
        // marked thorn is never crossed (only left, when it was marked under him)
        else if (a.pend[c] > 0) score -= onMark ? 200 + 300 / (a.pend[c] + 0.2) : 1500;
      }
      for (const z of sim.hazards) {
        const rem = z.warn - z.t;
        // where Wick is when this lands: on the path if it lands before s, at s after
        if (rem > s + 0.35) continue;
        let d = 0;
        let lim = 0;
        if (z.shape === 'circle') {
          d = Math.hypot(px - z.x, py - z.y);
          lim = z.r + HERO_R + 10;
          if (d < lim) score -= 1000 + (lim - d) * 10;
        } else if (z.shape === 'line') {
          d = distToSegment(px, py, z.x, z.y, z.x2, z.y2);
          lim = z.r + HERO_R + 10;
          if (d < lim) score -= 1000 + (lim - d) * 10;
        } else {
          d = Math.abs(Math.hypot(px - z.x, py - z.y) - z.r);
          lim = z.ringW / 2 + HERO_R + 14;
          if (d < lim) score -= 1000 + (lim - d) * 10;
        }
      }
      // far-off hazards still nudge
      for (const z of sim.hazards) {
        if (z.shape === 'circle' && Math.hypot(px - z.x, py - z.y) < z.r + 20) score -= 40;
        if (z.shape === 'line' && distToSegment(px, py, z.x, z.y, z.x2, z.y2) < z.r + 20) score -= 40;
        if (z.shape === 'ring' && Math.abs(Math.hypot(px - z.x, py - z.y) - z.r) < z.ringW / 2 + 30) score -= 60;
      }
      if (boss) {
        const bd = Math.hypot(px - boss.x, py - boss.y);
        // while she runs her marked lane the mark says where she will be: no need to back into thorn
        const room = a.att === 'drag' ? HERO_R + 14 : 70;
        if (bd < boss.r + room) score -= 600 + (boss.r + room - bd) * 8;
        if (a.wheel.on) {
          const wd = Math.hypot(px - a.wheel.cx, py - a.wheel.cy);
          if (wd < SR.wheelLen + 40) score -= 200 + (SR.wheelLen + 40 - wd) * 2;
        }
      }
      // keep room around: count open neighbour cells
      if (c >= 0) {
        const i0 = c % a.n;
        const j0 = (c / a.n) | 0;
        for (let dj = -2; dj <= 2; dj++)
          for (let di = -2; di <= 2; di++) {
            const q = (j0 + dj) * a.n + i0 + di;
            if (q < 0 || q >= a.n * a.n || !a.inside[q] || a.thorn[q] || a.pend[q] > 0) score -= 3;
          }
      }
      for (const e of sim.enemies) if (!e.dead && !e.boss && Math.hypot(px - e.x, py - e.y) < e.r + 30) score -= 300;
    }
    // drift toward the middle of the open ground
    score -= Math.hypot(h.x + dx * 30, h.y + dy * 30) * 0.02;
    if (score > bs) {
      bs = score;
      best = k;
    }
  }
  out.mx = best < DIRS ? Math.cos((best / DIRS) * Math.PI * 2) : 0;
  out.my = best < DIRS ? Math.sin((best / DIRS) * Math.PI * 2) : 0;
  return out;
}


// ------------------------------------------------------------------ helpers

/** The biggest patch of open floor (cells), wherever it is. */
function reach(a: SorrelArena, sim: Sim): number {
  return reachable(a, sim.hero.x, sim.hero.y);
}

function largestOpen(a: SorrelArena): number {
  const n = a.n;
  const seen = new Uint8Array(n * n);
  let best = 0;
  const q: number[] = [];
  for (let s = 0; s < n * n; s++) {
    if (seen[s] || !a.inside[s] || a.thorn[s] || a.pend[s] > 0) continue;
    let size = 0;
    q.length = 0;
    q.push(s);
    seen[s] = 1;
    while (q.length) {
      const k = q.pop()!;
      size++;
      const i = k % n;
      const j = (k / n) | 0;
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (i + di < 0 || i + di >= n || j + dj < 0 || j + dj >= n) continue;
          const o = (j + dj) * n + i + di;
          if (seen[o] || !a.inside[o] || a.thorn[o] || a.pend[o] > 0) continue;
          seen[o] = 1;
          q.push(o);
        }
    }
    best = Math.max(best, size);
  }
  return best;
}

/** Records the warning of every hazard kind and of every thorn cell (time marked before it grew). */
class WarnMeter {
  hz: Record<number, number> = {};
  seen = new Set<number>();
  markStart = new Map<number, number>();
  thornMin = Infinity;
  grewUnmarked = 0;
  observe(sim: Sim, f: Fight): void {
    for (const z of sim.hazards) {
      if (this.seen.has(z.id)) continue;
      this.seen.add(z.id);
      this.hz[z.kind] = Math.min(this.hz[z.kind] ?? Infinity, z.warn - z.t);
    }
    const a = arenaOf(f);
    for (let k = 0; k < a.n * a.n; k++) {
      if (a.pend[k] > 0 && !this.markStart.has(k)) this.markStart.set(k, f.t);
      if (a.thorn[k] && a.age[k] === 0) {
        const s0 = this.markStart.get(k);
        if (s0 === undefined) this.grewUnmarked++;
        else this.thornMin = Math.min(this.thornMin, f.t - s0);
      }
      if (!(a.pend[k] > 0)) this.markStart.delete(k);
    }
  }
}

const WARN_FLOOR = 0.7;

function stepIn(sim: Sim, input: Input): void {
  while (sim.phase === 'levelup') sim.chooseCard(0);
  sim.step(1 / 60, input);
  sim.events.length = 0;
}

/** A fight against a boss that cannot be hurt by the hero (no skills) at a given phase. */
function dodgeFight(seed: number, phase: number): { sim: Sim; f: Fight } {
  const { sim, f } = makeFight(seed, 'storm', 0);
  sim.hero.skills.length = 0;
  const boss = f.ctx.boss!;
  // the entrance first
  const input: Input = { mx: 0, my: 0 };
  while (f.ctx.brain!.mode === 'intro') stepIn(sim, dodgeInput(sim, f, input));
  if (phase >= 2) boss.hp = boss.maxHp * 0.6;
  if (phase >= 3) boss.hp = boss.maxHp * 0.3;
  return { sim, f };
}

// -------------------------------------------------------------------- tests

const ALL_IDS = LEVEL.patterns.map((p) => p.id);

describe('Level 8: Mother Sorrel, the Briar Queen', () => {
  it('meets the contract: three phases, seven distinct patterns, a rhythm for every phase, kinds 800-899', () => {
    expect(LEVEL.level).toBe(8);
    expect(LEVEL.id).toBe('sorrel');
    expect(LEVEL.spec.phases.length + 1).toBeGreaterThanOrEqual(3);
    expect(LEVEL.patterns.length).toBeGreaterThanOrEqual(5);
    expect(LEVEL.spec.rhythm!.length).toBe(3);
    expect(LEVEL.spec.intro).toBeLessThanOrEqual(3.5);
    expect(LEVEL.spec.vary).toBeGreaterThanOrEqual(0.15);
    expect(LEVEL.spec.vary).toBeLessThanOrEqual(0.3);
    for (const p of LEVEL.patterns) {
      expect(LEVEL.spec.attacks.some((x) => x.id === p.id), p.id).toBe(true);
      for (const k of p.hz) expect(k >= 800 && k < 900, `${p.id} ${k}`).toBe(true);
    }
    // every rhythm entry is an attack of that phase
    LEVEL.spec.rhythm!.forEach((r, i) => {
      for (const id of r) expect(LEVEL.spec.attacks.find((x) => x.id === id)!.phases).toContain(i + 1);
    });
    expect(LEVEL.trophy.id).toBe('thornward');
    expect(LEVEL.enemy.hp).toBe(12500);
    expect(LEVEL.targetTime[0]).toBeGreaterThanOrEqual(150);
    expect(LEVEL.targetTime[1]).toBeLessThanOrEqual(240);
  });

  it('reaches every phase deterministically and uses every pattern; open floor is never sealed', () => {
    const { sim, f } = makeBuiltFight(1, 'storm');
    const meter = new WarnMeter();
    let minLargest = Infinity;
    const phaseAt: number[] = [];
    runBot(sim, f, 300, () => {
      meter.observe(sim, f);
      const a = arenaOf(f);
      if (!a.dead) minLargest = Math.min(minLargest, largestOpen(a));
      const p = f.ctx.brain?.phase ?? 0;
      if (!phaseAt[p]) phaseAt[p] = f.t;
    });
    expect(f.won).toBe(true);
    expect(phaseAt[2]).toBeGreaterThan(0);
    expect(phaseAt[3]).toBeGreaterThan(phaseAt[2]);
    const log = f.ctx.brain!.log;
    for (const id of ALL_IDS) expect(log, id).toContain(id);
    expect(minLargest).toBeGreaterThanOrEqual(SR.minOpen);
    expect(meter.grewUnmarked).toBe(0);
    // the rhythm, not a random draw: phase 1 opens creep, bloom, snare
    expect(log.slice(0, 3)).toEqual(['creep', 'bloom', 'snare']);
    console.log('[l08] phases at', phaseAt.map((t) => t?.toFixed(1)).join(' / '), 'won at', f.t.toFixed(1));
  });

  it('every warning lasts at least 0.7 s (thorn is marked at least 0.8 s before it grows)', () => {
    const meter = new WarnMeter();
    for (const seed of [1, 2]) {
      const { sim, f } = makeBuiltFight(seed, 'wick');
      runBot(sim, f, 300, () => meter.observe(sim, f));
    }
    // and each pattern on its own, from the dodging runs
    for (const p of LEVEL.patterns) {
      const { sim, f } = dodgeFight(3, Math.max(...p.phases));
      const input: Input = { mx: 0, my: 0 };
      for (let i = 0; i < 60 * 20; i++) {
        if (f.ctx.brain!.mode === 'idle') f.ctx.brain!.force(p.id);
        stepIn(sim, dodgeInput(sim, f, input));
        meter.observe(sim, f);
      }
    }
    const out: string[] = [];
    for (const p of LEVEL.patterns)
      for (const k of p.hz) {
        expect(meter.hz[k], `${p.id} (${k}) seen`).toBeDefined();
        expect(meter.hz[k], `${p.id} (${k})`).toBeGreaterThanOrEqual(WARN_FLOOR);
        out.push(`${p.id} ${k}: ${meter.hz[k].toFixed(2)} s`);
      }
    expect(meter.thornMin).toBeGreaterThanOrEqual(0.8);
    expect(meter.grewUnmarked).toBe(0);
    out.push(`thorn growth mark: ${meter.thornMin.toFixed(2)} s`);
    console.log('[l08] warnings\n' + out.join('\n'));
  });

  for (const p of LEVEL.patterns) {
    it(`a player who only moves survives "${p.name}" forced again and again with no damage`, () => {
      for (const seed of [11, 12]) {
        const ph = Math.max(...p.phases);
        const { sim, f } = dodgeFight(seed, ph);
        const brain = f.ctx.brain!;
        const input: Input = { mx: 0, my: 0 };
        const hp0 = sim.hero.hp;
        let wasIdle = false;
        const before = brain.log.length;
        let minReach = Infinity;
        for (let i = 0; i < 60 * 45 && sim.phase === 'playing'; i++) {
          const idle = brain.mode === 'idle';
          if (idle && !wasIdle) {
            const att = LEVEL.spec.attacks.find((x) => x.id === p.id)!;
            if (!att.ready || att.ready((brain as any).ctx)) brain.force(p.id);
            else (brain as any).rest = 1e9;
          }
          if (idle && (brain as any).rest > 1e8) {
            const att = LEVEL.spec.attacks.find((x) => x.id === p.id)!;
            if (!att.ready || att.ready((brain as any).ctx)) {
              (brain as any).rest = 0;
              brain.force(p.id);
            }
          }
          wasIdle = idle;
          // housekeeping between repeats (not the player's doing): a full bed of blooms is
          // cleared away without burning, and a finished overgrowth is cleared, so both repeat
          if (p.id === 'bloom') {
            const blooms = sim.enemies.filter((e) => !e.dead && e.kind === 'sorrel_bloom');
            if (blooms.length >= SR.bloomMax && idle) for (const e of blooms.slice(0, 2)) e.dead = true;
          }
          if (p.id === 'overgrow' && idle && brain.log[brain.log.length - 1] === 'overgrow' && !sim.hazards.length) {
            const a = arenaOf(f);
            a.thorn.fill(0);
          }
          stepIn(sim, dodgeInput(sim, f, input));
          minReach = Math.min(minReach, arenaOf(f).minReach);
        }
        const times = brain.log.slice(before).filter((x) => x === p.id).length;
        expect(times, `${p.id} seed ${seed} occurrences`).toBeGreaterThanOrEqual(p.id === 'overgrow' ? 2 : 4);
        expect(sim.stats.damageTaken, `${p.id} seed ${seed}: ${JSON.stringify(sim.stats.takenBy)}`).toBe(0);
        expect(sim.hero.hp).toBe(hp0);
        expect(minReach).toBeGreaterThanOrEqual(SR.minOpen);
      }
    }, 60000);
  }

  it('an automated player with an ordinary level-8 build beats her within the target time', () => {
    const times: string[] = [];
    for (const build of ['storm', 'wick'])
      for (const seed of [1, 2, 3, 4, 5]) {
        const { sim, f } = makeBuiltFight(seed, build);
        let minLargest = Infinity;
        runBot(sim, f, 400, () => {
          const a = arenaOf(f);
          if (!a.dead) minLargest = Math.min(minLargest, largestOpen(a));
        });
        times.push(`${build}/${seed}: ${f.t.toFixed(0)} s, hp ${sim.hero.hp.toFixed(0)}/${sim.hero.maxHp}`);
        expect(f.won, `${build} ${seed}`).toBe(true);
        expect(f.t, `${build} ${seed}`).toBeGreaterThanOrEqual(LEVEL.targetTime[0]);
        expect(f.t, `${build} ${seed}`).toBeLessThanOrEqual(LEVEL.targetTime[1]);
        expect(minLargest).toBeGreaterThanOrEqual(SR.minOpen);
      }
    console.log('[l08] bot times\n' + times.join('\n'));
  }, 120000);

  it('cutting a bloom burns back every thorn within 160', () => {
    const { sim, f } = makeFight(4, 'storm', 0);
    const a = arenaOf(f);
    // a patch of thorn round a bloom
    for (let k = 0; k < a.n * a.n; k++) {
      const [x, y] = cellXY(k % a.n, (k / a.n) | 0);
      if (a.inside[k] && Math.hypot(x - 300, y - 100) < 260) a.thorn[k] = 1;
    }
    const b = sim.spawnEnemy('sorrel_bloom', 300, 100);
    sim.damage(b, 1e6, 'other');
    expect(b.dead).toBe(true);
    for (let k = 0; k < a.n * a.n; k++) {
      const [x, y] = cellXY(k % a.n, (k / a.n) | 0);
      const d = Math.hypot(x - 300, y - 100);
      if (d <= 150) expect(a.thorn[k]).toBe(0);
      if (a.inside[k] && d > 175 && d < 250) expect(a.thorn[k]).toBe(1);
    }
    expect(a.burned).toBeGreaterThan(40);
  });

  it('standing thorn slows and stings; a snare roots; a gust pushes and does not hurt', () => {
    const { sim, f } = makeFight(5, 'storm', 0);
    sim.hero.skills.length = 0;
    const a = arenaOf(f);
    const h = sim.hero;
    sim.resumeGrace = 0;
    h.x = 0;
    h.y = 200;
    const k = cellAt(h.x, h.y);
    a.thorn[k] = 1;
    // standing in it: 10 damage, at most once per 0.8 s, and walking is slowed
    stepIn(sim, { mx: 0, my: 0 });
    expect(sim.stats.takenBy[THORN_SRC]).toBe(SR.thornTouch);
    const x0 = h.x;
    stepIn(sim, { mx: 1, my: 0 });
    expect(h.x - x0).toBeCloseTo(h.speed * SR.thornSlow / 60, 3);
    a.thorn[k] = 0;
    // a snare at his feet roots him
    h.iframes = 0;
    a.snares.push(sim.addHazard({ shape: 'circle', x: h.x, y: h.y, r: SR.snareR, warn: 0.05, dmg: SR.snareDmg, kind: 803 }));
    for (let i = 0; i < 6; i++) stepIn(sim, { mx: 0, my: 0 });
    expect(a.rootT).toBeGreaterThan(1);
    const x1 = h.x;
    stepIn(sim, { mx: 1, my: 0 });
    expect(h.x).toBe(x1);
    a.rootT = 0;
    // a gust lane pushes him along it
    const taken = sim.stats.damageTaken;
    h.iframes = 0;
    const z = sim.addHazard({ shape: 'line', x: h.x, y: h.y - 100, x2: h.x, y2: h.y + 600, r: SR.pollenHalf, warn: 0.05, dmg: 0, kind: 804 });
    a.gusts.push({ z, dx: 0, dy: 1 });
    const y0 = h.y;
    for (let i = 0; i < 40; i++) stepIn(sim, { mx: 0, my: 0 });
    expect(h.y - y0).toBeGreaterThan(80);
    expect(sim.stats.damageTaken).toBe(taken);
  });

  it('her briar mantle thins as the floor is won back', () => {
    const { f } = makeFight(6, 'storm', 0);
    const a = arenaOf(f);
    a.openFrac = 1;
    const open = mantle(a);
    a.openFrac = 0.4;
    expect(mantle(a)).toBeLessThan(open);
  });

  // ------------------------------------------------------ fair marks

  /** Steps with the hero standing still, untouched by grace, until `stop` or `max` seconds. */
  function stand(sim: Sim, max: number, step: () => boolean | void): void {
    for (let i = 0; i < max * 60; i++) {
      stepIn(sim, still);
      if (step()) return;
    }
  }

  /**
   * The test's own check, by the engine's exact hit rules: from here, with 0.18 s
   * to react, does some straight walk come through every mark that lands in the
   * next second without a hit and without entering thorn?
   */
  function wayOut(sim: Sim, a: SorrelArena): boolean {
    const h = sim.hero;
    const slop = HERO_R * 0.6;
    const k0 = cellAt(h.x, h.y);
    for (let q = 0; q < 72 * 14; q++) {
      const an = ((q % 72) / 72) * Math.PI * 2;
      const len = ((q / 72) | 0) * 0.08;
      let ok = true;
      let x = h.x;
      let y = h.y;
      for (let t = 0; t <= 1 && ok; t += 1 / 60) {
        if (t > 0.18 && t <= 0.18 + len) {
          const v = (h.speed * (a.thorn[cellAt(x, y)] ? SR.thornSlow : 1)) / 60;
          x += Math.cos(an) * v;
          y += Math.sin(an) * v;
        }
        const k = cellAt(x, y);
        if (k !== k0 && (k < 0 || a.thorn[k] || (a.pend[k] > 0 && a.pend[k] <= t))) ok = false;
        for (const z of sim.hazards) {
          const left = z.warn - z.t;
          if (z.dmg <= 0 || left > t || left <= t - 1 / 60) continue;
          const d = z.shape === 'line' ? distToSegment(x, y, z.x, z.y, z.x2, z.y2) - z.r : z.shape === 'circle' ? Math.hypot(x - z.x, y - z.y) - z.r : Math.abs(Math.hypot(x - z.x, y - z.y) - z.r) - z.ringW / 2;
          if (d < slop) ok = false;
        }
      }
      if (ok) return true;
    }
    return false;
  }

  it('phase 3: a player caught by the first snare is not struck by a second; one who slips it meets another', () => {
    for (let seed = 21; seed < 31; seed++) {
      const { sim, f } = dodgeFight(seed, 3);
      const a = arenaOf(f);
      const brain = f.ctx.brain!;
      // let the overgrowth that opens the phase pass, then stand in the middle
      const input: Input = { mx: 0, my: 0 };
      for (let i = 0; i < 60 * 12 && !(brain.phase === 3 && brain.log.includes('overgrow') && brain.mode === 'idle'); i++) stepIn(sim, dodgeInput(sim, f, input));
      const setUp = () => {
        a.thorn.fill(0);
        a.pend.fill(0);
        sim.hazards.length = 0;
        for (const e of sim.enemies) if (!e.boss) e.dead = true;
        sim.hero.x = 0;
        sim.hero.y = 200;
        f.ctx.boss!.x = 0;
        f.ctx.boss!.y = -200;
        a.rootT = a.freeT = 0;
        sim.hero.iframes = 0;
        brain.interrupt(0);
        brain.force('snare');
      };
      setUp();
      const before = sim.stats.takenBy['hz' + HZ.snare] ?? 0;
      const marks = new Set<number>();
      let rooted = 0;
      stand(sim, SR.snareWarn + SR.rootT + 0.6, () => {
        for (const z of sim.hazards) if (z.kind === HZ.snare) marks.add(z.id);
        if (a.rootT > 0) {
          rooted++;
          expect(sim.hazards.filter((z) => z.dmg > 0).length, `seed ${seed}: marks on a rooted player`).toBe(0);
        }
      });
      expect(rooted).toBeGreaterThan(60);
      expect(marks.size).toBe(1);
      expect((sim.stats.takenBy['hz' + HZ.snare] ?? 0) - before).toBe(SR.snareDmg);
      // walking out of the first: the second still comes, with its whole warning
      setUp();
      marks.clear();
      for (let i = 0; i < 60 * 1.5; i++) {
        stepIn(sim, { mx: 1, my: 0 });
        for (const z of sim.hazards)
          if (z.kind === HZ.snare && !marks.has(z.id)) {
            marks.add(z.id);
            expect(z.warn).toBe(SR.snareWarn);
          }
      }
      expect(marks.size).toBe(2);
    }
  });

  it('nothing new is aimed at a rooted player, nor until 0.4 s after', () => {
    for (let seed = 21; seed < 27; seed++) {
      const { sim, f } = dodgeFight(seed, 1);
      const a = arenaOf(f);
      const brain = f.ctx.brain!;
      sim.hazards.length = 0;
      sim.hero.x = 0;
      sim.hero.y = 200;
      // two open blooms whose moment falls inside the root, and a boss about to attack
      for (const x of [-250, 250]) {
        const b = sim.spawnEnemy('sorrel_bloom', x, 250);
        b.state = 1;
        b.t = 2;
        b.t2 = 0.3 + (x > 0 ? 0.4 : 0);
      }
      a.thorn.fill(0);
      a.pend.fill(0);
      a.rootT = SR.rootT;
      brain.interrupt(0.5);
      brain.force('creep');
      let free = -1;
      let firstSeed = -1;
      let firstCreep = -1;
      let t = 0;
      stand(sim, 4, () => {
        t += 1 / 60;
        if (free < 0 && a.rootT <= 0) free = t;
        for (const z of sim.hazards) {
          if (z.kind === HZ.seed && firstSeed < 0) firstSeed = t;
          if (z.kind === HZ.creep && firstCreep < 0) firstCreep = t;
        }
      });
      expect(free).toBeGreaterThan(1);
      expect(firstSeed - free, 'seed').toBeGreaterThanOrEqual(SR.aimAfterRoot - 0.02);
      expect(firstCreep - free, 'creep').toBeGreaterThanOrEqual(SR.aimAfterRoot - 0.02);
      // held, not lost
      expect(firstSeed - free).toBeLessThan(1);
      expect(firstCreep - free).toBeLessThan(1);
    }
  });

  it('drag: wherever her body touches while she runs is marked until she has passed, and she strikes once', () => {
    for (let seed = 31; seed < 37; seed++) {
      const { sim, f } = dodgeFight(seed, 2);
      const a = arenaOf(f);
      const brain = f.ctx.brain!;
      const boss = f.ctx.boss!;
      const input: Input = { mx: 0, my: 0 };
      for (let i = 0; i < 60 * 8 && !(brain.log.includes('uproot') && brain.mode === 'idle'); i++) stepIn(sim, dodgeInput(sim, f, input));
      sim.hazards.length = 0;
      a.thorn.fill(0);
      a.pend.fill(0);
      for (const e of sim.enemies) if (!e.boss) e.dead = true;
      brain.interrupt(0);
      brain.force('drag');
      while (brain.current?.id !== 'drag') stepIn(sim, still);
      expect(sim.hazards.filter((z) => z.kind === HZ.drag).every((z) => z.warn >= SR.dragWarn)).toBe(true);
      // the reach of a mark and the reach of her touch
      expect(SR.dragHalf + HERO_R * 0.6).toBeGreaterThanOrEqual(boss.r + HERO_R - 3);
      // he stands in the lane, a third of the way along
      const { x0, y0, x1, y1 } = a.drag;
      sim.hero.x = x0 + (x1 - x0) * 0.4;
      sim.hero.y = y0 + (y1 - y0) * 0.4;
      sim.hero.iframes = 0;
      const before = sim.stats.damageTaken;
      let ran = 0;
      let thorn = 0;
      stand(sim, 4, () => {
        if (brain.current?.id !== 'drag') return true;
        thorn = sim.stats.takenBy[THORN_SRC] ?? 0;
        if (brain.t < SR.dragWarn + 0.02) return;
        ran++;
        const L = Math.hypot(x1 - x0, y1 - y0);
        const ux = (x1 - x0) / L;
        const uy = (y1 - y0) / L;
        const left = Math.hypot(x1 - boss.x, y1 - boss.y);
        // the lane from her middle to its end is still marked, across her whole width
        for (let d = 6; d <= left; d += 10)
          for (const o of [-SR.dragHalf + 1, 0, SR.dragHalf - 1]) {
            const px = boss.x + ux * d - uy * o;
            const py = boss.y + uy * d + ux * o;
            expect(sim.hazards.some((z) => z.kind === HZ.drag && distToSegment(px, py, z.x, z.y, z.x2, z.y2) <= z.r), `seed ${seed} at ${d}, ${o}`).toBe(true);
          }
        // and her touch does nothing the mark does not
        expect(sim.stats.takenBy.sorrel ?? 0).toBe(0);
        return;
      });
      expect(ran).toBeGreaterThan(30);
      expect(sim.stats.damageTaken - before - thorn).toBe(SR.dragDmg);
      expect(boss.dmg).toBe(SR.bossDmg);
    }
  });

  it('a pollen puff goes down the marked lane, not after the player', () => {
    const { sim, f } = dodgeFight(41, 1);
    const brain = f.ctx.brain!;
    brain.interrupt(0);
    brain.force('pollen');
    let warned = NaN;
    let puff = NaN;
    for (let i = 0; i < 60 * 2; i++) {
      sim.step(1 / 60, { mx: 1, my: 0 });
      for (const e of sim.events) {
        if (e.t === 'm' && e.k === 'sr_gustwarn') warned = e.a;
        if (e.t === 'm' && e.k === 'sr_gust') puff = e.a;
      }
      sim.events.length = 0;
    }
    expect(warned).not.toBeNaN();
    expect(puff).toBe(warned);
  });

  it('a bloom holds its seed while the lane would leave nowhere to go, and spits once there is room', () => {
    const { sim, f } = dodgeFight(51, 1);
    const a = arenaOf(f);
    f.ctx.brain!.interrupt(1e9);
    // a dead end one cell wide, the bloom at its mouth: the lane would fill it
    const [x, y] = cellXY(15, 20);
    const wall = (wide: number) => {
      a.pend.fill(0);
      for (let k = 0; k < a.n * a.n; k++) {
        const [cx, cy] = cellXY(k % a.n, (k / a.n) | 0);
        a.thorn[k] = a.inside[k] && Math.abs(cx - x) < 260 && Math.abs(cy - y) < 260 && !(Math.abs(cy - y) < 10 + 40 * wide && cx < x + 280) ? 1 : 0;
      }
    };
    const put = () => {
      sim.hero.x = x;
      sim.hero.y = y;
    };
    wall(0);
    put();
    const b = sim.spawnEnemy('sorrel_bloom', x + 250, y);
    b.state = 1;
    b.t = 2;
    b.t2 = 0.1;
    const seeds = () => sim.hazards.filter((z) => z.kind === HZ.seed).length;
    stand(sim, 3, () => {
      put();
      expect(seeds()).toBe(0);
    });
    expect(a.heldSeeds).toBe(1);
    // three cells wide: room to step aside
    wall(1);
    put();
    let after = -1;
    let t = 0;
    stand(sim, 1, () => {
      t += 1 / 60;
      if (seeds()) after = t;
      return after > 0;
    });
    expect(after).toBeGreaterThan(0);
    expect(after).toBeLessThan(0.3);
  });

  it('no seed is marked during the wheel, the drag or the overgrowth without a way out', () => {
    let n = 0;
    const bad: string[] = [];
    for (const id of ['wheel', 'drag', 'overgrow'])
      for (const seed of [61, 62, 63, 64, 65, 66, 67, 68, 69, 70]) {
        const { sim, f } = dodgeFight(seed, id === 'drag' ? 2 : 3);
        const a = arenaOf(f);
        const brain = f.ctx.brain!;
        const seen = new Set<number>();
        // he wanders carelessly and close, so that marks often crowd him
        for (let i = 0; i < 60 * 40; i++) {
          if (brain.mode === 'idle' && brain.t < 0.02) brain.force(id);
          if (id === 'overgrow' && brain.mode === 'idle') a.thorn.fill(0);
          if (sim.enemies.filter((e) => !e.dead && !e.boss).length < 3) {
            const an = i * 0.7;
            const b = sim.spawnEnemy('sorrel_bloom', Math.cos(an) * 330, Math.sin(an) * 330);
            b.t2 = 1;
          }
          sim.hero.hp = sim.hero.maxHp;
          const w = i * 0.011;
          stepIn(sim, { mx: Math.cos(w * 2.3), my: Math.sin(w * 1.7) });
          for (const z of sim.hazards)
            if (z.kind === HZ.seed && !seen.has(z.id)) {
              seen.add(z.id);
              n++;
              expect(a.rootT).toBeLessThanOrEqual(0);
              if (!wayOut(sim, a)) bad.push(`${id} ${seed} at ${f.t.toFixed(2)}`);
            }
        }
      }
    expect(n).toBeGreaterThan(40);
    expect(bad, `${bad.length} of ${n}`).toEqual([]);
  }, 30000);

  it('is deterministic', () => {
    const run = () => {
      const { sim, f } = makeBuiltFight(7, 'wick');
      runBot(sim, f, 120);
      const a = arenaOf(f);
      return [f.t.toFixed(4), sim.hero.x.toFixed(4), sim.hero.y.toFixed(4), f.ctx.boss?.hp.toFixed(3), a.grown, a.burned, f.ctx.brain!.log.join(',')].join('|');
    };
    expect(run()).toBe(run());
  });
});

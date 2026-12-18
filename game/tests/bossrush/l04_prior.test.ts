// Level 4 of The Ten Wards: Sir Pellam, the Iron Prior (Node).
import { describe, expect, it } from 'vitest';
import { fightBehave, fightDamageMod, fightDeath, fightLate, fightMoveHero, startFight, walkInArena, type Fight } from '../../src/modes/bossrush/fight';
import { LEVEL } from '../../src/modes/bossrush/levels/l04_prior';
import { HZ, KIND, PR } from '../../src/modes/bossrush/levels/l04_prior/data';
import { angDiff, arenaOf, inArc, type PriorArena } from '../../src/modes/bossrush/levels/l04_prior/sim';
import { botInput, greedyPolicy } from '../../src/sim/bot';
import { registerRules } from '../../src/sim/mode';
import { HERO_R, Sim, distToSegment } from '../../src/sim/sim';
import type { Input } from '../../src/sim/types';

// ------------------------------------------------------------ test-only mode

const MODE = 'test-br-prior';
interface Holder {
  f: Fight | null;
}
registerRules({
  id: MODE,
  actives: ['storm', 'moths', 'wick', 'lance', 'glaive', 'wisps'],
  starters: ['storm', 'moths', 'wick'],
  passives: ['bright', 'quick', 'wide', 'fleet', 'hearth'],
  init(sim) {
    const hold: Holder = { f: null };
    sim.ms = hold;
    return {
      pacer: { update() {}, hpMul: () => 1 },
      moveHero(s, mx, my, ml, dt) {
        if (hold.f) fightMoveHero(hold.f, s, mx, my, ml, dt);
        else walkInArena(s, LEVEL.arenaR, mx, my, dt);
      },
      behave: (s, e, dt, dx, dy, d, frozen) => (hold.f ? fightBehave(hold.f, s, e, dt, dx, dy, d, frozen) : 0),
      onEnemyDeath(s, e) {
        if (hold.f && fightDeath(hold.f, s, e)) s.onBossDown(e);
      },
      late(s, dt) {
        if (hold.f) fightLate(hold.f, s, dt);
      },
      damageMod: (s, e, amount, src) => (hold.f ? fightDamageMod(hold.f, s, e, amount, src) : amount),
      botScore: (_s, px, py) => (hold.f?.level.arena.botScore ? hold.f.level.arena.botScore(hold.f.ctx, px, py) : 0),
    };
  },
});

const DT = 1 / 60;
const still: Input = { mx: 0, my: 0 };

/** A fresh fight. `picks` level-ups are taken with the greedy policy first (an ordinary build). */
function setup(seed: number, starter = 'storm', picks = 0): { sim: Sim; f: Fight; a: PriorArena } {
  const sim = new Sim({ seed, mode: MODE });
  sim.chooseStarter(starter);
  for (let k = 0; k < picks; k++) {
    sim.gainXp(sim.hero.xpNeed);
    sim.step(DT, still);
    while (sim.phase === 'levelup') sim.chooseCard(greedyPolicy(sim.cards, sim));
  }
  const f = startFight(sim, LEVEL);
  (sim.ms as Holder).f = f;
  sim.events.length = 0;
  return { sim, f, a: arenaOf(sim) };
}

function noSkills(sim: Sim): void {
  sim.hero.skills.length = 0;
}

function boss(f: Fight) {
  return f.ctx.boss!;
}

/** Steps until `until` says stop or the clock runs out. Takes level-up cards greedily. */
function run(sim: Sim, f: Fight, seconds: number, ctrl: (sim: Sim, out: Input) => void, each?: () => void, until?: () => boolean): void {
  const input: Input = { mx: 0, my: 0 };
  const end = sim.time + seconds;
  let guard = 0;
  while (sim.time < end && guard++ < seconds * 60 * 3) {
    if (sim.phase === 'levelup') {
      sim.chooseCard(greedyPolicy(sim.cards, sim));
      continue;
    }
    if (sim.phase !== 'playing') break;
    ctrl(sim, input);
    sim.step(DT, input);
    sim.events.length = 0;
    each?.();
    if (until?.()) break;
  }
  void f;
}

// ------------------------------------------------------------ the dodger

const DIRS = 24;
/**
 * A scripted player that only walks. Every tick it scores 24 headings and
 * standing still by sampling where it would be over the next 0.4 s against
 * every live mark (engine hazards and the level's sweep arcs, each weighted by
 * how soon it lands), the pillars, the javelin walls and the rim, and by how
 * close it is to a preferred distance from the knight.
 */
function dodger(prefer: number, behind = false) {
  return (sim: Sim, out: Input): void => {
    const h = sim.hero;
    const f = (sim.ms as Holder).f!;
    const a = arenaOf(sim);
    const b = f.ctx.boss;
    let best = -Infinity;
    let bx = 0;
    let by = 0;
    for (let k = 0; k <= DIRS; k++) {
      const dx = k === DIRS ? 0 : Math.cos((k / DIRS) * Math.PI * 2);
      const dy = k === DIRS ? 0 : Math.sin((k / DIRS) * Math.PI * 2);
      let score = 0;
      for (const tau of [0.06, 0.14, 0.24, 0.4, 0.6, 0.85]) {
        let px = h.x + dx * h.speed * tau;
        let py = h.y + dy * h.speed * tau;
        const d0 = Math.hypot(px, py);
        if (d0 > PR.arenaR - HERO_R) {
          score -= 40;
          px *= (PR.arenaR - HERO_R) / d0;
          py *= (PR.arenaR - HERO_R) / d0;
        }
        for (const z of sim.hazards) {
          const rem = z.warn - z.t - tau;
          let inside = false;
          const pad = HERO_R + 9;
          if (z.shape === 'circle') inside = Math.hypot(px - z.x, py - z.y) < z.r + pad;
          else if (z.shape === 'line') inside = distToSegment(px, py, z.x, z.y, z.x2, z.y2) < z.r + pad;
          else inside = Math.abs(Math.hypot(px - z.x, py - z.y) - z.r) < z.ringW / 2 + pad;
          if (inside && rem > -0.1) score -= rem < 0.12 ? 3000 : 600 / (rem + 0.2);
        }
        for (const z of a.arcs) {
          const rem = z.warn - z.t - tau;
          if (inArc(z, px, py, HERO_R + 9) && rem > -0.1) score -= rem < 0.12 ? 3000 : 600 / (rem + 0.2);
        }
        for (const p of a.pillars) if (Math.hypot(px - p.x, py - p.y) < p.r + HERO_R + 4) score -= 30;
        for (const w of a.walls) if (distToSegment(px, py, w.x1, w.y1, w.x2, w.y2) < PR.jav.wallHalf + HERO_R + 4) score -= 30;
      }
      const px = h.x + dx * h.speed * 0.25;
      const py = h.y + dy * h.speed * 0.25;
      if (b) {
        const d = Math.hypot(px - b.x, py - b.y);
        score -= Math.abs(d - prefer) * 0.4;
        if (behind) {
          const to = Math.atan2(py - b.y, px - b.x);
          score -= Math.abs(angDiff(to, a.face + Math.PI)) * 10;
        }
      }
      const rim = Math.hypot(px, py);
      if (rim > PR.arenaR - 90) score -= (rim - (PR.arenaR - 90)) * 0.6;
      if (k === DIRS) score += 0.5;
      if (score > best) {
        best = score;
        bx = dx;
        by = dy;
      }
    }
    out.mx = bx;
    out.my = by;
  };
}

/** Keeps the brain doing one attack over and over. */
function forcer(f: Fight, id: string): () => void {
  return () => {
    const br = f.ctx.brain!;
    if (br.mode === 'idle' && !(br as unknown as { forced: string[] }).forced.length) br.force(id);
  };
}

// ------------------------------------------------------------ the tests

describe('Level 4: Sir Pellam, the Iron Prior', () => {
  it('the level describes itself as the contract asks', () => {
    expect(LEVEL.level).toBe(4);
    expect(LEVEL.id).toBe('prior');
    expect(LEVEL.enemy.kind).toBe(KIND);
    expect(LEVEL.enemy.hp).toBe(6500);
    expect(LEVEL.spec.intro).toBeLessThanOrEqual(3.5);
    expect(LEVEL.spec.rhythm?.length).toBe(2);
    expect(LEVEL.spec.vary).toBe(0.2);
    expect(LEVEL.patterns.length).toBeGreaterThanOrEqual(4);
    expect(LEVEL.trophy.id).toBe('ironvow');
    for (const p of LEVEL.patterns) for (const k of p.hz) expect(k >= 400 && k < 500).toBe(true);
    for (const id of LEVEL.spec.rhythm!.flat()) expect(LEVEL.spec.attacks.some((x) => x.id === id)).toBe(true);
    for (const p of LEVEL.patterns) expect(LEVEL.spec.attacks.some((x) => x.id === p.id)).toBe(true);
  });

  it('marches in through the gate, cannot be hurt during the entrance, then fights', () => {
    const { sim, f } = setup(1);
    noSkills(sim);
    const e = boss(f);
    run(sim, f, 0.5, (_s, o) => ((o.mx = 0), (o.my = 0)));
    expect(e.y).toBeLessThan(-PR.arenaR * 0.8);
    expect(sim.damage(e, 100, 'test')).toBe(0);
    run(sim, f, 2.75, (_s, o) => ((o.mx = 0), (o.my = 0)), undefined, () => f.ctx.brain!.mode !== 'intro');
    expect(f.ctx.brain!.mode).not.toBe('intro');
    expect(sim.time).toBeLessThanOrEqual(3.5 + 0.1);
    expect(Math.abs(e.y + PR.arenaR * 0.35)).toBeLessThan(4);
    expect(sim.damage(e, 100, 'test')).toBeGreaterThan(0);
  });

  it('facing armour: 20% through the shield, full from the bare side, reversed after the Turnabout, x1.5 when stunned', () => {
    const { sim, f, a } = setup(2);
    noSkills(sim);
    run(sim, f, 3.4, (_s, o) => ((o.mx = 0), (o.my = 0)));
    const e = boss(f);
    e.hp = e.maxHp = 1e6;
    const place = (ang: number) => {
      sim.hero.x = e.x + Math.cos(a.face + ang) * 150;
      sim.hero.y = e.y + Math.sin(a.face + ang) * 150;
    };
    place(0);
    expect(sim.damage(e, 100, 'test')).toBeCloseTo(20, 5);
    place((60 * Math.PI) / 180);
    expect(sim.damage(e, 100, 'test')).toBeCloseTo(20, 5);
    place((70 * Math.PI) / 180);
    expect(sim.damage(e, 100, 'test')).toBeCloseTo(100, 5);
    place(Math.PI);
    expect(sim.damage(e, 100, 'test')).toBeCloseTo(100, 5);
    a.shieldBack = true;
    place(0);
    expect(sim.damage(e, 100, 'test')).toBeCloseTo(100, 5);
    place(Math.PI);
    expect(sim.damage(e, 100, 'test')).toBeCloseTo(20, 5);
    e.stunT = 1;
    expect(sim.damage(e, 100, 'test')).toBeCloseTo(150, 5);
    expect(a.hitsArmoured).toBeGreaterThan(0);
    expect(a.hitsBare).toBeGreaterThan(0);
  });

  it('turns no faster than 1.2 rad/s toward the hero', () => {
    const { sim, f, a } = setup(3);
    noSkills(sim);
    run(sim, f, 3.3, (_s, o) => ((o.mx = 0), (o.my = 0)));
    const e = boss(f);
    // put the hero straight behind him and watch him come round
    sim.hero.x = e.x - Math.cos(a.face) * 300;
    sim.hero.y = e.y - Math.sin(a.face) * 300;
    let prev = a.face;
    let maxRate = 0;
    run(sim, f, 1.5, (_s, o) => ((o.mx = 0), (o.my = 0)), () => {
      const br = f.ctx.brain!;
      if (br.mode === 'idle') maxRate = Math.max(maxRate, Math.abs(angDiff(a.face, prev)) / DT);
      prev = a.face;
    });
    expect(maxRate).toBeGreaterThan(1.0);
    expect(maxRate).toBeLessThanOrEqual(PR.turn + 1e-6);
  });

  it('reaches phase 2 deterministically, opening with the Turnabout (shield to his back)', () => {
    const { sim, f, a } = setup(4);
    noSkills(sim);
    run(sim, f, 4, (_s, o) => ((o.mx = 0), (o.my = 0)));
    const e = boss(f);
    expect(f.ctx.brain!.phase).toBe(1);
    expect(a.shieldBack).toBe(false);
    e.hp = e.maxHp * 0.49;
    const before = f.ctx.brain!.log.length;
    run(sim, f, 8, dodger(280), undefined, () => a.shieldBack);
    expect(f.ctx.brain!.phase).toBe(2);
    expect(sim.bossPhase).toBe(2);
    expect(f.ctx.brain!.log.slice(before)[0] === 'guardflip' || f.ctx.brain!.log.slice(before).indexOf('guardflip') <= 1).toBe(true);
    expect(a.shieldBack).toBe(true);
  });

  it('every listed pattern occurs, and the rhythm holds', () => {
    const seen = new Set<string>();
    // a natural fight with the automated player
    {
      const { sim, f } = setup(11, 'storm', 4);
      run(sim, f, 260, (s, o) => (s.tick % 4 === 0 ? botInput(s, o) : o), undefined, () => f.won);
      for (const id of f.ctx.brain!.log) seen.add(id);
      // phase 1 follows sweep, bash, sweep, heelkick (the kick only when earned; vary swaps neighbours)
      const p1 = f.ctx.brain!.log.slice(0, 6);
      expect(p1.filter((x) => x === 'sweep').length).toBeGreaterThanOrEqual(2);
      expect(p1).toContain('bash');
    }
    // phase 2 left to its own rhythm with a dodging hero
    {
      const { sim, f } = setup(13);
      noSkills(sim);
      run(sim, f, 3.3, (_s, o) => ((o.mx = 0), (o.my = 0)));
      const e = boss(f);
      e.hp = e.maxHp * 0.45;
      const n0 = f.ctx.brain!.log.length;
      run(sim, f, 30, dodger(240));
      const p2 = f.ctx.brain!.log.slice(n0);
      expect(p2[0]).toBe('guardflip');
      for (const id of ['sweep', 'javelin', 'bash', 'guardflip']) expect(p2, id).toContain(id);
      expect(p2.filter((x) => x === 'javelin').length).toBeGreaterThanOrEqual(2 * Math.floor((p2.length - 1) / 5));
      for (const id of p2) seen.add(id);
      expect(sim.stats.damageTaken).toBe(0);
    }
    // a hero who parks behind him earns the heel kick
    {
      const { sim, f, a } = setup(12);
      noSkills(sim);
      run(sim, f, 3.3, (_s, o) => ((o.mx = 0), (o.my = 0)));
      const e = boss(f);
      run(sim, f, 6, (s, o) => {
        s.hero.x = e.x - Math.cos(a.face) * 110;
        s.hero.y = e.y - Math.sin(a.face) * 110;
        o.mx = 0;
        o.my = 0;
      }, undefined, () => f.ctx.brain!.log.includes('heelkick'));
      for (const id of f.ctx.brain!.log) seen.add(id);
    }
    for (const p of LEVEL.patterns) expect(seen.has(p.id), p.id).toBe(true);
  });

  it('every mark made in natural fights warns for at least 0.8 s', () => {
    const warn: Record<number, number[]> = {};
    for (const seed of [21, 22]) {
      const { sim, f, a } = setup(seed, 'storm', 4);
      run(sim, f, 260, (s, o) => (s.tick % 4 === 0 ? botInput(s, o) : o));
      for (const m of a.marks) (warn[m.kind] ??= []).push(m.warn);
    }
    const out: string[] = [];
    for (const k of [HZ.sweep, HZ.bash, HZ.kick, HZ.jav, HZ.flip]) {
      if (!warn[k]) continue;
      const min = Math.min(...warn[k]);
      out.push(`${k}: min ${min.toFixed(2)} s (n=${warn[k].length})`);
      expect(min).toBeGreaterThanOrEqual(0.8);
    }
    console.log('[prior warnings]', out.join('; '));
  });

  it('lands each mark exactly when its warning ends (measured on the clock)', () => {
    const { sim, f, a } = setup(31);
    noSkills(sim);
    run(sim, f, 3.3, (_s, o) => ((o.mx = 0), (o.my = 0)));
    const e = boss(f);
    e.hp = e.maxHp = 1e7;
    const measured: Record<number, number[]> = {};
    const seen = new Map<number, { t0: number; kind: number }>();
    const watch = () => {
      const live = new Set<number>();
      for (const z of sim.hazards) {
        live.add(z.id);
        if (!seen.has(z.id)) seen.set(z.id, { t0: sim.time - DT, kind: z.kind });
      }
      for (const z of a.arcs) {
        live.add(z.id);
        if (!seen.has(z.id)) seen.set(z.id, { t0: sim.time - DT, kind: z.kind });
      }
      for (const [id, v] of seen) {
        if (v.t0 >= 0 && !live.has(id)) {
          (measured[v.kind] ??= []).push(sim.time - DT - v.t0);
          v.t0 = -1;
        }
      }
    };
    const order = ['sweep', 'bash', 'heelkick'];
    for (const id of order) run(sim, f, 9, dodger(260), () => (forcer(f, id)(), watch()));
    e.hp = e.maxHp * 0.45;
    for (const id of ['sweep', 'javelin', 'guardflip', 'bash']) run(sim, f, 9, dodger(260), () => (forcer(f, id)(), watch()));
    const lines: string[] = [];
    for (const k of [HZ.sweep, HZ.bash, HZ.kick, HZ.jav, HZ.flip]) {
      const m = measured[k];
      expect(m && m.length, String(k)).toBeTruthy();
      const min = Math.min(...m);
      lines.push(`${k}: ${min.toFixed(3)}..${Math.max(...m).toFixed(3)} s (n=${m.length})`);
      expect(min).toBeGreaterThanOrEqual(0.79);
    }
    console.log('[prior measured warnings]', lines.join('; '));
  });

  const DODGE: [string, number, number, boolean][] = [
    // id, phase, preferred distance, stay behind
    ['sweep', 1, 140, false],
    ['bash', 1, 240, false],
    ['heelkick', 1, 100, true],
    ['sweep', 2, 140, false],
    ['javelin', 2, 220, false],
    ['bash', 2, 240, false],
    ['guardflip', 2, 110, false],
  ];
  for (const [id, phase, prefer, behind] of DODGE) {
    it(`a dodger who only walks takes no damage from ${id} forced repeatedly (phase ${phase})`, () => {
      for (const seed of [41, 42]) {
        const { sim, f, a } = setup(seed);
        noSkills(sim);
        run(sim, f, 3.3, (_s, o) => ((o.mx = 0), (o.my = 0)));
        const e = boss(f);
        e.maxHp = 1e7;
        e.hp = phase === 2 ? e.maxHp * 0.45 : e.maxHp;
        const ctrl = dodger(prefer, behind);
        if (phase === 2) run(sim, f, 4, ctrl, undefined, () => a.shieldBack);
        const n0 = f.ctx.brain!.log.filter((x) => x === id).length;
        run(sim, f, 45, ctrl, forcer(f, id));
        const n = f.ctx.brain!.log.filter((x) => x === id).length - n0;
        expect(n, `${id} happened`).toBeGreaterThanOrEqual(8);
        expect(sim.stats.damageTaken, `${id} seed ${seed} took ${JSON.stringify(sim.stats.takenBy)}`).toBe(0);
      }
    });
  }

  it('a charge into a pillar stuns him for 2.5 s', () => {
    const { sim, f, a } = setup(51);
    noSkills(sim);
    run(sim, f, 3.3, (_s, o) => ((o.mx = 0), (o.my = 0)));
    const e = boss(f);
    // stand behind a pillar from him
    const p = a.pillars[0];
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy);
    sim.hero.x = p.x + (dx / d) * (p.r + 40);
    sim.hero.y = p.y + (dy / d) * (p.r + 40);
    a.face = Math.atan2(dy, dx);
    f.ctx.brain!.force('bash');
    let stunned = 0;
    run(sim, f, 5, (_s, o) => ((o.mx = 0), (o.my = 0)), () => {
      if (e.stunT > 0) stunned = Math.max(stunned, e.stunT);
    });
    expect(stunned).toBeGreaterThan(2.3);
    expect(p.hits).toBe(1);
  });

  it('the automated player with an ordinary build beats him inside the target time', () => {
    // ordinary build for level 4: the starter and four picks (greedy), no Boss Rush rebalance, no trophies
    const times: number[] = [];
    for (const starter of ['storm', 'wick']) {
      for (const seed of [61, 62, 63, 64, 65, 66]) {
        const { sim, f } = setup(seed, starter, 4);
        run(sim, f, LEVEL.targetTime[1] + 60, (s, o) => (s.tick % 4 === 0 ? botInput(s, o) : o), undefined, () => f.won);
        expect(sim.phase, `seed ${seed} ${starter}`).not.toBe('defeat');
        expect(f.won, `seed ${seed} ${starter} left ${f.ctx.boss?.hp}`).toBe(true);
        expect(f.ctx.brain!.phase).toBe(2);
        times.push(f.t);
      }
    }
    const mean = times.reduce((s, x) => s + x, 0) / times.length;
    console.log('[prior bot times]', times.map((t) => t.toFixed(0)).join(', '), 'mean', mean.toFixed(0));
    expect(mean).toBeGreaterThanOrEqual(LEVEL.targetTime[0]);
    expect(mean).toBeLessThanOrEqual(LEVEL.targetTime[1]);
    for (const t of times) expect(t).toBeLessThanOrEqual(LEVEL.targetTime[1]);
  });

  it('is deterministic', () => {
    const go = () => {
      const { sim, f } = setup(77, 'storm', 6);
      run(sim, f, 90, (s, o) => (s.tick % 4 === 0 ? botInput(s, o) : o));
      return JSON.stringify([f.ctx.brain!.log, sim.hero.hp, f.ctx.boss?.hp, sim.hero.x, sim.hero.y]);
    };
    expect(go()).toBe(go());
  });

  it('the sweep arc covers 140 degrees in front and nothing behind', () => {
    const z = { id: 1, kind: HZ.sweep, x: 0, y: 0, ang: 0, half: PR.sweep.half, r: PR.sweep.r, warn: 1, t: 0, dmg: 1 };
    expect(inArc(z, 150, 0)).toBe(true);
    expect(inArc(z, Math.cos(1.2) * 150, Math.sin(1.2) * 150)).toBe(true);
    expect(inArc(z, Math.cos(1.45) * 150, Math.sin(1.45) * 150)).toBe(false);
    expect(inArc(z, -60, 0)).toBe(false);
    expect(inArc(z, 190, 0)).toBe(false);
  });
});

describe.runIf(process.env.PRIOR_DEBUG)('debug', () => {
  it('bot', () => {
    for (const picks of [5]) for (const starter of ['storm', 'wick']) {
      const ts: string[] = [];
      for (const seed of [61, 62, 63, 64, 65, 66, 67, 68]) {
        const { sim, f, a } = setup(seed, starter, picks);
        run(sim, f, 300, (s, o) => (s.tick % 4 === 0 ? botInput(s, o) : o), undefined, () => f.won);
        ts.push((f.won ? f.t.toFixed(0) : 'L' + (sim.phase === 'defeat' ? 'd' : 't') + Math.round(f.ctx.boss?.hp ?? 0)) + JSON.stringify(sim.stats.takenBy).replace(/["{}]/g,''));
        void a;
      }
      console.log('picks', picks, starter, ts.join(' '));
    }
  });
  it('sweephits', () => {
    const { sim, f, a } = setup(65, 'storm', 4);
    let last = 0;
    const trail: string[] = [];
    run(sim, f, 300, (s, o) => (s.tick % 4 === 0 ? botInput(s, o) : o), () => {
      const e = f.ctx.boss; if (!e) return;
      const h = sim.hero;
      const d = Math.hypot(h.x-e.x,h.y-e.y); const off = angDiff(Math.atan2(h.y-e.y,h.x-e.x), a.face);
      if (a.arcs.length && sim.tick % 6 === 0) trail.push(`${sim.time.toFixed(2)} d${d.toFixed(0)} off${off.toFixed(2)} t${a.arcs[0].t.toFixed(2)} h(${h.x|0},${h.y|0}) b(${e.x|0},${e.y|0})`);
      if (sim.stats.damageTaken > last) { last = sim.stats.damageTaken; console.log('HIT', JSON.stringify(sim.stats.takenBy), trail.slice(-6).join(' | ')); }
    }, () => f.won);
  });
});

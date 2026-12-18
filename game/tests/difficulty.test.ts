// Difficulty levels (Normal / Hard / Brutal) in both modes. Platform: Node (vitest), cloud machine.
// Numbers come from bot runs and scripted scenes, not human play.
import { describe, expect, it } from 'vitest';
import { ARRIVALS, COIL, CAIRN, PRESSURE, RIME_DIFFICULTY, RIME_ENEMIES, RIME_STARTERS, RIMEPASS, ROAD, QUENCH, STAG, TARN } from '../src/modes/rimepass/data';
import { brainOf } from '../src/modes/rimepass/bosses';
import type { Journey } from '../src/modes/rimepass/journey';
import { rs } from '../src/modes/rimepass/state';
import { runBot } from '../src/sim/bot';
import { BOSS_TIME, ENEMIES } from '../src/sim/data';
import { DIFFICULTIES, difficultyId, scaled, type Difficulty } from '../src/sim/difficulty';
import { Sim } from '../src/sim/sim';
import type { Enemy, EnemyKind, Hazard, Input, SimEvent } from '../src/sim/types';

const STILL: Input = { mx: 0, my: 0 };
const DT = 1 / 60;
const LEVELS = [0, 1, 2] as const;
const DIALS = ['spawn', 'cap', 'pace', 'tempo', 'tough', 'hurt'] as const;

// ------------------------------------------------------------------ helpers

/** Gloamfen scene: no wave director, an unkillable hero with no skills. */
function gloam(difficulty: number, seed = 11): Sim {
  const sim = new Sim({ seed, difficulty });
  sim.chooseStarter('storm');
  sim.director.update = () => {};
  sim.hero.skills.length = 0;
  sim.hero.maxHp = sim.hero.hp = 1e9;
  sim.hero.xpMul = 0;
  return sim;
}

/** Rimepass scene: nothing arrives by itself, a hero who cannot die or level up, no skills. */
function rime(difficulty: number, seed = 3, at = 0): Sim {
  const sim = new Sim({ seed, mode: RIMEPASS, difficulty });
  sim.chooseStarter('emberleash');
  sim.hero.skills.length = 0;
  (sim.rt.pacer as Journey).spawning = false;
  sim.hero.maxHp = sim.hero.hp = 1e9;
  sim.hero.xpMul = 0;
  if (at > 0) (sim.rt.pacer as Journey).skipTo(at);
  return sim;
}

interface Seen {
  events: SimEvent[];
  hazards: Hazard[];
}

function run(sim: Sim, seconds: number, input: Input | ((sim: Sim) => Input) = STILL, seen?: Seen): void {
  const known = new Set<Hazard>(seen?.hazards ?? []);
  for (let i = 0; i < Math.round(seconds * 60) && sim.phase === 'playing'; i++) {
    sim.step(DT, typeof input === 'function' ? input(sim) : input);
    if (seen) seen.events.push(...sim.events);
    sim.events.length = 0;
    if (seen) for (const z of sim.hazards) if (!known.has(z)) (known.add(z), seen.hazards.push(z));
  }
}

const walkTo = (x: number, y: number) => (sim: Sim): Input => {
  const dx = x - sim.hero.x;
  const dy = y - sim.hero.y;
  const d = Math.hypot(dx, dy);
  return d < 3 ? STILL : { mx: dx / d, my: dy / d };
};
const stay = (s: Sim) => walkTo(rs(s).wain.x + 30, rs(s).wain.y + 40)(s);
const pin = (sim: Sim, x: number, y: number) => (): Input => {
  sim.hero.x = x;
  sim.hero.y = y;
  return STILL;
};
const tough = (e: Enemy, hp = 1e7) => ((e.hp = e.maxHp = hp), e);
const alive = (sim: Sim) => sim.enemies.filter((e) => !e.dead).length;

/** Counts every enemy the sim makes from now on. */
function countSpawns(sim: Sim): { n: number } {
  const c = { n: 0 };
  const orig = sim.spawnEnemy.bind(sim);
  sim.spawnEnemy = (...a: Parameters<Sim['spawnEnemy']>) => (c.n++, orig(...a));
  return c;
}

function atGate(u: number, kind: string, difficulty: number): { sim: Sim; boss: Enemy } {
  const sim = rime(difficulty, 3, u - 4);
  run(sim, 1.2, stay);
  const boss = sim.boss!;
  expect(boss?.kind).toBe(kind);
  return { sim, boss };
}
function summit(difficulty: number): { sim: Sim; boss: Enemy } {
  const sim = rime(difficulty, 3, ROAD.total - 3);
  run(sim, 1.0, stay);
  const boss = sim.boss!;
  expect(boss?.kind).toBe('vhaldrim');
  sim.hero.maxHp = sim.hero.hp = 1e7;
  return { sim, boss };
}
const skipIntro = (sim: Sim, boss: Enemy) => {
  const b = brainOf(sim, boss)!;
  let guard = 0;
  while (b.mode === 'intro' && guard++ < 600) run(sim, 0.05);
  return b;
};
/** Runs until the brain has started and finished the attack it was told to make. */
function play(sim: Sim, boss: Enemy, id: string, max = 22): Seen {
  const b = brainOf(sim, boss)!;
  const seen: Seen = { events: [], hazards: [] };
  let guard = 0;
  while (b.mode === 'attack' && guard++ < 500) run(sim, 0.05);
  b.force(id);
  let began = false;
  for (let i = 0; i < max * 20; i++) {
    run(sim, 0.05, STILL, seen);
    if (b.current?.id === id) began = true;
    else if (began) break;
  }
  expect(began, `attack ${id} began`).toBe(true);
  return seen;
}
/** Mean seconds a boss spends idle between the end of one attack and the start of the next. */
function meanRest(sim: Sim, boss: Enemy, seconds: number): { mean: number; n: number } {
  const b = skipIntro(sim, boss);
  const gaps: number[] = [];
  let frames = -1;
  for (let i = 0; i < seconds * 60 && sim.phase === 'playing'; i++) {
    const before = b.mode;
    run(sim, DT, stay);
    if (b.mode === 'idle') frames = before === 'idle' && frames >= 0 ? frames + 1 : 1;
    else if (before === 'idle' && b.mode === 'attack' && frames > 0) {
      gaps.push(frames * DT);
      frames = -1;
    }
  }
  return { mean: gaps.reduce((a, b2) => a + b2, 0) / Math.max(1, gaps.length), n: gaps.length };
}

// ------------------------------------------------------------------ the table

describe('the levels', () => {
  it('three levels with ids 0..2; Normal is all ones; every dial rises from Normal to Brutal', () => {
    expect(DIFFICULTIES.length).toBe(3);
    DIFFICULTIES.forEach((d, i) => expect(d.id).toBe(i));
    for (const k of DIALS) {
      expect(DIFFICULTIES[0][k], k).toBe(1);
      expect(DIFFICULTIES[1][k], k).toBeGreaterThanOrEqual(DIFFICULTIES[0][k]);
      expect(DIFFICULTIES[2][k], k).toBeGreaterThanOrEqual(DIFFICULTIES[1][k]);
      expect(DIFFICULTIES[2][k], k).toBeGreaterThan(DIFFICULTIES[0][k]);
    }
  });

  it('difficultyId repairs junk; scaled never shrinks and is the identity at 1', () => {
    for (const v of [undefined, null, NaN, Infinity, -3, 9, '2', 1.4, {}]) {
      const id = difficultyId(v);
      expect(Number.isInteger(id)).toBe(true);
      expect(id).toBeGreaterThanOrEqual(0);
      expect(id).toBeLessThanOrEqual(2);
    }
    expect(difficultyId(-3)).toBe(0);
    expect(difficultyId(9)).toBe(2);
    expect(difficultyId(1.4)).toBe(1);
    expect(difficultyId(2)).toBe(2);
    for (const n of [0, 1, 2, 3, 5, 14, 18, 30]) {
      expect(scaled(n, 1)).toBe(n);
      for (const k of [1.15, 1.3, 1.6, 1.85, 0.5]) expect(scaled(n, k)).toBeGreaterThanOrEqual(n);
    }
  });

  it('the Rimepass keeps the shared Normal and its own Hard/Brutal dials are ≥ 1 and non-decreasing', () => {
    const d = LEVELS.map((l) => new Sim({ seed: 1, mode: RIMEPASS, difficulty: l }).diff);
    expect(d[0]).toEqual(DIFFICULTIES[0]);
    expect(RIME_DIFFICULTY.length).toBe(3);
    for (const k of DIALS) {
      expect(d[1][k], k).toBeGreaterThanOrEqual(1);
      expect(d[2][k], k).toBeGreaterThanOrEqual(d[1][k]);
      expect(d[2][k], k).toBeGreaterThan(1);
    }
    // the mode's own values win, the rest are the shared ones
    for (const l of [1, 2] as const) {
      const own = RIME_DIFFICULTY[l] as Partial<Difficulty>;
      for (const k of DIALS) expect(d[l][k], `${l} ${k}`).toBe(own[k] ?? DIFFICULTIES[l][k]);
    }
  });

  it('summary and sim.diff report the level in both modes; no option means Normal', () => {
    for (const mode of ['gloamfen', RIMEPASS]) {
      expect(new Sim({ seed: 1, mode }).diff.id).toBe(0);
      for (const l of LEVELS) {
        const sim = new Sim({ seed: 1, mode, difficulty: l });
        expect(sim.diff.id).toBe(l);
        expect(sim.summary().difficulty).toBe(l);
        if (mode === 'gloamfen') expect(sim.diff).toBe(DIFFICULTIES[l]);
      }
    }
  });

  it('spawn and cap swell in over the first 90 s: 1 at the start, the full dial from Sim.SWELL on, always 1 on Normal', () => {
    expect(Sim.SWELL).toBe(90);
    for (const mode of ['gloamfen', RIMEPASS]) {
      for (const l of LEVELS) {
        const sim = new Sim({ seed: 1, mode, difficulty: l });
        let lastS = 0;
        let lastC = 0;
        for (const t of [0, 10, 45, 89, 90, 200, 900]) {
          sim.time = t;
          const s = sim.spawnMul();
          const c = sim.capMul();
          if (l === 0) (expect(s).toBe(1), expect(c).toBe(1));
          if (t === 0) (expect(s).toBe(1), expect(c).toBe(1));
          if (t >= 90) (expect(s).toBeCloseTo(sim.diff.spawn, 9), expect(c).toBeCloseTo(sim.diff.cap, 9));
          expect(s).toBeGreaterThanOrEqual(lastS);
          expect(c).toBeGreaterThanOrEqual(lastC);
          lastS = s;
          lastC = c;
        }
        sim.time = 45;
        if (l > 0) expect(sim.spawnMul()).toBeCloseTo(1 + (sim.diff.spawn - 1) / 2, 9);
      }
    }
  });
});

// ------------------------------------------------------------------ shared dials

describe('health and hurt', () => {
  it('the same enemy has health × tough (bosses and elites included); identical on Normal', () => {
    for (const mode of ['gloamfen', RIMEPASS]) {
      const base = new Sim({ seed: 1, mode });
      for (const l of LEVELS) {
        const sim = new Sim({ seed: 1, mode, difficulty: l });
        for (const kind of ['shade', 'snuffer', 'moon', 'rimeling', 'quencher', 'tarnmother', 'vhaldrim'] as EnemyKind[]) {
          const a = base.spawnEnemy(kind, 0, 0, 1.7);
          const b = sim.spawnEnemy(kind, 0, 0, 1.7);
          if (l === 0) expect(b.maxHp).toBe(a.maxHp);
          else expect(b.maxHp, `${mode} ${kind}`).toBeCloseTo(a.maxHp * sim.diff.tough, 6);
          expect(b.hp).toBe(b.maxHp);
        }
      }
    }
  });

  it('the same hurtHero(10) takes 10 × hurt health', () => {
    for (const mode of ['gloamfen', RIMEPASS]) {
      for (const l of LEVELS) {
        const sim = new Sim({ seed: 1, mode, difficulty: l });
        sim.chooseStarter(mode === RIMEPASS ? 'emberleash' : 'storm');
        sim.resumeGrace = 0;
        sim.hero.iframes = 0;
        sim.hero.maxHp = sim.hero.hp = 1000;
        expect(sim.hurtHero(10, 0, 0)).toBe(true);
        expect(1000 - sim.hero.hp, `${mode} ${l}`).toBeCloseTo(10 * sim.diff.hurt, 9);
        if (l === 0) expect(sim.hero.hp).toBe(990);
      }
    }
  });

  it('standard enemies of both modes have pace 1 on every level; elites and bosses take the level pace', () => {
    for (const mode of ['gloamfen', RIMEPASS]) {
      for (const l of LEVELS) {
        const sim = new Sim({ seed: 1, mode, difficulty: l });
        const all = { ...ENEMIES, ...RIME_ENEMIES };
        for (const [kind, def] of Object.entries(all)) {
          const e = sim.spawnEnemy(kind as EnemyKind, 0, 0);
          expect(e.pace, `${mode} ${l} ${kind}`).toBe(def.elite || def.boss ? sim.diff.pace : 1);
        }
      }
    }
  });
});

// ------------------------------------------------------------------ determinism

describe('the same run', () => {
  const fingerprint = (mode: string, difficulty: number | undefined) => {
    const sim = new Sim(difficulty === undefined ? { seed: 7, mode } : { seed: 7, mode, difficulty });
    sim.chooseStarter(mode === RIMEPASS ? RIME_STARTERS[0] : 'storm');
    runBot(sim, 60);
    return JSON.stringify([sim.time, sim.hero.x, sim.hero.y, sim.hero.hp, sim.stats.kills, sim.hero.level, sim.enemies.length]);
  };
  it('no difficulty option and difficulty 0 are the same run, in both modes; Brutal is deterministic too', () => {
    for (const mode of ['gloamfen', RIMEPASS]) {
      expect(fingerprint(mode, 0), mode).toBe(fingerprint(mode, undefined));
      expect(fingerprint(mode, 2), mode).toBe(fingerprint(mode, 2));
      expect(fingerprint(mode, 2), mode).not.toBe(fingerprint(mode, 0));
    }
  }, 60000);
});

// ------------------------------------------------------------------ mode 1

describe('the Gloamfen', () => {
  it('more of them arrive on Hard than Normal, and on Brutal than Hard; alive stays under the level cap', () => {
    // Measure: every enemy the sim makes over 150 s of bot play (director spawns and the 90 s surge).
    // Kills depend on how well the bot fares; spawns follow the director's rate directly.
    const counts: number[] = [];
    for (const l of LEVELS) {
      const sim = new Sim({ seed: 5, difficulty: l });
      sim.chooseStarter('storm');
      sim.hero.maxHp = sim.hero.hp = 1e7;
      const c = countSpawns(sim);
      let worst = -Infinity;
      runBot(sim, 150, undefined, (s) => {
        if (s.time < Sim.SWELL) return;
        // the director only spawns while below the cap; a pack of three may start just below it,
        // and the scripted surge at 90 s is added on top regardless of the cap
        const cap = Math.min(240, 26 + s.time * 0.4) * s.capMul();
        const bound = Math.ceil(cap) + 2 + scaled(14, s.diff.spawn);
        worst = Math.max(worst, alive(s) - bound);
      });
      expect(sim.time).toBeGreaterThanOrEqual(150);
      expect(worst, `level ${l}: alive over its bound`).toBeLessThanOrEqual(0);
      counts.push(c.n);
    }
    expect(counts[1], `spawned ${counts}`).toBeGreaterThan(counts[0]);
    expect(counts[2], `spawned ${counts}`).toBeGreaterThan(counts[1]);
    expect(counts[2]).toBeGreaterThan(counts[0] * 1.25);
  }, 60000);

  it('a Snuffer walks at the level pace; a Shade walks the same on every level', () => {
    const moved = (l: number, kind: EnemyKind) => {
      const sim = gloam(l);
      const e = sim.spawnEnemy(kind, sim.hero.x + 600, sim.hero.y);
      e.ax = 1e9; // no shades called around it
      const x0 = e.x;
      run(sim, 2);
      return { d: x0 - e.x, pace: e.pace };
    };
    const n = moved(0, 'snuffer');
    const b = moved(2, 'snuffer');
    expect(n.pace).toBe(1);
    expect(b.pace).toBe(DIFFICULTIES[2].pace);
    expect(n.d).toBeGreaterThan(50);
    expect(b.d / n.d).toBeCloseTo(DIFFICULTIES[2].pace, 2);
    for (const l of LEVELS) {
      const s = moved(l, 'shade');
      expect(s.pace).toBe(1);
      expect(s.d).toBeCloseTo(moved(0, 'shade').d, 9);
    }
  });

  it('a Snuffer slams more often on Brutal, and every slam still warns for 1.1 s', () => {
    const slams = (l: number) => {
      const sim = gloam(l);
      const e = tough(sim.spawnEnemy('snuffer', sim.hero.x + 150, sim.hero.y));
      e.ax = 1e9;
      const seen: Seen = { events: [], hazards: [] };
      run(sim, 30, pin(sim, 0, 0), seen);
      return seen.hazards.filter((z) => z.kind === 4);
    };
    const n = slams(0);
    const b = slams(2);
    expect(n.length).toBeGreaterThanOrEqual(6);
    expect(b.length, `slams ${n.length} vs ${b.length}`).toBeGreaterThan(n.length * 1.3);
    for (const z of [...n, ...b]) expect(z.warn).toBe(1.1);
  });

  it('Noctua attacks more often on Brutal, in every phase, with exactly the same warning times', () => {
    const fight = (l: number) => {
      const sim = gloam(l, 21);
      sim.director.update = Object.getPrototypeOf(sim.director).update.bind(sim.director);
      sim.time = BOSS_TIME - 0.2;
      run(sim, 1);
      const boss = sim.boss!;
      expect(boss?.kind).toBe('moon');
      for (const e of sim.enemies) if (!e.boss) ((e.xp = 0), sim.kill(e));
      const seen: Seen = { events: [], hazards: [] };
      const beats: number[] = [];
      for (const hpTo of [1, 0.5, 0.2]) {
        if (hpTo < 1) sim.damage(boss, boss.hp - boss.maxHp * hpTo, 'storm');
        run(sim, 2, STILL, seen); // let the phase change settle
        const b0 = boss.beat;
        run(sim, 20, STILL, seen);
        beats.push(boss.beat - b0);
      }
      expect(sim.bossPhase).toBe(3);
      const warns = new Set(seen.hazards.filter((z) => z.kind >= 5 && z.kind <= 7).map((z) => `${z.kind}:${z.warn.toFixed(4)}`));
      return { beats, warns };
    };
    const n = fight(0);
    const b = fight(2);
    for (let p = 0; p < 3; p++) expect(b.beats[p], `phase ${p + 1}: ${n.beats} vs ${b.beats}`).toBeGreaterThan(n.beats[p]);
    const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    expect(sum(b.beats)).toBeGreaterThan(sum(n.beats) * 1.25);
    expect([...b.warns].sort()).toEqual([...n.warns].sort());
  }, 30000);
});

// ------------------------------------------------------------------ mode 2

describe('the Rimepass', () => {
  it('more Rime arrive on Hard and Brutal than on Normal; alive stays under the level cap', () => {
    const counts: number[] = [];
    const maxPack = Math.max(...ARRIVALS.map((a) => a.pack[1]));
    for (const l of LEVELS) {
      const sim = new Sim({ seed: 4, mode: RIMEPASS, difficulty: l });
      sim.chooseStarter(RIME_STARTERS[0]);
      sim.hero.maxHp = sim.hero.hp = 1e7;
      const c = countSpawns(sim);
      let worst = -Infinity;
      runBot(sim, 170, undefined, (s) => {
        if (s.time < Sim.SWELL) return;
        const st = rs(s);
        // a pack is only started below the cap, and may finish above it by at most its size - 1
        const cap = (PRESSURE.cap0 + PRESSURE.capPerLeg * st.leg + Math.min(16, st.legT / 8)) * s.capMul();
        worst = Math.max(worst, alive(s) - (Math.ceil(cap) + maxPack - 1));
      });
      expect(sim.time).toBeGreaterThanOrEqual(170);
      expect(worst, `level ${l}: alive over its bound`).toBeLessThanOrEqual(0);
      counts.push(c.n);
    }
    expect(counts[1], `spawned ${counts}`).toBeGreaterThan(counts[0]);
    expect(counts[2], `spawned ${counts}`).toBeGreaterThan(counts[1]);
  }, 60000);

  it('per-kind caps scale with the full cap dial', () => {
    const capped = ARRIVALS.filter((a) => a.max !== undefined);
    expect(capped.length).toBeGreaterThan(3);
    const brutal = new Sim({ seed: 1, mode: RIMEPASS, difficulty: 2 }).diff;
    for (const a of capped) expect(scaled(a.max!, brutal.cap), a.kind).toBeGreaterThan(a.max!);
    // high on the pass with no skills, the Rime pile up to their per-kind caps
    const most: Record<string, number> = {};
    const sim = rime(2, 3, 7100);
    (sim.rt.pacer as Journey).spawning = true;
    sim.time = 200;
    for (let i = 0; i < 60 * 60; i++) {
      run(sim, DT, stay);
      for (const a of capped) {
        const n = sim.enemies.filter((e) => !e.dead && e.kind === a.kind).length;
        most[a.kind] = Math.max(most[a.kind] ?? 0, n);
      }
    }
    for (const a of capped) expect(most[a.kind] ?? 0, `${a.kind} ${most[a.kind]}`).toBeLessThanOrEqual(scaled(a.max!, sim.diff.cap) + a.pack[1] - 1);
    // and at least one kind went past what Normal would allow
    expect(capped.some((a) => (most[a.kind] ?? 0) > a.max! + a.pack[1] - 1), JSON.stringify(most)).toBe(true);
  }, 30000);

  it('the Quencher takes the level pace and rests QUENCH.rest / tempo after a breath', () => {
    for (const l of LEVELS) {
      const sim = rime(l);
      const h = sim.hero;
      const q = sim.spawnEnemy('quencher', h.x + 200, h.y);
      expect(q.pace).toBe(sim.diff.pace);
      q.t = 0.05;
      let rest = -1;
      for (let i = 0; i < 60 * 8 && rest < 0; i++) {
        const before = q.state;
        run(sim, DT, pin(sim, h.x, h.y));
        if (before === 2 && q.state === 0) rest = q.t;
      }
      expect(rest, `level ${l}`).toBeCloseTo(QUENCH.rest / sim.diff.tempo, 6);
    }
  });

  it('the Whitestag takes the level pace and rests STAG.rest / tempo after its charges', () => {
    for (const l of LEVELS) {
      const sim = rime(l);
      const h = sim.hero;
      const s = sim.spawnEnemy('stag', h.x + 300, h.y - 200);
      expect(s.pace).toBe(sim.diff.pace);
      s.t = 0.05;
      let rest = -1;
      for (let i = 0; i < 60 * 8 && rest < 0; i++) {
        const before = s.state;
        run(sim, DT);
        if (before === 2 && s.state === 3) rest = s.t2;
      }
      expect(rest, `level ${l}`).toBeCloseTo(STAG.rest / sim.diff.tempo, 6);
    }
  });

  it("the Whitestag's charge stays within its marked line on every level", () => {
    // Not one of the dials' stated rules, but the spirit of "the marks are never cut short":
    // a charge that runs past the end of its mark hits where nothing was shown.
    for (const l of LEVELS) {
      const sim = rime(l);
      const h = sim.hero;
      const s = sim.spawnEnemy('stag', h.x + 120, h.y - 120);
      s.t = 0.05;
      let x0 = 0;
      let y0 = 0;
      let longest = 0;
      for (let i = 0; i < 60 * 3; i++) {
        const before = s.state;
        run(sim, DT);
        if (before !== 2 && s.state === 2) [x0, y0] = [s.x, s.y];
        if (s.state === 2) longest = Math.max(longest, Math.hypot(s.x - x0, s.y - y0));
      }
      expect(longest).toBeGreaterThan(100);
      expect(longest, `level ${l}: charge ran ${longest.toFixed(0)} along a ${STAG.len} mark`).toBeLessThanOrEqual(STAG.len + 2);
    }
  });

  it('each boss rests for less time between attacks on Brutal', () => {
    const fights: [string, () => { sim: Sim; boss: Enemy }, () => { sim: Sim; boss: Enemy }][] = [
      ['tarnmother', () => atGate(TARN.at, 'tarnmother', 0), () => atGate(TARN.at, 'tarnmother', 2)],
      ['auldcairn', () => atGate(CAIRN.at, 'auldcairn', 0), () => atGate(CAIRN.at, 'auldcairn', 2)],
      ['vhaldrim', () => summit(0), () => summit(2)],
    ];
    for (const [kind, norm, brut] of fights) {
      const a = norm();
      tough(a.boss, 1e7);
      const n = meanRest(a.sim, a.boss, 30);
      const b0 = brut();
      tough(b0.boss, 1e7);
      const b = meanRest(b0.sim, b0.boss, 30);
      expect(n.n, kind).toBeGreaterThanOrEqual(4);
      expect(b.n, kind).toBeGreaterThanOrEqual(4);
      expect(b.mean, `${kind}: ${n.mean.toFixed(3)} s vs ${b.mean.toFixed(3)} s`).toBeLessThan(n.mean * 0.8);
    }
  }, 60000);

  it('every damaging mark in the three boss fights warns for at least 0.9 s on Brutal, and never less than on Normal', () => {
    const minWarn = (l: number) => {
      const marks: Hazard[] = [];
      const collect = (sim: Sim, boss: Enemy, ids: string[], pre?: () => void) => {
        run(sim, 4.5);
        tough(boss, 1e6);
        sim.hero.maxHp = sim.hero.hp = 1e7;
        pre?.();
        for (const id of ids) marks.push(...play(sim, boss, id).hazards);
      };
      const t = atGate(TARN.at, 'tarnmother', l);
      collect(t.sim, t.boss, ['breach', 'floes', 'undertow']);
      const c = atGate(CAIRN.at, 'auldcairn', l);
      collect(c.sim, c.boss, ['boulders', 'bands', 'roll']);
      const v = summit(l);
      collect(v.sim, v.boss, ['whip', 'spines', 'lunge', 'quench', 'burrow'], () => (rs(v.sim).braziers[0].lit = 99));
      const hurting = marks.filter((z) => z.dmg > 0);
      expect(hurting.length).toBeGreaterThan(15);
      for (const z of hurting) expect(z.warn, `level ${l} kind ${z.kind}`).toBeGreaterThanOrEqual(0.9 - 1e-9);
      for (const z of marks.filter((m) => m.dmg === 0)) expect(z.warn).toBeGreaterThanOrEqual(0.7 - 1e-9);
      const m = new Map<number, number>();
      for (const z of marks) m.set(z.kind, Math.min(m.get(z.kind) ?? Infinity, z.warn));
      return m;
    };
    const n = minWarn(0);
    const b = minWarn(2);
    for (const [kind, w] of b) if (n.has(kind)) expect(w, `kind ${kind}`).toBeGreaterThanOrEqual(n.get(kind)! - 1e-9);
  }, 60000);

  it("the Winter Coil's head goes round its circle faster on Brutal", () => {
    const rate = (l: number) => {
      const { sim, boss } = summit(l);
      tough(boss, 1e7);
      const b = skipIntro(sim, boss);
      let turned = 0;
      let time = 0;
      for (let i = 0; i < 60 * 25; i++) {
        const before = b.mode;
        const a0 = b.s.ang as number;
        run(sim, DT, stay);
        if (before === 'idle' && b.mode === 'idle') ((turned += Math.abs((b.s.ang as number) - a0)), (time += DT));
      }
      expect(time).toBeGreaterThan(3);
      return turned / time;
    };
    const n = rate(0);
    const b = rate(2);
    expect(b / n, `${n.toFixed(3)} vs ${b.toFixed(3)} rad/s`).toBeGreaterThan(1 + (DIFFICULTIES[2].pace - 1) * 0.8);
    expect(COIL.speed).toBeGreaterThan(0);
  }, 30000);
});

// Level 10 — Umbra, the Wick Unmade: the fight as data (sim/bossfw.ts) and
// the Undercroft Heart's rules. Nothing here draws or plays a sound; the view
// and audio read the arena state and the 'm' events emitted below.
import type { BossAttack, BossBrain, BossCtx, BossSpec } from '../../../../sim/bossfw';
import { moveToward } from '../../../../sim/enemies';
import type { EnemyDef } from '../../../../sim/mode';
import { HERO_R, type Sim } from '../../../../sim/sim';
import type { Enemy, Hazard } from '../../../../sim/types';
import type { LevelCtx } from '../../contract';
import { walkInArena } from '../../fight';
import { ARENA_R, ASH, BEAM, BOSS, DARK, DARK_LO, DOORS, HANDS, HZ, ID, LAMP, LIGHTS, MIRROR, RING, SNUFF, STALK } from './data';

export interface UmbraLamp {
  x: number;
  y: number;
  lit: boolean;
  /** 0..1 progress of a relight in progress. */
  prog: number;
  /** Seconds since it last changed (lit or out), for the view. */
  since: number;
}

export interface UmbraDoor {
  a: number;
  x: number;
  y: number;
  /** Seconds since it last opened (large = shut). */
  open: number;
}

export interface UmbraArena {
  /** Walkable radius right now (shrinks in phase 4). */
  floorR: number;
  phase: number;
  /** Seconds since the current phase began. */
  phaseT: number;
  lamps: UmbraLamp[];
  doors: UmbraDoor[];
  /** Doors stand on the rim (phase 3 on). 0..1 as they rise. */
  doorsUp: number;
  /** Floor crack progress 0..1 (phase 4). */
  crack: number;
  /** Darkness 0..1 now (eases toward its target). */
  dark: number;
  darkTarget: number;
  /** Lights Out in progress: seconds since it began (-1 = none). */
  lightsOut: number;
  /** Fight time when the last Lights Out began. */
  lastLO: number;
  /** Wick's recent path, sampled every 0.1 s (newest last). */
  hist: { x: number; y: number }[];
  histT: number;
  /** Where the Mirrorstep wants Umbra to stand. */
  mx: number;
  my: number;
  /** Invulnerable seconds left (phase change). */
  guard: number;
  /** Defeat sequence: seconds since the boss fell (-1 = fighting). */
  defeat: number;
  dx: number;
  dy: number;
  /** Fight time (seconds). */
  t: number;
  /** Counts for tests: lamps relit by the hero, lamps relit by Umbra's mercy rule, Lights Out cast. */
  relit: number;
  mercy: number;
  loCount: number;
  /** A Lights Out is queued (forced) and has not begun yet. */
  loQueued: boolean;
  /** The boss brain (the view reads what it is doing). */
  brain: BossBrain<UmbraS> | null;
}

/** The arena state of the fight running on a Sim (the boss spec has no other way to reach it). */
const ARENAS = new WeakMap<Sim, UmbraArena>();
export const arenaOf = (sim: Sim): UmbraArena => ARENAS.get(sim)!;

export function mev(sim: Sim, k: string, x: number, y: number, a = 0, b = 0, c = 0): void {
  sim.emit({ t: 'm', k: 'umbra_' + k, x, y, a, b, c, s: '' });
}

export const UMBRA_ENEMY: EnemyDef = {
  kind: ID,
  name: 'Umbra, the Wick Unmade',
  hp: BOSS.hp,
  speed: 0,
  dmg: BOSS.contact,
  r: BOSS.r,
  xp: 0,
  mass: 60,
  boss: true,
};

export function initArena(sim: Sim): UmbraArena {
  const lamps: UmbraLamp[] = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    lamps.push({ x: Math.cos(a) * LAMP.ring, y: Math.sin(a) * LAMP.ring, lit: true, prog: 0, since: 99 });
  }
  const doors: UmbraDoor[] = [];
  for (let i = 0; i < DOORS.n; i++) {
    const a = -Math.PI / 2 + (i / DOORS.n) * Math.PI * 2;
    doors.push({ a, x: Math.cos(a) * ARENA_R, y: Math.sin(a) * ARENA_R, open: 99 });
  }
  const a: UmbraArena = {
    floorR: ARENA_R,
    phase: 1,
    phaseT: 0,
    lamps,
    doors,
    doorsUp: 0,
    crack: 0,
    dark: 0,
    darkTarget: 0,
    lightsOut: -1,
    lastLO: -999,
    hist: [],
    histT: 0,
    mx: 0,
    my: 0,
    guard: 0,
    defeat: -1,
    dx: 0,
    dy: 0,
    t: 0,
    relit: 0,
    mercy: 0,
    loCount: 0,
    loQueued: false,
    brain: null,
  };
  ARENAS.set(sim, a);
  return a;
}

// ------------------------------------------------------------------ helpers

/** The hero's position mirrored through the centre, kept on the floor. */
function mirrorPoint(sim: Sim, a: UmbraArena): [number, number] {
  let x = -sim.hero.x;
  let y = -sim.hero.y;
  const d = Math.hypot(x, y);
  const lim = a.floorR - BOSS.r;
  if (d > lim) {
    x *= lim / d;
    y *= lim / d;
  }
  return [x, y];
}

/** A lit lamp's circle is a place Umbra will not stand (phase 2 on). */
function keepOutOfLamps(a: UmbraArena, e: Enemy): void {
  if (a.phase < 2) return;
  for (const l of a.lamps) {
    if (!l.lit) continue;
    const dx = e.x - l.x;
    const dy = e.y - l.y;
    const d = Math.hypot(dx, dy);
    if (d < LAMP.keep) {
      const k = d > 0.01 ? LAMP.keep / d : 0;
      e.x = k ? l.x + dx * k : l.x + LAMP.keep;
      e.y = k ? l.y + dy * k : l.y;
    }
  }
}

function clampFloor(a: UmbraArena, e: Enemy): void {
  const d = Math.hypot(e.x, e.y);
  const lim = a.floorR - BOSS.r * 0.6;
  if (d > lim) {
    e.x *= lim / d;
    e.y *= lim / d;
  }
}

/** Mirrorstep: eases toward the mirrored point. */
function mirrorStep(c: BossCtx<UmbraS>, dt: number, k: number): void {
  const a = arenaOf(c.sim);
  const [tx, ty] = mirrorPoint(c.sim, a);
  a.mx = tx;
  a.my = ty;
  const f = 1 - Math.exp(-k * dt);
  const e = c.e;
  if (e.stunT > 0 || e.freezeT > 0) return;
  e.x += (tx - e.x) * f;
  e.y += (ty - e.y) * f;
  if (Math.abs(tx - e.x) > 2) e.face = tx > e.x ? 1 : -1;
}

/** Steps straight onto the mirrored point (P2 onward, before a beam; P4 before every attack). */
function blink(c: BossCtx<UmbraS>): void {
  const a = arenaOf(c.sim);
  const [tx, ty] = mirrorPoint(c.sim, a);
  mev(c.sim, 'blink', c.e.x, c.e.y, tx, ty);
  c.e.x = tx;
  c.e.y = ty;
  keepOutOfLamps(a, c.e);
}

function hz(sim: Sim, p: Partial<Hazard> & { shape: Hazard['shape']; x: number; y: number; r: number; warn: number; dmg: number; kind: number }): Hazard {
  return sim.addHazard(p);
}

/** Is the hero safe from Lights Out (standing in a lit lamp's circle)? */
export function inLitLamp(a: UmbraArena, x: number, y: number): boolean {
  for (const l of a.lamps) if (l.lit && Math.hypot(x - l.x, y - l.y) < LIGHTS.safeR - HERO_R * 0.6) return true;
  return false;
}

// ------------------------------------------------------------------- attacks

export interface UmbraS {
  step: number;
  n: number;
  pts: [number, number][];
  t0: number;
  order: number[];
}

type UC = BossCtx<UmbraS>;

const ATTACKS: BossAttack<UmbraS>[] = [
  {
    // a circle at its feet and the same circle at Wick's
    id: 'mirror',
    phases: [1, 4],
    begin(c) {
      c.s.step = 0;
      if (c.brain.phase >= 4) blink(c);
    },
    tick(c, dt, t) {
      const { sim, e, s } = c;
      const pairs = c.brain.phase >= 4 ? 2 : 1;
      if (c.brain.phase === 1) mirrorStep(c, dt, BOSS.mirrorK[0]);
      if (s.step < pairs && t >= s.step * MIRROR.gap4) {
        if (s.step > 0) blink(c);
        const h = sim.hero;
        hz(sim, { shape: 'circle', x: e.x, y: e.y, r: MIRROR.r, warn: MIRROR.warn, dmg: MIRROR.dmg, kind: HZ.mirrorSelf });
        hz(sim, { shape: 'circle', x: h.x, y: h.y, r: MIRROR.r, warn: MIRROR.warn, dmg: MIRROR.dmg, kind: HZ.mirrorHero });
        mev(sim, 'mirror', e.x, e.y, h.x, h.y);
        s.step++;
      }
      return t >= (pairs - 1) * MIRROR.gap4 + MIRROR.warn + 0.1;
    },
  },
  {
    // a line from Umbra, through the centre, to Wick and on to the rim
    id: 'beam',
    phases: [1, 2, 4],
    begin(c) {
      c.s.step = 0;
      if (c.brain.phase >= 2) blink(c);
    },
    tick(c, _dt, t) {
      const { sim, e, s } = c;
      const lead = c.brain.phase >= 2 ? BEAM.blinkLead : 0.12;
      if (s.step === 0 && t >= lead) {
        s.step = 1;
        const h = sim.hero;
        let ux = h.x - e.x;
        let uy = h.y - e.y;
        const l = Math.hypot(ux, uy) || 1;
        ux /= l;
        uy /= l;
        const len = ARENA_R * 2.2;
        hz(sim, { shape: 'line', x: e.x, y: e.y, x2: e.x + ux * len, y2: e.y + uy * len, r: BEAM.w, warn: BEAM.warn, dmg: BEAM.dmg, kind: HZ.beam });
        mev(sim, 'beam', e.x, e.y, Math.atan2(uy, ux));
      }
      return t >= lead + BEAM.warn + 0.15;
    },
  },
  {
    // the path Wick walked erupts in order, then the path he is walking
    id: 'trail',
    phases: [1, 2, 3],
    begin(c) {
      const a = arenaOf(c.sim);
      const s = c.s;
      s.step = 0;
      s.n = 0;
      s.t0 = 0;
      const n = Math.round(ASH.past / 0.1);
      const src = a.hist.slice(-n);
      const pts: [number, number][] = [];
      for (const p of src) {
        const last = pts[pts.length - 1];
        if (!last || Math.hypot(p.x - last[0], p.y - last[1]) >= ASH.spacing) pts.push([p.x, p.y]);
      }
      if (pts.length === 0) pts.push([c.sim.hero.x, c.sim.hero.y]);
      s.pts = pts;
      mev(c.sim, 'trail', c.e.x, c.e.y, pts.length);
    },
    tick(c, dt, t) {
      const { sim, s } = c;
      if (c.brain.phase === 1) mirrorStep(c, dt, BOSS.mirrorK[0]);
      // the remembered path, oldest first
      while (s.step < s.pts.length && t >= s.step * ASH.lay) {
        const [x, y] = s.pts[s.step++];
        hz(sim, { shape: 'circle', x, y, r: ASH.r, warn: ASH.warn, dmg: ASH.dmg, kind: HZ.ash });
      }
      // then wherever he walks now
      const liveFrom = s.pts.length * ASH.lay;
      if (s.step >= s.pts.length && t >= liveFrom + s.n * ASH.liveEvery && t < liveFrom + ASH.live) {
        const h = sim.hero;
        hz(sim, { shape: 'circle', x: h.x, y: h.y, r: ASH.r, warn: ASH.warn + 0.05, dmg: ASH.dmg, kind: HZ.ash });
        s.n++;
      }
      return t >= liveFrom + ASH.live + 0.3;
    },
  },
  {
    // it stops mirroring and walks after him (lit lamps keep it off)
    id: 'stalk',
    phases: [2],
    begin(c) {
      mev(c.sim, 'stalk', c.e.x, c.e.y);
    },
    tick(c, dt, t) {
      const h = c.sim.hero;
      moveToward(c.e, h.x, h.y, BOSS.stalk, dt);
      return t >= STALK.time;
    },
  },
  {
    // the lamp nearest Wick is marked and put out
    id: 'snuff',
    phases: [2, 3],
    ready(c) {
      return arenaOf(c.sim).lamps.some((l) => l.lit);
    },
    begin(c) {
      const a = arenaOf(c.sim);
      const h = c.sim.hero;
      let best = -1;
      let bd = Infinity;
      const any = a.lamps.some((l) => l.lit);
      a.lamps.forEach((l, i) => {
        if (!l.lit && any) return;
        const d = Math.hypot(l.x - h.x, l.y - h.y);
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      c.s.n = best;
      c.s.step = 0;
      const l = a.lamps[best];
      hz(c.sim, { shape: 'circle', x: l.x, y: l.y, r: SNUFF.r, warn: SNUFF.warn, dmg: SNUFF.dmg, kind: HZ.snuff });
      mev(c.sim, 'snuff', l.x, l.y, best, c.e.x, c.e.y);
    },
    tick(c, _dt, t) {
      if (c.s.step === 0 && t >= SNUFF.warn) {
        c.s.step = 1;
        const a = arenaOf(c.sim);
        const l = a.lamps[c.s.n];
        if (l && l.lit) {
          l.lit = false;
          l.prog = 0;
          l.since = 0;
          mev(c.sim, 'lampOut', l.x, l.y, c.s.n);
        }
      }
      return t >= SNUFF.warn + 0.25;
    },
  },
  {
    // hands rise in rings spreading out from Umbra
    id: 'grasp',
    phases: [2, 3, 4],
    begin(c) {
      c.s.step = 0;
      c.s.t0 = c.sim.rng.angle();
      if (c.brain.phase >= 4) blink(c);
      mev(c.sim, 'grasp', c.e.x, c.e.y);
    },
    tick(c, _dt, t) {
      const { sim, e, s } = c;
      while (s.step < HANDS.waves && t >= s.step * HANDS.gap) {
        const k = s.step + 1;
        const rr = HANDS.step * k;
        const n = Math.max(3, Math.floor((Math.PI * 2 * rr) / HANDS.spacing));
        const off = s.t0 + (k % 2 ? 0.5 : 0) * ((Math.PI * 2) / n);
        for (let i = 0; i < n; i++) {
          const ang = off + (i / n) * Math.PI * 2;
          const x = e.x + Math.cos(ang) * rr;
          const y = e.y + Math.sin(ang) * rr;
          hz(sim, { shape: 'circle', x, y, r: HANDS.r, warn: HANDS.warn, dmg: HANDS.dmg, kind: HZ.hands });
        }
        mev(sim, 'hands', e.x, e.y, k, rr);
        s.step++;
      }
      return t >= (HANDS.waves - 1) * HANDS.gap + HANDS.warn + 0.15;
    },
  },
  {
    // the ten doors open in turn: each marks a lane across the heart
    id: 'doors',
    phases: [3, 4],
    begin(c) {
      const s = c.s;
      s.step = 0;
      const start = c.sim.rng.int(DOORS.n);
      // clockwise by three, or (every other time) anticlockwise: always a walk you can read
      const dir = c.e.beat++ % 2 === 0 ? 1 : -1;
      s.order = [];
      for (let i = 0; i < DOORS.lanes; i++) s.order.push((((start + dir * DOORS.skip * i) % DOORS.n) + DOORS.n) % DOORS.n);
      s.n = dir;
      mev(c.sim, 'doors', c.e.x, c.e.y, start, dir);
    },
    tick(c, _dt, t) {
      const { sim, s } = c;
      const a = arenaOf(sim);
      while (s.step < s.order.length && t >= s.step * DOORS.gap) {
        const i = s.order[s.step++];
        const d = a.doors[i];
        const o = a.doors[(i + DOORS.chord * (s.n > 0 ? 1 : -1) + DOORS.n) % DOORS.n];
        d.open = 0;
        hz(sim, { shape: 'line', x: d.x, y: d.y, x2: o.x, y2: o.y, r: DOORS.w, warn: DOORS.warn, dmg: DOORS.dmg, kind: HZ.door });
        mev(sim, 'door', d.x, d.y, i, o.x, o.y);
      }
      return t >= (s.order.length - 1) * DOORS.gap + DOORS.warn + 0.15;
    },
  },
  {
    // the ultimate: the lantern drinks every light but the lamps Wick lit
    id: 'lightsout',
    phases: [4],
    ready(c) {
      const a = arenaOf(c.sim);
      return a.t - a.lastLO >= LIGHTS.every;
    },
    begin(c) {
      const { sim, e } = c;
      const a = arenaOf(sim);
      a.lastLO = a.t;
      a.loQueued = false;
      a.lightsOut = 0;
      a.loCount++;
      blink(c);
      // mercy: a lit lamp must be reachable inside the warning (with room to spare)
      const h = sim.hero;
      const reach = h.speed * LIGHTS.warn * 0.6;
      const ok = a.lamps.some((l) => l.lit && Math.hypot(l.x - h.x, l.y - h.y) - LIGHTS.safeR < reach);
      if (!ok) {
        let best = a.lamps[0];
        let bi = 0;
        a.lamps.forEach((l, i) => {
          if (Math.hypot(l.x - h.x, l.y - h.y) < Math.hypot(best.x - h.x, best.y - h.y)) {
            best = l;
            bi = i;
          }
        });
        best.lit = true;
        best.prog = 0;
        best.since = 0;
        a.mercy++;
        mev(sim, 'lampLit', best.x, best.y, bi, 1);
      }
      hz(sim, { shape: 'circle', x: 0, y: 0, r: a.floorR + 40, warn: LIGHTS.warn, dmg: 0, kind: HZ.lightsOut });
      mev(sim, 'lightsOut', e.x, e.y, LIGHTS.warn);
    },
    tick(c, _dt, t) {
      return t >= LIGHTS.warn + 0.5;
    },
  },
];

export const UMBRA_SPEC: BossSpec<UmbraS> = {
  kind: ID,
  intro: BOSS.intro,
  phases: BOSS.phases,
  rest: BOSS.rest,
  attacks: ATTACKS,
  rhythm: [
    ['mirror', 'beam', 'trail', 'mirror', 'beam'],
    ['stalk', 'snuff', 'grasp', 'beam', 'trail'],
    ['doors', 'grasp', 'trail', 'snuff', 'doors'],
    ['lightsout', 'mirror', 'grasp', 'beam', 'doors'],
  ],
  vary: 0.2,
  state: () => ({ step: 0, n: 0, pts: [], t0: 0, order: [] }),
  onIntro(c, _dt, t) {
    // it rises out of Wick's own shadow, then steps to its mirrored place
    const h = c.sim.hero;
    const a = arenaOf(c.sim);
    a.brain = c.brain;
    const [mx, my] = mirrorPoint(c.sim, a);
    const k = Math.min(1, Math.max(0, (t - 1.6) / 1.4));
    const ease = k * k * (3 - 2 * k);
    c.e.x = h.x + (mx - h.x) * ease;
    c.e.y = h.y - 4 + (my - h.y + 4) * ease;
    if (t < 0.05) mev(c.sim, 'rise', h.x, h.y);
  },
  idle(c, dt) {
    const p = c.brain.phase;
    const a = arenaOf(c.sim);
    if (p === 1) mirrorStep(c, dt, BOSS.mirrorK[0]);
    else if (p === 2) {
      const h = c.sim.hero;
      if (Math.hypot(h.x - c.e.x, h.y - c.e.y) > 90) moveToward(c.e, h.x, h.y, BOSS.creep, dt);
    } else if (p === 3) {
      if (Math.hypot(c.e.x, c.e.y) > 4) moveToward(c.e, 0, 0, BOSS.anchor, dt);
    } else mirrorStep(c, dt, BOSS.mirrorK[3]);
    void a;
  },
  onPhase(c, phase) {
    const { sim, e } = c;
    const a = arenaOf(sim);
    a.phase = phase;
    a.phaseT = 0;
    a.guard = BOSS.phaseGuard;
    e.armor = 0;
    c.brain.interrupt(BOSS.phaseGuard + 0.2);
    a.darkTarget = DARK[phase - 1];
    if (phase === 2) {
      // every lamp goes out; the light shrinks to Wick's lantern
      a.lamps.forEach((l, i) => {
        if (l.lit) {
          l.lit = false;
          l.prog = 0;
          l.since = 0;
          mev(sim, 'lampOut', l.x, l.y, i);
        }
      });
    }
    if (phase === 4) a.lastLO = -999;
    mev(sim, 'phase', e.x, e.y, phase);
  },
  always(c, dt) {
    const a = arenaOf(c.sim);
    const e = c.e;
    if (a.guard > 0) {
      a.guard -= dt;
      if (a.guard <= 0 && c.brain.mode !== 'intro') e.armor = 1;
    }
    if (c.brain.mode !== 'intro') {
      clampFloor(a, e);
      keepOutOfLamps(a, e);
    }
    // the ultimate opens phase 4, then returns every 25 s
    if (c.brain.phase === 4 && c.brain.current?.id !== 'lightsout' && a.t - a.lastLO >= LIGHTS.every && a.lightsOut < 0 && !a.loQueued) {
      a.loQueued = true;
      c.brain.force('lightsout');
    }
  },
};

// ------------------------------------------------------------------- arena

type LC = LevelCtx<UmbraArena>;

export function umbraMoveHero(c: LC, mx: number, my: number, _ml: number, dt: number): boolean {
  walkInArena(c.sim, c.a.floorR, mx, my, dt);
  return true;
}

export function umbraLate(c: LC, dt: number): void {
  const { sim, a } = c;
  const h = sim.hero;
  a.t += dt;
  a.phaseT += dt;
  // Wick's path (the trail of ash reads it)
  a.histT += dt;
  while (a.histT >= 0.1) {
    a.histT -= 0.1;
    a.hist.push({ x: h.x, y: h.y });
    if (a.hist.length > 40) a.hist.shift();
  }
  // darkness eases toward its target
  const want = a.lightsOut >= 0 ? DARK_LO : a.darkTarget;
  a.dark += (want - a.dark) * Math.min(1, dt * 2.2);
  // phase transformations
  if (a.phase >= 3) a.doorsUp = Math.min(1, a.doorsUp + dt / 1.2);
  if (a.phase >= 4) {
    a.crack = Math.min(1, a.crack + dt / RING.shrink);
    const k = a.crack * a.crack * (3 - 2 * a.crack);
    a.floorR = ARENA_R + (RING.r - ARENA_R) * k;
  }
  for (const d of a.doors) d.open += dt;
  // lamps: stand by an unlit one to relight it
  for (let i = 0; i < a.lamps.length; i++) {
    const l = a.lamps[i];
    l.since += dt;
    if (l.lit || a.phase < 2 || a.defeat >= 0) continue;
    const near = Math.hypot(h.x - l.x, h.y - l.y) < LAMP.reach;
    if (near) {
      l.prog += dt / LAMP.relight;
      if (l.prog >= 1) {
        l.lit = true;
        l.prog = 0;
        l.since = 0;
        a.relit++;
        mev(sim, 'lampLit', l.x, l.y, i, 0);
      }
    } else l.prog = Math.max(0, l.prog - dt * 0.8);
  }
  // Lights Out lands: everything not inside a lit lamp's circle is struck
  if (a.lightsOut >= 0) a.lightsOut += dt;
  for (const z of sim.hazards) {
    if (z.kind !== HZ.lightsOut || z.t + dt < z.warn) continue;
    const safe = inLitLamp(a, h.x, h.y);
    if (!safe) sim.hurtHero(LIGHTS.dmg, h.x, h.y, 'hz' + HZ.lightsOut);
    mev(sim, 'lightsHit', 0, 0, safe ? 1 : 0);
    // the lamps nobody sheltered in are drunk dry
    a.lamps.forEach((l, i) => {
      if (l.lit && Math.hypot(h.x - l.x, h.y - l.y) >= LIGHTS.safeR) {
        l.lit = false;
        l.prog = 0;
        l.since = 0;
        mev(sim, 'lampOut', l.x, l.y, i);
      }
    });
    a.lightsOut = -1;
  }
  if (a.defeat >= 0) {
    a.defeat += dt;
    a.dark += (0 - a.dark) * Math.min(1, dt * 1.5);
  }
}

export function umbraDefeat(c: LC): void {
  const a = c.a;
  const e = c.boss!;
  a.defeat = 0;
  a.dx = e.x;
  a.dy = e.y;
  a.lightsOut = -1;
  a.darkTarget = 0;
  a.lamps.forEach((l) => {
    l.lit = true;
    l.since = 0;
  });
  mev(c.sim, 'defeat', e.x, e.y, c.sim.hero.x, c.sim.hero.y);
}

/** Helps the automated players: lamps before Lights Out, never the shadow's touch. */
export function umbraBotScore(c: LC, px: number, py: number): number {
  const { a, sim } = c;
  let s = 0;
  const lo = sim.hazards.find((z) => z.kind === HZ.lightsOut);
  if (lo) {
    if (inLitLamp(a, px, py)) s += 260;
    else {
      let bd = Infinity;
      for (const l of a.lamps) if (l.lit) bd = Math.min(bd, Math.hypot(px - l.x, py - l.y));
      if (bd < Infinity) s -= bd * 0.6;
    }
  } else if (a.phase >= 2) {
    // a lamp worth relighting while nothing presses
    const lit = a.lamps.filter((l) => l.lit).length;
    if (lit < 2) {
      let bd = Infinity;
      for (const l of a.lamps) if (!l.lit) bd = Math.min(bd, Math.hypot(px - l.x, py - l.y));
      if (bd < Infinity) s -= bd * 0.05;
    }
  }
  const b = c.boss;
  if (b) {
    const d = Math.hypot(px - b.x, py - b.y);
    if (d < 70) s -= (70 - d) * 1.2;
  }
  // the floor edge in phase 4
  const r = Math.hypot(px, py);
  if (r > a.floorR - 30) s -= (r - a.floorR + 30) * 2;
  return s;
}

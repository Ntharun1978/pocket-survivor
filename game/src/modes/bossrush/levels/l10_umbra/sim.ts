// Level 10 — Umbra, the Wick Unmade: the fight as data (sim/bossfw.ts) and
// the Undercroft Heart's rules. Nothing here draws or plays a sound; the view
// and audio read the arena state and the 'm' events emitted below.
import type { BossAttack, BossBrain, BossCtx, BossSpec } from '../../../../sim/bossfw';
import { moveToward } from '../../../../sim/enemies';
import type { EnemyDef } from '../../../../sim/mode';
import { distToSegment, type Sim } from '../../../../sim/sim';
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
  /** Seconds the light still holds Umbra after a broken Lights Out (0 = free), and the lamp that does. */
  pin: number;
  pinLamp: number;
  /** Seconds left in which its touch is harmless (after a blink). */
  grace: number;
  /** Its touch as spawned (difficulty included). */
  touch: number;
  /** Counts Lights Out broken by a lamp. */
  pinned: number;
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
    pin: 0,
    pinLamp: -1,
    grace: 0,
    touch: -1,
    pinned: 0,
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

/** A lit lamp's circle is a place Umbra will not stand (phase 2 on), unless Lights Out binds it to Wick's steps. */
function keepOutOfLamps(a: UmbraArena, e: Enemy): void {
  if (a.phase < 2 || a.lightsOut >= 0 || a.pin > 0) return;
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
  a.grace = BOSS.blinkGrace;
  keepOutOfLamps(a, c.e);
}

function hz(sim: Sim, p: Partial<Hazard> & { shape: Hazard['shape']; x: number; y: number; r: number; warn: number; dmg: number; kind: number }): Hazard {
  return sim.addHazard(p);
}

/** The lit lamp Umbra's mirrored place falls in when Wick stands at (x, y), or -1. This is the whole test of Lights Out. */
export function leadsInto(a: UmbraArena, x: number, y: number): number {
  return a.lamps.findIndex((l) => l.lit && Math.hypot(-x - l.x, -y - l.y) <= LIGHTS.pinR);
}

/** The lit lamp whose opposite place is nearest to (x, y), and how far that place is (-1 when none is lit). */
export function nearestLead(a: UmbraArena, x: number, y: number): [number, number] {
  let best = -1;
  let bd = Infinity;
  a.lamps.forEach((l, i) => {
    const d = Math.hypot(x + l.x, y + l.y);
    if (l.lit && d < bd) {
      bd = d;
      best = i;
    }
  });
  return [best, bd];
}

/** One lane of the Ten Doors: the door it comes from, and where it ends on the wall. */
export interface Lane {
  from: number;
  x2: number;
  y2: number;
}

/**
 * A volley: the door-to-opposite-door line nearest Wick, the shorter line
 * nearest Wick, a second line through the heart, and the shorter one mirrored
 * through the centre. Nowhere is safe to stand through all four, and all four
 * are settled when it begins, so what the signs show is what comes.
 */
export function doorVolley(a: UmbraArena, x: number, y: number, dir: number, coin: boolean): Lane[] {
  const n = DOORS.n;
  const D = a.doors;
  const away = (i: number, j: number): number => distToSegment(x, y, D[i].x, D[i].y, D[j].x, D[j].y);
  let mid = 0;
  for (let i = 1; i < n / 2; i++) if (away(i, i + n / 2) < away(mid, mid + n / 2) - 0.01) mid = i;
  let ci = 0;
  let cj = 1;
  for (let i = 0; i < n; i++) for (let k = 1; k < n / 2; k++) if (away(i, (i + k) % n) < away(ci, cj) - 0.01) [ci, cj] = [i, (i + k) % n];
  const used = new Set<number>();
  const lane = (i: number, j: number): Lane => {
    const swap = used.has(i) || (coin && !used.has(j));
    const [p, q] = swap ? [j, i] : [i, j];
    used.add(p);
    return { from: p, x2: D[q].x, y2: D[q].y };
  };
  const cross = lane(mid, mid + n / 2);
  const chord = lane(ci, cj);
  // the few slivers no door-to-door line reaches: that lane runs from its door through Wick to the wall
  if (Math.min(away(ci, cj), away(mid, mid + n / 2)) > DOORS.w) {
    const d = D[chord.from];
    const ux = x - d.x;
    const uy = y - d.y;
    const k = (-2 * (d.x * ux + d.y * uy)) / (ux * ux + uy * uy);
    chord.x2 = d.x + ux * k;
    chord.y2 = d.y + uy * k;
  }
  const m2 = (mid + (dir > 0 ? 2 : 3)) % (n / 2);
  const cross2 = lane(m2, m2 + n / 2);
  const back = lane((ci + n / 2) % n, (cj + n / 2) % n);
  return [cross, chord, cross2, back];
}

// ------------------------------------------------------------------- attacks

export interface UmbraS {
  step: number;
  n: number;
  pts: [number, number][];
  t0: number;
  order: number[];
  lanes: Lane[];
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
    // a line through itself and Wick: it cuts both ways at once, before it and behind it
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
        for (const k of [len, -len]) hz(sim, { shape: 'line', x: e.x, y: e.y, x2: e.x + ux * k, y2: e.y + uy * k, r: BEAM.w, warn: BEAM.warn, dmg: BEAM.dmg, kind: HZ.beam });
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
      const dir = c.e.beat++ % 2 === 0 ? 1 : -1;
      const h = c.sim.hero;
      s.lanes = doorVolley(arenaOf(c.sim), h.x, h.y, dir, c.sim.rng.next() < 0.5);
      s.order = s.lanes.map((l) => l.from);
      mev(c.sim, 'doors', c.e.x, c.e.y, s.order[0], dir);
    },
    tick(c, _dt, t) {
      const { sim, s } = c;
      const a = arenaOf(sim);
      while (s.step < s.order.length && t >= s.step * DOORS.gap) {
        const o = s.lanes[s.step++];
        const i = o.from;
        const d = a.doors[i];
        d.open = 0;
        hz(sim, { shape: 'line', x: d.x, y: d.y, x2: o.x2, y2: o.y2, r: DOORS.w, warn: DOORS.warn, dmg: DOORS.dmg, kind: HZ.door });
        mev(sim, 'door', d.x, d.y, i, o.x2, o.y2);
      }
      return t >= (s.order.length - 1) * DOORS.gap + DOORS.warn + 0.15;
    },
  },
  {
    // the ultimate: the lantern drinks every light. Umbra is Wick's exact mirror while it does, so he can walk it into a lit lamp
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
      // mercy: the place opposite some lit lamp must be reachable inside the warning, with room to spare
      const h = sim.hero;
      if (nearestLead(a, h.x, h.y)[1] - LIGHTS.pinR >= h.speed * LIGHTS.warn * 0.6) {
        let best = a.lamps[0];
        let bi = 0;
        a.lamps.forEach((l, i) => {
          if (Math.hypot(l.x + h.x, l.y + h.y) < Math.hypot(best.x + h.x, best.y + h.y)) {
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
      const a = arenaOf(c.sim);
      // no lag here: where it stands is what the lamp tests
      if (a.lightsOut >= 0) [c.e.x, c.e.y] = mirrorPoint(c.sim, a);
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
  state: () => ({ step: 0, n: 0, pts: [], t0: 0, order: [], lanes: [] }),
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
    if (arenaOf(c.sim).pin > 0) return;
    if (p === 1) mirrorStep(c, dt, BOSS.mirrorK[0]);
    else if (p === 2) {
      const h = c.sim.hero;
      if (Math.hypot(h.x - c.e.x, h.y - c.e.y) > 90) moveToward(c.e, h.x, h.y, BOSS.creep, dt);
    } else if (p === 3) {
      if (Math.hypot(c.e.x, c.e.y) > 4) moveToward(c.e, 0, 0, BOSS.anchor, dt);
    } else mirrorStep(c, dt, BOSS.mirrorK[3]);
  },
  onPhase(c, phase) {
    const { sim, e } = c;
    const a = arenaOf(sim);
    a.phase = phase;
    a.phaseT = 0;
    a.guard = BOSS.phaseGuard;
    e.armor = 0;
    c.brain.interrupt(phase >= 3 ? BOSS.bannerRest : BOSS.phaseGuard + 0.2);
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
    if (a.pin > 0) {
      a.pin -= dt;
      if (a.pin <= 0) {
        // holding it burns the lamp out, and it is free
        e.armor = 1;
        a.grace = BOSS.blinkGrace;
        const l = a.lamps[a.pinLamp];
        l.lit = false;
        l.prog = 0;
        l.since = 0;
        mev(c.sim, 'lampOut', l.x, l.y, a.pinLamp);
      }
    }
    // its touch is harmless just after a blink, while Lights Out moves it with Wick, and while the light holds it
    if (a.touch < 0) a.touch = e.dmg;
    a.grace -= dt;
    e.dmg = a.grace > 0 || a.lightsOut >= 0 || a.pin > 0 ? 0 : a.touch;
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
  // Lights Out lands: if a lit lamp has caught Umbra the wave breaks, otherwise it strikes
  if (a.lightsOut >= 0) a.lightsOut += dt;
  for (const z of sim.hazards) {
    if (z.kind !== HZ.lightsOut || z.t + dt < z.warn) continue;
    const by = leadsInto(a, h.x, h.y);
    const e = c.boss;
    if (by < 0) sim.hurtHero(LIGHTS.dmg, h.x, h.y, 'hz' + HZ.lightsOut);
    else if (e) {
      [e.x, e.y] = mirrorPoint(sim, a);
      e.armor = LIGHTS.open;
      a.pin = LIGHTS.pin;
      a.pinLamp = by;
      a.pinned++;
      a.brain?.interrupt(LIGHTS.pin + 0.4);
    }
    mev(sim, 'lightsHit', e?.x ?? 0, e?.y ?? 0, by >= 0 ? 1 : 0);
    // every other lamp is drunk dry
    a.lamps.forEach((l, i) => {
      if (l.lit && i !== by) {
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
  a.pin = 0;
  a.darkTarget = 0;
  a.lamps.forEach((l) => {
    l.lit = true;
    l.since = 0;
  });
  mev(c.sim, 'defeat', e.x, e.y, c.sim.hero.x, c.sim.hero.y);
}

/** Helps the automated players: lead the shadow into a lamp for Lights Out, never touch it. */
export function umbraBotScore(c: LC, px: number, py: number): number {
  const { a, sim } = c;
  let s = 0;
  const lo = sim.hazards.find((z) => z.kind === HZ.lightsOut);
  if (lo) {
    const [, bd] = nearestLead(a, px, py);
    if (bd <= LIGHTS.pinR - 8) s += 260;
    else if (bd < Infinity) s -= bd * 0.6;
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
  if (b && b.dmg > 0) {
    const d = Math.hypot(px - b.x, py - b.y);
    if (d < 70) s -= (70 - d) * 1.2;
  }
  // the floor edge in phase 4
  const r = Math.hypot(px, py);
  if (r > a.floorR - 30) s -= (r - a.floorR + 30) * 2;
  return s;
}

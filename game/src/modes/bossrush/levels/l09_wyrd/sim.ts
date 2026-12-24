// Level 9 - The Wyrd Three: Brannoch, Síle and Old Murrin.
// Three bodies, one life, taking turns; threads between them.
//
// How the shared life works (see NOTES.md): the boss that fight.ts spawns
// ('wyrd') is the life itself, an untargetable anchor parked far outside the
// arena. The three sisters are ordinary enemies with a huge nominal health;
// every tick `late` moves whatever they lost onto the anchor and tops them up
// again, so every skill, burn and modifier lands exactly once, the damage
// numbers appear on the sister that was struck, and the boss bar, phases and
// ward-shards all follow the anchor.
import type { BossAttack, BossCtx, BossSpec } from '../../../../sim/bossfw';
import type { EnemyDef } from '../../../../sim/mode';
import { HERO_R, distToSegment, type Sim } from '../../../../sim/sim';
import type { Enemy } from '../../../../sim/types';
import { walkInArena } from '../../fight';
import type { LevelCtx } from '../../contract';

// --------------------------------------------------------------- numbers

export const R = 620;
export const HP = 15000;
/** Hazard kinds (level 9 owns 900..999). */
export const HZ = {
  slam: 901,
  dart: 902,
  thread: 903,
  quake: 904,
  weave: 905,
} as const;

export const W = {
  restLo: 1.0,
  restHi: 1.5,
  intro: 3.0,
  phaseInvuln: 1.0,
  // Brannoch
  bSpeed: 44,
  bKeep: 190,
  slamAim: 0.3,
  slamWarn: 1.1,
  slamLen: 380,
  slamHalf: 50,
  slamDmg: 24,
  quakeWind: 0.4,
  quakeWarn: 0.8,
  quakeSeg: 100,
  quakeSegs: 4,
  quakeGap: 0.22,
  quakeHalf: 30,
  quakeSpread: 0.78,
  quakeDmg: 20,
  // Síle
  sSpeed: 170,
  sOrbit: 225,
  dartWarn: 0.7,
  dartGap: 0.16,
  dartHalf: 22,
  dartPast: 80,
  dartMax: 360,
  dartDmg: 16,
  needleLife: 3,
  needleHalf: 5,
  needleDmg: 8,
  // Murrin
  mSpeed: 55,
  mKeep: 370,
  threadWind: 0.3,
  threadWarn: 1.0,
  threadHalf: 14,
  threadDmg: 14,
  threadWall: 6,
  threadTouch: 10,
  threadCut: 300,
  threadLife: 15,
  threadMax: 2,
  weaveCirc: 235,
  weaveWarn: 1.6,
  weaveShrink: 4.5,
  weaveHalf: 12,
  weaveDmg: 16,
  weaveTouch: 20,
  // the shared life: the sister whose turn it is passes more of a blow to it than the two who wait
  passOn: 0.23,
  passOff: 0.1,
  // together (phase 3)
  countBeat: 0.4,
  togetherDartWarn: 1.0,
  // before a turn of her own a sister comes this close to Wick, so she is in the frame when she acts
  near: 250,
  nearSpeed: [260, 360, 260],
  // before the count of a together-turn the three walk to places this far from their middle
  spreadR: 200,
  spreadSpeed: 340,
  spreadMin: 0.45,
};

export const SIS_B = 0;
export const SIS_S = 1;
export const SIS_M = 2;
export const SIS_KINDS = ['wyrd_b', 'wyrd_s', 'wyrd_m'];
export const SIS_NAMES = ['Brannoch', 'Síle', 'Old Murrin'];

export const ANCHOR: EnemyDef = { kind: 'wyrd', name: 'The Wyrd Three', hp: HP, speed: 0, dmg: 0, r: 30, xp: 0, mass: 99, boss: true };
const SIS_HP = 1e8;
export const SISTERS: EnemyDef[] = [
  { kind: 'wyrd_b', name: 'Brannoch', hp: SIS_HP, speed: W.bSpeed, dmg: 0, r: 34, xp: 0, mass: 99 },
  { kind: 'wyrd_s', name: 'Síle', hp: SIS_HP, speed: W.sSpeed, dmg: 0, r: 24, xp: 0, mass: 99 },
  { kind: 'wyrd_m', name: 'Old Murrin', hp: SIS_HP, speed: W.mSpeed, dmg: 0, r: 30, xp: 0, mass: 99 },
];

/** The anchor is parked here (outside every skill's reach and the spatial grid's live cells). */
const PARK = 2600;

// ----------------------------------------------------------------- state

export interface Sister {
  e: Enemy;
  who: number;
  /** An attack is moving her (idle steering stops). */
  busy: boolean;
  /** Held still (a thread being strung from her). */
  pin: number;
  /** Animation: 0 idle, 1 wind-up, 2 strike, 3 dash, 4 weave. */
  act: number;
  actT: number;
  /** Facing angle (where her weapon points). */
  ang: number;
  /** Idle orbit direction / timer. */
  dir: number;
  dirT: number;
  /** Health lost this fight (for the view / stats). */
  lost: number;
}

export interface Thread {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  a: number;
  b: number;
  /** Sister whose 300 damage cuts it. */
  anchor: number;
  /** Damage dealt to the anchor sister since strung. */
  cut: number;
  /** Seconds since strung. */
  t: number;
}

export interface Needle {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  t: number;
}

export interface Weave {
  cx: number;
  cy: number;
  rot: number;
  /** 0 gather, 1 marked, 2 strung and shrinking. */
  step: number;
  t: number;
  /** Size of the triangle (1 = full, shrinks to ~0). */
  k: number;
}

/** Phase 3, before the count: the three walk to separate places around Wick. */
export interface Spread {
  t: number;
  rot: number;
  /** Which corner each sister takes. */
  order: [number, number, number];
  /** Where each sister is going (follows Wick until they have arrived). */
  at: [number, number][];
}

export interface WyrdState {
  sim: Sim;
  anchor: Enemy | null;
  sis: Sister[];
  threads: Thread[];
  needles: Needle[];
  weave: Weave | null;
  /** Whose turn: -1 nobody, 0..2 a sister, 3 all three. */
  crown: number;
  crownT: number;
  /** Shared count in phase 3 (1..3 while counting, 0 otherwise). */
  count: number;
  invulnT: number;
  phase: number;
  defeated: boolean;
  /** Last sister struck (the fall happens there). */
  lastHit: number;
  /** A sister walking in before her own turn (-1 nobody). */
  walk: number;
  spread: Spread | null;
  /** When the attack proper began, on the attack's clock (after the walking). */
  t0: number;
  /** Attack-local memory. */
  step: number;
  k: number;
  aim: number;
  tx: number;
  ty: number;
  /** Planned parts of a together-turn. */
  plan: { slam: number; dart: [number, number] | null; thread: [number, number] | null };
  /** A thread being strung: its two sisters and where its pegs go. */
  pend: { i: number; j: number; x1: number; y1: number; x2: number; y2: number } | null;
  /** Where the three stood when the life gave out. */
  fall: [number, number][] | null;
  cuts: number;
  nextId: number;
}

const STATES = new WeakMap<Sim, WyrdState>();
export function wyrdState(sim: Sim): WyrdState | undefined {
  return STATES.get(sim);
}

function mev(sim: Sim, k: string, x: number, y: number, a = 0, b = 0, c = 0): void {
  sim.emit({ t: 'm', k, x, y, a, b, c, s: '' });
}

export function initArena(sim: Sim): WyrdState {
  const a: WyrdState = {
    sim,
    anchor: null,
    sis: [],
    threads: [],
    needles: [],
    weave: null,
    crown: -1,
    crownT: 0,
    count: 0,
    invulnT: 0,
    phase: 1,
    defeated: false,
    lastHit: 0,
    walk: -1,
    spread: null,
    t0: 0,
    step: 0,
    k: 0,
    aim: 0,
    tx: 0,
    ty: 0,
    plan: { slam: 0, dart: null, thread: null },
    pend: null,
    fall: null,
    cuts: 0,
    nextId: 1,
  };
  STATES.set(sim, a);
  return a;
}

/** Where each sister stands when the loom lets her go. */
export const LOOM: [number, number] = [0, -R * 0.66];
export const START: [number, number][] = [
  [-190, -150],
  [190, -160],
  [0, -350],
];

function spawnSisters(sim: Sim, a: WyrdState, anchor: Enemy): void {
  a.anchor = anchor;
  for (let i = 0; i < 3; i++) {
    const e = sim.spawnEnemy(SIS_KINDS[i], LOOM[0], LOOM[1], 1);
    e.u = i;
    e.nosep = true;
    a.sis.push({ e, who: i, busy: true, pin: 0, act: 0, actT: 0, ang: Math.PI / 2, dir: i === SIS_S ? 1 : -1, dirT: 2, lost: 0 });
  }
}

// ----------------------------------------------------------------- geometry

function clampIn(x: number, y: number, lim: number): [number, number] {
  const d = Math.hypot(x, y);
  return d > lim ? [(x / d) * lim, (y / d) * lim] : [x, y];
}

function steer(e: Enemy, tx: number, ty: number, speed: number, dt: number): void {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return;
  let sp = speed;
  if (e.freezeT > 0 || e.stunT > 0) sp = 0;
  else if (e.chillT > 0) sp *= 0.6;
  const step = Math.min(d, sp * dt);
  e.x += (dx / d) * step;
  e.y += (dy / d) * step;
}

/** The weave triangle's corners right now. */
export function weaveCorners(w: Weave): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < 3; i++) {
    const t = w.rot + (i / 3) * Math.PI * 2;
    out.push([w.cx + Math.cos(t) * W.weaveCirc * w.k, w.cy + Math.sin(t) * W.weaveCirc * w.k]);
  }
  return out;
}

export function insideTri(px: number, py: number, c: [number, number][]): boolean {
  let pos = 0;
  let neg = 0;
  for (let i = 0; i < 3; i++) {
    const [x1, y1] = c[i];
    const [x2, y2] = c[(i + 1) % 3];
    const cr = (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1);
    if (cr > 0) pos++;
    else if (cr < 0) neg++;
  }
  return pos === 0 || neg === 0;
}

function segCross(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): boolean {
  const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  const d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
  const d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Shortest distance between two segments. */
export function segDist(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): number {
  if (segCross(ax, ay, bx, by, cx, cy, dx, dy)) return 0;
  return Math.min(
    distToSegment(ax, ay, cx, cy, dx, dy),
    distToSegment(bx, by, cx, cy, dx, dy),
    distToSegment(cx, cy, ax, ay, bx, by),
    distToSegment(dx, dy, ax, ay, bx, by),
  );
}

/** A marked strip: segment plus half-width. */
export interface Strip {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  r: number;
}

/**
 * Is there a spot the hero can reach within `reach` that is clear of every
 * strip (with a margin), inside the arena, clear of needles and on this side
 * of every strung thread? The phase-3 together-turn plans its three attacks
 * with this, so a shared count never leaves nowhere to stand.
 */
export function safeSpot(a: WyrdState, hx: number, hy: number, strips: Strip[], reach: number): [number, number] | null {
  const margin = HERO_R * 0.6 + 10;
  for (let rr = 0; rr <= reach; rr += 12) {
    const n = rr === 0 ? 1 : 28;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      const px = hx + Math.cos(t) * rr;
      const py = hy + Math.sin(t) * rr;
      if (Math.hypot(px, py) > R - HERO_R - 4) continue;
      let ok = true;
      for (const s of strips) {
        if (distToSegment(px, py, s.x1, s.y1, s.x2, s.y2) < s.r + margin) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      for (const nd of a.needles) {
        if (nd.t < W.needleLife - 0.2 && distToSegment(px, py, nd.x1, nd.y1, nd.x2, nd.y2) < W.needleHalf + margin) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      for (const th of a.threads) {
        if (distToSegment(px, py, th.x1, th.y1, th.x2, th.y2) < W.threadWall + margin || segCross(hx, hy, px, py, th.x1, th.y1, th.x2, th.y2)) {
          ok = false;
          break;
        }
      }
      if (ok) return [px, py];
    }
  }
  return null;
}

// ----------------------------------------------------------------- turns

function crown(c: WC, who: number): void {
  const a = c.s;
  if (a.crown !== who) {
    a.crown = who;
    a.crownT = 0;
    const s = who >= 0 && who < 3 ? a.sis[who].e : null;
    mev(c.sim, 'wyrd_crown', s ? s.x : 0, s ? s.y : 0, who);
  }
}

type WC = BossCtx<WyrdState>;

function slamLine(sim: Sim, b: Enemy, ang: number, warn = W.slamWarn): void {
  const ux = Math.cos(ang);
  const uy = Math.sin(ang);
  sim.addHazard({
    shape: 'line',
    x: b.x + ux * 12,
    y: b.y + uy * 12,
    x2: b.x + ux * W.slamLen,
    y2: b.y + uy * W.slamLen,
    r: W.slamHalf,
    warn,
    dmg: W.slamDmg,
    kind: HZ.slam,
  });
}

/** Where Síle's next dart ends: through the hero and a little past, never out of the room. */
function dartTarget(sim: Sim, s: Enemy, side = 0): [number, number] {
  const h = sim.hero;
  let dx = h.x - s.x;
  let dy = h.y - s.y;
  const d = Math.hypot(dx, dy) || 1;
  dx /= d;
  dy /= d;
  let tx = h.x + dx * W.dartPast - dy * side;
  let ty = h.y + dy * W.dartPast + dx * side;
  const ex = tx - s.x;
  const ey = ty - s.y;
  const el = Math.hypot(ex, ey) || 1;
  if (el > W.dartMax) {
    tx = s.x + (ex / el) * W.dartMax;
    ty = s.y + (ey / el) * W.dartMax;
  }
  return clampIn(tx, ty, R - 40);
}

function dartLine(sim: Sim, s: Enemy, tx: number, ty: number, warn = W.dartWarn): void {
  sim.addHazard({ shape: 'line', x: s.x, y: s.y, x2: tx, y2: ty, r: W.dartHalf, warn, dmg: W.dartDmg, kind: HZ.dart });
}

function dashTo(c: WC, si: Sister, tx: number, ty: number): void {
  const e = si.e;
  c.s.needles.push({ x1: e.x, y1: e.y, x2: tx, y2: ty, t: 0 });
  mev(c.sim, 'wyrd_dash', tx, ty, Math.atan2(ty - e.y, tx - e.x), e.x, e.y);
  si.ang = Math.atan2(ty - e.y, tx - e.x);
  e.x = tx;
  e.y = ty;
  si.act = 3;
  si.actT = 0;
}

/** The pairs of sisters a new thread could join, the one passing closest to Wick first. */
function threadPairs(a: WyrdState, sim: Sim, allowS: boolean): [number, number][] {
  const pairs: [number, number][] = allowS ? [[SIS_B, SIS_M], [SIS_S, SIS_M], [SIS_B, SIS_S]] : [[SIS_B, SIS_M]];
  const h = sim.hero;
  const far = ([i, j]: [number, number]): number => distToSegment(h.x, h.y, a.sis[i].e.x, a.sis[i].e.y, a.sis[j].e.x, a.sis[j].e.y);
  return pairs
    .filter(([i, j]) => {
      const p = a.sis[i].e;
      const q = a.sis[j].e;
      const len = Math.hypot(p.x - q.x, p.y - q.y);
      return len >= 150 && len <= 900 && !a.threads.some((t) => (t.a === i && t.b === j) || (t.a === j && t.b === i));
    })
    .sort((p, q) => far(p) - far(q));
}

function threadLine(sim: Sim, a: WyrdState, i: number, j: number): void {
  const p = a.sis[i].e;
  const q = a.sis[j].e;
  sim.addHazard({ shape: 'line', x: p.x, y: p.y, x2: q.x, y2: q.y, r: W.threadHalf, warn: W.threadWarn, dmg: W.threadDmg, kind: HZ.thread });
  a.sis[i].pin = W.threadWarn;
  a.sis[j].pin = W.threadWarn;
  a.pend = { i, j, x1: p.x, y1: p.y, x2: q.x, y2: q.y };
}

function stringPending(c: WC): void {
  const p = c.s.pend;
  if (!p) return;
  c.s.pend = null;
  stringThread(c, p.i, p.j, p.x1, p.y1, p.x2, p.y2);
}

function stringThread(c: WC, i: number, j: number, x1: number, y1: number, x2: number, y2: number): void {
  const a = c.s;
  while (a.threads.length >= W.threadMax) {
    const old = a.threads.shift()!;
    mev(c.sim, 'wyrd_fray', (old.x1 + old.x2) / 2, (old.y1 + old.y2) / 2, old.id);
  }
  const anchor = i === SIS_M ? j : i;
  a.threads.push({ id: a.nextId++, x1, y1, x2, y2, a: i, b: j, anchor, cut: 0, t: 0 });
  mev(c.sim, 'wyrd_string', (x1 + x2) / 2, (y1 + y2) / 2, i, j);
  // anyone standing on the new thread is put off it, on the nearer side
  pushOffThreads(c.sim, a);
}

// ----------------------------------------------------------------- attacks

/**
 * A sister's own turn, begun only once she stands near Wick: crowned, she walks
 * in first (nothing is marked yet), then the attack runs on its own clock.
 */
function walkInFirst(who: number, atk: BossAttack<WyrdState>): BossAttack<WyrdState> {
  return {
    ...atk,
    begin(c) {
      atk.begin(c);
      c.s.walk = who;
      c.s.sis[who].act = 0;
    },
    tick(c, dt, t) {
      const { sim, s: a } = c;
      if (a.walk === who) {
        const si = a.sis[who];
        const h = sim.hero;
        const dx = h.x - si.e.x;
        const dy = h.y - si.e.y;
        const d = Math.hypot(dx, dy) || 1;
        si.ang = Math.atan2(dy, dx);
        if (d > W.near + 1) {
          // the longer it takes the faster she comes: nobody outruns her for long, and no frost holds her for ever
          const to: [number, number] = [h.x - (dx / d) * W.near, h.y - (dy / d) * W.near];
          stride(si.e, to[0], to[1], W.nearSpeed[who] + 260 * t, dt, t > 2);
          return false;
        }
        a.walk = -1;
        a.t0 = t;
        si.act = 1;
        si.actT = 0;
      }
      return atk.tick(c, dt, t - a.t0);
    },
  };
}

function stride(e: Enemy, tx: number, ty: number, speed: number, dt: number, unstoppable: boolean): void {
  if (!unstoppable) return steer(e, tx, ty, speed, dt);
  const d = Math.hypot(tx - e.x, ty - e.y) || 1;
  const step = Math.min(d, speed * dt);
  e.x += ((tx - e.x) / d) * step;
  e.y += ((ty - e.y) / d) * step;
}

const TURNS: BossAttack<WyrdState>[] = [
  {
    // Brannoch lifts the stone hammer and brings it down along a marked lane in front of her
    id: 'slam',
    phases: [1, 2],
    begin(c) {
      crown(c, SIS_B);
      const b = c.s.sis[SIS_B];
      b.busy = true;
      b.act = 1;
      b.actT = 0;
      c.s.step = 0;
    },
    tick(c, _dt, t) {
      const { sim, s: a } = c;
      const b = a.sis[SIS_B];
      const h = sim.hero;
      if (a.step === 0) {
        b.ang = Math.atan2(h.y - b.e.y, h.x - b.e.x);
        if (t >= W.slamAim) {
          a.step = 1;
          slamLine(sim, b.e, b.ang);
          mev(sim, 'wyrd_lift', b.e.x, b.e.y, b.ang);
        }
        return false;
      }
      if (a.step === 1 && t >= W.slamAim + W.slamWarn) {
        a.step = 2;
        b.act = 2;
        b.actT = 0;
      }
      if (t >= W.slamAim + W.slamWarn + 0.45) {
        b.busy = false;
        b.act = 0;
        return true;
      }
      return false;
    },
  },
  {
    // Síle: three quick dashes, each through a marked lane to a point near the hero; each leaves a needle line
    id: 'dart',
    phases: [1, 2],
    begin(c) {
      crown(c, SIS_S);
      const s = c.s.sis[SIS_S];
      s.busy = true;
      s.act = 1;
      s.actT = 0;
      c.s.step = 0;
      c.s.k = 0;
    },
    tick(c, _dt, t) {
      const { sim, s: a } = c;
      const s = a.sis[SIS_S];
      const per = W.dartWarn + W.dartGap;
      const k = Math.floor(t / per);
      if (k >= 3) {
        if (t >= 3 * per + 0.25) {
          s.busy = false;
          s.act = 0;
          return true;
        }
        return false;
      }
      const lt = t - k * per;
      if (a.step === k * 2) {
        // mark the next dart
        [a.tx, a.ty] = dartTarget(sim, s.e);
        dartLine(sim, s.e, a.tx, a.ty);
        s.ang = Math.atan2(a.ty - s.e.y, a.tx - s.e.x);
        s.act = 1;
        s.actT = 0;
        a.step++;
        mev(sim, 'wyrd_aim', s.e.x, s.e.y, s.ang, k);
      } else if (a.step === k * 2 + 1 && lt >= W.dartWarn) {
        dashTo(c, s, a.tx, a.ty);
        a.step++;
      }
      return false;
    },
  },
  {
    // Old Murrin strings a thread between two sisters; once strung it is a wall that hurts until cut
    id: 'thread',
    phases: [1, 2],
    begin(c) {
      crown(c, SIS_M);
      const m = c.s.sis[SIS_M];
      m.busy = true;
      m.act = 1;
      m.actT = 0;
      c.s.step = 0;
    },
    tick(c, _dt, t) {
      const { sim, s: a } = c;
      const m = a.sis[SIS_M];
      if (a.step === 0 && t >= W.threadWind) {
        const pair = threadPairs(a, sim, a.phase >= 2)[0];
        if (pair) {
          threadLine(sim, a, pair[0], pair[1]);
          m.act = 4;
          a.step = 1;
          mev(sim, 'wyrd_spin', m.e.x, m.e.y, pair[0], pair[1]);
        } else {
          a.step = 2;
          a.k = t;
        }
      }
      if (a.step === 1 && t >= W.threadWind + W.threadWarn) {
        stringPending(c);
        a.step = 2;
        a.k = t;
      }
      if (a.step === 2 && t >= a.k + 0.3) {
        m.busy = false;
        m.act = 0;
        return true;
      }
      return false;
    },
  },
  {
    // Brannoch strikes the floor: three cracks run out from her, their marks growing ahead of them
    id: 'quake',
    phases: [2],
    begin(c) {
      crown(c, SIS_B);
      const b = c.s.sis[SIS_B];
      b.busy = true;
      b.act = 1;
      b.actT = 0;
      c.s.step = 0;
      c.s.aim = Math.atan2(c.sim.hero.y - b.e.y, c.sim.hero.x - b.e.x);
    },
    tick(c, _dt, t) {
      const { sim, s: a } = c;
      const b = a.sis[SIS_B];
      if (t < W.quakeWind) {
        b.ang = a.aim = Math.atan2(sim.hero.y - b.e.y, sim.hero.x - b.e.x);
        return false;
      }
      const lt = t - W.quakeWind;
      if (a.step === 0) {
        b.act = 2;
        b.actT = 0;
        mev(sim, 'wyrd_quake', b.e.x, b.e.y, a.aim);
      }
      while (a.step < W.quakeSegs && lt >= a.step * W.quakeGap) {
        const j = a.step;
        for (let n = -1; n <= 1; n++) {
          const ang = a.aim + n * W.quakeSpread;
          const ux = Math.cos(ang);
          const uy = Math.sin(ang);
          const d0 = 30 + j * W.quakeSeg;
          const d1 = d0 + W.quakeSeg;
          const [x1, y1] = [b.e.x + ux * d0, b.e.y + uy * d0];
          const [x2, y2] = clampIn(b.e.x + ux * d1, b.e.y + uy * d1, R);
          if (Math.hypot(x1, y1) > R - 10) continue;
          sim.addHazard({ shape: 'line', x: x1, y: y1, x2, y2, r: W.quakeHalf, warn: W.quakeWarn, dmg: W.quakeDmg, kind: HZ.quake });
        }
        a.step++;
      }
      if (lt >= (W.quakeSegs - 1) * W.quakeGap + W.quakeWarn + 0.35) {
        b.busy = false;
        b.act = 0;
        return true;
      }
      return false;
    },
  },
  {
    // Old Murrin threads all three together: a triangle around the hero that shrinks to its middle
    id: 'weave',
    phases: [2, 3],
    begin(c) {
      const { sim, s: a } = c;
      crown(c, SIS_M);
      for (const th of a.threads) mev(sim, 'wyrd_fray', (th.x1 + th.x2) / 2, (th.y1 + th.y2) / 2, th.id);
      a.threads.length = 0;
      const [cx, cy] = clampIn(sim.hero.x, sim.hero.y, R - W.weaveCirc - 45);
      a.weave = { cx, cy, rot: sim.rng.angle(), step: 0, t: 0, k: 1 };
      for (const s of a.sis) {
        s.busy = true;
        s.act = 4;
        s.actT = 0;
      }
      mev(sim, 'wyrd_gather', cx, cy);
    },
    tick(c, dt) {
      const { sim, s: a } = c;
      const w = a.weave!;
      w.t += dt;
      const corners = weaveCorners(w);
      if (w.step === 0) {
        let there = true;
        for (let i = 0; i < 3; i++) {
          const e = a.sis[i].e;
          steer(e, corners[i][0], corners[i][1], 520, dt);
          if (Math.hypot(e.x - corners[i][0], e.y - corners[i][1]) > 2) there = false;
        }
        if (w.t > 1.0) {
          for (let i = 0; i < 3; i++) [a.sis[i].e.x, a.sis[i].e.y] = corners[i];
          there = true;
        }
        // needle lines must be gone before the loom closes, so the way out is clear
        if (there && a.needles.length === 0) {
          w.step = 1;
          w.t = 0;
          for (let i = 0; i < 3; i++) {
            const [x1, y1] = corners[i];
            const [x2, y2] = corners[(i + 1) % 3];
            sim.addHazard({ shape: 'line', x: x1, y: y1, x2, y2, r: W.weaveHalf, warn: W.weaveWarn, dmg: W.weaveDmg, kind: HZ.weave });
          }
          mev(sim, 'wyrd_weave', w.cx, w.cy);
        }
        return false;
      }
      if (w.step === 1) {
        if (w.t >= W.weaveWarn) {
          w.step = 2;
          w.t = 0;
          mev(sim, 'wyrd_string', w.cx, w.cy, 9, 9);
        }
        return false;
      }
      if (w.step === 2) {
        w.k = Math.max(0.06, 1 - w.t / W.weaveShrink);
        const cs = weaveCorners(w);
        for (let i = 0; i < 3; i++) [a.sis[i].e.x, a.sis[i].e.y] = cs[i];
        if (w.t >= W.weaveShrink) {
          w.step = 3;
          w.t = 0;
          mev(sim, 'wyrd_snap', w.cx, w.cy);
          // the three spring apart again
          for (let i = 0; i < 3; i++) {
            const ang = w.rot + (i / 3) * Math.PI * 2;
            a.sis[i].e.kx = Math.cos(ang) * 420;
            a.sis[i].e.ky = Math.sin(ang) * 420;
          }
        }
        return false;
      }
      for (const s of a.sis) {
        s.e.x += s.e.kx * dt;
        s.e.y += s.e.ky * dt;
        s.e.kx *= Math.max(0, 1 - 6 * dt);
        s.e.ky *= Math.max(0, 1 - 6 * dt);
      }
      if (w.t >= 0.45) {
        a.weave = null;
        for (const s of a.sis) {
          s.busy = false;
          s.act = 0;
          s.e.kx = 0;
          s.e.ky = 0;
        }
        return true;
      }
      return false;
    },
  },
  {
    // Phase 3: all three on a shared count - a slam, a dart and a thread at once, planned so a safe spot always exists
    id: 'together',
    phases: [3],
    begin(c) {
      crown(c, 3);
      const a = c.s;
      a.step = 0;
      a.count = 0;
      for (const s of a.sis) {
        s.busy = true;
        s.act = 0;
      }
      // the last count's thread frays as they take new places: each count strings its own
      for (const th of a.threads) mev(c.sim, 'wyrd_fray', (th.x1 + th.x2) / 2, (th.y1 + th.y2) / 2, th.id);
      a.threads.length = 0;
      a.spread = takePlaces(a, c.sim);
      mev(c.sim, 'wyrd_spread', c.sim.hero.x, c.sim.hero.y);
    },
    tick(c, dt, clock) {
      const { sim, s: a } = c;
      const h = sim.hero;
      const [B, S, M] = a.sis;
      if (a.spread) {
        if (!walkToPlaces(a, sim, dt)) return false;
        a.spread = null;
        a.t0 = clock;
      }
      const t = clock - a.t0;
      // the count: one, two, three
      const beat = Math.min(3, Math.floor(t / W.countBeat) + 1);
      if (a.step < 3 && beat > a.count && beat <= 3) {
        a.count = beat;
        mev(sim, 'wyrd_count', h.x, h.y, beat);
        if (beat === 2) {
          B.act = 1;
          S.act = 1;
          M.act = 1;
        }
      }
      B.ang = a.step === 0 ? Math.atan2(h.y - B.e.y, h.x - B.e.x) : B.ang;
      if (a.step === 0 && t >= W.countBeat * 2) {
        a.step = 1;
        planTogether(c);
        a.count = 3;
        if (a.plan.slam !== -99) {
          B.ang = a.plan.slam;
          slamLine(sim, B.e, B.ang);
        }
        if (a.plan.dart) {
          [a.tx, a.ty] = a.plan.dart;
          S.ang = Math.atan2(a.ty - S.e.y, a.tx - S.e.x);
          dartLine(sim, S.e, a.tx, a.ty, W.togetherDartWarn);
        }
        if (a.plan.thread) {
          const [i, j] = a.plan.thread;
          threadLine(sim, a, i, j);
          M.act = 4;
        }
        mev(sim, 'wyrd_together', h.x, h.y, a.plan.dart ? 1 : 0, a.plan.thread ? 1 : 0);
        return false;
      }
      const lt = t - W.countBeat * 2;
      if (a.step === 1 && lt >= W.togetherDartWarn) {
        a.step = 2;
        if (a.plan.dart) dashTo(c, S, a.tx, a.ty);
        if (a.plan.thread) stringPending(c);
      }
      if (a.step === 2 && lt >= W.slamWarn) {
        a.step = 3;
        B.act = 2;
        B.actT = 0;
        a.count = 0;
      }
      if (lt >= W.slamWarn + 0.45) {
        for (const s of a.sis) {
          s.busy = false;
          s.act = 0;
        }
        a.count = 0;
        a.plan.thread = null;
        a.plan.dart = null;
        return true;
      }
      return false;
    },
  },
];

const WALKS: Record<string, number> = { slam: SIS_B, quake: SIS_B, dart: SIS_S, thread: SIS_M };
const ATTACKS = TURNS.map((atk) => (atk.id in WALKS ? walkInFirst(WALKS[atk.id], atk) : atk));

// ------------------------------------------------- places around Wick (phase 3)

/** The three corners around Wick for a turn `rot`. By the rim their middle stays inside and Wick faces one side of it. */
function places(sim: Sim, sp: { rot: number }): { at: [number, number][]; off: number } {
  const h = sim.hero;
  const [cx, cy] = clampIn(h.x, h.y, R - 56 - W.spreadR);
  const off = Math.hypot(h.x - cx, h.y - cy);
  const third = (Math.PI * 2) / 3;
  if (off > 30) {
    const out = Math.atan2(h.y - cy, h.x - cx) + third / 2;
    sp.rot = out + Math.round((sp.rot - out) / third) * third;
  }
  const at: [number, number][] = [];
  for (let i = 0; i < 3; i++) at.push([cx + Math.cos(sp.rot + i * third) * W.spreadR, cy + Math.sin(sp.rot + i * third) * W.spreadR]);
  return { at, off };
}

/** Chooses who goes where: the least walking. */
function takePlaces(a: WyrdState, sim: Sim): Spread {
  let best: Spread | null = null;
  let bc = Infinity;
  for (let k = 0; k < 8; k++) {
    const sp = { rot: (k / 8) * ((Math.PI * 2) / 3) };
    const { at } = places(sim, sp);
    for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]] as [number, number, number][]) {
      let cost = 0;
      for (let i = 0; i < 3; i++) cost += Math.hypot(a.sis[i].e.x - at[order[i]][0], a.sis[i].e.y - at[order[i]][1]) ** 2;
      if (cost < bc - 1e-6) {
        bc = cost;
        best = { t: 0, rot: sp.rot, order, at: order.map((o) => at[o]) };
      }
    }
  }
  return best!;
}

/** Walks the three to their places, which follow Wick. True once all of them stand there. */
function walkToPlaces(a: WyrdState, sim: Sim, dt: number): boolean {
  const sp = a.spread!;
  sp.t += dt;
  const h = sim.hero;
  const { at, off } = places(sim, sp);
  // the corner across the room is Murrin's: a hammer or a needle would not reach him from there
  if (off > 120) {
    for (const i of [SIS_B, SIS_S]) {
      const [x, y] = at[sp.order[i]];
      if (Math.hypot(x - h.x, y - h.y) > W.spreadR + off - 1) [sp.order[i], sp.order[SIS_M]] = [sp.order[SIS_M], sp.order[i]];
    }
  }
  let there = sp.t >= W.spreadMin;
  for (let i = 0; i < 3; i++) {
    const si = a.sis[i];
    const [x, y] = (sp.at[i] = at[sp.order[i]]);
    stride(si.e, x, y, W.spreadSpeed + 300 * sp.t, dt, sp.t > 2);
    si.ang = Math.atan2(h.y - si.e.y, h.x - si.e.x);
    if (Math.hypot(si.e.x - x, si.e.y - y) > 4) there = false;
  }
  return there;
}

/** Strips a slam from Brannoch at angle `ang` would cover. */
function slamStrip(b: Enemy, ang: number): Strip {
  const ux = Math.cos(ang);
  const uy = Math.sin(ang);
  return { x1: b.x + ux * 12, y1: b.y + uy * 12, x2: b.x + ux * W.slamLen, y2: b.y + uy * W.slamLen, r: W.slamHalf };
}

/**
 * Plans a together-turn: Brannoch's slam at the hero, Síle's dart through or
 * beside him, Murrin's thread between two of them. Pieces are moved (and only
 * then dropped) until a spot the hero can reach in time is clear of all of them.
 */
export function planTogether(c: WC): void {
  const { sim, s: a } = c;
  const h = sim.hero;
  const [B, S] = a.sis;
  // time to get clear: the earliest of the three lands after togetherDartWarn (thread 1.0, dart 1.0, slam 1.1)
  const reach = h.speed * (Math.min(W.togetherDartWarn, W.threadWarn) - 0.25);
  const slamA = Math.atan2(h.y - B.e.y, h.x - B.e.x);
  const threadOpts: ([number, number] | null)[] = [...threadPairs(a, sim, true), null];
  const sides = [0, 60, -60, 110, -110];
  for (const th of threadOpts) {
    for (const side of sides) {
      const strips: Strip[] = [slamStrip(B.e, slamA)];
      const [tx, ty] = dartTarget(sim, S.e, side);
      strips.push({ x1: S.e.x, y1: S.e.y, x2: tx, y2: ty, r: W.dartHalf });
      if (th) {
        const p = a.sis[th[0]].e;
        const q = a.sis[th[1]].e;
        strips.push({ x1: p.x, y1: p.y, x2: q.x, y2: q.y, r: W.threadHalf });
      }
      if (safeSpot(a, h.x, h.y, strips, reach)) {
        a.plan = { slam: slamA, dart: [tx, ty], thread: th };
        return;
      }
    }
  }
  // fall back to the slam alone (one lane always leaves room)
  a.plan = { slam: slamA, dart: null, thread: null };
  sim.stats.extra.wyrdPlanFallback = (sim.stats.extra.wyrdPlanFallback ?? 0) + 1;
}

// ----------------------------------------------------------------- movement

function idleSister(a: WyrdState, si: Sister, sim: Sim, dt: number): void {
  const e = si.e;
  const h = sim.hero;
  const dx = h.x - e.x;
  const dy = h.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  if (si.pin > 0) return;
  if (si.who === SIS_B) {
    // plods: each heavy step, then a pause
    si.ang = Math.atan2(dy, dx);
    const stride = 0.55 + 0.45 * Math.abs(Math.sin(e.age * 3.2));
    if (d > W.bKeep) steer(e, h.x - (dx / d) * W.bKeep, h.y - (dy / d) * W.bKeep, W.bSpeed * stride, dt);
  } else if (si.who === SIS_S) {
    // darts round the hero, flicking her direction now and then
    si.dirT -= dt;
    if (si.dirT <= 0) {
      si.dir = -si.dir;
      si.dirT = 1.6 + sim.rng.next() * 1.6;
    }
    const ang = Math.atan2(e.y - h.y, e.x - h.x) + si.dir * 0.9;
    steer(e, h.x + Math.cos(ang) * W.sOrbit, h.y + Math.sin(ang) * W.sOrbit, W.sSpeed, dt);
    si.ang = Math.atan2(dy, dx);
  } else {
    // drifts at range, keeping away from Brannoch's side
    const b = a.sis[SIS_B].e;
    let ox = e.x - h.x;
    let oy = e.y - h.y;
    const bx = b.x - h.x;
    const by = b.y - h.y;
    ox -= bx * 0.4;
    oy -= by * 0.4;
    const ol = Math.hypot(ox, oy) || 1;
    const t = Math.atan2(oy / ol, ox / ol) + 0.15;
    steer(e, h.x + Math.cos(t) * W.mKeep, h.y + Math.sin(t) * W.mKeep, W.mSpeed, dt);
    si.ang = Math.atan2(dy, dx);
  }
}

function keepApart(a: WyrdState): void {
  for (let i = 0; i < 3; i++) {
    for (let j = i + 1; j < 3; j++) {
      const p = a.sis[i];
      const q = a.sis[j];
      if (p.busy && q.busy) continue;
      const dx = q.e.x - p.e.x;
      const dy = q.e.y - p.e.y;
      const d = Math.hypot(dx, dy) || 1;
      const min = 110;
      if (d < min) {
        const push = (min - d) * 0.5;
        if (!p.busy && p.pin <= 0) {
          p.e.x -= (dx / d) * push;
          p.e.y -= (dy / d) * push;
        }
        if (!q.busy && q.pin <= 0) {
          q.e.x += (dx / d) * push;
          q.e.y += (dy / d) * push;
        }
      }
    }
  }
}

// ----------------------------------------------------------------- the spec

export const SPEC: BossSpec<WyrdState> = {
  kind: 'wyrd',
  intro: W.intro,
  phases: [0.66, 0.33],
  rest: [W.restLo, W.restHi],
  attacks: ATTACKS,
  rhythm: [
    ['slam', 'dart', 'thread', 'slam', 'dart'],
    ['thread', 'dart', 'quake', 'weave', 'dart'],
    ['together', 'together', 'weave', 'together'],
  ],
  vary: 0.2,
  state(sim, e) {
    const a = STATES.get(sim) ?? initArena(sim);
    spawnSisters(sim, a, e);
    return a;
  },
  idle(c) {
    if (c.s.count === 0 && c.s.crown !== -1 && c.s.crownT > 0.8) {
      // between turns the crown hangs over whoever acted last
    }
  },
  onIntro(c, _dt, t) {
    const a = c.s;
    // they spin out of the loom one after another and land at their places
    for (let i = 0; i < 3; i++) {
      const t0 = 0.45 + i * 0.55;
      const u = Math.max(0, Math.min(1, (t - t0) / 1.1));
      const ease = u * u * (3 - 2 * u);
      const e = a.sis[i].e;
      const sp = (1 - ease) * 70;
      const ang = t * 9 + i * 2.1;
      e.x = LOOM[0] + (START[i][0] - LOOM[0]) * ease + Math.cos(ang) * sp;
      e.y = LOOM[1] + (START[i][1] - LOOM[1]) * ease + Math.sin(ang) * sp * 0.5;
      a.sis[i].act = u > 0 && u < 1 ? 4 : 0;
      if (t - t0 >= 0 && t - t0 < 1 / 60 + 1e-6) mev(c.sim, 'wyrd_spinout', e.x, e.y, i);
    }
    if (t >= W.intro - 1 / 60 - 1e-6) for (const s of a.sis) s.busy = false;
  },
  onPhase(c, phase) {
    const a = c.s;
    a.phase = phase;
    a.invulnT = W.phaseInvuln;
    // a fresh problem: old threads fray when the sisters change their way of working
    for (const th of a.threads) mev(c.sim, 'wyrd_fray', (th.x1 + th.x2) / 2, (th.y1 + th.y2) / 2, th.id);
    a.threads.length = 0;
    mev(c.sim, 'wyrd_phase', 0, 0, phase);
  },
  always(c, dt) {
    const a = c.s;
    const e = c.e;
    a.crownT += dt;
    if (a.invulnT > 0) a.invulnT -= dt;
    // the shared life is parked out of reach (fight.ts clamps it to the arena; a radius wider than
    // the arena turns that clamp into a mirror, so it settles at (0, PARK)); late restores the radius
    e.x = 0;
    e.y = -PARK;
    e.r = 2 * (R + PARK);
    e.state = 0;
  },
};

// ----------------------------------------------------------------- arena

function pushOffThreads(sim: Sim, a: WyrdState, px?: number, py?: number): boolean {
  const h = sim.hero;
  let touched = false;
  for (const th of a.threads) {
    const dx = th.x2 - th.x1;
    const dy = th.y2 - th.y1;
    const l2 = dx * dx + dy * dy || 1;
    let u = ((h.x - th.x1) * dx + (h.y - th.y1) * dy) / l2;
    u = Math.max(0, Math.min(1, u));
    const cx = th.x1 + dx * u;
    const cy = th.y1 + dy * u;
    const lim = W.threadWall + HERO_R;
    const d = Math.hypot(h.x - cx, h.y - cy);
    // on which side was the hero before this step?
    const ox = px ?? h.x;
    const oy = py ?? h.y;
    const crossedNow = segCross(ox, oy, h.x, h.y, th.x1, th.y1, th.x2, th.y2);
    if (d < lim || crossedNow) {
      touched = true;
      let nx: number;
      let ny: number;
      if (u > 0 && u < 1) {
        const ll = Math.sqrt(l2);
        let side = Math.sign(dx * (oy - th.y1) - dy * (ox - th.x1));
        if (side === 0) side = Math.sign(dx * (h.y - th.y1) - dy * (h.x - th.x1)) || 1;
        nx = (-dy / ll) * side;
        ny = (dx / ll) * side;
      } else {
        nx = (h.x - cx) / (d || 1);
        ny = (h.y - cy) / (d || 1);
      }
      h.x = cx + nx * lim;
      h.y = cy + ny * lim;
    }
  }
  return touched;
}

export function moveHero(c: LevelCtx<WyrdState>, mx: number, my: number, _ml: number, dt: number): boolean {
  const { sim, a } = c;
  const h = sim.hero;
  const ox = h.x;
  const oy = h.y;
  walkInArena(sim, R, mx, my, dt);
  if (a.threads.length && pushOffThreads(sim, a, ox, oy)) {
    if (sim.hurtHero(W.threadTouch, h.x, h.y, 'hz' + HZ.thread)) mev(sim, 'wyrd_burn', h.x, h.y);
  }
  // the weave: from outside it is a wall; from inside, crossing it hurts
  const w = a.weave;
  if (w && w.step === 2) {
    const cs = weaveCorners(w);
    const wasIn = insideTri(ox, oy, cs);
    for (let i = 0; i < 3; i++) {
      const [x1, y1] = cs[i];
      const [x2, y2] = cs[(i + 1) % 3];
      const d = distToSegment(h.x, h.y, x1, y1, x2, y2);
      if (d < W.weaveHalf * 0.5 + HERO_R * 0.6) {
        if (wasIn || insideTri(h.x, h.y, cs)) {
          if (sim.hurtHero(W.weaveTouch, h.x, h.y, 'hz' + HZ.weave)) mev(sim, 'wyrd_burn', h.x, h.y);
        } else {
          // from outside: pushed back out
          const mx2 = (x1 + x2) / 2 - w.cx;
          const my2 = (y1 + y2) / 2 - w.cy;
          const ml = Math.hypot(mx2, my2) || 1;
          h.x += (mx2 / ml) * (W.weaveHalf * 0.5 + HERO_R * 0.6 - d + 1);
          h.y += (my2 / ml) * (W.weaveHalf * 0.5 + HERO_R * 0.6 - d + 1);
        }
      }
    }
  }
  return true;
}

export function behaveSister(c: LevelCtx<WyrdState>, e: Enemy, dt: number): number {
  const a = c.a;
  const sim = c.sim;
  if (a.anchor && a.anchor.r > 100) a.anchor.r = ANCHOR.r;
  const si = a.sis[e.u];
  if (!si || si.e !== e) return 0;
  si.actT += dt;
  if (si.pin > 0) si.pin -= dt;
  if (si.act === 3 && si.actT > 0.25) si.act = si.busy ? 1 : 0;
  if (si.act === 2 && si.actT > 0.5 && !si.busy) si.act = 0;
  if (!si.busy && !a.defeated) idleSister(a, si, sim, dt);
  if (si.who === 0) keepApart(a);
  const [x, y] = clampIn(e.x, e.y, R - 36);
  e.x = x;
  e.y = y;
  return 0;
}

export function late(c: LevelCtx<WyrdState>, dt: number): void {
  const a = c.a;
  const sim = c.sim;
  const anc = a.anchor;
  if (anc && anc.r > 100) anc.r = ANCHOR.r;
  // needles: hurt on touch for 3 s
  const h = sim.hero;
  for (let i = a.needles.length - 1; i >= 0; i--) {
    const n = a.needles[i];
    n.t += dt;
    if (n.t >= W.needleLife) {
      a.needles.splice(i, 1);
      continue;
    }
    if (n.t > 0.05 && distToSegment(h.x, h.y, n.x1, n.y1, n.x2, n.y2) < W.needleHalf + HERO_R * 0.6) {
      if (sim.hurtHero(W.needleDmg, h.x, h.y, 'hz' + HZ.dart)) mev(sim, 'wyrd_prick', h.x, h.y);
    }
  }
  // threads: fray after a while
  for (let i = a.threads.length - 1; i >= 0; i--) {
    const th = a.threads[i];
    th.t += dt;
    if (th.t >= W.threadLife) {
      mev(sim, 'wyrd_fray', (th.x1 + th.x2) / 2, (th.y1 + th.y2) / 2, th.id);
      a.threads.splice(i, 1);
    }
  }
  // ward-shards are dropped where the boss is, and the life is parked out of the world:
  // they fall from the sister who was struck instead
  const from = a.sis[a.lastHit]?.e;
  if (from) {
    for (const g of sim.gems) {
      // (the arena mirrors the parked anchor, so it may stand on either side)
      if (Math.abs(g.y) < PARK * 0.75) continue;
      g.x = from.x + g.x * 1.5;
      g.y = from.y + (g.y - Math.sign(g.y) * PARK) * 1.5;
    }
  }
  // the shared life: whatever the sisters lost comes off the one health pool
  if (!anc || anc.dead || a.defeated) {
    for (const s of a.sis) s.e.hp = s.e.maxHp;
    return;
  }
  for (const s of a.sis) {
    const lost = s.e.maxHp - s.e.hp;
    if (lost <= 0) continue;
    s.e.hp = s.e.maxHp;
    s.lost += lost;
    a.lastHit = s.who;
    anc.hp -= lost;
    if (anc.hp <= 0) {
      // the life gives out where the last blow fell
      anc.x = s.e.x;
      anc.y = s.e.y;
      anc.r = ANCHOR.r;
      sim.kill(anc);
      return;
    }
  }
}

/** Is it this sister's turn (her crown is lit)? */
export function isActing(a: WyrdState, who: number): boolean {
  return a.crown === who || a.crown === 3;
}

export function damageMod(c: LevelCtx<WyrdState>, e: Enemy, amount: number): number {
  const a = c.a;
  if (e === a.anchor) return 0; // never struck directly (it is out of reach anyway)
  if (e.u < 0 || e.u > 2 || a.sis[e.u]?.e !== e) return amount;
  if (!c.brain || c.brain.mode === 'intro' || a.invulnT > 0 || a.defeated) return 0;
  // cutting threads: the full blow counts against a thread whose anchor she is
  for (let i = a.threads.length - 1; i >= 0; i--) {
    const th = a.threads[i];
    if (th.anchor !== e.u) continue;
    th.cut += amount;
    if (th.cut >= W.threadCut) {
      a.threads.splice(i, 1);
      a.cuts++;
      c.sim.stats.extra.wyrdCuts = a.cuts;
      mev(c.sim, 'wyrd_cut', (th.x1 + th.x2) / 2, (th.y1 + th.y2) / 2, th.id, e.u);
    }
  }
  return amount * (isActing(a, e.u) ? W.passOn : W.passOff);
}

export function onDefeat(c: LevelCtx<WyrdState>): void {
  const a = c.a;
  a.defeated = true;
  a.crown = -1;
  a.count = 0;
  a.weave = null;
  a.spread = null;
  a.walk = -1;
  for (const th of a.threads) mev(c.sim, 'wyrd_cut', (th.x1 + th.x2) / 2, (th.y1 + th.y2) / 2, th.id, -1);
  a.threads.length = 0;
  a.needles.length = 0;
  a.fall = a.sis.map((s) => [s.e.x, s.e.y] as [number, number]);
  const anc = a.anchor;
  mev(c.sim, 'wyrd_unravel', anc ? anc.x : 0, anc ? anc.y : 0, a.lastHit);
}

/** Bot help: keep near the sister whose turn it is, stay off needles and threads, out of the weave. */
export function botScore(c: LevelCtx<WyrdState>, px: number, py: number): number {
  const a = c.a;
  const sim = c.sim;
  let score = 0;
  // cancel the shared bot's pull toward the parked anchor, pull toward the nearest sister instead
  const anc = a.anchor;
  if (anc && !anc.dead) {
    const da = Math.hypot(anc.x - px, anc.y - py);
    if (da > 250) score += (da - 250) * 0.06;
  }
  // the shared bot reads marks with a soft edge; the sisters' lanes need a firmer step aside
  for (const z of sim.hazards) {
    if (z.kind < 900 || z.kind > 999 || z.shape !== 'line') continue;
    const d = distToSegment(px, py, z.x, z.y, z.x2, z.y2) - z.r;
    if (d < 20) score -= (90 + 4 * (20 - Math.max(-40, d))) * (0.5 + z.t / z.warn);
  }
  // close in on the sister whose turn it is (she takes the most from a blow); orbiting skills want to be closer
  let tgt = a.crown >= 0 && a.crown < 3 ? a.sis[a.crown]?.e : null;
  if (!tgt) {
    let nd = Infinity;
    for (const s of a.sis) {
      const d = Math.hypot(s.e.x - px, s.e.y - py);
      if (d < nd) {
        nd = d;
        tgt = s.e;
      }
    }
  }
  if (tgt) {
    const want = sim.skill('moths') ? 80 : 190;
    const d = Math.hypot(tgt.x - px, tgt.y - py);
    if (d > want) score -= (d - want) * 0.09;
  }
  const h = sim.hero;
  for (const n of a.needles) {
    // the whole way there, not just where it ends: a needle is thin
    const d = segDist(h.x, h.y, px, py, n.x1, n.y1, n.x2, n.y2);
    if (d < 30) score -= 160 * (1 - d / 30) + 40;
  }
  for (const th of a.threads) {
    const d = distToSegment(px, py, th.x1, th.y1, th.x2, th.y2);
    if (d < 34) score -= 50 * (1 - d / 34) + 8;
    // a thread is a wall: a spot beyond it cannot be reached
    if (segCross(h.x, h.y, px, py, th.x1, th.y1, th.x2, th.y2)) score -= 400;
  }
  // so is the rim
  const pr = Math.hypot(px, py);
  if (pr > R - HERO_R - 4) score -= (pr - (R - HERO_R - 4)) * 4;
  const w = a.weave;
  if (w) {
    const cs = weaveCorners({ ...w, k: w.step === 2 ? w.k : 1.08 });
    if (insideTri(px, py, cs)) {
      let edge = Infinity;
      for (let i = 0; i < 3; i++) edge = Math.min(edge, distToSegment(px, py, cs[i][0], cs[i][1], cs[(i + 1) % 3][0], cs[(i + 1) % 3][1]));
      score -= (w.step === 0 ? 30 : 120) + edge * 1.2;
    }
  }
  return score;
}

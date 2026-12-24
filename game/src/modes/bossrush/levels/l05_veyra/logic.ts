/**
 * Level 5 — Veyra of the Hundred Panes: the simulation.
 *
 * Core idea: only one of her is real. Veyra and her reflections stand on the
 * mirror ring as one symmetric constellation; every image looks the same,
 * but only Veyra casts a shadow and carries a lantern glint. Skills strike
 * the nearest foe, so the hero must stand nearest the real one: damage that
 * lands on a reflection is wasted (a reflection cracks and vanishes after
 * 60 damage and comes back with her next shuffle or kaleidoscope).
 *
 * The Mirror Hall: eight panes stand on the rim. Her prism beam bounces off
 * one of them (twice in phase 2); the whole bent path is marked before it
 * fires. In the kaleidoscope the panes throw the light on: each lane comes in
 * from one pane and is turned by another, and is marked whole, bend and all.
 */
import type { BossAttack, BossCtx, BossSpec } from '../../../../sim/bossfw';
import type { EnemyDef } from '../../../../sim/mode';
import { HERO_R, distToSegment, type Sim } from '../../../../sim/sim';
import type { Enemy } from '../../../../sim/types';
import type { LevelCtx } from '../../contract';

export const TAU = Math.PI * 2;

/** Every number of the fight in one place. */
export const V = {
  arenaR: 600,
  /** Radius of the ring the images stand on, and how many mirror points it has. */
  ringR: 330,
  points: 15,
  /** Panes on the rim (they stand just outside the walkable circle). */
  panes: 8,
  paneR: 600,
  hp: 7000,
  r: 22,
  mirrorHp: 60,
  intro: 3.0,
  /** Images on the ring per phase (Veyra + reflections). */
  images: [3, 5],
  /** Ordinary blink after an attack and the shuffle flash. */
  blinkDur: 0.3,
  shuffleDur: 0.6,
  // pane volley
  shardWarn: 1.0,
  shardHalf: 18,
  shardDmg: 14,
  // prism beam
  prismWarn: 1.2,
  prismHalf: 22,
  prismDmg: 22,
  // kaleidoscope
  kalR: 250,
  kalSpin: 0.35,
  kalShots: 10,
  kalGap: 0.45,
  kalWarn: 0.95,
  kalHalf: 20,
  kalDmg: 16,
  /** Every second lane is aimed this far beside Wick, to close off one way out. */
  kalSide: 130,
  // glass rain
  rainWarn: 1.1,
  rainR: 80,
  rainSpread: 175,
  rainLead: 0.35,
  rainDmg: 18,
};

/** Hazard kinds (level 5 owns 500..599). */
export const HZ = {
  shard: 501,
  prism: 502,
  prismBounce: 503,
  kaleido: 504,
  rain: 505,
};

export const BOSS_KIND = 'veyra';
export const MIRROR_KIND = 'veyra_mirror';

export const VEYRA_DEF: EnemyDef = { kind: BOSS_KIND, name: 'Veyra', hp: V.hp, speed: 0, dmg: 0, r: V.r, xp: 0, mass: 99, boss: true };
/** A reflection: looks like her, takes damage like her, but 60 damage cracks it and it is gone. Drops nothing. */
export const MIRROR_DEF: EnemyDef = { kind: MIRROR_KIND, name: 'Reflection', hp: V.mirrorHp, speed: 0, dmg: 0, r: V.r, xp: 0, mass: 99 };

export interface Pane {
  x: number;
  y: number;
  a: number;
  /** Seconds of glow left (a beam struck it). */
  glow: number;
  /** 0..1: how cracked it is (shown in the defeat and after strikes). */
  crack: number;
}

export interface Blink {
  t: number;
  dur: number;
  shuffle: boolean;
  /** enemy id -> [fromX, fromY, toX, toY] */
  moves: Map<number, [number, number, number, number]>;
}

export interface PrismPath {
  pts: number[];
  t: number;
  warn: number;
  /** index of each pane it strikes */
  panes: number[];
}

export interface VeyraArena {
  sim: Sim;
  panes: Pane[];
  /** Images in the constellation now (3 or 5) and how many it should have. */
  n: number;
  want: number;
  /** Rotation of the constellation in mirror-point steps. */
  base: number;
  /** Which slot is the real Veyra. */
  real: number;
  blink: Blink | null;
  prisms: PrismPath[];
  /** Kaleidoscope lanes marked or just fired: pane, pane, rim. */
  lanes: PrismPath[];
  /** Kaleidoscope: images orbit the centre. */
  kal: { on: boolean; ang: number; r: number };
  /** What she is doing, for the view: 'throw' | 'prism' | 'kaleido' | 'rain' | 'shuffle' | '' and seconds in it. */
  act: string;
  actT: number;
  /** Intro progress (seconds) or -1 once it is over. */
  introT: number;
  /** Seconds since she fell (-1 while she stands) and where. */
  defeatT: number;
  deadX: number;
  deadY: number;
  /** Reflections that cracked (for the journal / tests). */
  cracked: number;
  /** The boss (kept so helpers and the view can find her). */
  boss: Enemy | null;
}

const ARENAS = new WeakMap<Sim, VeyraArena>();
export function arenaOf(sim: Sim): VeyraArena | undefined {
  return ARENAS.get(sim);
}

export function initArena(sim: Sim): VeyraArena {
  const panes: Pane[] = [];
  for (let k = 0; k < V.panes; k++) {
    const a = -Math.PI / 2 + (k / V.panes) * TAU;
    panes.push({ x: Math.cos(a) * V.paneR, y: Math.sin(a) * V.paneR, a, glow: 0, crack: 0 });
  }
  const a: VeyraArena = {
    sim,
    panes,
    n: V.images[0],
    want: V.images[0],
    base: 0,
    real: 0,
    blink: null,
    prisms: [],
    lanes: [],
    kal: { on: false, ang: 0, r: V.kalR },
    act: '',
    actT: 0,
    introT: 0,
    defeatT: -1,
    deadX: 0,
    deadY: 0,
    cracked: 0,
    boss: null,
  };
  ARENAS.set(sim, a);
  return a;
}

/** A cosmetic event for this level's view and sound ('v5_' + name). */
export function vev(sim: Sim, k: string, x: number, y: number, a = 0, b = 0, c = 0): void {
  sim.emit({ t: 'm', k: 'v5_' + k, x, y, a, b, c, s: '' });
}

// ------------------------------------------------------------- the images

/** Angle of a slot on the mirror ring. */
export function slotAngle(a: VeyraArena, slot: number, base = a.base, n = a.n): number {
  return -Math.PI / 2 + (base / V.points) * TAU + (slot / n) * TAU;
}

export function slotPos(a: VeyraArena, slot: number, base = a.base, n = a.n): [number, number] {
  const ang = slotAngle(a, slot, base, n);
  return [Math.cos(ang) * V.ringR, Math.sin(ang) * V.ringR];
}

/** The reflections on the field (alive). */
export function reflections(sim: Sim): Enemy[] {
  const out: Enemy[] = [];
  for (const e of sim.enemies) if (!e.dead && e.kind === MIRROR_KIND) out.push(e);
  return out;
}

/** Every image: Veyra first, then her reflections. */
export function images(sim: Sim, a: VeyraArena): Enemy[] {
  const out: Enemy[] = [];
  if (a.boss && !a.boss.dead) out.push(a.boss);
  for (const e of reflections(sim)) out.push(e);
  return out;
}

/** Brings missing reflections back (they step out of the nearest pane) so every slot is filled. */
function refill(sim: Sim, a: VeyraArena): void {
  const have = new Set<number>();
  for (const e of reflections(sim)) {
    if (e.u >= a.n || e.u === a.real) {
      // no slot for it any more
      e.dead = true;
      continue;
    }
    have.add(e.u);
  }
  for (let s = 0; s < a.n; s++) {
    if (s === a.real || have.has(s)) continue;
    const ang = slotAngle(a, s);
    // the pane nearest its slot
    let best = a.panes[0];
    let bd = Infinity;
    for (const p of a.panes) {
      const d = Math.abs(Math.atan2(Math.sin(p.a - ang), Math.cos(p.a - ang)));
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    const e = sim.spawnEnemy(MIRROR_KIND, best.x * 0.96, best.y * 0.96);
    e.u = s;
    e.nosep = true;
    vev(sim, 'emerge', e.x, e.y, s);
  }
}

/**
 * Starts a blink: every image flashes away and reappears at its slot in the
 * new constellation. A shuffle also moves the real one to another slot.
 */
export function startBlink(sim: Sim, a: VeyraArena, steps: number, shuffle: boolean): void {
  const moves = new Map<number, [number, number, number, number]>();
  if (a.want !== a.n) {
    a.n = a.want;
    a.real = a.real % a.n;
  }
  a.base = (((a.base + steps) % V.points) + V.points) % V.points;
  if (shuffle) {
    const old = a.real;
    a.real = (a.real + 1 + sim.rng.int(a.n - 1)) % a.n;
    // the reflection that stood in her new slot takes her old one
    for (const e of reflections(sim)) if (e.u === a.real) e.u = old;
  }
  refill(sim, a);
  for (const e of images(sim, a)) {
    const slot = e === a.boss ? a.real : e.u;
    const [tx, ty] = slotPos(a, slot);
    moves.set(e.id, [e.x, e.y, tx, ty]);
  }
  a.blink = { t: 0, dur: shuffle ? V.shuffleDur : V.blinkDur, shuffle, moves };
  vev(sim, shuffle ? 'shuffle' : 'blink', a.boss?.x ?? 0, a.boss?.y ?? 0, a.n);
}

function updateBlink(sim: Sim, a: VeyraArena, dt: number): void {
  const b = a.blink;
  if (!b) return;
  b.t += dt;
  if (b.t < b.dur) return;
  for (const e of images(sim, a)) {
    const m = b.moves.get(e.id);
    if (m) {
      e.x = m[2];
      e.y = m[3];
    } else {
      const [tx, ty] = slotPos(a, e === a.boss ? a.real : e.u);
      e.x = tx;
      e.y = ty;
    }
  }
  a.blink = null;
  vev(sim, 'land', a.boss?.x ?? 0, a.boss?.y ?? 0);
}

// ---------------------------------------------------------------- prism

/** Where a ray from (x, y) along unit (dx, dy) leaves the rim circle of radius R. */
function rimHit(x: number, y: number, dx: number, dy: number, R: number): [number, number] {
  const b = x * dx + y * dy;
  const c = x * x + y * y - R * R;
  const t = -b + Math.sqrt(Math.max(0, b * b - c));
  return [x + dx * t, y + dy * t];
}

/** The bent path of a prism beam from (x, y) to pane k, bouncing `bounces` times. Points along the walkable floor. */
export function prismPath(a: VeyraArena, x: number, y: number, k: number, bounces: number): { pts: number[]; panes: number[] } {
  const pts = [x, y];
  const panes = [k];
  let px = a.panes[k].x;
  let py = a.panes[k].y;
  let dx = px - x;
  let dy = py - y;
  let l = Math.hypot(dx, dy) || 1;
  dx /= l;
  dy /= l;
  pts.push(px, py);
  for (let b = 0; b < bounces; b++) {
    // mirror the ray in the pane (its normal points to the centre)
    const nx = -px / V.paneR;
    const ny = -py / V.paneR;
    const dot = dx * nx + dy * ny;
    dx -= 2 * dot * nx;
    dy -= 2 * dot * ny;
    l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const [qx, qy] = rimHit(px + dx * 2, py + dy * 2, dx, dy, V.paneR);
    pts.push(qx, qy);
    px = qx;
    py = qy;
    if (b + 1 < bounces) {
      // the next pane struck (the nearest one to where it meets the rim)
      let best = 0;
      let bd = Infinity;
      for (let i = 0; i < a.panes.length; i++) {
        const d = Math.hypot(a.panes[i].x - qx, a.panes[i].y - qy);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      panes.push(best);
    }
  }
  return { pts, panes };
}

/** Distance from a point to the nearest leg of a path. */
export function pathDist(pts: number[], x: number, y: number): number {
  let d = Infinity;
  for (let i = 0; i + 3 < pts.length; i += 2) d = Math.min(d, distToSegment(x, y, pts[i], pts[i + 1], pts[i + 2], pts[i + 3]));
  return d;
}

/** Picks the pane whose bounce threatens the hero most (never the pane straight behind her). */
function choosePrism(sim: Sim, a: VeyraArena, e: Enemy, bounces: number): { pts: number[]; panes: number[] } {
  const h = sim.hero;
  const ea = Math.atan2(e.y, e.x);
  let best: { pts: number[]; panes: number[] } | null = null;
  let bs = Infinity;
  for (let k = 0; k < a.panes.length; k++) {
    const p = a.panes[k];
    const off = Math.abs(Math.atan2(Math.sin(p.a - ea), Math.cos(p.a - ea)));
    if (off < 0.6) continue;
    const path = prismPath(a, e.x, e.y, k, bounces);
    // the bounced legs should be what reaches the hero: weigh the first leg less
    let d = Infinity;
    for (let i = 2; i + 3 < path.pts.length; i += 2) d = Math.min(d, distToSegment(h.x, h.y, path.pts[i], path.pts[i + 1], path.pts[i + 2], path.pts[i + 3]));
    const d0 = distToSegment(h.x, h.y, path.pts[0], path.pts[1], path.pts[2], path.pts[3]);
    const sc = Math.min(d, d0 + 60) + sim.rng.next() * 30;
    if (sc < bs) {
      bs = sc;
      best = path;
    }
  }
  return best ?? prismPath(a, e.x, e.y, 0, bounces);
}

// ---------------------------------------------------------- kaleidoscope

/**
 * A kaleidoscope lane: in from pane `from`, turned by pane `by`, and on through
 * (tx, ty) to the rim. Null when it would not read as a bounce (too straight or
 * folded back on itself) or would run through the very middle of the hall.
 */
export function kalPath(a: VeyraArena, from: number, by: number, tx: number, ty: number): number[] | null {
  const A = a.panes[from];
  const B = a.panes[by];
  let ux = tx - B.x;
  let uy = ty - B.y;
  const l = Math.hypot(ux, uy);
  if (l < 60) return null;
  ux /= l;
  uy /= l;
  // the middle stays out of it: light that crosses there belongs to another fight
  if (Math.abs(B.x * uy - B.y * ux) < 26) return null;
  const la = Math.hypot(A.x - B.x, A.y - B.y);
  const cos = ((A.x - B.x) * ux + (A.y - B.y) * uy) / la;
  if (cos > 0.93 || cos < -0.35) return null;
  const [qx, qy] = rimHit(B.x, B.y, ux, uy, V.paneR);
  if (Math.hypot(qx - B.x, qy - B.y) < 320) return null;
  return [A.x, A.y, B.x, B.y, qx, qy];
}

/** Sixteen ways to walk, or none. */
const WAYS = 16;
/**
 * Can Wick, walking straight and a little slower than full speed, end somewhere
 * clear of every lane now marked and of `extra`, and be clear of each as it fires?
 */
export function kalWayOut(sim: Sim, extra: number[] | null): boolean {
  const h = sim.hero;
  const speed = h.speed * 0.85;
  const lim = V.arenaR - HERO_R;
  const need = HERO_R * 0.6 + 8;
  const lanes = sim.hazards.filter((z) => z.kind === HZ.kaleido);
  for (let r = 0; r <= 150; r += 30) {
    for (let k = 0; k < (r ? WAYS : 1); k++) {
      const ang = (k / WAYS) * TAU;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const qx = h.x + dx * r;
      const qy = h.y + dy * r;
      if (Math.hypot(qx, qy) > lim) continue;
      // where Wick ends must be off everything, and where Wick is as each lane fires must be off that lane
      if (extra && (r > speed * V.kalWarn || pathDist(extra, qx, qy) < V.kalHalf + need)) continue;
      let ok = true;
      for (const z of lanes) {
        const w = Math.min(r, speed * Math.max(0, z.warn - z.t));
        if (distToSegment(h.x + dx * w, h.y + dy * w, z.x, z.y, z.x2, z.y2) < z.r + need || distToSegment(qx, qy, z.x, z.y, z.x2, z.y2) < z.r + need) {
          ok = false;
          break;
        }
      }
      if (ok) return true;
    }
  }
  return false;
}

/** The next lane of the wheel, from the pane behind the image at `ang`: at Wick, or (`side` ±1) beside him to close a way out. */
function chooseKal(sim: Sim, a: VeyraArena, ang: number, side: number): { pts: number[]; panes: number[] } | null {
  const h = sim.hero;
  const n = a.panes.length;
  const first = ((Math.round(((ang + Math.PI / 2) / TAU) * n) % n) + n) % n;
  for (const from of [first, (first + 1) % n, (first + n - 1) % n]) {
    const opts: { by: number; sc: number }[] = [];
    // (the pane facing it is left out: a lane to it would run through the middle)
    for (const d of [2, 3, n - 3, n - 2]) {
      const by = (from + d) % n;
      // a pane turns one lane at a time, and two lanes never share a leg
      if (a.lanes.some((ln) => ln.t < ln.warn && (ln.panes[1] === by || (ln.panes[0] === by && ln.panes[1] === from)))) continue;
      opts.push({ by, sc: Math.hypot(a.panes[by].x - h.x, a.panes[by].y - h.y) + sim.rng.next() * 260 });
    }
    opts.sort((p, q) => p.sc - q.sc);
    for (const { by } of opts) {
      const B = a.panes[by];
      const l = Math.hypot(h.x - B.x, h.y - B.y) || 1;
      // (if that one cannot be, the other side, or Wick)
      for (const sd of side ? [side, -side, 0] : [0, 1, -1]) {
        const off = (V.kalSide * sd) / l;
        const pts = kalPath(a, from, by, h.x - (h.y - B.y) * off, h.y + (h.x - B.x) * off);
        if (pts && kalWayOut(sim, pts)) return { pts, panes: [from, by] };
      }
    }
  }
  return null;
}

// ------------------------------------------------------------ the attacks

interface VS {
  a: VeyraArena;
  step: number;
  /** kaleidoscope: next shot index */
  shot: number;
}

type VC = BossCtx<VS>;

function act(a: VeyraArena, name: string): void {
  a.act = name;
  a.actT = 0;
}

/** The line a shard flies along: from the image, through the point, to the rim. */
function shardLine(x: number, y: number, tx: number, ty: number): [number, number, number, number] {
  let dx = tx - x;
  let dy = ty - y;
  const l = Math.hypot(dx, dy) || 1;
  dx /= l;
  dy /= l;
  const [ex, ey] = rimHit(x, y, dx, dy, V.arenaR);
  return [x + dx * 26, y + dy * 26, ex, ey];
}

const ATTACKS: BossAttack<VS>[] = [
  {
    // Every image throws a glass shard at Wick along a marked line
    id: 'panes',
    phases: [1, 2],
    begin(c) {
      const { sim, s } = c;
      const a = s.a;
      act(a, 'throw');
      const h = sim.hero;
      for (const e of images(sim, a)) {
        const [x1, y1, x2, y2] = shardLine(e.x, e.y, h.x, h.y);
        sim.addHazard({ shape: 'line', x: x1, y: y1, x2, y2, r: V.shardHalf, warn: V.shardWarn, dmg: V.shardDmg, kind: HZ.shard });
      }
      vev(sim, 'throw', c.e.x, c.e.y, images(sim, a).length);
    },
    tick(_c, _dt, t) {
      return t >= V.shardWarn + 0.25;
    },
  },
  {
    // All images blink and swap places: follow the shadow
    id: 'shuffle',
    phases: [1, 2],
    begin(c) {
      act(c.s.a, 'shuffle');
      startBlink(c.sim, c.s.a, 2 + c.sim.rng.int(4), true);
    },
    tick(c, _dt, t) {
      return t >= V.shuffleDur + 0.2 && !c.s.a.blink;
    },
  },
  {
    // Only the real Veyra fires: a beam that bounces off a rim pane
    id: 'prism',
    phases: [1, 2],
    begin(c) {
      const { sim, e, s } = c;
      const a = s.a;
      act(a, 'prism');
      const bounces = c.brain.phase >= 2 ? 2 : 1;
      const path = choosePrism(sim, a, e, bounces);
      const p = path.pts;
      for (let i = 0; i + 3 < p.length; i += 2) {
        // the first leg starts at her hand-mirror, not inside her
        let x1 = p[i];
        let y1 = p[i + 1];
        if (i === 0) {
          const dx = p[2] - p[0];
          const dy = p[3] - p[1];
          const l = Math.hypot(dx, dy) || 1;
          x1 += (dx / l) * 24;
          y1 += (dy / l) * 24;
        }
        sim.addHazard({ shape: 'line', x: x1, y: y1, x2: p[i + 2], y2: p[i + 3], r: V.prismHalf, warn: V.prismWarn, dmg: V.prismDmg, kind: i === 0 ? HZ.prism : HZ.prismBounce });
      }
      a.prisms.push({ pts: p, t: 0, warn: V.prismWarn, panes: path.panes });
      vev(sim, 'prismCharge', e.x, e.y, path.panes[0], bounces);
      s.step = 0;
    },
    tick(c, _dt, t) {
      const { sim, s } = c;
      if (s.step === 0 && t >= V.prismWarn) {
        s.step = 1;
        const pr = s.a.prisms[s.a.prisms.length - 1];
        if (pr) for (const k of pr.panes) {
          s.a.panes[k].glow = 0.8;
          s.a.panes[k].crack = Math.min(0.5, s.a.panes[k].crack + 0.08);
        }
        vev(sim, 'prismFire', c.e.x, c.e.y);
      }
      return t >= V.prismWarn + 0.45;
    },
  },
  {
    // Five images circle the centre; in turn each lights the pane behind it, and the lane that comes in
    // from there is turned by a second pane
    id: 'kaleido',
    phases: [2],
    begin(c) {
      const { sim, s } = c;
      const a = s.a;
      act(a, 'kaleido');
      a.want = V.images[1];
      a.n = V.images[1];
      a.real = a.real % a.n;
      refill(sim, a);
      a.kal.on = true;
      a.kal.ang = slotAngle(a, 0);
      a.kal.r = V.ringR;
      s.shot = 0;
      vev(sim, 'kaleido', 0, 0);
    },
    tick(c, dt, t) {
      const { sim, s } = c;
      const a = s.a;
      const n = a.n;
      // the ring draws in and turns
      a.kal.r += (V.kalR - a.kal.r) * Math.min(1, dt * 4);
      a.kal.ang += V.kalSpin * dt;
      const imgs = images(sim, a);
      for (const e of imgs) {
        const slot = e === c.e ? a.real : e.u;
        const ang = a.kal.ang + (slot / n) * TAU;
        e.x = Math.cos(ang) * a.kal.r;
        e.y = Math.sin(ang) * a.kal.r;
      }
      const t0 = 0.6;
      while (s.shot < V.kalShots && t >= t0 + s.shot * V.kalGap) {
        // every second image round the ring, so the light comes from all sides in turn
        const slot = (s.shot * 2) % n;
        const ang = a.kal.ang + (slot / n) * TAU;
        const shooter = imgs.find((e) => (e === c.e ? a.real : e.u) === slot);
        // a cracked reflection leaves a gap in the wheel; so does a lane that would leave Wick no way out
        const lane = shooter ? chooseKal(sim, a, ang, s.shot % 2 ? (s.shot % 4 === 1 ? 1 : -1) : 0) : null;
        if (shooter && lane) {
          const p = lane.pts;
          for (let i = 0; i < 4; i += 2) sim.addHazard({ shape: 'line', x: p[i], y: p[i + 1], x2: p[i + 2], y2: p[i + 3], r: V.kalHalf, warn: V.kalWarn, dmg: V.kalDmg, kind: HZ.kaleido });
          a.lanes.push({ pts: p, t: 0, warn: V.kalWarn, panes: lane.panes });
          vev(sim, 'kalShot', shooter.x, shooter.y, lane.panes[0], lane.panes[1]);
        }
        s.shot++;
      }
      if (t >= t0 + (V.kalShots - 1) * V.kalGap + V.kalWarn + 0.2) {
        a.kal.on = false;
        // back to the mirror ring
        a.base = Math.round(((a.kal.ang + Math.PI / 2) / TAU) * V.points);
        startBlink(sim, a, 0, false);
        return true;
      }
      return false;
    },
  },
  {
    // Falling panes: three large circles in a row across Wick's path
    id: 'shards',
    phases: [2],
    begin(c) {
      const { sim, s } = c;
      act(s.a, 'rain');
      const h = sim.hero;
      const sp = Math.hypot(h.vx, h.vy);
      let cx = h.x;
      let cy = h.y;
      let ux: number;
      let uy: number;
      if (sp > 20) {
        cx += h.vx * V.rainLead;
        cy += h.vy * V.rainLead;
        ux = -h.vy / sp;
        uy = h.vx / sp;
      } else {
        const ang = sim.rng.angle();
        ux = Math.cos(ang);
        uy = Math.sin(ang);
      }
      const lim = V.arenaR - 40;
      const d = Math.hypot(cx, cy);
      if (d > lim) {
        cx *= lim / d;
        cy *= lim / d;
      }
      for (const k of [-1, 0, 1]) {
        sim.addHazard({ shape: 'circle', x: cx + ux * V.rainSpread * k, y: cy + uy * V.rainSpread * k, r: V.rainR, warn: V.rainWarn, dmg: V.rainDmg, kind: HZ.rain });
      }
      vev(sim, 'rain', cx, cy);
    },
    tick(_c, _dt, t) {
      return t >= V.rainWarn + 0.3;
    },
  },
];

function afterAttack(c: VC): void {
  // she never stays where you found her: the whole constellation blinks to new mirror points
  const { sim, s } = c;
  if (s.a.blink || s.a.kal.on) return;
  const steps = (1 + sim.rng.int(3)) * (sim.rng.next() < 0.5 ? -1 : 1);
  startBlink(sim, s.a, steps, false);
}

export const VEYRA_SPEC: BossSpec<VS> = {
  kind: BOSS_KIND,
  intro: V.intro,
  phases: [0.5],
  rest: [1.0, 1.6],
  attacks: ATTACKS,
  rhythm: [
    ['panes', 'shuffle', 'prism', 'panes'],
    ['kaleido', 'panes', 'prism', 'shuffle', 'shards'],
  ],
  vary: 0.2,
  state(sim, e) {
    const a = arenaOf(sim) ?? initArena(sim);
    a.boss = e;
    return { a, step: 0, shot: 0 };
  },
  onIntro(c, dt, t) {
    const { sim, e, s } = c;
    const a = s.a;
    a.introT = t;
    e.u = 0;
    // she steps out of the north pane and walks to her mirror point
    const p = a.panes[0];
    const [tx, ty] = slotPos(a, a.real);
    const k = Math.min(1, t / 1.9);
    const ease = k * k * (3 - 2 * k);
    e.x = p.x * 0.97 + (tx - p.x * 0.97) * ease;
    e.y = p.y * 0.97 + (ty - p.y * 0.97) * ease;
    if (t - dt <= 0) {
      p.glow = 1.2;
      vev(sim, 'entrance', p.x, p.y);
    }
    if (t >= 1.5 && t - dt < 1.5) {
      refill(sim, a);
      for (const r of reflections(sim)) r.armor = 0;
    }
    // reflections glide in from their panes
    for (const r of reflections(sim)) {
      const [rx, ry] = slotPos(a, r.u);
      r.x += (rx - r.x) * Math.min(1, dt * 3.2);
      r.y += (ry - r.y) * Math.min(1, dt * 3.2);
    }
  },
  onPhase(c, phase) {
    const a = c.s.a;
    if (phase >= 2) {
      a.want = V.images[1];
      for (const p of a.panes) p.glow = 0.9;
      vev(c.sim, 'phase', c.e.x, c.e.y, phase);
    }
  },
  idle(c, dt) {
    void c;
    void dt;
  },
  always(c, dt) {
    const { sim, s, brain } = c;
    const a = s.a;
    a.actT += dt;
    if (brain.mode !== 'intro' && a.introT >= 0) {
      a.introT = -1;
      for (const r of reflections(sim)) r.armor = 1;
    }
    if (brain.mode === 'idle' && brain.t < dt * 1.5 && brain.log.length > 0 && !a.blink && brain.log[brain.log.length - 1] !== 'shuffle') afterAttack(c);
    if (brain.mode === 'idle' && !a.blink && a.want !== a.n) startBlink(sim, a, 0, true);
    updateBlink(sim, a, dt);
    for (let i = a.prisms.length - 1; i >= 0; i--) {
      const pr = a.prisms[i];
      pr.t += dt;
      if (pr.t > pr.warn + 0.45) a.prisms.splice(i, 1);
    }
    for (let i = a.lanes.length - 1; i >= 0; i--) {
      const ln = a.lanes[i];
      const was = ln.t < ln.warn;
      ln.t += dt;
      if (was && ln.t >= ln.warn) for (const k of ln.panes) a.panes[k].glow = Math.max(a.panes[k].glow, 0.35);
      if (ln.t > ln.warn + 0.45) a.lanes.splice(i, 1);
    }
    for (const p of a.panes) if (p.glow > 0) p.glow -= dt;
    if (brain.mode === 'idle' && a.actT > 0.6) a.act = '';
  },
};

// --------------------------------------------------------------- arena hooks

export function behaveMirror(c: LevelCtx<VeyraArena>, e: Enemy, _dt: number): number {
  e.nosep = true;
  e.kx = 0;
  e.ky = 0;
  const a = c.a;
  if (c.boss && c.brain && c.brain.mode !== 'intro' && !a.blink && !a.kal.on) {
    // a reflection holds its mirror point
    const [tx, ty] = slotPos(a, e.u);
    e.x = tx;
    e.y = ty;
  }
  return 0;
}

export function onMirrorDeath(c: LevelCtx<VeyraArena>, e: Enemy): void {
  c.a.cracked++;
  vev(c.sim, 'crack', e.x, e.y, e.u);
}

export function lateArena(c: LevelCtx<VeyraArena>, dt: number): void {
  const a = c.a;
  if (a.defeatT >= 0) {
    a.defeatT += dt;
    for (const p of a.panes) p.crack = Math.min(1, p.crack + dt * 1.4);
  }
  if (c.boss) {
    c.boss.kx = 0;
    c.boss.ky = 0;
    if (!a.blink && !a.kal.on && c.brain && c.brain.mode !== 'intro') {
      const [tx, ty] = slotPos(a, a.real);
      c.boss.x = tx;
      c.boss.y = ty;
    }
  }
}

export function onDefeat(c: LevelCtx<VeyraArena>): void {
  const a = c.a;
  a.defeatT = 0;
  a.deadX = c.boss?.x ?? 0;
  a.deadY = c.boss?.y ?? 0;
  a.kal.on = false;
  a.blink = null;
  a.prisms.length = 0;
  a.lanes.length = 0;
  vev(c.sim, 'defeat', a.deadX, a.deadY);
}

/**
 * Where an automated player wants to be: nearer the real Veyra than to any
 * reflection (so its skills strike her), just outside her, off the marks.
 */
export function botScore(c: LevelCtx<VeyraArena>, px: number, py: number): number {
  const b = c.boss;
  if (!b || b.dead) return 0;
  const dv = Math.hypot(b.x - px, b.y - py);
  let dr = Infinity;
  for (const e of reflections(c.sim)) dr = Math.min(dr, Math.hypot(e.x - px, e.y - py));
  let sc = 0;
  // the closest foe must be her, with room to spare (Stormcall picks anything in reach)
  if (dr < Infinity) sc += Math.max(-60, Math.min(40, (dr - dv - 120) * 0.12));
  // she does not hurt by touch: undo the shared bot's fear of standing close to a boss
  const reach = b.r + 150;
  if (dv < reach) {
    const w = (reach - dv) / reach;
    sc += w * w * 60 + (dv < b.r + 20 ? 40 : 0);
  }
  // sit a little outside her (close in when the build's skills are short-ranged)
  const want = c.sim.skill('moths') ? 70 : 150;
  sc -= Math.abs(dv - want) * 0.08;
  // prism paths still to come are marked; a path near is costly
  for (const pr of c.a.prisms) if (pr.t < pr.warn) {
    const d = pathDist(pr.pts, px, py);
    if (d < V.prismHalf + HERO_R + 14) sc -= 80;
  }
  return sc;
}

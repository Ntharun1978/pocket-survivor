// Mother Sorrel's fight as simulation: the thorn grid of the Overgrown
// Conservatory, her blooms, and the boss as data for sim/bossfw.ts.
//
// Thorn is a coarse grid (40-unit cells). A cell is open, pending (marked: it
// will grow in so many seconds) or thorn (terrain: slows and stings on
// touch). Thorn never grows without a mark of at least 0.9 s, and every
// batch of new thorn is trimmed so the ground the hero can reach without
// touching thorn never drops below SR.minOpen cells.
import type { BossAttack, BossCtx, BossSpec } from '../../../../sim/bossfw';
import { hold, moveToward } from '../../../../sim/enemies';
import type { EnemyDef } from '../../../../sim/mode';
import { HERO_R, distToSegment, type Sim } from '../../../../sim/sim';
import type { Enemy, Hazard } from '../../../../sim/types';
import type { LevelCtx } from '../../contract';
import { walkInArena } from '../../fight';
import { HZ, SR, THORN_SRC } from './data';

export const BOSS_KIND = 'sorrel';
export const BLOOM_KIND = 'sorrel_bloom';

export const SORREL_DEF: EnemyDef = { kind: BOSS_KIND, name: 'Mother Sorrel', hp: SR.hp, speed: SR.walk, dmg: SR.bossDmg, r: SR.bossR, xp: 0, mass: 99, boss: true };
export const BLOOM_DEF: EnemyDef = { kind: BLOOM_KIND, name: 'Briar Bloom', hp: SR.bloomHp, speed: 0, dmg: 0, r: SR.bloomR, xp: 6, mass: 99 };

const N = Math.ceil((SR.arenaR * 2) / SR.cell);
const ORG = -SR.arenaR;

/** Everything the level keeps between steps (the view reads it too). */
export interface SorrelArena {
  n: number;
  cell: number;
  org: number;
  /** 1 = cell centre lies inside the walkable circle. */
  inside: Uint8Array;
  /** 1 = thorn stands. */
  thorn: Uint8Array;
  /** Seconds until marked thorn grows (0 = nothing pending). */
  pend: Float32Array;
  /** Seconds since thorn grew here (for the view's sprout animation). */
  age: Float32Array;
  /** Seconds since thorn here burned back (view: embers). -1 = never. */
  burn: Float32Array;
  /** Increments whenever the thorn layout changes. */
  ver: number;
  rootT: number;
  pushX: number;
  pushY: number;
  pushT: number;
  touchCd: number;
  /** Snares and gusts in flight, to act on when they land. */
  snares: Hazard[];
  gusts: { z: Hazard; dx: number; dy: number }[];
  /** For the view: what the boss is doing. */
  att: string;
  attT: number;
  phase: number;
  intro: number;
  rooted: boolean;
  walkT: number;
  wheel: { on: boolean; cx: number; cy: number; a0: number; dir: number; t: number };
  dead: boolean;
  deadT: number;
  /** Counters (tests, notes). */
  grown: number;
  burned: number;
  trimmed: number;
  minReach: number;
  /** Fraction of the hall's floor that is open (no thorn): her mantle is thinner the more of it there is. */
  openFrac: number;
  insideN: number;
  /** Steps (cells) from each cell to the nearest open floor (bots walk out of thorn by it). */
  escape: Uint8Array;
}

export type SC = LevelCtx<SorrelArena>;

export function initArena(_sim: Sim): SorrelArena {
  const inside = new Uint8Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const [x, y] = cellXY(i, j);
      if (Math.hypot(x, y) < SR.arenaR - 14) inside[j * N + i] = 1;
    }
  return {
    n: N,
    cell: SR.cell,
    org: ORG,
    inside,
    thorn: new Uint8Array(N * N),
    pend: new Float32Array(N * N),
    age: new Float32Array(N * N),
    burn: new Float32Array(N * N).fill(-1),
    ver: 0,
    rootT: 0,
    pushX: 0,
    pushY: 0,
    pushT: 0,
    touchCd: 0,
    snares: [],
    gusts: [],
    att: '',
    attT: 0,
    phase: 1,
    intro: 0,
    rooted: true,
    walkT: 0,
    wheel: { on: false, cx: 0, cy: 0, a0: 0, dir: 1, t: 0 },
    dead: false,
    deadT: 0,
    grown: 0,
    burned: 0,
    trimmed: 0,
    minReach: 9999,
    openFrac: 1,
    insideN: inside.reduce((n, v) => n + v, 0),
    escape: new Uint8Array(N * N),
  };
}

// ------------------------------------------------------------------- grid

export function cellXY(i: number, j: number): [number, number] {
  return [ORG + (i + 0.5) * SR.cell, ORG + (j + 0.5) * SR.cell];
}

export function cellAt(x: number, y: number): number {
  const i = Math.floor((x - ORG) / SR.cell);
  const j = Math.floor((y - ORG) / SR.cell);
  if (i < 0 || j < 0 || i >= N || j >= N) return -1;
  return j * N + i;
}

export function thornAt(a: SorrelArena, x: number, y: number): boolean {
  const k = cellAt(x, y);
  return k >= 0 && a.thorn[k] === 1;
}

/** Cells whose centre is within `r` of the segment (inside the arena). */
function cellsNearSegment(a: SorrelArena, x1: number, y1: number, x2: number, y2: number, r: number): number[] {
  const out: number[] = [];
  const minX = Math.min(x1, x2) - r, maxX = Math.max(x1, x2) + r;
  const minY = Math.min(y1, y2) - r, maxY = Math.max(y1, y2) + r;
  const i0 = Math.max(0, Math.floor((minX - ORG) / SR.cell)), i1 = Math.min(N - 1, Math.floor((maxX - ORG) / SR.cell));
  const j0 = Math.max(0, Math.floor((minY - ORG) / SR.cell)), j1 = Math.min(N - 1, Math.floor((maxY - ORG) / SR.cell));
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const k = j * N + i;
      if (!a.inside[k]) continue;
      const [cx, cy] = cellXY(i, j);
      if (distToSegment(cx, cy, x1, y1, x2, y2) <= r) out.push(k);
    }
  return out;
}

const blockedScratch = new Uint8Array(N * N);
const queue = new Int32Array(N * N);

/**
 * How many open cells the hero can reach without touching thorn or marked
 * thorn, if the cells in `extra` (first `count` of them) also grew.
 */
export function reachable(a: SorrelArena, hx: number, hy: number, extra: number[] = [], count = 0): number {
  const b = blockedScratch;
  for (let k = 0; k < N * N; k++) b[k] = !a.inside[k] || a.thorn[k] || a.pend[k] > 0 ? 1 : 0;
  for (let q = 0; q < count; q++) b[extra[q]] = 1;
  // start from the hero's cell, or the nearest open one
  // from the hero's cell; standing on thorn or marked thorn, every patch of open
  // floor within 80 counts on its own and the smallest is the answer (he may step out on any side)
  const flood = (start: number): number => {
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    b[start] = 2;
    while (head < tail) {
      const k = queue[head++];
      const i = k % N;
      const j = (k / N) | 0;
      // eight ways: Wick can slip between two thorn cells that only meet at a corner
      for (let dj = -1; dj <= 1; dj++) {
        const jj = j + dj;
        if (jj < 0 || jj >= N) continue;
        for (let di = -1; di <= 1; di++) {
          const ii = i + di;
          if (ii < 0 || ii >= N) continue;
          const o = jj * N + ii;
          if (!b[o]) (b[o] = 2), (queue[tail++] = o);
        }
      }
    }
    return tail;
  };
  const start = cellAt(hx, hy);
  if (start >= 0 && !b[start]) return flood(start);
  let best = Infinity;
  const hi = Math.floor((hx - ORG) / SR.cell);
  const hj = Math.floor((hy - ORG) / SR.cell);
  for (let dj = -2; dj <= 2; dj++)
    for (let di = -2; di <= 2; di++) {
      const i = hi + di;
      const j = hj + dj;
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const k = j * N + i;
      if (b[k]) continue;
      const [x, y] = cellXY(i, j);
      if (Math.hypot(x - hx, y - hy) > 80) continue;
      best = Math.min(best, flood(k));
    }
  return best === Infinity ? 0 : best;
}

/**
 * Marks cells to grow thorn after `delay[i]` seconds (each ≥ 0.9). `cells`
 * come in priority order (rim first); the batch is trimmed from the end so the
 * hero always keeps SR.minOpen reachable open cells. Returns how many were kept.
 */
export function scheduleThorn(sim: Sim, a: SorrelArena, cells: number[], delay: number | number[]): number {
  const list: number[] = [];
  const del: number[] = [];
  cells.forEach((k, i) => {
    if (a.thorn[k] || a.pend[k] > 0 || list.indexOf(k) >= 0) return;
    list.push(k);
    del.push(typeof delay === 'number' ? delay : delay[i]);
  });
  if (!list.length) return 0;
  const h = sim.hero;
  let keep = list.length;
  if (reachable(a, h.x, h.y, list, keep) < SR.minOpen) {
    let lo = 0;
    let hi = keep;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (reachable(a, h.x, h.y, list, mid) >= SR.minOpen) lo = mid;
      else hi = mid - 1;
    }
    a.trimmed += keep - lo;
    keep = lo;
  }
  for (let q = 0; q < keep; q++) a.pend[list[q]] = Math.max(0.9, del[q]);
  if (keep) a.ver++;
  return keep;
}

/** Burns back every thorn (and marked thorn) within r of a point. */
export function burnBack(sim: Sim, a: SorrelArena, x: number, y: number, r: number): number {
  let n = 0;
  for (let k = 0; k < N * N; k++) {
    if (!a.thorn[k] && !(a.pend[k] > 0)) continue;
    const [cx, cy] = cellXY(k % N, (k / N) | 0);
    if (Math.hypot(cx - x, cy - y) > r) continue;
    if (a.thorn[k]) n++;
    a.thorn[k] = 0;
    a.pend[k] = 0;
    a.burn[k] = 0;
  }
  a.burned += n;
  a.ver++;
  sim.emit({ t: 'm', k: 'sr_burn', x, y, a: r, b: n, c: 0, s: '' });
  return n;
}

function thornCount(a: SorrelArena): number {
  let n = 0;
  for (let k = 0; k < N * N; k++) n += a.thorn[k];
  return n;
}

// ---------------------------------------------------------------- arena hooks

export function moveHero(c: SC, mx: number, my: number, _ml: number, dt: number): boolean {
  const { sim, a } = c;
  const h = sim.hero;
  let mul = 1;
  if (a.rootT > 0) mul = 0;
  else if (!a.dead && thornAt(a, h.x, h.y)) mul = SR.thornSlow;
  walkInArena(sim, SR.arenaR, mx, my, dt, mul);
  if (a.pushT > 0) {
    const k = a.pushT / SR.pollenPushT;
    h.x += a.pushX * k * dt;
    h.y += a.pushY * k * dt;
    walkInArena(sim, SR.arenaR, 0, 0, dt);
  }
  return true;
}

export function late(c: SC, dt: number): void {
  const { sim, a } = c;
  const h = sim.hero;
  // the view follows the brain through the arena state
  const br = c.brain;
  if (br && c.boss) {
    a.att = br.current ? br.current.id : '';
    a.attT = br.t;
    a.phase = br.phase;
    if (br.mode === 'intro') a.intro = br.t;
    else a.intro = 99;
  }
  if (a.rootT > 0) a.rootT -= dt;
  if (a.pushT > 0) a.pushT -= dt;
  if (a.touchCd > 0) a.touchCd -= dt;
  if (a.wheel.on) a.wheel.t += dt;

  if (a.dead) {
    // the thorn withers away from the rim inward
    a.deadT += dt;
    let changed = false;
    for (let k = 0; k < N * N; k++) {
      a.pend[k] = 0;
      if (!a.thorn[k]) continue;
      const [x, y] = cellXY(k % N, (k / N) | 0);
      if (a.deadT > 0.3 + (1 - Math.hypot(x, y) / SR.arenaR) * 1.6) {
        a.thorn[k] = 0;
        a.burn[k] = 0;
        changed = true;
      }
    }
    if (changed) a.ver++;
    for (let k = 0; k < N * N; k++) if (a.burn[k] >= 0) a.burn[k] += dt;
    return;
  }

  // marked thorn grows
  let grew = false;
  for (let k = 0; k < N * N; k++) {
    if (a.thorn[k]) a.age[k] += dt;
    if (a.burn[k] >= 0) a.burn[k] += dt;
    if (a.pend[k] > 0) {
      a.pend[k] -= dt;
      if (a.pend[k] <= 0) {
        a.pend[k] = 0;
        a.thorn[k] = 1;
        a.age[k] = 0;
        a.grown++;
        grew = true;
      }
    }
  }
  if (grew) {
    a.ver++;
    sim.emit({ t: 'm', k: 'sr_grow', x: h.x, y: h.y, a: 0, b: 0, c: 0, s: '' });
  }

  // standing thorn stings
  if (thornAt(a, h.x, h.y) && a.touchCd <= 0) {
    if (sim.hurtHero(SR.thornTouch, h.x, h.y, THORN_SRC)) {
      a.touchCd = SR.thornTouchCd;
      sim.emit({ t: 'm', k: 'sr_prick', x: h.x, y: h.y, a: 0, b: 0, c: 0, s: '' });
    }
  }

  // snares and gusts act on the step they land (the engine lands them right after this)
  for (let i = a.snares.length - 1; i >= 0; i--) {
    const z = a.snares[i];
    if (z.t + dt >= z.warn) {
      if (Math.hypot(h.x - z.x, h.y - z.y) < z.r + HERO_R * 0.6) {
        a.rootT = SR.rootT;
        sim.emit({ t: 'm', k: 'sr_rooted', x: h.x, y: h.y, a: SR.rootT, b: 0, c: 0, s: '' });
      }
      a.snares.splice(i, 1);
    }
  }
  for (let i = a.gusts.length - 1; i >= 0; i--) {
    const g = a.gusts[i];
    const z = g.z;
    if (z.t + dt >= z.warn) {
      if (distToSegment(h.x, h.y, z.x, z.y, z.x2, z.y2) < z.r + HERO_R * 0.6) {
        a.pushX = g.dx * SR.pollenPush;
        a.pushY = g.dy * SR.pollenPush;
        a.pushT = SR.pollenPushT;
      }
      a.gusts.splice(i, 1);
    }
  }
  const reach = reachable(a, h.x, h.y);
  if (reach < a.minReach) a.minReach = reach;
  a.openFrac = 1 - thornCount(a) / a.insideN;
  if (grew || c.sim.tick % 15 === 0) escapeField(a);
}

/** Distance in cells from every cell to open floor (8-way). */
function escapeField(a: SorrelArena): void {
  const e = a.escape;
  let tail = 0;
  for (let k = 0; k < N * N; k++) {
    if (a.inside[k] && !a.thorn[k] && !(a.pend[k] > 0)) {
      e[k] = 0;
      queue[tail++] = k;
    } else e[k] = 255;
  }
  let head = 0;
  while (head < tail) {
    const k = queue[head++];
    const i = k % N;
    const j = (k / N) | 0;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        const ii = i + di;
        const jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
        const o = jj * N + ii;
        if (e[o] !== 255) continue;
        e[o] = e[k] + 1;
        queue[tail++] = o;
      }
  }
}

/**
 * Her briar mantle: she feeds on her garden. Damage to her is scaled by how
 * much of the hall is still open floor, so burning thorn back (cutting blooms)
 * is also how Wick hurts her properly.
 */
export function damageMod(c: SC, e: Enemy, amount: number): number {
  if (e.kind !== BOSS_KIND) return amount;
  return amount * mantle(c.a);
}
export function mantle(a: SorrelArena): number {
  return SR.hide + SR.hideOpen * a.openFrac;
}

/** A bloom: opens, then spits a seed line at Wick every few seconds until cut down. */
export function behaveBloom(c: SC, e: Enemy, dt: number, _dx: number, _dy: number, _d: number, frozen: boolean): number {
  const { sim } = c;
  hold(e, dt);
  e.kx = 0;
  e.ky = 0;
  if (c.a.dead || frozen) return 0;
  e.t += dt;
  if (e.state === 0 && e.t >= SR.bloomOpen) {
    e.state = 1;
    e.t2 = SR.bloomFirst - SR.bloomOpen;
  }
  if (e.state === 1) {
    e.t2 -= dt;
    if (e.t2 <= 0) {
      e.t2 = SR.bloomEvery;
      const h = sim.hero;
      const ang = Math.atan2(h.y - e.y, h.x - e.x);
      const x2 = e.x + Math.cos(ang) * SR.seedLen;
      const y2 = e.y + Math.sin(ang) * SR.seedLen;
      sim.addHazard({ shape: 'line', x: e.x, y: e.y, x2, y2, r: SR.seedHalf, warn: SR.seedWarn, dmg: SR.seedDmg, kind: HZ.seed });
      e.u = 0.5; // mouth opens (view)
      sim.emit({ t: 'm', k: 'sr_seed', x: e.x, y: e.y, a: ang, b: 0, c: 0, s: '' });
    }
  }
  if (e.u > 0) e.u -= dt;
  return 0;
}

export function onHelperDeath(c: SC, e: Enemy): void {
  if (e.kind === BLOOM_KIND) burnBack(c.sim, c.a, e.x, e.y, SR.burnR);
}

export function onDefeat(c: SC): void {
  const a = c.a;
  a.dead = true;
  a.deadT = 0;
  a.rootT = 0;
  a.pushT = 0;
  a.wheel.on = false;
  a.snares.length = 0;
  a.gusts.length = 0;
  if (c.boss) c.sim.emit({ t: 'm', k: 'sr_defeat', x: c.boss.x, y: c.boss.y, a: 0, b: 0, c: 0, s: '' });
}

/** The automated players: stay off thorn and marked thorn, keep room, go after blooms. */
export function botScore(c: SC, px: number, py: number): number {
  const a = c.a;
  const h = c.sim.hero;
  let s = 0;
  // the way there, not only the spot: thin walls must not be walked through
  // beyond the rim is not somewhere to go (the walk would only be clamped back)
  const pr = Math.hypot(px, py);
  if (pr > SR.arenaR - HERO_R - 2) s -= 300 + (pr - SR.arenaR + HERO_R) * 6;
  for (const f of [0.35, 0.7, 1]) {
    const k = cellAt(h.x + (px - h.x) * f, h.y + (py - h.y) * f);
    if (k < 0 || !a.inside[k]) continue;
    if (a.thorn[k]) s -= 320 + 90 * Math.min(8, a.escape[k]);
    else if (a.pend[k] > 0) s -= 160 + 120 * (1 - Math.min(1, a.pend[k])) + 40 * Math.min(8, a.escape[k]);
  }
  const k = cellAt(px, py);
  if (k < 0) return s;
  // room around the spot
  const i0 = k % N;
  const j0 = (k / N) | 0;
  let walls = 0;
  for (let dj = -2; dj <= 2; dj++)
    for (let di = -2; di <= 2; di++) {
      const i = i0 + di;
      const j = j0 + dj;
      if (i < 0 || j < 0 || i >= N || j >= N) {
        walls++;
        continue;
      }
      const q = j * N + i;
      if (!a.inside[q] || a.thorn[q] || a.pend[q] > 0) walls += Math.abs(di) <= 1 && Math.abs(dj) <= 1 ? 2 : 1;
    }
  s -= walls * 2.5;
  // cut the blooms down: get within reach of the nearest
  let bd = Infinity;
  for (const e of c.sim.enemies) if (!e.dead && e.kind === BLOOM_KIND) bd = Math.min(bd, Math.hypot(e.x - px, e.y - py));
  if (bd < Infinity && bd > 170) s -= (bd - 170) * 0.05;
  // and walk up to her: the shared pull toward the boss is too weak to get past a wall of thorn,
  // and one automated player spent three minutes just out of reach
  const b = c.boss;
  if (b) {
    const d = Math.hypot(b.x - px, b.y - py);
    if (d > 300) s -= (d - 300) * 0.12;
  }
  return s;
}

// ------------------------------------------------------------------ the boss

interface SorS {
  /** Wander target (phases 2-3). */
  tx: number;
  ty: number;
  wanderT: number;
  step: number;
  /** Drag path. */
  dx0: number;
  dy0: number;
  dx1: number;
  dy1: number;
  wheelNext: number;
  snareN: number;
}

type BC = BossCtx<SorS>;

/** Each fight's arena, reachable from the boss brain (bound by arena.init). */
const ARENAS = new WeakMap<Sim, SorrelArena>();
export function bindArena(sim: Sim, a: SorrelArena): void {
  ARENAS.set(sim, a);
}
function ar(c: { sim: Sim }): SorrelArena {
  return ARENAS.get(c.sim)!;
}

function ev(sim: Sim, k: string, x: number, y: number, a = 0, b = 0, c = 0): void {
  sim.emit({ t: 'm', k, x, y, a, b, c, s: '' });
}

/** Cells along a lane, rim first. */
function laneCells(a: SorrelArena, x1: number, y1: number, x2: number, y2: number, r: number): number[] {
  const cells = cellsNearSegment(a, x1, y1, x2, y2, r);
  cells.sort((p, q) => {
    const [px, py] = cellXY(p % N, (p / N) | 0);
    const [qx, qy] = cellXY(q % N, (q / N) | 0);
    return Math.hypot(qx, qy) - Math.hypot(px, py);
  });
  return cells;
}

const ATTACKS: BossAttack<SorS>[] = [
  {
    // Three lanes of thorn creep in from the rim and stay as walls
    id: 'creep',
    phases: [1, 2, 3],
    begin(c) {
      const { sim } = c;
      const a = ar(c);
      const h = sim.hero;
      const ha = Math.atan2(h.y, h.x);
      const offs = [sim.rng.range(-0.25, 0.25), sim.rng.range(0.75, 1.15), -sim.rng.range(0.75, 1.15)];
      for (const o of offs) {
        const ang = ha + o;
        const ox = Math.cos(ang);
        const oy = Math.sin(ang);
        const x1 = ox * (SR.arenaR - 6);
        const y1 = oy * (SR.arenaR - 6);
        const x2 = ox * (SR.arenaR - SR.creepLen);
        const y2 = oy * (SR.arenaR - SR.creepLen);
        const cells = laneCells(a, x1, y1, x2, y2, SR.creepHalf - 4);
        const kept = scheduleThorn(sim, a, cells, SR.creepWarn);
        if (kept === 0) continue;
        // the mark covers the lane as it will really grow
        let far = 0;
        for (let q = 0; q < kept; q++) {
          const [cx, cy] = cellXY(cells[q] % N, (cells[q] / N) | 0);
          far = Math.max(far, SR.arenaR - Math.hypot(cx, cy));
        }
        far = Math.min(SR.creepLen, far + 20);
        sim.addHazard({ shape: 'line', x: x1, y: y1, x2: ox * (SR.arenaR - far), y2: oy * (SR.arenaR - far), r: SR.creepHalf, warn: SR.creepWarn, dmg: SR.creepDmg, kind: HZ.creep });
      }
      ev(sim, 'sr_creep', c.e.x, c.e.y, ha);
    },
    tick(c, dt, t) {
      idleMove(c, dt);
      return t >= SR.creepWarn + 0.3;
    },
  },
  {
    // Two blooms open on the thorn
    id: 'bloom',
    phases: [1, 2, 3],
    ready(c) {
      let n = 0;
      for (const e of c.sim.enemies) if (!e.dead && e.kind === BLOOM_KIND) n++;
      return n <= SR.bloomMax - 2;
    },
    begin(c) {
      const { sim } = c;
      const a = ar(c);
      const h = sim.hero;
      const spots: [number, number][] = [];
      // thorn cells, away from Wick and from each other, with open ground beside them
      const cand: number[] = [];
      for (let k = 0; k < N * N; k++) {
        if (!a.thorn[k]) continue;
        const [x, y] = cellXY(k % N, (k / N) | 0);
        const d = Math.hypot(x - h.x, y - h.y);
        if (d < 170 || d > 520) continue;
        cand.push(k);
      }
      for (let n = 0; n < 2; n++) {
        let best = -1;
        let bs = -Infinity;
        for (let q = 0; q < Math.min(cand.length, 60); q++) {
          const k = cand[sim.rng.int(cand.length)];
          const [x, y] = cellXY(k % N, (k / N) | 0);
          let sc = -Math.abs(Math.hypot(x - h.x, y - h.y) - 300) * 0.5 + sim.rng.next() * 40;
          for (const [sx, sy] of spots) if (Math.hypot(sx - x, sy - y) < 220) sc -= 300;
          for (const e of sim.enemies) if (!e.dead && e.kind === BLOOM_KIND && Math.hypot(e.x - x, e.y - y) < 160) sc -= 300;
          if (sc > bs) {
            bs = sc;
            best = k;
          }
        }
        if (best >= 0) spots.push(cellXY(best % N, (best / N) | 0));
        else {
          // no thorn to grow from yet: they open from the old beds at the rim
          const ang = Math.atan2(h.y, h.x) + Math.PI + (n === 0 ? -0.9 : 0.9);
          spots.push([Math.cos(ang) * (SR.arenaR - 60), Math.sin(ang) * (SR.arenaR - 60)]);
        }
      }
      for (const [x, y] of spots) {
        const b = sim.spawnEnemy(BLOOM_KIND, x, y);
        b.state = 0;
        b.t = 0;
        ev(sim, 'sr_bloom', x, y);
      }
      ev(sim, 'sr_cast', c.e.x, c.e.y, 1);
    },
    tick(c, dt, t) {
      idleMove(c, dt);
      return t >= 1.0;
    },
  },
  {
    // A ring of roots at Wick's feet: roots him and hurts
    id: 'snare',
    phases: [1, 2, 3],
    begin(c) {
      c.s.snareN = 0;
      c.s.step = 0;
    },
    tick(c, dt, t) {
      const { sim, s } = c;
      idleMove(c, dt);
      const n = c.brain.phase >= 3 ? 2 : 1;
      if (s.step < n && t >= s.step * 0.75) {
        const h = sim.hero;
        const z = sim.addHazard({ shape: 'circle', x: h.x, y: h.y, r: SR.snareR, warn: SR.snareWarn, dmg: SR.snareDmg, kind: HZ.snare });
        ar(c).snares.push(z);
        ev(sim, 'sr_snare', h.x, h.y);
        s.step++;
      }
      return t >= (n - 1) * 0.75 + SR.snareWarn + 0.25;
    },
  },
  {
    // A wide lane of pollen from her to Wick that blows him toward the rim (no damage)
    id: 'pollen',
    phases: [1],
    begin(c) {
      const { sim, e } = c;
      const h = sim.hero;
      const ang = Math.atan2(h.y - e.y, h.x - e.x);
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const x1 = e.x + dx * (e.r * 0.5);
      const y1 = e.y + dy * (e.r * 0.5);
      const z = sim.addHazard({ shape: 'line', x: x1, y: y1, x2: e.x + dx * 1300, y2: e.y + dy * 1300, r: SR.pollenHalf, warn: SR.pollenWarn, dmg: 0, kind: HZ.pollen });
      ar(c).gusts.push({ z, dx, dy });
      ev(sim, 'sr_gustwarn', e.x, e.y, ang);
    },
    tick(c, dt, t) {
      if (t >= SR.pollenWarn && t - dt < SR.pollenWarn) ev(c.sim, 'sr_gust', c.e.x, c.e.y, Math.atan2(c.sim.hero.y - c.e.y, c.sim.hero.x - c.e.x));
      return t >= SR.pollenWarn + 0.5;
    },
  },
  {
    // Four thorn spokes turn slowly round her; the edge they turn into is marked 0.8 s ahead
    id: 'wheel',
    phases: [2, 3],
    begin(c) {
      const { sim, e } = c;
      const a = ar(c);
      const h = sim.hero;
      const ha = Math.atan2(h.y - e.y, h.x - e.x);
      a.wheel = { on: true, cx: e.x, cy: e.y, a0: ha + Math.PI / 4, dir: sim.rng.next() < 0.5 ? 1 : -1, t: 0 };
      c.s.wheelNext = 0;
      ev(sim, 'sr_wheel', e.x, e.y);
    },
    tick(c, dt, t) {
      const { sim, e, s } = c;
      const a = ar(c);
      hold(e, dt);
      const w = a.wheel;
      const last = SR.wheelDur - SR.wheelWarn;
      while (s.wheelNext <= last && t >= s.wheelNext) {
        const ang0 = w.a0 + w.dir * SR.wheelW * s.wheelNext;
        for (let k = 0; k < 4; k++) {
          const ang = ang0 + (k * Math.PI) / 2;
          const ox = Math.cos(ang);
          const oy = Math.sin(ang);
          sim.addHazard({
            shape: 'line',
            x: w.cx + ox * SR.wheelIn,
            y: w.cy + oy * SR.wheelIn,
            x2: w.cx + ox * SR.wheelLen,
            y2: w.cy + oy * SR.wheelLen,
            r: SR.wheelHalf,
            warn: SR.wheelWarn,
            dmg: SR.wheelDmg,
            kind: HZ.wheel,
          });
        }
        s.wheelNext += SR.wheelStep;
      }
      if (t >= SR.wheelDur + 0.2) {
        a.wheel.on = false;
        return true;
      }
      return false;
    },
  },
  {
    // She walks a marked path; roots erupt along it and she leaves a thorn trail
    id: 'drag',
    phases: [2],
    begin(c) {
      const { sim, e, s } = c;
      const a = ar(c);
      const h = sim.hero;
      // across toward Wick, but aimed beside him
      let ang = Math.atan2(h.y - e.y, h.x - e.x) + (sim.rng.next() < 0.5 ? -1 : 1) * sim.rng.range(0.35, 0.6);
      let len = SR.dragLen;
      // keep the path inside the hall
      for (let tries = 0; tries < 8; tries++) {
        const ex = e.x + Math.cos(ang) * len;
        const ey = e.y + Math.sin(ang) * len;
        if (Math.hypot(ex, ey) < SR.arenaR - 90) break;
        ang += 0.5;
        len *= 0.9;
      }
      s.dx0 = e.x;
      s.dy0 = e.y;
      s.dx1 = e.x + Math.cos(ang) * len;
      s.dy1 = e.y + Math.sin(ang) * len;
      const r = Math.hypot(s.dx1, s.dy1);
      if (r > SR.arenaR - 90) {
        s.dx1 *= (SR.arenaR - 90) / r;
        s.dy1 *= (SR.arenaR - 90) / r;
      }
      sim.addHazard({ shape: 'line', x: s.dx0, y: s.dy0, x2: s.dx1, y2: s.dy1, r: SR.dragHalf, warn: SR.dragWarn, dmg: SR.dragDmg, kind: HZ.drag });
      // the trail: thorn grows behind her as she passes (marked from now)
      const cells = cellsNearSegment(a, s.dx0, s.dy0, s.dx1, s.dy1, 22);
      const del = cells.map((k) => {
        const [x, y] = cellXY(k % N, (k / N) | 0);
        return SR.dragWarn + Math.hypot(x - s.dx0, y - s.dy0) / SR.dragSpeed + SR.dragTrailDelay;
      });
      // trim from the far end first
      const order = cells.map((k, i) => i).sort((p, q) => del[p] - del[q]);
      scheduleThorn(sim, a, order.map((i) => cells[i]), order.map((i) => del[i]));
      s.step = 0;
      ev(sim, 'sr_drag', e.x, e.y, ang);
    },
    tick(c, dt, t) {
      const { e, s } = c;
      if (t < SR.dragWarn) {
        hold(e, dt);
        return false;
      }
      const d = Math.hypot(s.dx1 - e.x, s.dy1 - e.y);
      if (d > 6) {
        e.nosep = true;
        const step = Math.min(d, SR.dragSpeed * dt);
        e.x += ((s.dx1 - e.x) / d) * step;
        e.y += ((s.dy1 - e.y) / d) * step;
        e.face = s.dx1 > e.x ? 1 : -1;
        return false;
      }
      e.nosep = false;
      return true;
    },
  },
  {
    // Phase 3 opens with it: the outer third of the hall becomes thorn
    id: 'overgrow',
    phases: [3],
    ready(c) {
      const a = ar(c);
      let open = 0;
      let all = 0;
      for (let k = 0; k < N * N; k++) {
        if (!a.inside[k]) continue;
        const [x, y] = cellXY(k % N, (k / N) | 0);
        if (Math.hypot(x, y) < SR.overgrowIn) continue;
        all++;
        if (!a.thorn[k] && !(a.pend[k] > 0)) open++;
      }
      return open > all * 0.45;
    },
    begin(c) {
      const { sim } = c;
      const a = ar(c);
      const cells: number[] = [];
      for (let k = 0; k < N * N; k++) {
        if (!a.inside[k]) continue;
        const [x, y] = cellXY(k % N, (k / N) | 0);
        if (Math.hypot(x, y) >= SR.overgrowIn + SR.cell * 0.5) cells.push(k);
      }
      cells.sort((p, q) => {
        const [px, py] = cellXY(p % N, (p / N) | 0);
        const [qx, qy] = cellXY(q % N, (q / N) | 0);
        return Math.hypot(qx, qy) - Math.hypot(px, py);
      });
      scheduleThorn(sim, a, cells, SR.overgrowWarn);
      const mid = (SR.overgrowIn + SR.arenaR) / 2;
      sim.addHazard({ shape: 'ring', x: 0, y: 0, r: mid, ringW: SR.arenaR - SR.overgrowIn, warn: SR.overgrowWarn, dmg: SR.overgrowDmg, kind: HZ.overgrow });
      sim.emit({ t: 'announce', text: 'Overgrowth', sub: 'The hall closes in. Burn it back with the blooms', tone: 'boss' });
      ev(sim, 'sr_overgrow', c.e.x, c.e.y);
    },
    tick(c, dt, t) {
      hold(c.e, dt);
      return t >= SR.overgrowWarn + 0.4;
    },
  },
  {
    // Phase 2 opens with it: she tears her roots out of the bed
    id: 'uproot',
    phases: [],
    begin(c) {
      c.e.armor = 0;
      ar(c).rooted = false;
      c.sim.emit({ t: 'announce', text: 'Uprooted', sub: 'She walks now, and thorn follows her', tone: 'boss' });
      ev(c.sim, 'sr_uproot', c.e.x, c.e.y);
    },
    tick(c, dt, t) {
      hold(c.e, dt);
      if (t >= 1.2) c.e.armor = 1;
      return t >= SR.uproot;
    },
  },
];

function idleMove(c: BC, dt: number): void {
  const { sim, e, s } = c;
  const a = ar(c);
  if (c.brain.phase <= 1 || a.rooted) {
    hold(e, dt);
    e.kx = 0;
    e.ky = 0;
    return;
  }
  s.wanderT -= dt;
  const h = sim.hero;
  if (s.wanderT <= 0 || Math.hypot(s.tx - e.x, s.ty - e.y) < 12) {
    s.wanderT = 3;
    // drift toward the middle of the hall, a little toward Wick, never onto him
    const ang = sim.rng.angle();
    let tx = h.x * 0.35 + Math.cos(ang) * 120;
    let ty = h.y * 0.35 + Math.sin(ang) * 120;
    const lim = c.brain.phase >= 3 ? 300 : 380;
    const d = Math.hypot(tx, ty);
    if (d > lim) {
      tx *= lim / d;
      ty *= lim / d;
    }
    s.tx = tx;
    s.ty = ty;
  }
  if (Math.hypot(h.x - e.x, h.y - e.y) > e.r + 60) {
    moveToward(e, s.tx, s.ty, e.speed, dt);
    a.walkT += dt;
  } else hold(e, dt);
}

export const SORREL_SPEC: BossSpec<SorS> = {
  kind: BOSS_KIND,
  intro: SR.intro,
  phases: [...SR.phases],
  rest: [1.3, 1.9],
  attacks: ATTACKS,
  rhythm: [
    ['creep', 'bloom', 'snare', 'creep', 'pollen'],
    ['drag', 'creep', 'wheel', 'bloom', 'snare'],
    ['overgrow', 'wheel', 'bloom', 'creep', 'snare'],
  ],
  vary: 0.2,
  state: () => ({ tx: 0, ty: 0, wanderT: 0, step: 0, dx0: 0, dy0: 0, dx1: 0, dy1: 0, wheelNext: 0, snareN: 0 }),
  idle(c, dt) {
    idleMove(c, dt);
  },
  onIntro(c, dt) {
    hold(c.e, dt);
  },
  onPhase(c, phase) {
    if (phase === 2) c.brain.force('uproot');
    if (phase === 3) c.brain.force('overgrow');
  },
};

/** For tests and notes: how much thorn stands now. */
export const thornCells = thornCount;

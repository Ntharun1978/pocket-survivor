// Canticle, the Organ-Saint: the fight as data (sim/bossfw.ts) plus the
// Choir Rotunda's floor. Remember the order, then follow it.
//
// Songs are schedules: each entry lights a floor cell (with its note), then
// erupts later. Every entry becomes a real engine hazard (shape 'circle',
// radius 1, damage 0, at the cell's centre) the moment its cell lights, with
// `warn` running to the eruption, so warning times are measurable and the
// shared renderer hands the mark to this level's drawHazard. The cell's own
// damage is resolved here, in arena.late, on the tick the hazard lands.
import type { BossAttack, BossCtx, BossSpec } from '../../../../sim/bossfw';
import type { EnemyDef } from '../../../../sim/mode';
import { HERO_R, type Sim } from '../../../../sim/sim';
import type { Enemy, EnemyShot, Hazard } from '../../../../sim/types';
import type { LevelCtx } from '../../contract';
import {
  C, type Cell, HZ, ORGAN, R, cellAt, cellCentroid, cellDist, cellsLike, row, sameCell, sector, voiceOf,
} from './data';
import { type Ev, type Hold, type Plan, planEscape } from './plan';

export const KIND = 'canticle';
/** Statistics label for damage from a held (sounding) cell. */
export const HELD_KIND = 707;

export const CANTICLE_DEF: EnemyDef = {
  kind: KIND,
  name: 'Canticle, the Organ-Saint',
  hp: 26000,
  speed: 110,
  dmg: 0,
  r: 56,
  xp: 0,
  mass: 50,
  boss: true,
};

/** One scheduled eruption. */
export interface Entry {
  cell: Cell;
  voice: number;
  /** Absolute fight time the cell lights (shown with its note). */
  lit: number;
  /** Absolute fight time it erupts. */
  erupt: number;
  kind: number;
  dmg: number;
  /** Seconds it keeps sounding after it erupts (0 = none). */
  hold: number;
  /** Position in the shown order (1-based), for the view. */
  n: number;
  song: number;
  hz: Hazard | null;
  done: boolean;
}

export interface Held {
  cell: Cell;
  voice: number;
  t0: number;
  t1: number;
  tick: number;
  kind: number;
}

export interface Orb {
  id: number;
  /** Seconds since it appeared. */
  age: number;
  /** When it leaves the pipes. */
  launch: number;
  a: number;
  voice: number;
  hx: number;
  hy: number;
}

export interface CantArena {
  t: number;
  sched: Entry[];
  held: Held[];
  orbs: Orb[];
  /** The floor's current geometry (a sector, or a row of the current frame). */
  like: Cell;
  phase: number;
  songN: number;
  /** For the view: what the body is doing. */
  pose: 'intro' | 'idle' | 'sing' | 'play' | 'orbs' | 'walk' | 'chord';
  poseT: number;
  introT: number;
  walking: boolean;
  station: number;
  /** Marked target of a walk (for the view). */
  walkTo: [number, number] | null;
  /** A route for the automated players, recomputed when the schedule changes. */
  botPlan: Plan | null;
  botKey: string;
  /** Hits taken by Wick per hazard kind (statistics; tests read it). */
  hits: Record<number, number>;
  defeated: boolean;
  defeatT: number;
  bossX: number;
  bossY: number;
}

const ARENAS = new WeakMap<Sim, CantArena>();
export const arenaOf = (sim: Sim): CantArena | undefined => ARENAS.get(sim);

export function initArena(sim: Sim): CantArena {
  const a: CantArena = {
    t: 0,
    sched: [],
    held: [],
    orbs: [],
    like: sector(0),
    phase: 1,
    songN: 0,
    pose: 'intro',
    poseT: 0,
    introT: 0,
    walking: false,
    station: 0,
    walkTo: null,
    botPlan: null,
    botKey: '',
    hits: {},
    defeated: false,
    defeatT: 0,
    bossX: ORGAN.x,
    bossY: ORGAN.y,
  };
  ARENAS.set(sim, a);
  return a;
}

/** Cosmetic event for the view and the sound map. */
function mev(sim: Sim, k: string, x: number, y: number, a = 0, b = 0, c = 0, s = ''): void {
  sim.emit({ t: 'm', k, x, y, a, b, c, s });
}

// ------------------------------------------------------------------ geometry

/** P3: rows across the hall, laid out from where Canticle stands (row 0 nearest it). */
function rowsFrom(x: number, y: number): Cell {
  const d = Math.hypot(x, y);
  if (d < 40) return row(0, 0, 1);
  return row(0, -x / d, -y / d);
}

function stationPos(i: number): [number, number] {
  // the organ, then around the hall clockwise
  if (i % 5 === 0) return [ORGAN.x, ORGAN.y];
  const a = -Math.PI / 2 + (i % 5) * ((Math.PI * 2) / 5);
  return [Math.cos(a) * C.stationR, Math.sin(a) * C.stationR];
}

// ------------------------------------------------------------------ schedule

export function pendingEvents(a: CantArena): Ev[] {
  const out: Ev[] = [];
  for (const e of a.sched) if (!e.done) out.push({ t: e.erupt, cell: e.cell });
  return out;
}

export function holdsOf(a: CantArena): Hold[] {
  const out: Hold[] = [];
  for (const h of a.held) out.push({ cell: h.cell, t0: h.t0, t1: h.t1 });
  for (const e of a.sched) if (!e.done && e.hold > 0) out.push({ cell: e.cell, t0: e.erupt, t1: e.erupt + e.hold });
  return out;
}

/** Cells that are free to sing (not sounding a held note). */
function freeCells(a: CantArena, like: Cell): Cell[] {
  const out: Cell[] = [];
  for (const c of cellsLike(like)) {
    const [cx, cy] = cellCentroid(c);
    let ok = true;
    for (const h of a.held) if (cellDist(h.cell, cx, cy) < 0) ok = false;
    if (ok) out.push(c);
  }
  return out;
}

/** Human-fair check: from where Wick stands, after a reaction delay and at reduced speed, is there a safe route? */
function fair(sim: Sim, a: CantArena, extra: Entry[]): boolean {
  const evs = pendingEvents(a);
  const holds = holdsOf(a);
  for (const e of extra) {
    evs.push({ t: e.erupt, cell: e.cell });
    if (e.hold > 0) holds.push({ cell: e.cell, t0: e.erupt, t1: e.erupt + e.hold });
  }
  const like = extra.length ? extra[0].cell : a.like;
  const h = sim.hero;
  return !!planEscape(h.x, h.y, a.t, evs, holds, h.speed * 0.82, cellsLike(like), 0.45);
}

/** Note orbs still turning after Wick: no blow with a short warning starts under them (songs are long enough to outlast them). */
function seeking(a: CantArena): boolean {
  return a.orbs.some((o) => o.age < o.launch + C.orbSeek);
}

function shuffle<T>(sim: Sim, xs: T[]): T[] {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(sim.rng.next() * (i + 1));
    const t = xs[i];
    xs[i] = xs[j];
    xs[j] = t;
  }
  return xs;
}

interface SongOpts {
  kind: number;
  n: number;
  reverse?: boolean;
  /** Seconds the last cell keeps sounding (0 = none). */
  holdLast?: number;
  /** Seconds every cell keeps sounding, all erupting together at the end. */
  holdAll?: number;
  dmg: number;
  /** Fixed cells in order (the march); otherwise drawn from the free cells. */
  fixed?: Cell[];
  /** Fewest cells worth singing. */
  min?: number;
}

function buildSong(a: CantArena, cells: Cell[], o: SongOpts, now: number, id: number): Entry[] {
  const n = cells.length;
  const t0 = now + C.lead;
  const first = t0 + n * C.light + C.gap;
  return cells.map((cell, j) => {
    const pos = o.holdAll ? 0 : o.reverse ? n - 1 - j : j;
    const isLast = pos === n - 1;
    return {
      cell,
      voice: voiceOf(cell),
      lit: t0 + j * C.light,
      erupt: first + pos * C.step,
      kind: o.kind,
      dmg: o.dmg,
      hold: o.holdAll ? o.holdAll : isLast && o.holdLast ? o.holdLast : 0,
      n: j + 1,
      song: id,
      hz: null,
      done: false,
    };
  });
}

/** Draws a fair song. Returns its entries (already scheduled) or [] when nothing fair could be sung. */
function sing(sim: Sim, a: CantArena, like: Cell, o: SongOpts): Entry[] {
  const id = ++a.songN;
  const now = a.t;
  if (o.fixed) {
    for (let n = o.fixed.length; n >= (o.min ?? 2); n--) {
      const song = buildSong(a, o.fixed.slice(0, n), o, now, id);
      if (fair(sim, a, song)) {
        a.sched.push(...song);
        return song;
      }
    }
    return [];
  }
  const free = freeCells(a, like);
  const h = sim.hero;
  const mine = cellAt(like, h.x, h.y);
  for (let n = Math.min(o.n, free.length); n >= (o.min ?? 2); n--) {
    for (let tries = 0; tries < 14; tries++) {
      const pick = shuffle(sim, free.slice()).slice(0, n);
      // most songs pass through Wick's own cell: the song should matter
      if (tries < 8 && !pick.some((c) => sameCell(c, mine)) && sim.rng.next() < 0.7) continue;
      const song = buildSong(a, pick, o, now, id);
      if (fair(sim, a, song)) {
        a.sched.push(...song);
        return song;
      }
    }
  }
  return [];
}

function lastErupt(a: CantArena): number {
  let t = -Infinity;
  for (const e of a.sched) if (!e.done) t = Math.max(t, e.erupt);
  return t;
}

// ------------------------------------------------------------------ the boss

interface S {
  a: CantArena;
  done: number;
  step: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  walkT0: number;
  walkT1: number;
  orbIds: number[];
}
type BC = BossCtx<S>;

function pose(c: BC, p: CantArena['pose']): void {
  if (c.s.a.pose !== p) {
    c.s.a.pose = p;
    c.s.a.poseT = 0;
  }
}

/** A song attack: show, then erupt; over when the last cell has erupted. */
function songAttack(id: string, phases: number[], make: (c: BC) => Entry[]): BossAttack<S> {
  return {
    id,
    phases,
    begin(c) {
      const song = make(c);
      c.s.done = song.length ? Math.max(...song.map((e) => e.erupt)) : c.s.a.t;
      pose(c, 'sing');
      mev(c.sim, 'cant_song', c.e.x, c.e.y, song.length, id === 'reprise' ? 1 : 0);
    },
    tick(c) {
      const a = c.s.a;
      if (a.pose === 'sing' && a.sched.every((e) => e.done || e.lit <= a.t)) pose(c, 'play');
      return a.t >= c.s.done + 0.15;
    },
  };
}

function songLen(c: BC, p1: [number, number], p2: [number, number], p3: [number, number]): number {
  const [lo, hi] = c.brain.phase === 1 ? p1 : c.brain.phase === 2 ? p2 : p3;
  return lo + Math.floor(c.sim.rng.next() * (hi - lo + 1));
}

function floorNow(c: BC): Cell {
  const a = c.s.a;
  a.like = c.brain.phase >= 3 ? rowsFrom(c.e.x, c.e.y) : sector(0);
  return a.like;
}

const ATTACKS: BossAttack<S>[] = [
  songAttack('canticle', [1, 2, 3], (c) =>
    sing(c.sim, c.s.a, floorNow(c), {
      kind: HZ.canticle,
      n: songLen(c, [3, 4], [4, 4], [4, 5]),
      dmg: C.eruptDmg,
      holdLast: c.brain.phase >= 2 ? C.heldDur : 0,
      min: 3,
    }),
  ),
  songAttack('reprise', [2, 3], (c) =>
    sing(c.sim, c.s.a, floorNow(c), {
      kind: HZ.reprise,
      n: songLen(c, [3, 3], [4, 4], [4, 4]),
      reverse: true,
      dmg: C.eruptDmg,
      holdLast: C.heldDur,
      min: 3,
    }),
  ),
  {
    // three cells at once
    id: 'chord',
    phases: [1, 2],
    ready: (c) => !seeking(c.s.a),
    begin(c) {
      const { sim, s } = c;
      const a = s.a;
      const like = floorNow(c);
      const free = freeCells(a, like);
      const mine = cellAt(like, sim.hero.x, sim.hero.y);
      const id = ++a.songN;
      const triads: Cell[][] = [];
      for (let i = 0; i < free.length; i++)
        for (let j = i + 1; j < free.length; j++) for (let k = j + 1; k < free.length; k++) triads.push([free[i], free[j], free[k]]);
      shuffle(sim, triads);
      // the chord that would catch Wick is preferred, if it can be escaped
      triads.sort((x, y) => (y.some((q) => sameCell(q, mine)) ? 1 : 0) - (x.some((q) => sameCell(q, mine)) ? 1 : 0));
      const now = a.t;
      let chosen: Entry[] = [];
      for (const tri of triads) {
        const song: Entry[] = tri.map((cell, j) => ({
          cell, voice: voiceOf(cell), lit: now, erupt: now + C.chordWarn, kind: HZ.chord, dmg: C.chordDmg, hold: 0, n: j + 1, song: id, hz: null, done: false,
        }));
        if (fair(sim, a, song)) {
          chosen = song;
          break;
        }
      }
      a.sched.push(...chosen);
      s.done = now + C.chordWarn;
      pose(c, 'chord');
      mev(sim, 'cant_chord', c.e.x, c.e.y, chosen.length ? chosen[0].voice : 0, chosen.length ? chosen[1].voice : 0, chosen.length ? chosen[2].voice : 0);
    },
    tick(c) {
      return c.s.a.t >= c.s.done + 0.2;
    },
  },
  {
    // four slow notes that seek Wick for a while, then fly straight
    id: 'notes',
    phases: [1, 2, 3],
    begin(c) {
      const { sim, e, s } = c;
      const a = s.a;
      s.orbIds = [];
      for (let k = 0; k < C.orbs; k++) {
        const ox = (k - (C.orbs - 1) / 2) * 34;
        const oy = -92 - Math.abs(k - (C.orbs - 1) / 2) * -8;
        const shot: EnemyShot = { id: sim.id(), x: e.x + ox, y: e.y + oy, vx: 0, vy: 0, r: C.orbR, dmg: C.orbDmg, life: C.orbLife, kind: HZ.orb };
        sim.eshots.push(shot);
        const v = [0, 2, 3, 5][k];
        a.orbs.push({ id: shot.id, age: 0, launch: C.orbHover + k * C.orbGap, a: Math.PI / 2 + (k - 1.5) * 0.45, voice: v, hx: shot.x, hy: shot.y });
        s.orbIds.push(shot.id);
      }
      pose(c, 'orbs');
      mev(sim, 'cant_orbs', e.x, e.y - 90);
    },
    tick(c, _dt, t) {
      return t >= C.orbHover + C.orbs * C.orbGap + 0.6;
    },
  },
  {
    // two cells sound together and keep sounding: where it erupted is no longer safe
    id: 'held',
    phases: [2, 3],
    ready: (c) => !seeking(c.s.a),
    begin(c) {
      const { sim, s } = c;
      const a = s.a;
      const like = floorNow(c);
      const song = sing(sim, a, like, { kind: HZ.sustain, n: 2, holdAll: C.sustainDur, dmg: C.sustainDmg, min: 1 });
      s.done = song.length ? Math.max(...song.map((e) => e.erupt)) : a.t;
      pose(c, 'sing');
      mev(sim, 'cant_song', c.e.x, c.e.y, song.length, 2);
    },
    tick(c) {
      const a = c.s.a;
      if (a.pose === 'sing' && a.sched.every((e) => e.done || e.lit <= a.t)) pose(c, 'play');
      return a.t >= c.s.done + 0.15;
    },
  },
  {
    // P3: the processional. Canticle walks to its next station; rows light along its way and erupt in walking order
    id: 'march',
    phases: [3],
    begin(c) {
      const { sim, e, s } = c;
      const a = s.a;
      // the procession silences the held notes
      if (a.held.length) mev(sim, 'cant_hush', e.x, e.y);
      a.held.length = 0;
      a.station = (a.station + 1) % 5;
      if (a.station === 0) a.station = 1;
      const [tx, ty] = stationPos(a.station);
      const dx = tx - e.x;
      const dy = ty - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const like = row(0, dx / d, dy / d);
      a.like = like;
      const kb = cellAt(like, e.x, e.y).k;
      const rows: Cell[] = [];
      for (let k = kb; k <= Math.min(5, kb + 3); k++) rows.push(row(k, like.ux, like.uy));
      while (rows.length < 3 && rows[0].k > 0) rows.unshift(row(rows[0].k - 1, like.ux, like.uy));
      const song = sing(sim, a, like, { kind: HZ.march, n: rows.length, fixed: rows, dmg: C.eruptDmg, min: 2 });
      s.fromX = e.x;
      s.fromY = e.y;
      s.toX = tx;
      s.toY = ty;
      s.walkT0 = a.t + C.lead;
      s.done = song.length ? Math.max(...song.map((q) => q.erupt)) : a.t + 2.5;
      s.walkT1 = Math.max(s.done, s.walkT0 + d / 150);
      a.walkTo = [tx, ty];
      a.walking = true;
      pose(c, 'walk');
      mev(sim, 'cant_march', e.x, e.y, tx, ty);
      s.step = 0;
    },
    tick(c) {
      const { sim, e, s } = c;
      const a = s.a;
      const f = Math.max(0, Math.min(1, (a.t - s.walkT0) / (s.walkT1 - s.walkT0)));
      const g = f * f * (3 - 2 * f);
      e.x = s.fromX + (s.toX - s.fromX) * g;
      e.y = s.fromY + (s.toY - s.fromY) * g;
      e.face = s.toX >= s.fromX ? 1 : -1;
      // footfalls
      const steps = Math.floor((a.t - s.walkT0) / 0.55);
      if (f > 0 && f < 1 && steps > s.step) {
        s.step = steps;
        mev(sim, 'cant_step', e.x, e.y, steps);
      }
      if (f >= 1 && a.t >= s.done + 0.15) {
        a.walking = false;
        a.walkTo = null;
        return true;
      }
      return false;
    },
  },
];

export const CANTICLE_SPEC: BossSpec<S> = {
  kind: KIND,
  intro: 3.2,
  phases: [0.66, 0.33],
  rest: [1.4, 2.0],
  attacks: ATTACKS,
  rhythm: [
    ['canticle', 'notes', 'canticle', 'chord'],
    ['canticle', 'held', 'notes', 'reprise', 'chord'],
    ['march', 'canticle', 'notes', 'reprise', 'held'],
  ],
  vary: 0.2,
  state(sim, e) {
    const a = ARENAS.get(sim) ?? initArena(sim);
    e.x = ORGAN.x;
    e.y = ORGAN.y;
    return { a, done: 0, step: 0, fromX: e.x, fromY: e.y, toX: e.x, toY: e.y, walkT0: 0, walkT1: 1, orbIds: [] };
  },
  onIntro(c, _dt, t) {
    const a = c.s.a;
    c.e.x = ORGAN.x;
    c.e.y = ORGAN.y;
    a.pose = 'intro';
    a.introT = t;
    // the organ wakes pipe by pipe: one note per pipe rank
    const k = Math.floor(t / 0.42);
    if (k < 7 && k > Math.floor((t - _dt) / 0.42)) mev(c.sim, 'cant_wake', c.e.x, c.e.y, k);
  },
  idle(c) {
    if (c.s.a.pose !== 'idle') pose(c, 'idle');
  },
  onPhase(c, phase) {
    c.s.a.phase = phase;
    // the next song waits until the phase banner is off her board
    c.brain.hold(2.1);
    mev(c.sim, 'cant_phase', c.e.x, c.e.y, phase);
  },
  always(c, dt) {
    const a = c.s.a;
    a.poseT += dt;
    a.bossX = c.e.x;
    a.bossY = c.e.y;
    a.phase = c.brain.phase;
  },
};

// ------------------------------------------------------------------ arena

type LC = LevelCtx<CantArena>;

function hurt(sim: Sim, a: CantArena, dmg: number, x: number, y: number, kind: number): void {
  if (sim.hurtHero(dmg, x, y, 'hz' + kind)) a.hits[kind] = (a.hits[kind] ?? 0) + 1;
}

export function arenaLate(c: LC, dt: number): void {
  const { sim, a } = c;
  a.t = c.t;
  const h = sim.hero;
  blockHero(c);
  if (c.brain && c.brain.mode === 'intro') a.introT = c.brain.t;

  // light cells whose time has come: the hazard record starts with the light
  for (const e of a.sched) {
    if (e.done || e.hz || a.t < e.lit) continue;
    const [x, y] = cellCentroid(e.cell);
    e.hz = sim.addHazard({ shape: 'circle', x, y, r: 1, warn: Math.max(0.05, e.erupt - a.t), dmg: 0, kind: e.kind });
    if (e.kind !== HZ.chord || e.n === 1) mev(sim, 'cant_light', x, y, e.voice, e.kind, e.n);
  }
  // eruptions: a hazard lands on this tick when t + dt reaches warn (the engine adds dt next)
  let any = false;
  for (const e of a.sched) {
    if (e.done || !e.hz) continue;
    const z = e.hz;
    if (z.t + dt < z.warn) continue;
    e.done = true;
    any = true;
    const [x, y] = cellCentroid(e.cell);
    if (cellDist(e.cell, h.x, h.y) < C.margin) hurt(sim, a, e.dmg, x, y, e.kind);
    mev(sim, 'cant_erupt', x, y, e.voice, e.kind, e.hold > 0 ? 1 : 0);
    if (e.hold > 0) a.held.push({ cell: e.cell, voice: e.voice, t0: a.t, t1: a.t + e.hold, tick: 0, kind: e.kind });
  }
  if (any) a.sched = a.sched.filter((e) => !e.done);

  // held notes sound until they end
  for (let i = a.held.length - 1; i >= 0; i--) {
    const hd = a.held[i];
    if (a.t >= hd.t1) {
      mev(sim, 'cant_heldEnd', ...cellCentroid(hd.cell), hd.voice);
      a.held.splice(i, 1);
      continue;
    }
    hd.tick -= dt;
    if (hd.tick <= 0 && cellDist(hd.cell, h.x, h.y) < 0) {
      hd.tick = C.heldTick;
      const [x, y] = cellCentroid(hd.cell);
      hurt(sim, a, C.heldDmg, x, y, HELD_KIND);
    }
  }

  // note orbs: hover at the pipes, then seek Wick for a while, then fly straight
  for (let i = a.orbs.length - 1; i >= 0; i--) {
    const o = a.orbs[i];
    const s = sim.eshots.find((q) => q.id === o.id);
    if (!s) {
      a.orbs.splice(i, 1);
      continue;
    }
    o.age += dt;
    if (o.age < o.launch) {
      s.vx = 0;
      s.vy = 0;
      s.x = o.hx;
      s.y = o.hy + Math.sin(o.age * 6 + o.voice) * 3;
      if (o.age + dt >= o.launch) {
        o.a = Math.atan2(h.y - s.y, h.x - s.x) + (o.voice % 2 ? 0.35 : -0.35);
        mev(sim, 'cant_orbGo', s.x, s.y, o.voice);
      }
      continue;
    }
    if (o.age < o.launch + C.orbSeek) {
      const want = Math.atan2(h.y - s.y, h.x - s.x);
      let da = want - o.a;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      const turn = C.orbTurn * dt;
      o.a += Math.max(-turn, Math.min(turn, da));
    }
    s.vx = Math.cos(o.a) * C.orbSpeed;
    s.vy = Math.sin(o.a) * C.orbSpeed;
    if (Math.hypot(s.x, s.y) > R + 40) s.life = 0;
  }

  // a route for the automated players (where a player who remembers would stand)
  const key = a.sched.map((e) => e.erupt.toFixed(2)).join(',') + '|' + a.held.length;
  if (key !== a.botKey) {
    a.botKey = key;
    a.botPlan = a.sched.length || a.held.length ? planEscape(h.x, h.y, a.t, pendingEvents(a), holdsOf(a), h.speed * 0.95, cellsLike(a.sched[0]?.cell ?? a.like)) : null;
  }
}

/** Positive is good: the automated players follow the route a remembering player would take. */
export function arenaBotScore(c: LC, px: number, py: number): number {
  const { sim, a } = c;
  let s = 0;
  for (const hd of a.held) {
    // deeper is worse, so a player caught inside walks out by the nearest edge
    const d = cellDist(hd.cell, px, py);
    if (d < 14) s -= 420 + Math.max(0, -d) * 3;
  }
  for (const e of a.sched) {
    if (!e.hz) continue;
    const left = e.erupt - a.t;
    if (left < 1.0 && cellDist(e.cell, px, py) < 10) s -= 160 * (1 - left);
  }
  // note orbs: keep clear of the pipes while they gather, and out of the way they will fly
  for (const sh of sim.eshots) {
    if (sh.kind !== HZ.orb) continue;
    if (sh.vx === 0 && sh.vy === 0) {
      const d = Math.hypot(px - sh.x, py - sh.y);
      if (d < 130) s -= (130 - d) * 1.2;
      continue;
    }
    for (let k = 0; k <= 5; k++) {
      const t = k * 0.2;
      const d = Math.hypot(px - (sh.x + sh.vx * t), py - (sh.y + sh.vy * t));
      if (d < 56) s -= (56 - d) * 4;
    }
    const d = Math.hypot(px - sh.x, py - sh.y);
    if (d < 150) s -= (150 - d) * 0.8;
  }
  // when the floor is quiet, close in: the organ is a big, still target
  const b = c.boss;
  if (b) {
    const d = Math.hypot(px - b.x, py - b.y);
    const want = sim.skill('moths') ? 90 : 150;
    const calm = !a.sched.length && !sim.eshots.length;
    s += Math.max(0, 260 - Math.abs(d - want)) * (calm ? 0.35 : 0.15);
  }
  const p = a.botPlan;
  if (p && a.t < Math.max(p.tEnd, lastErupt(a)) + 0.2) {
    const [tx, ty] = a.t < p.tEnter ? [p.wx, p.wy] : [p.tx, p.ty];
    s -= Math.hypot(px - tx, py - ty) * 0.7;
  }
  return s;
}

/** The hero cannot walk through the organ. */
export function blockHero(c: LC): void {
  const b = c.boss;
  if (!b || Math.hypot(b.x - ORGAN.x, b.y - ORGAN.y) > 10) return;
  const h = c.sim.hero;
  const dx = h.x - b.x;
  const dy = h.y - b.y;
  const d = Math.hypot(dx, dy);
  const min = b.r * 0.8 + HERO_R;
  if (d < min && d > 0.001) {
    h.x = b.x + (dx / d) * min;
    h.y = b.y + (dy / d) * min;
  }
}

export function arenaDefeat(c: LC): void {
  const a = c.a;
  a.defeated = true;
  a.sched.length = 0;
  a.held.length = 0;
  a.orbs.length = 0;
}

export type { Enemy };

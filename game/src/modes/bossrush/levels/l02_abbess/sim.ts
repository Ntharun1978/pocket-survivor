// The Tallow Abbess: the fight as data (sim/bossfw.ts) plus the Wax Chapel.
//
// Core idea: the candles she kindles are clocks. Each sings a 7 s hymn and
// then fires a Vesper ray at Wick; pews stop the rays. Kill the candles first,
// or hide behind a pew. If two or more are still burning when she reaches
// them in her rhythm, she drinks their light and heals.
import type { BossAttack, BossCtx, BossSpec } from '../../../../sim/bossfw';
import type { EnemyDef } from '../../../../sim/mode';
import { distToSegment, HERO_R, type Sim } from '../../../../sim/sim';
import type { Enemy } from '../../../../sim/types';
import type { BossLevel, LevelCtx } from '../../contract';
import { walkInArena } from '../../fight';
import { AB, ALTAR, BOSS_KIND, CANDLE_KIND, HZ, inPew, pewCut, pushOutOfPews, SCONCES, WAX_SRC } from './data';

/** A stretch of molten wax left by her hot trail. */
export interface Wax {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  r: number;
  /** Seconds since it was laid. */
  t: number;
  life: number;
}

/** A run of falling drops: the whole seam is known from its first tick (x, y pairs). */
export interface DripRun {
  pts: number[];
  t: number;
  /** Drops marked so far. */
  n: number;
}

export interface AbbessArena {
  wax: Wax[];
  run: DripRun | null;
  /** Time standing in wax since the last burn tick. */
  waxTick: number;
  /** Wick is wading in wax this tick (the view and the walk read it). */
  inWax: boolean;
  /** Wick's velocity, measured (the drip leads him). */
  hvx: number;
  hvy: number;
  lx: number;
  ly: number;
}

/** The boss's own memory. */
export interface AbbessS {
  /** Idle glide target. */
  tx: number;
  ty: number;
  pause: number;
  step: number;
  /** Trail: from p to q. */
  px: number;
  py: number;
  qx: number;
  qy: number;
  picks: number[];
  /** Candles she drank in the last snuff (the view draws the light flowing in). */
  drank: number;
}

/**
 * What the view reads off the boss: `e.state` is the pose (codes away from the
 * 1 and 2 the shared bot reads as a charge), `e.t` the seconds into it.
 */
export const POSE = { idle: 0, intro: 10, kindle: 11, drip: 12, trail: 13, snuff: 14 } as const;
const pose = (e: Enemy, p: number) => {
  e.state = p;
  e.t = 0;
};

const ARENAS = new WeakMap<Sim, AbbessArena>();
export function arenaOf(sim: Sim): AbbessArena | undefined {
  return ARENAS.get(sim);
}

const ev = (sim: Sim, k: string, x: number, y: number, a = 0, b = 0, c = 0, s = '') => sim.emit({ t: 'm', k, x, y, a, b, c, s });

export const BOSS_DEF: EnemyDef = { kind: BOSS_KIND, name: 'The Tallow Abbess', hp: AB.hp, speed: AB.glide, dmg: 0, r: AB.bossR, xp: 0, mass: 40, boss: true };
export const CANDLE_DEF: EnemyDef = { kind: CANDLE_KIND, name: 'Tallow Candle', hp: AB.candleHp, speed: 0, dmg: 0, r: AB.candleR, xp: AB.candleXp, mass: 99 };

/** Lit candles on the field. */
export function candles(sim: Sim): Enemy[] {
  const out: Enemy[] = [];
  for (const e of sim.enemies) if (!e.dead && e.kind === CANDLE_KIND) out.push(e);
  return out;
}

function clampIn(x: number, y: number, lim: number): [number, number] {
  const d = Math.hypot(x, y);
  return d > lim ? [(x / d) * lim, (y / d) * lim] : [x, y];
}

type C = BossCtx<AbbessS>;

/** Where she glides next: somewhere in the chapel away from Wick (she never chases). */
function pickWaypoint(c: C): void {
  const { sim, s, e } = c;
  const h = sim.hero;
  const cands: [number, number][] = [ALTAR, [-230, -260], [230, -260], [-330, -60], [330, -60], [0, -150], [-300, 150], [300, 150], [0, 60]];
  let best = cands[0];
  let bs = -Infinity;
  for (const p of cands) {
    const dh = Math.hypot(p[0] - h.x, p[1] - h.y);
    const de = Math.hypot(p[0] - e.x, p[1] - e.y);
    if (de < 30) continue;
    const sc = Math.min(dh, 360) - de * 0.25 + sim.rng.next() * 140;
    if (sc > bs) {
      bs = sc;
      best = p;
    }
  }
  s.tx = best[0];
  s.ty = best[1];
}

function glideTo(e: Enemy, x: number, y: number, speed: number, dt: number): boolean {
  const dx = x - e.x;
  const dy = y - e.y;
  const d = Math.hypot(dx, dy);
  const step = speed * dt;
  if (d <= step) {
    e.x = x;
    e.y = y;
    return true;
  }
  e.x += (dx / d) * step;
  e.y += (dy / d) * step;
  if (Math.abs(dx) > 2) e.face = dx > 0 ? 1 : -1;
  return false;
}

/** Fires a candle's Vesper ray: from the candle, through where Wick stands, until a pew or the wall. */
export function vesperRay(sim: Sim, e: Enemy): void {
  const h = sim.hero;
  const dx = h.x - e.x;
  const dy = h.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d;
  const uy = dy / d;
  // to the far wall
  const b = e.x * ux + e.y * uy;
  const cc = e.x * e.x + e.y * e.y - AB.arenaR * AB.arenaR;
  const toWall = -b + Math.sqrt(Math.max(0, b * b - cc));
  const len = Math.min(AB.rayLen, toWall);
  const x2 = e.x + ux * len;
  const y2 = e.y + uy * len;
  const f = pewCut(e.x, e.y, x2, y2);
  const dmg = Math.min(AB.rayMax, AB.rayDmg + AB.rayGrow * e.beat);
  sim.addHazard({ shape: 'line', x: e.x, y: e.y, x2: e.x + (x2 - e.x) * f, y2: e.y + (y2 - e.y) * f, r: AB.rayHalf, warn: AB.rayWarn, dmg, kind: HZ.ray });
  ev(sim, 'abHymn', e.x, e.y, e.x + (x2 - e.x) * f, e.y + (y2 - e.y) * f, e.beat);
}

/**
 * The seam a run of drops follows, as x, y pairs in the order they fall: from
 * beside her (x, y), bowing to one side, exactly onto (tx, ty), and on past it.
 */
export function dripSeam(x: number, y: number, tx: number, ty: number, side: number): number[] {
  const d = Math.hypot(tx - x, ty - y) || 1;
  const ux = (tx - x) / d;
  const uy = (ty - y) / d;
  // drops before the one on the target; from very far away the run starts part of the way
  const reach = Math.max(0, d - 62);
  const m = Math.min(AB.dripTo, Math.round(reach / AB.dripStep));
  const step = m > 0 ? Math.min(AB.dripStep + 6, reach / m) : AB.dripStep;
  const out: number[] = [];
  for (let k = -m; k <= AB.dripPast; k++) {
    const bow = m > 0 ? Math.sin((k / m) * Math.PI) * AB.dripBow * Math.min(1, m / 4) * side : 0;
    const px = tx + ux * k * step - uy * bow;
    const py = ty + uy * k * step + ux * bow;
    if (Math.hypot(px, py) > AB.arenaR - 24) {
      if (k > 0) break; // the wall ends it
      continue;
    }
    out.push(px, py);
  }
  return out;
}

const ATTACKS: BossAttack<AbbessS>[] = [
  {
    // Kindle the sisters: three candles catch at the chapel's sconces
    id: 'kindle',
    phases: [1],
    ready: (c) => candles(c.sim).length < AB.maxCandles,
    begin(c) {
      const { sim, s, e } = c;
      const live = candles(sim);
      const taken = new Set(live.map((x) => x.u));
      const free: number[] = [];
      for (let i = 0; i < SCONCES.length; i++) if (!taken.has(i)) free.push(i);
      const n = Math.min(AB.candlesPerKindle, AB.maxCandles - live.length, free.length);
      s.picks = [];
      // the first near Wick (one of the two closest free sconces), then each as far from the others as it can be
      if (n > 0) {
        const h = sim.hero;
        const order = free.map((i, k) => [Math.hypot(SCONCES[i][0] - h.x, SCONCES[i][1] - h.y), k]).sort((p, q) => p[0] - q[0]);
        const k = order[Math.min(order.length - 1, sim.rng.next() < 0.5 ? 0 : 1)][1];
        s.picks.push(free.splice(k, 1)[0]);
      }
      while (s.picks.length < n) {
        let bi = 0;
        let bd = -1;
        for (let k = 0; k < free.length; k++) {
          const [x, y] = SCONCES[free[k]];
          let md = Infinity;
          for (const p of s.picks) md = Math.min(md, Math.hypot(x - SCONCES[p][0], y - SCONCES[p][1]));
          md += sim.rng.next() * 120;
          if (md > bd) {
            bd = md;
            bi = k;
          }
        }
        s.picks.push(free.splice(bi, 1)[0]);
      }
      s.step = 0;
      pose(e, POSE.kindle);
      for (const p of s.picks) ev(sim, 'abKindle', e.x, e.y, SCONCES[p][0], SCONCES[p][1], AB.kindleLight);
    },
    tick(c, _dt, t) {
      const { sim, s } = c;
      if (s.step === 0 && t >= AB.kindleLight) {
        s.step = 1;
        for (const p of s.picks) {
          const [x, y] = SCONCES[p];
          const k = sim.spawnEnemy(CANDLE_KIND, x, y);
          k.u = p;
          k.t = 0;
          k.beat = 0;
          k.nosep = true;
          ev(sim, 'abLit', x, y, p);
        }
      }
      return t >= AB.kindleLight + 0.5;
    },
  },
  {
    // Wax drip: a run of drops from her sleeve to Wick and on past, one after another along a bowed seam
    id: 'drip',
    phases: [1],
    begin(c) {
      const { sim, e } = c;
      const h = sim.hero;
      const a = ARENAS.get(sim)!;
      const [lx, ly] = clampIn(h.x + a.hvx * 0.45, h.y + a.hvy * 0.45, AB.arenaR - 30);
      pose(e, POSE.drip);
      a.run = { pts: dripSeam(e.x, e.y, lx, ly, sim.rng.next() < 0.5 ? 1 : -1), t: 0, n: 0 };
      ev(sim, 'abDrip', e.x, e.y, lx, ly, a.run.pts.length / 2);
    },
    // she is done as soon as the whole seam is marked and well on its way (the last drops land as she rests)
    tick: (c, _dt, t) => t >= AB.dripWarn + 0.25 && t >= ((ARENAS.get(c.sim)!.run?.pts.length ?? 0) / 2 - 1) * AB.dripBeat + AB.dripWarn * 0.5,
  },
  {
    // Hot trail: she glides a marked path and leaves molten wax on it
    id: 'trail',
    phases: [1],
    begin(c) {
      const { sim, s, e } = c;
      const h = sim.hero;
      let ang = Math.atan2(h.y - e.y, h.x - e.x) + (sim.rng.next() - 0.5) * 0.3;
      let len = AB.trailLen;
      // keep the far end inside the chapel
      let qx = e.x + Math.cos(ang) * len;
      let qy = e.y + Math.sin(ang) * len;
      [qx, qy] = clampIn(qx, qy, AB.arenaR - 70);
      len = Math.hypot(qx - e.x, qy - e.y);
      if (len < 160) {
        // too close to a wall: run along it instead
        ang += Math.PI / 2;
        [qx, qy] = clampIn(e.x + Math.cos(ang) * AB.trailLen, e.y + Math.sin(ang) * AB.trailLen, AB.arenaR - 70);
      }
      pose(e, POSE.trail);
      e.ax = qx - e.x;
      e.ay = qy - e.y;
      s.px = e.x;
      s.py = e.y;
      s.qx = qx;
      s.qy = qy;
      s.step = 0;
      sim.addHazard({ shape: 'line', x: e.x, y: e.y, x2: qx, y2: qy, r: AB.trailHalf, warn: AB.trailWarn, dmg: AB.trailDmg, kind: HZ.trail });
      ev(sim, 'abTrail', e.x, e.y, qx, qy);
    },
    tick(c, _dt, t) {
      const { sim, s, e } = c;
      if (t < AB.trailWarn) return false;
      if (s.step === 0) {
        s.step = 1;
        ARENAS.get(sim)!.wax.push({ x1: s.px, y1: s.py, x2: s.qx, y2: s.qy, r: AB.trailHalf, t: 0, life: AB.waxLife });
        ev(sim, 'abGlide', s.px, s.py, s.qx, s.qy);
      }
      const q = Math.min(1, (t - AB.trailWarn) / AB.trailGlide);
      const ease = q * q * (3 - 2 * q);
      e.x = s.px + (s.qx - s.px) * ease;
      e.y = s.py + (s.qy - s.py) * ease;
      if (Math.abs(s.qx - s.px) > 2) e.face = s.qx > s.px ? 1 : -1;
      if (q >= 1) {
        pickWaypoint(c);
        return true;
      }
      return false;
    },
  },
  {
    // Snuff: with two or more candles lit, she drinks their light (and heals)
    id: 'snuff',
    phases: [1],
    ready: (c) => candles(c.sim).length >= 2,
    begin(c) {
      const { sim, e, s } = c;
      sim.addHazard({ shape: 'circle', x: e.x, y: e.y, r: AB.snuffR, warn: AB.snuffWarn, dmg: AB.snuffDmg, kind: HZ.snuff });
      s.step = 0;
      s.drank = 0;
      pose(e, POSE.snuff);
      ev(sim, 'abSnuff', e.x, e.y, AB.snuffR);
      for (const k of candles(sim)) ev(sim, 'abDrink', k.x, k.y, e.x, e.y);
    },
    tick(c, _dt, t) {
      const { sim, e, s } = c;
      if (s.step === 0 && t >= AB.snuffWarn) {
        s.step = 1;
        let n = 0;
        for (const k of candles(sim)) {
          k.dead = true;
          k.xp = 0;
          n++;
          ev(sim, 'abSnuffed', k.x, k.y, e.x, e.y);
        }
        s.drank = n;
        if (n > 0) {
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * AB.snuffHeal * n);
          ev(sim, 'abHeal', e.x, e.y, n);
        }
      }
      return t >= AB.snuffWarn + 0.5;
    },
  },
];

export const SPEC: BossSpec<AbbessS> = {
  kind: BOSS_KIND,
  intro: AB.intro,
  phases: [],
  rest: AB.rest,
  attacks: ATTACKS,
  rhythm: [['kindle', 'drip', 'trail', 'drip', 'snuff']],
  vary: 0.2,
  // at half health her vigil deepens: she kindles at once
  specials: [{ at: 0.5, id: 'kindle' }],
  onIntro(c) {
    if (c.e.state !== POSE.intro) pose(c.e, POSE.intro);
  },
  always(c, dt) {
    c.e.t += dt;
  },
  state: (_sim, e) => ({ tx: e.x, ty: e.y, pause: 0.6, step: 0, px: 0, py: 0, qx: 0, qy: 0, picks: [], drank: 0 }),
  idle(c, dt) {
    const { e, s } = c;
    if (e.state !== POSE.idle) pose(e, POSE.idle);
    if (s.pause > 0) {
      s.pause -= dt;
      return;
    }
    if (glideTo(e, s.tx, s.ty, AB.glide, dt)) {
      s.pause = 0.8;
      pickWaypoint(c);
    }
  },
};

// ------------------------------------------------------------------ arena

function inWaxAt(a: AbbessArena, x: number, y: number, pad: number): boolean {
  for (const w of a.wax) if (distToSegment(x, y, w.x1, w.y1, w.x2, w.y2) < w.r + pad) return true;
  return false;
}

export const ARENA: BossLevel<AbbessArena>['arena'] = {
  init(sim) {
    const a: AbbessArena = { wax: [], run: null, waxTick: 0, inWax: false, hvx: 0, hvy: 0, lx: sim.hero.x, ly: sim.hero.y };
    ARENAS.set(sim, a);
    return a;
  },
  moveHero(c: LevelCtx<AbbessArena>, mx, my, _ml, dt) {
    const sim = c.sim;
    const h = sim.hero;
    walkInArena(sim, AB.arenaR, mx, my, dt, c.a.inWax ? AB.waxSlow : 1);
    pushOutOfPews(h, HERO_R);
    return true;
  },
  late(c, dt) {
    const { sim, a } = c;
    const h = sim.hero;
    if (dt > 0) {
      const k = Math.min(1, dt * 8);
      a.hvx += ((h.x - a.lx) / dt - a.hvx) * k;
      a.hvy += ((h.y - a.ly) / dt - a.hvy) * k;
    }
    a.lx = h.x;
    a.ly = h.y;
    if (a.run) {
      const r = a.run;
      const total = r.pts.length / 2;
      while (r.n < total && r.t >= r.n * AB.dripBeat - 1e-6) {
        const k = r.n++;
        sim.addHazard({ shape: 'circle', x: r.pts[k * 2], y: r.pts[k * 2 + 1], r: AB.dripR, warn: AB.dripWarn, dmg: AB.dripDmg, kind: HZ.drip });
      }
      r.t += dt;
      if (r.t > (total - 1) * AB.dripBeat + AB.dripWarn + 0.1) a.run = null;
    }
    for (let i = a.wax.length - 1; i >= 0; i--) {
      a.wax[i].t += dt;
      if (a.wax[i].t >= a.wax[i].life) a.wax.splice(i, 1);
    }
    a.inWax = inWaxAt(a, h.x, h.y, HERO_R * 0.6);
    if (a.inWax) {
      a.waxTick += dt;
      if (a.waxTick >= 0.5) {
        a.waxTick -= 0.5;
        sim.hurtHero(AB.waxDps * 0.5, h.x, h.y, WAX_SRC);
      }
    } else a.waxTick = 0.25; // the first burn comes a quarter second after stepping in
  },
  behaveHelper(c, e, dt, _dx, _dy, _d, frozen) {
    const sim = c.sim;
    e.nosep = true;
    e.kx = 0;
    e.ky = 0;
    const sc = SCONCES[e.u];
    if (sc) {
      e.x = sc[0];
      e.y = sc[1];
    }
    const before = e.t;
    if (!frozen) e.t += dt;
    // for the eye and ear only: two seconds of the hymn are left
    if (before < AB.hymn - 2 && e.t >= AB.hymn - 2) ev(sim, 'abLast', e.x, e.y);
    if (e.t >= AB.hymn) {
      e.t -= AB.hymn;
      vesperRay(sim, e);
      e.beat++;
    }
    return 0;
  },
  onDefeat(c) {
    c.a.run = null;
    c.a.wax.length = 0;
  },
  botScore(c, px, py) {
    const { sim, a } = c;
    let sc = 0;
    if (inPew(px, py, HERO_R + 6)) sc -= 300;
    if (inWaxAt(a, px, py, 16)) sc -= 55;
    // target priority: the candle nearest the end of its hymn is the one to go and put out
    let best: Enemy | null = null;
    let bw = -1;
    for (const k of candles(sim)) {
      const w = 0.5 + k.t / AB.hymn - Math.hypot(k.x - sim.hero.x, k.y - sim.hero.y) / 1200;
      if (w > bw) {
        bw = w;
        best = k;
      }
    }
    if (best) {
      const d = Math.hypot(best.x - px, best.y - py);
      sc -= Math.max(0, d - 70) * 0.3;
    }
    return sc;
  },
};

/** For tests: is (x, y) inside molten wax? */
export function waxAt(sim: Sim, x: number, y: number, pad = 0): boolean {
  const a = ARENAS.get(sim);
  return !!a && inWaxAt(a, x, y, pad);
}

export { ATTACKS };

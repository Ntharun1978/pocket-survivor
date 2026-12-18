// Level 3 - Sexton Marrowbell in the Belled Yard: the simulation half.
//
// Core idea: hazards placed now that go off later, in an order you must read.
// He sows hand-bells into the soil; each has a fuse (1.6 / 2.4 / 3.2 s, the
// bigger the bell the longer the fuse) and rings a circle when it runs out.
// His toll snaps every waiting fuse down to 1.0 s. Four iron lamp-posts stand
// in the yard: stand beside an unlit one for a second and it lights, and for
// 12 s every bell within 140 of it is silenced (it still rings, muffled and
// harmless).
import type { BossAttack, BossCtx, BossSpec } from '../../../../sim/bossfw';
import { hold, moveToward } from '../../../../sim/enemies';
import type { EnemyDef } from '../../../../sim/mode';
import { HERO_R, type Sim } from '../../../../sim/sim';
import type { Enemy, Hazard } from '../../../../sim/types';
import type { LevelCtx } from '../../contract';

// ------------------------------------------------------------------ numbers

export const SX = {
  arenaR: 600,
  hp: 4200,
  speed: 52,
  contact: 10,
  bodyR: 30,
  intro: 3.0,
  // bells
  bellR: 70,
  fuses: [1.6, 2.4, 3.2] as const,
  bellDmg: 20,
  crossArm: 135,
  pentaR: 112,
  sowWind: 0.35,
  sowGap: 0.16,
  sowEnd: 1.2,
  /** He hurries on after sowing (a short rest, so a toll can catch the fuses). */
  sowRest: [0.35, 0.6] as const,
  // toll
  tollWind: 0.6,
  tollFuse: 1.0,
  tollEnd: 1.5,
  // shovel
  shovelR: 60,
  shovelWarn: 1.0,
  shovelDmg: 16,
  shovelLead: 1.0,
  shovelAt: [0.45, 1.05, 1.65] as const,
  shovelEnd: 1.9,
  // grave rise
  moundR: 56,
  moundWarn: 0.9,
  moundGap: 0.25,
  moundStep: 100,
  moundDmg: 18,
  riseWind: 0.35,
  riseEnd: 1.6,
  // lamp-posts
  postRing: 330,
  postReach: 52,
  postCharge: 1.0,
  postLit: 12,
  hushR: 140,
};

/** Hazard kinds (level 3 owns 300..399). */
export const HZ = {
  bellS: 301,
  bellM: 302,
  bellL: 303,
  shovel: 310,
  mound: 320,
} as const;

export const isBell = (k: number): boolean => k >= HZ.bellS && k <= HZ.bellL;
export const bellKind = (fuse: number): number => (fuse < 2 ? HZ.bellS : fuse < 3 ? HZ.bellM : HZ.bellL);

/** Attack ids. */
export const AT = { sow: 'sow', shovel: 'shovel', toll: 'toll', rise: 'rise' } as const;

// ------------------------------------------------------------------- arena

export interface Post {
  x: number;
  y: number;
  /** Seconds it stays lit (0 = dark). */
  lit: number;
  /** Seconds the hero has stood beside it while dark (lights at 1). */
  charge: number;
}

/** A bell silenced by a lit post: it rings when its fuse runs out, harmlessly. */
export interface Dud {
  id: number;
  x: number;
  y: number;
  kind: number;
  t: number;
  warn: number;
}

export interface SextonArena {
  posts: Post[];
  /** Grave spots he walks between (headstones stand just north of each). */
  graves: [number, number][];
  /** Where he climbs out at the start. */
  openGrave: [number, number];
  duds: Dud[];
  /** Original fuse of every bell still in the ground, by hazard id. */
  fuse0: Map<number, number>;
  /** Fight time of the last toll (the view snaps the fuse rings). */
  tollT: number;
  /** Fight time of the phase change. */
  wakeT: number;
  /** Hero velocity estimate (the shovel leads him). */
  hvx: number;
  hvy: number;
  px: number;
  py: number;
  /** Fight clock (copied from the level ctx). */
  t: number;
  /** The brain's mode and seconds in it (the view animates from these). */
  bmode: string;
  bt: number;
  /** Where he fell and the bells that rang for him. */
  defeat: { x: number; y: number; t: number; bells: [number, number, number][] } | null;
}

const ARENAS = new WeakMap<Sim, SextonArena>();
export const arenaOf = (sim: Sim): SextonArena | undefined => ARENAS.get(sim);

export function initArena(sim: Sim): SextonArena {
  const posts: Post[] = [];
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    posts.push({ x: Math.round(Math.cos(a) * SX.postRing), y: Math.round(Math.sin(a) * SX.postRing), lit: 0, charge: 0 });
  }
  // two loose rings of graves, fixed (the yard is always laid out the same)
  const graves: [number, number][] = [];
  for (let k = 0; k < 6; k++) {
    const a = -Math.PI / 2 + (k * Math.PI * 2) / 6 + Math.PI / 6;
    graves.push([Math.round(Math.cos(a) * 190), Math.round(Math.sin(a) * 190)]);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI * 2) / 8;
    graves.push([Math.round(Math.cos(a) * 430), Math.round(Math.sin(a) * 430)]);
  }
  const a: SextonArena = {
    posts,
    graves,
    openGrave: [0, -SX.arenaR * 0.35],
    duds: [],
    fuse0: new Map(),
    tollT: -99,
    wakeT: -99,
    hvx: 0,
    hvy: 0,
    px: sim.hero.x,
    py: sim.hero.y,
    t: 0,
    bmode: 'intro',
    bt: 0,
    defeat: null,
  };
  ARENAS.set(sim, a);
  return a;
}

/** A mode event the view and the audio of this level listen for. */
export function sev(sim: Sim, k: string, x: number, y: number, a = 0, b = 0, c = 0): void {
  sim.emit({ t: 'm', k, x, y, a, b, c, s: 'sexton' });
}

function lit(a: SextonArena, x: number, y: number): Post | null {
  for (const p of a.posts) if (p.lit > 0 && Math.hypot(p.x - x, p.y - y) <= SX.hushR) return p;
  return null;
}

/** Arena rules each tick: lamp-posts, silenced bells, the hero's pace. */
export function arenaLate(c: LevelCtx<SextonArena>, dt: number): void {
  const { sim, a } = c;
  a.t = c.t;
  const h = sim.hero;
  if (dt > 0) {
    const vx = (h.x - a.px) / dt;
    const vy = (h.y - a.py) / dt;
    const k = Math.min(1, dt * 8);
    a.hvx += (vx - a.hvx) * k;
    a.hvy += (vy - a.hvy) * k;
  }
  a.px = h.x;
  a.py = h.y;
  if (a.defeat) return;

  for (const p of a.posts) {
    if (p.lit > 0) {
      p.lit -= dt;
      if (p.lit <= 0) {
        p.lit = 0;
        sev(sim, 'sx_postout', p.x, p.y);
      }
      continue;
    }
    if (Math.hypot(h.x - p.x, h.y - p.y) <= SX.postReach) {
      p.charge += dt;
      if (p.charge >= SX.postCharge) {
        p.charge = 0;
        p.lit = SX.postLit;
        sev(sim, 'sx_postlit', p.x, p.y);
      }
    } else p.charge = Math.max(0, p.charge - dt * 2);
  }

  // fuses tick audibly in their last second (cosmetic events only)
  const hs = sim.hazards;
  for (const z of hs) {
    if (!isBell(z.kind)) continue;
    const rem = z.warn - z.t;
    for (const mark of [1, 0.5]) if (rem <= mark && rem + dt > mark) sev(sim, 'sx_tick', z.x, z.y, mark);
  }
  // a lit post hushes every waiting bell near it
  for (let i = hs.length - 1; i >= 0; i--) {
    const z = hs[i];
    if (!isBell(z.kind) || z.t >= z.warn) continue;
    if (!lit(a, z.x, z.y)) continue;
    a.duds.push({ id: z.id, x: z.x, y: z.y, kind: z.kind, t: z.t, warn: z.warn });
    sev(sim, 'sx_hush', z.x, z.y, z.kind);
    hs[i] = hs[hs.length - 1];
    hs.pop();
  }
  for (let i = a.duds.length - 1; i >= 0; i--) {
    const d = a.duds[i];
    d.t += dt;
    if (d.t >= d.warn) {
      sev(sim, 'sx_dud', d.x, d.y, d.kind);
      a.fuse0.delete(d.id);
      a.duds.splice(i, 1);
    }
  }
  // forget the fuses of bells that have rung
  if (a.fuse0.size > 0) {
    for (const id of a.fuse0.keys()) {
      if (!hs.some((z) => z.id === id) && !a.duds.some((d) => d.id === id)) a.fuse0.delete(id);
    }
  }
}

/** Extra score for the automated players: light dark posts, shelter by lit ones. */
export function arenaBotScore(c: LevelCtx<SextonArena>, px: number, py: number): number {
  const { a, sim } = c;
  if (!c.boss) return 0;
  let s = 0;
  // the shared bot does not know where the yard ends: a spot past the wall is
  // where it would be stuck, not where it would be safe
  const rd = Math.hypot(px, py);
  if (rd > SX.arenaR - 70) s -= (rd - (SX.arenaR - 70)) * 4;
  // the shared bot reads marks by depth; this one also reads the clock on them
  for (const z of sim.hazards) {
    if (z.dmg <= 0 || z.kind < 300 || z.kind >= 400) continue;
    const rem = z.warn - z.t;
    const d = Math.hypot(px - z.x, py - z.y) - (z.r + HERO_R * 0.6 + 12);
    if (d < 0) s -= (rem < 0.6 ? 300 : rem < 1.2 ? 110 : 30) * Math.min(1, 0.35 - d / 40);
  }
  const bells = sim.hazards.some((z) => isBell(z.kind));
  for (const p of a.posts) {
    const d = Math.hypot(px - p.x, py - p.y);
    if (p.lit <= 0) {
      if (d < SX.postReach - 6) s += 7 + p.charge * 6;
      else if (bells && d < 220) s += (220 - d) * 0.02;
    } else if (d < SX.hushR - 20) s += 3;
  }
  return s;
}

// -------------------------------------------------------------------- boss

interface SxS {
  a: SextonArena;
  /** Grave he is walking to. */
  tx: number;
  ty: number;
  pause: number;
  /** Planned bell spots for the sow in progress: x, y, fuse. */
  plan: [number, number, number][];
  done: number;
  dx: number;
  dy: number;
  hx: number;
  hy: number;
}

type C = BossCtx<SxS>;

/** Animation state the view reads from `e.state` (time in it: brain.t). */
export const ST = { idle: 0, sow: 1, shovel: 2, toll: 3, rise: 4, intro: 9 } as const;

function clampIn(x: number, y: number, lim: number): [number, number] {
  const d = Math.hypot(x, y);
  return d > lim ? [(x / d) * lim, (y / d) * lim] : [x, y];
}

function pickGrave(c: C): void {
  const { sim, s, e } = c;
  const h = sim.hero;
  const ok: [number, number][] = [];
  for (const g of s.a.graves) {
    const dh = Math.hypot(g[0] - h.x, g[1] - h.y);
    const de = Math.hypot(g[0] - e.x, g[1] - e.y);
    if (dh > 170 && dh < 400 && de > 60) ok.push(g);
  }
  const g = ok.length ? ok[sim.rng.int(ok.length)] : s.a.graves[sim.rng.int(s.a.graves.length)];
  s.tx = g[0];
  s.ty = g[1] + 26;
}

function bellSpots(c: C): [number, number, number][] {
  const { sim, s } = c;
  const h = sim.hero;
  const [F1, F2, F3] = SX.fuses;
  const lead = 0.5;
  const pent = sim.rng.next() < 0.3;
  const reach = pent ? SX.pentaR : SX.crossArm;
  const [cx, cy] = clampIn(h.x + s.a.hvx * lead, h.y + s.a.hvy * lead, SX.arenaR - reach - 60);
  const a0 = sim.rng.angle();
  const out: [number, number, number][] = [];
  if (pent) {
    // a ring of five around him: the middle is safe, if he reads it
    const f = [F1, F3, F2, F3, F2];
    for (let k = 0; k < 5; k++) {
      const a = a0 + (k * Math.PI * 2) / 5;
      out.push([cx + Math.cos(a) * reach, cy + Math.sin(a) * reach, f[k]]);
    }
  } else {
    // a cross: the middle rings first, then one pair, then the other
    out.push([cx, cy, F1]);
    const f = [F2, F3, F2, F3];
    for (let k = 0; k < 4; k++) {
      const a = a0 + (k * Math.PI) / 2;
      out.push([cx + Math.cos(a) * reach, cy + Math.sin(a) * reach, f[k]]);
    }
  }
  return out;
}

function hazAt(sim: Sim, p: Partial<Hazard> & { shape: Hazard['shape']; x: number; y: number; r: number; warn: number; dmg: number }): Hazard {
  return sim.addHazard(p);
}

const ATTACKS: BossAttack<SxS>[] = [
  {
    // Sow bells: five bells thrown into the soil, each with its own fuse
    id: AT.sow,
    phases: [1, 2],
    begin(c) {
      c.e.state = ST.sow;
      c.s.plan = bellSpots(c);
      c.s.done = 0;
      sev(c.sim, 'sx_sowwind', c.e.x, c.e.y);
    },
    tick(c, dt, t) {
      const { sim, e, s } = c;
      hold(e, dt);
      while (s.done < s.plan.length && t >= SX.sowWind + s.done * SX.sowGap) {
        const [x, y, fuse] = s.plan[s.done++];
        const hx = e.x + e.face * 16;
        const hy = e.y - 44;
        const z = hazAt(sim, { shape: 'circle', x, y, r: SX.bellR, warn: fuse, dmg: SX.bellDmg, kind: bellKind(fuse), x2: hx, y2: hy });
        s.a.fuse0.set(z.id, fuse);
        e.face = x >= e.x ? 1 : -1;
        sev(sim, 'sx_sow', x, y, fuse, hx, hy);
      }
      if (t >= SX.sowEnd) {
        const [lo, hi] = SX.sowRest;
        c.brain.interrupt(lo + sim.rng.next() * (hi - lo));
      }
      return false;
    },
  },
  {
    // Shovel toss: three lobs of grave-dirt, each where he will be in a second
    id: AT.shovel,
    phases: [1, 2],
    begin(c) {
      c.e.state = ST.shovel;
      c.s.done = 0;
      sev(c.sim, 'sx_dig', c.e.x, c.e.y);
    },
    tick(c, dt, t) {
      const { sim, e, s } = c;
      hold(e, dt);
      const h = sim.hero;
      e.face = h.x >= e.x ? 1 : -1;
      while (s.done < SX.shovelAt.length && t >= SX.shovelAt[s.done]) {
        s.done++;
        const [x, y] = clampIn(h.x + s.a.hvx * SX.shovelLead, h.y + s.a.hvy * SX.shovelLead, SX.arenaR - 30);
        const ox = e.x + e.face * 22;
        const oy = e.y - 30;
        hazAt(sim, { shape: 'circle', x, y, r: SX.shovelR, warn: SX.shovelWarn, dmg: SX.shovelDmg, kind: HZ.shovel, x2: ox, y2: oy });
        sev(sim, 'sx_shovel', x, y, 0, ox, oy);
      }
      return t >= SX.shovelEnd;
    },
  },
  {
    // Toll: the hand-bell rings and every waiting fuse snaps to one second
    id: AT.toll,
    phases: [1, 2],
    ready(c) {
      const min = SX.tollFuse + SX.tollWind + 0.15;
      return c.sim.hazards.some((z) => isBell(z.kind) && z.warn - z.t > min) || c.s.a.duds.some((d) => d.warn - d.t > min);
    },
    begin(c) {
      c.e.state = ST.toll;
      c.s.done = 0;
      sev(c.sim, 'sx_tollwind', c.e.x, c.e.y);
    },
    tick(c, dt, t) {
      const { sim, e, s } = c;
      hold(e, dt);
      if (s.done === 0 && t >= SX.tollWind) {
        s.done = 1;
        let n = 0;
        for (const z of sim.hazards) {
          if (isBell(z.kind) && z.warn - z.t > SX.tollFuse) {
            z.warn = z.t + SX.tollFuse;
            n++;
          }
        }
        for (const d of s.a.duds) if (d.warn - d.t > SX.tollFuse) d.warn = d.t + SX.tollFuse;
        s.a.tollT = s.a.t;
        sev(sim, 'sx_toll', e.x, e.y, n);
      }
      return t >= SX.tollEnd;
    },
  },
  {
    // Grave rise: three mounds burst one after another on a line toward him
    id: AT.rise,
    phases: [2],
    begin(c) {
      const { sim, e, s } = c;
      e.state = ST.rise;
      s.done = 0;
      const h = sim.hero;
      const dx = h.x - e.x;
      const dy = h.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      s.dx = dx / d;
      s.dy = dy / d;
      s.hx = h.x;
      s.hy = h.y;
      e.face = dx >= 0 ? 1 : -1;
      sev(sim, 'sx_risewind', e.x, e.y);
    },
    tick(c, dt, t) {
      const { sim, e, s } = c;
      hold(e, dt);
      while (s.done < 3 && t >= SX.riseWind + s.done * SX.moundGap) {
        // the line runs up to him and one grave past him
        const off = (s.done - 1) * SX.moundStep;
        const [x, y] = clampIn(s.hx + s.dx * off, s.hy + s.dy * off, SX.arenaR - 30);
        hazAt(sim, { shape: 'circle', x, y, r: SX.moundR, warn: SX.moundWarn, dmg: SX.moundDmg, kind: HZ.mound, x2: e.x, y2: e.y });
        sev(sim, 'sx_mound', x, y, s.done);
        s.done++;
      }
      return t >= SX.riseEnd;
    },
  },
];

export const SEXTON_DEF: EnemyDef = {
  kind: 'sexton',
  name: 'Sexton Marrowbell',
  hp: SX.hp,
  speed: SX.speed,
  dmg: SX.contact,
  r: SX.bodyR,
  xp: 0,
  mass: 10,
  boss: true,
};

export const SEXTON_SPEC: BossSpec<SxS> = {
  kind: 'sexton',
  intro: SX.intro,
  phases: [0.5],
  rest: [1.3, 1.9],
  attacks: ATTACKS,
  rhythm: [
    [AT.sow, AT.shovel, AT.sow, AT.toll],
    [AT.sow, AT.rise, AT.shovel, AT.sow, AT.toll, AT.rise],
  ],
  vary: 0.2,
  state(sim: Sim, e: Enemy): SxS {
    const a = ARENAS.get(sim) ?? initArena(sim);
    e.state = ST.intro;
    return { a, tx: e.x, ty: e.y, pause: 0.6, plan: [], done: 0, dx: 0, dy: 1, hx: 0, hy: 0 };
  },
  onIntro(c, dt, t) {
    hold(c.e, dt);
    if (t < dt * 1.5) sev(c.sim, 'sx_enter', c.e.x, c.e.y);
  },
  idle(c, dt) {
    const { e, s } = c;
    e.state = ST.idle;
    if (s.pause > 0) {
      s.pause -= dt;
      hold(e, dt);
      return;
    }
    if (Math.hypot(s.tx - e.x, s.ty - e.y) < 8) {
      s.pause = 0.5;
      pickGrave(c);
      return;
    }
    moveToward(e, s.tx, s.ty, SX.speed, dt);
  },
  always(c) {
    c.s.a.bmode = c.brain.mode;
    c.s.a.bt = c.brain.t;
  },
  onPhase(c, phase) {
    if (phase === 2) {
      c.s.a.wakeT = c.s.a.t;
      sev(c.sim, 'sx_wake', c.e.x, c.e.y);
    }
  },
};

/** Collision radius used by the engine (exported for the tests). */
export const HIT_R = HERO_R * 0.6;

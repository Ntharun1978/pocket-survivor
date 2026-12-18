// Level 6 — Grist, the Ash-Miller, on the Millstone.
//
// The core idea: the ground itself moves. The whole arena is a millstone that
// turns (and carries Wick); everything drawn on the stone (grooves, chalked
// sack marks, flour clouds) turns with it; only the hopper chute is fixed in
// the world. Phase 2 adds the lever (the stone reverses) and the split (inner
// disc and outer ring turn opposite ways; crossing the seam throws you).
//
// Everything here is simulation and deterministic (sim.rng only).
import type { BossAttack, BossCtx, BossSpec } from '../../../../sim/bossfw';
import { moveToward } from '../../../../sim/enemies';
import type { EnemyDef } from '../../../../sim/mode';
import { HERO_R, distToSegment, type Sim } from '../../../../sim/sim';
import type { Enemy, Hazard } from '../../../../sim/types';
import type { LevelCtx } from '../../contract';

/** Every number of the fight in one place (tests and the view read it too). */
export const G = {
  R: 600,
  /** The floor's turn rate, radians per second. */
  W: 0.22,
  /** How fast the turn rate can change (reversal, split), rad/s². */
  ACC: 0.9,
  /** Inner disc / outer ring boundary during a split. */
  SEAM: 220,
  /** Where Grist stands and where the hopper sits (north rim). */
  HOPPER_R: 548,
  /** The chute lane: from the hopper's mouth toward the centre, half-width. */
  CHUTE_R0: 586,
  CHUTE_R1: 95,
  CHUTE_W: 52,
  CHUTE_WARN: 1.2,
  CHUTE_DMG: 20,
  BURN: 3.0,
  BURN_DMG: 10,
  BURN_GAP: 0.7,
  /** Grooves: carved radial furrows (six, 60° apart); three flare at once. */
  GROOVE_W: 22,
  GROOVE_WARN: 1.2,
  GROOVE_DMG: 22,
  /** Flour sack. */
  SACK_R: 70,
  SACK_WARN: 1.0,
  SACK_DMG: 18,
  SACK_RELEASE: 0.35,
  CLOUD_R: 74,
  CLOUD_T: 2.0,
  CLOUD_DMG: 8,
  CLOUD_GAP: 0.7,
  /** Lever: announced, then the stone turns the other way. */
  LEVER_WARN: 1.5,
  /** Split: seam marked, then 8 s of opposite turning. */
  SPLIT_WARN: 1.2,
  SPLIT_T: 8,
  /** Speed of the seam throw (decays quickly: about 55 px). */
  THROW_V: 380,
  THROW_DECAY: 7,
  /** Grist walks the rim in phase 2 (rad/s). */
  WALK: 0.13,
  HP: 16000,
  INTRO: 3.2,
};

export const HZ = {
  chute: 601,
  groove: 602,
  sack: 603,
  /** Lingering damage (not engine hazards): named so damage taken can be told apart. */
  burn: 604,
  cloud: 605,
};

export const GRIST_ENEMY: EnemyDef = {
  kind: 'grist',
  name: 'Grist',
  hp: G.HP,
  speed: 60,
  dmg: 10,
  r: 40,
  xp: 0,
  mass: 99,
  boss: true,
};

export interface Cloud {
  id: number;
  x: number;
  y: number;
  r: number;
  t: number;
  dur: number;
  cd: number;
}

export interface Rider {
  z: Hazard;
  /** 0 = inner disc, 1 = outer ring. */
  ring: number;
}

export interface GristArena {
  /** Current turn rates of the inner disc and the outer ring (rad/s, + = clockwise on screen). */
  wIn: number;
  wOut: number;
  /** Turn direction of the outer ring (+1 / -1). */
  dir: number;
  /** Accumulated angles (the view rotates the stone by them). */
  angIn: number;
  angOut: number;
  /** Seconds left of the lever's announcement (arrows show the new way). */
  leverT: number;
  /** Seconds left of the seam warning before a split. */
  splitWarn: number;
  /** Seconds left of the split. */
  splitT: number;
  /** Seconds the chute still burns. */
  burnT: number;
  burnCd: number;
  chute: Hazard | null;
  clouds: Cloud[];
  riders: Rider[];
  /** Hero's ring last tick (0 inner, 1 outer). */
  side: number;
  /** Seam-throw velocity. */
  kx: number;
  ky: number;
  throws: number;
  /** The stone grinds to a halt (boss down). */
  halting: boolean;
  /** Distance the floor has carried the hero (tests). */
  carried: number;
  /** The boss's own state while it lives (the view reads poses from it). */
  gs: GristS | null;
}

const ARENAS = new WeakMap<Sim, GristArena>();
export const arenaOf = (sim: Sim): GristArena | undefined => ARENAS.get(sim);

export function ev(sim: Sim, k: string, x: number, y: number, a = 0, b = 0, c = 0, s = ''): void {
  sim.emit({ t: 'm', k, x, y, a, b, c, s });
}

/** Which ring a point is on (0 inner disc, 1 outer ring). */
export const ringOf = (x: number, y: number): number => (Math.hypot(x, y) < G.SEAM ? 0 : 1);

/** The floor's velocity under a point. */
export function floorVel(a: GristArena, x: number, y: number): [number, number] {
  const w = ringOf(x, y) === 0 ? a.wIn : a.wOut;
  return [-w * y, w * x];
}

function rot(x: number, y: number, d: number): [number, number] {
  const c = Math.cos(d);
  const s = Math.sin(d);
  return [x * c - y * s, x * s + y * c];
}

export function initArena(sim: Sim): GristArena {
  const a: GristArena = {
    wIn: 0,
    wOut: 0,
    dir: 1,
    angIn: 0,
    angOut: 0,
    leverT: 0,
    splitWarn: 0,
    splitT: 0,
    burnT: 0,
    burnCd: 0,
    chute: null,
    clouds: [],
    riders: [],
    side: 1,
    kx: 0,
    ky: 0,
    throws: 0,
    halting: false,
    carried: 0,
    gs: null,
  };
  ARENAS.set(sim, a);
  return a;
}

/** The hero walks on a turning floor: own walk + the floor's carry + any seam throw. */
export function moveHero(c: LevelCtx<GristArena>, mx: number, my: number, _ml: number, dt: number): boolean {
  const { sim, a } = c;
  const h = sim.hero;
  const [fx, fy] = floorVel(a, h.x, h.y);
  h.x += (mx * h.speed + fx + a.kx) * dt;
  h.y += (my * h.speed + fy + a.ky) * dt;
  a.carried += Math.hypot(fx, fy) * dt;
  const k = Math.exp(-G.THROW_DECAY * dt);
  a.kx *= k;
  a.ky *= k;
  if (mx !== 0 || my !== 0) {
    h.aimX = mx;
    h.aimY = my;
    if (Math.abs(mx) > 0.1) h.face = mx > 0 ? 1 : -1;
  }
  const d = Math.hypot(h.x, h.y);
  const lim = G.R - HERO_R;
  if (d > lim) {
    h.x *= lim / d;
    h.y *= lim / d;
  }
  // crossing the seam while the two halves turn against each other throws you
  const side = ringOf(h.x, h.y);
  if (side !== a.side) {
    a.side = side;
    if (a.splitT > 0) {
      const w = side === 0 ? a.wIn : a.wOut;
      const r = Math.hypot(h.x, h.y) || 1;
      const ux = h.x / r;
      const uy = h.y / r;
      // along the way the ring you landed on runs, and a little onward
      const tx = -uy * Math.sign(w || 1);
      const ty = ux * Math.sign(w || 1);
      const out = side === 1 ? 1 : -1;
      const vx = tx * 0.8 + ux * out * 0.6;
      const vy = ty * 0.8 + uy * out * 0.6;
      const vl = Math.hypot(vx, vy) || 1;
      a.kx = (vx / vl) * G.THROW_V;
      a.ky = (vy / vl) * G.THROW_V;
      a.throws++;
      ev(sim, 'grist_throw', h.x, h.y, Math.atan2(vy, vx));
    }
  }
  return true;
}

/** Puts a mark on the stone: it turns with the ring it was drawn on. */
function ride(a: GristArena, z: Hazard, ring?: number): void {
  a.riders.push({ z, ring: ring ?? ringOf(z.x, z.y) });
}

export function lateArena(c: LevelCtx<GristArena>, dt: number): void {
  const { sim, a } = c;
  const h = sim.hero;
  // the turn rates follow the lever, the split and the boss's fate
  const intro = !c.brain || c.brain.mode === 'intro';
  const base = a.halting || intro ? 0 : a.dir * G.W;
  const tOut = base;
  const tIn = a.splitT > 0 ? -base : base;
  const step = G.ACC * dt * (a.halting ? 0.1 : 1);
  a.wOut += Math.max(-step, Math.min(step, tOut - a.wOut));
  a.wIn += Math.max(-step, Math.min(step, tIn - a.wIn));
  const dIn = a.wIn * dt;
  const dOut = a.wOut * dt;
  a.angIn += dIn;
  a.angOut += dOut;

  if (a.leverT > 0) a.leverT -= dt;
  if (a.splitWarn > 0) {
    a.splitWarn -= dt;
    if (a.splitWarn <= 0) {
      a.splitWarn = 0;
      a.splitT = G.SPLIT_T;
      ev(sim, 'grist_split', 0, 0, a.dir);
    }
  } else if (a.splitT > 0) {
    a.splitT -= dt;
    if (a.splitT <= 0) {
      a.splitT = 0;
      ev(sim, 'grist_splitEnd', 0, 0);
    }
  }

  // marks on the stone turn with it; the ones landing this step leave something behind
  for (let i = a.riders.length - 1; i >= 0; i--) {
    const rd = a.riders[i];
    const z = rd.z;
    if (z.t >= z.warn || sim.hazards.indexOf(z) < 0) {
      a.riders.splice(i, 1);
      continue;
    }
    const d = rd.ring === 0 ? dIn : dOut;
    [z.x, z.y] = rot(z.x, z.y, d);
    if (z.shape === 'line') [z.x2, z.y2] = rot(z.x2, z.y2, d);
    if (z.t + dt >= z.warn && z.kind === HZ.sack) {
      a.clouds.push({ id: sim.id(), x: z.x, y: z.y, r: G.CLOUD_R, t: 0, dur: G.CLOUD_T, cd: 0.5 });
      ev(sim, 'grist_cloud', z.x, z.y, G.CLOUD_R);
    }
  }
  // the chute: the mark lands, then the lane burns for a while
  if (a.chute) {
    const z = a.chute;
    if (z.t + dt >= z.warn) {
      a.burnT = G.BURN;
      a.burnCd = 0.5;
      a.chute = null;
      ev(sim, 'grist_burn', z.x, z.y, G.BURN);
    } else if (sim.hazards.indexOf(z) < 0) a.chute = null;
  }
  if (a.burnT > 0) {
    a.burnT -= dt;
    if (a.burnCd > 0) a.burnCd -= dt;
    if (a.burnCd <= 0 && inChute(h.x, h.y, HERO_R * 0.6)) {
      if (sim.hurtHero(G.BURN_DMG, h.x, h.y, 'hz' + HZ.burn)) a.burnCd = G.BURN_GAP;
    }
  }
  // choking clouds ride the floor
  for (let i = a.clouds.length - 1; i >= 0; i--) {
    const cl = a.clouds[i];
    cl.t += dt;
    if (cl.t >= cl.dur) {
      a.clouds.splice(i, 1);
      continue;
    }
    [cl.x, cl.y] = rot(cl.x, cl.y, ringOf(cl.x, cl.y) === 0 ? dIn : dOut);
    if (cl.cd > 0) cl.cd -= dt;
    if (cl.cd <= 0 && Math.hypot(h.x - cl.x, h.y - cl.y) < cl.r + HERO_R * 0.6) {
      if (sim.hurtHero(G.CLOUD_DMG, h.x, h.y, 'hz' + HZ.cloud)) cl.cd = G.CLOUD_GAP;
    }
  }
}

/** Is a point (plus a margin) inside the chute lane? */
export function inChute(x: number, y: number, margin: number): boolean {
  return distToSegment(x, y, 0, -G.CHUTE_R0, 0, -G.CHUTE_R1) < G.CHUTE_W + margin;
}

export function onDefeat(c: LevelCtx<GristArena>): void {
  const a = c.a;
  a.halting = true;
  a.splitT = 0;
  a.splitWarn = 0;
  a.leverT = 0;
  a.burnT = 0;
  a.clouds.length = 0;
  a.riders.length = 0;
  a.chute = null;
  a.gs = null;
}

/** For the automated player: lingering danger the engine does not know about. */
export function botScore(c: LevelCtx<GristArena>, px: number, py: number): number {
  const a = c.a;
  let s = 0;
  if (a.burnT > 0.15 && inChute(px, py, 26)) s -= 140;
  for (const cl of a.clouds) {
    const d = Math.hypot(px - cl.x, py - cl.y);
    if (d < cl.r + 30) s -= 90 + (cl.r + 30 - d);
  }
  // the seam during a split: crossing is not harmful, but the throw is a loss of control
  if (a.splitT > 0 || a.splitWarn > 0) {
    const d = Math.abs(Math.hypot(px, py) - G.SEAM);
    if (d < 30) s -= 20;
  }
  // the stone carries you: being near the rim against the turn is hard work
  const r = Math.hypot(px, py);
  if (r > G.R - 60) s -= (r - (G.R - 60)) * 0.4;
  return s;
}

// ---------------------------------------------------------------- the boss

export type Pose = 'idle' | 'walk' | 'pour' | 'stomp' | 'throw' | 'lever' | 'split' | 'roar';

export interface GristS {
  a: GristArena;
  /** Angle of Grist's spot on the rim (north = -π/2). */
  rim: number;
  walkDir: number;
  /** Which three of the six furrows flare next (0 or 1). */
  grooveSet: number;
  /** What the view should show, and since when. */
  pose: Pose;
  poseT: number;
  thrown: boolean;
  /** Last sack target (the view throws the sack at it). */
  tx: number;
  ty: number;
  levered: boolean;
  /** Mirror of the brain for the view: mode, seconds in it, phase, attack in progress. */
  mode: string;
  bt: number;
  phase: number;
  cur: string;
}

type C = BossCtx<GristS>;

function setPose(s: GristS, p: Pose): void {
  s.pose = p;
  s.poseT = 0;
}

/** Floor angles of the three furrows of a set. */
export function grooveAngles(set: number): number[] {
  const o = set === 0 ? Math.PI / 6 : Math.PI / 6 + Math.PI / 3;
  return [o, o + (2 * Math.PI) / 3, o + (4 * Math.PI) / 3];
}

function throwSack(c: C, x: number, y: number): void {
  const { sim, e, s } = c;
  const d = Math.hypot(x, y);
  const lim = G.R - G.SACK_R * 0.5;
  if (d > lim) {
    x *= lim / d;
    y *= lim / d;
  }
  const z = sim.addHazard({ shape: 'circle', x, y, r: G.SACK_R, warn: G.SACK_WARN, dmg: G.SACK_DMG, kind: HZ.sack, x2: e.x, y2: e.y - 60 });
  ride(s.a, z);
  s.tx = x;
  s.ty = y;
  ev(sim, 'grist_sack', e.x, e.y - 60, x, y, G.SACK_WARN);
}

const ATTACKS: BossAttack<GristS>[] = [
  {
    // The hopper opens: a fixed lane from the rim toward the centre fills with burning ash
    id: 'chute',
    phases: [1, 2],
    begin(c) {
      const { sim, s } = c;
      setPose(s, 'pour');
      const z = sim.addHazard({
        shape: 'line',
        x: 0,
        y: -G.CHUTE_R0,
        x2: 0,
        y2: -G.CHUTE_R1,
        r: G.CHUTE_W,
        warn: G.CHUTE_WARN,
        dmg: G.CHUTE_DMG,
        kind: HZ.chute,
      });
      s.a.chute = z;
      ev(sim, 'grist_chute', 0, -G.CHUTE_R0, G.CHUTE_WARN);
    },
    tick(_c, _dt, t) {
      return t >= G.CHUTE_WARN + 0.3;
    },
  },
  {
    // He stamps: three of the stone's six furrows flare, and they keep turning
    id: 'groove',
    phases: [1, 2],
    begin(c) {
      const { sim, s } = c;
      const a = s.a;
      setPose(s, 'stomp');
      s.grooveSet ^= 1;
      for (const phi of grooveAngles(s.grooveSet)) {
        // two pieces: the inner disc's and the outer ring's (they part during a split)
        const ai = phi + a.angIn;
        const ao = phi + a.angOut;
        const zi = sim.addHazard({ shape: 'line', x: 0, y: 0, x2: Math.cos(ai) * G.SEAM, y2: Math.sin(ai) * G.SEAM, r: G.GROOVE_W, warn: G.GROOVE_WARN, dmg: G.GROOVE_DMG, kind: HZ.groove });
        ride(a, zi, 0);
        const zo = sim.addHazard({
          shape: 'line',
          x: Math.cos(ao) * G.SEAM,
          y: Math.sin(ao) * G.SEAM,
          x2: Math.cos(ao) * (G.R - 4),
          y2: Math.sin(ao) * (G.R - 4),
          r: G.GROOVE_W,
          warn: G.GROOVE_WARN,
          dmg: G.GROOVE_DMG,
          kind: HZ.groove,
        });
        ride(a, zo, 1);
      }
      ev(sim, 'grist_groove', c.e.x, c.e.y, s.grooveSet);
    },
    tick(_c, _dt, t) {
      return t >= G.GROOVE_WARN + 0.2;
    },
  },
  {
    // A sack of flour lobbed onto Wick's patch of stone; it bursts into a choking cloud
    id: 'sack',
    phases: [1, 2],
    begin(c) {
      setPose(c.s, 'throw');
      c.s.thrown = false;
    },
    tick(c, _dt, t) {
      const { sim, s, brain } = c;
      if (!s.thrown && t >= G.SACK_RELEASE) {
        s.thrown = true;
        const h = sim.hero;
        throwSack(c, h.x, h.y);
        if (brain.phase >= 2) {
          // a second sack a stride to one side: the gap between them is the answer
          const r = Math.hypot(h.x, h.y) || 1;
          const side = sim.rng.chance(0.5) ? 1 : -1;
          throwSack(c, h.x + (-h.y / r) * side * 175, h.y + (h.x / r) * side * 175);
        }
      }
      return t >= G.SACK_RELEASE + G.SACK_WARN + 0.15;
    },
  },
  {
    // Phase 2: he heaves the brake-lever; the stone runs the other way
    id: 'lever',
    phases: [2],
    ready: (c) => c.s.a.splitWarn <= 0,
    begin(c) {
      const { sim, s, e } = c;
      setPose(s, 'lever');
      s.levered = false;
      s.a.leverT = G.LEVER_WARN;
      ev(sim, 'grist_lever', e.x, e.y, -s.a.dir, G.LEVER_WARN);
    },
    tick(c, _dt, t) {
      const { sim, s, e } = c;
      if (!s.levered && t >= G.LEVER_WARN) {
        s.levered = true;
        s.a.dir = -s.a.dir;
        ev(sim, 'grist_reverse', e.x, e.y, s.a.dir);
      }
      return t >= G.LEVER_WARN + 0.4;
    },
  },
  {
    // Phase 2: the stone splits along a marked seam; inner disc and outer ring turn against each other
    id: 'split',
    phases: [2],
    ready: (c) => c.s.a.splitT <= 0 && c.s.a.splitWarn <= 0,
    begin(c) {
      const { sim, s, e } = c;
      setPose(s, 'split');
      s.a.splitWarn = G.SPLIT_WARN;
      ev(sim, 'grist_seam', e.x, e.y, G.SPLIT_WARN);
    },
    tick(_c, _dt, t) {
      return t >= G.SPLIT_WARN + 0.3;
    },
  },
];

function rimPos(s: GristS): [number, number] {
  return [Math.cos(s.rim) * G.HOPPER_R, Math.sin(s.rim) * G.HOPPER_R];
}

export const GRIST_SPEC: BossSpec<GristS> = {
  kind: 'grist',
  intro: G.INTRO,
  phases: [0.55],
  rest: [1.0, 1.6],
  attacks: ATTACKS,
  rhythm: [
    ['chute', 'groove', 'sack', 'groove'],
    ['lever', 'chute', 'groove', 'sack', 'split'],
  ],
  vary: 0.2,
  state(sim: Sim, e: Enemy): GristS {
    const a = ARENAS.get(sim) ?? initArena(sim);
    const s: GristS = {
      a,
      rim: -Math.PI / 2,
      walkDir: 1,
      grooveSet: 1,
      pose: 'idle',
      poseT: 0,
      thrown: false,
      tx: 0,
      ty: 0,
      levered: false,
      mode: 'intro',
      bt: 0,
      phase: 1,
      cur: '',
    };
    a.gs = s;
    [e.x, e.y] = rimPos(s);
    return s;
  },
  onIntro(c, _dt, t) {
    const { sim, e, s } = c;
    [e.x, e.y] = rimPos(s);
    if (t < 0.02) ev(sim, 'grist_rise', e.x, e.y, G.INTRO);
  },
  idle(c, dt) {
    const { sim, e, s, brain } = c;
    if (brain.phase >= 2) {
      // walks the rim, turning back now and then
      s.rim += s.walkDir * G.WALK * dt;
      if (sim.rng.next() < dt * 0.08) s.walkDir = -s.walkDir;
      if (s.pose === 'idle') setPose(s, 'walk');
      const [x, y] = rimPos(s);
      moveToward(e, x, y, 140, dt);
    } else {
      const [x, y] = rimPos(s);
      if (Math.hypot(x - e.x, y - e.y) > 2) moveToward(e, x, y, 80, dt);
    }
  },
  onPhase(c, phase) {
    const { sim, e, s } = c;
    if (phase === 2) {
      setPose(s, 'roar');
      s.walkDir = sim.hero.x >= 0 ? 1 : -1;
      ev(sim, 'grist_phase', e.x, e.y, phase);
    }
  },
  always(c, dt) {
    const { sim, e, s, brain } = c;
    s.poseT += dt;
    s.mode = brain.mode;
    s.bt = brain.t;
    s.phase = brain.phase;
    s.cur = brain.current?.id ?? '';
    if (brain.mode === 'idle' && s.pose !== 'walk' && s.pose !== 'idle' && s.poseT > 0.6) setPose(s, brain.phase >= 2 ? 'walk' : 'idle');
    e.face = sim.hero.x >= e.x ? 1 : -1;
  },
};

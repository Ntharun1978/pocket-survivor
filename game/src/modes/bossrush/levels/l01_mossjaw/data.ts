/**
 * Mossjaw, the Lantern Toad: numbers, geometry and the shared fight state.
 * Pure simulation data (no DOM, no Pixi): the boss, the view and the tests
 * all read it.
 */
import type { Sim } from '../../../../sim/sim';

/** Hazard kinds owned by level 1 (100..199). */
export const HZ = {
  /** Tongue lash: a marked line from the mouth toward Wick. */
  tongue: 101,
  /** Belly flop: the landing circle on the glowing pad. */
  flop: 102,
  /** Croak: a 90-degree cone in front (drawn and resolved by the level). */
  croak: 103,
} as const;

export const MJ = {
  arenaR: 560,
  /** The stone ring path (dry footing): centre radius and half width. */
  ringR: 432,
  ringW: 30,
  /** Five lily pads on a pentagon around the centre. */
  padRing: 262,
  padR: 66,
  /** Speed multiplier in the shallow water. */
  waterSlow: 0.7,
  /** Entrance: it surfaces from the water on the north pad. */
  intro: 3.2,
  rest: [0.85, 1.45] as [number, number],
  /** Design table said 2600; raised so an ordinary level-1 build (starter at tier 2) lands in the target time (see NOTES.md). */
  hp: 3200,
  r: 46,

  tongueWarn: 1.1,
  tongueHalf: 22,
  tongueLen: 470,
  tongueDmg: 12,
  /** How long the tongue stays out after it lands (animation only). */
  tongueOut: 0.42,

  flopWarn: 1.3,
  flopR: 90,
  flopDmg: 20,
  /** Crouch before the leap; the rest of the warning is the flight. */
  flopCrouch: 0.38,
  stuck: 2.0,
  stuckMul: 1.5,

  croakWarn: 1.35,
  croakLen: 270,
  /** Half of the 90-degree cone. */
  croakHalf: Math.PI / 4,
  croakDmg: 12,
  /** Speed Wick is thrown at by the croak (decays quickly). */
  croakShove: 430,
} as const;

export interface Pad {
  x: number;
  y: number;
}

/** A croak waiting to land (keyed by its hazard id). */
export interface Cone {
  id: number;
  x: number;
  y: number;
  a: number;
}

export type Act = 'intro' | 'idle' | 'tongue' | 'hop' | 'croak' | 'dead';

/** The whole fight's state: the arena's and the toad's (one object, shared). */
export interface MossState {
  pads: Pad[];
  /** Pad the toad sits on (or is leaving). */
  pad: number;
  /** Pad it will land on (-1 = none): it glows. */
  target: number;
  /** Where the hop starts and ends. */
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** 0..1 progress of the flight (0 when sitting). */
  air: number;
  /** Seconds left sitting stuck after a flop (takes x1.5). */
  stuckT: number;
  /** Facing angle (radians, 0 = east). */
  face: number;
  /** Locked aim of the current attack. */
  aim: number;
  /** What it is doing right now and for how long (the view reads these). */
  act: Act;
  actT: number;
  /** The tongue: 0 = in, 1 = fully out (view), and where it points. */
  tongue: number;
  tongueX: number;
  tongueY: number;
  /** Croaks waiting to land. */
  cones: Cone[];
  /** Hero shove velocity (croak). */
  shX: number;
  shY: number;
  /** Seconds since the toad fell (-1 = still fighting) and where. */
  downT: number;
  downX: number;
  downY: number;
  /** Counters for tests. */
  croakHits: number;
  step: number;
}

const STATES = new WeakMap<Sim, MossState>();

export function padsFor(): Pad[] {
  const out: Pad[] = [];
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k * Math.PI * 2) / 5;
    out.push({ x: Math.cos(a) * MJ.padRing, y: Math.sin(a) * MJ.padRing });
  }
  return out;
}

export function makeState(sim: Sim): MossState {
  const pads = padsFor();
  const s: MossState = {
    pads,
    pad: 0,
    target: -1,
    fromX: pads[0].x,
    fromY: pads[0].y,
    toX: pads[0].x,
    toY: pads[0].y,
    air: 0,
    stuckT: 0,
    face: Math.PI / 2,
    aim: Math.PI / 2,
    act: 'intro',
    actT: 0,
    tongue: 0,
    tongueX: 0,
    tongueY: 0,
    cones: [],
    shX: 0,
    shY: 0,
    downT: -1,
    downX: 0,
    downY: 0,
    croakHits: 0,
    step: 0,
  };
  STATES.set(sim, s);
  return s;
}

export function stateOf(sim: Sim): MossState | undefined {
  return STATES.get(sim);
}

/** Dry footing: on a pad or on the stone ring. */
export function dryAt(s: MossState, x: number, y: number): boolean {
  const d = Math.hypot(x, y);
  if (Math.abs(d - MJ.ringR) < MJ.ringW) return true;
  for (const p of s.pads) if (Math.hypot(x - p.x, y - p.y) < MJ.padR) return true;
  return false;
}

/** Is (x, y) inside a croak cone from (cx, cy) facing a? `pad` widens it by a body radius. */
export function inCone(cx: number, cy: number, a: number, x: number, y: number, pad: number): boolean {
  const dx = x - cx;
  const dy = y - cy;
  const d = Math.hypot(dx, dy);
  if (d > MJ.croakLen + pad) return false;
  if (d < pad + 8) return true;
  let da = Math.atan2(dy, dx) - a;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  return Math.abs(da) < MJ.croakHalf + Math.asin(Math.min(1, pad / d));
}

/**
 * How far inside a croak cone (x, y) is: the shortest walk out (sideways past
 * an edge, or outward past its reach). Negative when outside.
 */
export function coneDepth(cx: number, cy: number, a: number, x: number, y: number): number {
  const dx = x - cx;
  const dy = y - cy;
  const d = Math.hypot(dx, dy);
  let da = Math.atan2(dy, dx) - a;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  const side = MJ.croakHalf - Math.abs(da);
  if (side <= 0) return -d * Math.sin(Math.min(Math.PI / 2, -side));
  const out = MJ.croakLen - d;
  return Math.min(out, d * Math.sin(Math.min(Math.PI / 2, side)));
}

/** The mouth: a little in front of the body centre. */
export function mouth(x: number, y: number, a: number): [number, number] {
  return [x + Math.cos(a) * 30, y + Math.sin(a) * 30 - 6];
}

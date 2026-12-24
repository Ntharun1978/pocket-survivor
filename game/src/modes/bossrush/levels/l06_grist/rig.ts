// Grist's skeleton: where each part sits for a pose at a moment. Pure maths,
// shared by the game view (Pixi) and the contact-sheet tool (Canvas2D).
//
// Local space: Grist faces +x, his feet are at (0, 0), up is -y. Rotations are
// clockwise-positive (screen space); every limb sprite points straight down at
// rotation 0, the lever points straight up.
import type { Pose } from './sim';

export interface Xf {
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
  show: boolean;
}

export interface Rig {
  legB: Xf;
  legF: Xf;
  body: Xf;
  armB: Xf;
  armF: Xf;
  lever: Xf;
  /** The sack in his hand (throw wind-up). */
  sack: Xf;
  /** Whole figure: lift off the ground and squash. */
  lift: number;
  /** Draw the lever behind everything (planted behind / in the back hand) or in front. */
  leverFront: boolean;
  /** Ember eyes: brightness 0..1 and position (local). */
  eye: number;
  eyeX: number;
  eyeY: number;
}

const ARM_L = 78;
const HIP_Y = -36;
const SHOULDER_B: [number, number] = [-46, -122];
const SHOULDER_F: [number, number] = [50, -118];

const xf = (x: number, y: number, rot = 0, sx = 1, sy = 1, show = true): Xf => ({ x, y, rot, sx, sy, show });
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t: number): number => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};
const seg = (t: number, a: number, b: number): number => ease((t - a) / (b - a));

/** Rotation that points a downward limb from (sx, sy) toward (tx, ty). */
function aim(sx: number, sy: number, tx: number, ty: number): number {
  return Math.atan2(-(tx - sx), ty - sy);
}

/** Where the body's shoulder lands after the body leans by `rot` about the hips. */
function shoulder(p: [number, number], rot: number, sy: number): [number, number] {
  const dx = p[0];
  const dy = (p[1] - HIP_Y) * sy;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return [dx * c - dy * s, HIP_Y + dx * s + dy * c];
}

/**
 * The pose at `t` seconds into it. `time` is the running clock (breathing),
 * `walk` the distance walked (leg swing).
 */
export function rig(pose: Pose, t: number, time: number, walk = 0): Rig {
  const breath = Math.sin(time * 2.1);
  let bodyRot = 0;
  let bodySy = 1 + breath * 0.018;
  let bodySx = 1;
  let lift = 0;
  let legBr = 0;
  let legFr = 0;
  let legFy = 0;
  let armBr = 0.14 + breath * 0.03;
  let armFr = -0.12 - breath * 0.03;
  let leverFront = false;
  let lever = xf(0, 0, 0.12);
  let sack = xf(0, 0, 0, 1, 1, false);
  let eye = 0.75 + 0.25 * Math.sin(time * 3.3);
  // the lever's grip follows the back hand unless it is planted
  let leverInHand = true;
  let planted: [number, number, number] | null = null; // foot x, foot y, rotation

  switch (pose) {
    case 'walk': {
      const s = Math.sin(walk * 0.09);
      legBr = s * 0.38;
      legFr = -s * 0.38;
      lift = -Math.abs(Math.cos(walk * 0.09)) * 3;
      bodyRot = 0.05;
      armBr = 0.12 - s * 0.18;
      armFr = -0.1 + s * 0.22;
      break;
    }
    case 'pour': {
      // both arms heave up, then he hammers the rim and the hopper gate bursts open
      const up = seg(t, 0, 0.85);
      const down = seg(t, 0.95, 1.12);
      bodyRot = lerp(lerp(0, -0.12, up), 0.16, down);
      armBr = lerp(lerp(0.1, -2.7, up), -0.7, down);
      armFr = lerp(lerp(-0.1, -2.85, up), -0.9, down);
      bodySy = lerp(lerp(1, 1.05, up), 0.93, down);
      bodySx = lerp(1, 1.06, down);
      leverInHand = false;
      planted = [-74, 0, -0.08];
      eye = 0.7 + up * 0.3;
      break;
    }
    case 'stomp': {
      const raise = seg(t, 0, 0.55);
      const slam = seg(t, 0.6, 0.72);
      legFr = lerp(lerp(0, -0.75, raise), 0, slam);
      legFy = lerp(lerp(0, -16, raise), 0, slam);
      bodyRot = lerp(lerp(0, -0.1, raise), 0.08, slam);
      // (told by the fists, not the foot: lightning gathers at his feet and hides them)
      armBr = lerp(lerp(0.14, 1.9, raise), 0.3, slam);
      armFr = lerp(lerp(-0.12, -2.6, raise), -0.45, slam);
      bodySy = lerp(1, 0.92, slam * (1 - seg(t, 0.8, 1.1)));
      bodySx = lerp(1, 1.06, slam * (1 - seg(t, 0.8, 1.1)));
      break;
    }
    case 'throw': {
      // wind the sack back over the shoulder, then hurl it
      const wind = seg(t, 0, 0.3);
      const hurl = seg(t, 0.3, 0.45);
      armFr = lerp(lerp(-0.1, 2.5, wind), -1.6, hurl);
      bodyRot = lerp(lerp(0, -0.14, wind), 0.16, hurl);
      legFr = lerp(0, -0.25, hurl);
      sack.show = t < 0.34;
      eye = 0.8 + 0.2 * hurl;
      break;
    }
    case 'lever': {
      // plants the lever before him and heaves it back with both hands
      const plant = seg(t, 0, 0.3);
      const heave = seg(t, 0.35, 1.5);
      const snap = seg(t, 1.5, 1.6);
      const r = lerp(lerp(0.12, 0.55, plant), lerp(-0.35, -0.7, snap), heave);
      planted = [lerp(20, 84, plant), 0, r];
      leverInHand = false;
      leverFront = true;
      bodyRot = lerp(0.12, -0.12, heave);
      lift = -heave * 2;
      legBr = heave * 0.25;
      legFr = -heave * 0.15;
      eye = 0.8 + 0.2 * Math.sin(time * 18) * heave;
      break;
    }
    case 'split': {
      // fists up, slam the stone, again
      const k = t < 0.8 ? 0 : 1;
      const t0 = k === 0 ? 0 : 0.8;
      const up = seg(t, t0, t0 + 0.45);
      const down = seg(t, t0 + 0.5, t0 + 0.62);
      armBr = lerp(lerp(0.1, -2.6, up), -0.55, down);
      armFr = lerp(lerp(-0.1, -2.8, up), -0.75, down);
      bodyRot = lerp(lerp(0, -0.1, up), 0.2, down);
      bodySy = lerp(1, 0.92, down);
      bodySx = lerp(1, 1.07, down);
      leverInHand = false;
      planted = [-74, 0, -0.08];
      eye = 0.6 + 0.4 * up;
      break;
    }
    case 'roar': {
      const o = seg(t, 0, 0.35) * (1 - seg(t, 1.6, 2.2));
      armBr = lerp(0.14, 1.35, o);
      armFr = lerp(-0.12, -1.5, o);
      bodyRot = lerp(0, -0.16, o);
      bodySy = lerp(1, 1.07, o) + Math.sin(time * 30) * 0.008 * o;
      leverInHand = false;
      planted = [-74, 0, -0.08];
      eye = 0.7 + 0.3 * o;
      break;
    }
    default:
      break;
  }

  const body = xf(0, HIP_Y + lift, bodyRot, bodySx, bodySy);
  const [sbx, sby] = shoulder(SHOULDER_B, bodyRot, bodySy);
  const [sfx, sfy] = shoulder(SHOULDER_F, bodyRot, bodySy);
  const hipB = xf(-16, HIP_Y + 2 + lift, legBr);
  const hipF = xf(14, HIP_Y + 2 + lift + legFy, legFr);

  if (planted) {
    const [fx, fy, r] = planted;
    // grip sits 48 above the foot along the bar
    const gx = fx - Math.sin(r) * 48;
    const gy = fy - Math.cos(r) * 48;
    lever = xf(gx, gy, r);
    if (pose === 'lever') {
      // both hands on the bar, near the top
      const hx = gx + Math.sin(r) * 58;
      const hy = gy - Math.cos(r) * 58;
      armBr = aim(sbx, sby + lift, hx - 6, hy + 4);
      armFr = aim(sfx, sfy + lift, hx + 6, hy);
    }
  }
  const armB = xf(sbx, sby + lift, armBr);
  const armF = xf(sfx, sfy + lift, armFr);
  if (leverInHand) {
    // the hand's centre: 78 along the arm
    const hx = armB.x - Math.sin(armBr) * ARM_L;
    const hy = armB.y + Math.cos(armBr) * ARM_L;
    lever = xf(hx, hy, 0.12 + armBr * 0.3);
  }
  if (sack.show) {
    const hx = armF.x - Math.sin(armFr) * (ARM_L + 14);
    const hy = armF.y + Math.cos(armFr) * (ARM_L + 14);
    sack = xf(hx, hy, armFr + Math.PI, 1.2, 1.2, true);
  }
  // the eyes sit in the hood (body local 8..24, -98 -> leaned with the body)
  const [ex, ey] = shoulder([34, -134], bodyRot, bodySy);
  return {
    legB: hipB,
    legF: hipF,
    body,
    armB,
    armF,
    lever,
    sack,
    lift,
    leverFront,
    eye,
    eyeX: ex,
    eyeY: ey + lift,
  };
}

/** Draw order, back to front. */
export function order(r: Rig): (keyof Pick<Rig, 'legB' | 'legF' | 'body' | 'armB' | 'armF' | 'lever' | 'sack'>)[] {
  return r.leverFront ? ['armB', 'legB', 'body', 'legF', 'lever', 'armF', 'sack'] : ['lever', 'armB', 'legB', 'body', 'legF', 'armF', 'sack'];
}

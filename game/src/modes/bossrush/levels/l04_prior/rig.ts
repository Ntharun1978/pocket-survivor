/**
 * Where the knight's parts go for a facing angle and a pose. Shared by the
 * Pixi view and the contact-sheet tool, so the sheet shows exactly what the
 * game draws. Positions are relative to his feet, in world units; the ground
 * plane is foreshortened by FORE on screen.
 */
import type { Dir } from './art';

export const FORE = 0.6;
/** Height of the shield's middle when it hangs on his back: its rim stands clear of his shoulders. */
const BACK_H = 72;

export type Act = 'walk' | 'sweepWind' | 'sweepStrike' | 'sweepRec' | 'bash' | 'dash' | 'kick' | 'throw' | 'flip' | 'stun' | 'kneel';

export interface RigIn {
  face: number;
  shieldBack: boolean;
  act: Act;
  /** 0..1 progress through the act (wind-up, strike, flip...). */
  p: number;
  /** Plod cycle (radians). */
  stepPh: number;
  moving: boolean;
  /** Sweep: the arc's half-angle. */
  half?: number;
  time: number;
}

export interface Part {
  tex: string;
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
  z: number;
  alpha?: number;
}

const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function dirFor(face: number): [Dir, number] {
  const idx = ((Math.round(face / (Math.PI / 4)) % 8) + 8) % 8;
  return ([
    ['e', 1],
    ['se', 1],
    ['s', 1],
    ['se', -1],
    ['e', -1],
    ['ne', -1],
    ['n', 1],
    ['ne', 1],
  ] as [Dir, number][])[idx];
}

/** Where the shield hangs (ground angle), wherever it is in a guard flip. Shared by the sprite and the floor arc. */
export function shieldAngle(face: number, shieldBack: boolean, act: Act, p: number): number {
  if (act !== 'flip') return shieldBack ? face + Math.PI : face;
  const from = shieldBack ? face : face + Math.PI;
  return from + Math.PI * ease((p - 0.15) / 0.5) * (shieldBack ? 1 : -1);
}

/** A pole lying along ground direction psi, held at (x, y): rotation and length scale for an up-pointing sprite. */
function lying(psi: number): { rot: number; len: number } {
  const dx = Math.cos(psi);
  const dy = Math.sin(psi) * FORE;
  return { rot: Math.atan2(dy, dx) + Math.PI / 2, len: Math.hypot(dx, dy) };
}

export function rig(r: RigIn): Part[] {
  const parts: Part[] = [];
  const th = r.face;
  const fx = Math.cos(th);
  const fy = Math.sin(th);
  const rx = -fy;
  const ry = fx;
  const [dir, mir] = dirFor(th);
  const g = (gx: number, gy: number, h: number): [number, number, number] => [gx, gy * FORE - h, gy];

  // ---- body
  let suffix = '0';
  if (r.act === 'kneel') suffix = r.p < 0.3 ? 'stun' : '';
  else if (r.act === 'stun') suffix = 'stun';
  else if (r.act === 'kick') suffix = 'kick';
  else if (r.act === 'bash' || r.act === 'dash') suffix = 'lean';
  else if (r.act === 'throw' && r.p < 0.75) suffix = 'throw';
  else if (r.moving) suffix = String(Math.floor(r.stepPh / (Math.PI / 2)) % 4);
  const down = r.act === 'kneel' && r.p >= 0.3;
  const bodyTex = down ? 'prior_kneel' : `prior_${dir}_${suffix}`;
  let bob = r.moving && r.act === 'walk' ? Math.abs(Math.sin(r.stepPh)) * 2.5 : 0;
  let lean = 0;
  if (r.act === 'dash') lean = 8;
  if (r.act === 'stun') lean = Math.sin(r.time * 5) * 0.09;
  parts.push({ tex: bodyTex, x: fx * lean, y: -bob + fy * lean * FORE, rot: r.act === 'stun' ? lean : 0, sx: down ? (fx >= 0 ? 1 : -1) : mir, sy: 1, z: 0 });
  bob = Math.round(bob);

  // ---- shield
  const flat = fx >= 0 ? 1 : -1;
  if (r.act === 'kneel') {
    // it slides off his arm, lands on its foot and falls flat
    const q = Math.min(1, r.p / 0.42);
    const x = flat * lerp(16, 48, ease(q));
    if (q < 1) parts.push({ tex: 'prior_shield', x, y: lerp(-46, -14, q * q), rot: flat * q * 1.1, sx: 1, sy: lerp(1, 0.62, q * q), z: 2 });
    else parts.push({ tex: 'prior_shield_flat', x, y: 8, rot: 0, sx: 1.15, sy: 1.15, z: 2 });
  } else if (r.act === 'stun') {
    // the arm has dropped: the shield drags on its point beside him and covers nothing
    parts.push({ tex: 'prior_shield', x: -flat * 42, y: -20 + Math.sin(r.time * 5) * 1.5, rot: -flat * (0.62 + Math.sin(r.time * 5) * 0.05), sx: 0.95, sy: 0.95, z: 2 });
  } else {
    const phi = shieldAngle(th, r.shieldBack, r.act, r.p);
    let dist = r.shieldBack ? 12 : 18;
    let h = r.shieldBack ? BACK_H : 50;
    if (r.act === 'flip') {
      // the shield swings round his shield side to the other face
      const q = ease((r.p - 0.15) / 0.5);
      dist = lerp(r.shieldBack ? 18 : 12, r.shieldBack ? 12 : 18, q) + Math.sin(q * Math.PI) * 10;
      h = lerp(r.shieldBack ? 50 : BACK_H, r.shieldBack ? BACK_H : 50, q) + Math.sin(q * Math.PI) * 8;
    }
    if (!r.shieldBack && (r.act === 'bash' || r.act === 'dash')) {
      dist = r.act === 'dash' ? 30 : 26;
      h = 44;
    }
    const lx = -rx;
    const ly = -ry;
    const side = r.shieldBack ? 0 : 5;
    const [sx, sy, gz] = g(Math.cos(phi) * dist + lx * side, Math.sin(phi) * dist + ly * side, h - bob);
    const s = Math.sin(phi);
    // worn on the back it is seen behind him when he faces you: larger, so the rim shows all round
    const big = r.shieldBack && s < 0 ? 1.3 : 1.12;
    let tex = 'prior_shield_edge';
    let scx = Math.cos(phi) >= 0 ? 1 : -1;
    if (s > 0.3) {
      tex = 'prior_shield';
      scx = Math.max(0.62, s);
    } else if (s < -0.3) {
      tex = 'prior_shield_back';
      scx = Math.max(0.62, -s);
    }
    parts.push({ tex, x: sx, y: sy, rot: Math.cos(phi) * 0.06, sx: scx * big, sy: big, z: gz >= -4 ? 2 : -2 });
  }

  // ---- halberd (and javelin)
  const hand = (gx: number, gy: number, h: number) => g(gx, gy, h - bob);
  const half = r.half ?? 1.2;
  if (r.act === 'kneel') {
    // he goes down on the halberd's staff; then it topples too
    const q = Math.min(1, Math.max(0, (r.p - 0.62) / 0.22));
    parts.push({ tex: 'prior_halberd', x: -flat * lerp(20, 24, q), y: lerp(-40, 4, q * q), rot: -flat * lerp(0.05, 1.5, q * q), sx: 1, sy: 1, z: -1 });
  } else if (r.act === 'stun') {
    // knocked out of his hand: it lies on the flagstones behind him
    parts.push({ tex: 'prior_halberd', x: flat * 34, y: 6, rot: flat * 1.38, sx: 1, sy: 0.92, z: -4 });
  } else if (r.act === 'sweepWind' || r.act === 'sweepStrike' || r.act === 'sweepRec') {
    // the swing runs from his weapon side, across the front, to his shield side
    const cock = th + half + 0.35;
    const done = th - half;
    let psi: number;
    let raise = 0;
    if (r.act === 'sweepWind') {
      psi = lerp(th + Math.PI / 2, cock, ease(r.p / 0.45));
      raise = ease(r.p / 0.45) * 6;
    } else if (r.act === 'sweepStrike') psi = lerp(cock, done, ease(r.p));
    else psi = done;
    const [x, y, gz] = hand(rx * 14 + fx * 6, ry * 14 + fy * 6, 42 + raise);
    const l = lying(psi);
    const gzTip = Math.sin(psi);
    if (r.act === 'sweepRec' && r.p > 0.45) {
      const q = ease((r.p - 0.45) / 0.55);
      const [ux, uy, uz] = hand(rx * 20 + fx * 4, ry * 20 + fy * 4, 40);
      parts.push({ tex: 'prior_halberd', x: lerp(x, ux, q), y: lerp(y, uy, q), rot: lerp(l.rot, 0.12 * mir, q), sx: 1, sy: lerp(l.len, 1, q), z: uz >= 0 ? 1 : -1 });
    } else parts.push({ tex: 'prior_halberd', x, y, rot: l.rot, sx: 1, sy: l.len, z: gzTip + gz * 0.02 >= 0 ? 3 : -3 });
  } else if (r.act === 'throw') {
    // the halberd planted at his side; a javelin drawn back over the shoulder
    const [x, y, gz] = g(rx * 24 - fx * 6, ry * 24 - fy * 6, 22);
    parts.push({ tex: 'prior_halberd', x, y, rot: 0.08 * mir, sx: 1, sy: 1, z: gz >= 0 ? 1 : -1 });
    if (r.p < 0.75) {
      const back = ease(r.p / 0.6);
      const [jx, jy, jz] = hand(rx * 18 - fx * 10 * back, ry * 18 - fy * 10 * back, 74);
      const l = lying(th);
      parts.push({ tex: 'prior_javelin', x: jx, y: jy, rot: l.rot, sx: 1, sy: l.len * 0.95, z: jz >= 0 ? 3 : -3 });
    }
  } else {
    let tilt = 0.12 * mir;
    let gx = rx * 20 + fx * 4;
    let gy = ry * 20 + fy * 4;
    if (r.act === 'bash' || r.act === 'dash') {
      tilt = -fx * 0.5;
      gx = rx * 16 - fx * 10;
      gy = ry * 16 - fy * 10;
    }
    const [x, y, gz] = hand(gx, gy, 40);
    parts.push({ tex: 'prior_halberd', x, y, rot: tilt, sx: 1, sy: 1, z: gz >= 0 ? 1 : -1 });
  }
  parts.sort((a, b) => a.z - b.z);
  return parts;
}

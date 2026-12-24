/**
 * Sir Pellam and the Prior's Yard, painted with Canvas2D.
 *
 * The knight is a rig: a body baked in five directions (S, SE, E, NE, N; the
 * view mirrors the rest) with a four-frame plod, plus a tower shield, a
 * halberd and javelins as separate sprites the view places around him by his
 * facing angle. Facing has to read at phone size, so every direction carries
 * three cues: the visor slit (front only), the red crest streaming back off
 * the helm, and the shield (polished face out front, straps and planks seen
 * from behind). One colour code runs through him: red cloth (surcoat, cloak)
 * is what a blow can bite, bright silver with a blue cross is what turns it.
 */
import type { SpriteDef } from '../../../../art/atlas';
import { circle, ellipse, glow, linear, poly, radial, roundRect, seeded, star, TAU, withAlpha, type Ctx } from '../../../../art/draw';

export const C = {
  ink: '#0c0f15',
  steel0: '#262e3a',
  steel1: '#46546a',
  steel2: '#73859c',
  steel3: '#aebdd0',
  steel4: '#e9f0f8',
  blue0: '#1d2c48',
  blue1: '#2f4a74',
  blue2: '#4f74a6',
  red0: '#5a0e16',
  red1: '#931c26',
  red2: '#c9323a',
  red3: '#ef6a5e',
  wine0: '#3d0b16',
  wine1: '#7a1a28',
  wine2: '#a93240',
  gold0: '#8a6424',
  gold1: '#d4a84e',
  gold2: '#f4dc93',
  leather: '#4d3121',
  wood0: '#3b2a1e',
  wood1: '#6a4a31',
  stone0: '#2f333b',
  stone1: '#4a505b',
  stone2: '#6b727e',
  stone3: '#8f97a3',
  stone4: '#b7bec8',
  mortar: '#1d2026',
  moss: '#58704a',
  fire0: '#b2381c',
  fire1: '#f0802c',
  fire2: '#ffcf6a',
  fire3: '#fff4cf',
};

export type Dir = 's' | 'se' | 'e' | 'ne' | 'n';
/** Facing per baked direction: side (0..1 toward screen right) and toward-camera (+1 south .. -1 north). */
const DIRS: Record<Dir, { k: number; z: number }> = {
  s: { k: 0, z: 1 },
  se: { k: 0.72, z: 0.7 },
  e: { k: 1, z: 0 },
  ne: { k: 0.72, z: -0.7 },
  n: { k: 0, z: -1 },
};

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

function ink(c: Ctx, w = 2.2): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = C.ink;
  c.lineWidth = w;
  c.stroke();
}

function steelGrad(c: Ctx, x0: number, x1: number, dark = false): CanvasGradient {
  return linear(c, x0, 0, x1, 0, dark
    ? [[0, C.steel0], [0.45, C.steel1], [0.8, C.steel2], [1, C.steel1]]
    : [[0, C.steel1], [0.35, C.steel3], [0.55, C.steel4], [0.75, C.steel2], [1, C.steel1]]);
}

// ---------------------------------------------------------------- the body

export interface BodyPose {
  /** Walk frame 0..3 (-1 = planted). */
  f: number;
  /** 0..1: leg kicked back. */
  kick?: number;
  /** 0..1: crouched into a charge. */
  lean?: number;
  /** 0..1: right arm raised for a throw. */
  throwArm?: number;
  /** Kneeling (defeat). */
  kneel?: boolean;
  /** Stunned: knees gone, arms hanging, the helm lolling. */
  stun?: boolean;
}

/** One frame of the knight without shield or halberd. Anchor at his feet. */
export function drawBody(c: Ctx, dir: Dir, pose: BodyPose): void {
  const { k, z } = DIRS[dir];
  const ph = pose.f < 0 ? 0 : (pose.f * Math.PI) / 2;
  const front = z >= 0;
  const lean = pose.lean ?? 0;
  const kneel = !!pose.kneel;
  const stun = !!pose.stun;
  const drop = kneel ? 26 : stun ? 11 : lean * 6;
  // ---- legs
  const hip = -44 + drop;
  const legSpread = lerp(10, 4, k);
  const stride = pose.f < 0 ? 0 : Math.sin(ph);
  const lift = (s: number) => (pose.f < 0 ? 0 : Math.max(0, s) * 5);
  const legs: [number, number, number][] = [];
  for (const side of [-1, 1]) {
    const s = stride * side;
    const fx = side * legSpread + k * s * 9;
    let fy = -lift(-s * (k > 0.3 ? 1 : 1)) + (z !== 0 ? s * 2 * Math.sign(z) * 0 : 0);
    if (kneel) fy = side < 0 ? -2 : -16;
    legs.push([side, fx + (stun ? side * 7 : 0), fy]);
  }
  // the far leg first (in a side view the right leg (side 1) is nearer the camera when facing east)
  legs.sort((a, b) => a[0] - b[0]);
  // cloak behind (seen past the body when he faces you)
  if (front) cloak(c, k, z, drop, true);
  for (const [side, fx, fy] of legs) {
    const kick = (pose.kick ?? 0) * (side > 0 ? 1 : 0);
    leg(c, side * legSpread * 0.6, hip, fx - k * kick * 22, fy - kick * 10, k, kneel && side > 0);
  }
  // ---- tabard skirt
  const hw = lerp(19, 12, k);
  c.save();
  c.translate(k * lean * 4, 0);
  poly(c, [-hw - 2, hip - 8, hw + 2, hip - 8, hw + 5, hip + 18, -hw - 5, hip + 18]);
  c.fillStyle = linear(c, -hw, 0, hw, 0, [[0, C.red0], [0.4, C.red1], [0.6, C.red2], [1, C.red0]]);
  c.fill();
  ink(c, 2);
  // the tabard's cross shows on both faces; the hem is gilt
  c.fillStyle = C.gold1;
  c.fillRect(-hw - 4, hip + 15, hw * 2 + 8, 3);
  // ---- torso
  const sh = lerp(27, 17, k);
  const top = -78 + drop;
  c.beginPath();
  c.moveTo(-sh, top + 4);
  c.quadraticCurveTo(-sh - 2, top + 18, -hw, hip - 6);
  c.lineTo(hw, hip - 6);
  c.quadraticCurveTo(sh + 2, top + 18, sh, top + 4);
  c.quadraticCurveTo(0, top - 4, -sh, top + 4);
  c.closePath();
  c.fillStyle = front ? steelGrad(c, -sh, sh) : steelGrad(c, -sh, sh, true);
  c.fill();
  ink(c);
  if (front) {
    // surcoat over the breastplate: red with the Prior's white cross, gold edging
    const tw = sh * 0.62;
    poly(c, [-tw + k * 4, top + 8, tw + k * 4, top + 8, tw + 2 + k * 3, hip - 4, -tw - 2 + k * 3, hip - 4]);
    c.fillStyle = linear(c, -tw, 0, tw, 0, [[0, C.red1], [0.5, C.red2], [1, C.red1]]);
    c.fill();
    ink(c, 1.6);
    const cx = k * 4;
    c.fillStyle = '#f1ece0';
    c.fillRect(cx - 2.5, top + 12, 5, hip - top - 18);
    c.fillRect(cx - tw * 0.7, top + 20, tw * 1.4, 5);
  } else {
    cloak(c, k, z, drop, false);
  }
  // belt
  c.fillStyle = C.leather;
  c.fillRect(-hw - 1, hip - 9, hw * 2 + 2, 5);
  c.fillStyle = C.gold1;
  c.fillRect(-3 + k * 6, hip - 9.5, 6, 6);
  c.restore();
  // ---- pauldrons: wide, layered; the silhouette's shoulders
  for (const side of [-1, 1]) {
    const px = side * sh * (1 - 0.35 * k) + k * 3 * side;
    const near = side > 0 ? k > 0.2 : k < -0.2;
    if (k > 0.85 && side < 0) continue;
    for (let l = 0; l < 3; l++) {
      ellipse(c, px + side * l * 1.5, top + 6 + l * 6, 12 - l * 1.5 + (near ? 2 : 0), 7 - l, side * 0.25);
      c.fillStyle = steelGrad(c, px - 12, px + 12, l > 0 && !front);
      c.fill();
      ink(c, 1.8);
    }
    c.fillStyle = withAlpha(C.steel4, 0.8);
    ellipse(c, px - 3, top + 3, 4, 1.6, -0.2);
    c.fill();
  }
  // ---- arms (gauntlets low at his sides)
  if (pose.throwArm) {
    const a = pose.throwArm;
    const ax = sh * 0.9 - k * 10;
    c.beginPath();
    c.moveTo(ax, top + 10);
    c.lineTo(ax + 4 - k * 14 * a, top + 10 - 26 * a);
    c.lineWidth = 9;
    c.strokeStyle = C.ink;
    c.stroke();
    c.lineWidth = 6;
    c.strokeStyle = C.steel2;
    c.stroke();
  }
  if (stun || kneel) {
    // arms gone slack, gauntlets by his knees
    for (const side of [-1, 1]) {
      if (k > 0.85 && side < 0) continue;
      const ax = side * sh * (1 - 0.35 * k) + k * 3 * side;
      c.beginPath();
      c.moveTo(ax, top + 18);
      c.quadraticCurveTo(ax + side * 6, top + 32, ax + side * 3 + k * 6, top + 48);
      c.lineWidth = 10;
      c.strokeStyle = C.ink;
      c.stroke();
      c.lineWidth = 6.5;
      c.strokeStyle = C.steel2;
      c.stroke();
      circle(c, ax + side * 3 + k * 6, top + 50, 5.5);
      c.fillStyle = C.steel3;
      c.fill();
      ink(c, 1.8);
    }
  }
  if (kneel) {
    // the knee he is up on, and the greave under it
    c.lineCap = 'round';
    for (const [w, col] of [[14, C.ink], [10, C.steel1]] as [number, string][]) {
      c.beginPath();
      c.moveTo(4, hip + 12);
      c.lineTo(23, hip + 9);
      c.lineTo(22, -5);
      c.lineWidth = w;
      c.strokeStyle = col;
      c.stroke();
    }
    circle(c, 23, hip + 9, 7);
    c.fillStyle = C.steel3;
    c.fill();
    ink(c, 1.8);
    ellipse(c, 25, -3, 11, 4.5, 0);
    c.fillStyle = C.steel2;
    c.fill();
    ink(c, 1.8);
  }
  // ---- helm: the great helm, crest streaming back
  c.save();
  if (stun) {
    c.translate(k * 3 + 5, top + 1);
    c.rotate(0.42);
    helm(c, k, z, 0);
  } else if (kneel) {
    c.translate(7, top + 1);
    c.rotate(0.34);
    helm(c, k, z, 0);
  } else helm(c, k, z, top - 2);
  c.restore();
}

function leg(c: Ctx, hx: number, hy: number, fx: number, fy: number, k: number, kneelFold: boolean): void {
  // thigh + greave as two tapered plates
  const kx = lerp(hx, fx, 0.5) + k * 3;
  const ky = kneelFold ? fy + 4 : lerp(hy, fy, 0.5) - 1;
  c.lineCap = 'round';
  c.strokeStyle = C.ink;
  c.lineWidth = 13;
  c.beginPath();
  c.moveTo(hx, hy);
  c.lineTo(kx, ky);
  c.lineTo(fx, fy - 4);
  c.stroke();
  c.strokeStyle = C.steel1;
  c.lineWidth = 9;
  c.stroke();
  c.strokeStyle = withAlpha(C.steel3, 0.9);
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(hx - 2, hy + 2);
  c.lineTo(kx - 2, ky);
  c.lineTo(fx - 2, fy - 6);
  c.stroke();
  // knee cop
  circle(c, kx, ky, 5);
  c.fillStyle = C.steel3;
  c.fill();
  ink(c, 1.6);
  // sabaton pointing the way he walks
  ellipse(c, fx + k * 5, fy - 2, 7 + k * 4, 4, 0);
  c.fillStyle = C.steel2;
  c.fill();
  ink(c, 1.8);
}

function cloak(c: Ctx, k: number, z: number, drop: number, behind: boolean): void {
  const top = -76 + drop;
  const w = lerp(24, 14, k);
  if (behind) {
    // peeks out at his sides and below the tabard
    poly(c, [-w - 4 + k * 6, top + 4, w + 4 + k * 6, top + 4, w + 8 - k * 12, -6, -w - 8 - k * 12, -6]);
    c.fillStyle = C.wine0;
    c.fill();
    ink(c, 2);
    return;
  }
  // seen from behind: a heavy wine-red cloak with the Prior's white cross
  c.beginPath();
  c.moveTo(-w - 2, top + 2);
  c.quadraticCurveTo(-w - 10, -30, -w - 6 - k * 10, -4);
  for (let i = 0; i <= 6; i++) {
    const x = lerp(-w - 6 - k * 10, w + 6 - k * 10, i / 6);
    c.lineTo(x, -4 + (i % 2 ? -5 : 0));
  }
  c.quadraticCurveTo(w + 10, -30, w + 2, top + 2);
  c.closePath();
  c.fillStyle = linear(c, -w, 0, w, 0, [[0, C.wine0], [0.45, C.wine1], [0.6, C.wine2], [1, C.wine0]]);
  c.fill();
  ink(c);
  // folds
  c.strokeStyle = withAlpha(C.wine0, 0.9);
  c.lineWidth = 2;
  for (const fx of [-0.45, 0.1, 0.55]) {
    c.beginPath();
    c.moveTo(fx * w - k * 3, top + 18);
    c.lineTo(fx * w * 1.25 - k * 9, -8);
    c.stroke();
  }
  // the cross on his back (a target, if you can get there)
  c.fillStyle = withAlpha('#f1ece0', 0.92);
  c.fillRect(-3 - k * 4, top + 12, 6, 40);
  c.fillRect(-14 - k * 4, top + 22, 28, 6);
  void z;
}

function helm(c: Ctx, k: number, z: number, y: number): void {
  const w = lerp(14, 12, k);
  const h = 26;
  const cx = k * 3;
  // crest: a red plume that streams away from the way he faces
  const back = -k;
  c.beginPath();
  c.moveTo(cx - 3, y - h + 2);
  c.bezierCurveTo(cx + back * 14, y - h - 16, cx + back * 30 + (z < 0 ? 0 : 0), y - h - 6, cx + back * 34, y - h + 16 + (k < 0.2 ? 6 : 0));
  c.bezierCurveTo(cx + back * 22, y - h + 4, cx + back * 10, y - h + 2, cx + 4, y - h + 4);
  c.closePath();
  if (k < 0.2) {
    // seen square-on the crest is a fan on top
    c.beginPath();
    c.moveTo(cx - 12, y - h + 4);
    c.quadraticCurveTo(cx - 10, y - h - 18, cx, y - h - 20);
    c.quadraticCurveTo(cx + 10, y - h - 18, cx + 12, y - h + 4);
    c.closePath();
  }
  c.fillStyle = linear(c, 0, y - h - 20, 0, y - h + 10, [[0, C.red3], [0.5, C.red2], [1, C.red0]]);
  c.fill();
  ink(c, 2);
  // bucket helm
  roundRect(c, cx - w, y - h, w * 2, h, 6);
  c.fillStyle = z < -0.2 ? steelGrad(c, cx - w, cx + w, true) : steelGrad(c, cx - w, cx + w);
  c.fill();
  ink(c, 2.4);
  // brow band (gilt)
  c.fillStyle = C.gold1;
  c.fillRect(cx - w, y - h + 7, w * 2, 3);
  if (z > -0.3) {
    // the visor: a T-slit, dark, with a faint cold glint; it sits toward the way he faces
    const vx = cx + k * (w - 5);
    const vw = lerp(10, 5, k);
    c.fillStyle = '#05070b';
    c.fillRect(vx - vw, y - h + 12, vw * 2, 3.6);
    c.fillRect(vx - 1.8, y - h + 12, 3.6, 11);
    c.fillStyle = withAlpha('#9fd6ff', 0.75);
    c.fillRect(vx - vw * 0.7, y - h + 12.8, vw * 0.5, 1.4);
    // breaths
    c.fillStyle = '#10141b';
    for (let i = 0; i < 3; i++) {
      circle(c, vx + (i - 1) * 3.4 + k * 2, y - 6, 0.9);
      c.fill();
    }
  } else {
    // back of the helm: a riveted seam
    c.fillStyle = C.steel1;
    c.fillRect(cx - 1, y - h + 10, 2, h - 12);
    c.fillStyle = C.steel3;
    for (let i = 0; i < 3; i++) {
      circle(c, cx, y - h + 14 + i * 5, 1.1);
      c.fill();
    }
  }
  // highlight
  c.fillStyle = withAlpha(C.steel4, 0.7);
  roundRect(c, cx - w + 3, y - h + 2, 3, h - 6, 1.5);
  c.fill();
}

// ---------------------------------------------------------------- shield

/** The tower shield's outline, grown by `g`. */
function shieldPath(c: Ctx, g = 0): void {
  const w = 22 + g;
  const h = 35 + g;
  c.beginPath();
  c.moveTo(-w, -h + 5);
  c.quadraticCurveTo(0, -h - 4, w, -h + 5);
  c.lineTo(w, h - 15);
  c.quadraticCurveTo(w, h - 2, 0, h + 4);
  c.quadraticCurveTo(-w, h - 2, -w, h - 15);
  c.closePath();
}

/** Tower shield, face out: polished silver, a deep blue cross, a gilt rim. Anchor at its centre. */
function shieldFront(c: Ctx): void {
  shieldPath(c);
  c.fillStyle = linear(c, -22, -10, 22, 12, [[0, '#8fa3bb'], [0.28, '#dfe9f4'], [0.46, '#ffffff'], [0.62, '#c3d2e2'], [1, '#6f849d']]);
  c.fill();
  ink(c, 4);
  c.save();
  shieldPath(c);
  c.clip();
  // the cross
  c.fillStyle = C.blue1;
  c.fillRect(-4.5, -40, 9, 84);
  c.fillRect(-24, -11, 48, 9);
  c.fillStyle = withAlpha(C.blue2, 0.9);
  c.fillRect(-4.5, -40, 3, 84);
  c.fillRect(-24, -11, 48, 2.5);
  // old dents: everything he ever took from the front
  c.strokeStyle = withAlpha(C.steel1, 0.55);
  c.lineWidth = 1.3;
  for (const [x, y, dx, dy] of [[-16, 6, 7, 4], [8, 16, 8, -5], [9, -24, 7, 5], [-15, -22, 5, -4]]) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + dx, y + dy);
    c.stroke();
  }
  c.restore();
  // gilt rim
  shieldPath(c, -2);
  c.strokeStyle = C.gold1;
  c.lineWidth = 3;
  c.stroke();
  // boss and rivets
  circle(c, 0, -6.5, 7);
  c.fillStyle = radial(c, -2, -9, 0, 7, [[0, C.gold2], [1, C.gold0]]);
  c.fill();
  ink(c, 1.8);
  c.fillStyle = C.gold2;
  for (const [x, y] of [[-17, -25], [17, -25], [-17, 15], [17, 15]]) {
    circle(c, x, y, 1.8);
    c.fill();
  }
}

/** Tower shield from behind: planks and straps in a broad steel rim. */
function shieldBack(c: Ctx): void {
  shieldPath(c);
  c.fillStyle = linear(c, -22, 0, 22, 0, [[0, C.wood0], [0.5, C.wood1], [1, C.wood0]]);
  c.fill();
  ink(c, 4);
  c.save();
  shieldPath(c);
  c.clip();
  c.strokeStyle = withAlpha(C.ink, 0.55);
  c.lineWidth = 1.2;
  for (let x = -15; x < 22; x += 7.5) {
    c.beginPath();
    c.moveTo(x, -38);
    c.lineTo(x, 40);
    c.stroke();
  }
  c.fillStyle = C.leather;
  c.fillRect(-22, -14, 44, 6);
  c.fillRect(-22, 8, 44, 6);
  c.restore();
  shieldPath(c, -2.2);
  c.strokeStyle = C.steel3;
  c.lineWidth = 4;
  c.stroke();
  shieldPath(c, -3.2);
  c.strokeStyle = C.steel4;
  c.lineWidth = 1.2;
  c.stroke();
}

/** Shield from the side: its curved face bulges toward +x (the view mirrors it), so the armoured side still shows silver. */
function shieldEdge(c: Ctx): void {
  c.beginPath();
  c.moveTo(-6, -32);
  c.quadraticCurveTo(2, -40, 7, -31);
  c.quadraticCurveTo(15, 0, 6, 33);
  c.quadraticCurveTo(0, 41, -6, 34);
  c.quadraticCurveTo(1, 0, -6, -32);
  c.closePath();
  c.fillStyle = linear(c, -6, 0, 13, 0, [[0, C.wood0], [0.25, C.steel1], [0.4, '#c3d2e2'], [0.75, '#ffffff'], [1, '#8fa3bb']]);
  c.fill();
  ink(c, 4);
  c.fillStyle = C.blue1;
  c.beginPath();
  c.moveTo(1, -11);
  c.lineTo(11, -11);
  c.lineTo(11.6, -2);
  c.lineTo(1.4, -2);
  c.closePath();
  c.fill();
  c.strokeStyle = C.gold1;
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(-5, -31);
  c.quadraticCurveTo(2, -38, 6, -30);
  c.moveTo(-5, 33);
  c.quadraticCurveTo(0, 38, 5, 32);
  c.stroke();
  c.fillStyle = C.gold2;
  ellipse(c, 11, -6.5, 4, 5.5, 0);
  c.fill();
  ink(c, 1.6);
}

/** The shield lying on the flagstones (defeat). */
function shieldFlat(c: Ctx): void {
  c.save();
  c.scale(1, 0.45);
  c.rotate(-0.35);
  shieldFront(c);
  c.restore();
}

// ---------------------------------------------------------------- halberd

/**
 * The halberd, pointing up (-y), anchored at the grip with a gauntlet on it.
 * Rotated by the view to sweep across the ground.
 */
function halberd(c: Ctx): void {
  // shaft
  c.lineCap = 'round';
  c.strokeStyle = C.ink;
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(0, 28);
  c.lineTo(0, -98);
  c.stroke();
  c.strokeStyle = linear(c, -2, 0, 2, 0, [[0, C.wood0], [0.5, C.wood1], [1, C.wood0]]);
  c.lineWidth = 3.4;
  c.stroke();
  // bindings
  c.fillStyle = C.steel2;
  for (const y of [-70, -40, 20]) c.fillRect(-2.4, y, 4.8, 3);
  // spike
  poly(c, [-3, -100, 0, -128, 3, -100]);
  c.fillStyle = steelGrad(c, -3, 3);
  c.fill();
  ink(c, 1.6);
  // axe blade (crescent) toward +x, beak toward -x
  c.beginPath();
  c.moveTo(2, -104);
  c.quadraticCurveTo(28, -106, 30, -88);
  c.quadraticCurveTo(26, -72, 2, -74);
  c.quadraticCurveTo(10, -88, 2, -104);
  c.closePath();
  c.fillStyle = linear(c, 0, 0, 30, 0, [[0, C.steel1], [0.55, C.steel3], [0.9, C.steel4], [1, '#ffffff']]);
  c.fill();
  ink(c, 2);
  poly(c, [-2, -96, -18, -90, -2, -84]);
  c.fillStyle = C.steel2;
  c.fill();
  ink(c, 1.6);
  // the red pennon below the head
  c.beginPath();
  c.moveTo(-1, -70);
  c.quadraticCurveTo(-14, -66, -20, -56);
  c.lineTo(-12, -58);
  c.lineTo(-14, -48);
  c.quadraticCurveTo(-6, -58, -1, -58);
  c.closePath();
  c.fillStyle = C.red2;
  c.fill();
  ink(c, 1.4);
  // gauntlet on the grip
  roundRect(c, -6, -6, 12, 12, 4);
  c.fillStyle = steelGrad(c, -6, 6);
  c.fill();
  ink(c, 2);
}

/** A javelin pointing up, anchored at its middle. */
function javelin(c: Ctx): void {
  c.lineCap = 'round';
  c.strokeStyle = C.ink;
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(0, 44);
  c.lineTo(0, -40);
  c.stroke();
  c.strokeStyle = C.wood1;
  c.lineWidth = 2.6;
  c.stroke();
  poly(c, [-4.5, -38, 0, -58, 4.5, -38, 0, -34]);
  c.fillStyle = steelGrad(c, -4, 4);
  c.fill();
  ink(c, 1.6);
  // red fletching
  for (const s of [-1, 1]) {
    poly(c, [0, 34, s * 6, 44, s * 5, 50, 0, 44]);
    c.fillStyle = C.red2;
    c.fill();
    ink(c, 1.2);
  }
}

/** One of the flagstones a javelin heaves up on edge: a row of them is the wall. Anchor at its foot. */
function slab(n: number) {
  return (c: Ctx): void => {
    const [w, h, lean] = [[11, 30, 3], [10, 36, -3], [12, 25, 4], [10, 32, -1]][n];
    // the torn ground at its foot
    ellipse(c, 0, 0, w + 5, 5, 0);
    c.fillStyle = '#14171c';
    c.fill();
    // thickness, then the pale broken face
    poly(c, [-w, 1, -w + 2 + lean, -h + 7, lean - 1, -h, w - 1 + lean, -h + 5, w, 1]);
    c.fillStyle = linear(c, 0, -h, 0, 2, [[0, '#dfe4ea'], [0.35, C.stone4], [1, C.stone1]]);
    c.fill();
    ink(c, 3);
    poly(c, [w * 0.3, 0, w * 0.35 + lean, -h + 5, w - 1 + lean, -h + 5, w, 1]);
    c.fillStyle = withAlpha(C.stone0, 0.55);
    c.fill();
    c.strokeStyle = withAlpha(C.ink, 0.6);
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(-w * 0.5 + lean, -h * 0.7);
    c.lineTo(-w * 0.1, -h * 0.45);
    c.lineTo(-w * 0.45, -h * 0.2);
    c.stroke();
  };
}

/** A thin four-pointed glint: steel turning a blow. */
function glint(c: Ctx): void {
  const pts: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const r = i % 2 ? 3 : i % 4 ? 13 : 26;
    pts.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  poly(c, pts);
  c.fillStyle = '#d8ecff';
  c.fill();
  circle(c, 0, 0, 4);
  c.fillStyle = '#ffffff';
  c.fill();
}

/** A gash: a blow that bit. Lies along x. */
function gash(c: Ctx): void {
  const shape = (k: number) => {
    c.beginPath();
    c.moveTo(-34 * k, 3);
    c.quadraticCurveTo(0, -15 * k, 34 * k, -2);
    c.quadraticCurveTo(2, 2 * k, -34 * k, 3);
    c.closePath();
  };
  shape(1);
  c.fillStyle = C.gold1;
  c.fill();
  c.lineWidth = 3;
  c.lineJoin = 'round';
  c.strokeStyle = '#7d1016';
  c.stroke();
  shape(0.72);
  c.fillStyle = '#fff6d8';
  c.fill();
}

/** A torn scrap of his red cloth. */
function scrap(c: Ctx): void {
  poly(c, [-6, -3, 2, -5, 6, 0, 1, 1, 3, 5, -5, 3]);
  c.fillStyle = C.red2;
  c.fill();
  ink(c, 1.4);
}

/** A chip of pillar stone. */
function chip(c: Ctx): void {
  poly(c, [-6, 3, -4, -5, 3, -6, 7, 1, 2, 6]);
  c.fillStyle = C.stone4;
  c.fill();
  ink(c, 1.8);
}

// ---------------------------------------------------------------- yard

/** A squat yard pillar. `dmg` 0 whole, 1 split by a charge, 2 broken-headed. It stands (and blocks) in every state. */
function pillar(dmg: number) {
  return (c: Ctx): void => {
    const w = 40;
    const top = -118;
    // plinth
    roundRect(c, -w - 8, -18, (w + 8) * 2, 24, 5);
    c.fillStyle = linear(c, -w, 0, w, 0, [[0, C.stone0], [0.4, C.stone3], [1, C.stone1]]);
    c.fill();
    ink(c, 2.8);
    // shaft with fluting
    c.beginPath();
    c.moveTo(-w, -16);
    c.lineTo(-w + 4, top + 22);
    if (dmg > 1) for (const [x, y] of [[-24, 8], [-14, 24], [-2, 14], [8, 34], [20, 20], [w - 3, 40]]) c.lineTo(x, top + 14 + y);
    else c.lineTo(w - 4, top + 22);
    c.lineTo(w, -16);
    c.closePath();
    c.fillStyle = linear(c, -w, 0, w, 0, [[0, C.stone0], [0.3, C.stone2], [0.45, C.stone4], [0.75, C.stone2], [1, C.stone0]]);
    c.fill();
    ink(c, 2.8);
    c.save();
    c.clip();
    c.strokeStyle = withAlpha(C.stone0, 0.55);
    c.lineWidth = 1.5;
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(i * 10, -18);
      c.lineTo(i * 9.2, top + 20);
      c.stroke();
    }
    c.strokeStyle = withAlpha(C.mortar, 0.7);
    for (let y = -46; y > top + 22; y -= 28) {
      c.beginPath();
      c.moveTo(-w, y);
      c.lineTo(w, y);
      c.stroke();
    }
    c.restore();
    if (dmg < 2) {
      // an iron band, and the capital
      c.fillStyle = C.steel1;
      c.fillRect(-w + 3, top + 34, w * 2 - 6, 9);
      c.fillStyle = C.steel3;
      c.fillRect(-w + 3, top + 34, w * 2 - 6, 2);
      roundRect(c, -w - 10, top + 6, (w + 10) * 2, 18, 3);
      c.fillStyle = linear(c, 0, top + 6, 0, top + 24, [[0, C.stone4], [1, C.stone1]]);
      c.fill();
      ink(c, 2.8);
      roundRect(c, -w - 4, top, (w + 4) * 2, 9, 3);
      c.fillStyle = C.stone3;
      c.fill();
      ink(c, 2);
    }
    c.fillStyle = withAlpha(C.moss, 0.8);
    for (let i = 0; i < 6; i++) {
      ellipse(c, -w + 6 + i * 13, -16, 7, 3, 0);
      c.fill();
    }
    if (dmg) {
      // the split: dark and wide, a pale lip on one side
      const zig = [[-4, top + (dmg > 1 ? 34 : 4)], [7, -84], [-9, -66], [5, -46], [-6, -30], [2, -14]];
      const branch = [[7, -84, 27, -74], [-9, -66, -31, -54], [5, -46, 28, -34], [-6, -30, -26, -20]];
      for (const [lw, col, off] of [[8, C.ink, 0], [2.2, C.stone4, 4.6]] as [number, string, number][]) {
        c.beginPath();
        zig.forEach(([x, y], i) => (i ? c.lineTo(x + off, y) : c.moveTo(x + off, y)));
        c.lineWidth = lw;
        c.strokeStyle = col;
        c.stroke();
      }
      c.strokeStyle = C.ink;
      c.lineWidth = 3.6;
      for (const [x0, y0, x1, y1] of branch) {
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
      }
      // fallen pieces at its foot
      for (const [x, y, r] of [[-44, 2, 7], [-30, 6, 5], [36, 5, 8], [48, 0, 5]]) {
        poly(c, [x - r, y + r * 0.5, x - r * 0.6, y - r * 0.7, x + r * 0.5, y - r * 0.8, x + r, y + r * 0.5]);
        c.fillStyle = C.stone3;
        c.fill();
        ink(c, 1.8);
      }
    }
  };
}

function brazier(c: Ctx): void {
  // tripod
  c.strokeStyle = C.ink;
  c.lineWidth = 5;
  c.lineCap = 'round';
  for (const s of [-1, 0, 1]) {
    c.beginPath();
    c.moveTo(s * 4, -38);
    c.lineTo(s * 16, 0);
    c.stroke();
  }
  c.strokeStyle = C.steel1;
  c.lineWidth = 2.6;
  for (const s of [-1, 0, 1]) {
    c.beginPath();
    c.moveTo(s * 4, -38);
    c.lineTo(s * 16, 0);
    c.stroke();
  }
  // bowl
  c.beginPath();
  c.moveTo(-20, -48);
  c.quadraticCurveTo(0, -24, 20, -48);
  c.closePath();
  c.fillStyle = linear(c, -20, 0, 20, 0, [[0, C.steel0], [0.5, C.steel2], [1, C.steel0]]);
  c.fill();
  ink(c, 2.2);
  ellipse(c, 0, -48, 20, 5, 0);
  c.fillStyle = '#3a1a10';
  c.fill();
  ink(c, 2);
  // coals
  for (let i = 0; i < 5; i++) {
    circle(c, -12 + i * 6, -49 + (i % 2), 3);
    c.fillStyle = i % 2 ? C.fire1 : C.fire0;
    c.fill();
  }
}

function fire(n: number) {
  return (c: Ctx): void => {
    const rnd = seeded(70 + n * 13);
    for (let l = 0; l < 3; l++) {
      const col = [C.fire0, C.fire1, C.fire2][l];
      const s = 1 - l * 0.28;
      c.beginPath();
      c.moveTo(-14 * s, 0);
      const tips = 3;
      for (let i = 0; i < tips; i++) {
        const x0 = lerp(-14 * s, 14 * s, (i + 0.5) / tips) + (rnd() - 0.5) * 4;
        const hh = (26 + rnd() * 16) * s;
        c.quadraticCurveTo(x0 - 6 * s, -hh * 0.5, x0 + (rnd() - 0.5) * 6, -hh);
        c.quadraticCurveTo(x0 + 6 * s, -hh * 0.4, lerp(-14 * s, 14 * s, (i + 1) / tips), -2);
      }
      c.closePath();
      c.fillStyle = col;
      c.fill();
    }
    glow(c, 0, -10, 10, C.fire3, 0.8);
  };
}

function banner(c: Ctx): void {
  // pole and cross-bar
  c.fillStyle = C.ink;
  c.fillRect(-2.5, -120, 5, 120);
  c.fillStyle = C.wood1;
  c.fillRect(-1.2, -119, 2.4, 118);
  c.fillStyle = C.ink;
  c.fillRect(-20, -116, 40, 5);
  c.fillStyle = C.gold1;
  c.fillRect(-19, -115, 38, 3);
  circle(c, 0, -122, 4);
  c.fillStyle = C.gold2;
  c.fill();
  ink(c, 1.4);
  // the banner: red, swallow-tailed, the white cross and a blue chief
  c.beginPath();
  c.moveTo(-17, -111);
  c.lineTo(17, -111);
  c.lineTo(17, -54);
  c.lineTo(0, -64);
  c.lineTo(-17, -54);
  c.closePath();
  c.fillStyle = linear(c, -17, 0, 17, 0, [[0, C.red0], [0.5, C.red2], [1, C.red1]]);
  c.fill();
  ink(c, 2);
  c.fillStyle = C.blue1;
  c.fillRect(-16, -110, 32, 10);
  c.fillStyle = '#f1ece0';
  c.fillRect(-2.5, -98, 5, 32);
  c.fillRect(-11, -88, 22, 5);
}

function gateArch(c: Ctx): void {
  // a squat stone gatehouse arch, opening 70 wide
  const W = 66;
  roundRect(c, -W - 26, -120, (W + 26) * 2, 126, 6);
  c.fillStyle = linear(c, 0, -120, 0, 6, [[0, C.stone3], [1, C.stone1]]);
  c.fill();
  ink(c, 3);
  // blocks
  c.strokeStyle = withAlpha(C.mortar, 0.7);
  c.lineWidth = 1.5;
  for (let y = -100; y < 0; y += 20) {
    c.beginPath();
    c.moveTo(-W - 26, y);
    c.lineTo(W + 26, y);
    c.stroke();
  }
  // crenellations
  for (let i = -3; i <= 3; i++) {
    roundRect(c, i * 26 - 9, -136, 18, 18, 2);
    c.fillStyle = C.stone3;
    c.fill();
    ink(c, 2);
  }
  // the opening (cut out, drawn dark by the view behind)
  c.globalCompositeOperation = 'destination-out';
  c.beginPath();
  c.moveTo(-36, 6);
  c.lineTo(-36, -60);
  c.arc(0, -60, 36, Math.PI, 0);
  c.lineTo(36, 6);
  c.closePath();
  c.fill();
  c.globalCompositeOperation = 'source-over';
  c.beginPath();
  c.moveTo(-36, 6);
  c.lineTo(-36, -60);
  c.arc(0, -60, 36, Math.PI, 0);
  c.lineTo(36, 6);
  c.strokeStyle = C.ink;
  c.lineWidth = 4;
  c.stroke();
  // keystone shield
  c.save();
  c.translate(0, -104);
  c.scale(0.38, 0.38);
  shieldFront(c);
  c.restore();
}

function gateDark(c: Ctx): void {
  c.beginPath();
  c.moveTo(-36, 6);
  c.lineTo(-36, -60);
  c.arc(0, -60, 36, Math.PI, 0);
  c.lineTo(36, 6);
  c.closePath();
  c.fillStyle = linear(c, 0, -96, 0, 6, [[0, '#020305'], [1, '#141820']]);
  c.fill();
}

function portcullis(c: Ctx): void {
  c.strokeStyle = C.ink;
  c.lineWidth = 5;
  for (let x = -30; x <= 30; x += 10) {
    c.beginPath();
    c.moveTo(x, -96);
    c.lineTo(x, 8);
    c.stroke();
  }
  for (let y = -84; y <= 0; y += 18) {
    c.beginPath();
    c.moveTo(-34, y);
    c.lineTo(34, y);
    c.stroke();
  }
  c.strokeStyle = C.steel1;
  c.lineWidth = 2.4;
  for (let x = -30; x <= 30; x += 10) {
    c.beginPath();
    c.moveTo(x, -96);
    c.lineTo(x, 8);
    c.stroke();
  }
  for (let y = -84; y <= 0; y += 18) {
    c.beginPath();
    c.moveTo(-34, y);
    c.lineTo(34, y);
    c.stroke();
  }
  c.fillStyle = C.steel3;
  for (let x = -30; x <= 30; x += 10) {
    poly(c, [x - 3, 8, x, 16, x + 3, 8]);
    c.fill();
  }
}

function starSprite(c: Ctx): void {
  star(c, 0, 0, 5, 8, 3.4);
  c.fillStyle = C.gold2;
  c.fill();
  ink(c, 1.6);
  star(c, -1, -1, 5, 3.6, 1.5);
  c.fillStyle = '#ffffff';
  c.fill();
}

function trophy(c: Ctx): void {
  c.save();
  c.scale(0.8, 0.8);
  shieldFront(c);
  c.restore();
  // a vow ribbon across it
  c.beginPath();
  c.moveTo(-26, 4);
  c.quadraticCurveTo(0, 14, 26, 4);
  c.lineTo(26, 12);
  c.quadraticCurveTo(0, 22, -26, 12);
  c.closePath();
  c.fillStyle = C.gold1;
  c.fill();
  ink(c, 1.8);
}

/** Bust for the level select: helm, crest, the shield brought up, the halberd at his shoulder. */
function portrait(c: Ctx): void {
  c.save();
  c.translate(40, 74);
  c.rotate(0.06);
  c.scale(1.25, 1.25);
  halberd(c);
  c.restore();
  c.save();
  c.translate(4, 168);
  c.scale(1.9, 1.9);
  drawBody(c, 's', { f: -1 });
  c.restore();
  c.save();
  c.translate(-30, 58);
  c.rotate(-0.08);
  c.scale(1.35, 1.35);
  shieldFront(c);
  c.restore();
}

/** A soft ground shadow ellipse. */
function shadowBlob(c: Ctx): void {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 40);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.3)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.save();
  c.scale(1, 0.5);
  c.fillRect(-40, -40, 80, 80);
  c.restore();
}

// ---------------------------------------------------------------- the sheet

const S = (w: number, h: number, ax: number, ay: number, draw: (c: Ctx) => void, flash = false, shadow?: number): SpriteDef => ({ w, h, ax, ay, draw, flash, shadow });

export const BODY_W = 110;
export const BODY_H = 150;
const BAY = 138 / 150;

export function priorSprites(): Record<string, SpriteDef> {
  const out: Record<string, SpriteDef> = {};
  const dirs: Dir[] = ['s', 'se', 'e', 'ne', 'n'];
  for (const d of dirs) {
    for (let f = 0; f < 4; f++) out[`prior_${d}_${f}`] = S(BODY_W, BODY_H, 0.5, BAY, (c) => drawBody(c, d, { f }), true);
    out[`prior_${d}_kick`] = S(BODY_W, BODY_H, 0.5, BAY, (c) => drawBody(c, d, { f: -1, kick: 1 }), true);
    out[`prior_${d}_lean`] = S(BODY_W, BODY_H, 0.5, BAY, (c) => drawBody(c, d, { f: 1, lean: 1 }), true);
    out[`prior_${d}_stun`] = S(BODY_W, BODY_H, 0.5, BAY, (c) => drawBody(c, d, { f: -1, stun: true }), true);
    out[`prior_${d}_throw`] = S(BODY_W, BODY_H, 0.5, BAY, (c) => drawBody(c, d, { f: -1, throwArm: 1 }), true);
  }
  out.prior_kneel = S(BODY_W, BODY_H, 0.5, BAY, (c) => drawBody(c, 'se', { f: -1, kneel: true }));
  out.prior_shield = S(56, 86, 0.5, 0.5, shieldFront, true);
  out.prior_shield_back = S(56, 86, 0.5, 0.5, shieldBack, true);
  out.prior_shield_edge = S(38, 84, 0.5, 0.5, shieldEdge, true);
  out.prior_shield_flat = S(70, 50, 0.5, 0.5, shieldFlat);
  out.prior_halberd = S(56, 164, 24 / 56, 132 / 164, (c) => halberd(c), true);
  out.prior_javelin = S(18, 112, 0.5, 58 / 112, javelin);
  for (let i = 0; i < 4; i++) out[`prior_slab_${i}`] = S(40, 46, 0.5, 38 / 46, slab(i));
  out.prior_glint = S(56, 56, 0.5, 0.5, glint);
  out.prior_gash = S(76, 28, 0.5, 0.6, gash);
  out.prior_scrap = S(16, 14, 0.5, 0.5, scrap);
  out.prior_chip = S(18, 16, 0.5, 0.5, chip);
  for (let i = 0; i < 3; i++) out[`prior_pillar_${i}`] = S(124, 140, 0.5, 124 / 140, pillar(i));
  out.prior_brazier = S(48, 60, 0.5, 56 / 60, brazier);
  for (let i = 0; i < 3; i++) out[`prior_fire_${i}`] = S(40, 50, 0.5, 46 / 50, fire(i));
  out.prior_banner = S(44, 132, 0.5, 128 / 132, banner);
  out.prior_gate = S(200, 146, 0.5, 136 / 146, gateArch);
  out.prior_gate_dark = S(80, 110, 0.5, 100 / 110, gateDark);
  out.prior_portcullis = S(76, 116, 0.5, 98 / 116, portcullis);
  out.prior_star = S(20, 20, 0.5, 0.5, starSprite);
  out.prior_trophy = S(60, 72, 0.5, 0.5, trophy);
  out.prior_portrait = S(150, 150, 0.5, 0.5, portrait);
  out.prior_shadow = S(84, 44, 0.5, 0.5, shadowBlob);
  return out;
}

// ---------------------------------------------------------------- floor

/** Flagstones of the Prior's Yard: broad grey-blue slabs seen from above, dark mortar, moss in the joints. Wraps on both axes. */
export function drawYardTile(c: Ctx, size = 256): void {
  const rnd = seeded(4011);
  c.fillStyle = '#23272e';
  c.fillRect(0, 0, size, size);
  const rows = [58, 72, 54, 72];
  const cuts = [
    [0, 88, 146],
    [36, 104, 196],
    [14, 100, 168],
    [58, 122, 216],
  ];
  const tones = ['#414853', '#464d59', '#3d444e', '#4a515d'];
  let y = 0;
  rows.forEach((h, r) => {
    const cs = cuts[r];
    cs.forEach((x0, i) => {
      const w = (i + 1 < cs.length ? cs[i + 1] : cs[0] + size) - x0;
      const tone = tones[Math.floor(rnd() * tones.length)];
      const seeds = Array.from({ length: 16 }, () => rnd());
      for (const off of [0, -size]) {
        const x = x0 + off;
        if (x + w < 0 || x > size) continue;
        roundRect(c, x + 1.6, y + 1.6, w - 3.2, h - 3.2, 5);
        c.fillStyle = tone;
        c.fill();
        // worn hollow in the middle, a soft chamfer all round: flat stone, not a wall
        c.strokeStyle = withAlpha('#7d8694', 0.16);
        c.lineWidth = 1.6;
        c.stroke();
        ellipse(c, x + w * 0.5, y + h * 0.5, w * 0.34, h * 0.3, 0);
        c.fillStyle = withAlpha('#5a626f', 0.08);
        c.fill();
        for (let k = 0; k < 5; k++) {
          c.fillStyle = withAlpha(k % 2 ? '#5f6875' : '#2b3037', 0.5);
          c.fillRect(x + 5 + seeds[k * 2] * (w - 10), y + 5 + seeds[k * 2 + 1] * (h - 10), 2, 1.6);
        }
        if (seeds[10] < 0.24) {
          c.strokeStyle = withAlpha('#23272e', 0.85);
          c.lineWidth = 1.4;
          c.beginPath();
          const cx = x + w * (0.25 + seeds[11] * 0.5);
          c.moveTo(cx, y + 2);
          c.lineTo(cx + (seeds[12] - 0.5) * 18, y + h * 0.4);
          c.lineTo(cx + (seeds[13] - 0.5) * 34, y + h - 3);
          c.stroke();
        }
        if (seeds[14] < 0.45) {
          c.fillStyle = withAlpha(C.moss, 0.42);
          ellipse(c, x + w * seeds[15], y + h - 2, 9, 2.6, 0);
          c.fill();
          ellipse(c, x + w - 1.5, y + h * 0.75, 2.4, 7, 0);
          c.fill();
        }
      }
    });
    y += h;
  });
}

/** The yard's light: dark at the edges. */
export function drawYardVignette(c: Ctx, size = 512): void {
  const g = c.createRadialGradient(size / 2, size / 2, size * 0.12, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.7, 'rgba(6,8,14,0.35)');
  g.addColorStop(1, 'rgba(6,8,14,0.85)');
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
}

export { TAU };

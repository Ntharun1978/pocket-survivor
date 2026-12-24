/**
 * Level 3 art: Sexton Marrowbell and the Belled Yard, all painted with
 * Canvas2D. Palette: an autumn graveyard under a full moon. Blue-green night
 * grass, ochre leaves, violet moon-mist; the Sexton in plum and rust, his
 * lantern-skull the palest thing in the yard. The only warm light is a lit
 * lamp-post, and scarlet is kept for danger alone.
 *
 * Sexton frames face right, anchored at his feet. He is drawn from one
 * parametric figure (`sexton(c, pose)`) so every animation frame keeps the
 * same silhouette: a tall stooped gravedigger in a long coat, a lantern for
 * a skull, a spade and a hand-bell.
 */
import type { SpriteDef } from '../../../../art/atlas';
import { circle, ellipse, glow, linear, poly, radial, seeded, TAU, withAlpha, type Ctx } from '../../../../art/draw';

export const SC = {
  bg: '#0b0f1a',
  out: '#100b0e',
  grass0: '#16222b',
  grass1: '#22373e',
  grass2: '#30494a',
  grass3: '#4a6a62',
  grass4: '#7b9a8c',
  leaf0: '#6d4520',
  leaf1: '#a06d2a',
  leaf2: '#c9a04c',
  soil0: '#1d1719',
  soil1: '#2d2322',
  soil2: '#46362f',
  soil3: '#6b5444',
  bone0: '#8e8068',
  bone1: '#c9bc9e',
  bone2: '#ece2c8',
  rust0: '#4a2216',
  rust1: '#7c3b22',
  rust2: '#b5612f',
  coat0: '#221a30',
  coat1: '#43325a',
  coat2: '#735c8e',
  moon: '#e6eaff',
  iron0: '#1c1f27',
  iron1: '#363b48',
  iron2: '#5e6677',
  bronze0: '#5c3d1a',
  bronze1: '#9a6b2c',
  bronze2: '#d9a95a',
  bronze3: '#f6dc9a',
  cold0: '#5a63b8',
  cold1: '#aab6ff',
  cold2: '#eef1ff',
  mist: '#9aa2d8',
  stone0: '#3b4049',
  stone1: '#5a6170',
  stone2: '#838b99',
  moss: '#4d6a5e',
  warm1: '#ffb54d',
  warm2: '#ffe2a0',
} as const;

// numeric colours for tints
export const SCN = {
  bell: 0xd9a95a,
  cold: 0xaab6ff,
  coldHot: 0xeef1ff,
  dirt: 0x7a604c,
  bone: 0xece2c8,
  warm: 0xffc46a,
  mist: 0x9aa2d8,
  leaf: 0xc9a04c,
  /** Scarlet: nothing else in the yard, on Wick or in his powers is this colour. */
  danger: 0xff3347,
  dangerHot: 0xffd2b8,
  /** A bell that will ring last: the same scarlet, banked. */
  dangerLow: 0xb03a5e,
  rust: 0xb5612f,
};

type Pt = [number, number];

function outline(c: Ctx, w = 1.6, col: string = SC.out): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
}

function path(c: Ctx, pts: Pt[]): void {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
}

function stroke(c: Ctx, pts: Pt[], w: number, col: string): void {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.lineWidth = w;
  c.strokeStyle = col;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
}

/** A tapered limb between two points, outlined. */
function limb(c: Ctx, a: Pt, b: Pt, w0: number, w1: number, fill: string | CanvasGradient, lw = 1.5): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  c.beginPath();
  c.moveTo(a[0] + nx * w0, a[1] + ny * w0);
  c.lineTo(b[0] + nx * w1, b[1] + ny * w1);
  c.arc(b[0], b[1], w1, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI);
  c.lineTo(a[0] - nx * w0, a[1] - ny * w0);
  c.arc(a[0], a[1], w0, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  outline(c, lw);
}

/** Point along a from->b at distance t (0..1) plus a perpendicular offset. */
function along(a: Pt, b: Pt, t: number, off = 0): Pt {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.hypot(dx, dy) || 1;
  return [a[0] + dx * t - (dy / d) * off, a[1] + dy * t + (dx / d) * off];
}

// ================================================================ pieces

/** The spade: a long haft from `grip` along angle `a` (0 = blade straight down), blade at the far end. */
function spade(c: Ctx, gx: number, gy: number, a: number, len: number, dirt = false): void {
  const ux = Math.sin(a);
  const uy = Math.cos(a);
  const top: Pt = [gx - ux * 22, gy - uy * 22];
  const end: Pt = [gx + ux * len, gy + uy * len];
  // D-grip at the top
  c.save();
  c.translate(top[0], top[1]);
  c.rotate(-a);
  c.beginPath();
  c.ellipse(0, -4, 6, 5, 0, 0, TAU);
  c.lineWidth = 4.6;
  c.strokeStyle = SC.out;
  c.stroke();
  c.lineWidth = 2.4;
  c.strokeStyle = SC.rust1;
  c.stroke();
  c.restore();
  // haft
  stroke(c, [top, end], 5.6, SC.out);
  stroke(c, [top, end], 3.2, '#6b4a2e');
  stroke(c, [along(top, end, 0.05, -0.8), along(top, end, 0.95, -0.8)], 1, '#9a7148');
  // blade (rusted iron, a spade's square shoulders and a worn point)
  c.save();
  c.translate(end[0], end[1]);
  c.rotate(-a);
  const blade: Pt[] = [[-10, -2], [10, -2], [11, 14], [7, 24], [0, 28], [-7, 24], [-11, 14]];
  path(c, blade);
  c.fillStyle = linear(c, -10, 0, 10, 24, [[0, SC.iron2], [0.45, SC.iron1], [1, SC.rust0]]);
  c.fill();
  outline(c, 1.8);
  // rust bloom and a bright worn edge
  c.save();
  path(c, blade);
  c.clip();
  c.fillStyle = withAlpha(SC.rust1, 0.75);
  ellipse(c, 4, 15, 7, 9, 0.4);
  c.fill();
  c.fillStyle = withAlpha(SC.rust2, 0.5);
  ellipse(c, -4, 6, 3, 4, 0);
  c.fill();
  c.restore();
  stroke(c, [[-6, 24], [0, 27.5], [6, 24]], 1.2, withAlpha('#c6cdd8', 0.8));
  // socket collar
  c.fillStyle = SC.iron1;
  c.fillRect(-3.5, -7, 7, 6);
  c.strokeStyle = SC.out;
  c.lineWidth = 1.2;
  c.strokeRect(-3.5, -7, 7, 6);
  if (dirt) {
    c.fillStyle = SC.soil3;
    ellipse(c, 0, 4, 12, 7, 0);
    c.fill();
    outline(c, 1.4);
    c.fillStyle = SC.soil2;
    for (const [x, y, r] of [[-5, 2, 3], [4, 1, 3.5], [0, -1, 2.5]] as [number, number, number][]) {
      circle(c, x, y, r);
      c.fill();
    }
  }
  c.restore();
}

/** A hand-bell (the Sexton's own): handle up, mouth down, at (x, y) = handle grip. */
function handBell(c: Ctx, x: number, y: number, a: number, s = 1, ringing = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(s, s);
  // wooden handle
  stroke(c, [[0, -2], [0, 6]], 5, SC.out);
  stroke(c, [[0, -2], [0, 6]], 3, '#6b4a2e');
  const body: Pt[] = [[-4, 6], [4, 6], [6, 11], [7, 17], [11, 22], [-11, 22], [-7, 17], [-6, 11]];
  path(c, body);
  c.fillStyle = linear(c, -11, 0, 11, 0, [[0, SC.bronze2], [0.35, SC.bronze3], [0.6, SC.bronze1], [1, SC.bronze0]]);
  c.fill();
  outline(c, 1.6);
  stroke(c, [[-9.5, 19.5], [9.5, 19.5]], 1, withAlpha(SC.bronze0, 0.8));
  // clapper
  c.fillStyle = SC.iron1;
  circle(c, Math.sin(ringing * 9) * 3, 24, 2.4);
  c.fill();
  outline(c, 1);
  c.restore();
  if (ringing > 0) {
    // sound lines
    c.save();
    c.translate(x, y + 12 * s);
    c.strokeStyle = withAlpha(SC.cold2, 0.85 * ringing);
    c.lineWidth = 1.8;
    for (const r of [17, 25]) {
      c.beginPath();
      c.arc(0, 0, r * s, -Math.PI * 0.95, -Math.PI * 0.6);
      c.stroke();
      c.beginPath();
      c.arc(0, 0, r * s, -Math.PI * 0.4, -Math.PI * 0.05);
      c.stroke();
    }
    c.restore();
  }
}

/** The lantern-skull: a long skull caged in an iron lantern frame, cold flame behind the eyes. */
function lanternSkull(c: Ctx, x: number, y: number, tilt: number, flame: number, jaw = 0, size = 1): void {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(size, size);
  // cold light inside, seen through the sockets and the glass
  glow(c, 6, -6, 30, SC.cold1, 0.5 * flame);
  // jaw (hangs a little when he tolls)
  const jy = 9 + jaw * 4;
  path(c, [[-6, 4], [9, 4], [12, jy], [7, jy + 6], [-2, jy + 6], [-6, jy + 1]]);
  c.fillStyle = linear(c, 0, 4, 0, jy + 6, [[0, SC.bone1], [1, SC.bone0]]);
  c.fill();
  outline(c, 1.5);
  for (let i = 0; i < 4; i++) stroke(c, [[-1 + i * 3, jy - 1], [-1 + i * 3, jy + 2]], 1, SC.out);
  // cranium: long, leaning forward
  c.beginPath();
  c.moveTo(-10, 2);
  c.bezierCurveTo(-14, -10, -9, -24, 2, -25);
  c.bezierCurveTo(12, -25, 16, -14, 15, -4);
  c.lineTo(14, 3);
  c.lineTo(9, 7);
  c.lineTo(-4, 7);
  c.closePath();
  c.fillStyle = radial(c, -2, -16, 2, 26, [[0, SC.bone2], [0.55, SC.bone1], [1, SC.bone0]]);
  c.fill();
  outline(c, 1.8);
  // sockets burning cold
  for (const [ex, ey, r] of [[3.4, -5, 5.2], [12, -5, 3.9]] as [number, number, number][]) {
    c.fillStyle = SC.out;
    ellipse(c, ex, ey, r, r * 1.1, 0);
    c.fill();
    c.fillStyle = withAlpha(SC.cold1, 0.55 + 0.45 * flame);
    ellipse(c, ex + 0.4, ey + 0.4, r * 0.66, r * 0.74, 0);
    c.fill();
    c.fillStyle = withAlpha(SC.cold2, flame);
    circle(c, ex + 0.6, ey + 0.2, r * 0.36);
    c.fill();
  }
  // a hard brow over both: he is not surprised to see you
  stroke(c, [[-3, -12.5], [6, -8.6], [9, -7.6]], 3.4, SC.out);
  stroke(c, [[9.6, -8], [15.6, -10.4]], 3, SC.out);
  // nose
  path(c, [[12, -1], [14, 2], [11, 2.5]]);
  c.fillStyle = SC.out;
  c.fill();
  // moonlight along the back of the cranium
  c.beginPath();
  c.moveTo(-11, 0);
  c.bezierCurveTo(-13.5, -10, -8.5, -22.5, 1.5, -23.5);
  c.lineWidth = 2;
  c.strokeStyle = withAlpha('#ffffff', 0.85);
  c.stroke();
  // crack
  stroke(c, [[-5, -21], [-2, -15], [-5, -11]], 1, withAlpha(SC.out, 0.7));
  // iron lantern cage: a hoop round the brow, straps over the crown, a cap and ring
  c.beginPath();
  c.ellipse(2.4, -15.5, 14, 4, 0, 0.1, Math.PI - 0.1);
  c.lineWidth = 3.6;
  c.strokeStyle = SC.out;
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = SC.iron2;
  c.stroke();
  for (const sx of [-5, 9]) {
    c.beginPath();
    c.moveTo(sx, -12.4);
    c.quadraticCurveTo(sx * 0.6 + 1, -26, 2, -31);
    c.lineWidth = 2.6;
    c.strokeStyle = SC.out;
    c.stroke();
    c.lineWidth = 1.3;
    c.strokeStyle = SC.iron2;
    c.stroke();
  }
  // cap
  path(c, [[-5, -29], [9, -29], [6, -34], [-2, -34]]);
  c.fillStyle = SC.iron1;
  c.fill();
  outline(c, 1.4);
  // ring handle
  c.beginPath();
  c.arc(2, -39, 5, 0, TAU);
  c.lineWidth = 3.4;
  c.strokeStyle = SC.out;
  c.stroke();
  c.lineWidth = 1.8;
  c.strokeStyle = SC.iron2;
  c.stroke();
  // a wisp of cold flame escaping the cap
  if (flame > 0.2) {
    c.fillStyle = withAlpha(SC.cold1, 0.6 * flame);
    c.beginPath();
    c.moveTo(-1, -34);
    c.quadraticCurveTo(2, -44 - flame * 6, 5, -34);
    c.closePath();
    c.fill();
  }
  c.restore();
}

// ================================================================ the Sexton

export interface Pose {
  /** Lean of the whole body forward (+) in radians. */
  lean: number;
  /** Walk phase 0..1 (legs). -1 = standing square. */
  step: number;
  bob: number;
  /** Back hand (holds the spade): position relative to the hips, and the spade's angle and whether dirt is on it. */
  sh: Pt;
  sa: number;
  dirt?: boolean;
  /** Spade drawn in front of the body. */
  sFront?: boolean;
  /** Front hand position relative to the hips, the bell's angle, and whether it rings. */
  fh: Pt;
  ba: number;
  ring?: number;
  /** Front hand holds a small sowing bell instead of nothing (throw). */
  throwBell?: number;
  /** Lantern brightness 0..1. */
  flame: number;
  jaw?: number;
  /** Hem sway (-1..1). */
  hem: number;
  /** Front hand empty (bell hung at the belt). */
  bellBelt?: boolean;
}

const HIP: Pt = [0, -40];
/** His head is drawn large: at phone size it is what says who he is. */
const SKULL = 1.32;
/** Horizontal cut of his coat and mantle. */
const WIDE = 1.3;

function sexton(c: Ctx, p: Pose): void {
  const lean = p.lean;
  // feet and legs (thin, in worn boots), below the coat
  const ph = p.step < 0 ? 0 : p.step * TAU;
  const swing = p.step < 0 ? 0 : 1;
  const fA: Pt = [Math.sin(ph) * 11 * swing + 3, -Math.max(0, Math.cos(ph)) * 4 * swing];
  const fB: Pt = [-Math.sin(ph) * 11 * swing - 3, -Math.max(0, -Math.cos(ph)) * 4 * swing];
  const hip: Pt = [HIP[0] + lean * 6, HIP[1] + p.bob];
  for (const [f, back] of [[fB, true], [fA, false]] as [Pt, boolean][]) {
    const knee: Pt = [(hip[0] + f[0]) / 2 + 4, (hip[1] + f[1]) / 2];
    limb(c, [hip[0] + (back ? -3 : 3), hip[1]], knee, 3.6, 3, back ? SC.coat0 : SC.coat1, 1.4);
    limb(c, knee, [f[0], f[1] - 5], 3, 2.6, back ? SC.coat0 : SC.coat1, 1.4);
    // boot
    path(c, [[f[0] - 5, f[1] - 7], [f[0] + 3, f[1] - 7], [f[0] + 10, f[1] - 2], [f[0] + 10, f[1] + 1], [f[0] - 5, f[1] + 1]]);
    c.fillStyle = back ? '#1b1416' : '#2e2224';
    c.fill();
    outline(c, 1.4);
  }

  c.save();
  // the body pivots at the hips
  c.translate(hip[0], hip[1]);
  c.rotate(lean);
  const sh: Pt = [p.sh[0] - hip[0], p.sh[1] - hip[1]];
  const fh: Pt = [p.fh[0] - hip[0], p.fh[1] - hip[1]];
  const shoulderB: Pt = [-13, -46];
  const shoulderF: Pt = [12, -45];

  // spade behind the body
  if (!p.sFront) spade(c, sh[0], sh[1], p.sa, 58, p.dirt);
  // back arm (bony hand on the spade)
  limb(c, shoulderB, along(shoulderB, sh, 0.5, -3), 4.5, 3.8, SC.coat0, 1.4);
  limb(c, along(shoulderB, sh, 0.5, -3), sh, 3.8, 3.2, SC.coat0, 1.4);
  c.fillStyle = SC.bone1;
  circle(c, sh[0], sh[1], 3.6);
  c.fill();
  outline(c, 1.2);

  // everything he wears is cut wide: narrow boots, broad back
  c.save();
  c.scale(WIDE, 1);
  // the long coat: high collar, narrow shoulders, a hem that flares to the shins
  const sw = p.hem * 4;
  const hemPts: Pt[] = [];
  const hw0 = -22 + sw;
  const hw1 = 21 + sw;
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = hw1 + (hw0 - hw1) * t;
    const y = 22 + (i % 2 ? 6 : 0) + Math.sin(i * 2.3) * 1.5;
    hemPts.push([x, y]);
  }
  const coat: Pt[] = [[-9, -52], [9, -53], [13, -40], [14, -14], hemPts[0], ...hemPts.slice(1), [-16, -12], [-14, -40]];
  path(c, coat);
  c.fillStyle = linear(c, -18, -50, 18, 26, [[0, SC.coat2], [0.35, SC.coat1], [1, SC.coat0]]);
  c.fill();
  outline(c, 2);
  // rust lining showing at the opening, and the patched seam
  c.save();
  path(c, coat);
  c.clip();
  path(c, [[4, -40], [9, -40], [hemPts[1][0], 30], [hemPts[2][0] + 4, 30]]);
  c.fillStyle = SC.rust1;
  c.fill();
  stroke(c, [[6, -38], [hemPts[1][0] - 2, 26]], 1.2, SC.rust2);
  // the moon falls on his back: a broad pale plane, so he never sinks into the yard
  path(c, [[-10, -52], [-2, -50], [-7, -12], [-9 + sw, 30], [-24 + sw, 30], [-18, -12], [-16, -40]]);
  c.fillStyle = withAlpha(SC.cold1, 0.28);
  c.fill();
  // folds
  stroke(c, [[-6, -30], [-10, 24]], 1.4, withAlpha(SC.out, 0.55));
  stroke(c, [[0, -26], [-1, 26]], 1.2, withAlpha(SC.out, 0.4));
  stroke(c, [[-12, -40], [-14, -8]], 2, withAlpha(SC.coat2, 0.6));
  // a patch
  c.fillStyle = withAlpha(SC.rust0, 0.9);
  c.fillRect(-12, 4, 7, 6);
  c.strokeStyle = withAlpha(SC.bone0, 0.6);
  c.lineWidth = 0.8;
  c.setLineDash([1.5, 1.5]);
  c.strokeRect(-12, 4, 7, 6);
  c.setLineDash([]);
  c.restore();
  // the bright edge of that moonlight
  stroke(c, [[-13.4, -40], [-15.2, -12], [hemPts[n][0] + 1.4, hemPts[n][1] - 1]], 2.2, withAlpha(SC.moon, 0.95));
  // rope belt with a ring of keys
  stroke(c, [[-14, -18], [13, -20]], 3.4, SC.out);
  stroke(c, [[-14, -18], [13, -20]], 1.8, SC.bone0);
  c.beginPath();
  c.arc(-6, -13, 3, 0, TAU);
  c.lineWidth = 1.4;
  c.strokeStyle = SC.iron2;
  c.stroke();
  stroke(c, [[-7, -10], [-8, -4]], 1.4, SC.iron2);
  // the bell hung at the belt when his hand is busy
  if (p.bellBelt) {
    c.save();
    c.scale(1 / WIDE, 1);
    handBell(c, 13, -19, 0.25, 0.75);
    c.restore();
  }
  // buttons
  c.fillStyle = SC.bronze1;
  for (const y of [-42, -34, -26]) {
    circle(c, 3, y, 1.4);
    c.fill();
  }
  // a strap of small bells across his chest: tomorrow's sowing
  stroke(c, [[-11, -44], [12, -22]], 4, SC.out);
  stroke(c, [[-11, -44], [12, -22]], 2.2, SC.rust0);
  for (const t of [0.42, 0.68, 0.94]) {
    const [bx, by] = along([-11, -44], [12, -22], t);
    c.save();
    c.scale(1 / WIDE, 1);
    handBell(c, bx * WIDE, by - 2 + Math.abs(p.hem) * 0.6, -lean + p.hem * 0.25, 0.46);
    c.restore();
  }
  // the mantle: a short ragged cape, rust-brown, that gives him his shoulders
  const mw = p.hem * 1.5;
  const mantle: Pt[] = [[-7, -60], [8, -59], [17, -47], [19 + mw, -33], [14, -36], [11 + mw, -30], [6, -36], [1 + mw, -30], [-4, -35], [-9 + mw, -27], [-13, -33], [-20 + mw, -25], [-19, -44]];
  path(c, mantle);
  c.fillStyle = linear(c, -18, -56, 18, -30, [[0, '#c9824a'], [0.45, SC.rust1], [1, SC.rust0]]);
  c.fill();
  outline(c, 1.9);
  stroke(c, [[-7, -58.5], [-17.4, -44], [-18.4 + mw, -28.5]], 2.2, withAlpha(SC.moon, 0.95));
  stroke(c, [[-6, -52], [-9, -36]], 1.1, withAlpha(SC.out, 0.45));
  stroke(c, [[3, -52], [4, -38]], 1.1, withAlpha(SC.out, 0.45));
  // high collar
  path(c, [[-10, -54], [-8, -65], [2, -61], [11, -65], [12, -54], [1, -50]]);
  c.fillStyle = SC.coat1;
  c.fill();
  outline(c, 1.6);
  stroke(c, [[-8.6, -56], [-7, -63]], 1.6, withAlpha(SC.moon, 0.8));

  c.restore();

  // neck and the lantern-skull, thrust forward
  stroke(c, [[2, -54], [6, -62]], 4.5, SC.out);
  stroke(c, [[2, -54], [6, -62]], 2.4, SC.bone0);
  lanternSkull(c, 7, -72, 0.12, p.flame, p.jaw ?? 0, SKULL);

  // spade in front (digging, tossing)
  if (p.sFront) {
    spade(c, sh[0], sh[1], p.sa, 58, p.dirt);
    c.fillStyle = SC.bone1;
    circle(c, sh[0], sh[1], 3.6);
    c.fill();
    outline(c, 1.2);
  }

  // front arm: holds the hand-bell, or throws
  const elbow = along(shoulderF, fh, 0.5, 4);
  limb(c, shoulderF, elbow, 4.6, 4, SC.coat1, 1.5);
  limb(c, elbow, fh, 4, 3.2, SC.coat1, 1.5);
  // cuff
  c.fillStyle = SC.rust1;
  circle(c, along(elbow, fh, 0.82)[0], along(elbow, fh, 0.82)[1], 3.6);
  c.fill();
  outline(c, 1.1);
  // bony hand
  c.fillStyle = SC.bone1;
  circle(c, fh[0], fh[1], 3.4);
  c.fill();
  outline(c, 1.2);
  if (p.throwBell) {
    c.save();
    c.translate(fh[0] + 2, fh[1] - 4);
    handBell(c, 0, -6, 0.6, 0.55 * p.throwBell);
    c.restore();
  }
  if (!p.bellBelt && !p.throwBell) handBell(c, fh[0], fh[1], p.ba, 1, p.ring ?? 0);
  c.restore();
}

const BASE: Pose = {
  lean: 0.18,
  step: -1,
  bob: 0,
  sh: [-10, -64],
  sa: Math.PI - 0.5,
  fh: [12, -34],
  ba: 0.15,
  flame: 0.7,
  hem: 0,
};

function pose(o: Partial<Pose>): Pose {
  return { ...BASE, ...o };
}

/** Every Sexton frame by name (without the `sexton_` prefix). */
export function sextonPoses(): Record<string, Pose> {
  const P: Record<string, Pose> = {};
  // walking: the spade over his back shoulder, blade up behind his head
  for (let i = 0; i < 4; i++) {
    const s = i / 4;
    P['walk_' + 'abcd'[i]] = pose({
      step: s,
      bob: Math.abs(Math.sin(s * TAU)) * -2,
      hem: Math.sin(s * TAU),
      sh: [-6, -66],
      sa: Math.PI + 0.55,
      fh: [10 + Math.sin(s * TAU) * 4, -33],
      ba: 0.2 - Math.sin(s * TAU) * 0.3,
      ring: 0,
    });
  }
  // standing, leaning on the spade planted beside him
  P.stand = pose({ sh: [-25, -80], sa: 0.09, lean: 0.12, fh: [12, -32], ba: 0.1 });
  P.stand_b = pose({ sh: [-25, -79], sa: 0.09, lean: 0.14, fh: [12, -31], ba: 0.16, flame: 0.9, bob: 1 });
  // sowing: reaches into his coat, then flings bells underarm
  P.sow_a = pose({ sh: [-25, -80], sa: 0.09, lean: 0.05, fh: [-4, -24], throwBell: 1, bellBelt: true, hem: -0.5 });
  P.sow_b = pose({ sh: [-25, -80], sa: 0.09, lean: 0.32, fh: [32, -52], bellBelt: true, hem: 0.7, flame: 1 });
  // digging and tossing
  P.dig_a = pose({ sFront: true, sh: [24, -68], sa: 0.42, lean: 0.4, fh: [32, -40], bellBelt: true, hem: 0.4 });
  P.dig_b = pose({ sFront: true, sh: [6, -46], sa: 0.95, lean: 0.25, fh: [14, -40], bellBelt: true, dirt: true, hem: -0.6 });
  P.dig_c = pose({ sFront: true, sh: [34, -84], sa: Math.PI - 0.8, lean: -0.1, fh: [22, -72], bellBelt: true, hem: 0.8, flame: 1 });
  // the toll: the hand-bell raised high, then rung
  P.toll_a = pose({ sh: [-25, -80], sa: 0.09, lean: -0.08, fh: [40, -116], ba: -0.5, flame: 0.9, jaw: 0.5 });
  P.toll_b = pose({ sh: [-25, -80], sa: 0.09, lean: 0.02, fh: [50, -108], ba: 0.6, ring: 1, flame: 1, jaw: 1 });
  // grave rise: the spade raised in both hands, then driven down
  P.rise_a = pose({ sFront: true, sh: [34, -104], sa: Math.PI - 0.3, lean: -0.15, fh: [32, -88], bellBelt: true, hem: -0.4, flame: 1 });
  P.rise_b = pose({ sFront: true, sh: [36, -72], sa: 0.12, lean: 0.42, fh: [38, -54], bellBelt: true, hem: 0.8, flame: 1, jaw: 0.6 });
  // spent: the lantern guttering
  P.fall = pose({ sh: [-14, -46], sa: 0.3, lean: 0.55, fh: [16, -20], ba: 0.9, flame: 0.15, jaw: 1, hem: 0.3 });
  // half out of the grave: elbows on the lip, heaving
  P.climb = pose({ sFront: true, sh: [16, -64], sa: 1.45, lean: 0.24, fh: [38, -56], bellBelt: true, hem: 0.5, flame: 0.9 });
  // on his knees, reaching up out of the soil
  P.drown = pose({ sh: [-40, -104], sa: Math.PI - 0.5, lean: -0.08, fh: [40, -122], bellBelt: true, flame: 0.3, jaw: 1, hem: -0.4 });
  return P;
}

/** Where the lantern-skull sits in each frame, from his feet (facing right). */
export function headSpots(): Record<string, Pt> {
  const out: Record<string, Pt> = {};
  const P = sextonPoses();
  for (const k of Object.keys(P)) {
    const { lean, bob } = P[k];
    const c = Math.cos(lean);
    const s = Math.sin(lean);
    out[k] = [lean * 6 + 14 * c + 80 * s, HIP[1] + bob + 14 * s - 80 * c];
  }
  return out;
}

function sextonSprite(p: Pose): SpriteDef {
  return { w: 196, h: 232, ax: 0.48, ay: 0.862, flash: true, shadow: 24, draw: (c) => sexton(c, p) };
}

// ================================================================ bells

/** A sown bell, mouth in the soil. s = size (small 0.8, medium 1, large 1.25). */
function groundBell(c: Ctx, s: number, hush: boolean): void {
  c.save();
  c.scale(s, s);
  c.rotate(-0.12);
  // soil kicked up round the lip
  c.fillStyle = SC.soil2;
  ellipse(c, 0, 1, 16, 5, 0);
  c.fill();
  outline(c, 1.2);
  const body: Pt[] = [[-5, -24], [5, -24], [8, -18], [9, -10], [14, -2], [-14, -2], [-9, -10], [-8, -18]];
  // crown loop
  c.beginPath();
  c.arc(0, -27, 3.5, Math.PI, 0);
  c.lineWidth = 3.6;
  c.strokeStyle = SC.out;
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = hush ? SC.stone1 : SC.bronze1;
  c.stroke();
  path(c, body);
  c.fillStyle = hush
    ? linear(c, -14, 0, 14, 0, [[0, SC.stone1], [0.4, SC.stone2], [1, SC.stone0]])
    : linear(c, -14, 0, 14, 0, [[0, SC.bronze1], [0.3, SC.bronze3], [0.55, SC.bronze2], [1, SC.bronze0]]);
  c.fill();
  outline(c, 1.8);
  if (!hush) {
    // verdigris and a band
    stroke(c, [[-11, -6], [11, -6]], 1.2, withAlpha(SC.bronze0, 0.9));
    c.fillStyle = withAlpha('#5e9c8a', 0.55);
    ellipse(c, 5, -14, 2.5, 5, 0.3);
    c.fill();
    stroke(c, [[-4, -21], [-6, -9]], 1.6, withAlpha('#fff3cf', 0.7));
  } else {
    // a rag wrapped round it, tied with cord
    stroke(c, [[-9, -16], [9, -12]], 2.2, SC.out);
    stroke(c, [[-9, -16], [9, -12]], 1.2, SC.bone0);
    stroke(c, [[-12, -6], [12, -8]], 1.2, withAlpha(SC.out, 0.6));
  }
  c.restore();
}

// ================================================================ the yard

function lampPost(c: Ctx, lit: boolean): void {
  // stone plinth
  path(c, [[-11, 0], [11, 0], [9, -8], [-9, -8]]);
  c.fillStyle = linear(c, 0, -8, 0, 0, [[0, SC.stone2], [1, SC.stone0]]);
  c.fill();
  outline(c, 1.6);
  // iron shaft with a twist and a crossbar
  stroke(c, [[0, -8], [0, -70]], 6.5, SC.out);
  stroke(c, [[0, -8], [0, -70]], 4, SC.iron1);
  stroke(c, [[-1, -10], [-1, -68]], 1.2, SC.iron2);
  for (let y = -16; y > -66; y -= 9) stroke(c, [[-2.5, y], [2.5, y - 3]], 1, withAlpha(SC.out, 0.6));
  stroke(c, [[-10, -66], [10, -66]], 4.5, SC.out);
  stroke(c, [[-10, -66], [10, -66]], 2.5, SC.iron2);
  // lantern head
  if (lit) glow(c, 0, -80, 34, SC.warm1, 0.55);
  path(c, [[-8, -72], [8, -72], [10, -88], [-10, -88]]);
  c.fillStyle = lit ? radial(c, 0, -80, 1, 12, [[0, '#fff6d8'], [0.5, SC.warm2], [1, SC.warm1]]) : linear(c, 0, -88, 0, -72, [[0, '#2a3242'], [1, '#141820']]);
  c.fill();
  outline(c, 1.6);
  stroke(c, [[0, -72], [0, -88]], 1.5, SC.out);
  if (!lit) stroke(c, [[-6, -85], [-4, -75]], 1.2, withAlpha(SC.mist, 0.45));
  // roof and finial
  path(c, [[-13, -88], [13, -88], [0, -98]]);
  c.fillStyle = SC.iron1;
  c.fill();
  outline(c, 1.6);
  circle(c, 0, -100, 2.4);
  c.fillStyle = SC.iron2;
  c.fill();
  outline(c, 1);
}

function headstone(c: Ctx, v: number): void {
  const r = seeded(31 + v * 7);
  c.save();
  c.rotate((r() - 0.5) * 0.14);
  let shape: () => void;
  if (v === 0) {
    shape = () => {
      c.beginPath();
      c.moveTo(-12, 0);
      c.lineTo(-12, -24);
      c.arc(0, -24, 12, Math.PI, 0);
      c.lineTo(12, 0);
      c.closePath();
    };
  } else if (v === 1) {
    shape = () => poly(c, [-3.5, 0, -3.5, -22, -11, -22, -11, -29, -3.5, -29, -3.5, -38, 3.5, -38, 3.5, -29, 11, -29, 11, -22, 3.5, -22, 3.5, 0]);
  } else if (v === 2) {
    shape = () => poly(c, [-13, 0, -13, -20, -6, -27, 2, -22, 7, -30, 13, -26, 13, 0]);
  } else {
    shape = () => poly(c, [-8, 0, -6, -34, 0, -42, 6, -34, 8, 0]);
  }
  // front face
  shape();
  c.fillStyle = linear(c, -12, -40, 12, 0, [[0, SC.stone2], [0.5, SC.stone1], [1, SC.stone0]]);
  c.fill();
  outline(c, 1.8);
  c.save();
  shape();
  c.clip();
  // lichen and moss, cracks, an epitaph's worn lines
  for (let i = 0; i < 5; i++) {
    c.fillStyle = withAlpha(i % 2 ? SC.moss : '#9aa58a', 0.45);
    circle(c, (r() - 0.5) * 22, -r() * 30, 1.5 + r() * 3);
    c.fill();
  }
  if (v !== 1 && v !== 3) for (let i = 0; i < 3; i++) stroke(c, [[-7, -20 + i * 5], [7, -20 + i * 5]], 1.1, withAlpha(SC.out, 0.45));
  stroke(c, [[r() * 6 - 3, -30], [r() * 6 - 1, -18], [r() * 6 - 4, -10]], 0.9, withAlpha(SC.out, 0.6));
  c.fillStyle = withAlpha('#000', 0.25);
  c.fillRect(-14, -8, 28, 8);
  c.restore();
  c.restore();
}

/** The grave he climbs out of. Origin: the middle of its near lip. */
function openGrave(c: Ctx): void {
  // the heap of dug earth on the far side
  c.beginPath();
  c.moveTo(-58, -40);
  c.quadraticCurveTo(-34, -66, 2, -60);
  c.quadraticCurveTo(44, -70, 62, -38);
  c.closePath();
  c.fillStyle = linear(c, 0, -66, 0, -36, [[0, SC.soil3], [1, SC.soil1]]);
  c.fill();
  outline(c, 2);
  stroke(c, [[-52, -46], [-30, -60], [0, -57]], 2, withAlpha(SC.cold1, 0.5));
  const r = seeded(9);
  for (let i = 0; i < 16; i++) {
    c.fillStyle = withAlpha(i % 3 ? SC.soil2 : SC.stone1, 0.9);
    circle(c, -44 + r() * 94, -42 - r() * 12, 1.4 + r() * 2.4);
    c.fill();
  }
  // trampled lip
  c.fillStyle = SC.soil2;
  c.beginPath();
  c.ellipse(0, -20, 62, 29, 0, 0, TAU);
  c.fill();
  outline(c, 2);
  c.fillStyle = withAlpha(SC.soil3, 0.8);
  c.beginPath();
  c.ellipse(0, -19, 58, 26, 0, 0.1, Math.PI - 0.1);
  c.fill();
  // the pit
  poly(c, [-45, -39, 43, -39, 48, -1, -49, -1]);
  c.fillStyle = linear(c, 0, -39, 0, -1, [[0, '#3a2c2a'], [0.42, '#171013'], [1, '#050406']]);
  c.fill();
  outline(c, 2.4);
  // roots and a bone in the far wall
  stroke(c, [[-32, -38], [-28, -28], [-31, -20]], 1.4, SC.soil3);
  stroke(c, [[18, -38], [21, -29], [17, -24]], 1.2, SC.soil3);
  stroke(c, [[-6, -31], [4, -28]], 3, SC.bone0);
}

/** A crooked bare tree beyond the railings, a few leaves still on it. */
function tree(c: Ctx, v: number): void {
  const r = seeded(400 + v * 13);
  const tips: Pt[] = [];
  const limbTo = (x: number, y: number, a: number, len: number, w: number, depth: number): void => {
    const x2 = x + Math.cos(a) * len;
    const y2 = y + Math.sin(a) * len;
    const mx = (x + x2) / 2 + (r() - 0.5) * len * 0.35;
    const my = (y + y2) / 2 + (r() - 0.5) * len * 0.2;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(mx, my, x2, y2);
    c.lineWidth = w;
    c.lineCap = 'round';
    c.strokeStyle = depth > 2 ? '#141a27' : '#1c2333';
    c.stroke();
    // moonlight on the upper left of every bough
    if (w > 2.4) {
      c.beginPath();
      c.moveTo(x - w * 0.3, y);
      c.quadraticCurveTo(mx - w * 0.3, my - w * 0.2, x2 - w * 0.2, y2);
      c.lineWidth = w * 0.22;
      c.strokeStyle = withAlpha(SC.cold1, 0.4);
      c.stroke();
    }
    if (depth <= 0 || len < 9) {
      tips.push([x2, y2]);
      return;
    }
    const n = depth > 3 ? 3 : 2;
    for (let i = 0; i < n; i++) limbTo(x2, y2, a + (i - (n - 1) / 2) * (0.75 + r() * 0.3) + (r() - 0.5) * 0.3, len * (0.6 + r() * 0.2), w * 0.62, depth - 1);
  };
  limbTo(0, 0, -Math.PI / 2 + (v ? 0.12 : -0.16), 52, 15, 5);
  for (const [x, y] of tips) {
    if (r() > 0.34) continue;
    c.fillStyle = withAlpha([SC.leaf0, SC.leaf1, SC.leaf2][Math.floor(r() * 3)], 0.95);
    ellipse(c, x, y + 1, 3.2, 1.9, r() * 3);
    c.fill();
  }
}

/** One fallen leaf (tinted by whoever scatters it). */
function leaf(c: Ctx): void {
  c.beginPath();
  c.moveTo(-6, 0);
  c.quadraticCurveTo(-1, -4.6, 6, 0);
  c.quadraticCurveTo(-1, 4.6, -6, 0);
  c.closePath();
  c.fillStyle = '#ffffff';
  c.fill();
  stroke(c, [[-7.5, 0.4], [4, 0]], 0.9, 'rgba(60,40,20,0.7)');
}

/** A puddle with the moon in it. */
function puddle(c: Ctx): void {
  c.beginPath();
  c.moveTo(-52, 2);
  c.bezierCurveTo(-50, -20, -18, -24, 4, -20);
  c.bezierCurveTo(30, -26, 56, -14, 52, 4);
  c.bezierCurveTo(50, 20, 20, 24, -6, 20);
  c.bezierCurveTo(-30, 24, -54, 18, -52, 2);
  c.closePath();
  c.fillStyle = linear(c, 0, -24, 0, 24, [[0, '#33427c'], [1, '#1a2340']]);
  c.fill();
  outline(c, 3, withAlpha('#0d141b', 0.6));
  c.save();
  c.clip();
  glow(c, -8, -3, 34, SC.cold1, 0.6);
  c.fillStyle = '#f3f4ff';
  ellipse(c, -8, -3, 13, 9.5, 0);
  c.fill();
  c.fillStyle = withAlpha('#b6bdea', 0.7);
  ellipse(c, -11, -5, 3.4, 2.2, 0);
  c.fill();
  ellipse(c, -4, 0, 2.4, 1.6, 0);
  c.fill();
  stroke(c, [[-30, 9], [6, 9]], 1.2, withAlpha('#dfe4ff', 0.5));
  stroke(c, [[10, 2], [36, 2]], 1.2, withAlpha('#dfe4ff', 0.35));
  c.restore();
}

/** The bust shown on the level select. */
function portrait(c: Ctx): void {
  c.save();
  c.translate(-4, 44);
  // the spade over his shoulder
  c.save();
  c.scale(1.7, 1.7);
  spade(c, -22, -2, Math.PI + 0.42, 34);
  c.restore();
  // shoulders: coat, then the mantle
  path(c, [[-62, 40], [-54, -6], [-30, -26], [26, -26], [52, -4], [62, 40]]);
  c.fillStyle = linear(c, -50, -20, 50, 40, [[0, SC.coat2], [0.4, SC.coat1], [1, SC.coat0]]);
  c.fill();
  outline(c, 3.4);
  path(c, [[-28, -36], [28, -36], [54, -4], [56, 20], [42, 10], [32, 26], [18, 10], [4, 26], [-10, 10], [-26, 28], [-38, 12], [-58, 24], [-54, -6]]);
  c.fillStyle = linear(c, -50, -30, 46, 20, [[0, '#d08a50'], [0.5, SC.rust1], [1, SC.rust0]]);
  c.fill();
  outline(c, 3.2);
  stroke(c, [[-29, -34], [-52, -5], [-56, 20]], 3.6, withAlpha(SC.moon, 0.95));
  path(c, [[-28, -26], [-24, -50], [2, -42], [30, -50], [32, -26], [2, -16]]);
  c.fillStyle = SC.coat1;
  c.fill();
  outline(c, 3);
  lanternSkull(c, 2, -44, 0.08, 1, 0.4, 1.95);
  // his bell, held up beside his jaw
  handBell(c, 46, -34, 0.3, 1.9, 0);
  c.restore();
}

function mound(c: Ctx, burst: boolean): void {
  const r = seeded(burst ? 77 : 78);
  c.fillStyle = SC.soil2;
  c.beginPath();
  c.moveTo(-34, 4);
  c.quadraticCurveTo(-30, -18, 0, -22);
  c.quadraticCurveTo(30, -18, 34, 4);
  c.closePath();
  c.fill();
  outline(c, 2);
  c.save();
  c.clip();
  c.fillStyle = SC.soil3;
  ellipse(c, -8, -14, 16, 6, -0.2);
  c.fill();
  for (let i = 0; i < 9; i++) {
    c.fillStyle = withAlpha(i % 3 ? SC.soil1 : SC.stone1, 0.8);
    circle(c, (r() - 0.5) * 56, -r() * 18, 1.2 + r() * 2.2);
    c.fill();
  }
  // cracks opening
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.2;
    stroke(c, [[0, -16], [Math.cos(a) * 16, -16 + Math.sin(a) * 6 + 8], [Math.cos(a) * 28, -4]], 1.4, SC.out);
  }
  c.restore();
  if (burst) {
    // a bony hand breaks the soil
    stroke(c, [[2, -18], [4, -34]], 4.5, SC.out);
    stroke(c, [[2, -18], [4, -34]], 2.6, SC.bone1);
    for (const [dx, dy] of [[-4, -8], [-1, -10], [3, -10], [6, -7]] as Pt[]) stroke(c, [[4, -34], [4 + dx, -34 + dy]], 1.8, SC.bone1);
  }
}

/** A lump of turf: earth, a root, the grass still on top. */
function clod(c: Ctx): void {
  const r = seeded(17);
  c.beginPath();
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    const d = 7.4 + r() * 2.6;
    if (i === 0) c.moveTo(Math.cos(a) * d, Math.sin(a) * d * 0.86);
    else c.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.86);
  }
  c.closePath();
  c.fillStyle = linear(c, -6, -8, 6, 8, [[0, SC.soil3], [1, SC.soil1]]);
  c.fill();
  outline(c, 1.6);
  c.fillStyle = SC.soil2;
  circle(c, 2.4, 2.4, 2.6);
  c.fill();
  circle(c, -3.6, 1.4, 1.6);
  c.fill();
  for (let i = 0; i < 5; i++) stroke(c, [[-5 + i * 2.4, -5.5], [-7 + i * 3, -9.5 - (i % 2) * 1.6]], 1.7, i % 2 ? SC.grass3 : SC.grass4);
  stroke(c, [[4, 6], [6, 9]], 1.1, SC.bone0);
}

/** Soft cold mist puff (drawn additively, tinted). */
function mistPuff(c: Ctx): void {
  const r = seeded(5);
  for (let i = 0; i < 7; i++) {
    const x = (r() - 0.5) * 70;
    const y = (r() - 0.5) * 22;
    const g = c.createRadialGradient(x, y, 0, x, y, 30 + r() * 18);
    g.addColorStop(0, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(x - 50, y - 50, 100, 100);
  }
}

/** Fuse tick mark for the bells (a short cold spark). */
function fuseSpark(c: Ctx): void {
  glow(c, 0, 0, 8, '#ffffff', 0.9);
}

// ================================================================ registry

export function sextonSprites(): Record<string, SpriteDef> {
  const out: Record<string, SpriteDef> = {};
  const poses = sextonPoses();
  for (const k of Object.keys(poses)) out['sexton_' + k] = sextonSprite(poses[k]);
  for (const [k, s] of [['s', 0.8], ['m', 1], ['l', 1.28]] as [string, number][]) {
    out['sexton_bell_' + k] = { w: 44, h: 50, ax: 0.5, ay: 0.82, shadow: 9 * s, draw: (c) => groundBell(c, s, false) };
    out['sexton_hush_' + k] = { w: 44, h: 50, ax: 0.5, ay: 0.82, draw: (c) => groundBell(c, s, true) };
  }
  out.sexton_flybell = { w: 30, h: 34, ax: 0.5, ay: 0.6, draw: (c) => handBell(c, 0, -14, 0, 0.8) };
  out.sexton_post_off = { w: 40, h: 110, ax: 0.5, ay: 0.95, shadow: 12, draw: (c) => lampPost(c, false) };
  out.sexton_post_on = { w: 80, h: 130, ax: 0.5, ay: 0.81, shadow: 12, draw: (c) => lampPost(c, true) };
  for (let v = 0; v < 4; v++) out['sexton_stone_' + v] = { w: 36, h: 50, ax: 0.5, ay: 0.9, shadow: 13, draw: (c) => headstone(c, v) };
  out.sexton_grave = { w: 140, h: 88, ax: 0.5, ay: 0.84, draw: openGrave };
  out.sexton_tree_0 = { w: 200, h: 210, ax: 0.5, ay: 0.95, draw: (c) => tree(c, 0) };
  out.sexton_tree_1 = { w: 200, h: 210, ax: 0.5, ay: 0.95, draw: (c) => tree(c, 1) };
  out.sexton_leaf = { w: 18, h: 12, ax: 0.5, ay: 0.5, draw: leaf };
  out.sexton_puddle = { w: 116, h: 56, ax: 0.5, ay: 0.5, draw: puddle };
  out.sexton_portrait = { w: 150, h: 150, ax: 0.5, ay: 0.55, draw: portrait };
  out.sexton_mound = { w: 76, h: 46, ax: 0.5, ay: 0.85, draw: (c) => mound(c, false) };
  out.sexton_mound_b = { w: 76, h: 60, ax: 0.5, ay: 0.85, draw: (c) => mound(c, true) };
  out.sexton_clod = { w: 26, h: 26, ax: 0.5, ay: 0.5, draw: clod };
  out.sexton_mist = { w: 140, h: 80, ax: 0.5, ay: 0.5, draw: mistPuff };
  out.sexton_spark = { w: 18, h: 18, ax: 0.5, ay: 0.5, draw: fuseSpark };
  out.sexton_icon = { w: 48, h: 48, ax: 0.5, ay: 0.5, draw: (c) => { c.translate(0, -2); handBell(c, 0, -14, 0, 1.2, 0.8); } };
  return out;
}

// ================================================================ ground

/** The Belled Yard's turf: blue-green night grass, bare earth, fallen leaves. Tiles seamlessly. */
export function sextonGround(): HTMLCanvasElement {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const c = cv.getContext('2d')!;
  c.fillStyle = SC.grass1;
  c.fillRect(0, 0, S, S);
  const r = seeded(303);
  const wrap = (x: number, y: number, rad: number, fn: (x: number, y: number) => void) => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const X = x + ox;
      const Y = y + oy;
      if (X + rad < 0 || X - rad > S || Y + rad < 0 || Y - rad > S) continue;
      fn(X, Y);
    }
  };
  // broad patches: deep grass, moonlit grass, bare earth
  for (let i = 0; i < 30; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 18 + r() * 46;
    const col = [SC.grass0, SC.grass2, SC.grass2, SC.soil1][Math.floor(r() * 4)];
    wrap(x, y, rad, (X, Y) => {
      const g = c.createRadialGradient(X, Y, 0, X, Y, rad);
      g.addColorStop(0, withAlpha(col, 0.55));
      g.addColorStop(1, withAlpha(col, 0));
      c.fillStyle = g;
      c.fillRect(X - rad, Y - rad, rad * 2, rad * 2);
    });
  }
  // the nap of the grass: short strokes, all leaning one way
  for (let i = 0; i < 1100; i++) {
    const x = r() * S;
    const y = r() * S;
    const l = 2 + r() * 4;
    c.strokeStyle = withAlpha(r() < 0.45 ? SC.grass3 : SC.grass0, 0.2 + r() * 0.35);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + l * 0.35, y - l);
    c.stroke();
  }
  // pebbles
  for (let i = 0; i < 12; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 1.5 + r() * 2.6;
    wrap(x, y, rad + 2, (X, Y) => {
      c.fillStyle = withAlpha('#000', 0.35);
      ellipse(c, X + 1, Y + 1.2, rad, rad * 0.75, 0);
      c.fill();
      c.fillStyle = r() < 0.7 ? SC.stone0 : SC.stone1;
      ellipse(c, X, Y, rad, rad * 0.75, 0);
      c.fill();
      c.fillStyle = withAlpha(SC.stone2, 0.6);
      ellipse(c, X - rad * 0.3, Y - rad * 0.3, rad * 0.4, rad * 0.25, 0);
      c.fill();
    });
  }
  // a few bone chips
  for (let i = 0; i < 2; i++) {
    const x = r() * S;
    const y = r() * S;
    const a = r() * TAU;
    wrap(x, y, 8, (X, Y) => {
      c.save();
      c.translate(X, Y);
      c.rotate(a);
      c.fillStyle = withAlpha(SC.bone1, 0.55);
      c.fillRect(-4, -1, 8, 2);
      circle(c, -4, 0, 1.6);
      c.fill();
      circle(c, 4, 0, 1.6);
      c.fill();
      c.restore();
    });
  }
  // frost-pale grass tufts
  for (let i = 0; i < 22; i++) {
    const x = r() * S;
    const y = r() * S;
    const n = 3 + Math.floor(r() * 4);
    wrap(x, y, 10, (X, Y) => {
      for (let k = 0; k < n; k++) {
        const a = -Math.PI / 2 + (k / (n - 1) - 0.5) * 1.3;
        const l = 4 + r() * 5;
        c.strokeStyle = withAlpha(k % 2 ? SC.grass3 : SC.grass4, 0.7);
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(X, Y);
        c.quadraticCurveTo(X + Math.cos(a) * l * 0.5, Y + Math.sin(a) * l * 0.6, X + Math.cos(a) * l, Y + Math.sin(a) * l);
        c.stroke();
      }
    });
  }
  // fallen leaves, muted: colour for the floor, never bright enough to be a mark
  for (let i = 0; i < 26; i++) {
    const x = r() * S;
    const y = r() * S;
    const a = r() * TAU;
    const sc = 0.7 + r() * 0.5;
    const col = [SC.leaf0, SC.leaf0, SC.leaf1, SC.leaf1, SC.leaf2][Math.floor(r() * 5)];
    const al = 0.55 + r() * 0.3;
    wrap(x, y, 9, (X, Y) => {
      c.save();
      c.translate(X, Y);
      c.rotate(a);
      c.scale(sc, sc);
      c.fillStyle = 'rgba(6,10,16,0.4)';
      ellipse(c, 0.8, 1.6, 6, 2.6, 0);
      c.fill();
      c.beginPath();
      c.moveTo(-6, 0);
      c.quadraticCurveTo(-1, -4.4, 6, 0);
      c.quadraticCurveTo(-1, 4.4, -6, 0);
      c.closePath();
      c.fillStyle = withAlpha(col, al);
      c.fill();
      stroke(c, [[-7, 0.3], [4, 0]], 0.7, withAlpha(SC.out, 0.5));
      c.restore();
    });
  }
  return cv;
}

export function sextonVignette(): HTMLCanvasElement {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(S / 2, S / 2, S * 0.26, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(8,10,24,0)');
  g.addColorStop(0.55, 'rgba(8,10,24,0.16)');
  g.addColorStop(0.85, 'rgba(8,10,24,0.5)');
  g.addColorStop(1, 'rgba(7,8,20,0.78)');
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  return cv;
}

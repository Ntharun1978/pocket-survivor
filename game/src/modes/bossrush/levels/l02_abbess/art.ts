// The Tallow Abbess and the Wax Chapel, painted with Canvas2D.
//
// Palette: tallow ivory and honey wax, oxblood habit, warm flagstones, candle
// gold. Danger is a cold violet so it never reads as candlelight.
import type { SpriteDef } from '../../../../art/atlas';
import { circle, ellipse, glow, linear, radial, seeded, TAU, withAlpha, type Ctx } from '../../../../art/draw';
import { PEWS } from './data';

export const C = {
  wax: '#f4e6c4',
  wax2: '#e6cf9c',
  wax3: '#c99d5a',
  waxDeep: '#8f6430',
  waxHi: '#fff8e6',
  habit: '#3d1a20',
  habit2: '#5a2630',
  habitDark: '#1f0b10',
  scap: '#74303a',
  veil: '#170a0e',
  gold: '#e7b24a',
  gold2: '#a8742a',
  flame: '#ffd36b',
  flame2: '#ff9a2e',
  flameCore: '#fffbe8',
  eye: '#ffc760',
  wood: '#5b3721',
  wood2: '#7a4b2b',
  wood3: '#3a2214',
  woodHi: '#a06a3c',
  stone: '#3e2d25',
  stone2: '#4b382d',
  stoneDark: '#22160f',
  iron: '#2a2422',
  iron2: '#4a403b',
  out: '#140a08',
};

const OUT_W = 1.6;
function ink(c: Ctx, w = OUT_W): void {
  c.lineWidth = w;
  c.strokeStyle = C.out;
  c.stroke();
}

// ------------------------------------------------------------------ flames

/** A candle flame with its glow; `f` (0..2) is the flicker frame. */
export function flame(c: Ctx, x: number, y: number, s: number, f: number, glowA = 0.55): void {
  const sway = [0, 1.2, -1][f % 3] * s;
  const tall = [1, 1.15, 0.92][f % 3];
  glow(c, x, y - 5 * s, 16 * s, C.flame2, glowA);
  c.beginPath();
  c.moveTo(x, y + 1.5 * s);
  c.bezierCurveTo(x - 4.2 * s, y - 1 * s, x - 3 * s, y - 7 * s * tall, x + sway, y - 12.5 * s * tall);
  c.bezierCurveTo(x + 3 * s, y - 7 * s * tall, x + 4.2 * s, y - 1 * s, x, y + 1.5 * s);
  c.fillStyle = linear(c, x, y, x, y - 12 * s, [
    [0, C.flame2],
    [0.45, C.flame],
    [1, '#fff1b8'],
  ]);
  c.fill();
  c.beginPath();
  c.ellipse(x + sway * 0.3, y - 3 * s, 1.6 * s, 3.4 * s * tall, 0, 0, TAU);
  c.fillStyle = C.flameCore;
  c.fill();
  // blue foot of the flame
  c.beginPath();
  c.ellipse(x, y + 0.6 * s, 1.8 * s, 1.1 * s, 0, 0, TAU);
  c.fillStyle = 'rgba(120,150,255,0.55)';
  c.fill();
}

/** A drip of wax: a ribbon down from (x, y) of length l ending in a bead. */
function drip(c: Ctx, x: number, y: number, l: number, w: number, col = C.wax, hi = C.waxHi): void {
  // a run of wax: wide at the lip, pinched, then a heavy bead
  const b = w * 0.68;
  c.beginPath();
  c.moveTo(x - w / 2 - 1, y);
  c.quadraticCurveTo(x - w * 0.2, y + l * 0.45, x - w * 0.32, y + l - b * 0.6);
  c.arc(x, y + l, b, Math.PI * 1.1, -0.1 + Math.PI * 2, true);
  c.quadraticCurveTo(x + w * 0.25, y + l * 0.5, x + w / 2 + 1, y);
  c.closePath();
  c.fillStyle = col;
  c.fill();
  c.lineWidth = 1;
  c.strokeStyle = withAlpha(C.out, 0.55);
  c.stroke();
  c.beginPath();
  c.ellipse(x - b * 0.3, y + l - b * 0.2, b * 0.28, b * 0.42, 0, 0, TAU);
  c.fillStyle = hi;
  c.fill();
}

// ------------------------------------------------------------- the Abbess

/** Her own colours: old tallow, candle smoke and flame (warmer and dirtier than anything else in the chapel). */
const T = {
  hi: '#fff0b4',
  lit: '#f7d679',
  mid: '#e3aa45',
  low: '#b06c22',
  deep: '#71400f',
  smoke: '#5a4131',
  smoke2: '#7b5a41',
  soot: '#2b1c14',
  black: '#160d09',
  lining: '#e0651c',
  ember: '#ff8a26',
};

const tallow = (c: Ctx, y0: number, y1: number): CanvasGradient =>
  linear(c, 0, y0, 0, y1, [
    [0, T.hi],
    [0.3, T.lit],
    [0.7, T.mid],
    [1, T.low],
  ]);

export type Pose = 'fold' | 'up' | 'out' | 'lean' | 'wide';

interface AbOpts {
  pose: Pose;
  /** Hem ripple phase 0..2. */
  f: number;
  /** Mouth open (drinking light). */
  mouth?: boolean;
  /** Flames on her back, 0 (out) .. 1. */
  crown?: number;
  /** How far she has melted, 0..1 (defeat). */
  melt?: number;
}

/** What she has already lost: a long puddle dragged out behind her. */
function train(c: Ctx, f: number, melt: number): void {
  const w = [0, 1.5, -1.2][f % 3];
  const s = 1 + melt * 0.12;
  c.save();
  c.scale(s, 1 + melt * 0.3);
  c.beginPath();
  c.moveTo(48, -3);
  c.bezierCurveTo(50 + w, 9, 22, 12, 4, 9);
  c.bezierCurveTo(-14, 7, -22, 14 + w, -44, 11);
  c.bezierCurveTo(-62, 9, -70, 12, -86, 7 - w);
  c.bezierCurveTo(-102, 6, -112, 2, -104, -2);
  c.bezierCurveTo(-96, -7, -86, -4 + w, -76, -9);
  c.bezierCurveTo(-60, -18, -40, -14, -20, -16);
  c.bezierCurveTo(10, -18, 46, -16, 48, -3);
  c.closePath();
  c.fillStyle = linear(c, 48, 0, -104, 0, [
    [0, T.lit],
    [0.5, T.mid],
    [1, T.low],
  ]);
  c.fill();
  ink(c, 1.6);
  c.beginPath();
  c.ellipse(-58, 2, 20, 2.6, 0.04, 0, TAU);
  c.ellipse(20, 3, 13, 2.4, -0.05, 0, TAU);
  c.fillStyle = withAlpha(T.hi, 0.75);
  c.fill();
  // beads left farther back
  for (const [x, y, r] of [
    [-100, 9, 3.4],
    [-72, 15, 2.6],
  ]) {
    c.beginPath();
    c.ellipse(x, y, r * 1.5, r, 0, 0, TAU);
    c.fillStyle = T.mid;
    c.fill();
    ink(c, 1);
  }
  c.restore();
}

/** A heavy sleeve from (sx, sy) and a hand of long wax fingers at (hx, hy); `run` is how far the wax hangs from the cuff. */
function arm(c: Ctx, sx: number, sy: number, hx: number, hy: number, flameIn: number, run: number, f: number): void {
  const dx = hx - sx;
  const dy = hy - sy;
  const l = Math.hypot(dx, dy) || 1;
  const ux = dx / l;
  const uy = dy / l;
  const nx = -uy;
  const ny = ux;
  const wx = sx + dx * 0.8;
  const wy = sy + dy * 0.8;
  // the sleeve hangs from the arm: its lower edge sags, whichever way she reaches
  c.beginPath();
  c.moveTo(sx - 3, sy - 8);
  c.quadraticCurveTo((sx + wx) / 2, (sy + wy) / 2 - 9, wx - ux * 1, wy - 7);
  c.lineTo(wx + ux * 3, wy + 4);
  c.quadraticCurveTo(wx + ux * 2, wy + 15, wx - ux * 5, wy + 25);
  c.quadraticCurveTo((sx + wx) / 2, (sy + wy) / 2 + 17, sx + 2, sy + 11);
  c.closePath();
  c.fillStyle = linear(c, 0, wy - 12, 0, wy + 24, [
    [0, T.smoke2],
    [1, T.soot],
  ]);
  c.fill();
  ink(c);
  // flame-coloured lining in the mouth of the sleeve
  c.beginPath();
  c.moveTo(wx - ux * 1, wy - 6);
  c.quadraticCurveTo(wx + ux * 8, wy + 5, wx - ux * 5, wy + 24);
  c.quadraticCurveTo(wx - ux * 6, wy + 8, wx - ux * 1, wy - 6);
  c.closePath();
  c.fillStyle = T.lining;
  c.fill();
  ink(c, 1);
  // the wrist, then the hand: a palm and three drooping fingers
  c.lineCap = 'round';
  for (const [w, col] of [
    [8.4, C.out],
    [5.6, T.mid],
  ] as [number, string][]) {
    c.beginPath();
    c.moveTo(wx + ux * 2, wy + uy * 2);
    c.lineTo(hx - ux * 2, hy - uy * 2);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  }
  for (const pass of [0, 1]) {
    for (const [k, len] of [
      [-0.6, 9],
      [0.1, 12],
      [0.8, 8],
    ]) {
      const a = Math.atan2(uy, ux) + k * 0.55;
      c.beginPath();
      c.moveTo(hx, hy);
      c.quadraticCurveTo(hx + Math.cos(a) * len * 0.7, hy + Math.sin(a) * len * 0.7, hx + Math.cos(a) * len, hy + Math.sin(a) * len + 3);
      c.lineWidth = pass ? 3 : 5.2;
      c.strokeStyle = pass ? T.lit : C.out;
      c.stroke();
    }
  }
  circle(c, hx - ux * 2, hy - uy * 2, 5.4);
  c.fillStyle = T.lit;
  c.fill();
  ink(c, 1.2);
  if (run > 0) {
    drip(c, wx - nx * 1 + 1, wy + 10, run * (1 + (f % 3) * 0.12), 4.4, T.mid, T.hi);
    drip(c, wx - 6, wy + 17, run * 0.55 * (1.2 - (f % 3) * 0.1), 3.4, T.mid, T.hi);
    drip(c, hx + 3, hy + 3, run * 0.75, 3, T.lit, T.hi);
  }
  if (flameIn > 0) flame(c, hx + ux * 4, hy + uy * 4 - 5, 1.5 * flameIn, f, 0.8);
}

/** The candles that have rooted in her back: no two the same height, all leaning, one already out. */
function backCandles(c: Ctx, f: number, lit: number, melt: number): void {
  const row: [number, number, number, number, number][] = [
    // x, y of the root, height, lean, thickness
    [-43, -98, 10, -0.62, 7],
    [-29, -115, 24, -0.4, 7.5],
    [-12, -124, 36, -0.16, 9],
    [5, -124, 11, 0.3, 8.5],
    [17, -118, 25, 0.36, 7],
  ];
  for (let i = 0; i < row.length; i++) {
    const [x, y, h0, lean, w] = row[i];
    const h = h0 * (1 - melt * 0.7);
    const out = i === 3;
    c.save();
    c.translate(x, y);
    c.rotate(lean);
    c.beginPath();
    c.moveTo(-w / 2 - 1.5, 5);
    c.lineTo(-w / 2, -h + 2);
    // a rim melted down on one side
    c.quadraticCurveTo(-w / 4, -h - 2, w / 2, -h + 3);
    c.lineTo(w / 2 + 1.5, 5);
    c.closePath();
    c.fillStyle = linear(c, -w / 2, 0, w / 2, 0, [
      [0, T.mid],
      [0.35, T.hi],
      [1, T.low],
    ]);
    c.fill();
    ink(c, 1.3);
    drip(c, w / 2 - 1.5, -h + 3, h * 0.5 + 2, 3, T.lit, T.hi);
    c.beginPath();
    c.moveTo(-0.5, -h);
    c.lineTo(-0.2, -h - 3);
    c.lineWidth = 1.4;
    c.strokeStyle = C.out;
    c.stroke();
    c.restore();
    // flames stand upright, whatever the candle does; the stub only smokes
    const tx = x + Math.sin(lean) * (h + 2);
    const ty = y - Math.cos(lean) * (h + 2);
    if (out) {
      c.beginPath();
      c.moveTo(tx, ty - 2);
      c.bezierCurveTo(tx + 7, ty - 9, tx - 6, ty - 15, tx + 2 + (f - 1) * 2, ty - 24);
      c.lineWidth = 2.2;
      c.strokeStyle = 'rgba(150,130,118,0.55)';
      c.stroke();
    } else if (lit > 0) flame(c, tx, ty - 1, (0.72 + (i % 3) * 0.17) * lit, (f + i) % 3, 0.5);
  }
}

/** Her head, sunk forward from the hump: a sagging face, one eye still open, the other drowned in wax. */
function face(c: Ctx, hx: number, hy: number, tilt: number, mouth: boolean, f: number, melt: number): void {
  c.save();
  c.translate(hx, hy);
  c.rotate(tilt);
  // the cowl
  c.beginPath();
  c.moveTo(-28, 16);
  c.bezierCurveTo(-32, -10, -20, -27, 1, -27);
  c.bezierCurveTo(15, -27, 23, -17, 22, -6);
  c.bezierCurveTo(16, -13, 9, -13, 5, -8);
  c.bezierCurveTo(-3, 4, -3, 16, -4, 26);
  c.quadraticCurveTo(-18, 27, -28, 16);
  c.closePath();
  c.fillStyle = linear(c, 0, -27, 0, 26, [
    [0, T.smoke2],
    [1, T.soot],
  ]);
  c.fill();
  ink(c);
  // the edge of an old linen wimple, yellow with smoke
  c.beginPath();
  c.moveTo(20, -9);
  c.bezierCurveTo(14, -16, 6, -15, 2, -8);
  c.bezierCurveTo(-6, 4, -6, 15, -7, 25);
  c.lineWidth = 7;
  c.strokeStyle = C.out;
  c.stroke();
  c.lineWidth = 4.4;
  c.strokeStyle = '#d9c39a';
  c.stroke();
  // the face: long, lopsided, the jaw running
  c.beginPath();
  c.moveTo(3, -10);
  c.bezierCurveTo(10, -16, 21, -13, 22, -4);
  c.bezierCurveTo(22, 0, 26, 3, 27, 6); // the nose, drooping
  c.bezierCurveTo(26, 9, 22, 8, 21, 9);
  c.bezierCurveTo(23, 14, 21, 21, 15, 24);
  c.bezierCurveTo(9, 27, 1, 24, -2, 16);
  c.bezierCurveTo(-5, 7, -3, -4, 3, -10);
  c.closePath();
  c.fillStyle = linear(c, 0, -14, 4, 26, [
    [0, T.hi],
    [0.45, T.lit],
    [1, T.mid],
  ]);
  c.fill();
  ink(c, 1.5);
  // the open eye: a heavy lid over an ember
  glow(c, 15, -1, 9, T.ember, 0.75);
  c.beginPath();
  c.ellipse(15, -0.5, 4.2, 3.1, 0.15, 0, TAU);
  c.fillStyle = T.black;
  c.fill();
  circle(c, 15.6, 0, 1.9);
  c.fillStyle = C.eye;
  c.fill();
  c.beginPath();
  c.moveTo(9.5, -1.5);
  c.quadraticCurveTo(15, -7, 20.5, -1);
  c.lineWidth = 2;
  c.strokeStyle = T.deep;
  c.stroke();
  // the near side of the face has run: wax down over where the other eye was
  c.beginPath();
  c.moveTo(-1, -13);
  c.bezierCurveTo(4, -15, 9, -12, 8, -5);
  c.bezierCurveTo(7, 3, 9, 9, 7, 15 + (f % 3));
  c.bezierCurveTo(6, 19, 2, 19, 1.5, 15);
  c.bezierCurveTo(1, 9, -1, 12, -2.5, 20);
  c.bezierCurveTo(-4, 24, -8, 22, -7, 17);
  c.bezierCurveTo(-7, 5, -6, -6, -1, -13);
  c.closePath();
  c.fillStyle = tallow(c, -14, 26);
  c.fill();
  ink(c, 1.1);
  // mouth: a slack seam, or open and drinking
  if (mouth) {
    c.beginPath();
    c.ellipse(16, 15, 4.2, 6, 0.1, 0, TAU);
    c.fillStyle = '#2a0c08';
    c.fill();
    ink(c, 1);
    glow(c, 17, 15, 11, T.ember, 0.95);
  } else {
    c.beginPath();
    c.moveTo(11, 15.5);
    c.quadraticCurveTo(16, 12.5, 20.5, 15.5);
    c.lineWidth = 1.7;
    c.strokeStyle = T.deep;
    c.stroke();
  }
  // the chin drips
  drip(c, 15, 22, (9 + (f % 3) * 1.6) * (1 + melt), 4, T.lit, T.hi);
  drip(c, 8, 23, 5, 3, T.mid, T.hi);
  c.restore();
}

/**
 * The Abbess, seen from the side and facing right: bent double under the
 * candles that have rooted in her back, her head sunk forward, one side of
 * her running away into a long puddle behind. Nothing in her is symmetrical.
 */
export function drawAbbess(c: Ctx, o: AbOpts): void {
  const melt = o.melt ?? 0;
  const lit = (o.crown ?? 1) * (1 - melt);
  const f = o.f;
  const sway = [0, 1.4, -1.1][f % 3];
  c.save();
  train(c, f, melt);
  // melting: she slumps into her puddle, wider and lower
  c.scale(1 + melt * 0.3, 1 - melt * 0.64);
  const lean = o.pose === 'lean' ? 12 : o.pose === 'wide' ? -5 : 0;

  type Hands = [number, number, number, number]; // back hand, front hand
  const hands: Record<Pose, Hands> = {
    fold: [-36, -42, 55, -58],
    up: [4, -48, 88, -132],
    out: [2, -44, 90, -66],
    lean: [-50, -62, 74, -38],
    wide: [-66, -88, 90, -118],
  };
  const [bx, by, fx, fy] = hands[o.pose];

  // the arm on the far side
  if (o.pose === 'wide' || o.pose === 'lean' || o.pose === 'fold') arm(c, -20 + lean * 0.5, -92, bx, by, 0, o.pose === 'fold' ? 9 : 5, f);

  // the habit: one great hunched curve from the head, over the back, away into the train
  c.beginPath();
  c.moveTo(33, -4);
  c.bezierCurveTo(27, -24, 23 + lean * 0.4, -46, 29 + lean, -76);
  c.bezierCurveTo(36 + lean, -96, 30 + lean, -116, 10 + lean * 0.6 + sway * 0.4, -124);
  c.bezierCurveTo(-18 + lean * 0.4 + sway * 0.4, -131, -46, -110, -52, -78);
  c.bezierCurveTo(-57, -48, -62, -26, -88, -4);
  for (let i = 0; i <= 8; i++) c.lineTo(-88 + (i / 8) * 121, -3 + (i % 2) * 5 + Math.sin(i * 2.1 + f * 1.8) * 2);
  c.closePath();
  c.fillStyle = linear(c, -70, 0, 36, 0, [
    [0, T.soot],
    [0.45, T.smoke],
    [0.75, T.smoke2],
    [1, T.soot],
  ]);
  c.fill();
  ink(c, 1.9);
  // folds that all fall the same way, back into the train
  c.lineWidth = 1.7;
  c.strokeStyle = withAlpha(T.black, 0.7);
  for (const [x0, x1] of [
    [-34, -66],
    [-16, -40],
    [3, -14],
    [17, 11],
  ]) {
    c.beginPath();
    c.moveTo(x0 + lean * 0.5, -82);
    c.quadraticCurveTo(x0 - 3 + sway, -40, x1, -12);
    c.stroke();
  }
  // a torn front edge, lined with flame orange
  c.beginPath();
  c.moveTo(29 + lean, -76);
  c.bezierCurveTo(23 + lean * 0.4, -46, 27, -24, 33, -4);
  c.lineTo(20, -5);
  c.bezierCurveTo(17, -26, 16 + lean * 0.4, -48, 22 + lean, -76);
  c.closePath();
  c.fillStyle = linear(c, 0, -76, 0, 0, [
    [0, '#8a3a12'],
    [1, T.lining],
  ]);
  c.fill();
  ink(c, 1.2);

  // the wax that has run down from the candles: a heavy cape over the hump, longest at the back
  c.save();
  c.translate(lean * 0.5 + sway * 0.4, 0);
  const lobes: [number, number][] = [
    [-52, -30],
    [-41, -58],
    [-31, -22],
    [-21, -66],
    [-10, -47],
    [0, -80],
    [9, -68],
    [18, -92],
  ];
  c.beginPath();
  c.moveTo(24, -110);
  c.bezierCurveTo(8, -134, -26, -134, -44, -106);
  c.bezierCurveTo(-55, -86, -58, -62, -58, -42);
  for (let i = 0; i < lobes.length; i++) {
    const [x, y0] = lobes[i];
    const y = y0 + ((f + i) % 3) * 1.6;
    const next = i + 1 < lobes.length ? lobes[i + 1][0] : 26;
    // down into a bead and back up to the crotch between two runs
    c.bezierCurveTo(x - 5, y + 9, x + 5, y + 9, x + 4, y - 4);
    c.quadraticCurveTo(x + 4, -84 - i * 2, (x + next) / 2, -88 - i * 2);
    c.quadraticCurveTo(next - 5, -86 - i * 2, next - 5, (i + 1 < lobes.length ? lobes[i + 1][1] : -100) - 4);
  }
  c.closePath();
  c.fillStyle = tallow(c, -130, -20);
  c.fill();
  ink(c, 1.6);
  // wet light along the top of it
  c.beginPath();
  c.moveTo(-46, -84);
  c.quadraticCurveTo(-40, -108, -20, -118);
  c.lineWidth = 3.6;
  c.lineCap = 'round';
  c.strokeStyle = withAlpha('#fffbe0', 0.75);
  c.stroke();
  backCandles(c, f, lit, melt);
  c.restore();

  // wax climbing the hem: her foot is already part of the puddle
  c.beginPath();
  c.moveTo(-92, -2);
  c.bezierCurveTo(-72, -20, -58, -30, -48, -16);
  c.bezierCurveTo(-38, -26, -28, -20, -20, -12);
  c.bezierCurveTo(-8, -24, 6, -18, 12, -10);
  c.bezierCurveTo(22, -22, 38, -14, 40, 0);
  c.quadraticCurveTo(-20, 8, -92, -2);
  c.closePath();
  c.fillStyle = tallow(c, -28, 6);
  c.fill();
  ink(c, 1.4);

  // a raised arm passes behind her face
  const raised = o.pose === 'up' || o.pose === 'wide';
  if (raised) arm(c, 16 + lean, -80, fx, fy, o.pose === 'up' ? 1.1 : 0, 9, f);

  // head
  const up = o.pose === 'wide' || o.pose === 'up';
  face(c, 36 + lean + (up ? 1 : 0), -98 + (o.pose === 'lean' ? 10 : 0) + sway * 0.6 - (up ? 5 : 0), up ? -0.32 : o.pose === 'lean' ? 0.24 : 0.12, !!o.mouth, f, melt);

  // the near arm
  if (o.pose === 'up' || o.pose === 'out') arm(c, -2, -84, bx + 40, by - 8, 0, 6, f);
  if (!raised) arm(c, 14 + lean, o.pose === 'out' ? -72 : -82, fx, fy, 0, o.pose === 'out' ? 26 : 8, f);
  if (o.pose === 'fold') {
    // a stub of candle cupped in her palm
    c.beginPath();
    c.moveTo(57, -62);
    c.lineTo(58.5, -73);
    c.lineTo(65, -72);
    c.lineTo(64, -60);
    c.closePath();
    c.fillStyle = T.lit;
    c.fill();
    ink(c, 1.1);
    if (lit > 0) flame(c, 62, -74, 0.95 * lit, f, 0.7);
  }
  c.restore();
}

// --------------------------------------------------------------- the candle

/** A Tallow Candle on its iron pricket. `lit` 0 = the empty stand. */
export function drawCandle(c: Ctx, f: number, lit: boolean): void {
  // iron pricket stand: three feet, a stem, a drip-dish
  c.lineWidth = 3;
  c.strokeStyle = C.iron;
  for (const s of [-1, 0, 1]) {
    c.beginPath();
    c.moveTo(0, -12);
    c.quadraticCurveTo(s * 9, -6, s * 14, s === 0 ? 2 : -1);
    c.stroke();
  }
  c.beginPath();
  c.rect(-2.2, -24, 4.4, 14);
  c.fillStyle = C.iron2;
  c.fill();
  ink(c, 1);
  c.beginPath();
  c.ellipse(0, -24, 15, 4.5, 0, 0, TAU);
  c.fillStyle = linear(c, -15, 0, 15, 0, [
    [0, C.iron],
    [0.5, '#6d5f56'],
    [1, C.iron],
  ]);
  c.fill();
  ink(c, 1.2);
  // spilt wax in the dish
  c.beginPath();
  c.ellipse(1, -25, 11, 3.2, 0, 0, TAU);
  c.fillStyle = C.wax2;
  c.fill();
  if (!lit) {
    c.beginPath();
    c.moveTo(0, -27);
    c.lineTo(0, -34);
    c.lineWidth = 1.6;
    c.strokeStyle = C.iron2;
    c.stroke();
    return;
  }
  // the candle: a sister in wax, a little face moulded on it
  const top = -62;
  c.beginPath();
  c.moveTo(-8.5, -25);
  c.lineTo(-8.5, top + 3);
  c.quadraticCurveTo(-8.5, top - 1, -4, top);
  c.lineTo(4, top - 1.5);
  c.quadraticCurveTo(8.5, top - 1, 8.5, top + 3);
  c.lineTo(8.5, -25);
  c.closePath();
  c.fillStyle = linear(c, -9, 0, 9, 0, [
    [0, C.wax3],
    [0.35, C.waxHi],
    [0.7, C.wax],
    [1, C.wax3],
  ]);
  c.fill();
  ink(c, 1.3);
  // a tiny veiled face
  c.beginPath();
  c.ellipse(0, -46, 4.5, 5.5, 0, 0, TAU);
  c.fillStyle = '#fff8ea';
  c.fill();
  c.beginPath();
  c.moveTo(-6.5, -46);
  c.quadraticCurveTo(0, -56, 6.5, -46);
  c.quadraticCurveTo(0, -52, -6.5, -46);
  c.fillStyle = C.habit;
  c.fill();
  c.lineWidth = 0.9;
  c.strokeStyle = '#7a4a24';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 3.2, -45);
    c.quadraticCurveTo(s * 2, -44, s * 0.8, -45);
    c.stroke();
  }
  c.beginPath();
  c.ellipse(0, -42.2, 1, 1.3, 0, 0, TAU);
  c.fillStyle = '#6a3a1c';
  c.fill();
  drip(c, -6, top + 1, 14, 2.6);
  drip(c, 5, top + 1, 22, 2.8);
  drip(c, 1, top + 1, 7, 2.2);
  // wick + flame
  c.beginPath();
  c.moveTo(0, top);
  c.lineTo(0, top - 3);
  c.lineWidth = 1.4;
  c.strokeStyle = C.out;
  c.stroke();
  flame(c, 0, top - 2.5, 1.25, f, 0.75);
}

// ------------------------------------------------------------ furniture

/** A pew seen from behind: carved back panel, top rail, scrolled ends. Anchor: south edge centre. */
function drawPew(c: Ctx, w: number, seed: number): void {
  const r = seeded(seed);
  const h = 30;
  const hw = w / 2;
  // shadow on the floor
  c.beginPath();
  c.ellipse(0, 2, hw + 6, 8, 0, 0, TAU);
  c.fillStyle = 'rgba(10,4,2,0.45)';
  c.fill();
  // the seat, glimpsed above the back
  c.beginPath();
  c.rect(-hw + 4, -h - 10, w - 8, 10);
  c.fillStyle = C.wood3;
  c.fill();
  ink(c, 1.2);
  // back panel
  c.beginPath();
  c.rect(-hw, -h, w, h);
  c.fillStyle = linear(c, 0, -h, 0, 0, [
    [0, C.wood2],
    [1, C.wood],
  ]);
  c.fill();
  ink(c);
  // carved panels
  const n = Math.max(3, Math.round(w / 46));
  const pw = (w - 16) / n;
  for (let i = 0; i < n; i++) {
    const x = -hw + 8 + i * pw;
    c.beginPath();
    c.moveTo(x + 4, -5);
    c.lineTo(x + 4, -h + 12);
    c.quadraticCurveTo(x + pw / 2, -h + 4, x + pw - 4, -h + 12);
    c.lineTo(x + pw - 4, -5);
    c.closePath();
    c.fillStyle = withAlpha(C.wood3, 0.55);
    c.fill();
    c.lineWidth = 1;
    c.strokeStyle = withAlpha(C.woodHi, 0.35);
    c.stroke();
  }
  // top rail
  c.beginPath();
  c.rect(-hw - 2, -h - 4, w + 4, 6);
  c.fillStyle = linear(c, 0, -h - 4, 0, -h + 2, [
    [0, C.woodHi],
    [1, C.wood2],
  ]);
  c.fill();
  ink(c, 1.3);
  // scrolled ends
  for (const s of [-1, 1]) {
    const x = s * (hw - 2);
    c.beginPath();
    c.moveTo(x - 5, 0);
    c.lineTo(x - 5, -h - 8);
    c.quadraticCurveTo(x, -h - 18, x + 5, -h - 8);
    c.lineTo(x + 5, 0);
    c.closePath();
    c.fillStyle = C.wood;
    c.fill();
    ink(c, 1.3);
    circle(c, x, -h - 9, 2.4);
    c.fillStyle = C.woodHi;
    c.fill();
  }
  // old wax dribbled on the rail
  for (let i = 0; i < 3; i++) {
    const x = -hw + 14 + r() * (w - 28);
    drip(c, x, -h - 1, 4 + r() * 9, 2.4, C.wax, C.waxHi);
  }
}

export const PEW_WIDTHS = Array.from(new Set(PEWS.map((p) => Math.round(p.x1 - p.x0))));

function drawAltar(c: Ctx): void {
  // stepped dais
  c.beginPath();
  c.ellipse(0, 0, 120, 26, 0, 0, TAU);
  c.fillStyle = C.stoneDark;
  c.fill();
  c.beginPath();
  c.ellipse(0, -4, 104, 20, 0, 0, TAU);
  c.fillStyle = C.stone2;
  c.fill();
  ink(c, 1.2);
  // the altar table under a red cloth
  c.beginPath();
  c.rect(-70, -46, 140, 40);
  c.fillStyle = '#4d3a2f';
  c.fill();
  ink(c);
  c.beginPath();
  c.moveTo(-74, -50);
  c.lineTo(74, -50);
  c.lineTo(70, -18);
  for (let i = 0; i <= 8; i++) c.lineTo(70 - (i / 8) * 140, -18 + (i % 2 ? 4 : 0));
  c.closePath();
  c.fillStyle = linear(c, 0, -50, 0, -14, [
    [0, '#9a2c34'],
    [1, '#5e161d'],
  ]);
  c.fill();
  ink(c, 1.3);
  c.beginPath();
  c.moveTo(-10, -48);
  c.lineTo(10, -48);
  c.lineTo(6, -18);
  c.lineTo(-6, -18);
  c.closePath();
  c.fillStyle = C.gold;
  c.fill();
  // a mound of melted candles
  const r = seeded(77);
  for (let i = 0; i < 9; i++) {
    const x = -58 + i * 14.5 + (r() - 0.5) * 4;
    const h = 8 + r() * 22;
    c.beginPath();
    c.rect(x - 3.5, -50 - h, 7, h);
    c.fillStyle = i % 2 ? C.wax : C.wax2;
    c.fill();
    ink(c, 1);
    drip(c, x + 1, -50 - h + 1, h * 0.6, 2.2);
    flame(c, x, -51 - h, 0.7, i % 3, 0.45);
  }
}

/** A stone column on the chapel wall. */
function drawPillar(c: Ctx): void {
  c.beginPath();
  c.ellipse(0, 0, 22, 8, 0, 0, TAU);
  c.fillStyle = 'rgba(8,3,2,0.5)';
  c.fill();
  c.beginPath();
  c.rect(-14, -96, 28, 96);
  c.fillStyle = linear(c, -14, 0, 14, 0, [
    [0, C.stoneDark],
    [0.4, '#5c4537'],
    [1, C.stoneDark],
  ]);
  c.fill();
  ink(c);
  c.beginPath();
  c.rect(-18, -104, 36, 10);
  c.fillStyle = C.stone2;
  c.fill();
  ink(c, 1.2);
  c.beginPath();
  c.rect(-18, -8, 36, 8);
  c.fillStyle = C.stone2;
  c.fill();
  ink(c, 1.2);
  drip(c, -6, -94, 18, 3);
  drip(c, 5, -94, 9, 2.6);
}

/** Light through a lancet window, thrown on the floor (drawn additive). */
function drawStain(c: Ctx): void {
  const cols = ['#ff5a6e', '#ffb648', '#6fe0a8', '#ffb648', '#ff5a6e'];
  for (let i = 0; i < cols.length; i++) {
    const x = (i - 2) * 22;
    c.save();
    c.beginPath();
    c.moveTo(x - 9, 60);
    c.lineTo(x - 9, -30);
    c.quadraticCurveTo(x, -52, x + 9, -30);
    c.lineTo(x + 9, 60);
    c.closePath();
    c.clip();
    const g = c.createLinearGradient(0, -50, 0, 60);
    g.addColorStop(0, withAlpha(cols[i], 0.75));
    g.addColorStop(1, withAlpha(cols[i], 0));
    c.fillStyle = g;
    c.fillRect(x - 10, -55, 20, 120);
    c.restore();
  }
}

/** A splash of wax left where a drip lands. */
function drawSplat(c: Ctx): void {
  const r = seeded(31);
  c.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * TAU;
    const rr = 30 * (0.75 + r() * 0.35);
    if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.6);
    else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.6);
  }
  c.closePath();
  c.fillStyle = withAlpha(C.wax2, 0.85);
  c.fill();
  c.beginPath();
  c.ellipse(-6, -4, 10, 4, 0, 0, TAU);
  c.fillStyle = withAlpha(C.waxHi, 0.7);
  c.fill();
}

/** A musical note of the hymn (drawn additive). */
function drawNote(c: Ctx): void {
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.ellipse(-2, 4, 4, 3, -0.4, 0, TAU);
  c.fill();
  c.fillRect(1.2, -9, 1.8, 13);
  c.beginPath();
  c.moveTo(3, -9);
  c.quadraticCurveTo(9, -6, 7, 0);
  c.quadraticCurveTo(7, -4, 3, -5);
  c.fill();
}

function drawPuddle(c: Ctx): void {
  c.beginPath();
  c.ellipse(0, 0, 60, 18, 0, 0, TAU);
  c.fillStyle = radial(c, 0, 0, 4, 60, [
    [0, T.lit],
    [0.7, T.mid],
    [1, T.low],
  ]);
  c.fill();
  ink(c, 1.4);
  c.beginPath();
  c.ellipse(-16, -4, 18, 4, 0, 0, TAU);
  c.fillStyle = withAlpha(T.hi, 0.6);
  c.fill();
}

/** The level select's picture: the bent head, the running face and the leaning candles on her back. */
function drawPortrait(c: Ctx): void {
  c.save();
  c.beginPath();
  c.rect(-75, -75, 150, 150);
  c.clip();
  c.translate(-24, 165);
  c.scale(1.36, 1.36);
  drawAbbess(c, { pose: 'fold', f: 0 });
  c.restore();
}

// ---------------------------------------------------------------- sprites

export function abbessSprites(): Record<string, SpriteDef> {
  const out: Record<string, SpriteDef> = {};
  const boss = (o: AbOpts): SpriteDef => ({ w: 240, h: 210, ax: 0.5, ay: 0.88, flash: true, draw: (c) => drawAbbess(c, o) });
  out.abbess_portrait = { w: 150, h: 150, ax: 0.5, ay: 0.5, draw: drawPortrait };
  for (let f = 0; f < 3; f++) out['abbess_glide_' + 'abc'[f]] = boss({ pose: 'fold', f });
  out.abbess_kindle = boss({ pose: 'up', f: 1 });
  out.abbess_kindle2 = boss({ pose: 'up', f: 2 });
  out.abbess_drip = boss({ pose: 'out', f: 0 });
  out.abbess_drip2 = boss({ pose: 'out', f: 2 });
  out.abbess_trail = boss({ pose: 'lean', f: 1 });
  out.abbess_snuff = boss({ pose: 'wide', f: 0, mouth: true });
  out.abbess_snuff2 = boss({ pose: 'wide', f: 2, mouth: true, crown: 1 });
  out.abbess_melt_a = { w: 300, h: 210, ax: 0.5, ay: 0.88, draw: (c) => drawAbbess(c, { pose: 'wide', f: 0, melt: 0.25, crown: 0.6 }) };
  out.abbess_melt_b = { w: 300, h: 210, ax: 0.5, ay: 0.88, draw: (c) => drawAbbess(c, { pose: 'out', f: 1, melt: 0.55, crown: 0.2 }) };
  out.abbess_melt_c = { w: 300, h: 210, ax: 0.5, ay: 0.88, draw: (c) => drawAbbess(c, { pose: 'fold', f: 2, melt: 0.85, crown: 0 }) };
  for (let f = 0; f < 3; f++) out['abbess_candle_' + 'abc'[f]] = { w: 44, h: 92, ax: 0.5, ay: 0.86, flash: true, shadow: 14, draw: (c) => drawCandle(c, f, true) };
  out.abbess_stand = { w: 40, h: 50, ax: 0.5, ay: 0.8, shadow: 12, draw: (c) => drawCandle(c, 0, false) };
  for (const w of PEW_WIDTHS) out['abbess_pew_' + w] = { w: w + 16, h: 60, ax: 0.5, ay: 0.85, draw: (c) => drawPew(c, w, w) };
  out.abbess_altar = { w: 250, h: 120, ax: 0.5, ay: 0.78, draw: drawAltar };
  out.abbess_pillar = { w: 48, h: 116, ax: 0.5, ay: 0.92, draw: drawPillar };
  out.abbess_stain = { w: 120, h: 120, ax: 0.5, ay: 0.5, draw: drawStain };
  out.abbess_splat = { w: 66, h: 40, ax: 0.5, ay: 0.5, draw: drawSplat };
  out.abbess_note = { w: 16, h: 22, ax: 0.5, ay: 0.5, draw: drawNote };
  out.abbess_puddle = { w: 126, h: 40, ax: 0.5, ay: 0.5, draw: drawPuddle };
  return out;
}

/** Chapel floor: worn flagstones, warm with candlelight, specks of old wax. */
export function abbessGround(size = 256): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  const r = seeded(202);
  c.fillStyle = '#2a1c16';
  c.fillRect(0, 0, size, size);
  // flagstones in staggered courses (tile-safe: every course spans the width)
  const rows = 4;
  const rh = size / rows;
  for (let j = 0; j < rows; j++) {
    const cols = 3;
    const cw = size / cols;
    const off = (j % 2) * cw * 0.5;
    for (let i = -1; i < cols; i++) {
      const x = i * cw + off;
      const y = j * rh;
      const tone = 0.85 + r() * 0.3;
      const base = [62 * tone, 45 * tone, 36 * tone].map((v) => Math.round(v));
      const g = c.createLinearGradient(x, y, x + cw, y + rh);
      g.addColorStop(0, `rgb(${base[0] + 10},${base[1] + 7},${base[2] + 5})`);
      g.addColorStop(1, `rgb(${base[0] - 6},${base[1] - 5},${base[2] - 4})`);
      c.fillStyle = g;
      c.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      // worn speckle
      for (let k = 0; k < 40; k++) {
        c.fillStyle = `rgba(${r() < 0.5 ? '20,12,8' : '120,96,72'},${0.06 + r() * 0.08})`;
        const px = x + 4 + r() * (cw - 8);
        const py = y + 4 + r() * (rh - 8);
        c.fillRect(px, py, 1 + r() * 3, 1 + r() * 2);
      }
      // a crack now and then
      if (r() < 0.35) {
        c.beginPath();
        let px = x + 10 + r() * (cw - 20);
        let py = y + 6;
        c.moveTo(px, py);
        for (let k = 0; k < 4; k++) {
          px += (r() - 0.5) * 18;
          py += rh / 5;
          c.lineTo(px, py);
        }
        c.lineWidth = 1;
        c.strokeStyle = 'rgba(16,9,6,0.5)';
        c.stroke();
      }
    }
  }
  // mortar shading on the top edge of each course
  for (let j = 0; j < rows; j++) {
    c.fillStyle = 'rgba(12,6,4,0.55)';
    c.fillRect(0, j * rh, size, 2);
  }
  // old wax spatters
  for (let k = 0; k < 7; k++) {
    const x = r() * size;
    const y = r() * size;
    const rr = 2 + r() * 5;
    c.beginPath();
    c.ellipse(x, y, rr, rr * 0.7, 0, 0, TAU);
    c.fillStyle = withAlpha(C.wax2, 0.22);
    c.fill();
  }
  return cv;
}

export function abbessVignette(size = 256): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  const h = size / 2;
  const g = c.createRadialGradient(h, h, 0, h, h, h * Math.SQRT2);
  g.addColorStop(0, 'rgba(18,8,4,0)');
  g.addColorStop(0.38, 'rgba(18,8,4,0)');
  g.addColorStop(0.62, 'rgba(18,8,4,0.2)');
  g.addColorStop(0.85, 'rgba(14,6,3,0.5)');
  g.addColorStop(1, 'rgba(10,4,2,0.72)');
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return cv;
}

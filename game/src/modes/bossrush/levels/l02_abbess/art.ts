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

export type Pose = 'fold' | 'up' | 'out' | 'lean' | 'wide';

interface AbOpts {
  pose: Pose;
  /** Hem ripple phase 0..2. */
  f: number;
  /** Mouth open (drinking light). */
  mouth?: boolean;
  /** Flames on the crown, 0 (out) .. 1. */
  crown?: number;
  /** How far she has melted, 0..1 (defeat). */
  melt?: number;
}

/** The wax hem flowing out into a puddle. */
function hem(c: Ctx, f: number, melt: number): void {
  const rx = 50 + melt * 30;
  const ry = 13 + melt * 6;
  c.beginPath();
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const wob = 1 + Math.sin(a * 5 + f * 2.1) * 0.06 + Math.sin(a * 3 - f * 1.3) * 0.05;
    const x = Math.cos(a) * rx * wob;
    const y = -3 + Math.sin(a) * ry * wob;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fillStyle = radial(c, 0, -4, 4, rx, [
    [0, C.wax],
    [0.6, C.wax2],
    [1, C.wax3],
  ]);
  c.fill();
  ink(c, 1.4);
  // glossy rim
  c.beginPath();
  c.ellipse(-rx * 0.35, -6, rx * 0.3, ry * 0.28, -0.1, 0, TAU);
  c.fillStyle = withAlpha(C.waxHi, 0.6);
  c.fill();
}

/** Sleeve + wax hand from shoulder (sx, sy) to hand (hx, hy). */
function arm(c: Ctx, sx: number, sy: number, hx: number, hy: number, flameIn: number): void {
  const dx = hx - sx;
  const dy = hy - sy;
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l;
  const ny = dx / l;
  // sleeve: wide bell toward the wrist
  const wx = sx + dx * 0.82;
  const wy = sy + dy * 0.82;
  c.beginPath();
  c.moveTo(sx + nx * 7, sy + ny * 7);
  c.quadraticCurveTo(sx + dx * 0.5 + nx * 10, sy + dy * 0.5 + ny * 10, wx + nx * 11, wy + ny * 11);
  c.lineTo(wx - nx * 11, wy - ny * 11);
  c.quadraticCurveTo(sx + dx * 0.5 - nx * 8, sy + dy * 0.5 - ny * 8, sx - nx * 7, sy - ny * 7);
  c.closePath();
  c.fillStyle = C.habit2;
  c.fill();
  ink(c);
  // cuff of wax
  c.beginPath();
  c.ellipse(wx, wy, 11, 4, Math.atan2(dy, dx) + Math.PI / 2, 0, TAU);
  c.fillStyle = C.wax2;
  c.fill();
  ink(c, 1.1);
  // hand
  circle(c, hx, hy, 5.6);
  c.fillStyle = C.wax;
  c.fill();
  ink(c, 1.2);
  if (flameIn > 0) flame(c, hx, hy - 4, 1.3 * flameIn, 1, 0.8);
}

function crownCandles(c: Ctx, f: number, lit: number, melt: number): void {
  // iron circlet
  const y0 = -150 + melt * 40;
  const xs: [number, number][] = [
    [-17, 13],
    [-9, 18],
    [0, 23],
    [9, 18],
    [17, 13],
  ];
  for (let i = 0; i < xs.length; i++) {
    const [x, h0] = xs[i];
    const h = h0 * (1 - melt * 0.8);
    const yb = y0 + Math.abs(x) * 0.25;
    c.beginPath();
    c.rect(x - 3.2, yb - h, 6.4, h);
    c.fillStyle = linear(c, x - 3, 0, x + 3, 0, [
      [0, C.wax2],
      [0.4, C.waxHi],
      [1, C.wax3],
    ]);
    c.fill();
    ink(c, 1.1);
    // a drip down each candle
    if (h > 6) drip(c, x + (i % 2 ? 1.5 : -1.5), yb - h + 1, h * 0.45, 2.2);
    // wick
    c.beginPath();
    c.moveTo(x, yb - h);
    c.lineTo(x, yb - h - 2.5);
    c.lineWidth = 1.2;
    c.strokeStyle = C.out;
    c.stroke();
    if (lit > 0) flame(c, x, yb - h - 2, 0.75 * lit, (f + i) % 3, 0.5);
  }
  c.beginPath();
  c.moveTo(-21, y0 + 5);
  c.quadraticCurveTo(0, y0 + 9, 21, y0 + 5);
  c.lineTo(21, y0 + 1);
  c.quadraticCurveTo(0, y0 + 5, -21, y0 + 1);
  c.closePath();
  c.fillStyle = linear(c, 0, y0, 0, y0 + 9, [
    [0, C.gold],
    [1, C.gold2],
  ]);
  c.fill();
  ink(c, 1.2);
}

export function drawAbbess(c: Ctx, o: AbOpts): void {
  const melt = o.melt ?? 0;
  const lit = o.crown ?? 1;
  const f = o.f;
  const sway = [0, 1.6, -1.2][f % 3];
  c.save();
  hem(c, f, melt);
  // melting: she slumps into her puddle, wider and lower
  c.scale(1 + melt * 0.35, 1 - melt * 0.62);
  const sq = 1;

  // shadowy back of the veil (silhouette behind the shoulders)
  c.beginPath();
  c.moveTo(-14 + sway, -150);
  c.bezierCurveTo(-40 + sway, -120, -44, -70, -40, -22);
  c.lineTo(40, -22);
  c.bezierCurveTo(44, -70, 40 + sway, -120, 14 + sway, -150);
  c.closePath();
  c.fillStyle = C.veil;
  c.fill();
  ink(c);

  // the habit: a tall flared bell, melting into the hem
  const lean = o.pose === 'lean' ? 10 : 0;
  c.beginPath();
  c.moveTo(-46 * (1 + melt * 0.3), -4);
  c.bezierCurveTo(-40, -40 * sq, -30 + lean * 0.4, -80 * sq, -20 + lean, -106 * sq);
  c.lineTo(20 + lean, -106 * sq);
  c.bezierCurveTo(30 + lean * 0.4, -80 * sq, 40, -40 * sq, 46 * (1 + melt * 0.3), -4);
  // ragged waxen foot of the robe
  for (let i = 0; i <= 10; i++) {
    const x = 46 - (i / 10) * 92;
    const y = -4 + Math.sin(i * 1.9 + f * 1.7) * 3 - (i % 2) * 4;
    c.lineTo(x * (1 + melt * 0.3), y);
  }
  c.closePath();
  c.fillStyle = linear(c, -40, 0, 40, 0, [
    [0, C.habitDark],
    [0.35, C.habit2],
    [0.6, C.habit],
    [1, C.habitDark],
  ]);
  c.fill();
  ink(c);
  // folds
  c.lineWidth = 1.2;
  c.strokeStyle = withAlpha(C.habitDark, 0.9);
  for (const fx of [-26, -14, 14, 27]) {
    c.beginPath();
    c.moveTo(fx * 0.55 + lean * 0.6, -92 * sq);
    c.quadraticCurveTo(fx * 0.9 + sway, -50 * sq, fx * 1.25, -10);
    c.stroke();
  }
  // scapular: the long front panel
  c.beginPath();
  c.moveTo(-9 + lean, -104 * sq);
  c.lineTo(9 + lean, -104 * sq);
  c.lineTo(12, -10);
  c.lineTo(-12, -10);
  c.closePath();
  c.fillStyle = linear(c, 0, -100, 0, 0, [
    [0, C.scap],
    [1, '#4e1d24'],
  ]);
  c.fill();
  ink(c, 1.2);
  // a golden sacred-heart sigil, a lantern of wax on her breast
  glow(c, lean * 0.8, -76 * sq, 14, C.flame2, 0.35);
  c.beginPath();
  c.moveTo(lean * 0.8, -68 * sq);
  c.bezierCurveTo(lean * 0.8 - 8, -74 * sq, lean * 0.8 - 5, -83 * sq, lean * 0.8, -78 * sq);
  c.bezierCurveTo(lean * 0.8 + 5, -83 * sq, lean * 0.8 + 8, -74 * sq, lean * 0.8, -68 * sq);
  c.fillStyle = C.gold;
  c.fill();
  ink(c, 1);

  // wax hem rising up the robe: the bottom of her has already melted (soft lobes, drips running down)
  {
    const L = -47;
    const n = 7;
    c.beginPath();
    c.moveTo(L, -2);
    let px = L;
    let py = -16;
    c.lineTo(px, py);
    for (let i = 1; i <= n; i++) {
      const x = L + (i / n) * 94;
      const y = -15 - Math.sin(i * 2.3 + f * 1.4) * 4 - (i % 3 === 1 ? 5 : 0);
      c.quadraticCurveTo((px + x) / 2, py - 9 - (i % 2) * 3, x, y);
      px = x;
      py = y;
    }
    c.lineTo(-L, -2);
    c.closePath();
    c.fillStyle = linear(c, 0, -30, 0, 0, [
      [0, C.wax],
      [1, C.wax3],
    ]);
    c.fill();
    ink(c, 1.2);
    c.beginPath();
    c.ellipse(-20, -14, 12, 3, -0.1, 0, TAU);
    c.fillStyle = withAlpha(C.waxHi, 0.55);
    c.fill();
  }

  // arms
  const sh = -96 * sq;
  const hands: Record<Pose, [number, number, number, number]> = {
    fold: [-7, -74, 7, -74],
    up: [-34, -158, 34, -158],
    out: [-56, -78, 56, -78],
    lean: [-30 + lean, -50, 36 + lean, -64],
    wide: [-58, -118, 58, -118],
  };
  const [lx, ly, rx, ry] = hands[o.pose];
  const fl = o.pose === 'up' ? 1 : o.pose === 'out' ? 0.6 : 0;
  if (o.pose === 'fold') {
    arm(c, -18 + lean, sh, lx, ly * sq, 0);
    arm(c, 18 + lean, sh, rx, ry * sq, 0);
    // a small candle held in prayer
    c.beginPath();
    c.rect(-3, -92 * sq, 6, 14);
    c.fillStyle = C.waxHi;
    c.fill();
    ink(c, 1);
    flame(c, 0, -93 * sq, 0.8, f, 0.6);
  } else {
    arm(c, -18 + lean, sh, lx, ly * sq, fl);
    arm(c, 18 + lean, sh, rx, ry * sq, fl);
  }

  // wimple: the white hood around the face, dripping onto the habit
  const hx = lean * 1.3 + sway * 0.4;
  const hy = -128 * sq;
  c.beginPath();
  c.moveTo(hx - 22, hy + 24);
  c.bezierCurveTo(hx - 27, hy + 8, hx - 24, hy - 21, hx, hy - 23);
  c.bezierCurveTo(hx + 24, hy - 21, hx + 27, hy + 8, hx + 22, hy + 24);
  c.quadraticCurveTo(hx, hy + 31, hx - 22, hy + 24);
  c.closePath();
  c.fillStyle = radial(c, hx - 6, hy - 8, 2, 34, [
    [0, '#fbf6ea'],
    [0.6, '#e9dfc8'],
    [1, '#c9b892'],
  ]);
  c.fill();
  ink(c);
  // the opening the face looks out of
  c.beginPath();
  c.ellipse(hx, hy + 1, 15, 17.5, 0, 0, TAU);
  c.fillStyle = '#b39a70';
  c.fill();
  // the drips running off the wimple, down the dark habit (her signature)
  const drips: [number, number, number][] = [
    [-17, 14, 3],
    [-8, 34, 3.6],
    [6, 11, 2.8],
    [16, 27, 3.4],
  ];
  for (const [x, l, w] of drips) drip(c, hx + x, hy + 25 + (Math.abs(x) > 16 ? -3 : 1), l * (1 + melt * 1.4) * (1 + ((f + Math.round(x)) % 3) * 0.05), w);
  // the face, an oval of pale wax
  c.beginPath();
  c.ellipse(hx, hy + 1.5, 12.5, 15, 0, 0, TAU);
  c.fillStyle = radial(c, hx - 3, hy - 3, 1, 16, [
    [0, '#fff4dc'],
    [0.7, '#f1d9a6'],
    [1, '#d9b67a'],
  ]);
  c.fill();
  ink(c, 1.2);
  // the dark veil band over the brow
  c.beginPath();
  c.moveTo(hx - 30, hy + 8);
  c.bezierCurveTo(hx - 30, hy - 32, hx + 30, hy - 32, hx + 30, hy + 8);
  c.bezierCurveTo(hx + 22, hy - 16, hx - 22, hy - 16, hx - 30, hy + 8);
  c.closePath();
  c.fillStyle = C.veil;
  c.fill();
  ink(c, 1.2);
  // eyes: two embers behind closed lids
  for (const s of [-1, 1]) {
    glow(c, hx + s * 4.6, hy + 1, 7, C.flame2, 0.5);
    c.beginPath();
    c.moveTo(hx + s * 7.5, hy + 0.5);
    c.quadraticCurveTo(hx + s * 4.6, hy + 3.2, hx + s * 1.8, hy + 0.5);
    c.quadraticCurveTo(hx + s * 4.6, hy + 1.2, hx + s * 7.5, hy + 0.5);
    c.fillStyle = C.eye;
    c.fill();
    c.lineWidth = 0.9;
    c.strokeStyle = '#7a3c14';
    c.stroke();
  }
  // a single tear of wax
  drip(c, hx - 5.5, hy + 3.5, 5, 1.6, C.wax2);
  // mouth: a seam, or open and drinking
  if (o.mouth) {
    c.beginPath();
    c.ellipse(hx, hy + 8.5, 3.2, 3.6, 0, 0, TAU);
    c.fillStyle = '#2a0c08';
    c.fill();
    glow(c, hx, hy + 8.5, 6, C.flame, 0.7);
  } else {
    c.beginPath();
    c.moveTo(hx - 3, hy + 8.5);
    c.quadraticCurveTo(hx, hy + 9.5, hx + 3, hy + 8.5);
    c.lineWidth = 1;
    c.strokeStyle = '#8a5a32';
    c.stroke();
  }
  c.save();
  c.translate(hx, 0);
  crownCandles(c, f, lit * (1 - melt), melt * 0.5);
  c.restore();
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

/** A wax drop falling on a marked spot. */
function drawDrop(c: Ctx): void {
  c.beginPath();
  c.moveTo(0, -14);
  c.bezierCurveTo(5, -4, 8, 2, 0, 8);
  c.bezierCurveTo(-8, 2, -5, -4, 0, -14);
  c.fillStyle = linear(c, -6, 0, 6, 0, [
    [0, C.wax3],
    [0.4, C.waxHi],
    [1, C.wax2],
  ]);
  c.fill();
  ink(c, 1.2);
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
    [0, C.wax],
    [0.7, C.wax2],
    [1, C.wax3],
  ]);
  c.fill();
  ink(c, 1.4);
  c.beginPath();
  c.ellipse(-16, -4, 18, 4, 0, 0, TAU);
  c.fillStyle = withAlpha(C.waxHi, 0.6);
  c.fill();
}

/** The level select's picture: her veiled wax face and the crown of candles, close up. */
function drawPortrait(c: Ctx): void {
  c.save();
  c.beginPath();
  c.rect(-75, -75, 150, 150);
  c.clip();
  c.translate(0, 236);
  c.scale(1.62, 1.62);
  drawAbbess(c, { pose: 'fold', f: 0 });
  c.restore();
}

// ---------------------------------------------------------------- sprites

export function abbessSprites(): Record<string, SpriteDef> {
  const out: Record<string, SpriteDef> = {};
  const boss = (o: AbOpts): SpriteDef => ({ w: 150, h: 210, ax: 0.5, ay: 0.88, flash: true, draw: (c) => drawAbbess(c, o) });
  out.abbess_portrait = { w: 150, h: 150, ax: 0.5, ay: 0.5, draw: drawPortrait };
  for (let f = 0; f < 3; f++) out['abbess_glide_' + 'abc'[f]] = boss({ pose: 'fold', f });
  out.abbess_kindle = boss({ pose: 'up', f: 1 });
  out.abbess_kindle2 = boss({ pose: 'up', f: 2 });
  out.abbess_drip = boss({ pose: 'out', f: 0 });
  out.abbess_drip2 = boss({ pose: 'out', f: 2 });
  out.abbess_trail = boss({ pose: 'lean', f: 1 });
  out.abbess_snuff = boss({ pose: 'wide', f: 0, mouth: true });
  out.abbess_snuff2 = boss({ pose: 'wide', f: 2, mouth: true, crown: 1 });
  out.abbess_melt_a = { w: 150, h: 210, ax: 0.5, ay: 0.88, draw: (c) => drawAbbess(c, { pose: 'wide', f: 0, melt: 0.25, crown: 0.6 }) };
  out.abbess_melt_b = { w: 170, h: 210, ax: 0.5, ay: 0.88, draw: (c) => drawAbbess(c, { pose: 'out', f: 1, melt: 0.55, crown: 0.2 }) };
  out.abbess_melt_c = { w: 190, h: 210, ax: 0.5, ay: 0.88, draw: (c) => drawAbbess(c, { pose: 'fold', f: 2, melt: 0.85, crown: 0 }) };
  for (let f = 0; f < 3; f++) out['abbess_candle_' + 'abc'[f]] = { w: 44, h: 92, ax: 0.5, ay: 0.86, flash: true, shadow: 14, draw: (c) => drawCandle(c, f, true) };
  out.abbess_stand = { w: 40, h: 50, ax: 0.5, ay: 0.8, shadow: 12, draw: (c) => drawCandle(c, 0, false) };
  for (const w of PEW_WIDTHS) out['abbess_pew_' + w] = { w: w + 16, h: 60, ax: 0.5, ay: 0.85, draw: (c) => drawPew(c, w, w) };
  out.abbess_altar = { w: 250, h: 120, ax: 0.5, ay: 0.78, draw: drawAltar };
  out.abbess_pillar = { w: 48, h: 116, ax: 0.5, ay: 0.92, draw: drawPillar };
  out.abbess_stain = { w: 120, h: 120, ax: 0.5, ay: 0.5, draw: drawStain };
  out.abbess_drop = { w: 20, h: 26, ax: 0.5, ay: 0.6, draw: drawDrop };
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

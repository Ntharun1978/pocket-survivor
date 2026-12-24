// Mother Sorrel and the Overgrown Conservatory, painted with Canvas2D.
//
// Palette: a moonlit glasshouse. The floor is pale sea-green tile, so that her
// briar (near black, wine red at the edge) reads as dark on light, the other
// way round from every other ward. Her own colours are wine petals, pale
// green wood and a zinc watering can of ward-light (lime). Danger is crimson;
// her blooms, the targets, are ivory on the black thorn.
import type { SpriteDef } from '../../../../art/atlas';
import { circle, ellipse, glow, linear, radial, seeded, TAU, withAlpha, type Ctx } from '../../../../art/draw';

export const SC = {
  out: '#120a14',
  // floor
  tile: '#6d8f8d',
  tile2: '#7d9e97',
  dot: '#50737a',
  grout: '#587a7a',
  moss: '#55784f',
  night: '#0a1a26',
  iron: '#dfe9e4',
  ironLo: '#7f9a9c',
  ironDk: '#3a545c',
  glass: '#2b5a70',
  glassHi: '#7fb8c8',
  // briar
  brBase: '#1a0e18',
  br0: '#2b1420',
  br1: '#4b2031',
  br2: '#7d3a47',
  spike: '#f0c3b0',
  leaf0: '#17301f',
  leaf1: '#2c5236',
  leaf2: '#5b8a4e',
  // petals
  p0: '#3f0819',
  p1: '#7c1230',
  p2: '#b32346',
  p3: '#e0526c',
  p4: '#ffa9b4',
  // her blooms
  w0: '#b98a6a',
  w1: '#f2dcc0',
  w2: '#fffaf0',
  // her wood
  k0: '#3c4a38',
  k1: '#7f9270',
  k2: '#c3d0a4',
  k3: '#eef4d2',
  // linen, zinc, ward-light
  linen: '#93a9b4',
  linenLo: '#566c79',
  zinc: '#b9ccd2',
  zincLo: '#566f7a',
  lime: '#d9ff7a',
  limeHi: '#fbffdc',
};

function ink(c: Ctx, w = 1.6, col = SC.out): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}

// ------------------------------------------------------------------- briar

type Pt = [number, number];

function bez(p0: Pt, p1: Pt, p2: Pt, p3: Pt, n: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const d = 3 * u * t * t;
    const e = t * t * t;
    out.push([a * p0[0] + b * p1[0] + d * p2[0] + e * p3[0], a * p0[1] + b * p1[1] + d * p2[1] + e * p3[1]]);
  }
  return out;
}

interface CaneOpts {
  w0: number;
  w1: number;
  lo?: string;
  mid?: string;
  hi?: string;
  /** A thorn every so many samples (0 = none). */
  every?: number;
  tl?: number;
  spike?: string;
  out?: number;
}

/** A thorned cane along sampled points, tapering from w0 to w1. */
function cane(c: Ctx, pts: Pt[], o: CaneOpts): void {
  const n = pts.length - 1;
  const L: Pt[] = [];
  const R: Pt[] = [];
  const nor: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const w = (o.w0 + (o.w1 - o.w0) * (i / n)) / 2;
    nor.push([-dy / l, dx / l]);
    L.push([pts[i][0] - (dy / l) * w, pts[i][1] + (dx / l) * w]);
    R.push([pts[i][0] + (dy / l) * w, pts[i][1] - (dx / l) * w]);
  }
  const ew = o.out ?? 1.5;
  const every = o.every ?? 3;
  const tl = o.tl ?? 7;
  if (every > 0) {
    let side = 1;
    for (let i = 1; i < n; i += every) {
      const [x, y] = pts[i];
      const [nx, ny] = nor[i];
      const w = (o.w0 + (o.w1 - o.w0) * (i / n)) / 2;
      const k = tl * (0.65 + 0.35 * (1 - i / n));
      const tx = -ny;
      const ty = nx;
      c.beginPath();
      c.moveTo(x + nx * side * w * 0.6 - tx * k * 0.34, y + ny * side * w * 0.6 - ty * k * 0.34);
      c.quadraticCurveTo(x + nx * side * (w + k * 0.45), y + ny * side * (w + k * 0.45), x + nx * side * (w + k) - tx * k * 0.4, y + ny * side * (w + k) - ty * k * 0.4);
      c.lineTo(x + nx * side * w * 0.6 + tx * k * 0.4, y + ny * side * w * 0.6 + ty * k * 0.4);
      c.closePath();
      c.fillStyle = o.spike ?? SC.spike;
      c.fill();
      ink(c, Math.max(0.8, ew * 0.7));
      side = -side;
    }
  }
  c.beginPath();
  c.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i <= n; i++) c.lineTo(L[i][0], L[i][1]);
  for (let i = n; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
  c.closePath();
  c.fillStyle = o.mid ?? SC.br1;
  c.fill();
  ink(c, ew);
  // moonlight along one side, shade along the other
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const w = (o.w0 + (o.w1 - o.w0) * (i / n)) * 0.2;
    const up = nor[i][1] < 0 || (nor[i][1] === 0 && nor[i][0] < 0) ? 1 : -1;
    const x = pts[i][0] + nor[i][0] * w * up;
    const y = pts[i][1] + nor[i][1] * w * up;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.lineWidth = Math.max(0.8, o.w0 * 0.22);
  c.strokeStyle = o.hi ?? SC.br2;
  c.stroke();
}

function leaf(c: Ctx, x: number, y: number, ang: number, l: number, col = SC.leaf1, hi = SC.leaf2): void {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(l * 0.35, -l * 0.42, l, 0);
  c.quadraticCurveTo(l * 0.35, l * 0.42, 0, 0);
  c.closePath();
  c.fillStyle = col;
  c.fill();
  ink(c, 1.1);
  c.beginPath();
  c.moveTo(l * 0.1, 0);
  c.lineTo(l * 0.85, 0);
  c.lineWidth = 1;
  c.strokeStyle = hi;
  c.stroke();
  c.restore();
}

// ------------------------------------------------------------------- roses

function petal(c: Ctx, ang: number, l: number, w: number, lo: string, mid: string, lip: string, edge = 1.2): void {
  c.save();
  c.rotate(ang);
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(-w * 0.95, -l * 0.2, -w * 1.1, -l * 0.98, -w * 0.28, -l * 0.97);
  c.quadraticCurveTo(0, -l * 1.1, w * 0.28, -l * 0.97);
  c.bezierCurveTo(w * 1.1, -l * 0.98, w * 0.95, -l * 0.2, 0, 0);
  c.closePath();
  c.fillStyle = linear(c, 0, 0, 0, -l, [
    [0, lo],
    [0.62, mid],
    [1, lip],
  ]);
  c.fill();
  ink(c, edge);
  // the curled lip catches the moon
  c.beginPath();
  c.moveTo(-w * 0.62, -l * 0.84);
  c.quadraticCurveTo(0, -l * 1.02, w * 0.62, -l * 0.84);
  c.lineWidth = Math.max(0.9, l * 0.05);
  c.strokeStyle = withAlpha(lip, 0.9);
  c.stroke();
  c.restore();
}

interface RoseCols {
  lo: string;
  mid: string;
  lip: string;
}
const WINE: RoseCols = { lo: SC.p0, mid: SC.p1, lip: SC.p2 };
const WINE2: RoseCols = { lo: SC.p0, mid: SC.p2, lip: SC.p3 };
const IVORY: RoseCols = { lo: SC.w0, mid: SC.w1, lip: SC.w2 };
const WILT: RoseCols = { lo: '#1c1012', mid: '#4a2c28', lip: '#7a5444' };

/** A many-petalled rose seen from the front. open 0 (bud) .. 1. */
function rose(c: Ctx, x: number, y: number, r: number, open: number, a: RoseCols, b: RoseCols, rot = 0, core = true): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  const R = r * (0.62 + 0.38 * open);
  for (let i = 0; i < 6; i++) petal(c, (i / 6) * TAU, R, R * 0.55, a.lo, a.mid, a.lip, 1.2);
  for (let i = 0; i < 5; i++) petal(c, ((i + 0.5) / 5) * TAU, R * 0.72, R * 0.42, b.lo, b.mid, b.lip, 1);
  if (core) {
    for (let i = 0; i < 4; i++) petal(c, ((i + 0.2) / 4) * TAU, R * 0.42, R * 0.28, a.lo, b.mid, b.lip, 0.9);
    c.beginPath();
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const rr = R * 0.22 * (1 - t);
      const an = t * 9;
      if (i === 0) c.moveTo(Math.cos(an) * rr, Math.sin(an) * rr);
      else c.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
    }
    c.lineWidth = 1;
    c.strokeStyle = withAlpha(SC.out, 0.75);
    c.stroke();
  }
  c.restore();
}

// ------------------------------------------------------------ Mother Sorrel

interface HeadOpts {
  /** 0 closed bud .. 1 wide open. */
  open: number;
  eyes: 'shut' | 'slit' | 'wide';
  mouth: 0 | 1 | 2;
  wilt?: boolean;
}

/** Her head: a face in the heart of a rose as wide as her shoulders. Anchor: the neck. */
function drawHead(c: Ctx, o: HeadOpts): void {
  const A = o.wilt ? WILT : WINE;
  const B = o.wilt ? WILT : WINE2;
  const cy = -27;
  c.save();
  c.translate(0, cy);
  const R = 26 + 20 * o.open;
  // sepals behind
  for (const s of [-1, 1]) {
    leaf(c, s * 6, 16, Math.PI / 2 - s * 0.95, 30, SC.leaf0, SC.leaf1);
    leaf(c, s * 10, 8, Math.PI / 2 - s * 1.45, 32, SC.leaf1, SC.leaf2);
  }
  // the back petals: a crown, taller above than below
  const n = 9;
  for (let i = 0; i < n; i++) {
    const an = -Math.PI * 0.86 + (i / (n - 1)) * Math.PI * 1.72;
    const k = 1 - Math.abs(an) * 0.12;
    petal(c, an * (0.35 + 0.65 * o.open), R * k * (i % 2 ? 1.05 : 0.95), R * 0.46, A.lo, A.mid, A.lip, 1.5);
  }
  const m = 7;
  for (let i = 0; i < m; i++) {
    const an = -Math.PI * 0.72 + (i / (m - 1)) * Math.PI * 1.44;
    petal(c, an * (0.3 + 0.7 * o.open), R * 0.76, R * 0.38, B.lo, B.mid, B.lip, 1.2);
  }
  const face = Math.min(1, o.open * 2.2);
  if (face > 0.15) {
    // the dark heart of the rose, then the face
    ellipse(c, 0, 2, 15 * face + 2, 18 * face + 1);
    c.fillStyle = '#1d0510';
    c.fill();
    c.beginPath();
    c.moveTo(-11 * face, -5);
    c.bezierCurveTo(-12 * face, -17 * face, 12 * face, -17 * face, 11 * face, -5);
    c.bezierCurveTo(10.5 * face, 8, 5, 14, 0, 18.5);
    c.bezierCurveTo(-5, 14, -10.5 * face, 8, -11 * face, -5);
    c.closePath();
    c.fillStyle = o.wilt
      ? '#8d8a72'
      : radial(c, -3, -4, 1, 20, [
          [0, SC.k3],
          [0.55, SC.k2],
          [1, SC.k1],
        ]);
    c.fill();
    ink(c, 1.4);
    // eyes: long, tilted, lit from inside
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * 5.2 * face, 0);
      c.rotate(s * -0.32);
      if (o.eyes === 'shut') {
        c.beginPath();
        c.moveTo(-3.6, 0);
        c.quadraticCurveTo(0, 2.4, 3.6, 0);
        ink(c, 1.4);
      } else {
        // almonds, sharp at the outer corner
        const h = o.eyes === 'wide' ? 4.6 : 2.4;
        const eye = (w: number, k: number): void => {
          c.beginPath();
          c.moveTo(-s * w * 0.8, 0.6);
          c.quadraticCurveTo(-s * w * 0.1, -k, s * w * 1.25, -k * 0.55);
          c.quadraticCurveTo(s * w * 0.35, k * 0.95, -s * w * 0.8, 0.6);
          c.closePath();
        };
        eye(5.2, h + 1.8);
        c.fillStyle = '#1d0510';
        c.fill();
        eye(4, h);
        c.fillStyle = o.eyes === 'wide' ? SC.limeHi : SC.lime;
        c.fill();
      }
      c.restore();
    }
    // a line of sap down one cheek, dark lips
    c.beginPath();
    c.moveTo(-5.6, 3.4);
    c.lineTo(-5.2, 8.5);
    c.lineWidth = 1.1;
    c.strokeStyle = withAlpha(o.wilt ? SC.k0 : SC.p2, 0.8);
    c.stroke();
    if (o.mouth === 0) {
      c.beginPath();
      c.moveTo(-3.2, 9.6);
      c.quadraticCurveTo(0, 8, 3.2, 9.6);
      c.quadraticCurveTo(0, 12, -3.2, 9.6);
      c.fillStyle = SC.p1;
      c.fill();
    } else {
      ellipse(c, 0, 10, o.mouth === 2 ? 4 : 2.6, o.mouth === 2 ? 5 : 2.6);
      c.fillStyle = '#1d0510';
      c.fill();
      ink(c, 1.2, SC.p1);
    }
    // two small petals folded over the brow like a hood
    c.save();
    c.translate(0, -4);
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * 8 * face, -5);
      c.rotate(s * (1.15 + 0.35 * (1 - o.open)));
      petal(c, s * -1.3, 17, 7.5, B.lo, B.mid, B.lip, 1.2);
      c.restore();
    }
    c.restore();
    petal(c, 0, 20 - 3 * o.open, 8, B.lo, B.mid, B.lip, 0.01);
    c.save();
    c.translate(0, -11);
    petal(c, 0, 14, 8, B.lo, B.mid, B.lip, 1.2);
    c.restore();
    if (!o.wilt && o.eyes !== 'shut') for (const s of [-1, 1]) glow(c, s * 5.2 * face, 0, 11, SC.lime, o.eyes === 'wide' ? 0.4 : 0.34);
  } else {
    // the closed bud
    petal(c, -0.5, R * 0.9, R * 0.5, A.lo, A.mid, A.lip, 1.4);
    petal(c, 0.5, R * 0.9, R * 0.5, A.lo, A.mid, A.lip, 1.4);
    c.save();
    c.translate(0, 14);
    petal(c, 0, R * 1.35, R * 0.62, B.lo, B.mid, B.lip, 1.4);
    c.restore();
    for (const s of [-1, 0, 1]) leaf(c, s * 5, 17, -Math.PI / 2 + s * 0.55, 24, SC.leaf1, SC.leaf2);
  }
  c.restore();
}

/** Bodice of split wood bound with briar. Anchor: the hips; neck at (0, -62). */
function drawTorso(c: Ctx, wilt = false): void {
  const hi = wilt ? '#8d8a72' : SC.k2;
  const mid = wilt ? '#5d5a48' : SC.k1;
  // neck
  c.beginPath();
  c.moveTo(-5, -50);
  c.quadraticCurveTo(-3.5, -60, -4.5, -70);
  c.lineTo(4.5, -70);
  c.quadraticCurveTo(3.5, -60, 5, -50);
  c.closePath();
  c.fillStyle = mid;
  c.fill();
  ink(c);
  // body: narrow waist, sharp shoulders
  c.beginPath();
  c.moveTo(-11, 4);
  c.bezierCurveTo(-9, -14, -9, -22, -14, -36);
  c.quadraticCurveTo(-20, -46, -17, -53);
  c.quadraticCurveTo(0, -58, 17, -53);
  c.quadraticCurveTo(20, -46, 14, -36);
  c.bezierCurveTo(9, -22, 9, -14, 11, 4);
  c.closePath();
  c.fillStyle = linear(c, -18, 0, 18, 0, [
    [0, mid],
    [0.35, hi],
    [1, SC.k0],
  ]);
  c.fill();
  ink(c, 1.8);
  // grain
  c.lineWidth = 1;
  c.strokeStyle = withAlpha(SC.k0, 0.65);
  for (const x of [-6, 0, 6]) {
    c.beginPath();
    c.moveTo(x * 0.8, 2);
    c.bezierCurveTo(x * 0.7, -16, x * 0.9, -30, x * 1.3, -48);
    c.stroke();
  }
  // corset of briar
  for (let i = 0; i < 3; i++) {
    const y = -8 - i * 11;
    const w = 11 + i * 2;
    cane(c, bez([-w, y + 4], [-w * 0.3, y + 7], [w * 0.3, y - 6], [w, y - 4], 8), { w0: 4.4, w1: 3.6, every: 3, tl: 5, out: 1.2 });
  }
  // the hollow under her collar where the ward-light sits
  if (!wilt) {
    ellipse(c, 0, -44, 5.4, 6.4);
    c.fillStyle = SC.k0;
    c.fill();
    ink(c, 1.2);
    ellipse(c, 0, -44, 3.4, 4.4);
    c.fillStyle = SC.lime;
    c.fill();
    glow(c, 0, -44, 15, SC.lime, 0.55);
  }
  // collar of sepals
  for (const s of [-1, 1]) {
    leaf(c, s * 9, -53, Math.PI / 2 - s * 1.75, 25, SC.leaf0, SC.leaf1);
    leaf(c, s * 7, -54, Math.PI / 2 - s * 1.25, 24, SC.leaf1, SC.leaf2);
    leaf(c, s * 4, -55, Math.PI / 2 - s * 0.6, 17, SC.leaf1, SC.leaf2);
  }
}

/** The gown: a rose worn upside down, with a gardener's apron tied over it. Anchor: the hem's middle. */
function drawSkirt(c: Ctx, f: number, wilt = false): void {
  const A = wilt ? WILT : WINE;
  const B = wilt ? WILT : WINE2;
  const sw = [0, 0.05, -0.05][f];
  c.save();
  c.translate(0, -64);
  const down = (an: number, l: number, w: number, k: RoseCols, e = 1.6) => petal(c, Math.PI + an + sw * (1 + Math.abs(an)), l, w, k.lo, k.mid, k.lip, e);
  for (const an of [-0.9, 0.9]) down(an, 74, 24, A);
  for (const an of [-0.56, 0.56]) down(an, 72, 26, A);
  for (const an of [-0.73, 0.73]) down(an, 58, 20, B, 1.3);
  down(-0.24, 69, 25, A);
  down(0.24, 69, 25, A);
  for (const an of [-0.44, 0.44]) down(an, 54, 19, B, 1.3);
  // apron
  c.beginPath();
  c.moveTo(-11, 1);
  c.bezierCurveTo(-17, 20, -20, 38, -17 + sw * 40, 53);
  c.quadraticCurveTo(-9, 49, -4, 55);
  c.quadraticCurveTo(2, 50, 7, 54);
  c.quadraticCurveTo(12, 49, 17 + sw * 40, 52);
  c.bezierCurveTo(20, 36, 17, 20, 11, 1);
  c.closePath();
  c.fillStyle = wilt
    ? '#5b625f'
    : linear(c, -18, 0, 18, 50, [
        [0, '#c4d3d6'],
        [0.5, SC.linen],
        [1, SC.linenLo],
      ]);
  c.fill();
  ink(c, 1.6);
  // pocket with her secateurs, old stains
  c.beginPath();
  c.moveTo(-10, 23);
  c.lineTo(9, 23);
  c.lineTo(8, 38);
  c.quadraticCurveTo(-1, 42, -9, 38);
  c.closePath();
  c.fillStyle = withAlpha(SC.linenLo, 0.75);
  c.fill();
  ink(c, 1.2);
  c.lineWidth = 2;
  c.strokeStyle = SC.p2;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 1, 25);
    c.quadraticCurveTo(s * 5, 18, s * 3.5, 12);
    c.stroke();
  }
  ellipse(c, 8, 45, 4, 2.4, 0.4);
  c.fillStyle = withAlpha(SC.p1, 0.5);
  c.fill();
  // the bow of briar at the waist
  cane(c, bez([-15, 0], [-6, 6], [6, -2], [15, 2], 8), { w0: 5.5, w1: 4.5, every: 3, tl: 6, out: 1.3 });
  c.restore();
}

/** A length of cane for a limb, along +x from (0,0) to (L,0). */
function drawLimb(c: Ctx, L: number, w0: number, w1: number, wood: boolean): void {
  cane(
    c,
    bez([0, 0], [L * 0.33, -L * 0.05], [L * 0.66, L * 0.05], [L, 0], 12),
    wood
      ? { w0, w1, mid: SC.k1, hi: SC.k3, every: 4, tl: 6, spike: SC.p3, out: 1.6 }
      : { w0, w1, mid: SC.br1, hi: SC.br2, every: 3, tl: 8, out: 1.7 },
  );
}

/** Hand: three long thorn fingers, along +x. */
function drawClaw(c: Ctx): void {
  for (const a of [-0.55, 0, 0.5]) {
    c.save();
    c.rotate(a);
    cane(c, bez([0, 0], [7, -3], [13, -2], [20, 3], 6), { w0: 5, w1: 1, mid: SC.k1, hi: SC.k3, every: 0, out: 1.4 });
    c.restore();
  }
  circle(c, 0, 0, 4.4);
  c.fillStyle = SC.k2;
  c.fill();
  ink(c, 1.3);
}

/** The watering can, held by its top handle at (0,0), spout to +x. */
function drawCan(c: Ctx): void {
  // handle
  c.beginPath();
  c.arc(0, 12, 13, Math.PI * 1.05, Math.PI * 1.95);
  c.lineWidth = 5.4;
  c.strokeStyle = SC.out;
  c.stroke();
  c.lineWidth = 2.8;
  c.strokeStyle = SC.zinc;
  c.stroke();
  // spout
  c.beginPath();
  c.moveTo(10, 30);
  c.lineTo(35, 7);
  c.lineTo(39, 11);
  c.lineTo(12, 38);
  c.closePath();
  c.fillStyle = SC.zinc;
  c.fill();
  ink(c, 1.6);
  c.save();
  c.translate(38, 7);
  c.rotate(-0.72);
  ellipse(c, 0, 0, 3.8, 8.5);
  c.fillStyle = SC.zincLo;
  c.fill();
  ink(c, 1.5);
  ellipse(c, 1, 0, 2, 6);
  c.fillStyle = SC.lime;
  c.fill();
  c.restore();
  // body
  c.beginPath();
  c.moveTo(-14, 14);
  c.lineTo(-16, 40);
  c.quadraticCurveTo(0, 46, 16, 40);
  c.lineTo(14, 14);
  c.quadraticCurveTo(0, 19, -14, 14);
  c.closePath();
  c.fillStyle = linear(c, -16, 0, 16, 0, [
    [0, SC.zincLo],
    [0.35, '#e6f1f2'],
    [0.7, SC.zinc],
    [1, SC.zincLo],
  ]);
  c.fill();
  ink(c, 1.8);
  ellipse(c, 0, 14, 14, 4);
  c.fillStyle = SC.lime;
  c.fill();
  ink(c, 1.5);
  c.beginPath();
  c.moveTo(-15.5, 32);
  c.quadraticCurveTo(0, 38, 15.5, 32);
  c.lineWidth = 1.3;
  c.strokeStyle = withAlpha(SC.out, 0.6);
  c.stroke();
  glow(c, 0, 12, 20, SC.lime, 0.5);
}

/** One arch of her mantle: a cane that rises, bows out and droops. Anchor: its foot. */
function drawArch(c: Ctx, v: number): void {
  const p = v ? bez([0, 0], [-14, -62], [10, -128], [70, -112], 22) : bez([0, 0], [2, -56], [18, -112], [58, -128], 22);
  for (let i = 4; i < 22; i += 4) leaf(c, p[i][0], p[i][1], (i % 8 ? -2.4 : 0.3) - i * 0.02, 17, i % 8 ? SC.leaf0 : SC.leaf1, i % 8 ? SC.leaf1 : SC.leaf2);
  cane(c, p, { w0: 9, w1: 2.4, every: 2, tl: 11, out: 1.8 });
  rose(c, p[13][0], p[13][1], 9, 0.7, WINE, WINE2, 0.4);
  rose(c, p[21][0], p[21][1], 12, 0.9, WINE, WINE2, 1.1);
}

/** The bed she is rooted in: a round zinc-lipped planter. `front` = only the lip in front of her. */
function drawBed(c: Ctx, part: 'back' | 'front' | 'broken'): void {
  const rx = 84;
  const ry = 36;
  const rnd = seeded(88);
  const wall = (a0: number, a1: number, dy = 0) => {
    c.beginPath();
    c.ellipse(0, dy, rx, ry, 0, a0, a1);
    c.ellipse(0, dy + 17, rx * 0.97, ry * 0.97, 0, a1, a0, true);
    c.closePath();
    c.fillStyle = linear(c, -rx, 0, rx, 0, [
      [0, '#4d6a70'],
      [0.35, '#cfe0dd'],
      [0.6, '#90abab'],
      [1, '#3c575e'],
    ]);
    c.fill();
    ink(c, 1.8);
  };
  if (part === 'front') {
    wall(0.05, Math.PI - 0.05);
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0.05, Math.PI - 0.05);
    c.lineWidth = 6;
    c.strokeStyle = SC.out;
    c.stroke();
    c.lineWidth = 3.4;
    c.strokeStyle = SC.iron;
    c.stroke();
    for (let i = 0; i < 7; i++) {
      const a = 0.35 + i * 0.4;
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry;
      cane(c, bez([x * 0.85, y * 0.8], [x, y - 8], [x * 1.05, y + 6], [x * 1.04, y + 20], 8), { w0: 6, w1: 2, every: 2, tl: 7, out: 1.4 });
    }
    return;
  }
  ellipse(c, 0, 16, rx * 1.1, ry * 1.12);
  c.fillStyle = 'rgba(8,20,28,0.4)';
  c.fill();
  if (part === 'broken') {
    wall(0.5, 1.15, 2);
    wall(2.0, 2.7, 3);
    ellipse(c, 0, 0, rx * 0.92, ry * 0.9);
    c.fillStyle = radial(c, 0, 0, 6, rx, [
      [0, '#4a3b38'],
      [0.6, '#6a5850'],
      [1, '#8a7767'],
    ]);
    c.fill();
    ink(c, 1.6);
    for (let i = 0; i < 24; i++) {
      const a = rnd() * TAU;
      const d = 0.75 + rnd() * 0.5;
      ellipse(c, Math.cos(a) * rx * d, Math.sin(a) * ry * d, 3 + rnd() * 6, 2 + rnd() * 3.4, rnd() * 3);
      c.fillStyle = rnd() < 0.6 ? '#6a5850' : '#94806e';
      c.fill();
      ink(c, 0.9);
    }
    for (const [x, y, r] of [
      [-96, 24, 0.5],
      [92, 30, -0.6],
      [30, 46, 0.2],
    ]) {
      c.save();
      c.translate(x, y);
      c.rotate(r);
      c.beginPath();
      c.rect(-14, -5, 28, 10);
      c.fillStyle = '#9fb7b7';
      c.fill();
      ink(c, 1.5);
      c.restore();
    }
    return;
  }
  ellipse(c, 0, 0, rx, ry);
  c.fillStyle = radial(c, 0, -4, 8, rx, [
    [0, '#55703f'],
    [0.35, '#33302b'],
    [1, '#1d181c'],
  ]);
  c.fill();
  c.lineWidth = 6;
  c.strokeStyle = SC.out;
  c.stroke();
  c.lineWidth = 3.4;
  c.strokeStyle = SC.ironLo;
  c.stroke();
  for (let i = 0; i < 30; i++) {
    const a = rnd() * TAU;
    const d = Math.sqrt(rnd()) * 0.85;
    ellipse(c, Math.cos(a) * rx * d, Math.sin(a) * ry * d, 2 + rnd() * 4, 1.4 + rnd() * 2);
    c.fillStyle = rnd() < 0.5 ? 'rgba(110,90,76,0.6)' : 'rgba(12,9,14,0.6)';
    c.fill();
  }
}

// ----------------------------------------------------------- blooms & thorn

/** A Briar Bloom: an ivory rose on a black briar stool. mode 0 bud, 1 open, 2 spitting. */
function drawBloom(c: Ctx, mode: 0 | 1 | 2, f: number): void {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    leaf(c, Math.cos(a) * 7, Math.sin(a) * 4, a, 21, i % 2 ? SC.leaf0 : SC.leaf1, SC.leaf2);
  }
  const sw = [0, 1.6, -1.4][f];
  cane(c, bez([0, 2], [-7, -9], [6 + sw, -18], [sw, -30], 8), { w0: 8, w1: 6, every: 2, tl: 8, out: 1.7 });
  const y = -36;
  if (mode === 0) {
    c.save();
    c.translate(0, y + 8);
    petal(c, -0.35, 24, 10, IVORY.lo, IVORY.mid, IVORY.lip, 1.5);
    petal(c, 0.35, 24, 10, IVORY.lo, IVORY.mid, IVORY.lip, 1.5);
    petal(c, 0, 26, 10, IVORY.lo, IVORY.mid, IVORY.lip, 1.5);
    for (const s of [-1, 0, 1]) leaf(c, s * 3, 2, -Math.PI / 2 + s * 0.6, 14, SC.leaf1, SC.leaf2);
    c.restore();
    return;
  }
  rose(c, sw, y, mode === 2 ? 30 : 27, 1, IVORY, IVORY, sw * 0.03, mode === 1);
  if (mode === 1) {
    circle(c, sw, y, 5);
    c.fillStyle = '#ffb63e';
    c.fill();
    ink(c, 1.3);
    glow(c, sw, y, 14, '#ffb63e', 0.6);
  } else {
    // the throat: a ring of teeth round a dark hole
    circle(c, sw, y, 11);
    c.fillStyle = '#2a0713';
    c.fill();
    ink(c, 1.6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      c.beginPath();
      c.moveTo(sw + Math.cos(a - 0.3) * 11, y + Math.sin(a - 0.3) * 11);
      c.lineTo(sw + Math.cos(a) * 4.6, y + Math.sin(a) * 4.6);
      c.lineTo(sw + Math.cos(a + 0.3) * 11, y + Math.sin(a + 0.3) * 11);
      c.closePath();
      c.fillStyle = SC.w2;
      c.fill();
    }
    glow(c, sw, y, 12, '#ff3a5e', 0.8);
  }
}

/** One tangle of standing thorn; neighbours overlap into a thicket. */
function drawTangle(c: Ctx, seed: number): void {
  const r = seeded(500 + seed * 31);
  const rr = (a: number, b: number) => a + r() * (b - a);
  for (let i = 0; i < 4; i++) leaf(c, rr(-17, 17), rr(-15, 17), rr(0, TAU), rr(10, 15), SC.leaf0, SC.leaf1);
  for (let i = 0; i < 4; i++) {
    const a = rr(0, TAU);
    const b = a + Math.PI + rr(-0.9, 0.9);
    const R0 = rr(21, 27);
    const p0: Pt = [Math.cos(a) * R0, Math.sin(a) * R0 * 0.85];
    const p3: Pt = [Math.cos(b) * R0, Math.sin(b) * R0 * 0.85];
    const lift = rr(6, 20);
    cane(c, bez(p0, [p0[0] * 0.3 + rr(-8, 8), p0[1] * 0.3 - lift], [p3[0] * 0.3 + rr(-8, 8), p3[1] * 0.3 - lift], p3, 14), {
      w0: rr(4.6, 7),
      w1: rr(2.6, 4),
      every: 2,
      tl: rr(7, 9.5),
      mid: i < 2 ? SC.br0 : SC.br1,
      hi: i < 2 ? SC.br1 : SC.br2,
      out: 1.3,
    });
  }
}

/** A marked cell: the tile is split and red shoots push through. */
function drawSprout(c: Ctx, seed: number): void {
  const r = seeded(900 + seed * 17);
  c.lineWidth = 2;
  c.strokeStyle = '#1b1420';
  for (let i = 0; i < 4; i++) {
    let a = (i / 4) * TAU + r();
    let x = 0;
    let y = 0;
    c.beginPath();
    c.moveTo(0, 0);
    for (let k = 0; k < 3; k++) {
      a += (r() - 0.5) * 1.1;
      x += Math.cos(a) * 7;
      y += Math.sin(a) * 6;
      c.lineTo(x, y);
    }
    c.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const x = -9 + i * 6 + r() * 3;
    const y = r() * 10 - 3;
    cane(c, bez([x, y + 3], [x - 3, y - 4], [x + 5, y - 8], [x + (r() - 0.5) * 9, y - 15], 6), { w0: 3.8, w1: 1, mid: '#c41f43', hi: '#ff9aa8', every: 2, tl: 5, spike: '#ffe1da', out: 1.1 });
  }
}

/** The root cage that shuts round Wick's feet. */
function drawCage(c: Ctx): void {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.2;
    const x = Math.cos(a) * 26;
    const y = Math.sin(a) * 13;
    cane(c, bez([x, y], [x * 1.25, y - 16], [x * 0.7, y - 28], [x * 0.18, y * 0.3 - 26], 10), { w0: 6, w1: 1.6, every: 2, tl: 7, out: 1.5 });
  }
}

/** A turning spoke of the rose wheel, along +x, 300 long. */
function drawSpoke(c: Ctx): void {
  const L = 300;
  const pts: Pt[] = [];
  for (let i = 0; i <= 60; i++) pts.push([(i / 60) * L, Math.sin(i * 0.42) * 5]);
  const pt2: Pt[] = pts.map(([x], i) => [x, -Math.sin(i * 0.42) * 5]);
  cane(c, pt2, { w0: 9, w1: 4, every: 3, tl: 11, mid: SC.br0, hi: SC.br1, out: 1.8 });
  cane(c, pts, { w0: 11, w1: 5, every: 2, tl: 13, out: 1.8 });
  for (let i = 1; i < 5; i++) rose(c, i * 62, i % 2 ? -3 : 4, 10, 0.9, WINE, WINE2, i);
}

// --------------------------------------------------------------- glasshouse

/** A potted palm at the glass. Anchor: the pot's foot. */
function drawPalm(c: Ctx, seed: number): void {
  const r = seeded(40 + seed);
  c.beginPath();
  c.moveTo(-17, -26);
  c.lineTo(-12, 0);
  c.quadraticCurveTo(0, 4, 12, 0);
  c.lineTo(17, -26);
  c.closePath();
  c.fillStyle = linear(c, -17, 0, 17, 0, [
    [0, '#6b3a34'],
    [0.4, '#b06a56'],
    [1, '#4e2a2c'],
  ]);
  c.fill();
  ink(c, 1.7);
  c.beginPath();
  c.rect(-19, -31, 38, 7);
  c.fillStyle = '#a3604f';
  c.fill();
  ink(c, 1.6);
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * (0.06 + (i / 8) * 0.88);
    const L = 44 + r() * 22;
    const ex = Math.cos(a) * L;
    const ey = -34 + Math.sin(a) * L * 1.05 + Math.abs(Math.cos(a)) * 16;
    const pts = bez([0, -30], [Math.cos(a) * L * 0.3, -34 + Math.sin(a) * L * 0.7], [Math.cos(a) * L * 0.75, -34 + Math.sin(a) * L * 1.1], [ex, ey], 10);
    const dark = i % 2 === 0;
    c.beginPath();
    for (let k = 0; k <= 10; k++) {
      const w = Math.sin((k / 10) * Math.PI) * 8 + 1;
      const [x, y] = pts[k];
      if (k === 0) c.moveTo(x, y);
      else c.lineTo(x + (k % 2 ? -w : -w * 0.4) * Math.sin(a), y + (k % 2 ? w : w * 0.4) * Math.cos(a));
    }
    for (let k = 10; k >= 0; k--) {
      const w = Math.sin((k / 10) * Math.PI) * 8 + 1;
      const [x, y] = pts[k];
      c.lineTo(x - (k % 2 ? -w : -w * 0.4) * Math.sin(a), y - (k % 2 ? w : w * 0.4) * Math.cos(a));
    }
    c.closePath();
    c.fillStyle = dark ? '#1f4a40' : '#357059';
    c.fill();
    ink(c, 1.3);
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts) c.lineTo(x, y);
    c.lineWidth = 1;
    c.strokeStyle = dark ? '#4d8a70' : '#8ec5a0';
    c.stroke();
  }
}

/** A finial post of the glasshouse: white iron, a globe lamp long dark. */
function drawPost(c: Ctx): void {
  const g = linear(c, -6, 0, 6, 0, [
    [0, SC.ironDk],
    [0.4, SC.iron],
    [1, SC.ironLo],
  ]);
  c.beginPath();
  c.rect(-9, -8, 18, 9);
  c.fillStyle = g;
  c.fill();
  ink(c, 1.6);
  c.beginPath();
  c.rect(-4.5, -92, 9, 85);
  c.fillStyle = g;
  c.fill();
  ink(c, 1.6);
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 4, -70);
    c.quadraticCurveTo(s * 22, -74, s * 18, -90);
    c.quadraticCurveTo(s * 12, -84, s * 4, -86);
    c.lineWidth = 4;
    c.strokeStyle = SC.out;
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = SC.iron;
    c.stroke();
  }
  circle(c, 0, -98, 9);
  c.fillStyle = radial(c, -3, -101, 1, 10, [
    [0, '#ffffff'],
    [0.5, '#b8dbe2'],
    [1, '#557f8e'],
  ]);
  c.fill();
  ink(c, 1.6);
  cane(c, bez([-6, 0], [12, -26], [-12, -50], [5, -78], 16), { w0: 5, w1: 2, every: 3, tl: 6, out: 1.2 });
  leaf(c, 3, -34, -0.4, 14);
  leaf(c, -4, -56, Math.PI + 0.5, 13);
}

/** The bust shown on the level select. */
function drawPortrait(c: Ctx): void {
  for (const [r, k, v] of [
    [-0.62, 0.95, 0],
    [-0.2, 1.02, 1],
    [0.12, 0.9, 0],
  ] as const) {
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * 8, 62);
      c.scale(s * k, k);
      c.rotate(-r - 0.25);
      drawArch(c, v);
      c.restore();
    }
  }
  c.save();
  c.translate(0, 96);
  c.scale(1.35, 1.35);
  drawTorso(c);
  c.translate(0, -60);
  drawHead(c, { open: 1, eyes: 'wide', mouth: 0 });
  c.restore();
}

export const TANGLES = 6;
export const SPROUTS = 3;
export const LIMB = { arm: 44, fore: 46, leg: 50 } as const;

export function sorrelSprites(): Record<string, SpriteDef> {
  const o: Record<string, SpriteDef> = {};
  const head = (h: HeadOpts): SpriteDef => ({ w: 124, h: 116, ax: 0.5, ay: 0.76, flash: true, draw: (c) => drawHead(c, h) });
  o.sorrel_portrait = { w: 176, h: 176, ax: 0.5, ay: 0.5, draw: drawPortrait };
  o.sorrel_head_bud = head({ open: 0, eyes: 'shut', mouth: 0 });
  o.sorrel_head_half = head({ open: 0.45, eyes: 'shut', mouth: 0 });
  o.sorrel_head_calm = head({ open: 0.8, eyes: 'slit', mouth: 0 });
  o.sorrel_head_blink = head({ open: 0.8, eyes: 'shut', mouth: 0 });
  o.sorrel_head_cast = head({ open: 1, eyes: 'wide', mouth: 1 });
  o.sorrel_head_cry = head({ open: 1.12, eyes: 'wide', mouth: 2 });
  o.sorrel_head_dead = head({ open: 0.6, eyes: 'shut', mouth: 0, wilt: true });
  o.sorrel_torso = { w: 74, h: 92, ax: 0.5, ay: 0.9, flash: true, draw: (c) => drawTorso(c) };
  o.sorrel_torso_dead = { w: 74, h: 92, ax: 0.5, ay: 0.9, draw: (c) => drawTorso(c, true) };
  for (let f = 0; f < 3; f++) o['sorrel_skirt_' + f] = { w: 156, h: 96, ax: 0.5, ay: 0.82, flash: true, draw: (c) => drawSkirt(c, f) };
  o.sorrel_skirt_dead = { w: 156, h: 96, ax: 0.5, ay: 0.82, draw: (c) => drawSkirt(c, 0, true) };
  o.sorrel_arm = { w: LIMB.arm + 16, h: 28, ax: 8 / (LIMB.arm + 16), ay: 0.5, flash: true, draw: (c) => drawLimb(c, LIMB.arm, 8.5, 6.5, true) };
  o.sorrel_fore = { w: LIMB.fore + 16, h: 26, ax: 8 / (LIMB.fore + 16), ay: 0.5, flash: true, draw: (c) => drawLimb(c, LIMB.fore, 7, 4.6, true) };
  o.sorrel_leg = { w: LIMB.leg + 16, h: 36, ax: 8 / (LIMB.leg + 16), ay: 0.5, flash: true, draw: (c) => drawLimb(c, LIMB.leg, 11, 8, false) };
  o.sorrel_shin = { w: LIMB.leg + 16, h: 32, ax: 8 / (LIMB.leg + 16), ay: 0.5, flash: true, draw: (c) => drawLimb(c, LIMB.leg, 8.5, 1.4, false) };
  o.sorrel_claw = { w: 48, h: 40, ax: 0.25, ay: 0.5, flash: true, draw: drawClaw };
  o.sorrel_can = { w: 74, h: 62, ax: 0.32, ay: 0.12, flash: true, draw: drawCan };
  o.sorrel_arch_0 = { w: 110, h: 164, ax: 0.22, ay: 0.95, flash: true, draw: (c) => drawArch(c, 0) };
  o.sorrel_arch_1 = { w: 122, h: 164, ax: 0.24, ay: 0.95, flash: true, draw: (c) => drawArch(c, 1) };
  o.sorrel_bed = { w: 200, h: 100, ax: 0.5, ay: 0.42, draw: (c) => drawBed(c, 'back') };
  o.sorrel_bed_front = { w: 200, h: 100, ax: 0.5, ay: 0.42, draw: (c) => drawBed(c, 'front') };
  o.sorrel_bed_broken = { w: 240, h: 112, ax: 0.5, ay: 0.42, draw: (c) => drawBed(c, 'broken') };
  o.sorrel_bloom_bud = { w: 62, h: 84, ax: 0.5, ay: 0.76, flash: true, draw: (c) => drawBloom(c, 0, 0) };
  for (let f = 0; f < 3; f++) o['sorrel_bloom_' + f] = { w: 70, h: 90, ax: 0.5, ay: 0.76, flash: true, draw: (c) => drawBloom(c, 1, f) };
  o.sorrel_bloom_spit = { w: 74, h: 92, ax: 0.5, ay: 0.76, flash: true, draw: (c) => drawBloom(c, 2, 0) };
  for (let k = 0; k < TANGLES; k++) o['sorrel_tangle_' + k] = { w: 78, h: 76, ax: 0.5, ay: 0.55, draw: (c) => drawTangle(c, k) };
  for (let k = 0; k < SPROUTS; k++) o['sorrel_sprout_' + k] = { w: 48, h: 46, ax: 0.5, ay: 0.6, draw: (c) => drawSprout(c, k) };
  o.sorrel_cage = { w: 84, h: 66, ax: 0.5, ay: 0.68, draw: drawCage };
  o.sorrel_spoke = { w: 326, h: 48, ax: 8 / 326, ay: 0.5, draw: drawSpoke };
  o.sorrel_palm_0 = { w: 150, h: 120, ax: 0.5, ay: 0.93, shadow: 26, draw: (c) => drawPalm(c, 0) };
  o.sorrel_palm_1 = { w: 150, h: 120, ax: 0.5, ay: 0.93, shadow: 26, draw: (c) => drawPalm(c, 7) };
  o.sorrel_post = { w: 60, h: 124, ax: 0.5, ay: 0.92, shadow: 14, draw: drawPost };
  o.sorrel_rose = { w: 34, h: 34, ax: 0.5, ay: 0.5, draw: (c) => rose(c, 0, 0, 14, 0.9, WINE, WINE2) };
  o.sorrel_petal = {
    w: 14,
    h: 16,
    ax: 0.5,
    ay: 0.5,
    draw: (c) => {
      c.translate(0, 6);
      petal(c, 0, 11, 5, SC.p1, SC.p2, SC.p3, 0.8);
    },
  };
  o.sorrel_ivory = {
    w: 14,
    h: 16,
    ax: 0.5,
    ay: 0.5,
    draw: (c) => {
      c.translate(0, 6);
      petal(c, 0, 11, 5, SC.w0, SC.w1, SC.w2, 0.8);
    },
  };
  o.sorrel_leaf = { w: 16, h: 12, ax: 0.5, ay: 0.5, draw: (c) => leaf(c, -6, 0, 0, 12, SC.leaf1, SC.leaf2) };
  o.sorrel_seed = {
    w: 20,
    h: 12,
    ax: 0.5,
    ay: 0.5,
    draw: (c) => {
      c.beginPath();
      c.moveTo(8, 0);
      c.quadraticCurveTo(0, -5, -7, 0);
      c.quadraticCurveTo(0, 5, 8, 0);
      c.fillStyle = '#ffe1da';
      c.fill();
      ink(c, 1.3, '#7c1230');
    },
  };
  return o;
}

// -------------------------------------------------------------- the floor

/** Encaustic tile: octagons and dots in two moonlit sea-greens, moss in the joints. Repeats every 256 units / 2. */
export function sorrelGround(size = 512): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  const r = seeded(808);
  c.fillStyle = SC.grout;
  c.fillRect(0, 0, size, size);
  const n = 6;
  const s = size / n;
  const cut = s * 0.27;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i * s;
      const y = j * s;
      const k = 0.94 + r() * 0.1;
      const base = (i + j) % 2 ? [109, 143, 141] : [125, 158, 150];
      const col = base.map((v) => Math.round(v * k));
      const g = 1.6;
      c.beginPath();
      c.moveTo(x + cut, y + g);
      c.lineTo(x + s - cut, y + g);
      c.lineTo(x + s - g, y + cut);
      c.lineTo(x + s - g, y + s - cut);
      c.lineTo(x + s - cut, y + s - g);
      c.lineTo(x + cut, y + s - g);
      c.lineTo(x + g, y + s - cut);
      c.lineTo(x + g, y + cut);
      c.closePath();
      c.fillStyle = linear(c, x, y, x + s, y + s, [
        [0, `rgb(${col[0] + 9},${col[1] + 9},${col[2] + 9})`],
        [1, `rgb(${col[0] - 7},${col[1] - 7},${col[2] - 6})`],
      ]);
      c.fill();
      // a faint pressed flower on every other tile
      if ((i + j) % 2 === 0) {
        c.save();
        c.translate(x + s / 2, y + s / 2);
        c.strokeStyle = 'rgba(58,92,92,0.35)';
        c.lineWidth = 1.6;
        for (let q = 0; q < 4; q++) {
          c.rotate(Math.PI / 2);
          c.beginPath();
          c.moveTo(0, -3);
          c.quadraticCurveTo(-8, -14, 0, -21);
          c.quadraticCurveTo(8, -14, 0, -3);
          c.stroke();
        }
        c.restore();
      }
      for (let q = 0; q < 10; q++) {
        c.fillStyle = r() < 0.5 ? 'rgba(210,232,224,0.12)' : 'rgba(30,54,58,0.14)';
        c.fillRect(x + 8 + r() * (s - 16), y + 8 + r() * (s - 16), 1 + r() * 4, 1 + r() * 2);
      }
    }
  // the dots where four octagons meet (drawn at every corner, wrapped)
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      c.save();
      c.translate(i * s, j * s);
      c.rotate(Math.PI / 4);
      const d = cut * 0.6;
      c.fillStyle = SC.dot;
      c.fillRect(-d, -d, d * 2, d * 2);
      c.fillStyle = 'rgba(140,180,180,0.22)';
      c.fillRect(-d + 3, -d + 3, d * 2 - 6, 2);
      c.restore();
    }
  // moss in some of the joints
  for (let k = 0; k < 26; k++) {
    const i = Math.floor(r() * n);
    const j = Math.floor(r() * n);
    const hor = r() < 0.5;
    const px = i * s + (hor ? cut + r() * (s - cut * 2) : 0);
    const py = j * s + (hor ? 0 : cut + r() * (s - cut * 2));
    for (let q = 0; q < 5; q++) {
      const mx = px + (r() - 0.5) * (hor ? 24 : 7);
      const my = py + (r() - 0.5) * (hor ? 7 : 24);
      if (mx < 6 || my < 6 || mx > size - 6 || my > size - 6) continue;
      circle(c, mx, my, 1.5 + r() * 3);
      c.fillStyle = r() < 0.5 ? 'rgba(74,110,66,0.8)' : 'rgba(104,142,82,0.7)';
      c.fill();
    }
  }
  return cv;
}

/** Night at the edge of the glass: a cool falling-off that keeps the middle bright. */
export function sorrelVignette(size = 256): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  const h = size / 2;
  const g = c.createRadialGradient(h, h, 0, h, h, h * Math.SQRT2);
  g.addColorStop(0, 'rgba(8,22,34,0)');
  g.addColorStop(0.42, 'rgba(8,22,34,0)');
  g.addColorStop(0.7, 'rgba(8,22,34,0.2)');
  g.addColorStop(0.88, 'rgba(6,16,28,0.5)');
  g.addColorStop(1, 'rgba(4,12,22,0.7)');
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return cv;
}

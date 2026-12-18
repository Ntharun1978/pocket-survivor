/**
 * Fen-clearing decor: lamp posts, stones, reeds, pools, mushrooms, stumps,
 * bones, fireflies and the reed/rock dressing for the clearing's rim.
 * Everything here sits UNDER the characters, so it stays cool, dark and
 * low-contrast; the only warm thing is a lit lamp (and the firefly light).
 */
import type { SpriteDef } from '../../../art/atlas';
import { circle, ellipse, glow, linear, poly, radial, seeded, TAU, withAlpha, type Ctx } from '../../../art/draw';
import { P } from '../../../art/palette';

const OUT = '#0b1020'; // outline for world things

function outline(c: Ctx, w = 1.6, col = OUT): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}

type Pt = [number, number];

/** Closed smooth curve through the midpoints of a ring of points. */
function smoothRing(c: Ctx, pts: Pt[]): void {
  const n = pts.length;
  c.beginPath();
  const m0: Pt = [(pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2];
  c.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  c.closePath();
}

/** Irregular blob ring around an ellipse. */
function blobPts(rx: number, ry: number, n: number, seed: number, jag = 0.16): Pt[] {
  const rnd = seeded(seed);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = 1 - jag / 2 + rnd() * jag;
    pts.push([Math.cos(a) * rx * k, Math.sin(a) * ry * k]);
  }
  return pts;
}

function scalePts(pts: Pt[], s: number, dx = 0, dy = 0): Pt[] {
  return pts.map(([x, y]) => [x * s + dx, y * s + dy] as Pt);
}

/** A tapered reed blade rising from (x, y). */
function bladePath(c: Ctx, x: number, y: number, len: number, lean: number, w: number): void {
  const tx = x + lean;
  const ty = y - len;
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.quadraticCurveTo(x - w / 2 + lean * 0.15, y - len * 0.6, tx, ty);
  c.quadraticCurveTo(x + w / 2 + lean * 0.25, y - len * 0.55, x + w / 2, y);
  c.closePath();
}

function blade(c: Ctx, x: number, y: number, len: number, lean: number, w: number, col: string, out = 1.1): void {
  bladePath(c, x, y, len, lean, w);
  c.fillStyle = col;
  c.fill();
  if (out > 0) outline(c, out);
}

/** Cattail on a thin stalk: stalk from (x,y) to the head top. */
function cattail(c: Ctx, x: number, y: number, len: number, lean: number, head = '#2a2019', out = 1.1): void {
  const tx = x + lean;
  const ty = y - len;
  c.strokeStyle = OUT;
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + lean * 0.2, y - len * 0.5, tx, ty);
  c.stroke();
  c.strokeStyle = '#2a5a5e';
  c.lineWidth = 0.9;
  c.stroke();
  // head sits a little below the tip
  const hx = x + lean * 0.82;
  const hy = y - len * 0.8;
  const rot = Math.atan2(lean, len) * 0.9;
  ellipse(c, hx, hy, 2, 4.6, rot);
  c.fillStyle = head;
  c.fill();
  if (out > 0) outline(c, out);
  c.fillStyle = withAlpha('#5a4a3c', 0.55);
  ellipse(c, hx - 0.7, hy - 1.2, 0.6, 2.4, rot);
  c.fill();
}

// --------------------------------------------------------------- lamp post

function lamp(lit: boolean) {
  return (c: Ctx): void => {
    // stone base
    poly(c, [-8, 0.5, 8, 0.5, 6.5, -4.5, -6.5, -4.5]);
    c.fillStyle = linear(c, -8, 0, 8, 0, [
      [0, '#24364f'],
      [0.6, '#33496a'],
      [1, '#2a3d58'],
    ]);
    c.fill();
    outline(c);
    poly(c, [-5.5, -4.5, 5.5, -4.5, 4.5, -7.5, -4.5, -7.5]);
    c.fillStyle = '#2c4260';
    c.fill();
    outline(c, 1.3);
    // moss on the base
    c.fillStyle = withAlpha(P.fen2, 0.85);
    ellipse(c, -4, -1.2, 3.4, 1.4);
    c.fill();

    // crooked iron post
    const post = (): void => {
      c.beginPath();
      c.moveTo(0, -7);
      c.quadraticCurveTo(-1.8, -30, 0.5, -46);
      c.quadraticCurveTo(2.2, -58, -0.5, -64);
    };
    c.lineCap = 'round';
    post();
    c.strokeStyle = OUT;
    c.lineWidth = 5.2;
    c.stroke();
    post();
    c.strokeStyle = '#26303f';
    c.lineWidth = 2.6;
    c.stroke();
    c.strokeStyle = withAlpha('#4a5a70', 0.8);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-0.6, -9);
    c.quadraticCurveTo(-2.2, -30, 0, -45);
    c.stroke();
    // collar rings
    for (const y of [-12, -44]) {
      c.fillStyle = '#26303f';
      c.beginPath();
      c.rect(-2.6, y - 1.2, 5.2, 2.4);
      c.fill();
      outline(c, 1.1);
    }
    // finial
    c.fillStyle = '#26303f';
    circle(c, -0.5, -65.5, 2);
    c.fill();
    outline(c, 1.2);
    // arm: curls out to the right
    const arm = (): void => {
      c.beginPath();
      c.moveTo(-0.2, -60);
      c.quadraticCurveTo(5, -63, 8.5, -60);
      c.quadraticCurveTo(10.5, -58, 8, -55.5);
    };
    arm();
    c.strokeStyle = OUT;
    c.lineWidth = 3.6;
    c.stroke();
    arm();
    c.strokeStyle = '#26303f';
    c.lineWidth = 1.6;
    c.stroke();
    // brace
    c.strokeStyle = OUT;
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(0.8, -52);
    c.quadraticCurveTo(3, -58, 7, -61);
    c.stroke();

    // hanging lantern cage (centre x = 8)
    const lx = 8;
    c.strokeStyle = OUT;
    c.lineWidth = 1.3;
    circle(c, lx, -54, 1.5);
    c.stroke();
    // roof
    poly(c, [lx - 5, -50.5, lx + 5, -50.5, lx + 2.8, -53, lx - 2.8, -53]);
    c.fillStyle = '#2e2a2c';
    c.fill();
    outline(c, 1.2);
    // glass
    c.beginPath();
    c.moveTo(lx - 4.5, -50.5);
    c.lineTo(lx + 4.5, -50.5);
    c.lineTo(lx + 5.2, -40);
    c.lineTo(lx - 5.2, -40);
    c.closePath();
    if (lit) {
      c.fillStyle = radial(c, lx, -45, 0.5, 7, [
        [0, P.amber4],
        [0.45, P.amber3],
        [1, P.amber1],
      ]);
    } else {
      c.fillStyle = linear(c, lx - 5, -50, lx + 5, -40, [
        [0, '#1a2a3c'],
        [0.5, '#122030'],
        [1, '#0d1626'],
      ]);
    }
    c.fill();
    outline(c, 1.2);
    if (lit) {
      // tiny flame
      c.beginPath();
      c.moveTo(lx, -48.6);
      c.quadraticCurveTo(lx + 2, -45, lx, -42.8);
      c.quadraticCurveTo(lx - 2, -45, lx, -48.6);
      c.fillStyle = P.amber4;
      c.fill();
      c.fillStyle = P.amber2;
      ellipse(c, lx, -43.6, 1, 0.9);
      c.fill();
    } else {
      // cold glint on the glass and a cobweb in the corner
      c.strokeStyle = withAlpha('#4f6a86', 0.55);
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(lx - 3, -49);
      c.lineTo(lx - 3.4, -43);
      c.stroke();
      c.strokeStyle = withAlpha('#6f8098', 0.35);
      c.lineWidth = 0.45;
      c.beginPath();
      c.moveTo(lx + 4.6, -49.8);
      c.lineTo(lx + 1.2, -47);
      c.moveTo(lx + 4.6, -49.8);
      c.lineTo(lx + 2.4, -45.4);
      c.moveTo(lx + 4.6, -49.8);
      c.lineTo(lx + 4.8, -44.6);
      c.moveTo(lx + 2.2, -48.6);
      c.quadraticCurveTo(lx + 3.4, -47.6, lx + 4.7, -47.6);
      c.moveTo(lx + 1.6, -46.8);
      c.quadraticCurveTo(lx + 3.4, -45.8, lx + 4.8, -46);
      c.stroke();
    }
    // cage bars
    c.strokeStyle = withAlpha('#2e2a2c', 0.9);
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(lx, -50.5);
    c.lineTo(lx, -40);
    c.stroke();
    // bottom
    poly(c, [lx - 6, -40, lx + 6, -40, lx + 4.5, -37.5, lx - 4.5, -37.5]);
    c.fillStyle = '#2e2a2c';
    c.fill();
    outline(c, 1.2);
    if (lit) {
      // tight warm glow around the glass only
      c.save();
      c.globalCompositeOperation = 'lighter';
      glow(c, lx, -45, 9, P.amber2, 0.35);
      c.restore();
      // lit edge on the post facing the lantern
      c.strokeStyle = withAlpha(P.amber2, 0.45);
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(1.6, -56);
      c.quadraticCurveTo(2.4, -48, 1.4, -40);
      c.stroke();
    } else {
      // moss creeping up the post
      c.fillStyle = withAlpha(P.fen2, 0.9);
      ellipse(c, -1.4, -9.5, 2.6, 1.5, 0.3);
      c.fill();
      ellipse(c, -1.2, -14.5, 1.6, 1.2);
      c.fill();
      c.fillStyle = withAlpha(P.fen3, 0.5);
      ellipse(c, -2, -10.2, 1.2, 0.6);
      c.fill();
    }
  };
}

// ------------------------------------------------------------------ stones

function stoneFill(c: Ctx, x0: number, x1: number): CanvasGradient {
  return linear(c, x0, 0, x1, 0, [
    [0, '#1e2d44'],
    [0.45, '#2c4160'],
    [1, '#3a5270'],
  ]);
}

function stoneA(c: Ctx): void {
  // small boulder at the foot
  const small: Pt[] = [
    [8, 0.5],
    [9, -5],
    [13, -8.5],
    [18, -7],
    [20.5, -2],
    [19, 1.2],
  ];
  c.beginPath();
  c.moveTo(small[0][0], small[0][1]);
  for (const p of small.slice(1)) c.lineTo(p[0], p[1]);
  c.closePath();
  c.fillStyle = stoneFill(c, 8, 21);
  c.fill();
  outline(c, 1.4);
  // standing stone
  const tall = (): void => {
    c.beginPath();
    c.moveTo(-11, 1);
    c.quadraticCurveTo(-13, -16, -9.5, -27);
    c.quadraticCurveTo(-5, -34, 2, -33);
    c.quadraticCurveTo(9, -31, 10.5, -22);
    c.quadraticCurveTo(12, -10, 11, 1);
    c.quadraticCurveTo(0, 3, -11, 1);
    c.closePath();
  };
  tall();
  c.fillStyle = stoneFill(c, -12, 12);
  c.fill();
  c.save();
  tall();
  c.clip();
  // shadow side + facet
  c.fillStyle = withAlpha('#0f1a2c', 0.45);
  c.beginPath();
  c.moveTo(-14, 2);
  c.lineTo(-14, -30);
  c.quadraticCurveTo(-8, -14, -6, 2);
  c.closePath();
  c.fill();
  c.strokeStyle = withAlpha('#4b6584', 0.55);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(6.5, -29);
  c.quadraticCurveTo(9, -18, 8.5, -4);
  c.stroke();
  // moss cap
  c.fillStyle = linear(c, 0, -34, 0, -22, [
    [0, P.fen3],
    [1, P.fen2],
  ]);
  c.beginPath();
  c.moveTo(-14, -26);
  c.quadraticCurveTo(-10, -22, -7, -24.5);
  c.quadraticCurveTo(-4, -21.5, -1, -24);
  c.quadraticCurveTo(2, -20.5, 5, -24.5);
  c.quadraticCurveTo(8, -22.5, 13, -25);
  c.lineTo(13, -36);
  c.lineTo(-14, -36);
  c.closePath();
  c.fill();
  c.fillStyle = withAlpha('#3d8f86', 0.6);
  ellipse(c, -1, -31.5, 5, 1.4, -0.1);
  c.fill();
  // moss at the base
  c.fillStyle = withAlpha(P.fen2, 0.8);
  ellipse(c, -6, 0, 5, 2.2);
  c.fill();
  c.restore();
  tall();
  outline(c);
  // carved rune (lighter slate, not glowing)
  c.strokeStyle = '#43597a';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(0.5, -18);
  c.lineTo(0.5, -6);
  c.moveTo(0.5, -15);
  c.lineTo(4, -18.5);
  c.moveTo(0.5, -11);
  c.lineTo(-3, -14);
  c.moveTo(0.5, -8.5);
  c.lineTo(3.5, -6);
  c.stroke();
  // little moss tuft at the boulder
  c.fillStyle = withAlpha(P.fen2, 0.9);
  ellipse(c, 14, -7.6, 3, 1.3, 0.2);
  c.fill();
}

function stoneB(c: Ctx): void {
  const body = (): void => {
    c.beginPath();
    c.moveTo(-12.5, 1);
    c.quadraticCurveTo(-14, -9, -8, -15);
    c.quadraticCurveTo(-2, -20, 5, -17);
    c.quadraticCurveTo(12, -13, 13, -5);
    c.quadraticCurveTo(13.5, 0, 11.5, 1.5);
    c.quadraticCurveTo(0, 3, -12.5, 1);
    c.closePath();
  };
  body();
  c.fillStyle = stoneFill(c, -13, 13);
  c.fill();
  c.save();
  body();
  c.clip();
  c.fillStyle = withAlpha('#0f1a2c', 0.4);
  ellipse(c, -11, -2, 6, 14);
  c.fill();
  c.fillStyle = linear(c, 0, -20, 0, -11, [
    [0, P.fen3],
    [1, P.fen2],
  ]);
  c.beginPath();
  c.moveTo(-14, -12);
  c.quadraticCurveTo(-9, -9, -5, -12);
  c.quadraticCurveTo(-1, -9.5, 3, -12.5);
  c.quadraticCurveTo(7, -10, 14, -12);
  c.lineTo(14, -22);
  c.lineTo(-14, -22);
  c.closePath();
  c.fill();
  c.fillStyle = withAlpha('#3d8f86', 0.55);
  ellipse(c, 1, -16.5, 4, 1.2);
  c.fill();
  c.strokeStyle = withAlpha('#4b6584', 0.5);
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(6, -9);
  c.lineTo(9.5, -2);
  c.stroke();
  c.restore();
  body();
  outline(c);
}

// ------------------------------------------------------------------- reeds

const REED_COLS = ['#1f4a55', '#245a60', '#2a6a6a', '#2f7a78'];

interface Blade {
  x: number;
  len: number;
  lean: number;
  w: number;
}

function reedClump(blades: Blade[], tails: Blade[], seed: number) {
  return (c: Ctx): void => {
    const rnd = seeded(seed);
    // dark base tuft
    c.fillStyle = withAlpha('#0e2230', 0.9);
    ellipse(c, 0, -0.5, Math.max(...blades.map((b) => Math.abs(b.x))) + 3, 2.4);
    c.fill();
    // back blades darker, front lighter
    blades.forEach((b, i) => {
      const t = i / Math.max(1, blades.length - 1);
      const col = REED_COLS[Math.min(REED_COLS.length - 1, Math.floor(t * REED_COLS.length * 0.999 + rnd() * 0.6))];
      if (i === Math.floor(blades.length / 2)) for (const tl of tails) cattail(c, tl.x, 0, tl.len, tl.lean);
      blade(c, b.x, 0.5, b.len, b.lean, b.w, col);
    });
    // a few crisp highlights on front blades
    c.strokeStyle = withAlpha('#4aa39a', 0.5);
    c.lineWidth = 0.6;
    for (const b of blades.slice(-3)) {
      c.beginPath();
      c.moveTo(b.x + b.w * 0.1, -1);
      c.quadraticCurveTo(b.x + b.lean * 0.15, -b.len * 0.45, b.x + b.lean * 0.6, -b.len * 0.78);
      c.stroke();
    }
  };
}

// ------------------------------------------------------------------- water

function lilyPad(c: Ctx, x: number, y: number, r: number, rot: number, col = '#1f4a55'): void {
  const notch = 0.5;
  c.beginPath();
  c.moveTo(x, y);
  c.ellipse(x, y, r, r * 0.55, 0, rot + notch / 2, rot + TAU - notch / 2);
  c.closePath();
  c.fillStyle = col;
  c.fill();
  outline(c, 0.9, withAlpha('#06101c', 0.9));
  c.strokeStyle = withAlpha('#2f7a78', 0.55);
  c.lineWidth = 0.5;
  c.beginPath();
  c.ellipse(x, y, r * 0.6, r * 0.33, 0, rot + Math.PI * 0.8, rot + Math.PI * 1.3);
  c.stroke();
}

function pool(rx: number, ry: number, seed: number, pads: [number, number, number, number][]) {
  return (c: Ctx): void => {
    const pts = blobPts(rx, ry, 11, seed, 0.2);
    // soft stain beyond the shoreline
    for (const [s, a] of [
      [1.12, 0.12],
      [1.07, 0.18],
      [1.03, 0.25],
    ] as [number, number][]) {
      smoothRing(c, scalePts(pts, s));
      c.fillStyle = withAlpha('#070b18', a);
      c.fill();
    }
    // water
    smoothRing(c, pts);
    c.fillStyle = radial(c, -rx * 0.2, -ry * 0.2, 0, rx, [
      [0, '#0c1428'],
      [0.7, '#0a1122'],
      [1, '#070b18'],
    ]);
    c.fill();
    // thin shoreline
    smoothRing(c, pts);
    c.strokeStyle = withAlpha('#1d3a52', 0.6);
    c.lineWidth = 1;
    c.stroke();
    // inner muddy bank on the far (top) edge
    c.save();
    smoothRing(c, pts);
    c.clip();
    smoothRing(c, scalePts(pts, 1, 0, 2.5));
    c.strokeStyle = withAlpha('#030610', 0.6);
    c.lineWidth = 3;
    c.stroke();
    c.restore();
    // ripples
    c.strokeStyle = withAlpha('#1d3a52', 0.45);
    c.lineWidth = 0.8;
    const rip: [number, number, number][] = [
      [-0.25, -0.15, 0.32],
      [0.2, 0.2, 0.26],
      [-0.05, 0.42, 0.16],
    ];
    for (const [fx, fy, fw] of rip) {
      c.beginPath();
      c.ellipse(fx * rx, fy * ry, fw * rx, fw * rx * 0.22, 0, Math.PI * 1.15, Math.PI * 1.85);
      c.stroke();
    }
    // a faint sky reflection
    c.strokeStyle = withAlpha('#2a4a66', 0.25);
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(-rx * 0.35, -ry * 0.45, rx * 0.18, ry * 0.08, 0, Math.PI * 1.1, Math.PI * 1.9);
    c.stroke();
    for (const [x, y, r, rot] of pads) lilyPad(c, x, y, r, rot);
  };
}

function lily(c: Ctx): void {
  lilyPad(c, -4, 1.5, 6, 0.6, '#1f4a55');
  lilyPad(c, 5, 2.5, 4.4, 2.4, '#245a60');
  lilyPad(c, 3, -2.5, 3.4, 4.2, '#1c424e');
  // closed bud
  c.beginPath();
  c.moveTo(-2.5, 0);
  c.quadraticCurveTo(-3.6, -4, -1.5, -6.2);
  c.quadraticCurveTo(0.6, -4, -0.4, 0);
  c.closePath();
  c.fillStyle = linear(c, 0, -6, 0, 0, [
    [0, '#a9c8dc'],
    [1, '#6f93ad'],
  ]);
  c.fill();
  outline(c, 0.9);
  c.fillStyle = '#245a60';
  ellipse(c, -1.5, 0, 1.8, 0.9);
  c.fill();
}

// ---------------------------------------------------------------- mushrooms

function shrooms(caps: [number, number, number][]) {
  // [x, height, cap radius] — drawn back to front by height
  return (c: Ctx): void => {
    c.save();
    c.globalCompositeOperation = 'lighter';
    glow(c, 0, -caps[0][1], 7.5, '#5fa9b8', 0.18);
    c.restore();
    for (const [x, h, r] of caps) {
      // stem
      c.beginPath();
      c.moveTo(x - r * 0.28, 0.4);
      c.quadraticCurveTo(x - r * 0.15, -h * 0.5, x - r * 0.2, -h);
      c.lineTo(x + r * 0.2, -h);
      c.quadraticCurveTo(x + r * 0.3, -h * 0.5, x + r * 0.32, 0.4);
      c.closePath();
      c.fillStyle = '#2a4a5c';
      c.fill();
      outline(c, 1);
      // cap
      c.beginPath();
      c.moveTo(x - r, -h + 0.6);
      c.quadraticCurveTo(x - r, -h - r * 1.1, x, -h - r * 1.05);
      c.quadraticCurveTo(x + r, -h - r * 1.1, x + r, -h + 0.6);
      c.quadraticCurveTo(x, -h + r * 0.35, x - r, -h + 0.6);
      c.closePath();
      c.fillStyle = linear(c, x - r, 0, x + r, 0, [
        [0, '#2f7a78'],
        [0.6, '#4a95a4'],
        [1, '#5fa9b8'],
      ]);
      c.fill();
      outline(c, 1.1);
      c.fillStyle = withAlpha('#9fd0d8', 0.55);
      ellipse(c, x + r * 0.3, -h - r * 0.6, r * 0.3, r * 0.16, -0.3);
      c.fill();
      // spots
      c.fillStyle = withAlpha('#1f4a55', 0.7);
      circle(c, x - r * 0.4, -h - r * 0.35, r * 0.13);
      c.fill();
    }
  };
}

// --------------------------------------------------------------------- stump

function stump(c: Ctx): void {
  const bark = (x0: number, x1: number): CanvasGradient =>
    linear(c, x0, 0, x1, 0, [
      [0, '#24242f'],
      [0.5, '#363645'],
      [1, '#40404f'],
    ]);
  // roots: flat tapered wedges hugging the ground
  const root = (x: number, dir: number, len: number, dy: number, thick: number): void => {
    c.beginPath();
    c.moveTo(x, -thick - 1);
    c.quadraticCurveTo(x + dir * len * 0.45, -thick * 0.6 + dy * 0.3, x + dir * len, dy);
    c.quadraticCurveTo(x + dir * len * 0.4, dy + 1.2, x - dir * 1, 1.2);
    c.closePath();
    c.fillStyle = bark(x - 6, x + 6);
    c.fill();
    outline(c, 1.3);
  };
  root(-8, -1, 9, 1.2, 3.4);
  root(7.5, 1, 8, 0.4, 3);
  root(1.5, 1, 4, 2.6, 2);
  // trunk
  const trunk = (): void => {
    c.beginPath();
    c.moveTo(-10, 0);
    c.quadraticCurveTo(-8, -8, -8.5, -14);
    c.lineTo(-6, -17.5);
    c.lineTo(-3, -15.5);
    c.lineTo(0, -19.5);
    c.lineTo(2.5, -15.5);
    c.lineTo(5.5, -17);
    c.lineTo(8.5, -14);
    c.quadraticCurveTo(8, -8, 10, 0);
    c.quadraticCurveTo(0, 2, -10, 0);
    c.closePath();
  };
  trunk();
  c.fillStyle = bark(-10, 10);
  c.fill();
  c.save();
  trunk();
  c.clip();
  // bark grooves
  c.strokeStyle = withAlpha('#1a1a24', 0.7);
  c.lineWidth = 0.9;
  for (const x of [-5.5, -1.5, 3, 6.5]) {
    c.beginPath();
    c.moveTo(x, -12);
    c.quadraticCurveTo(x - 0.8, -6, x + 0.3, 1);
    c.stroke();
  }
  // cut top
  c.fillStyle = '#4a4656';
  ellipse(c, 0, -14.5, 8.6, 3.4);
  c.fill();
  c.strokeStyle = withAlpha('#2e2c38', 0.9);
  c.lineWidth = 0.7;
  for (const k of [0.7, 0.45, 0.2]) {
    ellipse(c, 0.4, -14.4, 8.6 * k, 3.4 * k);
    c.stroke();
  }
  // moss
  c.fillStyle = withAlpha(P.fen2, 0.95);
  ellipse(c, -6, -1, 4.5, 2.4);
  c.fill();
  ellipse(c, -8, -10, 2, 3.6);
  c.fill();
  c.fillStyle = withAlpha(P.fen3, 0.6);
  ellipse(c, -6.5, -2, 2.4, 1);
  c.fill();
  c.restore();
  trunk();
  outline(c);
  // splinter highlight
  c.strokeStyle = withAlpha('#6a6878', 0.6);
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(-0.2, -18.6);
  c.lineTo(2, -15.8);
  c.stroke();
}

// --------------------------------------------------------------------- bones

function bones(c: Ctx): void {
  const BONE = '#51627c';
  const bone = (x: number, y: number, len: number, rot: number, k = 1): void => {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    const h = len / 2;
    const r = 1.4 * k;
    c.beginPath();
    c.rect(-h, -0.8 * k, len, 1.6 * k);
    circle(c, -h, -r * 0.6, r);
    c.moveTo(-h + r, r * 0.6);
    c.arc(-h, r * 0.6, r, 0, TAU);
    c.moveTo(h + r, -r * 0.6);
    c.arc(h, -r * 0.6, r, 0, TAU);
    c.moveTo(h + r, r * 0.6);
    c.arc(h, r * 0.6, r, 0, TAU);
    c.moveTo(-h + 0.01, -0.8 * k);
    c.rect(-h, -0.8 * k, len, 1.6 * k);
    c.lineWidth = 2;
    c.strokeStyle = withAlpha(OUT, 0.8);
    c.stroke();
    c.fillStyle = BONE;
    c.fill();
    c.restore();
  };
  // broken lantern frame lying on its side
  c.strokeStyle = withAlpha(OUT, 0.8);
  c.lineWidth = 2.6;
  poly(c, [3, -3.5, 10, -4.5, 11, 1.5, 4, 2.5]);
  c.stroke();
  c.strokeStyle = '#3e4a5c';
  c.lineWidth = 1.1;
  c.stroke();
  c.beginPath();
  c.moveTo(6.5, -4);
  c.lineTo(7.4, 2);
  c.stroke();
  c.fillStyle = withAlpha('#0d1626', 0.7);
  poly(c, [4, -2.6, 6.3, -3, 7, 1.4, 4.7, 1.7]);
  c.fill();
  bone(-6, -1, 9, 0.35);
  bone(-3, 3, 6, -0.5, 0.85);
  // skull-ish knuckle and a chip
  c.fillStyle = BONE;
  ellipse(c, -10.5, 3.2, 1.6, 1.1);
  c.fill();
  outline(c, 1, withAlpha(OUT, 0.8));
  ellipse(c, 0.5, -3.5, 1.1, 0.8, 0.4);
  c.fill();
  outline(c, 0.9, withAlpha(OUT, 0.8));
}

// ------------------------------------------------------------------ firefly

function firefly(c: Ctx): void {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 6);
  g.addColorStop(0, withAlpha('#d8ff9a', 1));
  g.addColorStop(0.18, withAlpha('#d8ff9a', 0.85));
  g.addColorStop(0.45, withAlpha('#d8ff9a', 0.3));
  g.addColorStop(1, withAlpha('#d8ff9a', 0));
  c.fillStyle = g;
  c.fillRect(-6, -6, 12, 12);
}

// --------------------------------------------------------------- rim dressing

function rimReed(c: Ctx): void {
  const rnd = seeded(91);
  const cols = ['#0c1a2a', '#10202f', '#132a38', '#173240', '#1b3a48'];
  // ground mass spanning the full width so neighbours join up
  c.beginPath();
  c.moveTo(-32, 1);
  c.quadraticCurveTo(-30, -9, -16, -10);
  c.quadraticCurveTo(0, -11, 16, -10);
  c.quadraticCurveTo(30, -9, 32, 1);
  c.quadraticCurveTo(0, 2.5, -32, 1);
  c.closePath();
  c.fillStyle = '#0a1624';
  c.fill();
  // three rows: back (tall, darkest) to front (short, lighter)
  const rows: [number, number, number, number][] = [
    // count, minLen, maxLen, colour index base
    [16, 36, 54, 0],
    [14, 26, 42, 2],
    [12, 14, 26, 3],
  ];
  rows.forEach(([n, lo, hi, ci], row) => {
    for (let i = 0; i < n; i++) {
      const x = -30 + (60 * (i + rnd() * 0.8)) / n;
      let len = lo + rnd() * (hi - lo);
      const lean = 3 + rnd() * 6 - (row === 2 ? 4 : 0) + (x < -22 ? 2 : 0);
      // keep every tip inside the box
      len = Math.min(len, 54);
      const tipX = Math.max(-31, Math.min(31, x + lean));
      const col = cols[Math.min(cols.length - 1, ci + (rnd() < 0.4 ? 1 : 0))];
      blade(c, x, 1, len, tipX - x, 1.8 + rnd() * 1.6, col, 0.9);
      if (row === 1 && (i === 3 || i === 10)) cattail(c, x + 1.5, 0, len + 4, tipX - x + 1, '#1a1512', 0.9);
    }
    if (row === 0) cattail(c, 14, 0, 50, 4, '#1a1512', 0.9);
  });
  // faint cool tips catching moonlight
  c.strokeStyle = withAlpha('#2a5560', 0.45);
  c.lineWidth = 0.6;
  for (let i = 0; i < 7; i++) {
    const x = -26 + i * 8.5 + rnd() * 3;
    const y = -18 - rnd() * 10;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 1.5, y - 6);
    c.stroke();
  }
}

function rimRock(c: Ctx): void {
  // water line ripple under the rock
  c.fillStyle = withAlpha('#070b18', 0.6);
  ellipse(c, 0, 4.6, 18, 4);
  c.fill();
  const body = (): void => {
    c.beginPath();
    c.moveTo(-15, 5);
    c.quadraticCurveTo(-17, -2, -10, -6.5);
    c.quadraticCurveTo(-3, -10.5, 5, -8.5);
    c.quadraticCurveTo(14, -6, 16, 1);
    c.quadraticCurveTo(16.5, 4, 14, 5);
    c.quadraticCurveTo(0, 7, -15, 5);
    c.closePath();
  };
  body();
  c.fillStyle = linear(c, -16, 0, 16, 0, [
    [0, '#18263a'],
    [0.5, '#22344c'],
    [1, '#2c4260'],
  ]);
  c.fill();
  c.save();
  body();
  c.clip();
  // submerged lower half: darker, wet
  c.fillStyle = withAlpha('#070b18', 0.6);
  c.fillRect(-18, 1.5, 36, 6);
  c.fillStyle = withAlpha(P.fen2, 0.7);
  ellipse(c, -3, -8.5, 7, 2);
  c.fill();
  c.restore();
  body();
  outline(c, 1.4);
  // waterline rim and ripples
  c.strokeStyle = withAlpha('#1d3a52', 0.7);
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-16, 2.8);
  c.quadraticCurveTo(0, 4.4, 16.5, 2.4);
  c.stroke();
  c.strokeStyle = withAlpha('#1d3a52', 0.4);
  c.beginPath();
  c.ellipse(0, 4.2, 17.5, 3.4, 0, Math.PI * 0.2, Math.PI * 0.8);
  c.stroke();
  c.strokeStyle = withAlpha('#4b6584', 0.5);
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(6, -7);
  c.quadraticCurveTo(11, -5, 13.5, -1);
  c.stroke();
}

// ------------------------------------------------------------------ export

export const WORLD_SPRITES: Record<string, SpriteDef> = {
  lamp_off: { w: 34, h: 78, ax: 0.5, ay: 72 / 78, draw: lamp(false), shadow: 9 },
  lamp_on: { w: 34, h: 78, ax: 0.5, ay: 72 / 78, draw: lamp(true), shadow: 9 },
  stone_a: { w: 44, h: 40, ax: 0.5, ay: 36 / 40, draw: stoneA, shadow: 14 },
  stone_b: { w: 30, h: 28, ax: 0.5, ay: 24 / 28, draw: stoneB, shadow: 9 },
  reeds_a: {
    w: 30,
    h: 40,
    ax: 0.5,
    ay: 38 / 40,
    draw: reedClump(
      [
        { x: -6, len: 26, lean: -5, w: 2.6 },
        { x: 3, len: 31, lean: 6, w: 2.6 },
        { x: -2, len: 34, lean: 3, w: 3 },
        { x: 6, len: 22, lean: 8, w: 2.4 },
        { x: -4, len: 20, lean: -8, w: 2.6 },
        { x: 1, len: 24, lean: 4.5, w: 2.8 },
        { x: -1, len: 15, lean: -3, w: 2.6 },
      ],
      [
        { x: 0, len: 36, lean: 3, w: 0 },
        { x: -3, len: 29, lean: -2, w: 0 },
      ],
      11,
    ),
  },
  reeds_b: {
    w: 22,
    h: 32,
    ax: 0.5,
    ay: 30 / 32,
    draw: reedClump(
      [
        { x: -3, len: 22, lean: -4, w: 2.4 },
        { x: 2, len: 26, lean: 5, w: 2.6 },
        { x: 4, len: 17, lean: 6, w: 2.2 },
        { x: -1, len: 19, lean: 1.5, w: 2.6 },
        { x: -4, len: 13, lean: -5, w: 2.2 },
      ],
      [{ x: 0.5, len: 27, lean: 2.5, w: 0 }],
      12,
    ),
  },
  reeds_c: {
    w: 40,
    h: 34,
    ax: 0.5,
    ay: 31 / 34,
    draw: reedClump(
      [
        { x: -9, len: 16, lean: -9, w: 2.4 },
        { x: 9, len: 17, lean: 9, w: 2.4 },
        { x: -4, len: 22, lean: -5, w: 2.6 },
        { x: 5, len: 21, lean: 6, w: 2.6 },
        { x: 0, len: 24, lean: 2, w: 2.8 },
        { x: -12, len: 10, lean: -6, w: 2.2 },
        { x: 12, len: 11, lean: 6, w: 2.2 },
        { x: -6, len: 13, lean: -3, w: 2.6 },
        { x: 6, len: 12, lean: 4, w: 2.6 },
        { x: 1, len: 11, lean: -1, w: 2.6 },
      ],
      [{ x: 3, len: 28, lean: 3, w: 0 }],
      13,
    ),
  },
  pool_a: {
    w: 120,
    h: 70,
    ax: 0.5,
    ay: 0.5,
    draw: pool(50, 27, 21, [
      [26, 6, 4.4, 0.5],
      [32, 10, 3.2, 3],
      [-30, 9, 3.6, 5],
    ]),
  },
  pool_b: {
    w: 80,
    h: 50,
    ax: 0.5,
    ay: 0.5,
    draw: pool(33, 19, 34, [[-14, 6, 3.6, 1.2]]),
  },
  lily: { w: 22, h: 14, ax: 0.5, ay: 0.5, draw: lily },
  shroom_a: {
    w: 18,
    h: 16,
    ax: 0.5,
    ay: 14 / 16,
    draw: shrooms([
      [-1, 7, 4.2],
      [4.5, 4.5, 3],
      [-5.5, 3.5, 2.4],
      [1.5, 2, 1.8],
    ]),
  },
  shroom_b: {
    w: 14,
    h: 12,
    ax: 0.5,
    ay: 11 / 12,
    draw: shrooms([
      [-1.5, 4.5, 3.2],
      [3, 2.5, 2.2],
    ]),
  },
  stump: { w: 34, h: 28, ax: 0.5, ay: 24 / 28, draw: stump, shadow: 12 },
  bones: { w: 26, h: 14, ax: 0.5, ay: 0.5, draw: bones },
  firefly: { w: 12, h: 12, ax: 0.5, ay: 0.5, draw: firefly },
  rim_reed: { w: 64, h: 58, ax: 0.5, ay: 56 / 58, draw: rimReed },
  rim_rock: { w: 40, h: 22, ax: 0.5, ay: 0.5, draw: rimRock },
};

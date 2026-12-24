// The Wyrd Three and their Loom Room, painted with Canvas2D.
//
// Three sisters, one family: ashen skin, silver braids, a woven band over the
// eyes with a single stitched eye on it, and the same knot for a brooch. What
// tells them apart is everything else:
//   Brannoch   madder red    a wall of a woman, barrel skirt, stone hammer
//   Síle       acid green    all shins and elbows, a needle as long as she is
//   Old Murrin heather       a drifting hump of shawls under a tall distaff
// Their three thread colours are the only saturated colours in the room; the
// floor is a dark undyed tartan, so whatever is bright on it is a sister's.
//
// Each sister is a puppet: the parts below hang from the joints in rig.ts.
import type { SpriteDef } from '../../../../art/atlas';
import { circle, ellipse, glow, linear, poly, radial, roundRect, seeded, TAU, withAlpha, type Ctx } from '../../../../art/draw';

export interface Dye {
  /** Thread colour (crown, marks). */
  thread: string;
  hot: string;
  cloth: string;
  cloth2: string;
  clothHi: string;
  dark: string;
}

export const DYES: Dye[] = [
  { thread: '#ff4b38', hot: '#ffd9c4', cloth: '#8c2a28', cloth2: '#6b1d20', clothHi: '#bb4438', dark: '#360d13' },
  { thread: '#c3f53c', hot: '#f7ffd6', cloth: '#5f7d22', cloth2: '#43591a', clothHi: '#8fb238', dark: '#1e2a0c' },
  { thread: '#e36cff', hot: '#fce2ff', cloth: '#64459a', cloth2: '#4a3078', clothHi: '#8a68c4', dark: '#21133c' },
];

export const C = {
  out: '#0b0910',
  skin: '#d8ccd2',
  skin2: '#a9979f',
  skinHi: '#f3ebee',
  hair: '#e6e3ec',
  hair2: '#a9a5b8',
  hairDk: '#77738a',
  linen: '#d6c8a6',
  linen2: '#9c8e6e',
  wood: '#5a4433',
  wood2: '#7a5e45',
  woodDk: '#2f231b',
  woodHi: '#a58362',
  stone: '#7e7b86',
  stone2: '#a7a4ad',
  stoneDk: '#4a4852',
  iron: '#3b3a44',
  iron2: '#686673',
  silver: '#dfe4ea',
  silver2: '#8d95a3',
  floor: '#1c2126',
};

function ink(c: Ctx, w = 1.8): void {
  c.lineWidth = w;
  c.strokeStyle = C.out;
  c.stroke();
}

/** A closed shape from a path function: fill, then outline. */
function shape(c: Ctx, path: () => void, fill: string | CanvasGradient, w = 1.8): void {
  c.beginPath();
  path();
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  ink(c, w);
}

/** Tartan lines over the current shape. */
function tartan(c: Ctx, path: () => void, d: Dye, step: number, skew = 0.12, a = 0.55): void {
  c.save();
  c.beginPath();
  path();
  c.closePath();
  c.clip();
  c.lineWidth = 1.4;
  for (let k = -20; k < 20; k++) {
    c.strokeStyle = withAlpha(k % 3 === 0 ? C.linen : k % 2 ? d.dark : d.clothHi, k % 3 === 0 ? a * 0.55 : a);
    c.beginPath();
    c.moveTo(k * step, -200);
    c.lineTo(k * step + 200 * skew, 80);
    c.stroke();
    c.beginPath();
    c.moveTo(-160, k * step - 60);
    c.quadraticCurveTo(0, k * step - 60 + 10, 160, k * step - 60);
    c.stroke();
  }
  c.restore();
}

/** The family's three-loop knot. */
export function knot(c: Ctx, x: number, y: number, r: number, col: string, w: number, rot = -Math.PI / 2): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  for (let i = 0; i < 3; i++) {
    const a = rot + (i / 3) * TAU;
    c.beginPath();
    c.ellipse(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.62, r * 0.36, a, 0, TAU);
    c.stroke();
  }
}

/** A plait from (x, y) along (dx, dy): alternating lobes, a coloured tie, a tuft. */
function braid(c: Ctx, x: number, y: number, dx: number, dy: number, n: number, w: number, tie: string, bend = 0): void {
  const l = Math.hypot(dx, dy) || 1;
  const px = -dy / l;
  const py = dx / l;
  const a = Math.atan2(dy, dx);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const b = Math.sin(t * Math.PI) * bend;
    const s = i % 2 ? 1 : -1;
    const ww = w * (1 - t * 0.35);
    ellipse(c, x + dx * t + px * (b + s * ww * 0.16), y + dy * t + py * (b + s * ww * 0.16), (l / n) * 0.95, ww * 0.52, a + s * 0.5);
    c.fillStyle = i % 2 ? C.hair : C.hair2;
    c.fill();
    ink(c, 1.1);
  }
  const ex = x + dx;
  const ey = y + dy;
  c.beginPath();
  c.moveTo(ex - px * w * 0.35, ey - py * w * 0.35);
  c.lineTo(ex + (dx / l) * w * 1.2, ey + (dy / l) * w * 1.2);
  c.lineTo(ex + px * w * 0.35, ey + py * w * 0.35);
  c.closePath();
  c.fillStyle = C.hair2;
  c.fill();
  ink(c, 1);
  ellipse(c, ex, ey, w * 0.2, w * 0.46, a);
  c.fillStyle = tie;
  c.fill();
  ink(c, 1);
}

/** The woven band over the eyes with its one stitched eye. */
function band(c: Ctx, x: number, y: number, w: number, h: number, d: Dye, look = 2): void {
  c.beginPath();
  c.moveTo(x - w, y - h * 0.5);
  c.quadraticCurveTo(x, y - h * 0.15, x + w, y - h * 0.6);
  c.lineTo(x + w, y + h * 0.45);
  c.quadraticCurveTo(x, y + h * 0.95, x - w, y + h * 0.5);
  c.closePath();
  c.fillStyle = linear(c, 0, y - h, 0, y + h, [
    [0, d.cloth],
    [1, d.dark],
  ]);
  c.fill();
  ink(c, 1.3);
  const ex = x + look;
  const ey = y + h * 0.12;
  glow(c, ex, ey, h * 1.5, d.thread, 0.6);
  c.beginPath();
  c.moveTo(ex - h * 0.85, ey);
  c.quadraticCurveTo(ex, ey - h * 0.75, ex + h * 0.85, ey);
  c.quadraticCurveTo(ex, ey + h * 0.75, ex - h * 0.85, ey);
  c.fillStyle = d.hot;
  c.fill();
  c.lineWidth = 1.2;
  c.strokeStyle = d.thread;
  c.stroke();
  circle(c, ex + h * 0.08, ey, h * 0.22);
  c.fillStyle = C.out;
  c.fill();
}

// --------------------------------------------------------------- Brannoch

function bBoot(c: Ctx): void {
  shape(
    c,
    () => {
      c.moveTo(-11, -16);
      c.lineTo(9, -16);
      c.lineTo(10, -8);
      c.quadraticCurveTo(24, -8, 23, 1);
      c.lineTo(-12, 1);
    },
    linear(c, 0, -16, 0, 2, [
      [0, '#4d3528'],
      [1, '#1f1511'],
    ]),
  );
  c.lineWidth = 2;
  c.strokeStyle = C.iron2;
  c.beginPath();
  c.moveTo(-11, 0);
  c.lineTo(22, 0);
  c.stroke();
}

function bBody(c: Ctx): void {
  const d = DYES[0];
  // barrel skirt
  const skirt = () => {
    c.moveTo(-37, -80);
    c.bezierCurveTo(-52, -52, -56, -30, -53, -12);
    c.quadraticCurveTo(-30, -5, 0, -7);
    c.quadraticCurveTo(30, -5, 52, -13);
    c.bezierCurveTo(54, -34, 48, -56, 34, -80);
  };
  shape(
    c,
    skirt,
    linear(c, -54, 0, 54, 0, [
      [0, d.dark],
      [0.4, d.cloth],
      [0.75, d.cloth2],
      [1, d.dark],
    ]),
  );
  tartan(c, skirt, d, 11);
  c.beginPath();
  skirt();
  c.closePath();
  ink(c, 2);
  // leather apron
  shape(
    c,
    () => {
      c.moveTo(-20, -82);
      c.lineTo(26, -82);
      c.quadraticCurveTo(34, -44, 30, -16);
      c.quadraticCurveTo(4, -9, -20, -16);
      c.quadraticCurveTo(-26, -46, -20, -82);
    },
    linear(c, -20, -80, 30, -14, [
      [0, '#6d4a34'],
      [1, '#33211a'],
    ]),
  );
  c.setLineDash([3, 3]);
  c.lineWidth = 1.2;
  c.strokeStyle = withAlpha(C.linen, 0.55);
  c.beginPath();
  c.moveTo(-15, -76);
  c.quadraticCurveTo(-20, -44, -15, -20);
  c.quadraticCurveTo(5, -14, 25, -20);
  c.quadraticCurveTo(28, -46, 21, -76);
  c.stroke();
  c.setLineDash([]);
  // the chest: shoulders wider than her hips
  shape(
    c,
    () => {
      c.moveTo(-36, -76);
      c.bezierCurveTo(-46, -92, -54, -104, -48, -118);
      c.quadraticCurveTo(-30, -130, 2, -129);
      c.quadraticCurveTo(34, -130, 47, -117);
      c.bezierCurveTo(52, -102, 42, -90, 34, -76);
      c.quadraticCurveTo(0, -68, -36, -76);
    },
    linear(c, -48, -128, 40, -76, [
      [0, d.clothHi],
      [0.45, d.cloth],
      [1, d.dark],
    ]),
    2,
  );
  // belt, a plate of iron
  shape(
    c,
    () => {
      c.moveTo(-39, -84);
      c.quadraticCurveTo(0, -74, 37, -84);
      c.lineTo(36, -73);
      c.quadraticCurveTo(0, -63, -39, -73);
    },
    C.iron,
    1.6,
  );
  roundRect(c, -5, -83, 20, 17, 3);
  c.fillStyle = C.stone2;
  c.fill();
  ink(c, 1.5);
  knot(c, 5, -74.5, 6.5, C.iron, 1.5);
  // the shawl over both shoulders
  const shawl = () => {
    c.moveTo(-52, -108);
    c.bezierCurveTo(-52, -130, -20, -138, 4, -134);
    c.bezierCurveTo(30, -138, 52, -128, 51, -108);
    c.quadraticCurveTo(28, -100, 8, -88);
    c.quadraticCurveTo(-22, -96, -52, -108);
  };
  shape(c, shawl, d.cloth2, 2);
  tartan(c, shawl, DYES[0], 8, 0.3, 0.7);
  c.beginPath();
  shawl();
  c.closePath();
  ink(c, 2);
  c.lineWidth = 1.5;
  c.strokeStyle = d.clothHi;
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const x = -50 + t * 100;
    const y = x < 8 ? -107 + ((x + 50) / 58) * 18 : -89 - ((x - 8) / 42) * 18;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (i % 2 ? 1 : -1), y + 7);
    c.stroke();
  }
  circle(c, 8, -94, 7.5);
  c.fillStyle = C.silver;
  c.fill();
  ink(c, 1.4);
  knot(c, 8, -94, 6, d.cloth2, 1.4);
}

function bHead(c: Ctx, fall = false): void {
  const d = DYES[0];
  // far braid
  braid(c, 11, -12, 16, 48, 7, 13, d.thread, -4);
  // jaw like an anvil
  shape(
    c,
    () => {
      c.moveTo(-17, -30);
      c.bezierCurveTo(-18, -46, 16, -48, 19, -30);
      c.bezierCurveTo(22, -22, 23, -12, 18, -5);
      c.quadraticCurveTo(8, 4, -6, 1);
      c.quadraticCurveTo(-18, -4, -17, -30);
    },
    radial(c, 6, -24, 2, 30, [
      [0, C.skinHi],
      [0.55, C.skin],
      [1, C.skin2],
    ]),
    1.8,
  );
  // hair, scraped back and knotted on top
  shape(
    c,
    () => {
      c.moveTo(-20, -20);
      c.bezierCurveTo(-25, -50, 4, -54, 20, -34);
      c.quadraticCurveTo(6, -40, -6, -33);
      c.quadraticCurveTo(-13, -28, -13, -14);
    },
    linear(c, -20, -50, 16, -20, [
      [0, C.hair],
      [1, C.hair2],
    ]),
    1.6,
  );
  ellipse(c, -4, -51, 11, 8.5, -0.2);
  c.fillStyle = C.hair;
  c.fill();
  ink(c, 1.5);
  c.lineWidth = 1.1;
  c.strokeStyle = C.hairDk;
  for (const o of [-5, 0, 5]) {
    c.beginPath();
    c.arc(-4 + o, -51, 6, 0.9, 2.5);
    c.stroke();
  }
  shape(c, () => c.rect(-11, -45, 14, 4.5), d.thread, 1.1);
  band(c, 4, -24, 16, 9, d, 5);
  // broad nose, a hard mouth
  c.beginPath();
  c.moveTo(13, -20);
  c.quadraticCurveTo(21, -15, 14, -12);
  c.lineWidth = 1.5;
  c.strokeStyle = C.skin2;
  c.stroke();
  c.beginPath();
  if (fall) c.arc(9, -2, 4, Math.PI * 1.15, Math.PI * 1.9);
  else {
    c.moveTo(3, -7);
    c.quadraticCurveTo(10, -9, 16, -6);
  }
  c.lineWidth = 2;
  c.strokeStyle = '#5d4650';
  c.stroke();
  // near braid, thick as a rope, over the shawl
  braid(c, -13, -14, -9, 58, 8, 15, d.thread, 5);
}

function limbPart(c: Ctx, l: number, w0: number, w1: number, fill: string | CanvasGradient, lw = 1.8): void {
  c.beginPath();
  c.arc(0, 0, w0, Math.PI * 0.5, Math.PI * 1.5);
  c.lineTo(l, -w1);
  c.arc(l, 0, w1, -Math.PI * 0.5, Math.PI * 0.5);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  ink(c, lw);
}

function bUpper(c: Ctx): void {
  const d = DYES[0];
  limbPart(
    c,
    32,
    15,
    12.5,
    linear(c, 0, -14, 0, 14, [
      [0, d.clothHi],
      [0.5, d.cloth],
      [1, d.dark],
    ]),
    2,
  );
  // the sleeve is rolled at the elbow
  ellipse(c, 30, 0, 5.5, 14);
  c.fillStyle = C.linen;
  c.fill();
  ink(c, 1.5);
}

function bFore(c: Ctx): void {
  limbPart(
    c,
    34,
    11.5,
    9.5,
    linear(c, 0, -11, 0, 11, [
      [0, C.skinHi],
      [0.5, C.skin],
      [1, C.skin2],
    ]),
    2,
  );
  // iron bracer
  shape(
    c,
    () => {
      c.moveTo(13, -12);
      c.lineTo(27, -11);
      c.lineTo(27, 11);
      c.lineTo(13, 12);
    },
    linear(c, 0, -12, 0, 12, [
      [0, C.iron2],
      [1, C.iron],
    ]),
    1.5,
  );
  c.lineWidth = 2;
  c.strokeStyle = DYES[0].thread;
  c.beginPath();
  c.moveTo(20, -11);
  c.lineTo(20, 11);
  c.stroke();
  // fist
  roundRect(c, 29, -11, 19, 22, 8);
  c.fillStyle = C.skin;
  c.fill();
  ink(c, 1.8);
  c.lineWidth = 1.2;
  c.strokeStyle = C.skin2;
  for (const y of [-5, 0, 5]) {
    c.beginPath();
    c.moveTo(39, y);
    c.lineTo(47, y);
    c.stroke();
  }
}

/** The stone hammer, laid along +x from her grip. */
function bHammer(c: Ctx): void {
  const d = DYES[0];
  shape(
    c,
    () => c.roundRect(-18, -4.5, 100, 9, 4),
    linear(c, 0, -5, 0, 5, [
      [0, C.woodHi],
      [0.5, C.wood2],
      [1, C.woodDk],
    ]),
  );
  c.lineWidth = 3;
  c.strokeStyle = d.cloth;
  for (let x = 2; x < 34; x += 6) {
    c.beginPath();
    c.moveTo(x, -4.5);
    c.lineTo(x + 3, 4.5);
    c.stroke();
  }
  // the head: a loom weight grown monstrous
  shape(
    c,
    () => {
      c.moveTo(66, -34);
      c.lineTo(104, -37);
      c.quadraticCurveTo(113, -34, 114, -26);
      c.lineTo(114, 26);
      c.quadraticCurveTo(113, 34, 104, 37);
      c.lineTo(66, 34);
      c.quadraticCurveTo(59, 0, 66, -34);
    },
    linear(c, 60, -34, 112, 34, [
      [0, C.stone2],
      [0.5, C.stone],
      [1, C.stoneDk],
    ]),
    2.4,
  );
  const r = seeded(9);
  c.fillStyle = withAlpha(C.stoneDk, 0.6);
  for (let i = 0; i < 16; i++) circle(c, 68 + r() * 40, -30 + r() * 60, 0.8 + r() * 1.6), c.fill();
  for (const y of [-25, 20]) {
    shape(c, () => c.rect(62, y, 52, 6), C.iron, 1.4);
    c.fillStyle = C.iron2;
    for (const x of [68, 88, 107]) circle(c, x, y + 3, 1.7), c.fill();
  }
  glow(c, 88, 0, 20, d.thread, 0.5);
  knot(c, 88, 0, 13, d.thread, 2.6);
}

// ------------------------------------------------------------------- Síle

function sThigh(c: Ctx): void {
  limbPart(c, 34, 6, 4, linear(c, 0, -5, 0, 5, [[0, '#b9b3a4'], [1, '#6f6a60']]), 1.6);
}

function sShin(c: Ctx): void {
  limbPart(c, 33, 4.4, 2.8, linear(c, 0, -4, 0, 4, [[0, '#cbc4b2'], [1, '#807a6d']]), 1.6);
  // cross-gartered in her colour, and a foot like a shears' point
  c.lineWidth = 1.5;
  c.strokeStyle = DYES[1].cloth;
  for (let x = 6; x < 30; x += 6) {
    c.beginPath();
    c.moveTo(x, -4);
    c.lineTo(x + 4, 4);
    c.stroke();
  }
  shape(
    c,
    () => {
      c.moveTo(30, 3);
      c.lineTo(35, -4);
      c.quadraticCurveTo(38, -10, 34, -18);
      c.quadraticCurveTo(42, -12, 40, 3);
    },
    DYES[1].cloth,
    1.4,
  );
}

/** Her body, from the hips (0, 0) up; leans about them. */
function sBody(c: Ctx): void {
  const d = DYES[1];
  // ragged tails streaming behind
  shape(
    c,
    () => {
      c.moveTo(-6, -14);
      c.bezierCurveTo(-22, -4, -34, 8, -52, 10);
      c.lineTo(-36, 14);
      c.lineTo(-44, 26);
      c.lineTo(-24, 18);
      c.lineTo(-24, 34);
      c.lineTo(-8, 18);
      c.lineTo(2, 30);
      c.lineTo(10, 10);
      c.lineTo(8, -14);
    },
    linear(c, -50, 20, 10, -10, [
      [0, d.dark],
      [0.6, d.cloth2],
      [1, d.cloth],
    ]),
    1.6,
  );
  // a bodice laced tight as a bobbin
  shape(
    c,
    () => {
      c.moveTo(-7, -6);
      c.quadraticCurveTo(-5, -24, -11, -44);
      c.quadraticCurveTo(0, -52, 13, -46);
      c.quadraticCurveTo(8, -24, 9, -6);
      c.quadraticCurveTo(1, 1, -7, -6);
    },
    linear(c, -10, 0, 12, 0, [
      [0, d.cloth2],
      [0.45, d.clothHi],
      [1, d.cloth2],
    ]),
    1.7,
  );
  c.lineWidth = 1.3;
  c.strokeStyle = d.hot;
  for (let y = -36; y < -8; y += 6) {
    c.beginPath();
    c.moveTo(-1, y);
    c.lineTo(7, y + 5);
    c.moveTo(7, y);
    c.lineTo(-1, y + 5);
    c.stroke();
  }
  // shawl: the family tartan, worn as a scarf with its end flying
  const sc = () => {
    c.moveTo(-13, -42);
    c.quadraticCurveTo(0, -60, 15, -46);
    c.quadraticCurveTo(12, -36, 2, -37);
    c.quadraticCurveTo(-16, -38, -40, -26);
    c.lineTo(-34, -36);
    c.lineTo(-46, -38);
    c.quadraticCurveTo(-26, -44, -13, -42);
  };
  shape(c, sc, d.cloth, 1.6);
  tartan(c, sc, d, 5, 0.4, 0.8);
  c.beginPath();
  sc();
  c.closePath();
  ink(c, 1.5);
  circle(c, 6, -40, 4);
  c.fillStyle = C.silver;
  c.fill();
  ink(c, 1.1);
}

function sHead(c: Ctx, fall = false): void {
  const d = DYES[1];
  // a long neck and a chin you could sew with
  shape(c, () => c.rect(-3, -8, 6.5, 13), C.skin2, 1.3);
  shape(
    c,
    () => {
      c.moveTo(-9, -24);
      c.bezierCurveTo(-8, -36, 10, -37, 12, -24);
      c.quadraticCurveTo(13, -12, 11, 0);
      c.quadraticCurveTo(1, -3, -5, -10);
      c.quadraticCurveTo(-9, -16, -9, -24);
    },
    radial(c, 4, -20, 1, 20, [
      [0, C.skinHi],
      [0.6, C.skin],
      [1, C.skin2],
    ]),
    1.6,
  );
  shape(
    c,
    () => {
      c.moveTo(-11, -14);
      c.bezierCurveTo(-17, -40, 6, -42, 13, -28);
      c.quadraticCurveTo(0, -32, -5, -22);
      c.quadraticCurveTo(-6, -16, -11, -14);
    },
    linear(c, -10, -36, 10, -20, [
      [0, C.hair],
      [1, C.hair2],
    ]),
    1.4,
  );
  band(c, 3, -20, 9.5, 6.5, d, 3.5);
  // needle nose and a thin, amused mouth
  c.beginPath();
  c.moveTo(11, -18);
  c.lineTo(18, -11);
  c.lineTo(11, -11);
  c.fillStyle = C.skin;
  c.fill();
  ink(c, 1.2);
  c.beginPath();
  if (fall) c.arc(9, -3, 2, Math.PI, TAU);
  else {
    c.moveTo(3, -7.5);
    c.quadraticCurveTo(8, -4, 11.5, -8);
  }
  c.lineWidth = 1.3;
  c.strokeStyle = '#5d4650';
  c.stroke();
}

/** Her hair: one long plait like a thread, laid along -x. */
function sHair(c: Ctx): void {
  braid(c, 0, 0, -62, 6, 11, 9, DYES[1].thread, -5);
}

function sUpper(c: Ctx): void {
  limbPart(c, 24, 5, 3.6, linear(c, 0, -5, 0, 5, [[0, DYES[1].clothHi], [1, DYES[1].cloth2]]), 1.5);
}

function sFore(c: Ctx): void {
  limbPart(c, 24, 3.6, 2.6, linear(c, 0, -4, 0, 4, [[0, C.skinHi], [1, C.skin2]]), 1.5);
  c.lineWidth = 2;
  c.strokeStyle = DYES[1].thread;
  c.beginPath();
  c.moveTo(17, -3.5);
  c.lineTo(17, 3.5);
  c.stroke();
  ellipse(c, 28, 0, 5.4, 4.2);
  c.fillStyle = C.skin;
  c.fill();
  ink(c, 1.4);
}

/** Her needle along +x, the eye behind her hand. */
function sNeedle(c: Ctx): void {
  c.beginPath();
  c.moveTo(96, 0);
  c.quadraticCurveTo(50, -3.6, -16, -4.2);
  c.quadraticCurveTo(-34, -7.5, -44, 0);
  c.quadraticCurveTo(-34, 7.5, -16, 4.2);
  c.quadraticCurveTo(50, 3.6, 96, 0);
  c.closePath();
  c.fillStyle = linear(c, 0, -5, 0, 5, [
    [0, '#ffffff'],
    [0.5, C.silver],
    [1, C.silver2],
  ]);
  c.fill();
  ink(c, 1.8);
  ellipse(c, -30, 0, 8, 2.6);
  c.fillStyle = C.out;
  c.fill();
}

// ------------------------------------------------------------- Old Murrin

/** The hump of shawls she drifts under. `f` ripples the fringe. */
function mBody(c: Ctx, f: number): void {
  const d = DYES[2];
  const rip = (i: number) => Math.sin(i * 1.7 + (f / 3) * TAU) * 3.5;
  // fringe hanging clear of the floor
  c.lineCap = 'round';
  for (let i = 0; i <= 16; i++) {
    const x = -50 + i * 5.9;
    const y0 = -20 + Math.sin(i * 0.9) * 3;
    c.beginPath();
    c.moveTo(x, y0);
    c.quadraticCurveTo(x + rip(i) * 0.4, y0 + 9, x - 3 + rip(i), y0 + 17 + (i % 3) * 3);
    c.lineWidth = 3.4;
    c.strokeStyle = C.out;
    c.stroke();
    c.lineWidth = 1.7;
    c.strokeStyle = i % 3 === 0 ? d.thread : i % 3 === 1 ? d.clothHi : C.hair2;
    c.stroke();
  }
  const under = () => {
    c.moveTo(-54, -18);
    c.bezierCurveTo(-56, -56, -40, -92, -8, -94);
    c.bezierCurveTo(20, -94, 40, -76, 46, -48);
    c.quadraticCurveTo(50, -30, 45, -18);
    for (let i = 0; i <= 8; i++) c.lineTo(45 - i * 12.3, -16 + (i % 2 ? 4 : -2) + rip(i) * 0.4);
  };
  shape(
    c,
    under,
    linear(c, -50, -80, 46, -20, [
      [0, d.cloth],
      [0.55, d.cloth2],
      [1, d.dark],
    ]),
    2,
  );
  // three shawls laid one over another, each a paler wool
  const lay = (k: number) => () => {
    c.moveTo(-50 + k * 5, -44 - k * 14);
    c.bezierCurveTo(-46 + k * 5, -80 - k * 5, -22, -98 - k, 0, -96);
    c.bezierCurveTo(22, -94, 34 - k * 4, -80, 42 - k * 7, -56 - k * 6);
    c.quadraticCurveTo(14, -30 - k * 16, -12, -36 - k * 15);
    c.quadraticCurveTo(-34, -34 - k * 14, -50 + k * 5, -44 - k * 14);
  };
  for (let k = 0; k < 3; k++) {
    shape(c, lay(k), [d.cloth2, d.cloth, d.clothHi][k], 1.7);
    tartan(c, lay(k), d, 7 + k, 0.25, k === 1 ? 0.75 : 0.35);
    c.beginPath();
    lay(k)();
    c.closePath();
    ink(c, 1.6);
  }
  // pins and stray threads in her back
  for (const [x, y, a] of [
    [-30, -80, -2.3],
    [-16, -91, -1.9],
    [-39, -66, -2.7],
  ]) {
    c.lineWidth = 1.6;
    c.strokeStyle = C.silver;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11);
    c.stroke();
    circle(c, x + Math.cos(a) * 12, y + Math.sin(a) * 12, 2);
    c.fillStyle = d.thread;
    c.fill();
    ink(c, 0.8);
  }
  circle(c, 20, -50, 5.6);
  c.fillStyle = C.silver;
  c.fill();
  ink(c, 1.3);
  knot(c, 20, -50, 4.6, d.cloth2, 1.2);
}

/** Head thrust forward and down out of the hump; anchored at the neck. */
function mHead(c: Ctx, fall = false): void {
  const d = DYES[2];
  braid(c, 4, 6, 10, 42, 8, 9, d.thread, -4);
  shape(
    c,
    () => {
      c.moveTo(-6, -16);
      c.bezierCurveTo(0, -27, 20, -26, 24, -12);
      c.quadraticCurveTo(26, 0, 19, 9);
      c.quadraticCurveTo(10, 14, 2, 8);
      c.quadraticCurveTo(-6, 0, -6, -16);
    },
    radial(c, 14, -8, 2, 24, [
      [0, C.skin],
      [0.7, '#c1b1ba'],
      [1, C.skin2],
    ]),
    1.7,
  );
  // a nose that has threaded ten thousand needles
  c.beginPath();
  c.moveTo(22, -9);
  c.bezierCurveTo(34, -6, 35, 4, 29, 6);
  c.quadraticCurveTo(27, 0, 20, 1);
  c.closePath();
  c.fillStyle = C.skin;
  c.fill();
  ink(c, 1.3);
  // wrinkles and a sunk mouth
  c.lineWidth = 1.1;
  c.strokeStyle = '#8b7580';
  c.beginPath();
  c.moveTo(10, 2);
  c.quadraticCurveTo(8, 6, 11, 9);
  c.stroke();
  c.beginPath();
  c.moveTo(14, fall ? 9 : 7);
  c.quadraticCurveTo(19, fall ? 5 : 9, 22, fall ? 9 : 5);
  c.lineWidth = 1.5;
  c.strokeStyle = '#5d4650';
  c.stroke();
  band(c, 11, -9, 13, 7.5, d, 5);
  // hood
  const hood = () => {
    c.moveTo(-20, 14);
    c.bezierCurveTo(-26, -20, -4, -40, 24, -24);
    c.quadraticCurveTo(10, -24, 4, -14);
    c.quadraticCurveTo(-2, -2, 2, 16);
    c.quadraticCurveTo(-8, 20, -20, 14);
  };
  shape(c, hood, d.cloth, 1.8);
  tartan(c, hood, d, 7, 0.4, 0.6);
  c.beginPath();
  hood();
  c.closePath();
  ink(c, 1.8);
  // wisps of silver at the brow
  c.lineWidth = 1.6;
  c.strokeStyle = C.hair;
  for (const k of [0, 1, 2]) {
    c.beginPath();
    c.moveTo(6 + k * 5, -21 - k);
    c.quadraticCurveTo(12 + k * 5, -20, 13 + k * 5, -14);
    c.stroke();
  }
}

function mUpper(c: Ctx): void {
  const d = DYES[2];
  // a hanging sleeve
  shape(
    c,
    () => {
      c.moveTo(-5, -8);
      c.lineTo(22, -8);
      c.quadraticCurveTo(28, 2, 24, 17);
      c.quadraticCurveTo(8, 14, -6, 8);
    },
    linear(c, 0, -8, 0, 16, [
      [0, d.clothHi],
      [1, d.cloth2],
    ]),
    1.6,
  );
}

function mFore(c: Ctx): void {
  limbPart(c, 24, 3.8, 2.6, linear(c, 0, -4, 0, 4, [[0, C.skin], [1, C.skin2]]), 1.5);
  // fingers long as knitting pins
  for (const a of [-0.55, -0.2, 0.15, 0.5]) {
    c.beginPath();
    c.moveTo(25, 0);
    c.quadraticCurveTo(33, a * 14, 40, a * 16 + 2);
    c.lineWidth = 4;
    c.strokeStyle = C.out;
    c.stroke();
    c.lineWidth = 2.2;
    c.strokeStyle = C.skin;
    c.stroke();
  }
}

/** The distaff: a staff taller than she is, dressed with a cloud of wool. Gripped at (0, 0), up is -y. */
function mDistaff(c: Ctx): void {
  const d = DYES[2];
  shape(
    c,
    () => c.roundRect(-3, -96, 6, 158, 3),
    linear(c, -3, 0, 3, 0, [
      [0, C.woodHi],
      [0.5, C.wood2],
      [1, C.woodDk],
    ]),
    1.5,
  );
  // the wool: puffs heaped into a flame shape
  const puffs: [number, number, number][] = [
    [-9, -62, 11],
    [9, -64, 11],
    [0, -56, 9],
    [-12, -78, 13],
    [12, -80, 13],
    [0, -76, 14],
    [-8, -96, 12],
    [8, -97, 11],
    [0, -112, 10],
    [3, -123, 6],
  ];
  c.beginPath();
  for (const [x, y, r] of puffs) {
    c.moveTo(x + r + 1.6, y);
    c.arc(x, y, r + 1.6, 0, TAU);
  }
  c.fillStyle = C.out;
  c.fill();
  for (const [x, y, r] of puffs) {
    circle(c, x, y, r);
    c.fillStyle = radial(c, x - r * 0.3, y - r * 0.4, 0, r * 1.2, [
      [0, '#f3e6ff'],
      [0.55, '#c3a4ea'],
      [1, '#8a68c4'],
    ]);
    c.fill();
  }
  c.lineWidth = 1.2;
  c.strokeStyle = withAlpha('#ffffff', 0.5);
  for (const [x, y, r] of puffs) {
    c.beginPath();
    c.arc(x, y, r * 0.6, 3.6, 5.2);
    c.stroke();
  }
  // ribbon tying it on
  c.lineWidth = 3;
  c.strokeStyle = d.thread;
  c.beginPath();
  c.moveTo(-13, -70);
  c.quadraticCurveTo(0, -62, 13, -71);
  c.moveTo(-14, -88);
  c.quadraticCurveTo(0, -80, 14, -89);
  c.stroke();
}

/** A drop spindle with its whorl and a cop of her thread. */
function mSpindle(c: Ctx): void {
  shape(c, () => c.rect(-1.4, 0, 2.8, 30), C.woodHi, 1.1);
  ellipse(c, 0, 12, 6, 8);
  c.fillStyle = DYES[2].thread;
  c.fill();
  ink(c, 1.2);
  c.lineWidth = 1;
  c.strokeStyle = DYES[2].cloth2;
  for (const y of [7, 11, 15]) {
    c.beginPath();
    c.moveTo(-5, y);
    c.lineTo(5, y + 2);
    c.stroke();
  }
  ellipse(c, 0, 21, 9, 3.2);
  c.fillStyle = C.stone2;
  c.fill();
  ink(c, 1.2);
}

// ----------------------------------------------------- whole-body poses

/** Each sister as one picture: on her knees when the life gives out. */
function drawFall(c: Ctx, who: number): void {
  c.save();
  if (who === 0) {
    c.save();
    c.translate(-40, 0);
    c.rotate(-0.06);
    bHammer(c);
    c.restore();
    c.scale(1.05, 0.86);
    c.translate(0, 10);
    bBody(c);
    c.save();
    c.translate(-34, -108);
    c.rotate(1.35);
    bUpper(c);
    c.translate(32, 0);
    c.rotate(-0.5);
    bFore(c);
    c.restore();
    c.translate(12, -112);
    c.rotate(0.35);
    bHead(c, true);
  } else if (who === 1) {
    c.save();
    c.translate(34, -44);
    c.rotate(1.35);
    sNeedle(c);
    c.restore();
    c.save();
    c.translate(-4, -30);
    c.rotate(0.35);
    sThigh(c);
    c.translate(34, 0);
    c.rotate(2.3);
    sShin(c);
    c.restore();
    c.translate(-4, -30);
    c.rotate(0.3);
    c.save();
    c.translate(-4, -58);
    c.rotate(-0.9);
    sHair(c);
    c.restore();
    sBody(c);
    c.save();
    c.translate(3, -48);
    c.rotate(0.35);
    sHead(c, true);
    c.restore();
    c.translate(-6, -40);
    c.rotate(0.4);
    sUpper(c);
    c.translate(24, 0);
    c.rotate(-0.5);
    sFore(c);
  } else {
    c.save();
    c.translate(46, -8);
    c.rotate(0.28);
    c.scale(1, 0.92);
    mDistaff(c);
    c.restore();
    c.translate(0, 14);
    c.scale(1.06, 0.88);
    mBody(c, 0);
    c.translate(26, -50);
    c.rotate(0.45);
    mHead(c, true);
  }
  c.restore();
}

/** The level-select picture: three heads on one thread. */
function drawPortrait(c: Ctx): void {
  c.save();
  c.translate(-33, 112);
  c.scale(1.12, 1.12);
  bBody(c);
  c.translate(2, -122);
  bHead(c);
  c.restore();
  c.save();
  c.translate(43, 84);
  c.scale(1.7, 1.7);
  c.save();
  c.translate(-6, -64);
  c.rotate(-0.75);
  c.scale(0.8, 0.9);
  sHair(c);
  c.restore();
  sBody(c);
  c.translate(3, -47);
  sHead(c);
  c.restore();
  // the one thread, passed from hand to hand behind the eldest
  for (const [w, col] of [
    [6, C.out],
    [3, '#ffffff'],
  ] as [number, string][]) {
    c.beginPath();
    c.moveTo(-76, 22);
    c.quadraticCurveTo(0, 46, 76, 14);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  }
  c.save();
  c.translate(-6, 116);
  c.scale(1.12, 1.12);
  mBody(c, 1);
  c.translate(21, -62);
  c.scale(1.25, 1.25);
  mHead(c);
  c.restore();
}

// -------------------------------------------------- crowns and small things

/** The crown of whoever's turn it is: a twist of her own thread with three lozenges. */
function drawCrown(c: Ctx, d: Dye): void {
  // back of the hoop
  ellipse(c, 0, 4, 22, 7);
  c.lineWidth = 6;
  c.strokeStyle = C.out;
  c.stroke();
  c.lineWidth = 3;
  c.strokeStyle = d.cloth;
  c.stroke();
  const pts: [number, number, number][] = [
    [-18, 1, 15],
    [0, 7, 24],
    [18, 1, 15],
  ];
  for (const [x, y, h] of pts) {
    shape(
      c,
      () => {
        c.moveTo(x - 7, y);
        c.lineTo(x + x * 0.16, y - h);
        c.lineTo(x + 7, y);
      },
      linear(c, 0, y, 0, y - h, [
        [0, d.thread],
        [1, d.hot],
      ]),
      1.8,
    );
    const tx = x + x * 0.16;
    const ty = y - h - 4;
    poly(c, [tx, ty - 7, tx + 5, ty, tx, ty + 7, tx - 5, ty]);
    c.fillStyle = d.hot;
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = C.out;
    c.stroke();
  }
  // front of the hoop, twisted
  c.beginPath();
  c.ellipse(0, 4, 22, 7, 0, 0.05, Math.PI - 0.05);
  c.lineWidth = 8.5;
  c.strokeStyle = C.out;
  c.stroke();
  c.lineWidth = 5.5;
  c.strokeStyle = d.thread;
  c.stroke();
  c.lineWidth = 1.5;
  c.strokeStyle = d.hot;
  for (let i = 1; i < 9; i++) {
    const a = (i / 9) * Math.PI;
    const x = Math.cos(a) * 22;
    const y = 4 + Math.sin(a) * 7;
    c.beginPath();
    c.moveTo(x - 1.5, y - 2.5);
    c.lineTo(x + 1.5, y + 2.5);
    c.stroke();
  }
}

/** Shears: "cut here" over the sister a strung thread hangs from. */
function drawShears(c: Ctx): void {
  circle(c, 0, 0, 13);
  c.fillStyle = withAlpha(C.out, 0.85);
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = DYES[2].thread;
  c.stroke();
  for (const s of [-1, 1]) {
    c.save();
    c.rotate(s * 0.36);
    shape(
      c,
      () => {
        c.moveTo(-1.6, 2);
        c.lineTo(0, -10.5);
        c.lineTo(2, 2);
      },
      C.silver,
      0.9,
    );
    ellipse(c, 0, 5.8, 2.6, 3.4);
    c.lineWidth = 1.7;
    c.strokeStyle = C.silver;
    c.stroke();
    c.restore();
  }
}

/** The bone peg a strung thread is tied to. */
function drawPeg(c: Ctx, d: Dye): void {
  ellipse(c, 0, 1, 10, 4);
  c.fillStyle = 'rgba(3,3,8,0.55)';
  c.fill();
  shape(
    c,
    () => {
      c.moveTo(-3, 1);
      c.lineTo(-4.5, -20);
      c.quadraticCurveTo(0, -27, 4.5, -20);
      c.lineTo(3, 1);
    },
    linear(c, -4, 0, 4, 0, [
      [0, '#fff8e8'],
      [1, C.linen2],
    ]),
    1.5,
  );
  c.lineWidth = 3.4;
  c.strokeStyle = C.out;
  c.beginPath();
  c.moveTo(-6, -8);
  c.lineTo(6, -11);
  c.moveTo(-6, -4);
  c.lineTo(6, -7);
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = d.thread;
  c.stroke();
}

function drawPin(c: Ctx): void {
  ellipse(c, 0, 0, 6, 2.6);
  c.fillStyle = 'rgba(3,3,8,0.6)';
  c.fill();
  shape(
    c,
    () => {
      c.moveTo(-2, 0);
      c.lineTo(-2.6, -28);
      c.quadraticCurveTo(0, -36, 2.6, -28);
      c.lineTo(2, 0);
    },
    linear(c, -2, 0, 2, 0, [
      [0, '#ffffff'],
      [1, C.silver2],
    ]),
    1.4,
  );
  ellipse(c, 0, -28, 1, 3.4);
  c.fillStyle = C.out;
  c.fill();
}

/** A ball of yarn wound from all three threads: what is left of them. */
function drawBall(c: Ctx): void {
  ellipse(c, 0, 15, 20, 6);
  c.fillStyle = 'rgba(3,3,8,0.5)';
  c.fill();
  circle(c, 0, 0, 17);
  c.fillStyle = DYES[2].cloth2;
  c.fill();
  c.save();
  circle(c, 0, 0, 17);
  c.clip();
  c.lineWidth = 2.6;
  for (let i = 0; i < 21; i++) {
    c.strokeStyle = [DYES[0].thread, DYES[1].thread, DYES[2].thread][i % 3];
    c.beginPath();
    c.ellipse(0, 0, 18, 3 + ((i * 5) % 15), (i % 7) * 0.45, 0, TAU);
    c.stroke();
  }
  c.fillStyle = radial(c, -6, -7, 2, 24, [
    [0, 'rgba(255,255,255,0.3)'],
    [0.5, 'rgba(255,255,255,0)'],
    [1, 'rgba(5,4,12,0.6)'],
  ]);
  c.fillRect(-18, -18, 36, 36);
  c.restore();
  circle(c, 0, 0, 17);
  ink(c, 2);
}

function drawPuff(c: Ctx): void {
  c.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [x, y, r] of [
    [-3, 1, 4],
    [3, 0, 4.4],
    [0, -3, 3.8],
    [1, 3, 3.4],
  ])
    circle(c, x, y, r), c.fill();
}

// ------------------------------------------------------------- the loom room

/** The great warp-weighted loom on the north wall. */
function drawLoom(c: Ctx): void {
  const H = 262;
  ellipse(c, 0, 0, 186, 20);
  c.fillStyle = 'rgba(3,3,8,0.6)';
  c.fill();
  // warp threads down to their stone weights
  for (let i = 0; i <= 40; i++) {
    const x = -132 + i * 6.6;
    c.lineWidth = 1.6;
    c.strokeStyle = withAlpha(C.linen, 0.4 + (i % 2) * 0.18);
    c.beginPath();
    c.moveTo(x, -H + 30);
    c.lineTo(x * 1.02, -30);
    c.stroke();
  }
  // the finished cloth: three figures' worth of colour, still unravelled at the foot
  const cloth = () => {
    c.moveTo(-136, -H + 26);
    c.lineTo(136, -H + 26);
    c.lineTo(136, -118);
    for (let i = 0; i <= 16; i++) c.lineTo(136 - i * 17, -118 + (i % 2 ? 10 : 0) + Math.sin(i * 1.3) * 7);
  };
  shape(c, cloth, '#262a35', 2);
  c.save();
  c.beginPath();
  cloth();
  c.closePath();
  c.clip();
  const bands: [number, number, string][] = [
    [-H + 26, 10, '#6e2c2b'],
    [-H + 38, 4, C.linen2],
    [-H + 44, 8, '#54682a'],
    [-H + 54, 4, C.linen2],
    [-H + 60, 8, '#553f7e'],
    [-146, 6, C.linen2],
    [-136, 8, '#6e2c2b'],
  ];
  for (const [y, h, col] of bands) {
    c.fillStyle = col;
    c.fillRect(-140, y, 280, h);
  }
  for (let i = 0; i < 3; i++) {
    const x = -84 + i * 84;
    circle(c, x, -172, 26);
    c.lineWidth = 3;
    c.strokeStyle = withAlpha(C.linen, 0.55);
    c.stroke();
    knot(c, x, -172, 19, ['#b8433a', '#8dad3a', '#8f6acb'][i], 4, -Math.PI / 2 + i);
  }
  c.strokeStyle = 'rgba(0,0,0,0.22)';
  c.lineWidth = 1;
  for (let y = -H + 28; y < -100; y += 4) {
    c.beginPath();
    c.moveTo(-140, y);
    c.lineTo(140, y);
    c.stroke();
  }
  c.restore();
  for (let i = 0; i < 14; i++) {
    const x = -130 + i * 20;
    ellipse(c, x, -20 + (i % 2) * 5, 7, 9);
    c.fillStyle = C.stone;
    c.fill();
    ink(c, 1.4);
    circle(c, x, -24 + (i % 2) * 5, 2);
    c.fillStyle = C.out;
    c.fill();
  }
  // posts and beams
  const wood = (x0: number, x1: number) =>
    linear(c, x0, 0, x1, 0, [
      [0, C.woodDk],
      [0.4, C.wood2],
      [1, C.woodDk],
    ]);
  for (const s of [-1, 1]) {
    shape(
      c,
      () => {
        c.moveTo(s * 146, -H - 6);
        c.lineTo(s * 164, -H - 6);
        c.lineTo(s * 172, 2);
        c.lineTo(s * 148, 2);
      },
      wood(s * 146, s * 170),
      2.2,
    );
    c.fillStyle = withAlpha(C.woodDk, 0.8);
    for (let y = -220; y < -20; y += 34) c.fillRect(s * 156 - 3, y, 6, 12);
    knot(c, s * 156, -H + 10, 9, C.linen2, 2);
  }
  shape(
    c,
    () => c.roundRect(-182, -H - 2, 364, 22, 9),
    linear(c, 0, -H - 2, 0, -H + 20, [
      [0, C.woodHi],
      [0.4, C.wood2],
      [1, C.woodDk],
    ]),
    2.2,
  );
  shape(
    c,
    () => c.roundRect(-158, -104, 316, 9, 4),
    linear(c, 0, -104, 0, -95, [
      [0, C.woodHi],
      [1, C.woodDk],
    ]),
    1.8,
  );
}

/** A spindle as tall as a pillar, wound with dull wool. */
function drawSpindlePost(c: Ctx, col: string, colDk: string): void {
  ellipse(c, 0, 0, 30, 10);
  c.fillStyle = 'rgba(3,3,8,0.55)';
  c.fill();
  shape(c, () => c.rect(-5, -146, 10, 146), linear(c, -5, 0, 5, 0, [[0, C.woodDk], [0.5, C.wood2], [1, C.woodDk]]), 1.8);
  circle(c, 0, -148, 7);
  c.fillStyle = C.wood2;
  c.fill();
  ink(c, 1.6);
  const cop = () => {
    c.moveTo(-8, -130);
    c.bezierCurveTo(-34, -96, -32, -52, -22, -26);
    c.lineTo(22, -26);
    c.bezierCurveTo(32, -52, 34, -96, 8, -130);
  };
  shape(
    c,
    cop,
    linear(c, -28, 0, 28, 0, [
      [0, colDk],
      [0.38, col],
      [1, colDk],
    ]),
    2,
  );
  c.save();
  c.beginPath();
  cop();
  c.closePath();
  c.clip();
  c.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    c.strokeStyle = withAlpha(i % 3 ? colDk : '#cfc6b4', i % 3 ? 0.7 : 0.16);
    c.beginPath();
    c.moveTo(-34, -132 + i * 4.4);
    c.quadraticCurveTo(0, -122 + i * 4.4, 34, -134 + i * 4.4);
    c.stroke();
  }
  c.restore();
  ellipse(c, 0, -20, 28, 9);
  c.fillStyle = C.wood;
  c.fill();
  ink(c, 1.8);
  ellipse(c, 0, -23, 28, 9);
  c.fillStyle = C.wood2;
  c.fill();
  ink(c, 1.8);
}

function drawBasket(c: Ctx): void {
  ellipse(c, 0, 0, 34, 9);
  c.fillStyle = 'rgba(3,3,8,0.55)';
  c.fill();
  for (const [x, y, r, col] of [
    [-14, -28, 11, '#7a3431'],
    [13, -29, 12, '#54467a'],
    [0, -35, 11, '#5d6d34'],
  ] as [number, number, number, string][]) {
    circle(c, x, y, r);
    c.fillStyle = col;
    c.fill();
    ink(c, 1.5);
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(230,220,200,0.28)';
    for (const a of [0.3, 1.2, 2.2]) {
      c.beginPath();
      c.ellipse(x, y, r * 0.9, r * 0.35, a, 0, Math.PI);
      c.stroke();
    }
  }
  const b = () => {
    c.moveTo(-28, -26);
    c.quadraticCurveTo(0, -17, 28, -26);
    c.lineTo(22, 0);
    c.quadraticCurveTo(0, 6, -22, 0);
  };
  shape(c, b, C.wood, 1.8);
  c.save();
  c.beginPath();
  b();
  c.closePath();
  c.clip();
  c.lineWidth = 2;
  for (let j = 0; j < 5; j++)
    for (let i = -6; i < 7; i++) {
      c.strokeStyle = (i + j) % 2 ? C.wood2 : C.woodDk;
      c.beginPath();
      c.moveTo(i * 5, -20 + j * 5);
      c.lineTo(i * 5 + 5, -20 + j * 5);
      c.stroke();
    }
  c.restore();
}

// ---------------------------------------------------------------- sprites

export function wyrdSprites(): Record<string, SpriteDef> {
  const out: Record<string, SpriteDef> = {};
  const part = (w: number, h: number, ax: number, ay: number, draw: (c: Ctx) => void): SpriteDef => ({ w, h, ax, ay, flash: true, draw });
  out.wyrd_b_boot = part(42, 24, 0.36, 0.82, bBoot);
  out.wyrd_b_body = part(124, 146, 0.5, 0.97, bBody);
  out.wyrd_b_head = part(76, 126, 0.46, 0.52, (c) => bHead(c));
  out.wyrd_b_upper = part(58, 38, 0.3, 0.5, bUpper);
  out.wyrd_b_fore = part(68, 32, 0.2, 0.5, bFore);
  out.wyrd_b_hammer = part(142, 82, 0.15, 0.5, bHammer);
  out.wyrd_s_thigh = part(50, 18, 0.18, 0.5, sThigh);
  out.wyrd_s_shin = part(54, 34, 0.14, 0.72, sShin);
  out.wyrd_s_body = part(78, 102, 0.75, 0.62, sBody);
  out.wyrd_s_head = part(44, 56, 0.45, 0.78, (c) => sHead(c));
  out.wyrd_s_hair = part(88, 30, 0.9, 0.42, sHair);
  out.wyrd_s_upper = part(40, 16, 0.2, 0.5, sUpper);
  out.wyrd_s_fore = part(44, 16, 0.15, 0.5, sFore);
  out.wyrd_s_needle = part(146, 18, 0.32, 0.5, sNeedle);
  for (let f = 0; f < 3; f++) out['wyrd_m_body_' + 'abc'[f]] = part(116, 124, 0.5, 0.9, (c) => mBody(c, f));
  out.wyrd_m_head = part(74, 100, 0.4, 0.4, (c) => mHead(c));
  out.wyrd_m_upper = part(44, 34, 0.25, 0.4, mUpper);
  out.wyrd_m_fore = part(54, 28, 0.12, 0.45, mFore);
  out.wyrd_m_distaff = part(64, 200, 0.5, 0.67, mDistaff);
  out.wyrd_m_spindle = part(24, 36, 0.5, 0.05, mSpindle);
  out.wyrd_fall_b = { w: 190, h: 176, ax: 0.44, ay: 0.88, draw: (c) => drawFall(c, 0) };
  out.wyrd_fall_s = { w: 150, h: 160, ax: 0.5, ay: 0.86, draw: (c) => drawFall(c, 1) };
  out.wyrd_fall_m = { w: 170, h: 170, ax: 0.42, ay: 0.82, draw: (c) => drawFall(c, 2) };
  for (let i = 0; i < 3; i++) {
    out['wyrd_crown_' + 'bsm'[i]] = { w: 62, h: 58, ax: 0.5, ay: 0.7, draw: (c) => drawCrown(c, DYES[i]) };
    out['wyrd_peg_' + 'bsm'[i]] = { w: 24, h: 36, ax: 0.5, ay: 0.85, draw: (c) => drawPeg(c, DYES[i]) };
  }
  out.wyrd_shears = { w: 32, h: 32, ax: 0.5, ay: 0.5, draw: drawShears };
  out.wyrd_pin = { w: 16, h: 44, ax: 0.5, ay: 0.9, draw: drawPin };
  out.wyrd_ball = { w: 46, h: 46, ax: 0.5, ay: 0.46, draw: drawBall };
  out.wyrd_puff = { w: 18, h: 18, ax: 0.5, ay: 0.5, draw: drawPuff };
  out.wyrd_loom = { w: 400, h: 304, ax: 0.5, ay: 0.92, draw: drawLoom };
  out.wyrd_post_a = { w: 76, h: 172, ax: 0.5, ay: 0.93, draw: (c) => drawSpindlePost(c, '#6a3a36', '#321b1c') };
  out.wyrd_post_b = { w: 76, h: 172, ax: 0.5, ay: 0.93, draw: (c) => drawSpindlePost(c, '#57623a', '#262c1b') };
  out.wyrd_post_c = { w: 76, h: 172, ax: 0.5, ay: 0.93, draw: (c) => drawSpindlePost(c, '#514672', '#251f38') };
  out.wyrd_basket = { w: 76, h: 62, ax: 0.5, ay: 0.82, draw: drawBasket };
  out.wyrd_portrait = { w: 150, h: 150, ax: 0.5, ay: 0.5, draw: drawPortrait };
  return out;
}

/** The floor: one enormous dark tartan, thread over thread (512 px = 256 world units). */
export function wyrdGround(size = 512): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  const r = seeded(909);
  const cell = 16;
  const n = size / cell;
  // the sett: which dye each thread carries (repeats with the tile)
  const base = [37, 42, 48];
  const sett: number[][] = [];
  for (let i = 0; i < n; i++) {
    let col = base;
    if (i === 3 || i === 5) col = [58, 45, 45];
    else if (i === 4) col = [68, 65, 58];
    else if (i === 14 || i === 15) col = [30, 34, 39];
    else if (i === 19) col = [49, 56, 45];
    else if (i === 20) col = [66, 63, 57];
    else if (i === 21) col = [49, 56, 45];
    else if (i === 27) col = [49, 47, 64];
    else if (i === 28) col = [52, 50, 68];
    sett.push(col);
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const over = (i + j) % 2 === 0;
      const col = over ? sett[i] : sett[j];
      const t = 0.8 + r() * 0.24;
      const x = i * cell;
      const y = j * cell;
      c.fillStyle = `rgb(${Math.round(col[0] * t)},${Math.round(col[1] * t)},${Math.round(col[2] * t)})`;
      c.fillRect(x, y, cell, cell);
      // each cell is a float of four threads, rounded by light
      for (let k = 0; k < 4; k++) {
        c.fillStyle = `rgba(0,0,0,${0.13 + r() * 0.1})`;
        if (over) c.fillRect(x + k * 4, y, 1, cell);
        else c.fillRect(x, y + k * 4, cell, 1);
      }
      c.fillStyle = 'rgba(0,0,0,0.3)';
      if (over) {
        c.fillRect(x, y, cell, 2);
        c.fillRect(x, y + cell - 2, cell, 2);
      } else {
        c.fillRect(x, y, 2, cell);
        c.fillRect(x + cell - 2, y, 2, cell);
      }
      c.fillStyle = 'rgba(255,250,235,0.035)';
      if (over) c.fillRect(x, y + 5, cell, 6);
      else c.fillRect(x + 5, y, 6, cell);
    }
  }
  return cv;
}

export function wyrdVignette(size = 256): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  const h = size / 2;
  const g = c.createRadialGradient(h, h, 0, h, h, h * Math.SQRT2);
  g.addColorStop(0, 'rgba(6,7,12,0)');
  g.addColorStop(0.45, 'rgba(6,7,12,0)');
  g.addColorStop(0.7, 'rgba(6,7,12,0.22)');
  g.addColorStop(1, 'rgba(4,5,9,0.7)');
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return cv;
}

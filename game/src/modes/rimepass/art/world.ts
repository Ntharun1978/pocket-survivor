/**
 * The Rimepass world: snow-laden pines, slate rock, cairns, waystones, coal,
 * frozen caches, black ice, hail, sky-braziers, and the Emberwain itself as
 * puppet parts. Daylight on snow: bright, cool and readable, with one warm
 * fire. Light comes from the upper left; snow caps are snow0 over a snow3
 * underside; world things are outlined in RP.out, the wain in RP.outWarm.
 */
import type { SpriteDef } from '../../../art/atlas';
import { circle, ellipse, glow, linear, poly, radial, roundRect, seeded, TAU, withAlpha, type Ctx } from '../../../art/draw';
import { RP } from './palette';

const OUT = RP.out;
const WARM = RP.outWarm;

type Pt = [number, number];
type PathFn = () => void;

function outline(c: Ctx, w = 1.6, col = OUT): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}

function polyPts(c: Ctx, pts: Pt[]): void {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
}

/** Closed smooth curve through the midpoints of a ring of points. */
function smoothRing(c: Ctx, pts: Pt[]): void {
  const n = pts.length;
  c.beginPath();
  c.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  c.closePath();
}

/** Irregular ring of points around an ellipse. */
function blobPts(rx: number, ry: number, n: number, seed: number, jag = 0.16, cx = 0, cy = 0): Pt[] {
  const rnd = seeded(seed);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = 1 - jag / 2 + rnd() * jag;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return pts;
}

function scalePts(pts: Pt[], s: number, dx = 0, dy = 0): Pt[] {
  return pts.map(([x, y]) => [x * s + dx, y * s + dy] as Pt);
}

/** Runs fn with the given path as a clip. */
function clipped(c: Ctx, path: PathFn, fn: () => void): void {
  c.save();
  path();
  c.clip();
  fn();
  c.restore();
}

/** Upper arc of an ellipse, left to right, as points (for snow caps). */
function arcTop(cx: number, cy: number, rx: number, ry: number, f0: number, f1: number, n: number, lift = 0.8): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + Math.PI * (f0 + ((f1 - f0) * i) / n);
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry - lift]);
  }
  return pts;
}

function capPath(c: Ctx, top: Pt[], depth: number[], dy = 0): void {
  const n = top.length;
  c.beginPath();
  c.moveTo(top[0][0], top[0][1] + dy);
  for (let i = 1; i < n; i++) {
    const p = top[i - 1];
    const q = top[i];
    // a slight bulge above the chord so the snow looks heaped
    c.quadraticCurveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 1.2 + dy, q[0], q[1] + dy);
  }
  for (let i = n - 1; i > 0; i--) {
    const p = top[i];
    const q = top[i - 1];
    const py = p[1] + depth[i] + dy;
    const qy = q[1] + depth[i - 1] + dy;
    // each span drapes down in a rounded lump
    const sag = Math.min(2.6, 0.9 + (depth[i] + depth[i - 1]) * 0.18);
    c.quadraticCurveTo((p[0] + q[0]) / 2, (py + qy) / 2 + sag, q[0], qy);
  }
  c.closePath();
}

/**
 * A lumpy snow cap: `top` runs left to right along the top of an object,
 * each point drapes down by `depth[i]` (ends usually 0). The blue underside
 * is clipped to `body` so it lands on the object.
 */
function snowCap(c: Ctx, top: Pt[], depth: number[], body?: PathFn, w = 1.4): void {
  const x0 = Math.min(...top.map((p) => p[0]));
  const x1 = Math.max(...top.map((p) => p[0]));
  const shade = (): void => {
    capPath(c, top, depth, 2);
    c.fillStyle = withAlpha(RP.snow4, 0.55);
    c.fill();
    capPath(c, top, depth, 1.1);
    c.fillStyle = RP.snow3;
    c.fill();
  };
  if (body) clipped(c, body, shade);
  else shade();
  capPath(c, top, depth);
  c.fillStyle = linear(c, x0, 0, x1, 0, [
    [0, RP.snow0],
    [0.55, RP.snow0],
    [1, RP.snow1],
  ]);
  c.fill();
  outline(c, w);
  // soft blue shading on the lower lip of the cap, and a bright crest
  clipped(
    c,
    () => capPath(c, top, depth),
    () => {
      capPath(c, top, depth, -2.2);
      c.lineWidth = 2.2;
      c.strokeStyle = withAlpha(RP.snow3, 0.4);
      c.stroke();
      c.fillStyle = withAlpha('#ffffff', 0.7);
      for (let i = 1; i < top.length - 1; i++) {
        if (top[i][0] > x0 + (x1 - x0) * 0.6) break;
        ellipse(c, top[i][0], top[i][1] + 0.9, 1.6, 0.6, -0.2);
        c.fill();
      }
    },
  );
}

/** Small soft snow mound at the foot of an object. */
function footMound(c: Ctx, x: number, y: number, rx: number, ry: number, line = true): void {
  ellipse(c, x, y, rx, ry);
  c.fillStyle = radial(c, x - rx * 0.3, y - ry * 0.6, 0, rx * 1.1, [
    [0, RP.snow0],
    [0.6, RP.snow1],
    [1, RP.snow2],
  ]);
  c.fill();
  if (line) {
    c.save();
    ellipse(c, x, y, rx, ry);
    c.clip();
    ellipse(c, x + rx * 0.15, y + ry * 0.55, rx, ry);
    c.fillStyle = withAlpha(RP.snow3, 0.65);
    c.fill();
    c.restore();
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95);
    c.strokeStyle = withAlpha(OUT, 0.75);
    c.lineWidth = 1.2;
    c.stroke();
  }
}

// ------------------------------------------------------------------- pines

interface Tier {
  cx: number;
  top: number;
  bot: number;
  hwL: number;
  hwR: number;
  n: number; // scallops along the bottom edge
  droop: number;
  tipX?: number; // apex lean
}

function tierPath(c: Ctx, t: Tier, dx = 0, dy = 0): void {
  const { cx, top, bot, hwL, hwR, n, droop } = t;
  const tx = cx + (t.tipX ?? 0) + dx;
  const yOf = (x: number): number => {
    const u = x < cx ? (x - cx) / hwL : (x - cx) / hwR;
    return bot + droop * (1 - u * u) + dy;
  };
  const h = bot - top;
  c.beginPath();
  c.moveTo(tx, top + dy);
  // right flank: a little concave, boughs flick out at the tip
  c.quadraticCurveTo(cx + hwR * 0.3 + dx, top + h * 0.62 + dy, cx + hwR + dx, bot - 1.5 + dy);
  const xs: number[] = [];
  for (let i = 0; i <= n; i++) xs.push(cx + hwR - ((hwR + hwL) * i) / n);
  for (let i = 0; i < n; i++) {
    const a = xs[i];
    const b = xs[i + 1];
    const m = (a + b) / 2;
    const tipY = yOf(b - dx) + (i === n - 1 ? -1.5 : 0);
    c.quadraticCurveTo(m + dx, yOf(m) - h * 0.2, b + dx, tipY);
  }
  c.quadraticCurveTo(cx - hwL * 0.3 + dx, top + h * 0.62 + dy, tx, top + dy);
  c.closePath();
}

/** The snow lying on a tier: everything above a lumpy line `depth` above the bottom edge. */
function tierSnowPath(c: Ctx, t: Tier, lift: number, dy = 0): void {
  const { cx, top, bot, hwL, hwR, droop } = t;
  const n = t.n + 1;
  const yOf = (x: number): number => {
    const u = Math.min(1.2, x < cx ? (cx - x) / hwL : (x - cx) / hwR);
    // the snow thins out toward the bough tips
    return bot + droop * (1 - u * u) - lift - lift * 0.45 * u * u + dy;
  };
  c.beginPath();
  c.moveTo(cx - hwL - 4, top - 4);
  c.lineTo(cx + hwR + 4, top - 4);
  c.lineTo(cx + hwR + 4, yOf(cx + hwR + 4) - 2);
  const span = hwL + hwR + 8;
  for (let i = 0; i < n; i++) {
    const a = cx + hwR + 4 - (span * i) / n;
    const b = cx + hwR + 4 - (span * (i + 1)) / n;
    const m = (a + b) / 2;
    c.quadraticCurveTo(m, yOf(m) + 3.4, b, yOf(b) - 0.6);
  }
  c.closePath();
}

function pine(tiers: Tier[], trunkTop: number, seed: number, lean = 0) {
  return (c: Ctx): void => {
    const rnd = seeded(seed);
    // how far up from the bottom edge the snow stops, per tier
    const lifts = tiers.map((t, i) => {
      const h = t.bot - t.top;
      const vis = i < tiers.length - 1 ? t.bot - tiers[i + 1].bot : h * 0.5;
      return h * 0.2 + vis * (0.3 + 0.08 * rnd());
    });
    // trunk
    c.beginPath();
    c.moveTo(-3.6, 1);
    c.lineTo(-2.2 + lean, trunkTop);
    c.lineTo(2.2 + lean, trunkTop);
    c.lineTo(3.8, 1);
    c.closePath();
    c.fillStyle = linear(c, -4, 0, 4, 0, [
      [0, RP.slate3],
      [0.25, RP.bark],
      [1, RP.slate0],
    ]);
    c.fill();
    outline(c, 1.5);
    footMound(c, 0.5, 0.2, 9, 3.2);

    tiers.forEach((t, i) => {
      const h = t.bot - t.top;
      const lift = lifts[i];
      const tp = (): void => tierPath(c, t);
      // shadow cast by this tier: blue on the snow below it, dark on the needles
      if (i > 0) {
        const below = tiers[i - 1];
        c.save();
        tierPath(c, below);
        c.clip();
        tierPath(c, t, 1.5, 3);
        c.fillStyle = withAlpha(RP.pine0, 0.4);
        c.fill();
        tierSnowPath(c, below, lifts[i - 1]);
        c.clip();
        tierPath(c, t, 1.5, 3);
        c.fillStyle = RP.snow3;
        c.fill();
        c.restore();
      }
      tp();
      c.fillStyle = linear(c, t.cx - t.hwL, 0, t.cx + t.hwR, 0, [
        [0, RP.pine2],
        [0.38, RP.pine1],
        [0.75, RP.pine1],
        [1, RP.pine0],
      ]);
      c.fill();
      clipped(c, tp, () => {
        // darker underside of the boughs
        tierPath(c, t, 0, -h * 0.12);
        c.lineWidth = h * 0.16;
        c.strokeStyle = withAlpha(RP.pine0, 0.4);
        c.stroke();
        // needle strokes on the lit side
        c.lineCap = 'round';
        c.strokeStyle = withAlpha(RP.pine2, 0.95);
        c.lineWidth = 1.1;
        const k = Math.round((t.hwL + t.hwR) / 6);
        for (let j = 0; j < k; j++) {
          const f = j / Math.max(1, k - 1);
          const x = t.cx - t.hwL * 0.9 + (t.hwL + t.hwR) * 0.85 * f + rnd() * 2;
          const y = t.bot - 3 - rnd() * h * 0.12;
          if (f > 0.6) c.strokeStyle = withAlpha(RP.pine2, 0.45);
          c.beginPath();
          c.moveTo(x + 2.5, y - 4);
          c.quadraticCurveTo(x, y - 2, x - 1.5, y + 0.5);
          c.stroke();
        }
        // snow lying on this tier
        tierSnowPath(c, t, lift, 1.8);
        c.fillStyle = withAlpha(RP.snow4, 0.85);
        c.fill();
        tierSnowPath(c, t, lift, 0.9);
        c.fillStyle = RP.snow3;
        c.fill();
        tierSnowPath(c, t, lift);
        c.fillStyle = linear(c, t.cx - t.hwL, 0, t.cx + t.hwR, 0, [
          [0, RP.snow0],
          [0.55, RP.snow0],
          [0.85, RP.snow1],
          [1, RP.snow2],
        ]);
        c.fill();
        // sparkle along the lit crest
        c.fillStyle = withAlpha('#ffffff', 0.9);
        ellipse(c, t.cx - t.hwL * 0.35, t.bot - lift - h * 0.12, 2, 0.8, -0.5);
        c.fill();
      });
      tp();
      outline(c);
    });
  };
}

const PINE_A: Tier[] = [
  { cx: 0, top: -62, bot: -11, hwL: 35, hwR: 34, n: 6, droop: 4 },
  { cx: 0, top: -78, bot: -32, hwL: 29, hwR: 28, n: 5, droop: 3.5 },
  { cx: 0, top: -93, bot: -52, hwL: 23, hwR: 22, n: 4, droop: 3 },
  { cx: 0, top: -105, bot: -70, hwL: 16.5, hwR: 16, n: 3, droop: 2.4 },
  { cx: 0, top: -117, bot: -87, hwL: 10, hwR: 9.5, n: 2, droop: 1.6 },
];

/** A wind-bent, ragged fir: shorter bough layers flung alternately left and right. */
const PINE_B: Tier[] = [
  { cx: -3, top: -44, bot: -16, hwL: 31, hwR: 21, n: 5, droop: 5 },
  { cx: 3, top: -58, bot: -34, hwL: 19, hwR: 29, n: 4, droop: 5 },
  { cx: -2, top: -74, bot: -52, hwL: 26, hwR: 15, n: 4, droop: 4.5 },
  { cx: 3, top: -88, bot: -68, hwL: 13, hwR: 22, n: 3, droop: 4 },
  { cx: 0, top: -101, bot: -83, hwL: 15, hwR: 9, n: 3, droop: 3 },
  { cx: 2.5, top: -121, bot: -97, hwL: 7, hwR: 9, n: 2, droop: 2, tipX: 4 },
];

const PINE_SMALL: Tier[] = [
  { cx: 0, top: -32, bot: -6, hwL: 19, hwR: 18, n: 4, droop: 2.4 },
  { cx: 0.5, top: -45, bot: -19, hwL: 14, hwR: 13, n: 3, droop: 2 },
  { cx: 0, top: -58, bot: -33, hwL: 8.5, hwR: 8, n: 2, droop: 1.4, tipX: 1 },
];

// ------------------------------------------------------------------- rocks

interface Facet {
  pts: Pt[];
  col: string;
}

function rock(sil: Pt[], facets: Facet[], cracks: Pt[][], caps: [Pt[], number[]][], extra?: (c: Ctx, body: PathFn) => void) {
  return (c: Ctx): void => {
    const body = (): void => polyPts(c, sil);
    const xs = sil.map((p) => p[0]);
    const ys = sil.map((p) => p[1]);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const y0 = Math.min(...ys);
    body();
    c.fillStyle = linear(c, x0, y0, x1, 0, [
      [0, RP.slate3],
      [0.35, RP.slate2],
      [1, RP.slate1],
    ]);
    c.fill();
    clipped(c, body, () => {
      for (const f of facets) {
        polyPts(c, f.pts);
        c.fillStyle = f.col;
        c.fill();
      }
      // ground contact darkening
      c.fillStyle = linear(c, 0, -8, 0, 4, [
        [0, withAlpha(RP.slate0, 0)],
        [1, withAlpha(RP.slate0, 0.6)],
      ]);
      c.fillRect(x0 - 2, -8, x1 - x0 + 4, 14);
      // cracks: a dark groove with a lit lower lip
      for (const cr of cracks) {
        c.beginPath();
        c.moveTo(cr[0][0], cr[0][1]);
        for (const p of cr.slice(1)) c.lineTo(p[0], p[1]);
        c.strokeStyle = withAlpha(RP.slate0, 0.85);
        c.lineWidth = 1.2;
        c.stroke();
        c.beginPath();
        c.moveTo(cr[0][0] + 0.8, cr[0][1] + 0.9);
        for (const p of cr.slice(1)) c.lineTo(p[0] + 0.8, p[1] + 0.9);
        c.strokeStyle = withAlpha(RP.slate3, 0.45);
        c.lineWidth = 0.7;
        c.stroke();
      }
      // rim light just inside the upper-left edge
      c.save();
      c.translate(1.4, 1.4);
      body();
      c.restore();
      c.strokeStyle = withAlpha(RP.snow2, 0.35);
      c.lineWidth = 1.3;
      c.stroke();
    });
    body();
    outline(c);
    if (extra) extra(c, body);
    for (const [top, depth] of caps) snowCap(c, top, depth, body);
  };
}

const ROCK_A = rock(
  [
    [-27, 1.5],
    [-29.5, -7],
    [-25, -19],
    [-15, -29],
    [-2, -33],
    [10, -31.5],
    [21, -24],
    [27.5, -13],
    [28, -2],
    [21, 2.5],
    [0, 3],
  ],
  [
    { pts: [[-29.5, -7], [-25, -19], [-15, -29], [-4, -21], [-11, -9], [-20, -3]], col: RP.slate3 },
    { pts: [[10, -31.5], [21, -24], [27.5, -13], [28, -2], [21, 2.5], [9, 3], [11, -12], [5, -22]], col: RP.slate1 },
    { pts: [[-4, -21], [5, -22], [11, -12], [9, 3], [-14, 3], [-11, -9]], col: withAlpha(RP.slate2, 1) },
  ],
  [
    [[-4, -21], [-8, -13], [-6, -6]],
    [[14, -16], [17, -9]],
  ],
  [
    [
      [[-26, -17], [-20, -24.5], [-13, -30.5], [-4, -34.2], [5, -33.6], [13, -31.4], [20, -26], [23.5, -21]],
      [0, 5, 7.5, 6, 8, 5.5, 4, 0],
    ],
  ],
);

const ROCK_B = rock(
  [
    [-30, 1.5],
    [-31.5, -6],
    [-27, -15],
    [-19, -20],
    [-10, -27],
    [-1, -27.5],
    [6, -22],
    [14, -24.5],
    [24, -19.5],
    [30, -10],
    [30.5, -1],
    [16, 3],
    [-12, 3],
  ],
  [
    { pts: [[-31.5, -6], [-27, -15], [-19, -20], [-10, -27], [-7, -16], [-14, -6], [-24, 0]], col: RP.slate3 },
    { pts: [[-1, -27.5], [6, -22], [3, -10], [-2, 3], [-12, 3], [-7, -16], [-10, -27]], col: RP.slate2 },
    { pts: [[6, -22], [14, -24.5], [24, -19.5], [30, -10], [30.5, -1], [16, 3], [-2, 3], [3, -10]], col: RP.slate1 },
    { pts: [[14, -24.5], [24, -19.5], [30, -10], [19, -13]], col: withAlpha(RP.slate2, 0.9) },
  ],
  [
    [[3, -10], [8, -4], [7, 2]],
    [[-18, -10], [-15, -4]],
  ],
  [
    [
      [[-28.5, -13], [-23, -18.5], [-17, -21.5], [-10, -28.3], [-2, -28.8], [4, -24]],
      [0, 4.5, 5, 6.5, 5.5, 0],
    ],
    [
      [[8, -23], [14, -25.8], [21, -22.5], [26, -17]],
      [0, 4.5, 4, 0],
    ],
  ],
);

const ROCK_BIG = rock(
  [
    [-61, 5],
    [-62, -30],
    [-58, -58],
    [-52, -74],
    [-40, -80],
    [-34, -94],
    [-18, -100],
    [-4, -96],
    [8, -101],
    [24, -96],
    [30, -84],
    [44, -80],
    [52, -66],
    [56, -48],
    [62, -40],
    [63, -14],
    [61, 5],
    [30, 8],
    [-26, 8],
  ],
  [
    // lit west columns
    { pts: [[-62, -30], [-58, -58], [-52, -74], [-40, -80], [-38, -50], [-42, -20], [-44, 8], [-62, 8]], col: RP.slate3 },
    { pts: [[-40, -80], [-34, -94], [-18, -100], [-20, -70], [-22, -40], [-24, 8], [-44, 8], [-42, -20], [-38, -50]], col: withAlpha(RP.slate3, 0.55) },
    // flat tops catching the light
    { pts: [[-52, -74], [-40, -80], [-38, -74], [-50, -70]], col: RP.slate3 },
    { pts: [[-18, -100], [-4, -96], [8, -101], [24, -96], [14, -90], [-4, -90], [-20, -92]], col: RP.slate3 },
    // shaded east columns
    { pts: [[4, -90], [24, -96], [30, -84], [28, -50], [30, 8], [6, 8], [8, -40]], col: RP.slate1 },
    { pts: [[30, -84], [44, -80], [52, -66], [56, -48], [62, -40], [63, -14], [61, 5], [30, 8], [28, -50]], col: withAlpha(RP.slate0, 0.55) },
    { pts: [[30, -84], [44, -80], [42, -76], [30, -78]], col: RP.slate2 },
    { pts: [[52, -66], [56, -48], [62, -40], [50, -42]], col: withAlpha(RP.slate2, 0.8) },
  ],
  [
    // column joints
    [[-38, -50], [-42, -20], [-44, 6]],
    [[-20, -70], [-22, -40], [-24, 6]],
    [[8, -40], [6, 6]],
    [[28, -50], [30, 6]],
    [[-12, -84], [-8, -64], [-12, -50]],
    [[-56, -40], [-48, -36]],
    [[-6, -30], [2, -22], [0, -12]],
    [[40, -60], [44, -40], [42, -24]],
  ],
  [
    [
      [[-54, -71], [-48, -76], [-40, -81.5], [-36, -76]],
      [0, 4, 4.5, 0],
    ],
    [
      [[-37, -90], [-32, -95.5], [-24, -99.5], [-16, -101.5], [-6, -97.6], [2, -100.6], [10, -102.4], [19, -99.6], [26, -96.6], [29, -90]],
      [0, 7, 9, 8, 7.5, 8, 9, 8, 6.5, 0],
    ],
    [
      [[29, -82], [36, -85.5], [44, -81.6], [49, -74]],
      [0, 4.5, 5, 0],
    ],
    [
      [[50, -48], [55, -50.5], [61, -43], [63.5, -38]],
      [0, 3.5, 3, 0],
    ],
  ],
  (c) => {
    // drift banked against the foot
    c.beginPath();
    c.moveTo(-64, 6);
    c.quadraticCurveTo(-62, -6, -50, -4);
    c.quadraticCurveTo(-40, -12, -28, -2);
    c.quadraticCurveTo(-18, -1, -10, 8);
    c.closePath();
    c.fillStyle = linear(c, -60, -10, -20, 8, [
      [0, RP.snow0],
      [0.7, RP.snow1],
      [1, RP.snow2],
    ]);
    c.fill();
    outline(c, 1.4);
    c.beginPath();
    c.moveTo(34, 9);
    c.quadraticCurveTo(44, -1, 54, 2);
    c.quadraticCurveTo(62, 0, 64, 8);
    c.closePath();
    c.fillStyle = linear(c, 34, 0, 64, 8, [
      [0, RP.snow1],
      [1, RP.snow3],
    ]);
    c.fill();
    outline(c, 1.4);
  },
);

// ------------------------------------------------------------- ground decals

/** Soft filled ellipse with a radial alpha falloff. */
function softEllipse(c: Ctx, x: number, y: number, rx: number, ry: number, col: string, a: number, hard = 0.35, rot = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, withAlpha(col, a));
  g.addColorStop(hard, withAlpha(col, a));
  g.addColorStop(1, withAlpha(col, 0));
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, rx, 0, TAU);
  c.fill();
  c.restore();
}

function drift(lobes: [number, number, number, number][], crest: Pt[]) {
  return (c: Ctx): void => {
    // blue lee shadow, lower right
    for (const [x, y, rx, ry] of lobes) softEllipse(c, x + 5, y + 5, rx * 1.02, ry * 1.1, RP.snow3, 0.55, 0.45);
    for (const [x, y, rx, ry] of lobes) softEllipse(c, x + 3, y + 3.5, rx * 0.8, ry * 0.75, RP.snow4, 0.22, 0.3);
    // sunlit body
    for (const [x, y, rx, ry] of lobes) softEllipse(c, x - 1, y - 1, rx, ry, RP.snow0, 0.95, 0.5);
    for (const [x, y, rx, ry] of lobes) softEllipse(c, x - rx * 0.25, y - ry * 0.35, rx * 0.55, ry * 0.45, '#ffffff', 0.55, 0.2);
    // the wind-cut crest (kept inside the body)
    crest = crest.map(([x, y]) => [x * 0.82, y * 0.9 + 1] as Pt);
    c.beginPath();
    c.moveTo(crest[0][0], crest[0][1]);
    for (let i = 1; i < crest.length - 1; i++) {
      const p = crest[i];
      const q = crest[i + 1];
      c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    const last = crest[crest.length - 1];
    c.lineTo(last[0], last[1]);
    c.save();
    c.translate(0.8, 1.6);
    c.strokeStyle = withAlpha(RP.snow3, 0.55);
    c.lineWidth = 2.4;
    c.stroke();
    c.restore();
    c.strokeStyle = withAlpha('#ffffff', 0.7);
    c.lineWidth = 1.4;
    c.stroke();
  };
}

/** A soft groove along a gentle curve, fading at both ends. */
function groove(c: Ctx, pts: Pt[], w: number, seedA = 1): void {
  const x0 = pts[0][0];
  const x1 = pts[pts.length - 1][0];
  const fade = (col: string, a: number): CanvasGradient =>
    linear(c, x0, 0, x1, 0, [
      [0, withAlpha(col, 0)],
      [0.18, withAlpha(col, a)],
      [0.82, withAlpha(col, a)],
      [1, withAlpha(col, 0)],
    ]);
  const path = (dy: number): void => {
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1] + dy);
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      const q = pts[i + 1];
      c.quadraticCurveTo(p[0], p[1] + dy, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + dy);
    }
    const l = pts[pts.length - 1];
    c.lineTo(l[0], l[1] + dy);
  };
  c.lineCap = 'round';
  path(0);
  c.strokeStyle = fade(RP.snow2, 0.75);
  c.lineWidth = w;
  c.stroke();
  // shaded upper wall
  path(-w * 0.18);
  c.strokeStyle = fade(RP.snow3, 0.6 * seedA);
  c.lineWidth = w * 0.45;
  c.stroke();
  // sunlit lower lip
  path(w * 0.55);
  c.strokeStyle = fade(RP.snow0, 0.75);
  c.lineWidth = w * 0.22;
  c.stroke();
}

function rutA(c: Ctx): void {
  groove(c, [[-58, -13], [-30, -16], [0, -12], [30, -15], [58, -12]], 7);
  groove(c, [[-58, 15], [-30, 12], [0, 16], [30, 13], [58, 15]], 7);
  // faint centre scuffs
  const rnd = seeded(41);
  for (let i = 0; i < 7; i++) {
    const x = -42 + i * 14 + rnd() * 4;
    const y = (rnd() - 0.5) * 6;
    softEllipse(c, x, y, 4.5, 2.2, RP.snow2, 0.45, 0.4);
  }
}

function rutB(c: Ctx): void {
  groove(c, [[-58, 0], [-20, -2], [20, 1.5], [58, -1]], 4, 0.6);
  // two staggered lines of broad hoof prints
  for (let i = 0; i < 6; i++) {
    for (const side of [-1, 1]) {
      const x = -52 + i * 19 + (side > 0 ? 9.5 : 0);
      const y = side * 14 + Math.sin(i * 1.7) * 1.5;
      const rot = 0.08 * side;
      softEllipse(c, x + 0.6, y + 1.2, 6.5, 4.4, RP.snow0, 0.7, 0.5, rot);
      ellipse(c, x, y, 5.5, 3.8, rot);
      c.fillStyle = withAlpha(RP.snow2, 0.85);
      c.fill();
      // shaded heel wall on the upper side
      c.save();
      ellipse(c, x, y, 5.5, 3.8, rot);
      c.clip();
      c.beginPath();
      c.ellipse(x, y, 5.5, 3.8, rot, Math.PI, TAU);
      c.strokeStyle = withAlpha(RP.snow3, 0.8);
      c.lineWidth = 2.2;
      c.stroke();
      // toe split
      c.strokeStyle = withAlpha(RP.snow3, 0.55);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x + 2.5, y - 2);
      c.lineTo(x + 5, y);
      c.stroke();
      c.restore();
    }
  }
}

// -------------------------------------------------------------- small stuff

function tuft(c: Ctx): void {
  const blades: [number, number, number, number][] = [
    [-6, 13, -6, 2.4],
    [-3, 17, -2.5, 2.6],
    [0.5, 19, 1.5, 2.8],
    [3.5, 15, 5, 2.4],
    [6, 11, 7, 2],
    [-1.5, 12, -7.5, 2],
  ];
  const draw = (x: number, len: number, lean: number, w: number, col: string | CanvasGradient): void => {
    c.beginPath();
    c.moveTo(x - w / 2, 0);
    c.quadraticCurveTo(x - w / 2 + lean * 0.2, -len * 0.6, x + lean, -len);
    c.quadraticCurveTo(x + w / 2 + lean * 0.3, -len * 0.55, x + w / 2, 0);
    c.closePath();
    c.fillStyle = col;
    c.fill();
    outline(c, 1.1);
  };
  blades.forEach(([x, len, lean, w], i) => {
    const col = linear(c, 0, -len, 0, 0, [
      [0, RP.brassHi],
      [0.35, RP.brass],
      [1, RP.bark],
    ]);
    if (i % 2 === 1) draw(x, len, lean, w, col);
  });
  footMound(c, 0, -0.5, 10, 3.4);
  blades.forEach(([x, len, lean, w], i) => {
    const col = linear(c, 0, -len, 0, 0, [
      [0, RP.brassHi],
      [0.4, RP.brass],
      [1, RP.bark],
    ]);
    if (i % 2 === 0) draw(x, len - 1, lean, w, col);
  });
  // snow clinging to the base of the front blades
  c.fillStyle = RP.snow0;
  ellipse(c, -2, -1.2, 5, 1.8);
  c.fill();
  c.strokeStyle = withAlpha(OUT, 0.6);
  c.lineWidth = 0.9;
  c.beginPath();
  c.ellipse(-2, -1.2, 5, 1.8, 0, Math.PI * 1.1, Math.PI * 1.9);
  c.stroke();
}

type Stone = [number, number, number, number, number]; // x, y, rx, ry, rot

function stoneShape(c: Ctx, s: Stone): void {
  const [x, y, rx, ry, rot] = s;
  // a flat river stone: slightly squarer than an ellipse
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.beginPath();
  c.moveTo(-rx, ry * 0.15);
  c.bezierCurveTo(-rx, -ry * 0.9, -rx * 0.45, -ry * 1.05, 0, -ry);
  c.bezierCurveTo(rx * 0.55, -ry * 1.05, rx * 1.02, -ry * 0.7, rx, ry * 0.05);
  c.bezierCurveTo(rx * 0.98, ry * 0.85, rx * 0.4, ry, 0, ry);
  c.bezierCurveTo(-rx * 0.5, ry, -rx, ry * 0.9, -rx, ry * 0.15);
  c.closePath();
  c.restore();
}

function cairn(stones: Stone[], capFrac: number[], extra?: (c: Ctx) => void) {
  return (c: Ctx): void => {
    if (extra) extra(c);
    stones.forEach((s, i) => {
      const [x, y, rx, ry, rot] = s;
      const path = (): void => stoneShape(c, s);
      path();
      c.fillStyle = linear(c, x - rx, y - ry, x + rx, y + ry, [
        [0, RP.slate3],
        [0.45, RP.slate2],
        [1, RP.slate1],
      ]);
      c.fill();
      clipped(c, path, () => {
        ellipse(c, x + rx * 0.2, y + ry * 0.9, rx * 1.1, ry * 0.7, rot);
        c.fillStyle = withAlpha(RP.slate0, 0.45);
        c.fill();
        ellipse(c, x - rx * 0.35, y - ry * 0.45, rx * 0.4, ry * 0.25, rot - 0.2);
        c.fillStyle = withAlpha(RP.snow2, 0.3);
        c.fill();
      });
      path();
      outline(c, 1.5);
      const f = capFrac[i];
      if (f > 0) {
        const top = arcTop(x, y, rx * 0.97, ry, 0.5 - f / 2 - 0.05, 0.5 + f / 2 - 0.12, f > 0.6 ? 4 : 3, 0.6);
        const d = top.map((_, j) => (j === 0 || j === top.length - 1 ? 0 : Math.min(ry * 0.75, 2.8 + (j % 2) * 0.8)));
        snowCap(c, top, d, path, 1.2);
      }
    });
  };
}

// -------------------------------------------------------------- waystone

function waystone(lit: boolean) {
  return (c: Ctx): void => {
    const body = (): void => {
      c.beginPath();
      c.moveTo(-18, 2);
      c.bezierCurveTo(-21, -20, -22, -52, -19, -78);
      c.bezierCurveTo(-17, -92, -8, -99, 1, -99);
      c.bezierCurveTo(11, -99, 18, -91, 19.5, -78);
      c.bezierCurveTo(21.5, -52, 21, -20, 19, 2);
      c.quadraticCurveTo(0, 4.5, -18, 2);
      c.closePath();
    };
    body();
    c.fillStyle = linear(c, -21, 0, 21, 0, [
      [0, RP.slate3],
      [0.3, RP.slate2],
      [0.75, RP.slate2],
      [1, RP.slate1],
    ]);
    c.fill();
    clipped(c, body, () => {
      // side thickness on the right
      c.beginPath();
      c.moveTo(12, -96);
      c.bezierCurveTo(16, -60, 16, -30, 13, 6);
      c.lineTo(26, 6);
      c.lineTo(26, -100);
      c.closePath();
      c.fillStyle = withAlpha(RP.slate0, 0.5);
      c.fill();
      // weathering streaks
      c.strokeStyle = withAlpha(RP.slate1, 0.6);
      c.lineWidth = 1;
      for (const [x, y0, y1] of [
        [-12, -84, -66],
        [-14, -20, -6],
        [8, -16, -2],
      ] as [number, number, number][]) {
        c.beginPath();
        c.moveTo(x, y0);
        c.quadraticCurveTo(x + 1.5, (y0 + y1) / 2, x - 0.5, y1);
        c.stroke();
      }
      // lit edge
      c.save();
      c.translate(1.6, 1.4);
      body();
      c.restore();
      c.strokeStyle = withAlpha(RP.snow2, 0.35);
      c.lineWidth = 1.4;
      c.stroke();
      // ground
      c.fillStyle = linear(c, 0, -10, 0, 4, [
        [0, withAlpha(RP.slate0, 0)],
        [1, withAlpha(RP.slate0, 0.55)],
      ]);
      c.fillRect(-24, -10, 48, 16);
    });
    body();
    outline(c);

    // carved spiral
    const spiral = (dx: number, dy: number): void => {
      c.beginPath();
      const cx = 0.5 + dx;
      const cy = -66 + dy;
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        const a = -Math.PI / 2 + t * TAU * 2.25;
        const r = 1.2 + t * 9.6;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r * 0.95;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
    };
    c.lineCap = 'round';
    spiral(0.7, 0.8);
    c.strokeStyle = withAlpha(RP.slate3, 0.8);
    c.lineWidth = 1.4;
    c.stroke();
    spiral(0, 0);
    c.strokeStyle = lit ? RP.fire0 : RP.slate0;
    c.lineWidth = 2.1;
    c.stroke();
    if (lit) {
      spiral(0, 0);
      c.strokeStyle = withAlpha(RP.fire2, 0.85);
      c.lineWidth = 1;
      c.stroke();
      c.save();
      c.globalCompositeOperation = 'lighter';
      glow(c, 0.5, -66, 16, RP.fire1, 0.28);
      c.restore();
    }

    // lantern niche
    const niche = (): void => {
      c.beginPath();
      c.moveTo(-7.5, -24);
      c.lineTo(-7.5, -38);
      c.quadraticCurveTo(-7.5, -46, 0.5, -46.5);
      c.quadraticCurveTo(8.5, -46, 8.5, -38);
      c.lineTo(8.5, -24);
      c.closePath();
    };
    niche();
    c.fillStyle = lit
      ? radial(c, 0.5, -31, 0, 13, [
          [0, RP.fire3],
          [0.35, RP.fire2],
          [0.75, RP.fire1],
          [1, RP.fire0],
        ])
      : linear(c, 0, -46, 0, -24, [
          [0, RP.slate0],
          [1, RP.slate1],
        ]);
    c.fill();
    clipped(c, niche, () => {
      // shadow of the overhang on the back wall
      c.beginPath();
      c.moveTo(-9, -48);
      c.lineTo(10, -48);
      c.lineTo(10, -40);
      c.quadraticCurveTo(0, -37, -9, -42);
      c.closePath();
      c.fillStyle = withAlpha(lit ? RP.fire0 : RP.out, lit ? 0.55 : 0.6);
      c.fill();
      // left inner wall
      c.fillStyle = withAlpha(lit ? RP.fire0 : RP.out, 0.4);
      c.fillRect(-8, -46, 3, 24);
    });
    niche();
    outline(c, 1.5);
    // little oil cup on the sill
    poly(c, [-4, -24, 5, -24, 3.5, -27.5, -2.5, -27.5]);
    c.fillStyle = lit ? RP.iron2 : RP.iron1;
    c.fill();
    outline(c, 1.1);
    if (lit) {
      c.beginPath();
      c.moveTo(0.5, -42);
      c.bezierCurveTo(3.8, -37, 3.6, -30, 0.5, -28);
      c.bezierCurveTo(-2.6, -30, -2.8, -37, 0.5, -42);
      c.fillStyle = RP.fire2;
      c.fill();
      c.beginPath();
      c.moveTo(0.5, -38.5);
      c.bezierCurveTo(2.3, -35, 2.1, -31, 0.5, -29.5);
      c.bezierCurveTo(-1.1, -31, -1.3, -35, 0.5, -38.5);
      c.fillStyle = '#ffffff';
      c.fill();
    }
    // sill with snow
    roundRect(c, -10, -24.5, 21, 3.6, 1.2);
    c.fillStyle = RP.slate2;
    c.fill();
    outline(c, 1.3);
    snowCap(c, [[-10.5, -24.2], [-5, -25.4], [1, -25.6], [6, -25.2], [11, -24.3]], [0, 2, 2.6, 2, 0], undefined, 1.1);
    if (lit) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      glow(c, 0.5, -34, 26, RP.fire1, 0.5);
      glow(c, 0.5, -34, 11, RP.fire2, 0.5);
      c.restore();
    }

    // snow on the crown and banked at the foot
    snowCap(
      c,
      [[-19.4, -80], [-16, -89.5], [-9, -96.6], [0, -99.8], [9, -98.6], [15.5, -93.5], [19, -86]],
      [0, 7, 8, 9.5, 7.5, 6, 0],
      body,
    );
    c.beginPath();
    c.moveTo(-26, 6);
    c.quadraticCurveTo(-25, -4, -16, -4);
    c.quadraticCurveTo(-8, -9, 0, -3);
    c.quadraticCurveTo(9, -6, 16, -2);
    c.quadraticCurveTo(25, -2, 27, 6);
    c.closePath();
    c.fillStyle = linear(c, -26, -6, 26, 6, [
      [0, RP.snow0],
      [0.6, RP.snow1],
      [1, RP.snow3],
    ]);
    c.fill();
    outline(c, 1.4);
    if (lit) {
      // the niche light falls on the snow below it
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.scale(1, 0.4);
      glow(c, 1, -6 / 0.4, 18, RP.fire2, 0.4);
      c.restore();
    }
  };
}

// -------------------------------------------------------------------- coal

function lumpPts(x: number, y: number, r: number, rnd: () => number): Pt[] {
  const n = 5 + Math.floor(rnd() * 3);
  const a0 = rnd() * TAU;
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + (rnd() - 0.5) * 0.4;
    const k = 0.78 + rnd() * 0.35;
    pts.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k * 0.82]);
  }
  return pts;
}

function coalLumpShape(c: Ctx, pts: Pt[], snow: boolean, w = 1.3): void {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  polyPts(c, pts);
  c.fillStyle = RP.coal;
  c.fill();
  clipped(
    c,
    () => polyPts(c, pts),
    () => {
      // lit upper-left facet
      c.beginPath();
      c.moveTo(x0 - 1, y0 - 1);
      c.lineTo(cx + (x1 - cx) * 0.2, y0 - 1);
      c.lineTo(cx - (cx - x0) * 0.1, cy + (y1 - cy) * 0.1);
      c.lineTo(x0 - 1, cy + (y1 - cy) * 0.4);
      c.closePath();
      c.fillStyle = RP.coalHi;
      c.fill();
      c.fillStyle = withAlpha(RP.slate3, 0.55);
      ellipse(c, x0 + (cx - x0) * 0.55, y0 + (cy - y0) * 0.55, 1.4, 0.7, -0.6);
      c.fill();
      if (snow) {
        c.beginPath();
        c.moveTo(x0 - 1, y0 - 2);
        c.lineTo(x1 + 1, y0 - 2);
        c.lineTo(x1 + 1, y0 + (y1 - y0) * 0.22);
        c.quadraticCurveTo(cx, y0 + (y1 - y0) * 0.5, x0 - 1, y0 + (y1 - y0) * 0.3);
        c.closePath();
        c.fillStyle = RP.snow0;
        c.fill();
      }
    },
  );
  polyPts(c, pts);
  outline(c, w);
}

function coalCache(c: Ctx): void {
  const rnd = seeded(77);
  // coal dust on the snow
  softEllipse(c, 0, -1, 30, 7, RP.coal, 0.35, 0.5);
  const lumps: [number, number, number][] = [
    [-15, -12, 7],
    [-3, -17, 7.5],
    [10, -13, 7],
    [-8, -24, 6.5],
    [5, -25, 6.5],
    [-1, -31, 5.5],
    [-21, -4, 6.5],
    [-9, -5, 7.5],
    [5, -4, 7.5],
    [18, -4, 6.5],
    [13, -21, 5],
  ];
  // back to front
  lumps.sort((a, b) => a[1] - b[1]);
  const embers: Pt[] = [
    [-10, -14],
    [3, -10],
    [-2, -23],
    [12, -8],
    [-15, -6],
  ];
  lumps.forEach(([x, y, r], i) => {
    coalLumpShape(c, lumpPts(x, y, r, rnd), y < -20 || i % 3 === 0, 1.35);
  });
  // ember glints in the gaps
  for (const [x, y] of embers) {
    c.fillStyle = RP.fire0;
    ellipse(c, x, y, 2.2, 1.4, 0.3);
    c.fill();
    c.fillStyle = RP.fire2;
    ellipse(c, x - 0.3, y - 0.2, 1.1, 0.7, 0.3);
    c.fill();
  }
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const [x, y] of embers) glow(c, x, y, 6, RP.fire1, 0.4);
  c.restore();
}

function coalLump(c: Ctx): void {
  const pts: Pt[] = [
    [-6.5, 1.5],
    [-5.5, -3.5],
    [-1, -6],
    [4.5, -4.5],
    [7, 0.5],
    [4, 4.8],
    [-2.5, 5.2],
  ];
  c.save();
  c.globalCompositeOperation = 'lighter';
  glow(c, 0, 0, 9, RP.fire1, 0.32);
  c.restore();
  coalLumpShape(c, pts, false, 1.3);
  // glowing cracks and core
  c.lineCap = 'round';
  c.strokeStyle = RP.fire1;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(-3.5, 2.5);
  c.lineTo(0, 0.5);
  c.lineTo(3.5, 1.5);
  c.moveTo(0, 0.5);
  c.lineTo(1, -3);
  c.stroke();
  c.strokeStyle = RP.fire3;
  c.lineWidth = 0.6;
  c.stroke();
  c.fillStyle = RP.fire2;
  circle(c, 0, 0.6, 1.5);
  c.fill();
  c.fillStyle = '#ffffff';
  circle(c, 0, 0.6, 0.7);
  c.fill();
}

// ------------------------------------------------------------- ice caches

function chest(c: Ctx, open: boolean): void {
  // body box: front face x -13..9, y -20..-3; right side face to +5 / -5
  const front = (): void => {
    c.beginPath();
    c.rect(-13, -19, 22, 16);
  };
  // side face
  poly(c, [9, -19, 14, -23, 14, -7, 9, -3]);
  c.fillStyle = RP.iron0;
  c.fill();
  outline(c, 1.3);
  front();
  c.fillStyle = RP.bark;
  c.fill();
  c.fillStyle = linear(c, -13, 0, 9, 0, [
    [0, withAlpha(RP.brass, 0.22)],
    [0.5, withAlpha(RP.brass, 0)],
    [1, withAlpha(RP.out, 0.35)],
  ]);
  c.fill();
  clipped(c, front, () => {
    // planks
    c.strokeStyle = withAlpha(RP.out, 0.55);
    c.lineWidth = 0.8;
    for (const y of [-14, -9]) {
      c.beginPath();
      c.moveTo(-13, y);
      c.lineTo(9, y);
      c.stroke();
    }
    c.fillStyle = withAlpha(RP.slate3, 0.3);
    c.fillRect(-13, -19, 22, 2);
  });
  front();
  outline(c, 1.3);
  // iron bands
  for (const x of [-9, 4]) {
    c.fillStyle = RP.iron2;
    c.fillRect(x, -19, 2.6, 16);
    c.strokeStyle = RP.out;
    c.lineWidth = 0.9;
    c.strokeRect(x, -19, 2.6, 16);
    c.fillStyle = RP.iron3;
    circle(c, x + 1.3, -16.5, 0.6);
    c.fill();
    circle(c, x + 1.3, -5.5, 0.6);
    c.fill();
  }
  if (!open) {
    // domed lid
    const lid = (): void => {
      c.beginPath();
      c.moveTo(-13.5, -19);
      c.quadraticCurveTo(-13, -27, -3, -27.5);
      c.lineTo(3, -27.5);
      c.quadraticCurveTo(13, -27.5, 14, -23);
      c.lineTo(9, -19);
      c.closePath();
    };
    lid();
    c.fillStyle = linear(c, 0, -28, 0, -19, [
      [0, RP.iron3],
      [0.35, RP.bark],
      [1, RP.bark],
    ]);
    c.fill();
    outline(c, 1.3);
    c.fillStyle = RP.iron2;
    c.beginPath();
    c.moveTo(-9, -19);
    c.quadraticCurveTo(-9, -26, -6.4, -27.3);
    c.lineTo(-4, -27.4);
    c.quadraticCurveTo(-6.4, -26, -6.4, -19);
    c.closePath();
    c.fill();
    outline(c, 0.8);
    // brass lock
    roundRect(c, -4.8, -20.5, 5.6, 6, 1.2);
    c.fillStyle = RP.brass;
    c.fill();
    outline(c, 1);
    c.fillStyle = RP.out;
    circle(c, -2, -17.8, 0.9);
    c.fill();
    c.fillStyle = RP.brassHi;
    c.fillRect(-4, -20, 1.2, 1.4);
  }
}

function iceCache(c: Ctx): void {
  footMound(c, 2, 1, 26, 5.5, false);
  chest(c, false);
  // the ice block: front face, top face, right face
  const front: Pt[] = [
    [-21, 2],
    [-22, -18],
    [-20.5, -36],
    [15, -37],
    [17, -16],
    [16, 2.5],
  ];
  const top: Pt[] = [
    [-20.5, -36],
    [-13, -46.5],
    [21.5, -47.5],
    [15, -37],
  ];
  const side: Pt[] = [
    [15, -37],
    [21.5, -47.5],
    [24.5, -28],
    [23, -6],
    [16, 2.5],
    [17, -16],
  ];
  const sil: Pt[] = [
    [-21, 2],
    [-22, -18],
    [-20.5, -36],
    [-13, -46.5],
    [21.5, -47.5],
    [24.5, -28],
    [23, -6],
    [16, 2.5],
  ];
  polyPts(c, front);
  c.fillStyle = linear(c, -22, -36, 16, 2, [
    [0, withAlpha(RP.ice3, 0.55)],
    [0.5, withAlpha(RP.ice2, 0.32)],
    [1, withAlpha(RP.ice1, 0.45)],
  ]);
  c.fill();
  polyPts(c, side);
  c.fillStyle = linear(c, 15, 0, 25, 0, [
    [0, withAlpha(RP.ice1, 0.6)],
    [1, withAlpha(RP.ice0, 0.55)],
  ]);
  c.fill();
  polyPts(c, top);
  c.fillStyle = withAlpha(RP.ice3, 0.85);
  c.fill();
  // inner edges
  c.strokeStyle = withAlpha('#ffffff', 0.85);
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(-20.5, -36);
  c.lineTo(15, -37);
  c.lineTo(21.5, -47.5);
  c.moveTo(15, -37);
  c.lineTo(17, -16);
  c.lineTo(16, 2.5);
  c.stroke();
  clipped(
    c,
    () => polyPts(c, sil),
    () => {
      // diagonal glare streaks
      c.fillStyle = withAlpha('#ffffff', 0.55);
      poly(c, [-20, -10, -6, -36, -1, -36, -20, -2]);
      c.fill();
      c.fillStyle = withAlpha('#ffffff', 0.3);
      poly(c, [-8, 2, 9, -36, 12, -36, -4, 2]);
      c.fill();
      // trapped bubbles
      c.strokeStyle = withAlpha('#ffffff', 0.7);
      c.lineWidth = 0.7;
      for (const [x, y, r] of [
        [-15, -30, 1.4],
        [11, -8, 1.1],
        [-17, -6, 0.9],
        [20, -30, 1.2],
      ] as [number, number, number][]) {
        circle(c, x, y, r);
        c.stroke();
      }
      // frost along the bottom
      c.fillStyle = linear(c, 0, -10, 0, 3, [
        [0, withAlpha(RP.snow0, 0)],
        [1, withAlpha(RP.snow0, 0.75)],
      ]);
      c.fillRect(-24, -10, 50, 14);
    },
  );
  polyPts(c, sil);
  outline(c);
  snowCap(c, [[-17, -41.5], [-11, -47.6], [0, -48.4], [10, -48.5], [17, -48.2], [21, -45]], [0, 3, 3.6, 3, 2.6, 0], undefined, 1.2);
}

function iceCacheOpen(c: Ctx): void {
  // melt puddle
  const pts = blobPts(26, 7.5, 10, 93, 0.22, 1, 0);
  smoothRing(c, scalePts(pts, 1.12));
  c.fillStyle = withAlpha(RP.snow3, 0.6);
  c.fill();
  smoothRing(c, pts);
  c.fillStyle = linear(c, -24, -6, 24, 6, [
    [0, RP.glare1],
    [1, RP.glare0],
  ]);
  c.fill();
  c.strokeStyle = withAlpha(RP.snow0, 0.7);
  c.lineWidth = 1;
  c.stroke();
  c.strokeStyle = withAlpha('#ffffff', 0.55);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(-18, -2);
  c.lineTo(-8, -3.5);
  c.moveTo(12, 3);
  c.lineTo(19, 2);
  c.stroke();
  // lid thrown back, showing its dark inside
  c.beginPath();
  c.moveTo(-13.5, -19);
  c.lineTo(-12, -33);
  c.quadraticCurveTo(-6, -37.5, 6, -37);
  c.quadraticCurveTo(12, -36, 14, -32);
  c.lineTo(14, -23);
  c.closePath();
  c.fillStyle = linear(c, 0, -37, 0, -19, [
    [0, RP.bark],
    [1, RP.iron0],
  ]);
  c.fill();
  outline(c, 1.3);
  c.fillStyle = RP.iron2;
  poly(c, [-9, -19.5, -8, -34.5, -5.5, -35.4, -6.5, -20.5]);
  c.fill();
  outline(c, 0.8);
  // open mouth of the chest
  poly(c, [-13, -19, 9, -19, 14, -23, -8, -23]);
  c.fillStyle = RP.out;
  c.fill();
  chest(c, true);
  // dark empty interior lip
  poly(c, [-12, -19, 8.5, -19, 13, -22.4, -7.5, -22.4]);
  c.fillStyle = RP.outWarm;
  c.fill();
  c.strokeStyle = withAlpha(RP.bark, 0.9);
  c.lineWidth = 0.8;
  c.stroke();
  // leftover shards of ice
  const shard = (pts: number[]): void => {
    poly(c, pts);
    c.fillStyle = withAlpha(RP.ice3, 0.85);
    c.fill();
    outline(c, 1.1);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(pts[0] + 1, pts[1] - 0.5);
    c.lineTo(pts[2], pts[3] + 1);
    c.stroke();
  };
  shard([-22, 1, -20, -7, -17, 1.5]);
  shard([-19, 2.5, -16.5, -3.5, -14, 2.5]);
  shard([16, 1.5, 19.5, -6, 21.5, 2]);
  shard([20, 3, 23, -2.5, 24.5, 3]);
}

// -------------------------------------------------------------- black ice

function icePatch(c: Ctx): void {
  const pts = blobPts(56, 40, 13, 21, 0.3);
  // soft pale halo
  for (const [s, a] of [
    [1.12, 0.12],
    [1.07, 0.18],
    [1.03, 0.3],
  ] as [number, number][]) {
    smoothRing(c, scalePts(pts, s));
    c.fillStyle = withAlpha(RP.snow3, a);
    c.fill();
  }
  smoothRing(c, pts);
  c.fillStyle = radial(c, -14, -10, 4, 62, [
    [0, RP.glare1],
    [0.55, withAlpha(RP.glare0, 0.95)],
    [1, withAlpha(RP.glare0, 0.88)],
  ]);
  c.fill();
  clipped(
    c,
    () => smoothRing(c, pts),
    () => {
      // sky reflection
      softEllipse(c, -20, -16, 30, 14, RP.snow3, 0.32, 0.2, -0.3);
      // white glare streaks, diagonal
      c.save();
      c.rotate(-0.55);
      c.fillStyle = withAlpha('#ffffff', 0.55);
      roundRect(c, -40, -14, 46, 4, 2);
      c.fill();
      c.fillStyle = withAlpha('#ffffff', 0.32);
      roundRect(c, -26, -4, 60, 2.2, 1.1);
      c.fill();
      roundRect(c, -10, 10, 34, 3, 1.5);
      c.fill();
      c.fillStyle = withAlpha('#ffffff', 0.18);
      roundRect(c, -46, 4, 26, 2, 1);
      c.fill();
      c.restore();
      // hairline cracks
      c.strokeStyle = withAlpha(RP.ice3, 0.35);
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(18, 8);
      c.lineTo(30, 14);
      c.lineTo(40, 12);
      c.moveTo(30, 14);
      c.lineTo(33, 24);
      c.moveTo(-32, 18);
      c.lineTo(-22, 22);
      c.stroke();
      // rim darkening on the far edge
      smoothRing(c, scalePts(pts, 1, 0, 3));
      c.strokeStyle = withAlpha(RP.ice0, 0.25);
      c.lineWidth = 5;
      c.stroke();
    },
  );
  smoothRing(c, pts);
  c.strokeStyle = withAlpha(RP.snow0, 0.6);
  c.lineWidth = 1.3;
  c.stroke();
}

// ------------------------------------------------------------------- hail

function hailBit(c: Ctx, x: number, y: number, r: number, rnd: () => number): void {
  const pts = blobPts(r, r * 0.85, 6, Math.floor(rnd() * 1e6), 0.35, x, y);
  polyPts(c, pts);
  c.fillStyle = RP.snow0;
  c.fill();
  clipped(
    c,
    () => polyPts(c, pts),
    () => {
      circle(c, x + r * 0.4, y + r * 0.45, r);
      c.fillStyle = RP.ice2;
      c.fill();
    },
  );
  polyPts(c, pts);
  c.strokeStyle = RP.ice1;
  c.lineWidth = 0.7;
  c.stroke();
}

function hailPatch(c: Ctx): void {
  const rnd = seeded(303);
  const R = 70;
  c.save();
  c.globalAlpha = 0.75;
  const g = c.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0, withAlpha(RP.ice3, 0.6));
  g.addColorStop(0.65, withAlpha(RP.ice2, 0.38));
  g.addColorStop(0.88, withAlpha(RP.ice2, 0.18));
  g.addColorStop(1, withAlpha(RP.ice2, 0));
  c.fillStyle = g;
  circle(c, 0, 0, R);
  c.fill();
  // frost needles: little starbursts
  c.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU;
    const d = Math.sqrt(rnd()) * R * 0.85;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const len = 4 + rnd() * 7;
    const rot = rnd() * TAU;
    c.strokeStyle = withAlpha('#ffffff', 0.8);
    c.lineWidth = 0.8;
    c.beginPath();
    for (let k = 0; k < 3; k++) {
      const b = rot + (k / 3) * Math.PI;
      c.moveTo(x - Math.cos(b) * len * 0.5, y - Math.sin(b) * len * 0.5);
      c.lineTo(x + Math.cos(b) * len * 0.5, y + Math.sin(b) * len * 0.5);
    }
    c.stroke();
  }
  // a broken frost rim
  c.strokeStyle = withAlpha(RP.ice3, 0.8);
  c.lineWidth = 1.6;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + rnd() * 0.3;
    c.beginPath();
    c.arc(0, 0, R * 0.82, a, a + 0.35 + rnd() * 0.2);
    c.stroke();
  }
  // hailstones, densest in the middle
  for (let i = 0; i < 34; i++) {
    const a = rnd() * TAU;
    const d = Math.pow(rnd(), 0.75) * R * 0.8;
    hailBit(c, Math.cos(a) * d, Math.sin(a) * d * 0.95, 1.4 + rnd() * 2.4, rnd);
  }
  c.restore();
}

function hailstone(c: Ctx): void {
  // motion streaks above
  c.lineCap = 'round';
  for (const [x, w, a] of [
    [0, 3.4, 0.55],
    [-4.5, 1.6, 0.4],
    [4.2, 1.6, 0.4],
  ] as [number, number, number][]) {
    c.strokeStyle = linear(c, 0, -14, 0, 0, [
      [0, withAlpha(RP.ice3, 0)],
      [1, withAlpha(RP.snow0, a)],
    ]);
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x * 0.7, -14 + Math.abs(x) * 0.6);
    c.lineTo(x, 1);
    c.stroke();
  }
  const pts: Pt[] = [
    [-7.5, 4],
    [-6, -1.5],
    [-1.5, -3.5],
    [4.5, -2.8],
    [8, 2],
    [6.5, 9],
    [1, 11.5],
    [-5, 10],
  ];
  polyPts(c, pts);
  c.fillStyle = linear(c, -8, -4, 8, 12, [
    [0, RP.ice3],
    [0.55, RP.ice2],
    [1, RP.ice1],
  ]);
  c.fill();
  clipped(
    c,
    () => polyPts(c, pts),
    () => {
      poly(c, [-7.5, 4, -6, -1.5, -1.5, -3.5, 4.5, -2.8, 0, 3.5]);
      c.fillStyle = withAlpha('#ffffff', 0.85);
      c.fill();
      c.fillStyle = withAlpha(RP.ice0, 0.25);
      poly(c, [0, 3.5, 8, 2, 6.5, 9, 1, 11.5]);
      c.fill();
      c.fillStyle = withAlpha(RP.iceRim, 0.7);
      circle(c, -2, 6, 1.2);
      c.fill();
    },
  );
  polyPts(c, pts);
  outline(c, 1.4);
}

// ---------------------------------------------------------------- braziers

function flamePath(c: Ctx, x: number, base: number, w: number, h: number, lean: number, curl = 0): void {
  c.beginPath();
  c.moveTo(x - w / 2, base);
  c.bezierCurveTo(x - w * 0.62, base - h * 0.42, x + lean * 0.3 - w * 0.15 - curl, base - h * 0.72, x + lean, base - h);
  c.bezierCurveTo(x + lean * 0.4 + w * 0.3 + curl, base - h * 0.62, x + w * 0.62, base - h * 0.35, x + w / 2, base);
  c.quadraticCurveTo(x, base + w * 0.32, x - w / 2, base);
  c.closePath();
}

type Tongue = [number, number, number, number, number]; // x, w, h, lean, curl

function flames(c: Ctx, base: number, tongues: Tongue[]): void {
  const layers: [number, number, string][] = [
    [1, 1, RP.fire1],
    [0.68, 0.74, RP.fire2],
    [0.38, 0.46, RP.fire3],
  ];
  // soft outer edge
  for (const [x, w, h, lean, curl] of tongues) {
    flamePath(c, x, base + 0.6, w * 1.18, h * 1.06, lean * 1.05, curl);
    c.fillStyle = withAlpha(RP.fire0, 0.55);
    c.fill();
  }
  for (const [sw, sh, col] of layers) {
    for (const [x, w, h, lean, curl] of tongues) {
      flamePath(c, x, base, w * sw, h * sh, lean * sh, curl * sh);
      c.fillStyle = col;
      c.fill();
    }
  }
}

function brazier(lit: boolean) {
  return (c: Ctx): void => {
    // tripod legs (back leg first)
    c.lineCap = 'round';
    const leg = (pts: Pt[], back: boolean): void => {
      const path = (): void => {
        c.beginPath();
        c.moveTo(pts[0][0], pts[0][1]);
        c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
      };
      path();
      c.strokeStyle = OUT;
      c.lineWidth = 5.4;
      c.stroke();
      path();
      c.strokeStyle = back ? RP.iron1 : RP.iron2;
      c.lineWidth = 2.6;
      c.stroke();
      if (!back) {
        c.save();
        c.translate(-0.7, 0);
        path();
        c.restore();
        c.strokeStyle = withAlpha(RP.iron3, 0.8);
        c.lineWidth = 0.8;
        c.stroke();
      }
      // claw foot
      const [fx, fy] = pts[2];
      ellipse(c, fx, fy - 0.8, 3.6, 2.2);
      c.fillStyle = back ? RP.iron1 : RP.iron2;
      c.fill();
      outline(c, 1.3);
    };
    leg([[2, -60], [4, -30], [3, -2]], true);
    // brace ring
    c.beginPath();
    c.ellipse(0, -32, 11, 3, 0, 0, TAU);
    c.strokeStyle = OUT;
    c.lineWidth = 3.4;
    c.stroke();
    c.strokeStyle = RP.iron2;
    c.lineWidth = 1.4;
    c.stroke();
    leg([[-6, -60], [-14, -28], [-19, 1]], false);
    leg([[6, -60], [14, -28], [19, 1]], false);
    // snow piled at the feet
    footMound(c, -19, 1.5, 6, 2.2);
    footMound(c, 19, 1.5, 6, 2.2);
    // the bowl
    const bowl = (): void => {
      c.beginPath();
      c.moveTo(-25, -71);
      c.bezierCurveTo(-23, -59, -12, -55, 0, -55);
      c.bezierCurveTo(12, -55, 23, -59, 25, -71);
      c.closePath();
    };
    bowl();
    c.fillStyle = linear(c, -25, 0, 25, 0, [
      [0, RP.iron3],
      [0.3, RP.iron2],
      [0.7, RP.iron1],
      [1, RP.iron0],
    ]);
    c.fill();
    clipped(c, bowl, () => {
      c.strokeStyle = withAlpha(RP.iron0, 0.8);
      c.lineWidth = 1;
      for (const x of [-12, 0, 12]) {
        c.beginPath();
        c.moveTo(x * 1.25, -71);
        c.quadraticCurveTo(x * 1.05, -62, x * 0.8, -55);
        c.stroke();
      }
      if (lit) {
        c.fillStyle = withAlpha(RP.fire1, 0.25);
        c.fillRect(-26, -72, 52, 5);
      }
    });
    bowl();
    outline(c);
    // knob under the bowl
    circle(c, 0, -55, 2.6);
    c.fillStyle = RP.iron2;
    c.fill();
    outline(c, 1.2);
    // inside of the bowl
    ellipse(c, 0, -71, 24.5, 5.5);
    c.fillStyle = lit
      ? radial(c, 0, -71, 0, 24, [
          [0, RP.fire3],
          [0.4, RP.fire2],
          [1, RP.fire0],
        ])
      : RP.iron0;
    c.fill();
    if (!lit) {
      // dead coals under a cap of snow
      const rnd = seeded(5);
      clipped(
        c,
        () => ellipse(c, 0, -71, 24.5, 5.5),
        () => {
          for (let i = 0; i < 7; i++) {
            const pts = lumpPts(-15 + i * 5, -70 + (i % 2) * 1.5, 3.6, rnd);
            polyPts(c, pts);
            c.fillStyle = i % 2 ? RP.coal : RP.coalHi;
            c.fill();
          }
        },
      );
      snowCap(
        c,
        [[-21, -72], [-15, -76.5], [-7, -78.5], [2, -78.8], [10, -77.5], [17, -75], [21, -72]],
        [0, 3, 5, 5.5, 4.5, 3, 0],
        undefined,
        1.3,
      );
    } else {
      // glowing coal heap
      const rnd = seeded(5);
      for (let i = 0; i < 7; i++) {
        const pts = lumpPts(-15 + i * 5, -72 + (i % 2) * 1.5, 3.6, rnd);
        polyPts(c, pts);
        c.fillStyle = i % 2 ? RP.coal : RP.fire0;
        c.fill();
        outline(c, 0.9, WARM);
      }
      c.save();
      c.globalCompositeOperation = 'lighter';
      glow(c, 0, -82, 34, RP.fire1, 0.55);
      c.restore();
      flames(c, -71, [
        [-12, 12, 18, -3, 1],
        [12, 12, 20, 4, -1],
        [-4, 15, 30, -2, 2],
        [5, 14, 25, 3, -2],
      ]);
      // sparks
      c.fillStyle = RP.fire3;
      for (const [x, y, r] of [
        [-8, -98, 1],
        [10, -96, 0.8],
        [2, -102, 0.9],
        [-15, -90, 0.7],
      ] as [number, number, number][]) {
        circle(c, x, y, r);
        c.fill();
      }
    }
    // brass rim, drawn over the coals' front edge
    c.beginPath();
    c.ellipse(0, -71, 25, 5.8, 0, 0, Math.PI);
    c.strokeStyle = OUT;
    c.lineWidth = 4.4;
    c.stroke();
    c.strokeStyle = RP.brass;
    c.lineWidth = 2;
    c.stroke();
    c.beginPath();
    c.ellipse(0, -71, 25, 5.8, 0, Math.PI, TAU);
    c.strokeStyle = OUT;
    c.lineWidth = 2.6;
    c.stroke();
    c.strokeStyle = withAlpha(RP.brass, 0.85);
    c.lineWidth = 1;
    c.stroke();
    c.beginPath();
    c.ellipse(0, -71, 25, 5.8, 0, Math.PI * 0.55, Math.PI * 0.9);
    c.strokeStyle = lit ? RP.fire3 : RP.brassHi;
    c.lineWidth = 0.9;
    c.stroke();
    if (lit) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      glow(c, 0, -76, 30, RP.fire2, 0.3);
      c.restore();
    }
  };
}

// ------------------------------------------------------------ ice & stone

function icePillar(c: Ctx): void {
  footMound(c, 0, 1, 15, 4);
  const shard = (pts: Pt[], ridge: number, tone: number): void => {
    const path = (): void => polyPts(c, pts);
    path();
    c.fillStyle = tone ? RP.ice1 : RP.ice2;
    c.fill();
    clipped(c, path, () => {
      // lit left face up to the ridge
      c.beginPath();
      c.moveTo(-40, 10);
      c.lineTo(-40, -70);
      for (const p of pts) if (p[1] < -5 && Math.abs(p[0] - ridge) < 0.01) c.lineTo(p[0], p[1]);
      c.lineTo(ridge, -70);
      c.lineTo(ridge, 10);
      c.closePath();
      c.fillStyle = linear(c, 0, -60, 0, 0, [
        [0, RP.iceRim],
        [0.4, RP.ice3],
        [1, RP.ice2],
      ]);
      c.fill();
      // deep core
      c.fillStyle = linear(c, 0, -20, 0, 2, [
        [0, withAlpha(RP.ice0, 0)],
        [1, withAlpha(RP.ice0, 0.45)],
      ]);
      c.fillRect(-20, -20, 40, 24);
      c.strokeStyle = withAlpha('#ffffff', 0.9);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(ridge, -4);
      c.lineTo(ridge, -200);
      c.stroke();
    });
    path();
    outline(c);
  };
  shard(
    [
      [-15, 1],
      [-15.5, -18],
      [-11, -31],
      [-8, -24],
      [-6, 0],
    ],
    -11,
    1,
  );
  shard(
    [
      [8, 1],
      [9, -16],
      [12.5, -28],
      [16, -14],
      [15.5, 1],
    ],
    12.5,
    1,
  );
  shard(
    [
      [-8.5, 2],
      [-9, -26],
      [-6, -45],
      [-1, -56],
      [4, -46],
      [7, -28],
      [8, 2],
    ],
    -1,
    0,
  );
  // white glints
  c.fillStyle = '#ffffff';
  ellipse(c, -5.5, -36, 1, 4, 0.2);
  c.fill();
  ellipse(c, -12.5, -18, 0.7, 2.5, 0.1);
  c.fill();
  footMound(c, -1, 2, 11, 2.6);
}

function boulder(c: Ctx): void {
  const pts = blobPts(25, 22, 11, 64, 0.14, 0, -20);
  const body = (): void => smoothRing(c, pts);
  body();
  c.fillStyle = radial(c, -10, -32, 2, 34, [
    [0, RP.slate3],
    [0.5, RP.slate2],
    [1, RP.slate1],
  ]);
  c.fill();
  clipped(c, body, () => {
    // ground shading
    ellipse(c, 6, 2, 30, 12);
    c.fillStyle = withAlpha(RP.slate0, 0.45);
    c.fill();
    // cracks
    c.strokeStyle = withAlpha(RP.slate0, 0.8);
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(10, -32);
    c.lineTo(6, -22);
    c.lineTo(10, -12);
    c.moveTo(6, -22);
    c.lineTo(0, -18);
    c.stroke();
    c.strokeStyle = withAlpha(RP.slate3, 0.5);
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(10.8, -31);
    c.lineTo(6.9, -21.4);
    c.lineTo(10.9, -11.4);
    c.stroke();
    // frost bloom on the lit side
    const rnd = seeded(12);
    for (let i = 0; i < 18; i++) {
      const x = -22 + rnd() * 18;
      const y = -26 + rnd() * 22;
      c.fillStyle = withAlpha(RP.ice3, 0.35 + rnd() * 0.4);
      circle(c, x, y, 0.5 + rnd() * 1.1);
      c.fill();
    }
    c.strokeStyle = withAlpha(RP.ice3, 0.6);
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(-20, -14);
    c.lineTo(-15, -17);
    c.lineTo(-12, -14);
    c.moveTo(-15, -17);
    c.lineTo(-15, -21);
    c.stroke();
    // rim light
    smoothRing(c, scalePts(pts, 1, 1.6, 1.6));
    c.strokeStyle = withAlpha(RP.snow2, 0.4);
    c.lineWidth = 1.4;
    c.stroke();
  });
  body();
  outline(c);
  snowCap(
    c,
    [[-21, -32], [-15, -38.5], [-6, -42.5], [3, -43.3], [11, -40.5], [18, -35]],
    [0, 6, 7.5, 6.5, 5, 0],
    body,
  );
}

// -------------------------------------------------------------- particles

function snowPuff(c: Ctx): void {
  const g = c.createRadialGradient(-1, -1, 0, 0, 0, 12);
  g.addColorStop(0, withAlpha('#ffffff', 0.95));
  g.addColorStop(0.45, withAlpha(RP.snow0, 0.7));
  g.addColorStop(0.8, withAlpha(RP.snow1, 0.2));
  g.addColorStop(1, withAlpha(RP.snow1, 0));
  c.fillStyle = g;
  circle(c, 0, 0, 12);
  c.fill();
}

function snowflake(c: Ctx): void {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 4);
  g.addColorStop(0, withAlpha('#ffffff', 1));
  g.addColorStop(0.4, withAlpha('#ffffff', 0.85));
  g.addColorStop(1, withAlpha(RP.snow0, 0));
  c.fillStyle = g;
  circle(c, 0, 0, 4);
  c.fill();
}

function steam(c: Ctx): void {
  for (const [x, y, r, a] of [
    [-5, 3, 12, 0.32],
    [6, 1, 11, 0.3],
    [0, -5, 13, 0.36],
    [-1, 1, 8, 0.25],
  ] as [number, number, number, number][]) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, withAlpha(RP.fog, a));
    g.addColorStop(0.55, withAlpha(RP.fog, a * 0.6));
    g.addColorStop(1, withAlpha(RP.fog, 0));
    c.fillStyle = g;
    circle(c, x, y, r);
    c.fill();
  }
}

function warmGlow(c: Ctx): void {
  // firelight lying on snow: nearly flat out to the ring (0.78 of the radius), then gone
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 128);
  g.addColorStop(0, withAlpha(RP.fire3, 0.5));
  g.addColorStop(0.22, withAlpha(RP.fire2, 0.4));
  g.addColorStop(0.6, withAlpha(RP.fire2, 0.3));
  g.addColorStop(0.76, withAlpha(RP.fire1, 0.24));
  g.addColorStop(0.84, withAlpha(RP.fire1, 0.07));
  g.addColorStop(1, withAlpha(RP.fire1, 0));
  c.fillStyle = g;
  c.fillRect(-128, -128, 256, 256);
}

// ============================================================ the Emberwain

function rivet(c: Ctx, x: number, y: number, r = 1.1, brass = false): void {
  c.fillStyle = withAlpha(WARM, 0.7);
  circle(c, x + 0.35, y + 0.45, r);
  c.fill();
  c.fillStyle = brass ? RP.brass : RP.iron2;
  circle(c, x, y, r);
  c.fill();
  c.fillStyle = brass ? RP.brassHi : RP.iron3;
  circle(c, x - r * 0.3, y - r * 0.3, r * 0.45);
  c.fill();
}

function wainBodyPath(c: Ctx, dx = 0, dy = 0): void {
  c.beginPath();
  c.moveTo(-27 + dx, -7 + dy);
  c.bezierCurveTo(-38 + dx, -16 + dy, -38.5 + dx, -46 + dy, -27 + dx, -58 + dy);
  c.quadraticCurveTo(-22 + dx, -63 + dy, -14 + dx, -63 + dy);
  c.lineTo(14 + dx, -63 + dy);
  c.quadraticCurveTo(22 + dx, -63 + dy, 27 + dx, -58 + dy);
  c.bezierCurveTo(38.5 + dx, -46 + dy, 38 + dx, -16 + dy, 27 + dx, -7 + dy);
  c.closePath();
}

/** A brass band around the barrel at height y (curving down at the front). */
function band(c: Ctx, y: number, th: number, sag: number): void {
  c.beginPath();
  c.moveTo(-40, y - sag * 0.2);
  c.quadraticCurveTo(0, y + sag, 40, y - sag * 0.2);
  c.lineTo(40, y + th - sag * 0.2);
  c.quadraticCurveTo(0, y + th + sag, -40, y + th - sag * 0.2);
  c.closePath();
}

function wainBody(c: Ctx): void {
  // domed lid behind the body
  const lid = (): void => {
    c.beginPath();
    c.moveTo(-20, -61);
    c.quadraticCurveTo(-1, -79, 20, -61);
    c.closePath();
  };
  lid();
  c.fillStyle = linear(c, -20, -70, 20, -61, [
    [0, RP.iron3],
    [0.35, RP.iron2],
    [1, RP.iron1],
  ]);
  c.fill();
  outline(c, 1.6, WARM);
  // chimney collar on the dome (the chimney sprite stands at (6, -69))
  roundRect(c, -0.5, -71.2, 13, 4.4, 1.6);
  c.fillStyle = linear(c, -0.5, 0, 12.5, 0, [
    [0, RP.brassHi],
    [0.45, RP.brass],
    [1, withAlpha(RP.brass, 1)],
  ]);
  c.fill();
  outline(c, 1.3, WARM);

  // the pot belly
  const body = (): void => wainBodyPath(c);
  body();
  c.fillStyle = linear(c, -37, 0, 37, 0, [
    [0, RP.iron2],
    [0.22, RP.iron3],
    [0.34, RP.iron2],
    [0.62, RP.iron1],
    [1, RP.iron0],
  ]);
  c.fill();
  clipped(c, body, () => {
    // warm bounce light from the firebox on the front
    const wg = c.createRadialGradient(17, -26, 2, 17, -26, 30);
    wg.addColorStop(0, withAlpha(RP.fire0, 0.55));
    wg.addColorStop(0.5, withAlpha(RP.fire0, 0.22));
    wg.addColorStop(1, withAlpha(RP.fire0, 0));
    c.fillStyle = wg;
    c.fillRect(-40, -70, 80, 70);
    // plate seams following the barrel
    const seam = (x: number, bulge: number): void => {
      c.beginPath();
      c.moveTo(x, -62);
      c.quadraticCurveTo(x + bulge, -35, x, -8);
    };
    for (const [x, b] of [
      [-16, -5],
      [-1, -1],
    ] as [number, number][]) {
      seam(x, b);
      c.strokeStyle = withAlpha(WARM, 0.85);
      c.lineWidth = 1.2;
      c.stroke();
      c.save();
      c.translate(1.2, 0);
      seam(x, b);
      c.restore();
      c.strokeStyle = withAlpha(RP.iron3, 0.55);
      c.lineWidth = 0.7;
      c.stroke();
      for (let y = -50; y <= -18; y += 8) {
        const t = (y + 62) / 54;
        const sx = x + 2 * t * (1 - t) * b * 1.0;
        rivet(c, sx + 2.2, y, 0.95);
      }
    }
    // specular stripe on the lit flank
    ellipse(c, -27, -35, 3, 17, 0.05);
    c.fillStyle = withAlpha(RP.iron3, 0.7);
    c.fill();
    ellipse(c, -28, -40, 1.1, 9, 0.05);
    c.fillStyle = withAlpha('#ffffff', 0.35);
    c.fill();
    // rim light just inside the upper-left contour
    wainBodyPath(c, 1.8, 1.8);
    c.strokeStyle = withAlpha(RP.iron3, 0.9);
    c.lineWidth = 1.6;
    c.stroke();
    // shoulder and skirt bands
    for (const [y, th, sag] of [
      [-60, 4.6, 3],
      [-15, 4.2, 4],
    ] as [number, number, number][]) {
      band(c, y, th, sag);
      c.fillStyle = linear(c, -38, 0, 38, 0, [
        [0, RP.brass],
        [0.25, RP.brassHi],
        [0.45, RP.brass],
        [1, withAlpha(RP.brass, 1)],
      ]);
      c.fill();
      c.save();
      band(c, y, th, sag);
      c.clip();
      c.fillStyle = withAlpha(WARM, 0.4);
      c.fillRect(12, y - 6, 30, th + 12);
      c.restore();
      band(c, y, th, sag);
      c.strokeStyle = WARM;
      c.lineWidth = 1.1;
      c.stroke();
      for (let x = -30; x <= 30; x += 10) {
        const u = x / 40;
        rivet(c, x, y + th / 2 + sag * (1 - u * u) * 0.9 - sag * 0.2 * u * u, 0.8, true);
      }
    }
  });
  body();
  outline(c, 1.7, WARM);

  // base plate (legs attach under it)
  roundRect(c, -30, -9.5, 60, 9.5, 3);
  c.fillStyle = linear(c, -30, 0, 30, 0, [
    [0, RP.iron2],
    [0.4, RP.iron1],
    [1, RP.iron0],
  ]);
  c.fill();
  outline(c, 1.5, WARM);
  c.strokeStyle = withAlpha(RP.iron3, 0.8);
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-27, -8);
  c.lineTo(20, -8);
  c.stroke();
  for (const x of [-24, -12, 0]) rivet(c, x, -4.2, 0.9);
  // ash slot with a faint ember line
  roundRect(c, 8, -6, 15, 3.4, 1.6);
  c.fillStyle = RP.iron0;
  c.fill();
  outline(c, 1, WARM);
  c.fillStyle = withAlpha(RP.fire1, 0.85);
  roundRect(c, 10, -4.6, 11, 1.2, 0.6);
  c.fill();

  // firebox door, front right
  const rim = (): void => roundRect(c, 4, -36, 24.5, 21, 5);
  rim();
  c.fillStyle = linear(c, 4, -36, 28, -15, [
    [0, RP.brassHi],
    [0.35, RP.brass],
    [1, withAlpha(RP.brass, 1)],
  ]);
  c.fill();
  outline(c, 1.6, WARM);
  const mouth = (): void => roundRect(c, 7.5, -32.5, 17.5, 14, 3);
  mouth();
  c.fillStyle = radial(c, 16, -25, 1, 12, [
    [0, RP.fire3],
    [0.35, RP.fire2],
    [0.75, RP.fire1],
    [1, RP.fire0],
  ]);
  c.fill();
  clipped(c, mouth, () => {
    // coals glowing at the bottom of the box
    c.fillStyle = RP.fire0;
    for (const [x, r] of [
      [9.5, 2.6],
      [14, 3],
      [19, 2.8],
      [23.5, 2.4],
    ] as [number, number][]) {
      circle(c, x, -18.6, r);
      c.fill();
    }
    c.fillStyle = withAlpha(RP.fire0, 0.5);
    c.fillRect(7, -33, 19, 2.5);
  });
  mouth();
  outline(c, 1.3, WARM);
  // grille bars
  c.lineCap = 'butt';
  for (const x of [11.5, 16.2, 20.9]) {
    c.beginPath();
    c.moveTo(x, -32.5);
    c.lineTo(x, -18.5);
    c.strokeStyle = WARM;
    c.lineWidth = 2.6;
    c.stroke();
    c.strokeStyle = RP.iron2;
    c.lineWidth = 1.1;
    c.stroke();
  }
  c.lineCap = 'round';
  // hinges and latch
  for (const y of [-32, -19.5]) {
    roundRect(c, 2.4, y - 1.6, 4.2, 3.2, 1.2);
    c.fillStyle = RP.brass;
    c.fill();
    outline(c, 1, WARM);
  }
  circle(c, 28.8, -25.5, 2.3);
  c.fillStyle = RP.brass;
  c.fill();
  outline(c, 1.1, WARM);
  c.fillStyle = RP.brassHi;
  circle(c, 28.2, -26.2, 0.8);
  c.fill();
  // highlight on the door rim
  c.strokeStyle = withAlpha(RP.brassHi, 0.95);
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(5.8, -21);
  c.lineTo(5.8, -31);
  c.quadraticCurveTo(6, -34.4, 9.5, -34.4);
  c.lineTo(20, -34.4);
  c.stroke();

  // two porthole eyes
  const eye = (x: number, y: number, r: number): void => {
    circle(c, x, y, r + 2.1);
    c.fillStyle = linear(c, x - r, y - r, x + r, y + r, [
      [0, RP.brassHi],
      [0.45, RP.brass],
      [1, withAlpha(RP.brass, 1)],
    ]);
    c.fill();
    outline(c, 1.5, WARM);
    const glass = (): void => circle(c, x, y, r);
    glass();
    c.fillStyle = radial(c, x - r * 0.25, y - r * 0.2, 0, r * 1.1, [
      [0, RP.fire3],
      [0.45, RP.fire2],
      [1, RP.fire1],
    ]);
    c.fill();
    clipped(c, glass, () => {
      // a round dark pupil looking ahead, with a warm ring of light around it
      c.fillStyle = withAlpha(RP.fire0, 0.45);
      circle(c, x + r * 0.22, y + r * 0.08, r * 0.66);
      c.fill();
      c.fillStyle = RP.iron0;
      circle(c, x + r * 0.22, y + r * 0.08, r * 0.46);
      c.fill();
      // a thin, level iron lid: calm and kindly
      c.beginPath();
      c.moveTo(x - r - 1, y - r - 1);
      c.lineTo(x + r + 1, y - r - 1);
      c.lineTo(x + r + 1, y - r * 0.72);
      c.quadraticCurveTo(x, y - r * 0.38, x - r - 1, y - r * 0.72);
      c.closePath();
      c.fillStyle = RP.iron2;
      c.fill();
      c.strokeStyle = WARM;
      c.lineWidth = 1;
      c.stroke();
    });
    glass();
    outline(c, 1, WARM);
    // glints
    c.fillStyle = '#ffffff';
    circle(c, x + r * 0.02, y - r * 0.14, r * 0.2);
    c.fill();
    c.fillStyle = withAlpha('#ffffff', 0.8);
    circle(c, x + r * 0.42, y + r * 0.32, r * 0.09);
    c.fill();
  };
  eye(7, -47.5, 5.4);
  eye(22.5, -47, 4.8);

  // lantern bracket at the front (lantern hangs at (36.5, -56))
  c.lineCap = 'round';
  const arm = (): void => {
    c.beginPath();
    c.moveTo(29.5, -55);
    c.quadraticCurveTo(33, -62, 36.5, -61);
    c.lineTo(36.5, -56.5);
  };
  arm();
  c.strokeStyle = WARM;
  c.lineWidth = 3.4;
  c.stroke();
  arm();
  c.strokeStyle = RP.iron2;
  c.lineWidth = 1.4;
  c.stroke();

  // snow on the top-left shoulder
  snowCap(
    c,
    [[-31.5, -53], [-28, -58.5], [-22, -62.8], [-15, -65.4], [-8, -68.5], [-2.5, -70], [0.5, -70]],
    [0, 4.5, 6, 5, 4.5, 3, 0],
    () => {
      body();
      lid();
    },
    1.4,
  );
}

function wainLeg(c: Ctx): void {
  // thigh
  const thigh = (): void => {
    c.beginPath();
    c.moveTo(-4.6, -1);
    c.lineTo(4.6, -1);
    c.quadraticCurveTo(4.4, 7, 3.6, 13);
    c.lineTo(-3.2, 13);
    c.quadraticCurveTo(-4.8, 7, -4.6, -1);
    c.closePath();
  };
  const ironH = linear(c, -5, 0, 5, 0, [
    [0, RP.iron3],
    [0.3, RP.iron2],
    [1, RP.iron0],
  ]);
  thigh();
  c.fillStyle = ironH;
  c.fill();
  outline(c, 1.5, WARM);
  // hip cap
  ellipse(c, 0, 0.4, 5.2, 2.4);
  c.fillStyle = RP.iron2;
  c.fill();
  outline(c, 1.3, WARM);
  rivet(c, -0.5, 0.2, 0.9);
  // shin
  poly(c, [-3.1, 13, 3.8, 13, 3.3, 22.5, -2.6, 22.5]);
  c.fillStyle = ironH;
  c.fill();
  outline(c, 1.5, WARM);
  // knee joint
  circle(c, 0.4, 13.4, 3.7);
  c.fillStyle = linear(c, -3, 10, 4, 17, [
    [0, RP.brassHi],
    [0.5, RP.brass],
    [1, withAlpha(RP.brass, 1)],
  ]);
  c.fill();
  outline(c, 1.3, WARM);
  rivet(c, 0.4, 13.4, 1);
  // broad hoof foot, toe to the right
  const foot = (): void => {
    c.beginPath();
    c.moveTo(-6.6, 28.6);
    c.lineTo(-6.2, 25.2);
    c.quadraticCurveTo(-4.8, 21.4, 0.4, 21.4);
    c.quadraticCurveTo(6.4, 21.4, 7.6, 26.2);
    c.lineTo(7.6, 28.6);
    c.closePath();
  };
  foot();
  c.fillStyle = linear(c, -7, 21, 7, 29, [
    [0, RP.iron3],
    [0.4, RP.iron2],
    [1, RP.iron0],
  ]);
  c.fill();
  clipped(c, foot, () => {
    c.fillStyle = withAlpha(RP.iron0, 0.7);
    c.fillRect(-8, 27, 17, 3);
    c.strokeStyle = WARM;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(2.6, 23.8);
    c.lineTo(2.2, 28.6);
    c.stroke();
  });
  foot();
  outline(c, 1.5, WARM);
  // brass ankle cuff
  roundRect(c, -3.6, 20.2, 7.6, 3.2, 1.2);
  c.fillStyle = RP.brass;
  c.fill();
  outline(c, 1.1, WARM);
  c.fillStyle = RP.brassHi;
  c.fillRect(-2.6, 20.9, 2.4, 0.8);
}

function wainChimney(c: Ctx): void {
  // flange
  poly(c, [-7.2, 0, 7.2, 0, 5.2, -4.2, -5.2, -4.2]);
  c.fillStyle = linear(c, -7, 0, 7, 0, [
    [0, RP.iron3],
    [0.4, RP.iron2],
    [1, RP.iron0],
  ]);
  c.fill();
  outline(c, 1.4, WARM);
  // crooked pipe
  const pipe: Pt[] = [
    [0, -3.5],
    [0, -16],
    [-3.6, -27],
    [-1.2, -35.5],
  ];
  const path = (dx: number): void => {
    c.beginPath();
    c.moveTo(pipe[0][0] + dx, pipe[0][1]);
    for (const p of pipe.slice(1)) c.lineTo(p[0] + dx, p[1]);
  };
  c.lineJoin = 'round';
  c.lineCap = 'butt';
  path(0);
  c.strokeStyle = WARM;
  c.lineWidth = 9.6;
  c.stroke();
  path(0);
  c.strokeStyle = RP.iron1;
  c.lineWidth = 6.6;
  c.stroke();
  path(-1.6);
  c.strokeStyle = RP.iron3;
  c.lineWidth = 1.5;
  c.stroke();
  path(1.9);
  c.strokeStyle = RP.iron0;
  c.lineWidth = 1.5;
  c.stroke();
  c.lineCap = 'round';
  // joint rings at the bends
  for (const [x, y, rot] of [
    [0, -16, 0.15],
    [-3.6, -27, -0.2],
    [0, -6, 0],
  ] as [number, number, number][]) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    roundRect(c, -5.3, -1.5, 10.6, 3, 1.2);
    c.fillStyle = linear(c, -5, 0, 5, 0, [
      [0, RP.iron3],
      [1, RP.iron1],
    ]);
    c.fill();
    outline(c, 1.1, WARM);
    c.restore();
  }
  // soot-dark opening with a hint of glow, under the cap
  ellipse(c, -1.2, -35.8, 3.8, 1.4);
  c.fillStyle = RP.fire0;
  c.fill();
  outline(c, 1, WARM);
  // struts
  c.strokeStyle = WARM;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(-4, -35.5);
  c.lineTo(-4.4, -38.4);
  c.moveTo(1.6, -35.5);
  c.lineTo(2, -38.6);
  c.stroke();
  // conical cap
  const cap = (): void => {
    c.beginPath();
    c.moveTo(-9.5, -37.6);
    c.quadraticCurveTo(-0.8, -36.4, 8.6, -38.6);
    c.lineTo(0.6, -43.4);
    c.closePath();
  };
  cap();
  c.fillStyle = linear(c, -9, -40, 9, -38, [
    [0, RP.iron3],
    [0.4, RP.iron2],
    [1, RP.iron0],
  ]);
  c.fill();
  outline(c, 1.4, WARM);
  snowCap(c, [[-8.6, -38.4], [-5.2, -40.4], [-1.6, -42.6], [0.8, -43.6]], [0, 1.8, 1.6, 0], cap, 1.1);
}

function wainLantern(c: Ctx): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  glow(c, 0, 13, 7, RP.fire2, 0.5);
  c.restore();
  // hook ring and bail
  c.strokeStyle = WARM;
  c.lineWidth = 1.3;
  circle(c, 0, 1.8, 1.4);
  c.stroke();
  c.beginPath();
  c.moveTo(-4.4, 7.2);
  c.quadraticCurveTo(-4, 3.2, 0, 3.2);
  c.quadraticCurveTo(4, 3.2, 4.4, 7.2);
  c.stroke();
  // top cap
  poly(c, [-5.2, 8, 5.2, 8, 3, 5, -3, 5]);
  c.fillStyle = linear(c, -5, 0, 5, 0, [
    [0, RP.iron3],
    [1, RP.iron1],
  ]);
  c.fill();
  outline(c, 1.2, WARM);
  // glass
  const glass = (): void => roundRect(c, -4.4, 8, 8.8, 10, 1.4);
  glass();
  c.fillStyle = radial(c, 0, 13.5, 0.5, 7, [
    [0, RP.fire3],
    [0.4, RP.fire2],
    [1, RP.fire1],
  ]);
  c.fill();
  // flame
  c.beginPath();
  c.moveTo(0, 9.6);
  c.bezierCurveTo(2, 12, 2, 15, 0, 16.2);
  c.bezierCurveTo(-2, 15, -2, 12, 0, 9.6);
  c.fillStyle = '#ffffff';
  c.fill();
  // cage bars
  c.strokeStyle = withAlpha(RP.iron1, 0.9);
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(-1.6, 8);
  c.lineTo(-1.6, 18);
  c.moveTo(2, 8);
  c.lineTo(2, 18);
  c.stroke();
  glass();
  outline(c, 1.2, WARM);
  c.fillStyle = withAlpha('#ffffff', 0.75);
  c.fillRect(-3.4, 9.2, 0.9, 5);
  // base
  poly(c, [-5.4, 18, 5.4, 18, 3.8, 21, -3.8, 21]);
  c.fillStyle = RP.iron2;
  c.fill();
  outline(c, 1.2, WARM);
  circle(c, 0, 22.3, 1.1);
  c.fillStyle = RP.brass;
  c.fill();
  outline(c, 0.9, WARM);
}

function wainGlow(c: Ctx): void {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 48);
  g.addColorStop(0, withAlpha(RP.fire3, 0.9));
  g.addColorStop(0.18, withAlpha(RP.fire2, 0.6));
  g.addColorStop(0.5, withAlpha(RP.fire1, 0.25));
  g.addColorStop(1, withAlpha(RP.fire1, 0));
  c.fillStyle = g;
  c.fillRect(-48, -48, 96, 96);
}

function wainFire(tongues: Tongue[]) {
  return (c: Ctx): void => flames(c, -4, tongues);
}

function wainShadow(c: Ctx): void {
  c.save();
  c.scale(1, 0.4);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 55);
  g.addColorStop(0, withAlpha(RP.ice0, 0.35));
  g.addColorStop(0.6, withAlpha(RP.ice0, 0.22));
  g.addColorStop(1, withAlpha(RP.ice0, 0));
  c.fillStyle = g;
  circle(c, 0, 0, 55);
  c.fill();
  c.restore();
}

// ================================================================= exports

export const RIME_WORLD_SPRITES: Record<string, SpriteDef> = {
  pine_a: { w: 78, h: 130, ax: 0.5, ay: 0.92, shadow: 22, draw: pine(PINE_A, -14, 11) },
  pine_b: { w: 72, h: 132, ax: 0.5, ay: 0.92, shadow: 20, draw: pine(PINE_B, -100, 12, 2) },
  pine_small: { w: 44, h: 64, ax: 0.5, ay: 0.92, shadow: 12, draw: pine(PINE_SMALL, -8, 13) },
  rock_a: { w: 64, h: 46, ax: 0.5, ay: 0.92, shadow: 20, draw: ROCK_A },
  rock_b: { w: 66, h: 40, ax: 0.5, ay: 0.9, shadow: 20, draw: ROCK_B },
  rock_big: { w: 132, h: 114, ax: 0.5, ay: 0.92, shadow: 40, draw: ROCK_BIG },
  drift_a: {
    w: 96,
    h: 40,
    ax: 0.5,
    ay: 0.5,
    draw: drift(
      [
        [-14, 0, 30, 11],
        [14, 1, 26, 9],
      ],
      [
        [-40, 2],
        [-24, -9],
        [-2, -8],
        [18, -6],
        [36, 2],
      ],
    ),
  },
  drift_b: {
    w: 96,
    h: 40,
    ax: 0.5,
    ay: 0.5,
    draw: drift(
      [
        [-22, 2, 20, 9],
        [2, -2, 22, 10],
        [26, 3, 16, 7],
      ],
      [
        [-38, 4],
        [-22, -6],
        [-8, -4],
        [4, -11],
        [22, -4],
        [38, 4],
      ],
    ),
  },
  rut_a: { w: 120, h: 60, ax: 0.5, ay: 0.5, draw: rutA },
  rut_b: { w: 120, h: 60, ax: 0.5, ay: 0.5, draw: rutB },
  tuft_a: { w: 26, h: 22, ax: 0.5, ay: 0.92, draw: tuft },
  cairn_a: {
    w: 40,
    h: 58,
    ax: 0.5,
    ay: 0.92,
    shadow: 12,
    draw: cairn(
      [
        [0, -5, 15, 6.5, 0.02],
        [1, -15.5, 12, 5.5, -0.06],
        [-0.5, -25, 9.5, 5, 0.05],
        [1, -33.5, 7, 4.5, -0.08],
        [0.5, -41.5, 4.6, 4.2, 0.1],
      ],
      [0.4, 0.35, 0.45, 0.5, 0.95],
    ),
  },
  cairn_b: {
    w: 42,
    h: 58,
    ax: 0.5,
    ay: 0.92,
    shadow: 12,
    draw: cairn(
      [
        [-1, -5, 14, 6.5, -0.05],
        [1.5, -15.5, 11.5, 5.5, 0.12],
        [4, -25, 8.5, 5, -0.1],
        [5.5, -33.5, 7.5, 4.2, 0.2],
        [6, -41, 5.5, 3.8, -0.15],
        [5.5, -47.5, 3.6, 3.4, 0.1],
      ],
      [0.35, 0.4, 0.3, 0.45, 0.4, 0.95],
      (c) => {
        // a fallen stone at the foot
        const s: Stone = [-14, 0, 5, 3, 0.3];
        stoneShape(c, s);
        c.fillStyle = linear(c, -19, -3, -9, 3, [
          [0, RP.slate3],
          [1, RP.slate1],
        ]);
        c.fill();
        outline(c, 1.4);
        c.fillStyle = RP.snow0;
        ellipse(c, -15, -2, 3, 1.2, 0.3);
        c.fill();
      },
    ),
  },
  waystone: { w: 60, h: 112, ax: 0.5, ay: 0.92, shadow: 20, draw: waystone(false) },
  waystone_lit: { w: 60, h: 112, ax: 0.5, ay: 0.92, shadow: 20, draw: waystone(true) },
  coal_cache: { w: 60, h: 42, ax: 0.5, ay: 0.9, shadow: 18, draw: coalCache },
  coal_lump: { w: 18, h: 16, ax: 0.5, ay: 0.5, draw: coalLump },
  ice_cache: { w: 54, h: 58, ax: 0.5, ay: 0.9, shadow: 18, draw: iceCache },
  ice_cache_open: { w: 54, h: 46, ax: 0.5, ay: 0.88, shadow: 14, draw: iceCacheOpen },
  ice_patch: { w: 128, h: 96, ax: 0.5, ay: 0.5, draw: icePatch },
  hail_patch: { w: 150, h: 150, ax: 0.5, ay: 0.5, draw: hailPatch },
  hailstone: { w: 26, h: 30, ax: 0.5, ay: 0.5, draw: hailstone },
  brazier_off: { w: 60, h: 112, ax: 0.5, ay: 0.92, shadow: 18, draw: brazier(false) },
  brazier_lit: { w: 60, h: 112, ax: 0.5, ay: 0.92, shadow: 18, draw: brazier(true) },
  ice_pillar: { w: 34, h: 62, ax: 0.5, ay: 0.92, shadow: 12, draw: icePillar },
  boulder: { w: 58, h: 54, ax: 0.5, ay: 0.92, shadow: 22, draw: boulder },
  snow_puff: { w: 24, h: 24, ax: 0.5, ay: 0.5, draw: snowPuff },
  snowflake: { w: 8, h: 8, ax: 0.5, ay: 0.5, draw: snowflake },
  steam: { w: 40, h: 40, ax: 0.5, ay: 0.5, draw: steam },
  warm_glow: { w: 256, h: 256, ax: 0.5, ay: 0.5, draw: warmGlow },

  wain_body: { w: 78, h: 72, ax: 0.5, ay: 1.0, draw: wainBody },
  wain_leg: { w: 16, h: 32, ax: 0.5, ay: 0.08, draw: wainLeg },
  wain_chimney: { w: 20, h: 44, ax: 0.5, ay: 1.0, draw: wainChimney },
  wain_lantern: { w: 14, h: 24, ax: 0.5, ay: 0.0, draw: wainLantern },
  wain_glow: { w: 96, h: 96, ax: 0.5, ay: 0.5, draw: wainGlow },
  wain_fire_a: {
    w: 30,
    h: 38,
    ax: 0.5,
    ay: 1.0,
    draw: wainFire([
      [-6, 9, 18, -2, 1],
      [6, 9, 22, 3, -1],
      [0, 13, 32, 1, 2],
    ]),
  },
  wain_fire_b: {
    w: 30,
    h: 38,
    ax: 0.5,
    ay: 1.0,
    draw: wainFire([
      [-6.5, 10, 24, -4, 2],
      [5.5, 9, 16, 2, -1],
      [0, 12.5, 29, -3, -2],
    ]),
  },
  wain_fire_c: {
    w: 30,
    h: 38,
    ax: 0.5,
    ay: 1.0,
    draw: wainFire([
      [-5.5, 9, 15, -1, 1],
      [6, 10, 25, 4, 1],
      [0.5, 13, 30, 4, -2],
    ]),
  },
  wain_shadow: { w: 110, h: 44, ax: 0.5, ay: 0.5, draw: wainShadow },
};

// ============================================================ ground & fog

/** Seamless repeating snow ground, size x size px. */
export function drawSnowTile(size = 1024): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  const rnd = seeded(29);
  const k = size / 1024;
  c.fillStyle = RP.snow1;
  c.fillRect(0, 0, size, size);
  const wrap = (fn: (ox: number, oy: number) => void): void => {
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) fn(ox, oy);
  };
  // broad soft patches: sunlit swells and shaded hollows
  for (let i = 0; i < 24; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = (70 + rnd() * 120) * k;
    const lit = rnd() < 0.55;
    const col = lit ? RP.snow0 : RP.snow3;
    const a = lit ? 0.55 : 0.22;
    wrap((ox, oy) => {
      const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, withAlpha(col, a));
      g.addColorStop(1, withAlpha(col, 0));
      c.fillStyle = g;
      c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    });
  }
  // wind ripples: long gentle curves, a blue lee shadow under a bright lip
  c.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const len = (90 + rnd() * 170) * k;
    const amp = (4 + rnd() * 7) * k;
    const tilt = -0.18 + rnd() * 0.2;
    const a = 0.16 + rnd() * 0.14;
    const ripple = (ox: number, oy: number, dy: number): void => {
      c.beginPath();
      const n = 12;
      for (let j = 0; j <= n; j++) {
        const t = j / n;
        const px = x + ox + (t - 0.5) * len;
        const py = y + oy + dy + Math.sin(t * Math.PI * 1.6 + i) * amp + (t - 0.5) * len * tilt;
        if (j === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
    };
    wrap((ox, oy) => {
      if (x + ox + len < -20 || x + ox - len > size + 20 || y + oy < -80 * k - len * 0.3 || y + oy > size + 80 * k + len * 0.3) return;
      ripple(ox, oy, 0);
      c.strokeStyle = withAlpha(RP.snow3, a);
      c.lineWidth = 7 * k;
      c.stroke();
      ripple(ox, oy, 1.5 * k);
      c.strokeStyle = withAlpha(RP.snow3, a * 1.2);
      c.lineWidth = 2.6 * k;
      c.stroke();
      ripple(ox, oy, -3.4 * k);
      c.strokeStyle = withAlpha(RP.snow0, 0.8);
      c.lineWidth = 2 * k;
      c.stroke();
    });
  }
  // tiny shaded dimples (grain), very faint
  for (let i = 0; i < 260; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = (1.2 + rnd() * 2.2) * k;
    const a = 0.12 + rnd() * 0.12;
    wrap((ox, oy) => {
      if (x + ox < -10 || x + ox > size + 10 || y + oy < -10 || y + oy > size + 10) return;
      c.fillStyle = withAlpha(RP.snow3, a);
      ellipse(c, x + ox + r * 0.4, y + oy + r * 0.4, r, r * 0.6);
      c.fill();
      c.fillStyle = withAlpha(RP.snow0, 0.7);
      ellipse(c, x + ox, y + oy, r * 0.8, r * 0.5);
      c.fill();
    });
  }
  // sparse sparkles
  for (let i = 0; i < 90; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const big = rnd() < 0.18;
    const r = (big ? 2.2 : 1.1 + rnd() * 0.6) * k;
    wrap((ox, oy) => {
      if (x + ox < -10 || x + ox > size + 10 || y + oy < -10 || y + oy > size + 10) return;
      c.fillStyle = withAlpha('#ffffff', 0.95);
      circle(c, x + ox, y + oy, r);
      c.fill();
      if (big) {
        c.strokeStyle = withAlpha('#ffffff', 0.8);
        c.lineWidth = 0.9 * k;
        c.beginPath();
        c.moveTo(x + ox - 5 * k, y + oy);
        c.lineTo(x + ox + 5 * k, y + oy);
        c.moveTo(x + ox, y + oy - 5 * k);
        c.lineTo(x + ox, y + oy + 5 * k);
        c.stroke();
      }
    });
  }
  return cv;
}

/** Cold white fog at the edges of the view; clear in the middle. */
export function drawRimeVignette(size = 256): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  const h = size / 2;
  const R = h * Math.SQRT2;
  const g = c.createRadialGradient(h, h, 0, h, h, R);
  g.addColorStop(0, withAlpha(RP.fog, 0));
  g.addColorStop(0.32, withAlpha(RP.fog, 0));
  g.addColorStop(0.5, withAlpha(RP.fog, 0.12));
  g.addColorStop(0.71, withAlpha(RP.fog, 0.5));
  g.addColorStop(0.86, withAlpha(RP.fog, 0.72));
  g.addColorStop(1, withAlpha(RP.fog, 0.85));
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return cv;
}

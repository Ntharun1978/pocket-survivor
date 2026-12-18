/**
 * The Rimepass's two great foes, drawn in the house style of enemies.ts
 * (thick dark outline, facets lit from the upper-left, navy core seen through
 * clear ice) and with the stone of world.ts.
 *
 *  - The Tarnmother: pike, salamander and lake ice, only ever seen breaching
 *    through a hole in the frozen tarn. Every surfaced frame is anchored at the
 *    waterline; she faces right.
 *  - Auld Cairn: a wayside cairn grown into a giant of slate and frost, a cold
 *    core (or a stolen fire) burning in its hollow chest. Faces right.
 *
 * Auld Cairn's sprites are named `auld_*`: `cairn_a` / `cairn_b` are already
 * the wayside cairn props of world.ts.
 */
import type { SpriteDef } from '../../../art/atlas';
import { circle, ellipse, glow, linear, radial, seeded, TAU, withAlpha, type Ctx } from '../../../art/draw';
import { RP } from './palette';

const OUT = RP.out;

type Pt = [number, number];
type Map = (p: Pt) => Pt;

/** Light comes from the upper-left. */
const LX = -0.6;
const LY = -0.8;

// ================================================================ helpers

function outline(c: Ctx, w = 1.6, col = OUT): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}

function path(c: Ctx, pts: Pt[]): void {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
}

function line(c: Ctx, pts: Pt[]): void {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
}

/** Closed polygon with rounded corners (weathered stone). */
function roundPath(c: Ctx, pts: Pt[], r: number): void {
  const n = pts.length;
  c.beginPath();
  const m0 = lerp(pts[n - 1], pts[0], 0.5);
  c.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    c.arcTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, r);
  }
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
function blobPts(rx: number, ry: number, n: number, seed: number, jag = 0.16, cx = 0, cy = 0, a0 = 0): Pt[] {
  const rnd = seeded(seed);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU;
    const k = 1 - jag / 2 + rnd() * jag;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return pts;
}

function clipped(c: Ctx, p: () => void, fn: () => void): void {
  c.save();
  p();
  c.clip();
  fn();
  c.restore();
}

function bbox(pts: Pt[]): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}

function centroid(pts: Pt[]): Pt {
  let x = 0;
  let y = 0;
  for (const p of pts) {
    x += p[0];
    y += p[1];
  }
  return [x / pts.length, y / pts.length];
}

function lerp(a: Pt, b: Pt, t: number): Pt {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Local frame: rotate by a (radians), scale by s, then move to (ox, oy). */
function xf(ox: number, oy: number, a: number, s = 1, sy = s): Map {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  return ([x, y]) => [ox + (x * s * ca - y * sy * sa), oy + (x * s * sa + y * sy * ca)];
}

function qpt(p0: Pt, p1: Pt, p2: Pt, t: number): Pt {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
}

/** Points along a smooth curve through the midpoints of a control polyline. */
function sample(pts: Pt[], per = 8): Pt[] {
  if (pts.length === 2) {
    const out: Pt[] = [];
    for (let k = 0; k <= per; k++) out.push(lerp(pts[0], pts[1], k / per));
    return out;
  }
  const out: Pt[] = [pts[0]];
  let start = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const ctrl = pts[i];
    const nx = pts[i + 1];
    const end: Pt = i === pts.length - 2 ? nx : [(ctrl[0] + nx[0]) / 2, (ctrl[1] + nx[1]) / 2];
    for (let k = 1; k <= per; k++) out.push(qpt(start, ctrl, end, k / per));
    start = end;
  }
  return out;
}

/** Clean context: every sprite runs inside save/restore. */
function wrap(fn: (c: Ctx) => void): (c: Ctx) => void {
  return (c: Ctx) => {
    c.save();
    c.lineJoin = 'miter';
    c.miterLimit = 3;
    fn(c);
    c.restore();
  };
}

/** Additive glow. */
function addGlow(c: Ctx, x: number, y: number, r: number, col: string, a: number): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  glow(c, x, y, r, col, a);
  c.restore();
}

// ------------------------------------------------------------------ ice

/** The colours of a body of ice: the living Rime, or a frosted statue. */
interface IcePal {
  i0: string;
  i1: string;
  i2: string;
  i3: string;
  rim: string;
}

const ICE: IcePal = { i0: RP.ice0, i1: RP.ice1, i2: RP.ice2, i3: RP.ice3, rim: RP.iceRim };
const FROST: IcePal = { i0: '#6f819d', i1: '#a7b8cc', i2: '#d3deea', i3: '#eef4fa', rim: '#ffffff' };

function iceGrad(c: Ctx, y0: number, y1: number, k: IcePal, dark = false): CanvasGradient {
  return dark
    ? linear(c, 0, y0, 0, y1, [
        [0, k.i2],
        [0.45, k.i1],
        [1, k.i0],
      ])
    : linear(c, 0, y0, 0, y1, [
        [0, k.i3],
        [0.5, k.i2],
        [1, k.i1],
      ]);
}

/** Inner rim-light along the upper-left edge of a path. */
function innerRim(c: Ctx, p: () => void, d = 1.1, w = 1.5, col: string = RP.iceRim): void {
  c.save();
  p();
  c.clip();
  c.translate(d, d * 1.1);
  p();
  c.strokeStyle = col;
  c.lineWidth = w;
  c.stroke();
  c.restore();
}

interface GemOpts {
  apex?: Pt;
  dark?: boolean;
  core?: number;
  coreAt?: Pt;
  coreK?: number;
  lw?: number;
  rim?: boolean;
  fill?: string | CanvasGradient;
  facet?: number;
  lines?: boolean;
  k?: IcePal;
}

/** Facet shading of a polygon toward an apex, lit from the upper-left. */
function facets(c: Ctx, pts: Pt[], apex: Pt, ce: Pt, lit: string, shade: string, fk: number, la = 0.38, sa = 0.3): void {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    let nx = q[1] - p[1];
    let ny = -(q[0] - p[0]);
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    const mx = (p[0] + q[0]) / 2 - ce[0];
    const my = (p[1] + q[1]) / 2 - ce[1];
    if (nx * mx + ny * my < 0) {
      nx = -nx;
      ny = -ny;
    }
    const d = nx * LX + ny * LY;
    c.beginPath();
    c.moveTo(apex[0], apex[1]);
    c.lineTo(p[0], p[1]);
    c.lineTo(q[0], q[1]);
    c.closePath();
    c.fillStyle = d > 0 ? withAlpha(lit, la * d * fk) : withAlpha(shade, sa * -d * fk);
    c.fill();
  }
}

/** A faceted ice body (as enemies.ts): gradient, navy core, lit facets, rim, outline. */
function gem(c: Ctx, pts: Pt[], o: GemOpts = {}): void {
  const k = o.k ?? ICE;
  const b = bbox(pts);
  const ce = centroid(pts);
  const apex: Pt = o.apex ?? [ce[0] - (b.x1 - b.x0) * 0.08, ce[1] - (b.y1 - b.y0) * 0.1];
  path(c, pts);
  c.fillStyle = o.fill ?? iceGrad(c, b.y0, b.y1, k, o.dark);
  c.fill();
  c.save();
  path(c, pts);
  c.clip();
  if (o.core) {
    const kk = o.coreK ?? 0.5;
    const at = o.coreAt ?? [ce[0] + (b.x1 - b.x0) * 0.04, ce[1] + (b.y1 - b.y0) * 0.08];
    const r = Math.max(b.x1 - b.x0, b.y1 - b.y0) * kk * 0.62;
    c.fillStyle = radial(c, at[0], at[1], 0, r, [
      [0, withAlpha(k.i0, o.core)],
      [0.55, withAlpha(k.i0, o.core * 0.75)],
      [1, withAlpha(k.i0, 0)],
    ]);
    c.fillRect(b.x0 - 2, b.y0 - 2, b.x1 - b.x0 + 4, b.y1 - b.y0 + 4);
    const inner = pts.map((p) => lerp(at, p, kk * 0.75));
    path(c, inner);
    c.fillStyle = withAlpha(k.i0, o.core * 0.55);
    c.fill();
  }
  const fk = o.facet ?? 1;
  facets(c, pts, apex, ce, k.rim, k.i0, fk);
  if (o.lines !== false) {
    c.strokeStyle = withAlpha(k.rim, 0.3 * fk);
    c.lineWidth = 0.55;
    c.beginPath();
    for (const p of pts) {
      c.moveTo(apex[0], apex[1]);
      c.lineTo(p[0], p[1]);
    }
    c.stroke();
  }
  c.restore();
  if (o.rim !== false) innerRim(c, () => path(c, pts), 1, 1.4, k.rim);
  path(c, pts);
  outline(c, o.lw ?? 1.6);
}

/** Polygon of a tapered limb along a polyline. */
function limbPoly(pts: Pt[], w0: number, w1: number): { poly: Pt[]; left: Pt[]; right: Pt[] } {
  const n = pts.length;
  const lens: number[] = [0];
  for (let i = 1; i < n; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = lens[n - 1] || 1;
  const left: Pt[] = [];
  const right: Pt[] = [];
  const dir = (a: Pt, b: Pt): Pt => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l];
  };
  for (let j = 0; j < n; j++) {
    let t: Pt;
    let miter = 1;
    if (j === 0) t = dir(pts[0], pts[1]);
    else if (j === n - 1) t = dir(pts[n - 2], pts[n - 1]);
    else {
      const a = dir(pts[j - 1], pts[j]);
      const b = dir(pts[j], pts[j + 1]);
      t = dir([0, 0], [a[0] + b[0], a[1] + b[1]]);
      miter = Math.min(1.5, 1 / Math.max(0.3, a[0] * t[0] + a[1] * t[1]));
    }
    const w = ((w0 + (w1 - w0) * (lens[j] / total)) / 2) * miter;
    left.push([pts[j][0] - t[1] * w, pts[j][1] + t[0] * w]);
    right.push([pts[j][0] + t[1] * w, pts[j][1] - t[0] * w]);
  }
  return { poly: [...left, ...[...right].reverse()], left, right };
}

/** An angular two-plane bevelled ice limb. */
function limb(c: Ctx, pts: Pt[], w0: number, w1: number, k: IcePal, dark = false, lw = 1.5): void {
  const { poly, left, right } = limbPoly(pts, w0, w1);
  const b = bbox(poly);
  path(c, poly);
  c.fillStyle = iceGrad(c, b.y0 - 2, b.y1 + 2, k, dark);
  c.fill();
  const t0 = pts[0];
  const t1 = pts[pts.length - 1];
  const nx = -(t1[1] - t0[1]);
  const ny = t1[0] - t0[0];
  const leftLit = nx * LX + ny * LY > 0;
  c.save();
  path(c, poly);
  c.clip();
  const half = (side: Pt[], col: string) => {
    c.beginPath();
    c.moveTo(side[0][0], side[0][1]);
    for (let i = 1; i < side.length; i++) c.lineTo(side[i][0], side[i][1]);
    for (let i = pts.length - 1; i >= 0; i--) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
    c.fillStyle = col;
    c.fill();
  };
  half(leftLit ? left : right, withAlpha(k.rim, dark ? 0.18 : 0.38));
  half(leftLit ? right : left, withAlpha(k.i0, dark ? 0.25 : 0.2));
  c.restore();
  path(c, poly);
  outline(c, lw);
}

/** A sharp icicle with its base centred on (x,y), pointing along angle a. */
function shard(c: Ctx, x: number, y: number, a: number, len: number, base: number, k: IcePal = ICE, dark = false, lw = 1.2): void {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const tx = x + dx * len;
  const ty = y + dy * len;
  const l: Pt = [x - dy * base, y + dx * base];
  const r: Pt = [x + dy * base, y - dx * base];
  const lLit = -dy * LX + dx * LY > 0;
  const lit = dark ? k.i2 : k.i3;
  const shade = dark ? k.i0 : k.i1;
  c.beginPath();
  c.moveTo(l[0], l[1]);
  c.lineTo(tx, ty);
  c.lineTo(x, y);
  c.closePath();
  c.fillStyle = lLit ? lit : shade;
  c.fill();
  c.beginPath();
  c.moveTo(r[0], r[1]);
  c.lineTo(tx, ty);
  c.lineTo(x, y);
  c.closePath();
  c.fillStyle = lLit ? shade : lit;
  c.fill();
  c.beginPath();
  c.moveTo(l[0], l[1]);
  c.lineTo(tx, ty);
  c.lineTo(r[0], r[1]);
  outline(c, lw);
}

/** A small six-pointed sparkle of frost. */
function sparkle(c: Ctx, x: number, y: number, r: number, col: string = RP.iceRim, a = 1): void {
  c.strokeStyle = withAlpha(col, a);
  c.lineWidth = Math.max(0.5, r * 0.32);
  c.beginPath();
  for (let i = 0; i < 3; i++) {
    const an = (i * Math.PI) / 3 + Math.PI / 2;
    c.moveTo(x - Math.cos(an) * r, y - Math.sin(an) * r);
    c.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r);
  }
  c.stroke();
}

/** A tiny outlined crystal mote that shows on snow. */
function mote(c: Ctx, x: number, y: number, r: number, a = 0, col: string = RP.ice3): void {
  const pts: Pt[] = [];
  for (let i = 0; i < 4; i++) {
    const an = a + (i * Math.PI) / 2;
    const rr = i % 2 === 0 ? r * 1.35 : r * 0.8;
    pts.push([x + Math.cos(an) * rr, y + Math.sin(an) * rr]);
  }
  path(c, pts);
  c.fillStyle = col;
  c.fill();
  outline(c, 0.9);
}

/** A water droplet: dark lake water with a white glint and outline. */
function drop(c: Ctx, x: number, y: number, r: number, a: number): void {
  // teardrop with the tail trailing opposite to its flight
  const tx = x - Math.cos(a) * r * 2.4;
  const ty = y - Math.sin(a) * r * 2.4;
  c.beginPath();
  c.arc(x, y, r, a - Math.PI / 2, a + Math.PI / 2);
  c.lineTo(tx, ty);
  c.closePath();
  c.fillStyle = RP.glare1;
  c.fill();
  outline(c, 0.9);
  c.fillStyle = RP.iceRim;
  circle(c, x - r * 0.3, y - r * 0.35, r * 0.38);
  c.fill();
}

/** A cartoon column of water: stacked lobes rising along angle a, a drop at the top. */
function splashColumn(c: Ctx, x: number, y: number, a: number, h: number, r: number): void {
  const lobes: [number, number, number][] = [];
  const n = 4;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    lobes.push([x + Math.cos(a) * h * t, y + Math.sin(a) * h * t, r * (1 - t * 0.6)]);
  }
  c.fillStyle = OUT;
  for (const [lx, ly, lr] of lobes) {
    circle(c, lx, ly, lr + 1.2);
    c.fill();
  }
  for (const [lx, ly, lr] of lobes) {
    c.fillStyle = RP.ice1;
    circle(c, lx, ly, lr);
    c.fill();
  }
  for (const [lx, ly, lr] of lobes) {
    c.fillStyle = RP.ice3;
    circle(c, lx - lr * 0.25, ly - lr * 0.25, lr * 0.62);
    c.fill();
    c.fillStyle = '#ffffff';
    circle(c, lx - lr * 0.4, ly - lr * 0.4, lr * 0.25);
    c.fill();
  }
  drop(c, x + Math.cos(a) * (h + r * 1.2), y + Math.sin(a) * (h + r * 1.2), Math.max(1.1, r * 0.3), a);
}

/** A lumpy band of white foam (water churned to froth). */
function foam(c: Ctx, x: number, y: number, rx: number, ry: number, seed: number, col: string = RP.snow0): void {
  const n = Math.max(8, Math.round(rx / 2.2)) * 2;
  const pts = blobPts(rx, ry, n, seed, 0.55, x, y).map(([px, py]) => [px, py < y ? py - (seededBump(px) * ry) / 2 : py] as Pt);
  smoothRing(c, pts);
  c.fillStyle = RP.ice2;
  c.fill();
  outline(c, 1.2);
  smoothRing(c, pts.map(([px, py]) => [x + (px - x) * 0.86, y - 0.8 + (py - y) * 0.7] as Pt));
  c.fillStyle = col;
  c.fill();
}

function seededBump(x: number): number {
  return 0.5 + 0.5 * Math.sin(x * 1.7);
}

// ------------------------------------------------------------- snow cap

function capPath(c: Ctx, top: Pt[], depth: number[], dy = 0): void {
  const n = top.length;
  c.beginPath();
  c.moveTo(top[0][0], top[0][1] + dy);
  for (let i = 1; i < n; i++) {
    const p = top[i - 1];
    const q = top[i];
    c.quadraticCurveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 1.2 + dy, q[0], q[1] + dy);
  }
  for (let i = n - 1; i > 0; i--) {
    const p = top[i];
    const q = top[i - 1];
    const py = p[1] + depth[i] + dy;
    const qy = q[1] + depth[i - 1] + dy;
    const sag = Math.min(2.6, 0.9 + (depth[i] + depth[i - 1]) * 0.18);
    c.quadraticCurveTo((p[0] + q[0]) / 2, (py + qy) / 2 + sag, q[0], qy);
  }
  c.closePath();
}

/** A lumpy snow cap (as world.ts): snow0 over a snow3 underside clipped to the body. */
function snowCap(c: Ctx, top: Pt[], depth: number[], body?: () => void, w = 1.3): void {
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
  c.fillStyle = RP.snow0;
  c.fill();
  outline(c, w);
  clipped(
    c,
    () => capPath(c, top, depth),
    () => {
      capPath(c, top, depth, -2);
      c.lineWidth = 2;
      c.strokeStyle = withAlpha(RP.snow3, 0.45);
      c.stroke();
    },
  );
}

// ================================================================ TARNMOTHER

interface TarnPal extends IcePal {
  skin0: string;
  skin1: string;
  eye0: string;
  eye1: string;
  eyeGlow: number;
  water0: string;
  water1: string;
  weed0: string;
  weed1: string;
  frozen: boolean;
}

const TARN: TarnPal = {
  ...ICE,
  skin0: '#0a1530',
  skin1: '#28507e',
  eye0: '#f6fcff',
  eye1: '#9fc0d6',
  eyeGlow: 0.55,
  water0: '#050b18',
  water1: RP.water,
  weed0: RP.pine0,
  weed1: RP.pine2,
  frozen: false,
};

const TARN_FROZEN: TarnPal = {
  ...FROST,
  skin0: '#8697b0',
  skin1: '#c3d0de',
  eye0: '#ffffff',
  eye1: '#c9d6e4',
  eyeGlow: 0,
  water0: '#9fb3cc',
  water1: '#dce7f2',
  weed0: '#8a9cae',
  weed1: '#cdd8e3',
  frozen: true,
};

interface TarnPose {
  /** trunk centreline from under the water up to the neck joint */
  spine: Pt[];
  w0: number;
  w1: number;
  /** head angle (0 = snout to the right, negative = up) */
  head: number;
  jaw: number;
  fan: number;
  gill: number;
  /** arms: shoulder, elbow, wrist; and the hand's angle */
  near: Pt[];
  far: Pt[];
  nearHand: number;
  farHand: number;
  nearLedge: boolean;
  farLedge: boolean;
  tail: Pt[] | null;
  /** 0 none, 1 drips, 2 the breach */
  spray: number;
  throat: boolean;
  pool: [number, number, number, number]; // cx, cy, rx, ry
}

function tarnPose(f: number): TarnPose {
  const base: TarnPose = {
    spine: [[-20, 12], [-23, -14], [-20, -42], [-12, -62], [-3, -74]],
    w0: 62,
    w1: 34,
    head: -0.1,
    jaw: 0.04,
    fan: 1,
    gill: 0,
    near: [[-2, -28], [20, -20], [35, -3]],
    far: [[-36, -30], [-49, -18], [-52, -3]],
    nearHand: 0.35,
    farHand: Math.PI - 0.35,
    nearLedge: true,
    farLedge: true,
    tail: null,
    spray: 1,
    throat: false,
    pool: [-10, 4, 56, 13],
  };
  if (f === 1) {
    // breathing in: higher, crown and gills flared
    return {
      ...base,
      spine: [[-20, 12], [-23, -16], [-20, -45], [-12, -65.5], [-3, -77.5]],
      w1: 36,
      head: -0.15,
      jaw: 0.1,
      fan: 1.28,
      gill: 1,
      near: [[-2, -31], [21, -22], [35, -3]],
      far: [[-36, -33], [-50, -20], [-52, -3]],
    };
  }
  if (f === 2) {
    // jaws wide, throat aglow
    return {
      ...base,
      spine: [[-20, 12], [-23, -14], [-19, -42], [-9, -61], [1, -71]],
      head: -0.2,
      jaw: 0.72,
      fan: 1.2,
      gill: 1,
      throat: true,
      near: [[1, -28], [22, -21], [36, -3]],
    };
  }
  if (f === 3) {
    // reared back and twisted; the tail lifts behind her
    return {
      ...base,
      spine: [[-12, 12], [-16, -14], [-20, -42], [-24, -62], [-24, -75]],
      w0: 58,
      head: -0.62,
      jaw: 0.3,
      fan: 1.35,
      gill: 1,
      near: [[-12, -32], [8, -36], [20, -50]],
      nearHand: -0.9,
      nearLedge: false,
      far: [[-42, -32], [-56, -20], [-60, -3]],
      tail: [[-56, 14], [-70, -6], [-78, -28], [-74, -50]],
      pool: [-26, 4, 66, 14],
    };
  }
  if (f === 4) {
    // the breach: straight up, jaws to the sky
    return {
      ...base,
      spine: [[-6, 14], [-9, -24], [-8, -56], [-4, -72], [-1, -78]],
      w0: 58,
      w1: 34,
      head: -1.42,
      jaw: 0.62,
      fan: 1.4,
      gill: 1,
      near: [[5, -36], [26, -46], [38, -62]],
      nearHand: -1.1,
      nearLedge: false,
      far: [[-20, -40], [-40, -50], [-48, -66]],
      farHand: -2.1,
      farLedge: false,
      spray: 2,
      throat: true,
      pool: [-6, 4, 60, 14],
    };
  }
  return base;
}

/** Head geometry in head-local coords (x along the snout, origin at the neck joint). */
const SKULL: Pt[] = [[-16, -3], [-13, -12], [-2, -18], [14, -19], [30, -15.5], [45, -10], [55, -5], [58, -1], [44, 0.5], [22, 2], [4, 4.5], [-10, 8]];
const JAW_HINGE: Pt = [-3, 5];
/** Lower jaw relative to its hinge: a pike's underbite, tip curling up past the snout. */
const JAW: Pt[] = [[0, -1.5], [22, -3], [46, -4.5], [62, -8], [63, -3.5], [52, 2.5], [32, 7.5], [12, 10], [-3, 7.5]];
/** The crown fan: base point and icicle angles relative to the head, lengths. */
const CROWN_BASE: Pt = [-8, -13];
const CROWN: [number, number, number][] = [
  [-1.68, 27, 3.2],
  [-2.0, 34, 3.6],
  [-2.32, 38, 3.8],
  [-2.64, 36, 3.6],
  [-2.95, 31, 3.3],
  [-3.25, 24, 2.9],
];

function tarnHead(c: Ctx, p: TarnPose, k: TarnPal, N: Pt): void {
  const H = xf(N[0], N[1], p.head);
  const J = xf(...H(JAW_HINGE), p.head + p.jaw);
  const ang = p.head;
  // ---- the crown fan of icicles (behind everything)
  {
    const cb = H(CROWN_BASE);
    const spread = (a: number) => -2.3 + (a + 2.3) * p.fan;
    const tips: Pt[] = CROWN.map(([a, l]) => {
      const aa = spread(a) + ang;
      return [cb[0] + Math.cos(aa) * l * 0.72, cb[1] + Math.sin(aa) * l * 0.72];
    });
    // the web between the spines
    path(c, [cb, ...tips]);
    c.fillStyle = withAlpha(k.i1, 0.55);
    c.fill();
    clipped(
      c,
      () => path(c, [cb, ...tips]),
      () => {
        c.fillStyle = radial(c, cb[0], cb[1], 2, 30, [
          [0, withAlpha(k.i0, 0.9)],
          [1, withAlpha(k.i2, 0.2)],
        ]);
        c.fillRect(cb[0] - 40, cb[1] - 40, 80, 80);
      },
    );
    path(c, [cb, ...tips]);
    outline(c, 1.1);
    for (const [a, l, b] of CROWN) {
      const aa = spread(a) + ang;
      shard(c, cb[0] + Math.cos(aa) * 3, cb[1] + Math.sin(aa) * 3, aa, l, b, k, false, 1.3);
    }
    // frozen lake-weed draped through the crown
    const weed = (pts: Pt[], w: number) => {
      const s = sample(pts.map(H), 6);
      const { poly } = limbPoly(s, w, 0.8);
      path(c, poly);
      c.fillStyle = linear(c, s[0][0], s[0][1], s[s.length - 1][0], s[s.length - 1][1], [
        [0, k.weed1],
        [1, k.weed0],
      ]);
      c.fill();
      outline(c, 1);
    };
    weed([[-6, -14], [-20, -14], [-26, -4], [-30, 8]], 4);
    weed([[-2, -16], [-12, -22], [-22, -18], [-32, -20]], 3.2);
  }
  // ---- mouth interior and lower jaw
  const lip: Pt[] = [H([2, 3.5]), H([22, 2]), H([44, 0.5]), H([57, -1])];
  const jawPts = JAW.map(J);
  const jawTop: Pt[] = [J([2, -1.5]), J([22, -3]), J([46, -4.5]), J([60, -7])];
  if (p.jaw > 0.15) {
    const mouth: Pt[] = [H([-4, 4]), ...lip, ...[...jawTop].reverse()];
    path(c, mouth);
    c.fillStyle = k.frozen ? k.i1 : '#071026';
    c.fill();
    if (p.throat && !k.frozen) {
      clipped(
        c,
        () => path(c, mouth),
        () => {
          const g = lerp(H([10, 4]), J([10, -2]), 0.5);
          c.fillStyle = radial(c, g[0], g[1], 1, 34, [
            [0, RP.iceRim],
            [0.3, RP.iceEye],
            [0.62, withAlpha(RP.ice2, 0.75)],
            [1, withAlpha(RP.ice1, 0)],
          ]);
          c.fillRect(g[0] - 60, g[1] - 60, 120, 120);
          // icicles forming on the tongue
          const t0 = J([18, -2]);
          const t1 = J([34, -3]);
          shard(c, t0[0], t0[1], ang - 0.6, 9, 1.8, k, false, 0.9);
          shard(c, t1[0], t1[1], ang - 0.35, 11, 2, k, false, 0.9);
        },
      );
    } else if (!k.frozen) {
      clipped(
        c,
        () => path(c, mouth),
        () => {
          const g = H([4, 6]);
          c.fillStyle = radial(c, g[0], g[1], 1, 22, [
            [0, withAlpha(RP.ice1, 0.8)],
            [1, withAlpha(RP.ice1, 0)],
          ]);
          c.fillRect(g[0] - 30, g[1] - 30, 60, 60);
        },
      );
    }
  }
  // lower teeth: needles standing up along the jaw
  for (let i = 0; i < 7; i++) {
    const t = 0.12 + i * 0.13;
    const q = lerp(jawTop[0], jawTop[3], t);
    const l = 3.5 + t * 4 + (i % 2) * 1.2;
    shard(c, q[0], q[1], ang + p.jaw - Math.PI / 2 - 0.15, l, 1, k, false, 0.8);
  }
  gem(c, jawPts, { k, fill: linear(c, jawPts[0][0], jawPts[0][1] - 4, jawPts[7][0], jawPts[7][1] + 4, [[0, k.i2], [0.5, k.i1], [1, k.skin0]]), lw: 1.6, facet: 0.8, apex: J([24, 2]) });
  clipped(
    c,
    () => path(c, jawPts),
    () => {
      // salamander throat folds
      c.strokeStyle = withAlpha(k.i0, 0.5);
      c.lineWidth = 0.8;
      for (let i = 0; i < 4; i++) {
        const a = J([8 + i * 10, 9]);
        const b = J([12 + i * 10, 2]);
        c.beginPath();
        c.moveTo(a[0], a[1]);
        c.lineTo(b[0], b[1]);
        c.stroke();
      }
    },
  );
  // ---- the skull
  const skull = SKULL.map(H);
  gem(c, skull, {
    k,
    fill: linear(c, ...H([10, -19]), ...H([10, 6]), [
      [0, k.skin1],
      [0.55, k.skin0],
      [1, k.skin0],
    ]),
    core: 0.5,
    coreAt: H([4, -2]),
    apex: H([14, -9]),
    lw: 1.8,
  });
  // armour plates of lake ice over the skull
  const plate = (pts: Pt[], core = 0.45) => gem(c, pts.map(H), { k, core, lw: 1.2, coreK: 0.45 });
  plate([[-12, -11], [-3, -17], [8, -17.5], [6, -10], [-4, -7]]);
  plate([[8, -17.5], [22, -17], [20, -11], [9, -9.5]]);
  plate([[22, -17], [36, -13.5], [46, -9], [34, -7.5], [21, -10.5]], 0.35);
  plate([[44, -8.5], [54, -4.5], [56, -1.5], [46, -1.5]], 0.3);
  // gill cover with flaring frills
  {
    const gc: Pt[] = [[-14, -4], [-6, -8], [2, -4], [3, 4], [-4, 8], [-12, 7]];
    for (let i = 0; i < 4; i++) {
      const o = H([-13 + i * 1.2, -3 + i * 3.2]);
      const a = ang + Math.PI - 0.15 + i * 0.32 - p.gill * (0.25 - i * 0.12);
      shard(c, o[0], o[1], a, 10 + p.gill * 5 - i, 2.4, k, true, 1);
    }
    gem(c, gc.map(H), { k, core: 0.4, lw: 1.3, dark: true });
    c.strokeStyle = withAlpha(k.rim, 0.55);
    c.lineWidth = 0.8;
    line(c, [H([-4, -5]), H([-1, 1]), H([-5, 6])]);
    c.stroke();
  }
  // lip line and nostril
  line(c, [H([4, 4]), H([22, 2]), H([44, 0.6]), H([56, -1])]);
  outline(c, 1.2);
  {
    const n = H([50, -5]);
    c.fillStyle = k.i0;
    ellipse(c, n[0], n[1], 1.6, 0.9, ang);
    c.fill();
  }
  // upper needle teeth hanging over the jaw
  if (p.jaw > 0.15) {
    for (let i = 0; i < 7; i++) {
      const t = 0.1 + i * 0.13;
      const q = lerp(lip[0], lip[3], t);
      shard(c, q[0], q[1], ang + Math.PI / 2 + 0.12, 4 + t * 4 + (i % 2), 1, k, false, 0.8);
    }
  } else {
    for (const x of [14, 26, 38, 49]) {
      const q = H([x, 1.5]);
      shard(c, q[0], q[1], ang + Math.PI / 2 + 0.1, 4.5, 1, k, false, 0.8);
    }
  }
  // ---- the eye: pale, milky, blind-looking, under a heavy plate brow
  {
    const e = H([25, -9]);
    if (k.eyeGlow > 0) glow(c, e[0], e[1], 14, RP.ice2, k.eyeGlow);
    c.fillStyle = k.i0;
    ellipse(c, e[0], e[1], 6.6, 5.4, ang);
    c.fill();
    c.fillStyle = radial(c, e[0] - 1.5, e[1] - 1.5, 0, 7, [
      [0, k.eye0],
      [0.6, k.eye0],
      [1, k.eye1],
    ]);
    ellipse(c, e[0], e[1], 5.2, 4.2, ang);
    c.fill();
    // the clouded film where a pupil should be
    c.strokeStyle = withAlpha(k.eye1, 0.9);
    c.lineWidth = 0.7;
    ellipse(c, e[0] + 0.6, e[1] + 0.4, 2.5, 2.1, ang);
    c.stroke();
    c.fillStyle = withAlpha(k.eye1, 0.35);
    c.fill();
    c.fillStyle = '#ffffff';
    circle(c, e[0] - 2, e[1] - 1.6, 1.1);
    c.fill();
    ellipse(c, e[0], e[1], 5.8, 4.8, ang);
    outline(c, 1.1);
    // brow plate
    const brow: Pt[] = [H([16, -13]), H([24, -16.5]), H([34, -13.5]), H([32, -11]), H([24, -13]), H([17, -10.5])];
    path(c, brow);
    c.fillStyle = k.i1;
    c.fill();
    outline(c, 1.2);
  }
  // scratches and cracks in the old plates
  c.strokeStyle = withAlpha(k.rim, 0.6);
  c.lineWidth = 0.6;
  line(c, [H([30, -13]), H([36, -10]), H([40, -11])]);
  c.stroke();
  line(c, [H([2, -15]), H([5, -12])]);
  c.stroke();
}

/** A webbed forefoot: four spread, clawed fingers joined by an ice membrane. */
function tarnHand(c: Ctx, w: Pt, a: number, k: TarnPal, dark: boolean): void {
  const spread = [-0.62, -0.2, 0.22, 0.62];
  const tips: Pt[] = [];
  const mids: Pt[] = [];
  for (let i = 0; i < 4; i++) {
    const aa = a + spread[i];
    const l = 12 - Math.abs(i - 1.5) * 1.6;
    tips.push([w[0] + Math.cos(aa) * l, w[1] + Math.sin(aa) * l]);
    mids.push([w[0] + Math.cos(aa) * l * 0.72, w[1] + Math.sin(aa) * l * 0.72]);
  }
  // membrane
  path(c, [w, ...mids]);
  c.fillStyle = withAlpha(dark ? k.i1 : k.i2, 0.8);
  c.fill();
  outline(c, 1.1);
  for (let i = 0; i < 4; i++) {
    limb(c, [w, lerp(w, tips[i], 0.6), tips[i]], 3.6, 2, k, dark, 1.1);
    const aa = a + spread[i] + 0.35;
    shard(c, tips[i][0], tips[i][1], aa, 3.6, 1.1, k, dark, 0.9);
  }
  // knuckle plate
  gem(c, [[w[0] - 4, w[1] - 3], [w[0] + 3, w[1] - 4], [w[0] + 5, w[1] + 2], [w[0] - 2, w[1] + 4]], { k, dark, lw: 1.2, rim: false });
}

/** A broken shelf of ice for a hand to grip. */
function ledge(c: Ctx, x: number, y: number, s: number, k: TarnPal): void {
  const top: Pt[] = [[x - 13 * s, y - 2], [x - 4 * s, y - 5], [x + 9 * s, y - 4], [x + 15 * s, y]];
  const front: Pt[] = [[x + 15 * s, y], [x + 13 * s, y + 5], [x - 1 * s, y + 6.5], [x - 12 * s, y + 3.5]];
  path(c, [...top, ...front]);
  c.fillStyle = k.i1;
  c.fill();
  path(c, [...top, [x + 12 * s, y + 1], [x - 1 * s, y + 2.5], [x - 11 * s, y]]);
  c.fillStyle = k.frozen ? '#ffffff' : RP.snow1;
  c.fill();
  path(c, [...top, ...front]);
  outline(c, 1.3);
}

function tarnTrunk(c: Ctx, p: TarnPose, k: TarnPal): { N: Pt } {
  const s = sample(p.spine, 8);
  const n = s.length;
  const { poly, left, right } = limbPoly(s, p.w0, p.w1);
  // `left` is the front (belly) edge when the spine runs upward
  const N = s[n - 1];
  // dorsal spines along the back, behind the trunk
  for (let i = 4; i < n - 4; i += 4) {
    const t = Math.atan2(right[i][1] - s[i][1], right[i][0] - s[i][0]) + 0.5;
    shard(c, right[i][0] + 1, right[i][1], t, 9 - i * 0.15, 2.6, k, true, 1.1);
  }
  const body = () => path(c, poly);
  body();
  const b = bbox(poly);
  c.fillStyle = linear(c, b.x0, 0, b.x1, 0, [
    [0, k.skin0],
    [0.55, k.skin0],
    [1, k.skin1],
  ]);
  c.fill();
  clipped(c, body, () => {
    // pale salamander belly with its folds
    const inner = s.map((q, i) => lerp(left[i], q, 0.42));
    path(c, [...left, ...[...inner].reverse()]);
    c.fillStyle = linear(c, 0, b.y0, 0, b.y1, [
      [0, k.i3],
      [0.6, k.i2],
      [1, k.i1],
    ]);
    c.fill();
    c.strokeStyle = withAlpha(k.i0, 0.45);
    c.lineWidth = 0.9;
    for (let i = 3; i < n - 2; i += 3) {
      c.beginPath();
      c.moveTo(left[i][0] + 1, left[i][1]);
      c.lineTo(inner[i][0], inner[i][1] - 2);
      c.stroke();
    }
    // armour plates of lake ice, rows down the back
    for (const [row, size, core] of [
      [0.62, 1, 0.55],
      [0.2, 0.8, 0.4],
    ] as [number, number, number][]) {
      for (let i = 2; i < n - 1; i += 4) {
        const q = lerp(s[i], right[i], row);
        const ta = Math.atan2(s[Math.min(n - 1, i + 1)][1] - s[i][1], s[Math.min(n - 1, i + 1)][0] - s[i][0]);
        const w = (p.w0 + (p.w1 - p.w0) * (i / n)) / 40;
        const M = xf(q[0], q[1], ta, size * w * 1.1);
        gem(c, ([[-8, -6], [4, -8], [10, -1], [5, 6], [-7, 5]] as Pt[]).map(M), { k, core, lw: 1.1, coreK: 0.5 });
      }
    }
    // water sheeting off near the waterline
    c.strokeStyle = withAlpha(k.rim, 0.45);
    c.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const x = b.x0 + 8 + i * ((b.x1 - b.x0 - 16) / 4);
      c.beginPath();
      c.moveTo(x, -16 - (i % 2) * 6);
      c.lineTo(x + 0.5, -3);
      c.stroke();
    }
  });
  innerRim(c, body, 1.2, 1.5, withAlpha(k.rim, 0.55));
  body();
  outline(c, 1.9);
  return { N };
}

function tarnTail(c: Ctx, pts: Pt[], k: TarnPal): void {
  const s = sample(pts, 8);
  const n = s.length;
  const tip = s[n - 1];
  const ta = Math.atan2(tip[1] - s[n - 2][1], tip[0] - s[n - 2][0]);
  // the great tail fin: a forked fan of ice rays
  const rays: [number, number][] = [
    [-0.9, 27],
    [-0.55, 21],
    [-0.2, 16],
    [0.2, 16],
    [0.55, 21],
    [0.9, 27],
  ];
  const ends: Pt[] = rays.map(([da, l]) => [tip[0] + Math.cos(ta + da) * l, tip[1] + Math.sin(ta + da) * l]);
  path(c, [tip, ...ends]);
  c.fillStyle = withAlpha(k.i2, 0.75);
  c.fill();
  clipped(
    c,
    () => path(c, [tip, ...ends]),
    () => {
      c.fillStyle = radial(c, tip[0], tip[1], 2, 30, [
        [0, withAlpha(k.i0, 0.8)],
        [1, withAlpha(k.i3, 0.2)],
      ]);
      c.fillRect(tip[0] - 40, tip[1] - 40, 80, 80);
    },
  );
  path(c, [tip, ...ends]);
  outline(c, 1.3);
  for (const [da, l] of rays) shard(c, tip[0], tip[1], ta + da, l, 2.4, k, false, 1.1);
  // the plated tail itself
  const { poly, right } = limbPoly(s, 24, 11);
  for (let i = 3; i < n - 2; i += 5) {
    const t = Math.atan2(right[i][1] - s[i][1], right[i][0] - s[i][0]) - 0.4;
    shard(c, right[i][0], right[i][1], t, 8, 2.2, k, true, 1);
  }
  const body = () => path(c, poly);
  body();
  c.fillStyle = linear(c, -90, 0, -50, 0, [
    [0, k.skin0],
    [1, k.skin1],
  ]);
  c.fill();
  clipped(c, body, () => {
    for (let i = 1; i < n - 1; i += 4) {
      const q = s[i];
      const a = Math.atan2(s[i + 1][1] - q[1], s[i + 1][0] - q[0]);
      const M = xf(q[0], q[1], a, 0.85 - i * 0.012);
      gem(c, ([[-7, -10], [5, -9], [9, 0], [5, 9], [-7, 10]] as Pt[]).map(M), { k, core: 0.5, lw: 1.1 });
    }
  });
  body();
  outline(c, 1.7);
}

function tarnPool(c: Ctx, p: TarnPose, k: TarnPal, front: boolean): void {
  const [cx, cy, rx, ry] = p.pool;
  if (!front) {
    ellipse(c, cx, cy, rx + 2, ry + 2);
    c.fillStyle = withAlpha(k.frozen ? '#ffffff' : RP.ice3, 0.8);
    c.fill();
    ellipse(c, cx, cy, rx, ry);
    c.fillStyle = radial(c, cx, cy - 2, 2, rx, [
      [0, k.water0],
      [0.7, k.water0],
      [1, k.water1],
    ]);
    c.fill();
    outline(c, 1.4);
    // ripples spreading from her
    c.strokeStyle = withAlpha(k.frozen ? '#ffffff' : RP.ice1, 0.7);
    c.lineWidth = 1;
    for (const [s, a0, a1] of [
      [0.72, 3.4, 6.0],
      [0.88, 3.6, 5.8],
    ]) {
      c.beginPath();
      c.ellipse(cx, cy, rx * s, ry * s, 0, a0, a1);
      c.stroke();
    }
    if (k.frozen) {
      // the water has frozen around her
      c.strokeStyle = withAlpha(RP.ice1, 0.8);
      c.lineWidth = 0.8;
      line(c, [[cx - 30, cy], [cx - 18, cy + 5], [cx - 4, cy + 3]]);
      c.stroke();
      line(c, [[cx + 18, cy - 4], [cx + 30, cy + 3], [cx + 44, cy + 1]]);
      c.stroke();
    }
    return;
  }
  // foam where her body meets the water, ripples in front
  if (!k.frozen) {
    const x0 = p.spine[0][0] - p.w0 / 2;
    const x1 = p.spine[0][0] + p.w0 / 2;
    foam(c, (x0 + x1) / 2, 0.5, (x1 - x0) / 2 + 3, 4.6, 401);
    c.strokeStyle = withAlpha(RP.ice2, 0.9);
    c.lineWidth = 1.1;
    for (const [s, a0, a1] of [
      [0.66, 0.35, 2.75],
      [0.86, 0.55, 2.55],
    ]) {
      c.beginPath();
      c.ellipse(cx, cy, rx * s, ry * s, 0, a0, a1);
      c.stroke();
    }
  } else {
    const x0 = p.spine[0][0] - p.w0 / 2;
    const x1 = p.spine[0][0] + p.w0 / 2;
    // a collar of white rime frozen around her
    foam(c, (x0 + x1) / 2, 0.5, (x1 - x0) / 2 + 4, 4, 402, '#ffffff');
  }
}

function tarnSpray(c: Ctx, p: TarnPose, k: TarnPal): void {
  if (k.frozen) return;
  if (p.spray === 1) {
    // drips falling from the jaw and hands
    drop(c, p.near[2][0] + 6, p.near[2][1] - 3, 1.1, Math.PI / 2);
    return;
  }
  if (p.spray === 2) {
    // columns of water thrown up and outward
    for (const [x, an, h, r] of [
      [-40, -2.15, 26, 6],
      [-28, -1.85, 36, 6.5],
      [18, -1.3, 36, 6.5],
      [32, -1.0, 26, 6],
    ] as [number, number, number, number][])
      splashColumn(c, x, 0, an, h, r);
    const rnd = seeded(913);
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 2.6;
      const r = 36 + rnd() * 26;
      const x = -6 + Math.cos(a) * r * 1.1;
      const y = -20 + Math.sin(a) * r * 0.9;
      if (i % 3 === 0) shard(c, x, y, a, 7 + rnd() * 4, 2, k, false, 1);
      else if (i % 3 === 1) drop(c, x, y, 1.4 + rnd(), a);
      else mote(c, x, y, 1.4, a);
    }
    foam(c, -52, 3, 9, 2.6, 33);
    foam(c, 42, 3, 9, 2.6, 34);
  }
}

function tarn(f: number, k: TarnPal = TARN) {
  return wrap((c) => {
    const p = tarnPose(f);
    if (f <= 2) c.translate(-2, 0);
    tarnPool(c, p, k, false);
    if (p.tail) {
      c.save();
      c.beginPath();
      c.rect(-200, -300, 400, 300 + 1.5);
      c.clip();
      tarnTail(c, p.tail, k);
      c.restore();
      if (!k.frozen) {
        foam(c, p.tail[0][0], 1, 15, 3.2, 55);
        for (const [x, y] of [
          [-86, -14],
          [-62, -36],
          [-90, -36],
        ] as Pt[])
          drop(c, x, y, 1.3, Math.PI / 2);
      }
    }
    // far arm and its ledge
    if (p.farLedge) ledge(c, p.far[2][0] - 2, p.far[2][1] + 7, 0.9, k);
    limb(c, sample(p.far, 4), 12, 8, k, true, 1.5);
    tarnHand(c, p.far[2], p.farHand, k, true);
    // trunk, cut at the waterline
    c.save();
    c.beginPath();
    c.rect(-200, -300, 400, 300 + 1.5);
    c.clip();
    const { N } = tarnTrunk(c, p, k);
    c.restore();
    tarnPool(c, p, k, true);
    // head
    tarnHead(c, p, k, N);
    if (p.throat && !k.frozen) {
      const H = xf(N[0], N[1], p.head);
      const m = lerp(H([54, -2]), xf(...H(JAW_HINGE), p.head + p.jaw)([56, -6]), 0.5);
      addGlow(c, m[0], m[1], 13, RP.ice2, 0.8);
    }
    // near arm and its ledge
    if (p.nearLedge) ledge(c, p.near[2][0] + 4, p.near[2][1] + 7, 1, k);
    limb(c, sample(p.near, 4), 13, 8.5, k, false, 1.6);
    {
      // a plate on the upper arm
      const q = lerp(p.near[0], p.near[1], 0.55);
      const a = Math.atan2(p.near[1][1] - p.near[0][1], p.near[1][0] - p.near[0][0]);
      gem(c, ([[-6, -4], [5, -5], [7, 1], [-5, 3]] as Pt[]).map(xf(q[0], q[1], a)), { k, core: 0.3, lw: 1.1 });
    }
    tarnHand(c, p.near[2], p.nearHand, k, false);
    tarnSpray(c, p, k);
    if (k.frozen) tarnFrost(c);
  });
}

/** Frost over the statue: rime crystals, sparkles and hairline cracks. */
function tarnFrost(c: Ctx): void {
  const rnd = seeded(5150);
  for (let i = 0; i < 26; i++) {
    const x = -60 + rnd() * 120;
    const y = -105 + rnd() * 100;
    c.fillStyle = withAlpha('#ffffff', 0.5 + rnd() * 0.4);
    circle(c, x, y, 0.5 + rnd() * 0.9);
    c.fill();
  }
  for (const [x, y, r] of [
    [-30, -80, 3],
    [24, -84, 2.4],
    [-10, -40, 2.6],
    [30, -10, 2],
    [-50, -96, 2.2],
  ] as [number, number, number][])
    sparkle(c, x, y, r, '#ffffff', 0.95);
  // cracks: she is about to shatter
  c.strokeStyle = withAlpha(RP.ice1, 0.9);
  c.lineWidth = 0.9;
  for (const cr of [
    [[-18, -56], [-12, -48], [-14, -38], [-8, -30]],
    [[-12, -48], [-4, -46]],
    [[10, -90], [16, -82], [24, -80]],
    [[-30, -20], [-24, -12], [-26, -4]],
  ] as Pt[][]) {
    line(c, cr);
    c.stroke();
  }
}

// ------------------------------------------------------- tarn: from above

function tarnShadow(c: Ctx): void {
  // her long dark shape under the ice, head to the right
  const layer = (grow: number, a: number) => {
    c.fillStyle = withAlpha('#030a1c', a);
    // body
    const body: Pt[] = [];
    const n = 24;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = -78 + t * 140;
      const w = Math.sin(Math.PI * Math.pow(t, 0.8)) * (14 + t * 10) + grow;
      body.push([x, -w + Math.sin(t * 3) * 2]);
    }
    for (let i = n; i >= 0; i--) {
      const t = i / n;
      const x = -78 + t * 140;
      const w = Math.sin(Math.PI * Math.pow(t, 0.8)) * (14 + t * 10) + grow;
      body.push([x, w + Math.sin(t * 3) * 2]);
    }
    smoothRing(c, body);
    c.fill();
    // head
    ellipse(c, 60, 2, 22 + grow, 15 + grow, 0);
    c.fill();
    ellipse(c, 76, 2, 9 + grow, 8 + grow, 0);
    c.fill();
    // tail fin
    path(c, [[-70, 0], [-86 - grow, -18 - grow], [-80, 0], [-86 - grow, 18 + grow]]);
    c.fill();
    // forelimbs
    for (const s of [-1, 1]) {
      ellipse(c, 26, s * (22 + grow * 0.5), 6 + grow, 13 + grow, -s * 0.5);
      c.fill();
      ellipse(c, -30, s * (16 + grow * 0.5), 4 + grow, 9 + grow, s * 0.6);
      c.fill();
    }
    // crown fan, behind the skull
    for (let i = 0; i < 7; i++) {
      const a = Math.PI - 1.15 + (i / 6) * 2.3;
      const l = 22 + (i % 2) * 6 + grow;
      path(c, [[46 + Math.cos(a + 1.5) * 3, 2 + Math.sin(a + 1.5) * 3], [46 + Math.cos(a) * l, 2 + Math.sin(a) * l * 1.1], [46 + Math.cos(a - 1.5) * 3, 2 + Math.sin(a - 1.5) * 3]]);
      c.fill();
    }
  };
  for (let i = 10; i >= 0; i--) layer(i * 0.6, i === 0 ? 0.26 : 0.045);
  // the spine, darker
  c.strokeStyle = withAlpha('#02060f', 0.18);
  c.lineWidth = 10;
  c.lineCap = 'round';
  line(c, [[-66, 0], [-20, 2], [30, 1], [50, 2]]);
  c.stroke();
  // two faint, pale eye glints
  for (const s of [-1, 1]) {
    glow(c, 64, 2 + s * 9, 7, RP.ice2, 0.55);
    c.fillStyle = withAlpha(RP.iceEye, 0.7);
    ellipse(c, 64, 2 + s * 9, 2.2, 1.4, 0);
    c.fill();
  }
}

/** Jagged ring of points. */
function jagged(rx: number, ry: number, n: number, seed: number, jag: number, cx = 0, cy = 0): Pt[] {
  const rnd = seeded(seed);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (rnd() - 0.5) * (TAU / n) * 0.5;
    const k = i % 2 === 0 ? 1 - rnd() * jag : 1 - jag * 0.5 + rnd() * jag * 0.6;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return pts;
}

function tarnHole(c: Ctx): void {
  // broken ice rim
  const outer = jagged(82, 59, 22, 31, 0.12);
  const inner = jagged(66, 44, 20, 32, 0.16, 0, 2);
  path(c, outer);
  c.fillStyle = linear(c, -70, -50, 60, 50, [
    [0, RP.snow0],
    [0.5, RP.ice3],
    [1, RP.snow3],
  ]);
  c.fill();
  // cracks across the rim
  clipped(
    c,
    () => path(c, outer),
    () => {
      c.strokeStyle = withAlpha(RP.ice1, 0.8);
      c.lineWidth = 0.9;
      const rnd = seeded(88);
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * TAU + rnd() * 0.3;
        const r0 = 0.8;
        line(c, [
          [Math.cos(a) * 66 * r0, Math.sin(a) * 46 * r0],
          [Math.cos(a + 0.06) * 74, Math.sin(a + 0.06) * 52],
          [Math.cos(a - 0.03) * 84, Math.sin(a - 0.03) * 61],
        ]);
        c.stroke();
      }
      // pale glare streak
      c.save();
      c.rotate(-0.5);
      c.fillStyle = withAlpha('#ffffff', 0.5);
      c.fillRect(-70, -40, 26, 3);
      c.restore();
    },
  );
  path(c, outer);
  outline(c, 1.4, withAlpha(OUT, 0.75));
  // thickness: the inner wall of the far side shows below the rim
  path(c, inner);
  c.fillStyle = linear(c, 0, -44, 0, 10, [
    [0, RP.ice2],
    [0.5, RP.ice1],
    [1, RP.glare0],
  ]);
  c.fill();
  const water = inner.map(([x, y]) => [x * 0.96, y * 0.9 + 6] as Pt);
  clipped(
    c,
    () => path(c, inner),
    () => {
      path(c, water);
      c.fillStyle = radial(c, -6, 8, 4, 70, [
        [0, '#03070f'],
        [0.6, '#06101f'],
        [1, RP.water],
      ]);
      c.fill();
      // faint ripples
      c.strokeStyle = withAlpha(RP.glare1, 0.45);
      c.lineWidth = 1;
      for (const s of [0.3, 0.55, 0.8]) {
        ellipse(c, -4, 9, 62 * s, 38 * s);
        c.stroke();
      }
      // sky glint
      c.strokeStyle = withAlpha(RP.ice3, 0.35);
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(-10, 4, 40, 22, 0, 3.6, 4.4);
      c.stroke();
      // the wall's edge where it meets the water
      path(c, water);
      c.strokeStyle = withAlpha(RP.ice2, 0.7);
      c.lineWidth = 1;
      c.stroke();
    },
  );
  path(c, inner);
  outline(c, 1.6);
  // inner lip: the bright broken top edge of the ice
  c.strokeStyle = withAlpha('#ffffff', 0.85);
  c.lineWidth = 1;
  c.save();
  c.translate(0, 1.4);
  path(c, inner);
  c.restore();
  clipped(c, () => path(c, inner), () => c.stroke());
  // floating ice bits
  const rnd = seeded(404);
  for (const [x, y, r] of [
    [-34, 20, 5],
    [28, 26, 4],
    [40, 6, 3],
    [-12, 30, 3],
    [-44, 2, 2.6],
  ] as [number, number, number][]) {
    const pts = jagged(r * 1.3, r, 6, Math.floor(rnd() * 1000), 0.3, x, y);
    path(c, pts.map(([px, py]) => [px, py + 1.4] as Pt));
    c.fillStyle = RP.ice1;
    c.fill();
    path(c, pts);
    c.fillStyle = RP.ice3;
    c.fill();
    outline(c, 1);
  }
}

function tarnCrack(c: Ctx): void {
  const rnd = seeded(2024);
  const strokeCrack = (pts: Pt[], w: number) => {
    line(c, pts);
    c.strokeStyle = withAlpha(RP.ice1, 0.55);
    c.lineWidth = w + 2.2;
    c.stroke();
    c.strokeStyle = withAlpha(RP.ice0, 0.7);
    c.lineWidth = w + 0.8;
    c.stroke();
    c.strokeStyle = RP.iceEye;
    c.lineWidth = w;
    c.stroke();
  };
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const arms = 9;
  for (let i = 0; i < arms; i++) {
    const a0 = (i / arms) * TAU + (rnd() - 0.5) * 0.4;
    const len = 52 + rnd() * 18;
    const pts: Pt[] = [[Math.cos(a0) * 4, Math.sin(a0) * 4]];
    let a = a0;
    const steps = 6;
    for (let j = 1; j <= steps; j++) {
      a += (rnd() - 0.5) * 0.45;
      const r = (j / steps) * len;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    strokeCrack(pts, 1.6);
    // fine branches
    for (let j = 2; j < steps; j++) {
      if (rnd() < 0.35) continue;
      const q = pts[j];
      const ba = a0 + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5);
      const bl = 8 + rnd() * 10;
      const m: Pt = [q[0] + Math.cos(ba) * bl * 0.5, q[1] + Math.sin(ba) * bl * 0.5];
      const e: Pt = [q[0] + Math.cos(ba + 0.2) * bl, q[1] + Math.sin(ba + 0.2) * bl];
      strokeCrack([q, m, e], 0.8);
    }
  }
  // concentric fracture rings, broken
  for (const r of [22, 40]) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + rnd();
      c.beginPath();
      c.arc(0, 0, r + rnd() * 4, a, a + 0.5 + rnd() * 0.4);
      c.strokeStyle = withAlpha(RP.iceEye, 0.75);
      c.lineWidth = 0.8;
      c.stroke();
    }
  }
  // pulverised centre
  glow(c, 0, 0, 16, RP.ice2, 0.8);
  c.fillStyle = RP.iceRim;
  for (let i = 0; i < 8; i++) {
    const a = rnd() * TAU;
    const r = rnd() * 6;
    circle(c, Math.cos(a) * r, Math.sin(a) * r, 0.8 + rnd());
    c.fill();
  }
}

function tarnFloe(c: Ctx): void {
  const top: Pt[] = [[-50, -18], [-30, -32], [8, -34], [42, -26], [54, -6], [40, 14], [4, 20], [-36, 16], [-54, 2]];
  const T = 9; // thickness
  const sides: Pt[] = top.map(([x, y]) => [x, y + T] as Pt);
  // side walls: everything of the lower outline that shows below the top
  path(c, [...top.slice(4), ...top.slice(0, 1), ...sides.slice(0, 1).reverse(), ...sides.slice(4).reverse()]);
  path(c, sides);
  c.fillStyle = linear(c, 0, 0, 0, 30, [
    [0, RP.ice2],
    [1, RP.ice1],
  ]);
  c.fill();
  // vertical bevel lines on the side
  c.strokeStyle = withAlpha(RP.ice0, 0.4);
  c.lineWidth = 0.8;
  for (let i = 4; i < top.length; i++) {
    c.beginPath();
    c.moveTo(top[i][0], top[i][1] + 1);
    c.lineTo(sides[i][0], sides[i][1] - 0.5);
    c.stroke();
  }
  path(c, sides);
  outline(c, 1.6);
  // the top face
  path(c, top);
  c.fillStyle = linear(c, -40, -30, 40, 20, [
    [0, RP.snow0],
    [0.55, RP.ice3],
    [1, RP.snow3],
  ]);
  c.fill();
  clipped(
    c,
    () => path(c, top),
    () => {
      // bevel round the edge of the top face
      c.save();
      c.translate(0, 3);
      path(c, top);
      c.restore();
      c.strokeStyle = withAlpha(RP.ice2, 0.6);
      c.lineWidth = 3;
      c.stroke();
      // blue depth inside the slab
      c.fillStyle = radial(c, 10, 0, 2, 40, [
        [0, withAlpha(RP.ice1, 0.35)],
        [1, withAlpha(RP.ice1, 0)],
      ]);
      c.fillRect(-60, -40, 120, 70);
      // scratches
      c.strokeStyle = withAlpha('#ffffff', 0.85);
      c.lineWidth = 0.8;
      const rnd = seeded(61);
      for (let i = 0; i < 9; i++) {
        const x = -38 + rnd() * 70;
        const y = -24 + rnd() * 36;
        const a = -0.4 + (rnd() - 0.5) * 0.5;
        const l = 6 + rnd() * 14;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        c.stroke();
      }
      c.strokeStyle = withAlpha(RP.ice1, 0.6);
      line(c, [[-20, -10], [-6, -2], [10, -4], [22, 8]]);
      c.stroke();
      // glare
      c.save();
      c.rotate(-0.4);
      c.fillStyle = withAlpha('#ffffff', 0.6);
      c.fillRect(-36, -18, 30, 3);
      c.restore();
    },
  );
  innerRim(c, () => path(c, top), 1, 1.4, '#ffffff');
  path(c, top);
  outline(c, 1.6);
}

function tarnSplash(c: Ctx): void {
  glow(c, 0, 2, 16, RP.ice2, 0.45);
  splashColumn(c, -7, 8, -2.25, 10, 3.6);
  splashColumn(c, 7, 8, -0.9, 10, 3.6);
  splashColumn(c, 0, 8, -Math.PI / 2, 15, 4.6);
  foam(c, 0, 10, 12, 3, 12);
  mote(c, -16, -4, 1.4, 0.4);
  mote(c, 15, -8, 1.3, 1.1);
  mote(c, -10, -14, 1.1, 0.8);
}

// ================================================================ AULD CAIRN

/** What burns in the chest: the cold core, or a stolen fire. */
interface CoreLight {
  c0: string;
  c1: string;
  c2: string;
  c3: string;
  warm: boolean;
}

const COLD: CoreLight = { c0: RP.ice0, c1: RP.ice1, c2: RP.ice2, c3: RP.iceEye, warm: false };
const FIRE: CoreLight = { c0: RP.fire0, c1: RP.fire1, c2: RP.fire2, c3: RP.fire3, warm: true };

const LICHEN = '#a9b88e';
const LICHEN_DARK = '#6f8466';

interface StoneOpts {
  /** a carved spiral rune at local [x, y, r] */
  rune?: [number, number, number];
  /** runes glow with the core's light */
  hot?: boolean;
  moss?: number;
  snow?: boolean;
  crack?: Pt[];
  dark?: boolean;
  seed?: number;
}

/** A carved spiral rune: a dark groove with a lit lip, maybe glowing. */
function rune(c: Ctx, x: number, y: number, r: number, light: CoreLight | null): void {
  const sp: Pt[] = [];
  const turns = 2.2;
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const a = t * turns * TAU;
    const rr = r * (0.12 + t * 0.88);
    sp.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.9]);
  }
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (light) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = withAlpha(light.c1, 0.55);
    c.lineWidth = 3;
    line(c, sp);
    c.stroke();
    c.restore();
  }
  line(c, sp);
  c.strokeStyle = withAlpha(RP.slate0, 0.9);
  c.lineWidth = 1.3;
  c.stroke();
  line(c, sp.map(([px, py]) => [px + 0.6, py + 0.7] as Pt));
  c.strokeStyle = light ? withAlpha(light.c2, 0.85) : withAlpha(RP.slate3, 0.6);
  c.lineWidth = 0.6;
  c.stroke();
  c.lineJoin = 'miter';
  c.lineCap = 'butt';
}

/**
 * One weathered slate stone (local coords, already rotated by `ang` in the
 * world): lit from the upper-left, facets, speckle, lichen, rune, rime under
 * its lower edge and snow on top.
 */
function stone(c: Ctx, pts: Pt[], ang: number, o: StoneOpts, light: CoreLight): void {
  const b = bbox(pts);
  const ce = centroid(pts);
  const sz = Math.max(b.x1 - b.x0, b.y1 - b.y0);
  // the light direction in the stone's own frame
  const ca = Math.cos(-ang);
  const sa = Math.sin(-ang);
  const lx = LX * ca - LY * sa;
  const ly = LX * sa + LY * ca;
  const body = () => roundPath(c, pts, 2.6);
  body();
  c.fillStyle = linear(c, ce[0] + lx * sz * 0.5, ce[1] + ly * sz * 0.5, ce[0] - lx * sz * 0.5, ce[1] - ly * sz * 0.5, o.dark
    ? [
        [0, RP.slate2],
        [0.5, RP.slate1],
        [1, RP.slate0],
      ]
    : [
        [0, RP.slate3],
        [0.45, RP.slate2],
        [1, RP.slate1],
      ]);
  c.fill();
  clipped(c, body, () => {
    // chiselled planes
    const apex: Pt = [ce[0] + lx * sz * 0.12, ce[1] + ly * sz * 0.12];
    const rot: Pt[] = pts.map(([x, y]) => [x * ca - y * sa, x * sa + y * ca] as Pt);
    const rce = centroid(rot);
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = rot[i];
      const q = rot[(i + 1) % n];
      let nx = q[1] - p[1];
      let ny = -(q[0] - p[0]);
      const l = Math.hypot(nx, ny) || 1;
      nx /= l;
      ny /= l;
      if (nx * ((p[0] + q[0]) / 2 - rce[0]) + ny * ((p[1] + q[1]) / 2 - rce[1]) < 0) {
        nx = -nx;
        ny = -ny;
      }
      const d = nx * LX + ny * LY;
      c.beginPath();
      c.moveTo(apex[0], apex[1]);
      c.lineTo(pts[i][0], pts[i][1]);
      c.lineTo(pts[(i + 1) % n][0], pts[(i + 1) % n][1]);
      c.closePath();
      c.fillStyle = d > 0 ? withAlpha(RP.snow2, 0.2 * d) : withAlpha(RP.slate0, 0.32 * -d);
      c.fill();
    }
    // weathering speckle
    const rnd = seeded(o.seed ?? 7);
    for (let i = 0; i < sz * 0.7; i++) {
      const x = b.x0 + rnd() * (b.x1 - b.x0);
      const y = b.y0 + rnd() * (b.y1 - b.y0);
      c.fillStyle = rnd() < 0.5 ? withAlpha(RP.slate0, 0.35) : withAlpha(RP.snow2, 0.22);
      circle(c, x, y, 0.4 + rnd() * 0.6);
      c.fill();
    }
    if (o.crack) {
      line(c, o.crack);
      c.strokeStyle = withAlpha(RP.slate0, 0.85);
      c.lineWidth = 1.2;
      c.stroke();
      line(c, o.crack.map(([x, y]) => [x + 0.7, y + 0.8] as Pt));
      c.strokeStyle = withAlpha(RP.slate3, 0.5);
      c.lineWidth = 0.6;
      c.stroke();
    }
    if (o.rune) rune(c, o.rune[0], o.rune[1], o.rune[2], o.hot ? light : null);
    // lichen and moss on the lit shoulder of the stone
    if (o.moss) {
      const mr = seeded(o.moss);
      const mx = ce[0] + lx * sz * 0.3;
      const my = ce[1] + ly * sz * 0.3;
      for (let i = 0; i < 9; i++) {
        const x = mx + (mr() - 0.5) * sz * 0.45;
        const y = my + (mr() - 0.5) * sz * 0.3;
        const r = 0.8 + mr() * 1.8;
        c.fillStyle = mr() < 0.4 ? RP.pine1 : mr() < 0.5 ? LICHEN_DARK : LICHEN;
        circle(c, x, y, r);
        c.fill();
      }
    }
    // rim light just inside the lit edge
    c.save();
    c.translate(-lx * 1.4, -ly * 1.4);
    body();
    c.restore();
    c.strokeStyle = withAlpha(RP.snow2, 0.35);
    c.lineWidth = 1.3;
    c.stroke();
  });
  body();
  outline(c, 1.7);
  // rime in the joint under the stone
  {
    const n = pts.length;
    c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % n];
      // edge normal in world space
      let nx = q[1] - p[1];
      let ny = -(q[0] - p[0]);
      const l = Math.hypot(nx, ny) || 1;
      nx /= l;
      ny /= l;
      if (nx * ((p[0] + q[0]) / 2 - ce[0]) + ny * ((p[1] + q[1]) / 2 - ce[1]) < 0) {
        nx = -nx;
        ny = -ny;
      }
      const wy = nx * Math.sin(ang) + ny * Math.cos(ang);
      if (wy < 0.6 || l < 5) continue;
      const a = lerp(p, q, 0.15);
      const e = lerp(p, q, 0.85);
      c.strokeStyle = withAlpha(RP.ice3, 0.95);
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(a[0] - nx * 0.4, a[1] - ny * 0.4);
      c.lineTo(e[0] - nx * 0.4, e[1] - ny * 0.4);
      c.stroke();
      // little frost teeth hanging from it
      c.fillStyle = RP.iceRim;
      for (let t = 0.25; t < 0.85; t += 0.22) {
        const m = lerp(p, q, t);
        c.beginPath();
        c.moveTo(m[0] - 0.8, m[1]);
        c.lineTo(m[0] + nx * 2.2, m[1] + ny * 2.2);
        c.lineTo(m[0] + 0.8, m[1]);
        c.closePath();
        c.fill();
      }
    }
    c.lineCap = 'butt';
  }
  if (o.snow) {
    // snow on the topmost edge
    let best = -1;
    let bi = 0;
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % n];
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const l = Math.hypot(dx, dy);
      // a world-space upward-facing, long edge
      const wy = (dx * Math.sin(ang) + dy * Math.cos(ang)) / (l || 1);
      const ux = dx * Math.cos(ang) - dy * Math.sin(ang);
      const score = ux > 0 ? l * (1 - Math.abs(wy)) : -1;
      if (score > best) {
        best = score;
        bi = i;
      }
    }
    const p = pts[bi];
    const q = pts[(bi + 1) % n];
    const top: Pt[] = [lerp(p, q, 0.08), lerp(p, q, 0.3), lerp(p, q, 0.55), lerp(p, q, 0.8)];
    snowCap(c, top, [0, 2.6, 2.2, 0], body, 1.2);
  }
}

interface Part {
  pts: Pt[];
  o: StoneOpts;
}

const S = (pts: Pt[], o: StoneOpts = {}): Part => ({ pts, o });

/** The giant's stones in their bone frames (walk-rest pose). Legs hang from the hip, +y down. */
const LEG: Part[] = [
  S([[-10, -3], [0, -6], [10, -3], [11, 8], [6, 13], [-8, 12], [-12, 5]], { seed: 1, crack: [[-2, -2], [1, 6]] }),
  S([[-11, 12], [-1, 10], [10, 13], [12, 23], [14, 32], [6, 35], [-12, 35], [-13, 24]], { seed: 2, moss: 3, rune: [0, 24, 3.4] }),
];
const PELVIS = S([[-30, -8], [-12, -12], [8, -11], [26, -8], [32, -1], [24, 6], [-4, 8], [-27, 6], [-34, -1]], { seed: 3, moss: 5, crack: [[-16, -6], [-12, 2]] });
/** Torso stones around the hollow chest (chest centre at torso-local CHEST). */
const TORSO: Part[] = [
  // belly
  S([[-28, -15], [-10, -14], [8, -16], [24, -14], [31, -7], [26, 0], [0, 1], [-24, 0], [-32, -7]], { seed: 4, moss: 9, crack: [[0, -12], [3, -4]] }),
  // back standing stone
  S([[-40, -50], [-31, -59], [-20, -56], [-13, -44], [-12, -27], [-17, -16], [-31, -14], [-40, -26], [-43, -38]], { seed: 5, rune: [-27, -36, 6.5], hot: true, moss: 11 }),
  // front standing stone
  S([[14, -50], [24, -54], [32, -48], [38, -36], [36, -22], [30, -15], [17, -16], [13, -30]], { seed: 6, rune: [25, -33, 5.5], hot: true, crack: [[20, -50], [24, -42], [22, -38]] }),
  // lintel over the chest, sloping down toward the head
  S([[-38, -62], [-26, -70], [-6, -73], [16, -71], [32, -66], [42, -57], [32, -50], [8, -52], [-18, -51], [-34, -54]], { seed: 7, snow: true, moss: 13, rune: [-12, -62, 4.6] }),
  // chink stones wedged in the joints
  S([[-46, -56], [-38, -58], [-35, -52], [-43, -50]], { seed: 12 }),
  S([[30, -15], [38, -17], [40, -11], [33, -9]], { seed: 13 }),
];
const CHEST: Pt = [1, -34];
const HEAD = S([[-12, -4], [-9, -13], [0, -17], [10, -15], [16, -8], [16, 2], [8, 6], [-9, 6]], { seed: 8, snow: true, moss: 17 });
const SHOULDER = (s: number) => S(blobPts(11, 10, 9, 20 + s, 0.22), { seed: 20 + s, snow: s > 0, rune: s > 0 ? [1, 1, 4] : undefined });
const UPPER = S([[-8, 1], [1, -1], [8, 2], [10, 13], [8, 23], [-5, 25], [-9, 13]], { seed: 9, rune: [0, 12, 3.4] });
const FORE = S([[-8, 0], [0, -2], [9, 0], [11, 10], [9, 21], [-7, 22], [-10, 11]], { seed: 10, crack: [[-2, 4], [2, 12]] });
const FIST = S([[-11, 0], [-2, -3], [9, -1], [14, 7], [12, 16], [3, 20], [-9, 18], [-14, 9]], { seed: 11, moss: 19 });

interface CairnPose {
  /** body offset (x, y) and lean about the hips */
  bx: number;
  by: number;
  lean: number;
  /** legs: hip x, angle, lift */
  legs: [number, number, number][];
  /** arms: shoulder angle, elbow bend (0 = hanging straight) */
  far: [number, number];
  near: [number, number];
  /** per-stone jiggle phase: gaps opening in the joints */
  jig: number;
  gap: number;
  boulder: boolean;
  headTilt: number;
}

function cairnPose(f: number): CairnPose {
  if (f === 3) {
    // both arms up, a boulder over its head
    return {
      bx: -2,
      by: 6,
      lean: -0.04,
      legs: [
        [-17, 0.1, 0],
        [15, -0.1, 0],
      ],
      far: [2.5, 1.28],
      near: [-2.5, -1.28],
      jig: 0.5,
      gap: 1.4,
      boulder: true,
      headTilt: -0.18,
    };
  }
  if (f === 4) {
    // one leg high, leaning back: the stomp
    return {
      bx: -7,
      by: -3,
      lean: -0.15,
      legs: [
        [-16, 0.08, 0],
        [15, -1.05, 15],
      ],
      far: [0.45, 0.3],
      near: [-0.5, -0.5],
      jig: 1,
      gap: 1.6,
      boulder: false,
      headTilt: -0.05,
    };
  }
  const ph = (f / 3) * TAU;
  const s = Math.sin(ph);
  const co = Math.cos(ph);
  return {
    bx: s * 1.5,
    by: -Math.abs(co) * 2,
    lean: 0.05 + s * 0.035,
    legs: [
      [-16, -s * 0.2, Math.max(0, -co) * 4],
      [15, s * 0.2, Math.max(0, co) * 4],
    ],
    far: [-s * 0.22 + 0.04, 0.1],
    near: [s * 0.2, -0.18],
    jig: f,
    gap: 1.2,
    boulder: false,
    headTilt: s * 0.05,
  };
}

/** Draws a list of parts through a transform, nudging stones apart by phase. */
function parts(c: Ctx, list: Part[], ox: number, oy: number, ang: number, light: CoreLight, jig: number, dark = false, gap = 1): void {
  list.forEach((pt, i) => {
    const ph = jig * 2.1 + i * 1.7;
    const dx = Math.sin(ph) * 0.9 * gap;
    const dy = Math.cos(ph) * 0.8 * gap;
    c.save();
    c.translate(ox, oy);
    c.rotate(ang);
    c.translate(dx, dy);
    stone(c, pt.pts, ang, dark ? { ...pt.o, dark: true, snow: false } : pt.o, light);
    c.restore();
  });
}

/** The chest's light: a cold crystal heart, or the stolen fire. */
function core(c: Ctx, x: number, y: number, light: CoreLight, s = 1, bright = 1): void {
  addGlow(c, x, y, 30 * s, light.c2, 0.75 * bright);
  if (!light.warm) {
    const pts: Pt[] = [[0, -12], [7, -4], [6, 6], [0, 12], [-6, 6], [-7, -4]].map(([px, py]) => [x + px * s, y + py * s] as Pt);
    gem(c, pts, {
      fill: linear(c, x, y - 12 * s, x, y + 12 * s, [
        [0, RP.iceRim],
        [0.4, RP.ice3],
        [1, RP.ice2],
      ]),
      apex: [x - 1.5 * s, y - 2 * s],
      lw: 1.4,
      facet: 0.7,
    });
    shard(c, x - 6 * s, y + 7 * s, 2.4, 6 * s, 1.8 * s, ICE, false, 1);
    shard(c, x + 6 * s, y + 7 * s, 0.75, 5.5 * s, 1.7 * s, ICE, false, 1);
    c.fillStyle = '#ffffff';
    ellipse(c, x - 1.5 * s, y - 3 * s, 2 * s, 4 * s, 0.3);
    c.fill();
  } else {
    const flame = (w: number, h: number, lean: number) => {
      c.beginPath();
      c.moveTo(x - w * s, y + 5 * s);
      c.bezierCurveTo(x - w * s, y - h * 0.35 * s, x + (lean - w * 0.2) * s, y - h * 0.6 * s, x + lean * s, y - h * s);
      c.bezierCurveTo(x + (lean * 0.3 + w * 0.6) * s, y - h * 0.5 * s, x + w * s, y - h * 0.3 * s, x + w * s, y + 5 * s);
      c.closePath();
    };
    flame(9, 22, -2);
    c.fillStyle = RP.fire0;
    c.fill();
    outline(c, 1.4, RP.outWarm);
    flame(7, 18, 1);
    c.fillStyle = RP.fire1;
    c.fill();
    flame(5, 13, 0);
    c.fillStyle = RP.fire2;
    c.fill();
    flame(2.6, 7, 0.5);
    c.fillStyle = RP.fire3;
    c.fill();
    // coals
    for (const [px, py, r] of [
      [-5, 7, 4],
      [4, 8, 4.5],
      [-0.5, 9, 3.5],
    ] as [number, number, number][]) {
      c.fillStyle = RP.coal;
      circle(c, x + px * s, y + py * s, r * s);
      c.fill();
      outline(c, 1.1, RP.outWarm);
      c.fillStyle = withAlpha(RP.fire1, 0.9);
      circle(c, x + (px - 0.8) * s, y + (py - 1.2) * s, r * 0.45 * s);
      c.fill();
    }
  }
}

function cairn(f: number, light: CoreLight = COLD) {
  return wrap((c) => {
    const p = cairnPose(f);
    c.scale(0.9, 0.9);
    const hipY = -36;
    const B = xf(p.bx, hipY + p.by, p.lean);
    const shF = B([-30, -56]);
    const shN = B([32, -54]);
    const arm = (sh: Pt, a: [number, number], dark: boolean, s: number, grip?: () => void) => {
      const elbow: Pt = [sh[0] - Math.sin(a[0]) * 23, sh[1] + Math.cos(a[0]) * 23];
      const a2 = a[0] + a[1];
      const wrist: Pt = [elbow[0] - Math.sin(a2) * 21, elbow[1] + Math.cos(a2) * 21];
      parts(c, [UPPER], sh[0], sh[1], a[0], light, p.jig + s, dark, p.gap);
      parts(c, [FORE], elbow[0], elbow[1], a2, light, p.jig + s + 1, dark, p.gap);
      if (grip) grip();
      parts(c, [FIST], wrist[0], wrist[1], a2, light, p.jig + s + 2, dark, p.gap);
      parts(c, [SHOULDER(s)], sh[0], sh[1], 0, light, p.jig, dark, p.gap);
    };
    // far leg and far arm
    const [fhx, fa, fl] = p.legs[0];
    const fh = B([fhx, 4]);
    parts(c, LEG, fh[0], fh[1] - fl, fa + p.lean, light, p.jig, true, p.gap);
    arm(shF, p.far, true, 0);
    // the chest's back wall: the light spills through the joints
    const ch = B(CHEST);
    smoothRing(c, blobPts(22, 24, 10, 43, 0.12).map(([x, y]) => [ch[0] + x, ch[1] + y] as Pt));
    c.fillStyle = radial(c, ch[0], ch[1], 2, 40, [
      [0, light.c3],
      [0.3, light.c2],
      [0.55, light.c1],
      [1, light.warm ? '#3a1208' : RP.ice0],
    ]);
    c.fill();
    // near leg (lifted for the stomp), pelvis, torso
    const [nhx, na, nl] = p.legs[1];
    const nh = B([nhx, 4]);
    parts(c, [PELVIS], ...B([0, 0]), p.lean, light, p.jig, false, p.gap);
    parts(c, LEG, nh[0], nh[1] - nl, na + p.lean, light, p.jig + 1, false, p.gap);
    parts(c, TORSO, ...B([0, 0]), p.lean, light, p.jig, false, p.gap);
    // light spilling over the stones round the hollow
    addGlow(c, ch[0], ch[1], 34, light.c1, light.warm ? 0.5 : 0.4);
    // the hollow and its core
    {
      const hollow = blobPts(11, 14, 10, 41, 0.22).map(([x, y]) => [ch[0] + x, ch[1] + y] as Pt);
      smoothRing(c, hollow);
      c.fillStyle = radial(c, ch[0], ch[1], 1, 15, [
        [0, light.c2],
        [0.6, light.c1],
        [1, light.warm ? '#2a0e08' : '#050c1e'],
      ]);
      c.fill();
      outline(c, 1.8);
      core(c, ch[0], ch[1], light, light.warm ? 0.85 : 0.85);
    }
    // head: a capstone set forward on the shoulders
    {
      const hp = B([14, -78]);
      const ha = p.lean + p.headTilt;
      parts(c, [HEAD], hp[0], hp[1], ha, light, p.jig, false, p.gap);
      const H = xf(hp[0], hp[1], ha);
      for (const [x, y, r] of [
        [4, -5, 2.8],
        [11.5, -4.5, 2.1],
      ] as [number, number, number][]) {
        const e = H([x, y]);
        c.fillStyle = RP.slate0;
        ellipse(c, e[0], e[1], r + 1.5, r + 0.8, ha);
        c.fill();
        glow(c, e[0], e[1], r * 3.8, RP.ice2, 0.65);
        c.fillStyle = RP.iceEye;
        ellipse(c, e[0] + 0.3, e[1] + 0.4, r * 0.8, r * 0.5, ha);
        c.fill();
      }
      // a heavy brow ledge, mossed
      const brow: Pt[] = [H([-2, -8]), H([8, -10.5]), H([17, -8]), H([16, -6]), H([8, -8]), H([-1, -6])];
      path(c, brow);
      c.fillStyle = RP.slate2;
      c.fill();
      outline(c, 1.4);
      c.fillStyle = LICHEN;
      const m = H([3, -8.6]);
      circle(c, m[0], m[1], 1.2);
      c.fill();
    }
    // near arm (round the boulder when lifting one)
    if (p.boulder) {
      const bc = B([1, -100]);
      cairnBoulder(c, bc[0], bc[1], 22);
    }
    arm(shN, p.near, false, 1);
  });
}

function cairnBoulder(c: Ctx, x: number, y: number, r: number): void {
  const pts = blobPts(r, r * 0.9, 10, 64, 0.14, x, y);
  const body = () => smoothRing(c, pts);
  body();
  c.fillStyle = radial(c, x - r * 0.4, y - r * 0.5, 1, r * 1.4, [
    [0, RP.slate3],
    [0.5, RP.slate2],
    [1, RP.slate1],
  ]);
  c.fill();
  clipped(c, body, () => {
    c.strokeStyle = withAlpha(RP.slate0, 0.8);
    c.lineWidth = 1.1;
    line(c, [[x + 4, y - 9], [x + 2, y - 2], [x + 6, y + 5]]);
    c.stroke();
    ellipse(c, x + r * 0.3, y + r * 0.6, r, r * 0.5);
    c.fillStyle = withAlpha(RP.slate0, 0.4);
    c.fill();
  });
  body();
  outline(c, 1.6);
  snowCap(c, [[x - r * 0.75, y - r * 0.45], [x - r * 0.3, y - r * 0.85], [x + r * 0.2, y - r * 0.9], [x + r * 0.65, y - r * 0.55]], [0, 4, 3.5, 0], body);
}

// ------------------------------------------------------- cairn: the ball

function cairnBall(c: Ctx): void {
  const light = COLD;
  const R = 42;
  // the core and its light, seen through the hub
  c.fillStyle = radial(c, 0, 0, 2, R, [
    [0, light.c3],
    [0.3, light.c2],
    [0.7, light.c1],
    [1, light.c0],
  ]);
  circle(c, 0, 0, R - 3);
  c.fill();
  outline(c, 1.6);
  // a ring of interlocked wedge stones
  const n = 7;
  const rnd = seeded(808);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU + 0.07;
    const a1 = ((i + 1) / n) * TAU - 0.07;
    const ro = R - rnd() * 3;
    const ri = 13 + rnd() * 3;
    const pts: Pt[] = [];
    for (let j = 0; j <= 4; j++) {
      const a = a0 + ((a1 - a0) * j) / 4;
      pts.push([Math.cos(a) * ro, Math.sin(a) * ro]);
    }
    pts.push([Math.cos(a1 - 0.08) * ri, Math.sin(a1 - 0.08) * ri]);
    pts.push([Math.cos(a0 + 0.08) * ri, Math.sin(a0 + 0.08) * ri]);
    const mid = (a0 + a1) / 2;
    const rr = (ro + ri) / 2 + 2;
    stone(
      c,
      pts,
      0,
      {
        seed: 30 + i,
        rune: i % 2 === 0 ? [Math.cos(mid) * rr, Math.sin(mid) * rr, 5] : undefined,
        hot: true,
        moss: i % 3 === 1 ? 40 + i : undefined,
        crack: i % 3 === 2 ? [[Math.cos(mid) * (ri + 3), Math.sin(mid) * (ri + 3)], [Math.cos(mid + 0.1) * (ro - 4), Math.sin(mid + 0.1) * (ro - 4)]] : undefined,
      },
      light,
    );
  }
  core(c, 0, 0, light, 0.62);
  // rime caught on the rim
  for (const [a, r] of [
    [-2.3, 2.6],
    [-0.4, 2],
    [1.7, 2.2],
  ] as [number, number][])
    sparkle(c, Math.cos(a) * (R - 3), Math.sin(a) * (R - 3), r, '#ffffff', 0.9);
}

// ----------------------------------------------------- cairn: scattered

function cairnScatter(c: Ctx): void {
  const light = COLD;
  // frost blasted out over the snow
  c.fillStyle = withAlpha(RP.ice3, 0.6);
  ellipse(c, 0, -6, 60, 16);
  c.fill();
  // stones strewn about, back row first
  const strewn: [number, number, number, Part][] = [
    [-46, -26, -0.3, TORSO[1]],
    [40, -24, 0.5, TORSO[2]],
    [-6, -36, 0.06, TORSO[3]],
    [-62, -2, 0.2, UPPER],
    [58, -4, -1.2, FORE],
  ];
  for (const [x, y, a, pt] of strewn) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(0.85, 0.85);
    const ce = centroid(pt.pts);
    c.translate(-ce[0], -ce[1]);
    stone(c, pt.pts, a, { ...pt.o, hot: false, snow: false }, light);
    c.restore();
  }
  // the bare core, pulsing, on a little bed of rubble
  addGlow(c, 0, -12, 46, RP.ice2, 0.9);
  for (const [x, y, r] of [
    [-12, 0, 5],
    [10, 1, 5.5],
    [-2, 3, 4.5],
  ] as [number, number, number][]) {
    const pts = blobPts(r * 1.2, r * 0.8, 7, 90 + x, 0.3, x, y);
    stone(c, pts, 0, { seed: 95 + x }, light);
  }
  // pulse rings
  c.strokeStyle = withAlpha(RP.iceEye, 0.85);
  c.lineWidth = 1.2;
  ellipse(c, 0, -12, 22, 22);
  c.stroke();
  c.strokeStyle = withAlpha(RP.ice2, 0.6);
  c.lineWidth = 1;
  ellipse(c, 0, -12, 28, 28);
  c.stroke();
  core(c, 0, -14, light, 1.25, 1.2);
  // front stones
  const front: [number, number, number, Part][] = [
    [-34, 6, 0.15, TORSO[0]],
    [34, 8, -0.2, PELVIS],
    [-58, -24, 0.3, FIST],
  ];
  for (const [x, y, a, pt] of front) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(0.7, 0.7);
    const ce = centroid(pt.pts);
    c.translate(-ce[0], -ce[1]);
    stone(c, pt.pts, a, { ...pt.o, hot: false, snow: false }, light);
    c.restore();
  }
  // the capstone head, eyes gone dark
  c.save();
  c.translate(16, -46);
  c.rotate(0.9);
  stone(c, HEAD.pts, 0.9, { ...HEAD.o, snow: false }, light);
  for (const [x, y, r] of [
    [3, -6, 2.6],
    [10, -5, 2],
  ] as [number, number, number][]) {
    c.fillStyle = RP.slate0;
    ellipse(c, x, y, r + 1.4, r + 0.6);
    c.fill();
  }
  c.restore();
  sparkle(c, -20, -30, 2.4, '#ffffff', 0.9);
  sparkle(c, 22, -22, 2, '#ffffff', 0.9);
}

function rubble(seed: number, moss: boolean) {
  return wrap((c) => {
    const pts = blobPts(8, 6.5, 7, seed, 0.4, 0, 0, 0.4);
    stone(c, pts, 0, { seed, moss: moss ? seed + 1 : undefined, crack: moss ? undefined : [[-3, -4], [0, 0], [-1, 4]] }, COLD);
    if (!moss) sparkle(c, 3, -3, 1.6, '#ffffff', 0.9);
  });
}

// ================================================================ sheet

const F = (w: number, h: number, ax: number, ay: number, draw: (c: Ctx) => void, shadow?: number, flash = true): SpriteDef => ({ w, h, ax, ay, draw, flash, shadow });

/** Tarnmother's surfaced frames: anchor at the waterline. */
const TW = 140;
const TH = 136;
const TAY = 116 / 136;
/** Auld Cairn: anchor at the feet. */
const CW = 110;
const CH = 135;
const CAY = 0.95;

export const RIME_MIDBOSS_SPRITES: Record<string, SpriteDef> = {
  tarn_shadow: F(170, 100, 0.5, 0.5, wrap(tarnShadow), undefined, false),
  tarn_a: F(TW, TH, 0.5, TAY, tarn(0)),
  tarn_b: F(TW, TH, 0.5, TAY, tarn(1)),
  tarn_c: F(TW, TH, 0.5, TAY, tarn(2)),
  tarn_d: F(176, 140, 100 / 176, 120 / 140, tarn(3)),
  tarn_e: F(TW, 160, 0.5, 140 / 160, tarn(4)),
  tarn_frozen: F(TW, TH, 0.5, TAY, tarn(0, TARN_FROZEN), undefined, false),
  tarn_hole: F(170, 125, 0.5, 0.5, wrap(tarnHole), undefined, false),
  tarn_crack: F(150, 150, 0.5, 0.5, wrap(tarnCrack), undefined, false),
  tarn_floe: F(120, 86, 0.5, 0.5, wrap(tarnFloe), 46, false),
  tarn_splash: F(44, 44, 0.5, 0.5, wrap(tarnSplash), undefined, false),

  auld_a: F(CW, CH, 0.5, CAY, cairn(0), 40),
  auld_b: F(CW, CH, 0.5, CAY, cairn(1), 40),
  auld_c: F(CW, CH, 0.5, CAY, cairn(2), 40),
  auld_d: F(CW, 162, 0.5, (162 - 6.75) / 162, cairn(3), 40),
  auld_e: F(124, CH, 0.5, CAY, cairn(4), 40),
  auld_ball: F(96, 96, 0.5, 0.5, wrap(cairnBall), 40),
  auld_scatter: F(150, 100, 0.5, 0.8, wrap(cairnScatter)),
  auld_warm_a: F(CW, CH, 0.5, CAY, cairn(0, FIRE), 40),
  auld_warm_b: F(CW, CH, 0.5, CAY, cairn(1, FIRE), 40),
  auld_warm_c: F(CW, CH, 0.5, CAY, cairn(2, FIRE), 40),
  auld_rubble_a: F(22, 22, 0.5, 0.5, rubble(301, true), undefined, false),
  auld_rubble_b: F(22, 22, 0.5, 0.5, rubble(377, false), undefined, false),
};

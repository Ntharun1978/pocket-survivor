/**
 * Vhaldrim, the Winter Coil (the Rimepass's final boss), the Skyhearth it
 * guards, and two small skill props.
 *
 * The Coil is seen from DIRECTLY ABOVE: the game lays a head, 14 body
 * segments and a tail along its path and rotates each to face along it
 * (+x = forward). Segments are scale plates: each is drawn over the one
 * behind it, so the visible part of a segment is its rear two thirds and its
 * front is a plain underlap. Plates of glacier ice sit on a navy core that
 * glows through the seams; a row of dorsal blades casts short shadows.
 *
 * Everything else (Skyhearth, pot, geyser, eggs, mound) is the usual 3/4
 * world view, lit from the upper-left, matching world.ts.
 */
import type { SpriteDef } from '../../../art/atlas';
import { circle, ellipse, glow, linear, radial, seeded, TAU, withAlpha, type Ctx } from '../../../art/draw';
import { RP } from './palette';

const OUT = RP.out;
const WARM = RP.outWarm;

type Pt = [number, number];
type PathFn = () => void;

/** Light comes from the upper-left. */
const LX = -0.6;
const LY = -0.8;
/** Where a blade of unit height throws its shadow (top-down sprites). */
const SHX = 4.5;
const SHY = 9;

// ============================================================== helpers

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

function clipped(c: Ctx, p: PathFn, fn: () => void): void {
  c.save();
  p();
  c.clip();
  fn();
  c.restore();
}

/** Runs fn with additive blending. */
function additive(c: Ctx, fn: () => void): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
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

/** Rotation about (cx,cy) by a, then a shift. */
function rot(cx: number, cy: number, a: number, dx = 0, dy = 0): (p: Pt) => Pt {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  return ([x, y]) => {
    const px = x - cx;
    const py = y - cy;
    return [cx + px * ca - py * sa + dx, cy + px * sa + py * ca + dy];
  };
}

const flipY = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [x, -y] as Pt);
const shift = (pts: Pt[], dx: number, dy: number): Pt[] => pts.map(([x, y]) => [x + dx, y + dy] as Pt);
const scaleAbout = (pts: Pt[], s: number, cx = 0, cy = 0): Pt[] => pts.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s] as Pt);

/** Superellipse outline: a rounded, slightly square plate. */
function superPts(a: number, b: number, p: number, n: number, cx = 0, cy = 0): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    pts.push([cx + a * Math.sign(ct) * Math.pow(Math.abs(ct), 2 / p), cy + b * Math.sign(st) * Math.pow(Math.abs(st), 2 / p)]);
  }
  return pts;
}

/** Half-width of a superellipse at x. */
function halfW(x: number, a: number, b: number, p: number): number {
  const k = 1 - Math.pow(Math.min(1, Math.abs(x / a)), p);
  return b * Math.pow(Math.max(0, k), 1 / p);
}

function iceGrad(c: Ctx, y0: number, y1: number, dark = false): CanvasGradient {
  return dark
    ? linear(c, 0, y0, 0, y1, [
        [0, RP.ice2],
        [0.45, RP.ice1],
        [1, RP.ice0],
      ])
    : linear(c, 0, y0, 0, y1, [
        [0, RP.ice3],
        [0.5, RP.ice2],
        [1, RP.ice1],
      ]);
}

/** Inner rim-light along the upper-left edge of a path. */
function innerRim(c: Ctx, p: PathFn, d = 1.1, w = 1.5, col: string = RP.iceRim): void {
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
}

/** A faceted ice body (same technique as the Rime in enemies.ts). */
function gem(c: Ctx, pts: Pt[], o: GemOpts = {}): void {
  const b = bbox(pts);
  const ce = centroid(pts);
  const apex: Pt = o.apex ?? [ce[0] - (b.x1 - b.x0) * 0.08, ce[1] - (b.y1 - b.y0) * 0.1];
  path(c, pts);
  c.fillStyle = o.fill ?? iceGrad(c, b.y0, b.y1, o.dark);
  c.fill();
  c.save();
  path(c, pts);
  c.clip();
  if (o.core) {
    const k = o.coreK ?? 0.5;
    const at = o.coreAt ?? [ce[0] + (b.x1 - b.x0) * 0.04, ce[1] + (b.y1 - b.y0) * 0.08];
    const r = Math.max(b.x1 - b.x0, b.y1 - b.y0) * k * 0.62;
    c.fillStyle = radial(c, at[0], at[1], 0, r, [
      [0, withAlpha(RP.ice0, o.core)],
      [0.55, withAlpha(RP.ice0, o.core * 0.75)],
      [1, withAlpha(RP.ice0, 0)],
    ]);
    c.fillRect(b.x0 - 2, b.y0 - 2, b.x1 - b.x0 + 4, b.y1 - b.y0 + 4);
    path(c, pts.map((p) => lerp(at, p, k * 0.75)));
    c.fillStyle = withAlpha(RP.ice0, o.core * 0.55);
    c.fill();
  }
  const fk = o.facet ?? 1;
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
    c.fillStyle = d > 0 ? withAlpha(RP.iceRim, 0.38 * d * fk) : withAlpha(RP.ice0, 0.3 * -d * fk);
    c.fill();
  }
  if (o.lines !== false) {
    c.strokeStyle = withAlpha(RP.iceRim, 0.3 * fk);
    c.lineWidth = 0.55;
    c.beginPath();
    for (const p of pts) {
      c.moveTo(apex[0], apex[1]);
      c.lineTo(p[0], p[1]);
    }
    c.stroke();
  }
  c.restore();
  if (o.rim !== false) innerRim(c, () => path(c, pts), 1, 1.4);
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

/** A sharp ice shard with its base centred on (x,y), pointing along angle a. */
function shard(c: Ctx, x: number, y: number, a: number, len: number, base: number, dark = false, lw = 1.2, lit?: string, shade?: string): void {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const tx = x + dx * len;
  const ty = y + dy * len;
  const l: Pt = [x - dy * base, y + dx * base];
  const r: Pt = [x + dy * base, y - dx * base];
  const lLit = -dy * LX + dx * LY > 0;
  const cl = lit ?? (dark ? RP.ice2 : RP.ice3);
  const cs = shade ?? (dark ? RP.ice0 : RP.ice1);
  path(c, [l, [tx, ty], [x, y]]);
  c.fillStyle = lLit ? cl : cs;
  c.fill();
  path(c, [r, [tx, ty], [x, y]]);
  c.fillStyle = lLit ? cs : cl;
  c.fill();
  c.beginPath();
  c.moveTo(l[0], l[1]);
  c.lineTo(tx, ty);
  c.lineTo(r[0], r[1]);
  outline(c, lw);
}

/** Ground shadow of a shard lying at height (top-down): its outline pushed down-right. */
function shardShadow(c: Ctx, x: number, y: number, a: number, len: number, base: number, k = 0.6, alpha = 0.32): void {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  path(c, [
    [x - dy * base, y + dx * base],
    [x + dx * len + SHX * k, y + dy * len + SHY * k],
    [x + dy * base, y - dx * base],
  ]);
  c.fillStyle = withAlpha(RP.ice0, alpha);
  c.fill();
}

interface EyeOpts {
  rot?: number;
  blaze?: boolean;
  socket?: number;
  halo?: number;
}

/** A burning white-cyan Rime eye in a navy socket. */
function eye(c: Ctx, x: number, y: number, rx: number, ry: number, o: EyeOpts = {}): void {
  const r0 = o.rot ?? 0;
  const s = o.socket ?? 1.2;
  glow(c, x, y, Math.max(rx, ry) * (o.blaze ? 4.4 : 3) * (o.halo ?? 1), RP.ice2, o.blaze ? 0.95 : 0.7);
  c.fillStyle = RP.ice0;
  ellipse(c, x, y, rx + s, ry + s, r0);
  c.fill();
  c.fillStyle = radial(c, x - rx * 0.3, y - ry * 0.3, 0, Math.max(rx, ry) * 1.2, [
    [0, RP.iceRim],
    [0.55, RP.iceEye],
    [1, RP.ice2],
  ]);
  ellipse(c, x, y, rx, ry, r0);
  c.fill();
  if (o.blaze) {
    c.fillStyle = RP.iceRim;
    ellipse(c, x, y, rx * 0.55, ry * 0.55, r0);
    c.fill();
  }
}

/** A guttering eye: the socket with a faint dull light low in it. */
function dimEye(c: Ctx, x: number, y: number, rx: number, ry: number, r0: number): void {
  glow(c, x, y, Math.max(rx, ry) * 2.2, RP.ice2, 0.25);
  c.fillStyle = RP.ice0;
  ellipse(c, x, y, rx + 1.2, ry + 1.2, r0);
  c.fill();
  c.fillStyle = withAlpha(RP.ice1, 0.9);
  ellipse(c, x, y, rx * 0.7, ry * 0.45, r0);
  c.fill();
  c.fillStyle = withAlpha(RP.ice2, 0.7);
  ellipse(c, x, y, rx * 0.3, ry * 0.22, r0);
  c.fill();
}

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

/** A crack in ice: dark groove with a bright lip. */
function crack(c: Ctx, pts: Pt[], w = 1.1, lip: string = RP.iceRim, groove: string = OUT): void {
  line(c, pts);
  c.strokeStyle = withAlpha(groove, 0.85);
  c.lineWidth = w;
  c.stroke();
  line(c, shift(pts, 0.7, 0.8));
  c.strokeStyle = withAlpha(lip, 0.7);
  c.lineWidth = w * 0.55;
  c.stroke();
}

/** An old healed scar: a pale gouge with darker lips. */
function scar(c: Ctx, pts: Pt[]): void {
  line(c, pts);
  c.strokeStyle = withAlpha(RP.ice0, 0.55);
  c.lineWidth = 2.6;
  c.stroke();
  line(c, pts);
  c.strokeStyle = withAlpha(RP.iceRim, 0.85);
  c.lineWidth = 1;
  c.stroke();
  // stitches of frost across it
  const n = pts.length;
  c.strokeStyle = withAlpha(RP.ice0, 0.55);
  c.lineWidth = 0.7;
  c.beginPath();
  for (let i = 0; i < n - 1; i++) {
    const [x, y] = lerp(pts[i], pts[i + 1], 0.5);
    const dx = pts[i + 1][0] - pts[i][0];
    const dy = pts[i + 1][1] - pts[i][1];
    const l = Math.hypot(dx, dy) || 1;
    c.moveTo(x - (dy / l) * 2.2, y + (dx / l) * 2.2);
    c.lineTo(x + (dy / l) * 2.2, y - (dx / l) * 2.2);
  }
  c.stroke();
}

/** Soft cloud blob (steam, frost breath). On snow it needs a faint blue underside. */
function puff(c: Ctx, x: number, y: number, r: number, a: number, col: string = RP.fog, under = true): void {
  if (under) {
    c.fillStyle = radial(c, x + r * 0.18, y + r * 0.22, 0, r, [
      [0, withAlpha(RP.snow3, a * 0.55)],
      [0.6, withAlpha(RP.snow3, a * 0.3)],
      [1, withAlpha(RP.snow3, 0)],
    ]);
    circle(c, x + r * 0.18, y + r * 0.22, r);
    c.fill();
  }
  c.fillStyle = radial(c, x, y, 0, r, [
    [0, withAlpha(col, a)],
    [0.55, withAlpha(col, a * 0.6)],
    [1, withAlpha(col, 0)],
  ]);
  circle(c, x, y, r);
  c.fill();
}

function wrap(fn: (c: Ctx) => void): (c: Ctx) => void {
  return (c: Ctx) => {
    c.save();
    c.lineJoin = 'miter';
    c.miterLimit = 3;
    fn(c);
    c.restore();
  };
}

// ---------------------------------------------------------- snow & fire (world.ts style)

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

/** Lumpy snow cap along `top` (left to right), each point draping by depth[i]. */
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
  clipped(
    c,
    () => capPath(c, top, depth),
    () => {
      capPath(c, top, depth, -2.2);
      c.lineWidth = 2.2;
      c.strokeStyle = withAlpha(RP.snow3, 0.4);
      c.stroke();
    },
  );
}

/** Small soft snow mound at the foot of an object. */
function footMound(c: Ctx, x: number, y: number, rx: number, ry: number, lineA = 0.75): void {
  ellipse(c, x, y, rx, ry);
  c.fillStyle = radial(c, x - rx * 0.3, y - ry * 0.6, 0, rx * 1.1, [
    [0, RP.snow0],
    [0.6, RP.snow1],
    [1, RP.snow2],
  ]);
  c.fill();
  clipped(
    c,
    () => ellipse(c, x, y, rx, ry),
    () => {
      ellipse(c, x + rx * 0.15, y + ry * 0.55, rx, ry);
      c.fillStyle = withAlpha(RP.snow3, 0.65);
      c.fill();
    },
  );
  if (lineA > 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95);
    c.strokeStyle = withAlpha(OUT, lineA);
    c.lineWidth = 1.2;
    c.stroke();
  }
}

function flamePath(c: Ctx, x: number, base: number, w: number, h: number, lean: number, curl = 0): void {
  c.beginPath();
  c.moveTo(x - w / 2, base);
  c.bezierCurveTo(x - w * 0.62, base - h * 0.42, x + lean * 0.3 - w * 0.15 - curl, base - h * 0.72, x + lean, base - h);
  c.bezierCurveTo(x + lean * 0.4 + w * 0.3 + curl, base - h * 0.62, x + w * 0.62, base - h * 0.35, x + w / 2, base);
  c.quadraticCurveTo(x, base + w * 0.32, x - w / 2, base);
  c.closePath();
}

type Tongue = [number, number, number, number, number]; // x, w, h, lean, curl

/** The wain_fire flame recipe: fire0 haze, then fire1, fire2, fire3 cores. */
function flames(c: Ctx, base: number, tongues: Tongue[]): void {
  const layers: [number, number, string][] = [
    [1, 1, RP.fire1],
    [0.68, 0.74, RP.fire2],
    [0.38, 0.46, RP.fire3],
  ];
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

/** A heap of coal lumps; `heat` 0 = dead, 1 = dull red, 2 = blazing. */
function coals(c: Ctx, lumps: [number, number, number][], heat: number, seed: number): void {
  const rnd = seeded(seed);
  lumps.forEach(([x, y, r], i) => {
    const pts = lumpPts(x, y, r, rnd);
    path(c, pts);
    if (heat === 0) c.fillStyle = i % 2 ? RP.coal : RP.coalHi;
    else if (heat === 1) c.fillStyle = i % 3 === 0 ? RP.fire0 : i % 2 ? RP.coal : RP.coalHi;
    else c.fillStyle = i % 3 === 0 ? RP.coal : i % 2 ? RP.fire1 : RP.fire2;
    c.fill();
    if (heat > 0) {
      // the glowing cracks between the lumps
      clipped(
        c,
        () => path(c, pts),
        () => {
          c.fillStyle = radial(c, x, y + r * 0.3, 0, r * 1.2, [
            [0, withAlpha(heat === 2 ? RP.fire3 : RP.fire1, heat === 2 ? 0.8 : 0.45)],
            [1, withAlpha(RP.fire0, 0)],
          ]);
          c.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
        },
      );
    }
    path(c, pts);
    outline(c, 0.9, heat > 0 ? WARM : OUT);
  });
}

// ===================================================== VHALDRIM: segments

/** Segment plate dimensions (superellipse). */
const SA = 28;
const SB = 27;
const SP = 2.8;

/** The segment silhouette, with the rear edge drawn out to a shallow point like a scale. */
const SEG_SIL: Pt[] = superPts(SA, SB, SP, 28).map(([x, y]) => {
  if (x >= 0) return [x, y] as Pt;
  const k = 1 - Math.abs(y) / SB;
  return [x - 4 * k * k, y] as Pt;
});

type SegKind = 'a' | 'b' | 'glow' | 'burn';

interface SegLook {
  seam: string; // light showing through the seams
  seamHi: string;
  bladeLit: string;
  bladeShade: string;
}

const LOOK: Record<SegKind, SegLook> = {
  a: { seam: RP.ice1, seamHi: RP.ice2, bladeLit: RP.iceRim, bladeShade: RP.ice1 },
  b: { seam: RP.ice1, seamHi: RP.ice2, bladeLit: RP.iceRim, bladeShade: RP.ice1 },
  glow: { seam: RP.ice2, seamHi: RP.iceEye, bladeLit: RP.iceRim, bladeShade: RP.iceEye },
  burn: { seam: RP.fire1, seamHi: RP.fire3, bladeLit: RP.ice3, bladeShade: RP.ice1 },
};

/** One flank plate on side s (-1 = left/up, +1 = right/down) between x0 and x1. */
function flankPlate(s: number, x0: number, x1: number, a = SA, b = SB, p = SP, inner = 12.5, inset = 0.9): Pt[] {
  const outer: Pt[] = [];
  const n = 6;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    outer.push([x, s * Math.max(inner + 3, halfW(x, a, b, p) * inset)]);
  }
  // chamfered ends so the seams form a lattice
  return [[x0 + 3, s * inner], ...outer, [x1 - 3, s * inner]];
}

/** The dorsal blade, seen from above: a narrow swept-back lens, tip behind. */
function dorsalBlade(c: Ctx, x0: number, x1: number, wid: number, look: SegLook, glowOn: boolean): void {
  const pts: Pt[] = [
    [x0, 0],
    [x0 - (x0 - x1) * 0.25, -wid],
    [x0 - (x0 - x1) * 0.66, -wid * 0.8],
    [x1, 0],
    [x0 - (x0 - x1) * 0.66, wid * 0.8],
    [x0 - (x0 - x1) * 0.25, wid],
  ];
  // the blade rises from its root (x0) to its tip (x1): its shadow is cast down-right
  const h = (x: number): number => Math.max(0, Math.min(1, (x0 - x) / (x0 - x1))) * 1.35;
  path(
    c,
    pts.map(([x, y]) => [x + SHX * h(x), y + SHY * h(x)] as Pt),
  );
  c.fillStyle = withAlpha(RP.ice0, 0.5);
  c.fill();
  if (glowOn) additive(c, () => glow(c, (x0 + x1) / 2, 0, (x0 - x1) * 0.75, RP.ice2, 0.9));
  const top: Pt[] = [pts[0], pts[1], pts[2], pts[3]];
  const bot: Pt[] = [pts[3], pts[4], pts[5], pts[0]];
  path(c, top);
  c.fillStyle = look.bladeLit;
  c.fill();
  path(c, bot);
  c.fillStyle = look.bladeShade;
  c.fill();
  // the edge of the blade catches the light
  line(c, [pts[0], pts[3]]);
  c.strokeStyle = glowOn ? RP.iceRim : withAlpha(RP.ice1, 0.9);
  c.lineWidth = 0.8;
  c.stroke();
  path(c, pts);
  outline(c, 1.4);
}

function segment(kind: SegKind) {
  const look = LOOK[kind];
  const glowOn = kind === 'glow';
  const burn = kind === 'burn';
  const rnd = seeded(kind === 'b' ? 23 : 11);
  return wrap((c) => {
    // side spines (under the plate) and their ground shadows
    const spineX = kind === 'b' ? -4 : -6;
    const spines: [number, number, number, number, number][] = [];
    for (const s of [-1, 1]) {
      spines.push([spineX + 16, s * 17, Math.atan2(s * 9, -12), 13, 3.4]);
      spines.push([spineX, s * 16, Math.atan2(s * 15, -16), kind === 'b' && s > 0 ? 19 : 24, 4.6]);
    }
    const drawSpines = (): void => {
      for (const [x, y, a, l, b] of spines) shardShadow(c, x, y, a, l, b, 0.3, 0.45);
      if (glowOn)
        additive(c, () => {
          for (const [x, y, a, l] of spines) glow(c, x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, l * 0.6, RP.ice2, 0.9);
        });
      for (const [x, y, a, l, b] of spines) {
        if (glowOn) shard(c, x, y, a, l, b, false, 1.3, RP.iceRim, RP.iceEye);
        else if (burn) shard(c, x, y, a, l * 0.85, b, false, 1.3, RP.ice3, RP.ice1);
        else shard(c, x, y, a, l, b, false, 1.3);
      }
    };
    // navy core body
    const sil = (): void => path(c, SEG_SIL);
    sil();
    c.fillStyle = radial(c, -4, 0, 4, 32, [
      [0, RP.glare0],
      [0.7, RP.ice0],
      [1, RP.ice0],
    ]);
    c.fill();
    // light from the core showing through the seams
    clipped(c, sil, () => {
      c.fillStyle = radial(c, -2, 0, 0, 30, [
        [0, look.seamHi],
        [0.45, look.seam],
        [1, withAlpha(look.seam, 0.15)],
      ]);
      path(c, scaleAbout(SEG_SIL, 0.93));
      c.fill();
    });
    if (glowOn || burn) additive(c, () => glow(c, -2, 0, 30, burn ? RP.fire1 : RP.ice2, burn ? 0.55 : 0.6));
    // the plates
    const plates: Pt[][] = [
      flankPlate(-1, -24, 3),
      flankPlate(1, -24, 3),
      flankPlate(-1, 6, 25.5),
      flankPlate(1, 6, 25.5),
    ];
    const dorsal: Pt[] = [
      [-30, 0],
      [-24, -9.5],
      [-6, -11],
      [14, -10.5],
      [25, -5],
      [27, 0],
      [25, 5],
      [14, 10.5],
      [-6, 11],
      [-24, 9.5],
    ];
    const plateFill = (pts: Pt[]): CanvasGradient | undefined => {
      if (!burn) return undefined;
      const b = bbox(pts);
      return linear(c, 0, b.y0, 0, b.y1, [
        [0, RP.ice3],
        [0.55, RP.ice2],
        [1, '#9fb7cf'],
      ]);
    };
    // front plates first: they are the underlap
    for (const p of plates.slice(2)) gem(c, p, { core: 0.25, lw: 1.1, facet: 0.8, fill: plateFill(p) });
    for (const p of plates.slice(0, 2)) gem(c, p, { core: 0.45, coreK: 0.6, lw: 1.2, fill: plateFill(p) });
    gem(c, dorsal, { core: 0.6, coreK: 0.55, lw: 1.3, apex: [-6, -3], fill: plateFill(dorsal) });
    // rime frost speckle on the plates
    clipped(c, sil, () => {
      c.fillStyle = withAlpha(RP.iceRim, 0.75);
      for (let i = 0; i < 14; i++) {
        const x = -26 + rnd() * 44;
        const y = (rnd() - 0.5) * 44;
        circle(c, x, y, 0.35 + rnd() * 0.45);
        c.fill();
      }
    });
    if (kind === 'b') {
      // old wounds: a long gouge across a flank and a chipped plate
      scar(c, [[-20, 13], [-12, 17.5], [-3, 20], [2, 19]]);
      scar(c, [[-15, -14], [-9, -18.5]]);
    } else if (kind === 'a') {
      scar(c, [[-18, -15], [-10, -19.5], [-2, -21]]);
    }
    if (burn) {
      // melting: cracks running with molten light, wet sheen, drips off the edges
      const hot: Pt[][] = [
        [[-22, -4], [-14, -8], [-8, -6], [-2, -12], [2, -19]],
        [[-16, 6], [-9, 4], [-4, 9], [0, 15], [-3, 21]],
        [[-26, 1], [-20, 0], [-14, 2]],
      ];
      for (const h of hot) {
        line(c, h);
        c.strokeStyle = withAlpha(RP.fire1, 0.45);
        c.lineWidth = 5;
        c.stroke();
        line(c, h);
        c.strokeStyle = WARM;
        c.lineWidth = 2.4;
        c.stroke();
        line(c, h);
        c.strokeStyle = RP.fire1;
        c.lineWidth = 1.4;
        c.stroke();
        line(c, h);
        c.strokeStyle = RP.fire3;
        c.lineWidth = 0.5;
        c.stroke();
      }
      // drips of meltwater at the flanks
      for (const [x, s, l] of [
        [-16, -1, 5],
        [-6, -1, 3.5],
        [-12, 1, 4.5],
        [0, 1, 3],
      ] as [number, number, number][]) {
        const y = s * (halfW(x, SA, SB, SP) - 0.5);
        c.beginPath();
        c.moveTo(x - 1.6, y);
        c.quadraticCurveTo(x - 1.4, y + s * l * 0.7, x, y + s * l);
        c.quadraticCurveTo(x + 1.4, y + s * l * 0.7, x + 1.6, y);
        c.closePath();
        c.fillStyle = RP.ice3;
        c.fill();
        outline(c, 0.9);
      }
      // wet gloss
      c.fillStyle = withAlpha('#ffffff', 0.7);
      ellipse(c, -14, -15, 4, 1.1, -0.3);
      c.fill();
      ellipse(c, -10, 3, 3, 0.9, -0.2);
      c.fill();
    }
    sil();
    outline(c, 2.1);
    drawSpines();
    // the dorsal blade, its shadow falling on the plates
    if (kind === 'b') dorsalBlade(c, 10, -32, 3.4, look, glowOn);
    else dorsalBlade(c, 12, -34, 3.6, look, glowOn);
    if (glowOn) {
      sparkle(c, -31, 0, 2.6, RP.iceRim);
      sparkle(c, -22, -30, 2.2, RP.iceRim);
      sparkle(c, -22, 30, 2.2, RP.iceRim);
    }
    if (burn) {
      // steam lifting off the melt
      puff(c, -10, -6, 10, 0.55);
      puff(c, 4, 8, 8, 0.45);
      puff(c, -22, 10, 7, 0.4);
    }
  });
}

// ========================================================= VHALDRIM: head

type HeadKind = 'a' | 'b' | 'c';

/** The left half of the snout (y < 0); the right half is its mirror. */
const SNOUT_L: Pt[] = [
  [-14, -0.5],
  [-7, -20],
  [3, -26.5],
  [16, -26],
  [27, -20],
  [39, -15],
  [51, -11.5],
  [60, -8],
  [65, -3.5],
  [66, -0.5],
];

const REAR_SKULL: Pt[] = [
  [8, -24],
  [-6, -29],
  [-22, -30],
  [-34, -25],
  [-41, -13],
  [-43, 0],
  [-41, 13],
  [-34, 25],
  [-22, 30],
  [-6, 29],
  [8, 24],
];

/** Crown horns, left side: [polyline, root width]. */
const HORNS: [Pt[], number][] = [
  [[[-12, -25], [-24, -32], [-36, -36], [-49, -36.5]], 8],
  [[[-28, -20], [-38, -23], [-49, -22]], 6.5],
  [[[-38, -9], [-45, -9.5], [-49.5, -8]], 4.5],
  [[[2, -24], [-10, -33], [-26, -40], [-38, -43.5], [-49, -44.5]], 11],
];

function horn(c: Ctx, pts: Pt[], w0: number, s: number, chipped: boolean): void {
  const p = s > 0 ? flipY(pts) : pts;
  const { poly, left, right } = limbPoly(p, w0, chipped ? 3 : 0.4);
  const b = bbox(poly);
  path(c, poly);
  c.fillStyle = iceGrad(c, b.y0 - 2, b.y1 + 2);
  c.fill();
  clipped(
    c,
    () => path(c, poly),
    () => {
      // lit half / shaded half along the horn's ridge
      const litSide = s < 0 ? left : right;
      const darkSide = s < 0 ? right : left;
      const half = (side: Pt[], col: string): void => {
        c.beginPath();
        c.moveTo(side[0][0], side[0][1]);
        for (let i = 1; i < side.length; i++) c.lineTo(side[i][0], side[i][1]);
        for (let i = p.length - 1; i >= 0; i--) c.lineTo(p[i][0], p[i][1]);
        c.closePath();
        c.fillStyle = col;
        c.fill();
      };
      half(litSide, withAlpha(RP.iceRim, 0.42));
      half(darkSide, withAlpha(RP.ice0, 0.3));
      line(c, p);
      c.strokeStyle = withAlpha(RP.iceRim, 0.8);
      c.lineWidth = 0.7;
      c.stroke();
    },
  );
  path(c, poly);
  outline(c, 1.4);
}

function hornShadow(c: Ctx, pts: Pt[], w0: number, s: number): void {
  const p = s > 0 ? flipY(pts) : pts;
  const n = p.length;
  const raised = p.map(([x, y], i) => [x + SHX * 0.6 * (i / (n - 1)), y + SHY * 0.6 * (i / (n - 1))] as Pt);
  path(c, limbPoly(raised, w0, 0.4).poly);
  c.fillStyle = withAlpha(RP.ice0, 0.3);
  c.fill();
}

function head(kind: HeadKind) {
  const open = kind === 'b' ? 0.3 : 0;
  const spent = kind === 'c';
  return wrap((c) => {
    // ground shadows of the horns, the skull, then the crown of horns over its edge
    for (const s of [-1, 1]) for (const [h, w] of HORNS) hornShadow(c, h, w, s);
    gem(c, REAR_SKULL, { core: 0.9, coreK: 0.7, apex: [-24, -6], lw: 1.9 });
    // collar seams glowing on the skull
    for (const s of [-1, 1]) {
      line(c, [[-38, s * 6], [-28, s * 14], [-14, s * 18], [-6, s * 26]]);
      c.strokeStyle = withAlpha(RP.ice2, 0.8);
      c.lineWidth = 1.4;
      c.stroke();
    }
    for (const s of [-1, 1]) HORNS.forEach(([h, w], i) => horn(c, h, w, s, s < 0 && i === 0));
    // the two snout halves hinge just behind the eyes
    const half = (s: number, fn: (m: (p: Pt) => Pt) => void): void => fn(rot(-6, s * 4, s * open));
    // throat between the open halves
    if (open > 0) {
      const lt = rot(-6, -4, -open)([66, -0.5]);
      const rt = rot(-6, 4, open)([66, 0.5]);
      const mouth: Pt[] = [[-8, 0], rot(-6, -4, -open)([20, -1]), lt, [62, 0], rt, rot(-6, 4, open)([20, 1])];
      path(c, mouth);
      c.fillStyle = radial(c, 26, 0, 2, 40, [
        [0, RP.iceRim],
        [0.3, RP.iceEye],
        [0.6, RP.ice2],
        [1, RP.ice0],
      ]);
      c.fill();
      outline(c, 1.6);
      additive(c, () => {
        glow(c, 30, 0, 34, RP.ice2, 0.9);
        glow(c, 50, 0, 17, RP.iceEye, 0.7);
      });
    }
    for (const s of [-1, 1]) {
      half(s, (m) => {
        const pts = (s < 0 ? SNOUT_L : flipY(SNOUT_L)).map(m);
        gem(c, pts, { core: 0.55, coreK: 0.55, apex: m([22, s * 12]), lw: 1.8 });
        // brow plate over the eye, and a cheek plate
        const bp = ([[6, -20.5], [18, -24], [30, -18.5], [19, -15.5]] as Pt[]).map(([x, y]) => m([x, s < 0 ? y : -y]));
        gem(c, bp, { lw: 1.2, facet: 1.2 });
        const cp = ([[34, -12], [46, -10.5], [56, -8], [44, -7]] as Pt[]).map(([x, y]) => m([x, s < 0 ? y : -y]));
        gem(c, cp, { lw: 1, facet: 1.2, rim: false });
        // inner teeth when open
        if (open > 0) {
          for (let i = 0; i < 8; i++) {
            const x = 14 + i * 6.5;
            const [bx, by] = m([x, s * -1]);
            shard(c, bx, by, s < 0 ? Math.PI / 2 - open + 0.25 : -Math.PI / 2 + open - 0.25, 3.8 + (i === 5 ? 2 : 0), 1.5, false, 1);
          }
        }
        // tusk at the jaw's edge
        const [tx, ty] = m([40, s * 14.5]);
        shard(c, tx, ty, s * (0.9 + open), 8.5, 2.6, false, 1.2);
        // nostril
        const [nx, ny] = m([57, s * 4.5]);
        c.fillStyle = RP.ice0;
        ellipse(c, nx, ny, 3, 1.1, s * 0.35 + s * open);
        c.fill();
        // eye
        const [ex, ey] = m([21, s * 18]);
        const er = s * 0.3 + s * open;
        if (spent) dimEye(c, ex, ey, 7, 3, er);
        else {
          // cold fire streaming back from the eye
          additive(c, () => {
            for (const k of [-1, 0, 1]) {
              const p0 = m([16, s * (18 + k * 1.2)]);
              const p1 = m([2, s * (21 + k * 3)]);
              const p2 = m([-8, s * (22 + k * 5)]);
              c.beginPath();
              c.moveTo(p0[0], p0[1]);
              c.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]);
              c.strokeStyle = withAlpha(RP.ice2, 0.55);
              c.lineWidth = 2.4 - Math.abs(k);
              c.stroke();
            }
          });
          eye(c, ex, ey, 7, 3, { rot: er, socket: 1.4, blaze: true, halo: 1 });
        }
        // brow slash
        const b0 = m([10, s * 12.5]);
        const b1 = m([30, s * 14.5]);
        line(c, [b0, b1]);
        c.lineCap = 'round';
        outline(c, 1.8);
        c.lineCap = 'butt';
      });
    }
    // central ridge plate along the top of the skull (over the seam when closed)
    const ridge: Pt[] =
      open > 0
        ? [[-42, 0], [-32, -7], [-14, -8.5], [-4, -5], [-1, 0], [-4, 5], [-14, 8.5], [-32, 7]]
        : [[-42, 0], [-32, -7], [-10, -8.5], [16, -7], [38, -4.5], [52, -1.5], [54, 0], [52, 1.5], [38, 4.5], [16, 7], [-10, 8.5], [-32, 7]];
    gem(c, ridge, { core: 0.4, lw: 1.4, apex: [-12, -3] });
    // the first blades of the dorsal ridge start on the skull
    const look = spent ? LOOK.a : LOOK.a;
    dorsalBlade(c, -4, -30, 3.2, look, false);
    dorsalBlade(c, -28, -49, 2.6, look, false);
    // an old scar across the left brow
    scar(c, [[0, -12], [10, -18], [22, -21], [32, -24]].map((p) => rot(-6, -4, -open)(p as Pt)));
    if (spent) {
      // cracks across the skull, frost steaming off
      const cracks: Pt[][] = [
        [[-36, -4], [-26, -10], [-18, -7], [-10, -14], [-2, -12]],
        [[-30, 12], [-20, 16], [-12, 12], [0, 19], [10, 16]],
        [[14, -4], [22, -9], [30, -6], [38, -10]],
        [[18, 5], [26, 9], [36, 7]],
        [[-20, -2], [-12, 3], [-4, 1]],
      ];
      for (const cr of cracks) crack(c, cr, 1.3);
      puff(c, -14, -6, 14, 0.6);
      puff(c, 18, 6, 12, 0.55);
      puff(c, 40, -6, 9, 0.45);
      puff(c, -30, 14, 9, 0.4);
      sparkle(c, 6, -2, 1.6, RP.iceRim, 0.8);
    } else if (open > 0) {
      // the frost breath leaving the throat
      additive(c, () => glow(c, 58, 0, 11, RP.iceRim, 0.9));
      puff(c, 64, -4, 6, 0.8, '#ffffff', false);
      puff(c, 64, 5, 5, 0.7, '#ffffff', false);
      sparkle(c, 60, -10, 2.2);
      sparkle(c, 66, 9, 1.8);
      sparkle(c, 52, 1, 1.6);
    } else {
      // a slow cold breath from the nostrils
      puff(c, 65, -6, 4, 0.75);
      puff(c, 65, 6, 4, 0.75);
      sparkle(c, 66, -9, 1.3, RP.iceRim, 0.9);
    }
  });
}

// ========================================================= VHALDRIM: tail

/** A small plate of the tail: like a segment, scaled down. */
function tailPlate(c: Ctx, cx: number, a: number, b: number, seed: number): void {
  const sil = superPts(a, b, SP, 22, cx, 0).map(([x, y]) => {
    if (x >= cx) return [x, y] as Pt;
    const k = 1 - Math.abs(y) / b;
    return [x - 3 * k * k, y] as Pt;
  });
  const spineA = Math.PI / 2 + 0.6;
  for (const s of [-1, 1]) shardShadow(c, cx - a * 0.2, s * b * 0.78, s * spineA, b * 0.42, b * 0.15, 0.5);
  for (const s of [-1, 1]) shard(c, cx - a * 0.2, s * b * 0.78, s * spineA, b * 0.42, b * 0.15, false, 1.1);
  path(c, sil);
  c.fillStyle = RP.ice0;
  c.fill();
  clipped(
    c,
    () => path(c, sil),
    () => {
      c.fillStyle = radial(c, cx, 0, 0, a, [
        [0, RP.ice2],
        [0.6, RP.ice1],
        [1, withAlpha(RP.ice1, 0.2)],
      ]);
      path(c, scaleAbout(sil, 0.93, cx, 0));
      c.fill();
    },
  );
  const inner = b * 0.42;
  for (const s of [-1, 1]) {
    const pts = flankPlate(s, cx - a * 0.8, cx + a * 0.85, a, b, SP, inner).map(([x, y]) => [x, y] as Pt);
    // flankPlate assumes a plate centred on 0: re-centre its outer edge
    const fixed = pts.map(([x, y]) => (Math.abs(y) > inner + 0.01 ? ([x, s * Math.max(inner + 2, halfW(x - cx, a, b, SP) * 0.9)] as Pt) : ([x, y] as Pt)));
    gem(c, fixed, { core: 0.4, lw: 1.1 });
  }
  gem(c, [[cx - a - 2, 0], [cx - a * 0.7, -inner + 1.5], [cx + a * 0.6, -inner + 1], [cx + a, 0], [cx + a * 0.6, inner - 1], [cx - a * 0.7, inner - 1.5]], {
    core: 0.55,
    lw: 1.2,
  });
  const rnd = seeded(seed);
  c.fillStyle = withAlpha(RP.iceRim, 0.75);
  for (let i = 0; i < 6; i++) {
    circle(c, cx + (rnd() - 0.5) * a * 1.4, (rnd() - 0.5) * b * 1.4, 0.4 + rnd() * 0.4);
    c.fill();
  }
  path(c, sil);
  outline(c, 1.9);
  dorsalBlade(c, cx + a * 0.4, cx - a * 1.05, b * 0.13, LOOK.a, false);
}

const CLUB: Pt[] = [
  [-42, -6],
  [-46, -14],
  [-56, -17],
  [-66, -14],
  [-72, -6],
  [-73, 3],
  [-68, 12],
  [-58, 17],
  [-47, 14],
  [-42, 6],
];

function tail(c: Ctx): void {
  c.save();
  c.lineJoin = 'miter';
  c.miterLimit = 3;
  // the club: a heavy knot of ice with spikes, drawn first (it lies behind)
  const spikes: [number, number, number, number, number][] = [
    [-50, -15, -1.75, 8, 3.2],
    [-62, -15, -2.3, 9, 3.4],
    [-71, -7, -2.75, 7, 3],
    [-72, 4, 2.85, 6, 3],
    [-63, 14, 2.3, 9, 3.4],
    [-51, 15, 1.8, 8, 3.2],
  ];
  for (const [x, y, a, l, b] of spikes) shardShadow(c, x, y, a, l, b, 0.6);
  for (const [x, y, a, l, b] of spikes) shard(c, x, y, a, l, b, false, 1.2);
  gem(c, CLUB, { dark: true, core: 0.9, coreK: 0.6, apex: [-60, -5], lw: 1.9 });
  // a big crystal boss on the club
  gem(c, [[-52, -6], [-58, -10], [-65, -6], [-66, 2], [-60, 7], [-53, 4]], { core: 0.3, lw: 1.3, apex: [-60, -3] });
  scar(c, [[-48, 9], [-54, 12], [-60, 11.5]]);
  // tapering plates, back to front, each over the one behind
  tailPlate(c, -34, 12, 11, 3);
  tailPlate(c, -16, 15, 15.5, 5);
  tailPlate(c, 4, 19, 21, 7);
  c.restore();
}

// ========================================================= VHALDRIM: eggs, mound, shards

function egg(cracked: boolean) {
  return wrap((c) => {
    footMound(c, 0, 0.5, 13, 3.6);
    const body = (): void => {
      c.beginPath();
      c.moveTo(0, -33);
      c.bezierCurveTo(8, -33, 12.5, -18, 12.5, -10);
      c.bezierCurveTo(12.5, -2, 7, 1.5, 0, 1.5);
      c.bezierCurveTo(-7, 1.5, -12.5, -2, -12.5, -10);
      c.bezierCurveTo(-12.5, -18, -8, -33, 0, -33);
      c.closePath();
    };
    if (cracked) additive(c, () => glow(c, 0, -14, 22, RP.ice2, 0.8));
    body();
    c.fillStyle = linear(c, -10, -30, 10, 0, [
      [0, RP.ice3],
      [0.5, RP.ice2],
      [1, RP.ice1],
    ]);
    c.fill();
    clipped(c, body, () => {
      // the life inside: a curled little coil and its glow
      c.fillStyle = radial(c, 0, -12, 0, 12, [
        [0, withAlpha(cracked ? RP.iceRim : RP.ice2, cracked ? 1 : 0.7)],
        [0.5, withAlpha(cracked ? RP.iceEye : RP.ice1, cracked ? 0.8 : 0.4)],
        [1, withAlpha(RP.ice1, 0)],
      ]);
      c.fillRect(-13, -26, 26, 26);
      c.beginPath();
      c.arc(0, -12, 6, -0.5, Math.PI * 1.55);
      c.arc(-1.5, -12.5, 2.6, Math.PI * 1.55, Math.PI * 0.4, true);
      c.strokeStyle = withAlpha(RP.ice0, cracked ? 0.75 : 0.5);
      c.lineWidth = 2.4;
      c.lineCap = 'round';
      c.stroke();
      c.fillStyle = withAlpha(RP.ice0, cracked ? 0.8 : 0.55);
      circle(c, 4.6, -16.5, 2.2);
      c.fill();
      if (cracked) {
        c.fillStyle = RP.iceRim;
        circle(c, 5.2, -17, 0.9);
        c.fill();
      }
      // frost: a white bloom at the top and fine speckle
      c.fillStyle = linear(c, 0, -34, 0, -18, [
        [0, withAlpha(RP.iceRim, 0.85)],
        [1, withAlpha(RP.iceRim, 0)],
      ]);
      c.fillRect(-14, -34, 28, 18);
      const rnd = seeded(cracked ? 9 : 8);
      c.fillStyle = withAlpha('#ffffff', 0.85);
      for (let i = 0; i < 26; i++) {
        circle(c, (rnd() - 0.5) * 24, -32 + rnd() * 32, 0.3 + rnd() * 0.5);
        c.fill();
      }
      // shaded right side
      c.fillStyle = linear(c, -2, 0, 14, 0, [
        [0, withAlpha(RP.ice0, 0)],
        [1, withAlpha(RP.ice0, 0.4)],
      ]);
      c.fillRect(-2, -34, 16, 36);
      // faint facet lines
      c.strokeStyle = withAlpha(RP.iceRim, 0.35);
      c.lineWidth = 0.6;
      line(c, [[-4, -33], [-6, -20], [-2, -8], [-5, 2]]);
      c.stroke();
      line(c, [[-6, -20], [6, -24], [12, -14]]);
      c.stroke();
    });
    innerRim(c, body, 1.1, 1.4);
    if (cracked) {
      const cr: Pt[][] = [
        [[-12, -14], [-7, -17], [-4, -13], [1, -19], [5, -15], [9, -20], [12.3, -17]],
        [[1, -19], [0, -26], [3, -31]],
        [[-4, -13], [-6, -7], [-3, -2]],
        [[5, -15], [7, -9]],
      ];
      additive(c, () => {
        for (const p of cr) {
          line(c, p);
          c.strokeStyle = withAlpha(RP.ice2, 0.8);
          c.lineWidth = 3.4;
          c.stroke();
        }
      });
      for (const p of cr) {
        line(c, p);
        c.strokeStyle = OUT;
        c.lineWidth = 1.5;
        c.stroke();
        line(c, p);
        c.strokeStyle = RP.iceRim;
        c.lineWidth = 0.8;
        c.stroke();
      }
    }
    body();
    outline(c, 1.6);
    if (cracked) {
      // chips popping off the shell
      shard(c, -9, -30, -2.3, 4, 1.6, false, 1);
      shard(c, 9, -31, -0.7, 3.5, 1.4, false, 1);
      sparkle(c, 0, -36, 2.2);
      sparkle(c, -13, -24, 1.5);
      sparkle(c, 13, -27, 1.5);
    } else {
      sparkle(c, -5, -26, 1.6, RP.iceRim, 0.9);
    }
  });
}

/** A thrown block of glacier ice in 3/4 view, with a snow crust. */
function iceBlock(c: Ctx, x: number, y: number, s: number, tilt: number, seed: number): void {
  const rnd = seeded(seed);
  const m = rot(0, 0, tilt, x, y);
  const j = (): number => (rnd() - 0.5) * 2 * s * 0.12;
  const top: Pt[] = ([[-6 + j(), -6 + j()], [3 + j(), -8 + j()], [7 + j(), -4 + j()], [-2 + j(), -2 + j()]] as Pt[]).map(([px, py]) => m([px * s, py * s]));
  const front: Pt[] = [top[0], top[3], m([-2 * s, 5 * s]), m([-6 * s, 2.5 * s])];
  const side: Pt[] = [top[3], top[2], m([7 * s, 3.5 * s]), m([-2 * s, 5 * s])];
  // contact shadow on the snow
  ellipse(c, x + s, y + 4 * s, 9 * s, 2.6 * s);
  c.fillStyle = withAlpha(RP.snow4, 0.5);
  c.fill();
  gem(c, front, { fill: RP.ice2, core: 0.5, lw: 1.3, rim: false });
  gem(c, side, { fill: RP.ice1, core: 0.6, lw: 1.3, rim: false });
  gem(c, top, { fill: RP.ice3, lw: 1.3, facet: 0.6 });
  // snow crust on top
  const crust = top.map((p) => lerp(centroid(top), p, 0.7));
  path(c, crust);
  c.fillStyle = RP.snow0;
  c.fill();
}

/** Lumps of churned snow along an ellipse. */
function churn(c: Ctx, cx: number, cy: number, rx: number, ry: number, n: number, r: number, seed: number, from = 0, to = TAU): void {
  const rnd = seeded(seed);
  const lumps: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * (i + rnd() * 0.6)) / n;
    const k = 0.8 + rnd() * 0.45;
    lumps.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, r * (0.45 + rnd() * 0.8)]);
    if (rnd() < 0.5) lumps.push([cx + Math.cos(a + 0.1) * rx * (k + 0.25), cy + Math.sin(a + 0.1) * ry * (k + 0.25), r * (0.3 + rnd() * 0.3)]);
  }
  lumps.sort((p, q) => p[1] - q[1]);
  for (const [x, y, rr] of lumps) {
    // clods: a lumpy, slightly angular heap rather than a disc
    const pts = lumpPts(x, y, rr, rnd);
    path(c, shift(pts, 0.8, 1.4));
    c.fillStyle = withAlpha(RP.snow4, 0.75);
    c.fill();
    path(c, pts);
    c.fillStyle = RP.snow2;
    c.fill();
    path(c, scaleAbout(pts, 0.72, x - rr * 0.2, y - rr * 0.3));
    c.fillStyle = RP.snow0;
    c.fill();
  }
}

function coilMound(c: Ctx): void {
  c.save();
  c.lineJoin = 'miter';
  // trampled, shaded ring
  ellipse(c, 0, 2, 64, 44);
  c.fillStyle = radial(c, 0, 2, 20, 64, [
    [0, withAlpha(RP.snow3, 0.9)],
    [0.75, withAlpha(RP.snow2, 0.7)],
    [1, withAlpha(RP.snow2, 0)],
  ]);
  c.fill();
  // cracks running out across the snow
  c.lineCap = 'round';
  const rnd = seeded(41);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + rnd() * 0.4;
    const pts: Pt[] = [];
    let r = 26;
    let aa = a;
    for (let k = 0; k < 4; k++) {
      pts.push([Math.cos(aa) * r, Math.sin(aa) * r * 0.66]);
      r += 7 + rnd() * 6;
      aa += (rnd() - 0.5) * 0.35;
    }
    line(c, pts);
    c.strokeStyle = withAlpha(RP.snow4, 0.9);
    c.lineWidth = 1.4;
    c.stroke();
  }
  // back rim of churned snow
  churn(c, 0, -2, 40, 25, 9, 9, 7, Math.PI * 1.02, Math.PI * 1.98);
  // the hole: broken crust over dark ice and a navy deep
  const hole = (): void => ellipse(c, 0, 0, 31, 17);
  hole();
  c.fillStyle = radial(c, 3, 5, 2, 32, [
    [0, RP.ice0],
    [0.45, RP.glare0],
    [0.8, RP.ice1],
    [1, RP.ice2],
  ]);
  c.fill();
  clipped(c, hole, () => {
    // a glint of the coil moving under the ice
    c.strokeStyle = withAlpha(RP.ice2, 0.8);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-18, 6);
    c.bezierCurveTo(-8, -2, 6, 12, 18, 2);
    c.stroke();
    c.strokeStyle = withAlpha(RP.iceEye, 0.7);
    c.lineWidth = 1;
    c.stroke();
    // inner lip shadow
    ellipse(c, 0, -5, 33, 16);
    c.strokeStyle = withAlpha(RP.ice0, 0.6);
    c.lineWidth = 6;
    c.stroke();
  });
  hole();
  outline(c, 1.6);
  // jagged broken crust around the lip
  const lip = seeded(5);
  for (let i = 0; i < 8; i++) {
    const a = ((i + lip() * 0.6) / 8) * TAU;
    const x = Math.cos(a) * 30;
    const y = Math.sin(a) * 16;
    const l = 4 + lip() * 6;
    const w = 3 + lip() * 4;
    // a tilted slab of broken crust
    path(c, [
      [x - Math.sin(a) * w, y + Math.cos(a) * w * 0.5],
      [x - Math.sin(a) * w * 0.6 - Math.cos(a) * l, y + Math.cos(a) * w * 0.3 - Math.sin(a) * l * 0.55],
      [x + Math.sin(a) * w * 0.7 - Math.cos(a) * l * 0.8, y - Math.cos(a) * w * 0.3 - Math.sin(a) * l * 0.45],
      [x + Math.sin(a) * w, y - Math.cos(a) * w * 0.5],
    ]);
    c.fillStyle = Math.sin(a) < 0 ? RP.ice2 : RP.snow0;
    c.fill();
    outline(c, 1);
  }
  // front rim of churned snow
  churn(c, 0, 4, 42, 24, 10, 10, 13, Math.PI * 0.02, Math.PI * 0.98);
  // thrown ice blocks
  iceBlock(c, -50, -18, 1.1, -0.3, 1);
  iceBlock(c, 46, -24, 0.9, 0.4, 2);
  iceBlock(c, 54, 16, 1.2, 0.15, 3);
  iceBlock(c, -42, 30, 1, -0.1, 4);
  iceBlock(c, 10, -38, 0.75, 0.6, 5);
  iceBlock(c, 20, 40, 0.7, -0.5, 6);
  iceBlock(c, -60, 6, 0.65, 0.2, 7);
  // scattered chips
  for (const [x, y, a] of [
    [-28, -32, 0.3],
    [34, -8, 1.1],
    [-14, 42, 0.7],
    [62, -4, 0.2],
    [-62, -26, 1.4],
  ] as [number, number, number][]) {
    path(c, [
      [x - 2, y],
      [x + Math.cos(a) * 2.5, y - 2],
      [x + 2.4, y + 1.2],
    ]);
    c.fillStyle = RP.ice3;
    c.fill();
    outline(c, 0.9);
  }
  c.restore();
}

const SHARDS: Pt[][] = [
  [[-11, 3], [-6, -4], [4, -8], [12, -6], [6, 2], [-3, 7]],
  [[-8, 8], [-9, -2], [-2, -11], [3, -4], [9, 5], [1, 10]],
  [[-10, -2], [-3, -9], [5, -7], [10, 1], [4, 9], [-6, 7]],
];

function iceShard(i: number) {
  return wrap((c) => {
    const pts = SHARDS[i];
    path(c, shift(pts, 1.5, 2.5));
    c.fillStyle = withAlpha(RP.ice0, 0.25);
    c.fill();
    gem(c, pts, { core: 0.7, coreK: 0.5, lw: 1.5 });
    const ce = centroid(pts);
    // a broken edge of the plate: frosted white chip line
    line(c, [lerp(ce, pts[1], 0.4), lerp(ce, pts[3], 0.5)]);
    c.strokeStyle = withAlpha(RP.iceRim, 0.8);
    c.lineWidth = 0.8;
    c.stroke();
    sparkle(c, pts[2][0] - 1, pts[2][1] + 2, 1.6, RP.iceRim, 0.95);
  });
}

// ============================================================= the Skyhearth

const BOWL_Y = -86;
const BOWL_RX = 60;
const BOWL_RY = 15;

interface Standing {
  x: number;
  y: number;
  h: number;
  w: number;
  lean: number;
  /** Which way its thickness shows: -1 left side, +1 right side. */
  side: number;
}

const BACK_STONES: Standing[] = [
  { x: -76, y: -16, h: 62, w: 22, lean: 13, side: 1 },
  { x: 76, y: -16, h: 58, w: 21, lean: -13, side: -1 },
  { x: -42, y: -26, h: 102, w: 27, lean: 9, side: 1 },
  { x: 42, y: -26, h: 94, w: 25, lean: -9, side: -1 },
];

const FRONT_STONES: Standing[] = [
  { x: -68, y: 0, h: 80, w: 29, lean: 16, side: 1 },
  { x: 68, y: 0, h: 76, w: 28, lean: -16, side: -1 },
  { x: -30, y: 12, h: 46, w: 27, lean: 5, side: 1 },
  { x: 31, y: 12, h: 42, w: 25, lean: -5, side: -1 },
];

/** A rough monolith: wider at the foot, a chipped rounded crown, leaning by `lean` at the top. */
function stonePts(s: Standing, seed: number): Pt[] {
  const { x, y, h, w, lean } = s;
  const rnd = seeded(seed);
  const at = (t: number, side: number): Pt => {
    const hw = w * (0.52 - 0.1 * t) * (0.94 + rnd() * 0.12);
    return [x + lean * Math.pow(t, 1.3) + side * hw, y - h * t];
  };
  const cx = x + lean;
  const top = y - h;
  return [
    at(0, -1),
    at(0.3, -1),
    at(0.62, -1),
    at(0.86, -1),
    [cx - w * 0.3, top + 3 + rnd() * 2],
    [cx - w * 0.08, top + rnd()],
    [cx + w * 0.06, top + 2.5 + rnd() * 2], // a chip out of the crown
    [cx + w * 0.22, top + 1 + rnd()],
    at(0.88, 1),
    at(0.6, 1),
    at(0.28, 1),
    [x + w * 0.5, y + 1],
  ];
}

/** The rough drum of stone the bowl sits on. */
function plinth(c: Ctx, lit: boolean): void {
  const body = (): void => path(c, [[-25, -6], [-27, -30], [-23, -52], [23, -52], [27, -30], [25, -6]]);
  body();
  c.fillStyle = linear(c, -26, 0, 26, 0, [
    [0, RP.slate3],
    [0.4, RP.slate2],
    [1, RP.slate0],
  ]);
  c.fill();
  clipped(c, body, () => {
    c.strokeStyle = withAlpha(RP.slate0, 0.7);
    c.lineWidth = 1.1;
    for (const y of [-38, -22]) {
      c.beginPath();
      c.ellipse(0, y, 27, 4, 0, 0, Math.PI);
      c.stroke();
    }
    if (lit) {
      c.fillStyle = linear(c, 0, -52, 0, -36, [
        [0, withAlpha(RP.fire1, 0.35)],
        [1, withAlpha(RP.fire1, 0)],
      ]);
      c.fillRect(-28, -52, 56, 16);
    }
  });
  body();
  outline(c, 1.6);
}

/** An archimedean spiral rune. */
function spiralPath(c: Ctx, x: number, y: number, r: number, turns: number, a0: number): void {
  c.beginPath();
  const n = Math.ceil(turns * 24);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = a0 + t * turns * TAU;
    const rr = r * t;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 1.15);
  }
}

function standingStone(c: Ctx, s: Standing, lit: boolean, i: number): void {
  const pts = stonePts(s, 90 + i * 7);
  const body = (): void => path(c, pts);
  body();
  c.fillStyle = linear(c, s.x - s.w * 0.6, s.y - s.h, s.x + s.w * 0.6, s.y, [
    [0, RP.slate3],
    [0.4, RP.slate2],
    [1, RP.slate1],
  ]);
  c.fill();
  clipped(c, body, () => {
    // its thickness: a shaded side face
    const sx = s.side > 0 ? s.x + s.w * 0.5 : s.x - s.w * 0.5;
    path(c, [
      [sx, s.y + 2],
      [sx + s.lean * 0.45 + s.side * 1, s.y - s.h * 0.52],
      [sx + s.lean - s.side * 2, s.y - s.h + 3],
      [sx + s.lean - s.side * 8, s.y - s.h + 6],
      [sx + s.lean * 0.45 - s.side * 7, s.y - s.h * 0.5],
      [sx - s.side * 6, s.y + 2],
    ]);
    c.fillStyle = withAlpha(s.side > 0 ? RP.slate0 : RP.slate3, s.side > 0 ? 0.55 : 0.4);
    c.fill();
    // ground contact
    c.fillStyle = linear(c, 0, s.y - 12, 0, s.y + 2, [
      [0, withAlpha(RP.slate0, 0)],
      [1, withAlpha(RP.slate0, 0.6)],
    ]);
    c.fillRect(s.x - s.w, s.y - 12, s.w * 2, 14);
    // weathering cracks
    const rnd = seeded(60 + i);
    c.strokeStyle = withAlpha(RP.slate0, 0.75);
    c.lineWidth = 1;
    for (let k = 0; k < 2; k++) {
      const x0 = s.x + (rnd() - 0.5) * s.w * 0.6 + s.lean * 0.6;
      const y0 = s.y - s.h * (0.7 + rnd() * 0.2);
      line(c, [[x0, y0], [x0 + (rnd() - 0.5) * 4, y0 + 6], [x0 + (rnd() - 0.5) * 6, y0 + 12]]);
      c.stroke();
    }
    if (lit) {
      // firelight on the inward face, and a wet sheen where the snow melted
      const fx = s.x + s.lean - Math.sign(s.x) * s.w * 0.5;
      additive(c, () => {
        c.fillStyle = radial(c, fx, s.y - s.h, 0, s.h * 0.8, [
          [0, withAlpha(RP.fire1, 0.32)],
          [1, withAlpha(RP.fire0, 0)],
        ]);
        c.fillRect(s.x - s.w - Math.abs(s.lean), s.y - s.h - 4, s.w * 2 + Math.abs(s.lean) * 2, s.h + 6);
      });
      c.strokeStyle = withAlpha(RP.snow2, 0.5);
      c.lineWidth = 0.9;
      line(c, [[s.x - s.w * 0.3 + s.lean * 0.8, s.y - s.h + 9], [s.x - s.w * 0.36 + s.lean * 0.5, s.y - s.h * 0.55]]);
      c.stroke();
    }
    // rim light
    c.save();
    c.translate(1.4, 1.4);
    body();
    c.restore();
    c.strokeStyle = withAlpha(RP.snow2, 0.35);
    c.lineWidth = 1.3;
    c.stroke();
  });
  body();
  outline(c, 1.7);
  // the spiral rune, carved
  const rx = s.x + s.lean * 0.42;
  const ry = s.y - s.h * 0.48;
  const rr = s.w * 0.27;
  const a0 = i * 1.3;
  if (lit) {
    additive(c, () => glow(c, rx, ry, rr * 2.6, RP.fire2, 0.7));
    spiralPath(c, rx, ry, rr, 2.4, a0);
    c.strokeStyle = WARM;
    c.lineWidth = 2.4;
    c.stroke();
    spiralPath(c, rx, ry, rr, 2.4, a0);
    c.strokeStyle = RP.brassHi;
    c.lineWidth = 1.2;
    c.stroke();
    // tick marks of the rune band
    c.fillStyle = RP.fire3;
    for (const dy of [-1, 1]) {
      circle(c, rx, ry + dy * (rr + 4), 1);
      c.fill();
    }
  } else {
    spiralPath(c, rx + 0.6, ry + 0.7, rr, 2.4, a0);
    c.strokeStyle = withAlpha(RP.slate3, 0.6);
    c.lineWidth = 1;
    c.stroke();
    spiralPath(c, rx, ry, rr, 2.4, a0);
    c.strokeStyle = withAlpha(RP.slate0, 0.9);
    c.lineWidth = 1.4;
    c.stroke();
    c.fillStyle = withAlpha(RP.slate0, 0.9);
    for (const dy of [-1, 1]) {
      circle(c, rx, ry + dy * (rr + 4), 0.9);
      c.fill();
    }
    // snow on its top
    const p = pts;
    snowCap(c, [p[3], p[4], p[5], p[6], p[7], p[8]], [0, 3.5, 5, 4.5, 3.5, 0], body, 1.3);
  }
}

function bowlBody(c: Ctx): void {
  c.beginPath();
  c.moveTo(-BOWL_RX, BOWL_Y);
  c.bezierCurveTo(-BOWL_RX + 2, BOWL_Y + 26, -24, BOWL_Y + 38, 0, BOWL_Y + 38);
  c.bezierCurveTo(24, BOWL_Y + 38, BOWL_RX - 2, BOWL_Y + 26, BOWL_RX, BOWL_Y);
  c.closePath();
}

function skyhearth(lit: boolean) {
  return (c: Ctx): void => {
    c.save();
    // the snowy rise the ring stands on
    ellipse(c, 0, -6, 86, 24);
    c.fillStyle = radial(c, -20, -14, 4, 90, [
      [0, RP.snow0],
      [0.7, RP.snow1],
      [1, withAlpha(RP.snow2, 0.9)],
    ]);
    c.fill();
    c.beginPath();
    c.ellipse(0, -6, 86, 24, 0, Math.PI * 1.02, Math.PI * 1.98);
    c.strokeStyle = withAlpha(OUT, 0.35);
    c.lineWidth = 1.2;
    c.stroke();
    if (lit) {
      additive(c, () => {
        c.save();
        c.scale(1, 0.32);
        glow(c, 0, -60 / 0.32, 90, RP.fire1, 0.35);
        c.restore();
      });
    }
    BACK_STONES.forEach((s, i) => standingStone(c, s, lit, i));
    plinth(c, lit);
    // the bowl
    bowlBody(c);
    c.fillStyle = linear(c, -BOWL_RX, 0, BOWL_RX, 0, [
      [0, RP.iron2],
      [0.25, RP.iron1],
      [0.65, RP.iron0],
      [1, RP.coal],
    ]);
    c.fill();
    clipped(
      c,
      () => bowlBody(c),
      () => {
        // hammered bands and soot
        c.strokeStyle = withAlpha('#000000', 0.45);
        c.lineWidth = 1.2;
        for (const x of [-36, -12, 12, 36]) {
          c.beginPath();
          c.moveTo(x * 1.55, BOWL_Y);
          c.quadraticCurveTo(x * 1.25, BOWL_Y + 22, x * 0.9, BOWL_Y + 40);
          c.stroke();
        }
        c.beginPath();
        c.ellipse(0, BOWL_Y + 12, BOWL_RX * 0.96, 12, 0, 0, Math.PI);
        c.strokeStyle = withAlpha(RP.iron3, 0.5);
        c.lineWidth = 1.4;
        c.stroke();
        // rivets on the band
        for (let k = -4; k <= 4; k++) {
          const a = Math.PI / 2 - k * 0.3;
          const x = Math.cos(a) * BOWL_RX * 0.96;
          const y = BOWL_Y + 12 + Math.sin(a) * 12;
          circle(c, x, y, 1.3);
          c.fillStyle = RP.iron3;
          c.fill();
          outline(c, 0.6, WARM);
        }
        // lit-left sheen
        c.fillStyle = linear(c, -BOWL_RX, 0, -30, 0, [
          [0, withAlpha(RP.iron3, 0.55)],
          [1, withAlpha(RP.iron3, 0)],
        ]);
        c.fillRect(-BOWL_RX, BOWL_Y, 32, 40);
        if (lit) {
          c.fillStyle = linear(c, 0, BOWL_Y, 0, BOWL_Y + 12, [
            [0, withAlpha(RP.fire1, 0.4)],
            [1, withAlpha(RP.fire1, 0)],
          ]);
          c.fillRect(-BOWL_RX, BOWL_Y, BOWL_RX * 2, 12);
        } else {
          // frost on the cold iron
          c.fillStyle = withAlpha(RP.snow2, 0.35);
          c.fillRect(-BOWL_RX, BOWL_Y, BOWL_RX * 2, 6);
        }
      },
    );
    bowlBody(c);
    outline(c, 1.9);
    // inside of the bowl
    ellipse(c, 0, BOWL_Y, BOWL_RX - 1, BOWL_RY - 1);
    c.fillStyle = lit
      ? radial(c, 0, BOWL_Y, 0, BOWL_RX, [
          [0, RP.fire3],
          [0.35, RP.fire2],
          [1, RP.fire0],
        ])
      : RP.iron0;
    c.fill();
    const inside = (): void => ellipse(c, 0, BOWL_Y, BOWL_RX - 1, BOWL_RY - 1);
    const lumps: [number, number, number][] = [];
    for (let i = 0; i < 11; i++) lumps.push([-46 + i * 9.2, BOWL_Y + 1 + (i % 2) * 3 - Math.abs(i - 5) * 0.2, 6]);
    for (let i = 0; i < 6; i++) lumps.push([-25 + i * 10, BOWL_Y - 3 + (i % 2) * 1.5, 5.5]);
    if (lit) {
      coals(c, lumps, 2, 17);
      additive(c, () => glow(c, 0, BOWL_Y - 6, 64, RP.fire1, 0.6));
    } else {
      clipped(c, inside, () => coals(c, lumps, 0, 17));
      // a drift of snow filling the bowl
      snowCap(
        c,
        [[-50, BOWL_Y - 1], [-38, BOWL_Y - 8], [-22, BOWL_Y - 12], [-4, BOWL_Y - 13.5], [14, BOWL_Y - 12.5], [32, BOWL_Y - 9], [46, BOWL_Y - 5], [52, BOWL_Y - 1]],
        [0, 6, 8, 9, 9, 7, 4, 0],
        undefined,
        1.4,
      );
    }
    // the thick rim, front over the coals
    c.beginPath();
    c.ellipse(0, BOWL_Y, BOWL_RX, BOWL_RY, 0, Math.PI, TAU);
    c.strokeStyle = OUT;
    c.lineWidth = 4.6;
    c.stroke();
    c.strokeStyle = RP.iron2;
    c.lineWidth = 2.2;
    c.stroke();
    c.beginPath();
    c.ellipse(0, BOWL_Y, BOWL_RX, BOWL_RY, 0, 0, Math.PI);
    c.strokeStyle = OUT;
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = RP.iron1;
    c.lineWidth = 3.2;
    c.stroke();
    c.beginPath();
    c.ellipse(0, BOWL_Y - 0.6, BOWL_RX, BOWL_RY, 0, Math.PI * 0.55, Math.PI * 0.95);
    c.strokeStyle = lit ? RP.fire3 : RP.iron3;
    c.lineWidth = 1;
    c.stroke();
    c.beginPath();
    c.ellipse(0, BOWL_Y + 0.6, BOWL_RX, BOWL_RY, 0, Math.PI * 0.05, Math.PI * 0.45);
    c.strokeStyle = withAlpha(lit ? RP.fire2 : RP.iron3, 0.6);
    c.lineWidth = 0.8;
    c.stroke();
    if (!lit) {
      // snow lying on the rim and icicles hanging off its front lip
      snowCap(c, [[-58, BOWL_Y - 4], [-50, BOWL_Y - 9.5], [-40, BOWL_Y - 12]], [0, 2.5, 0], undefined, 1.2);
      snowCap(c, [[36, BOWL_Y - 12.5], [48, BOWL_Y - 9.5], [58, BOWL_Y - 4]], [0, 2.5, 0], undefined, 1.2);
      const rnd = seeded(31);
      for (let k = 0; k < 13; k++) {
        const a = Math.PI * (0.1 + (k / 12) * 0.8);
        const x = Math.cos(a) * (BOWL_RX - 1);
        const y = BOWL_Y + Math.sin(a) * BOWL_RY + 2;
        const l = 4 + rnd() * 9 * Math.sin(a);
        const w = 1.4 + rnd() * 1.2;
        path(c, [
          [x - w, y - 1],
          [x + w, y - 1],
          [x + 0.3, y + l],
        ]);
        c.fillStyle = RP.ice3;
        c.fill();
        outline(c, 0.9);
        line(c, [[x - w * 0.4, y], [x, y + l * 0.7]]);
        c.strokeStyle = RP.iceRim;
        c.lineWidth = 0.6;
        c.stroke();
      }
    }
    FRONT_STONES.forEach((s, i) => standingStone(c, s, lit, i + 4));
    // drifts against the feet of the stones
    const drifts: [number, number, number, number][] = lit
      ? [
          [-70, 1, 12, 3],
          [70, 1, 12, 3],
          [-32, 13, 11, 3],
          [33, 13, 10, 3],
        ]
      : [
          [-72, 1, 18, 6],
          [72, 2, 17, 5.5],
          [-34, 13, 17, 5.5],
          [33, 13, 16, 5.8],
          [0, 15, 14, 4.5],
          [-8, -5, 22, 5],
        ];
    for (const [x, y, rx, ry] of drifts) footMound(c, x, y, rx, ry);
    if (lit) {
      // sparks above the coals
      c.fillStyle = RP.fire3;
      for (const [x, y, r] of [
        [-20, -112, 1.2],
        [16, -118, 1],
        [2, -128, 1.1],
        [-34, -104, 0.9],
        [34, -108, 0.9],
      ] as [number, number, number][]) {
        circle(c, x, y, r);
        c.fill();
      }
    }
    c.restore();
  };
}

/**
 * The great flame above the bowl; base at y = -8. Same recipe and colours as
 * wain_fire, but the outer layers are translucent so it adds up rather than
 * whiting out under additive blending.
 */
function hearthFire(tongues: Tongue[], sparks: Pt[]) {
  return (c: Ctx): void => {
    c.fillStyle = radial(c, 0, -46, 4, 50, [
      [0, withAlpha(RP.fire1, 0.3)],
      [0.6, withAlpha(RP.fire0, 0.12)],
      [1, withAlpha(RP.fire0, 0)],
    ]);
    c.fillRect(-50, -100, 100, 100);
    const layers: [number, number, string, number][] = [
      [1.18, 1.06, RP.fire0, 0.45],
      [1, 1, RP.fire1, 0.75],
      [0.68, 0.74, RP.fire2, 0.85],
      [0.38, 0.46, RP.fire3, 1],
    ];
    for (const [sw, sh, col, a] of layers) {
      for (const [x, w, h, lean, curl] of tongues) {
        flamePath(c, x, -8, w * sw, h * sh, lean * Math.min(1.05, sh), curl * Math.min(1, sh));
        c.fillStyle = withAlpha(col, a);
        c.fill();
      }
    }
    c.fillStyle = RP.fire3;
    for (const [x, y] of sparks) {
      circle(c, x, y, 1.3);
      c.fill();
    }
  };
}

// ============================================================ skill props

function pot(hot: boolean) {
  return wrap((c) => {
    const rimY = -15;
    if (hot) additive(c, () => glow(c, 0, rimY - 4, 16, RP.fire1, 0.55));
    // legs: back one first
    const leg = (x: number, back: boolean): void => {
      path(c, [
        [x - 1.6, -6],
        [x + 1.6, -6],
        [x + 1.3 + Math.sign(x) * 1, 0],
        [x - 1.3 + Math.sign(x) * 1, 0],
      ]);
      c.fillStyle = back ? RP.iron1 : RP.iron2;
      c.fill();
      outline(c, 1.1);
    };
    leg(0.5, true);
    footMound(c, 0, 0.8, 11, 2.4, 0.5);
    leg(-7, false);
    leg(7, false);
    // body
    const body = (): void => {
      c.beginPath();
      c.moveTo(-10, rimY);
      c.bezierCurveTo(-10.5, -6, -6, -3.5, 0, -3.5);
      c.bezierCurveTo(6, -3.5, 10.5, -6, 10, rimY);
      c.closePath();
    };
    body();
    c.fillStyle = linear(c, -10, 0, 10, 0, [
      [0, RP.iron3],
      [0.3, RP.iron2],
      [0.75, RP.iron1],
      [1, RP.iron0],
    ]);
    c.fill();
    clipped(c, body, () => {
      c.strokeStyle = withAlpha(RP.iron0, 0.8);
      c.lineWidth = 0.9;
      c.beginPath();
      c.ellipse(0, rimY + 5, 10.4, 2.6, 0, 0, Math.PI);
      c.stroke();
      if (hot) {
        c.fillStyle = withAlpha(RP.fire1, 0.3);
        c.fillRect(-11, rimY, 22, 3);
      }
    });
    body();
    outline(c, 1.4);
    // coals
    ellipse(c, 0, rimY, 9.4, 2.8);
    c.fillStyle = hot
      ? radial(c, 0, rimY, 0, 9, [
          [0, RP.fire3],
          [0.5, RP.fire2],
          [1, RP.fire0],
        ])
      : RP.coal;
    c.fill();
    coals(
      c,
      [
        [-5.5, rimY - 0.5, 2.6],
        [-1, rimY - 1.6, 2.8],
        [3.6, rimY - 0.8, 2.6],
        [0.6, rimY + 0.6, 2.2],
      ],
      hot ? 2 : 1,
      hot ? 4 : 3,
    );
    if (!hot) additive(c, () => glow(c, 0, rimY - 1, 8, RP.fire0, 0.6));
    if (hot) {
      flames(c, rimY - 1, [
        [-2.5, 6, 9, -1.5, 0.5],
        [2.5, 6, 11, 1.5, -0.6],
        [0, 7, 15, 0.5, 1],
      ]);
    }
    // rim
    c.beginPath();
    c.ellipse(0, rimY, 10, 3, 0, 0, Math.PI);
    c.strokeStyle = OUT;
    c.lineWidth = 3;
    c.stroke();
    c.strokeStyle = RP.iron2;
    c.lineWidth = 1.2;
    c.stroke();
    c.beginPath();
    c.ellipse(0, rimY, 10, 3, 0, Math.PI, TAU);
    c.strokeStyle = OUT;
    c.lineWidth = 1.8;
    c.stroke();
    c.strokeStyle = withAlpha(RP.iron3, 0.8);
    c.lineWidth = 0.7;
    c.stroke();
    // lugs and the bail handle, tipped back
    for (const x of [-10, 10]) {
      circle(c, x, rimY + 0.5, 1.4);
      c.fillStyle = RP.iron2;
      c.fill();
      outline(c, 0.9);
    }
    const bail = (): void => {
      c.beginPath();
      c.moveTo(-10, rimY + 0.5);
      c.bezierCurveTo(-10, -26, 10, -26, 10, rimY + 0.5);
    };
    bail();
    c.strokeStyle = OUT;
    c.lineWidth = 2.6;
    c.stroke();
    bail();
    c.strokeStyle = hot ? RP.iron3 : RP.iron2;
    c.lineWidth = 1;
    c.stroke();
    if (hot) {
      c.fillStyle = RP.fire3;
      for (const [x, y] of [
        [-5, -27],
        [4, -26],
      ] as Pt[]) {
        circle(c, x, y, 0.8);
        c.fill();
      }
    }
  });
}

/** A column of scalding steam and hot water; no outline. */
function geyser(f: number) {
  return (c: Ctx): void => {
    const rnd = seeded(f ? 77 : 71);
    // melt-pool in the snow
    ellipse(c, 0, -3, 24, 6.5);
    c.fillStyle = withAlpha(RP.snow3, 0.9);
    c.fill();
    ellipse(c, 0, -3.5, 17, 4.4);
    c.fillStyle = radial(c, 0, -3.5, 0, 17, [
      [0, RP.skyGlow],
      [0.4, RP.glare1],
      [1, RP.water],
    ]);
    c.fill();
    // the column: blobs widening as they rise
    const blobs: [number, number, number, number][] = [];
    const n = 15;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const y = -6 - t * 100 - (f ? 3 : 0) * Math.sin(t * 6);
      const sway = Math.sin(t * 5 + f * 1.7) * 4 * t;
      const r = 6 + t * 13 + rnd() * 3;
      blobs.push([sway + (rnd() - 0.5) * 6 * t, y, r, 1 - t * 0.15]);
    }
    // crown puffs
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (1.1 + i * 0.2) + f * 0.15;
      blobs.push([Math.cos(a) * 15, -106 + Math.sin(a) * 6 - rnd() * 4, 9 + rnd() * 4, 0.85]);
    }
    // shadow side first so it reads on snow
    for (const [x, y, r, a] of blobs) {
      c.fillStyle = radial(c, x + r * 0.22, y + r * 0.18, 0, r * 1.05, [
        [0, withAlpha(RP.snow4, a * 0.6)],
        [0.7, withAlpha(RP.snow3, a * 0.5)],
        [1, withAlpha(RP.snow3, 0)],
      ]);
      circle(c, x + r * 0.22, y + r * 0.18, r * 1.05);
      c.fill();
    }
    for (const [x, y, r, a] of blobs) {
      c.fillStyle = radial(c, x - r * 0.15, y - r * 0.15, 0, r, [
        [0, withAlpha('#ffffff', a)],
        [0.62, withAlpha('#ffffff', a * 0.9)],
        [0.85, withAlpha(RP.fog, a * 0.45)],
        [1, withAlpha(RP.fog, 0)],
      ]);
      circle(c, x, y, r);
      c.fill();
    }
    // hot core: peach and gold, strongest at the vent
    const core = linear(c, 0, -4, 0, -80, [
      [0, withAlpha(RP.fire3, 0.95)],
      [0.3, withAlpha(RP.skyGlow, 0.8)],
      [1, withAlpha(RP.skyGlow, 0)],
    ]);
    c.fillStyle = core;
    c.beginPath();
    c.moveTo(-5, -3);
    c.bezierCurveTo(-8, -30, -4 + f * 2, -60, 0 + f * 2, -82);
    c.bezierCurveTo(5 + f * 2, -60, 8, -30, 5, -3);
    c.closePath();
    c.fill();
    c.fillStyle = radial(c, 0, -10, 0, 16, [
      [0, withAlpha(RP.fire2, 0.55)],
      [1, withAlpha(RP.fire2, 0)],
    ]);
    circle(c, 0, -10, 16);
    c.fill();
    // flung droplets of hot water
    for (let i = 0; i < 9; i++) {
      const s = i % 2 ? 1 : -1;
      const x = s * (8 + rnd() * 18);
      const y = -20 - rnd() * 70;
      c.fillStyle = withAlpha(RP.glare1, 0.6);
      circle(c, x + 0.4, y + 0.5, 1.4);
      c.fill();
      c.fillStyle = i % 3 ? '#ffffff' : RP.fire3;
      circle(c, x, y, 1.1);
      c.fill();
    }
    // spray at the vent
    for (let i = 0; i < 6; i++) {
      const x = (rnd() - 0.5) * 34;
      puff(c, x, -5 - rnd() * 6, 5 + rnd() * 3, 0.8, '#ffffff');
    }
  };
}

// ================================================================= exports

export const RIME_COIL_SPRITES: Record<string, SpriteDef> = {
  coil_head_a: { w: 120, h: 92, ax: 0.42, ay: 0.5, shadow: 44, flash: true, draw: head('a') },
  coil_head_b: { w: 120, h: 92, ax: 0.42, ay: 0.5, shadow: 44, flash: true, draw: head('b') },
  coil_head_c: { w: 120, h: 92, ax: 0.42, ay: 0.5, shadow: 44, flash: true, draw: head('c') },
  coil_seg_a: { w: 70, h: 70, ax: 0.5, ay: 0.5, shadow: 32, flash: true, draw: segment('a') },
  coil_seg_b: { w: 70, h: 70, ax: 0.5, ay: 0.5, shadow: 32, flash: true, draw: segment('b') },
  coil_seg_glow: { w: 70, h: 70, ax: 0.5, ay: 0.5, shadow: 32, flash: true, draw: segment('glow') },
  coil_seg_burn: { w: 70, h: 70, ax: 0.5, ay: 0.5, shadow: 32, draw: segment('burn') },
  coil_tail: { w: 100, h: 56, ax: 0.78, ay: 0.5, shadow: 30, flash: true, draw: tail },
  coil_egg: { w: 32, h: 40, ax: 0.5, ay: 0.9, shadow: 12, flash: true, draw: egg(false) },
  coil_egg_crack: { w: 32, h: 40, ax: 0.5, ay: 0.9, shadow: 12, flash: true, draw: egg(true) },
  coil_mound: { w: 140, h: 105, ax: 0.5, ay: 0.5, draw: coilMound },
  coil_shard_a: { w: 26, h: 26, ax: 0.5, ay: 0.5, draw: iceShard(0) },
  coil_shard_b: { w: 26, h: 26, ax: 0.5, ay: 0.5, draw: iceShard(1) },
  coil_shard_c: { w: 26, h: 26, ax: 0.5, ay: 0.5, draw: iceShard(2) },

  skyhearth_off: { w: 180, h: 170, ax: 0.5, ay: 0.86, shadow: 70, draw: skyhearth(false) },
  skyhearth_lit: { w: 180, h: 170, ax: 0.5, ay: 0.86, shadow: 70, draw: skyhearth(true) },
  skyhearth_fire_a: {
    w: 100,
    h: 150,
    ax: 0.5,
    ay: 1,
    draw: hearthFire(
      [
        [-28, 24, 58, -6, 3],
        [28, 24, 64, 7, -3],
        [-14, 32, 98, -6, 4],
        [15, 30, 90, 6, -4],
        [0, 40, 126, 3, 5],
      ],
      [[-30, -96], [26, -104], [-8, -140], [34, -78]],
    ),
  },
  skyhearth_fire_b: {
    w: 100,
    h: 150,
    ax: 0.5,
    ay: 1,
    draw: hearthFire(
      [
        [-29, 26, 72, -9, 4],
        [27, 22, 52, 4, -2],
        [-13, 30, 110, -10, -4],
        [14, 32, 84, 3, 4],
        [1, 38, 122, -6, -5],
      ],
      [[-36, -110], [20, -96], [6, -138], [-20, -128]],
    ),
  },
  skyhearth_fire_c: {
    w: 100,
    h: 150,
    ax: 0.5,
    ay: 1,
    draw: hearthFire(
      [
        [-27, 22, 54, -3, 2],
        [29, 26, 76, 9, -4],
        [-15, 32, 88, -3, 3],
        [13, 30, 112, 9, 5],
        [-1, 40, 128, 7, -4],
      ],
      [[30, -118], [-26, -90], [-12, -132], [12, -142]],
    ),
  },

  pot_a: { w: 28, h: 32, ax: 0.5, ay: 0.9, shadow: 10, draw: pot(false) },
  pot_b: { w: 28, h: 32, ax: 0.5, ay: 0.9, shadow: 10, draw: pot(true) },
  geyser_a: { w: 64, h: 130, ax: 0.5, ay: 1, draw: geyser(0) },
  geyser_b: { w: 64, h: 130, ax: 0.5, ay: 1, draw: geyser(1) },
};

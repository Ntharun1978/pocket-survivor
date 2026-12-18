/**
 * The Rime: the Rimepass's enemies. Creatures of clear, faceted ice with a
 * navy core showing through, hard crystalline edges, white-cyan eyes and a
 * thick dark outline so they read on bright snow. All face right.
 *
 * House technique (shared with Mode 1): thick dark outline, gradient bodies,
 * rim light upper-left, glowing eyes. What makes them the Rime: every body is
 * a polygon "gem" whose facets are lit from the upper-left, with the navy core
 * glowing through the glass, and icicle shards instead of thorns or blobs.
 */
import type { SpriteDef } from '../../../art/atlas';
import { circle, ellipse, glow, linear, radial, seeded, withAlpha, type Ctx } from '../../../art/draw';
import { RP } from './palette';

const OUT = RP.out;

type Pt = [number, number];

/** Light comes from the upper-left. */
const LX = -0.6;
const LY = -0.8;

// ------------------------------------------------------------- helpers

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

/** Maps points through a rotation about (cx,cy) followed by a shift. */
function rot(cx: number, cy: number, a: number, dx = 0, dy = 0, sx = 1, sy = 1): (p: Pt) => Pt {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  return ([x, y]) => {
    const px = (x - cx) * sx;
    const py = (y - cy) * sy;
    return [cx + px * ca - py * sa + dx, cy + px * sa + py * ca + dy];
  };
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

/** Inner rim-light along the upper-left edge of the current path. */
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
  /** Point the facets meet at (default: a little up-left of the centroid). */
  apex?: Pt;
  dark?: boolean;
  /** Strength (alpha) of the navy core showing through the glass. */
  core?: number;
  coreAt?: Pt;
  /** Size of the core polygon relative to the gem. */
  coreK?: number;
  lw?: number;
  rim?: boolean;
  fill?: string | CanvasGradient;
  /** Facet contrast. */
  facet?: number;
  /** Draw the thin facet edges. */
  lines?: boolean;
}

/**
 * A faceted ice body: gradient fill, a navy core seen through the glass,
 * triangular facets lit from the upper-left, rim light and outline.
 */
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
    // the crisp crystal heart inside the glow
    const inner = pts.map((p) => lerp(at, p, k * 0.75));
    path(c, inner);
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
  // facet edges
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

/** Polygon of an angular tapered limb along a polyline. */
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

/** An angular, two-plane bevelled ice limb. */
function limb(c: Ctx, pts: Pt[], w0: number, w1: number, dark = false, lw = 1.4): void {
  const { poly, left, right } = limbPoly(pts, w0, w1);
  const b = bbox(poly);
  path(c, poly);
  c.fillStyle = iceGrad(c, b.y0 - 2, b.y1 + 2, dark);
  c.fill();
  // which half faces the light?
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
  half(leftLit ? left : right, withAlpha(RP.iceRim, dark ? 0.18 : 0.38));
  half(leftLit ? right : left, withAlpha(RP.ice0, dark ? 0.25 : 0.2));
  c.restore();
  path(c, poly);
  outline(c, lw);
}

/** A sharp icicle shard with its base centred on (x,y), pointing along angle a. */
function shard(c: Ctx, x: number, y: number, a: number, len: number, base: number, dark = false, lw = 1.2): void {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const tx = x + dx * len;
  const ty = y + dy * len;
  const l: Pt = [x - dy * base, y + dx * base];
  const r: Pt = [x + dy * base, y - dx * base];
  // the half whose outward side faces the light is bright
  const lLit = -dy * LX + dx * LY > 0;
  const lit = dark ? RP.ice2 : RP.ice3;
  const shade = dark ? RP.ice0 : RP.ice1;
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

interface EyeOpts {
  rot?: number;
  blaze?: boolean;
  /** Lid coming down from the top, 0..1. */
  lid?: number;
  socket?: number;
  halo?: number;
}

/** A glowing white-cyan Rime eye in a navy socket with an ice2 halo. */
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
  if (o.lid) {
    c.save();
    ellipse(c, x, y, rx, ry, r0);
    c.clip();
    c.fillStyle = RP.ice0;
    c.fillRect(x - rx - 1, y - ry - 1, rx * 2 + 2, ry * 2 * o.lid + 1);
    c.restore();
  }
  if (o.blaze) {
    c.fillStyle = RP.iceRim;
    ellipse(c, x, y, rx * 0.55, ry * 0.55, r0);
    c.fill();
  }
}

/** An angry brow: a dark slash over an eye. */
function brow(c: Ctx, x0: number, y0: number, x1: number, y1: number, w = 1.5): void {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.lineCap = 'round';
  outline(c, w);
  c.lineCap = 'butt';
}

/** A small pointed ice foot / claw block, toe pointing right (or left with dir -1). */
function iceFoot(c: Ctx, x: number, y: number, len: number, hgt: number, dark = false, dir = 1): void {
  const pts: Pt[] = [
    [x - len * 0.45 * dir, y - hgt],
    [x + len * 0.25 * dir, y - hgt * 1.05],
    [x + len * 0.62 * dir, y - hgt * 0.1],
    [x + len * 0.55 * dir, y + hgt * 0.45],
    [x - len * 0.5 * dir, y + hgt * 0.45],
  ];
  gem(c, pts, { dark, lw: 1.3, rim: false });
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

/** A smooth ribbon (scarves, threads, streams) tapering w0 -> w1, pointed end. */
function ribbon(c: Ctx, ctrl: Pt[], w0: number, w1: number): void {
  const s = sample(ctrl, 10);
  const { poly } = limbPoly(s, w0, w1);
  path(c, poly);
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

/** A tiny outlined crystal mote (hail, flecks) that shows on snow. */
function mote(c: Ctx, x: number, y: number, r: number, a = 0): void {
  const pts: Pt[] = [];
  for (let i = 0; i < 4; i++) {
    const an = a + (i * Math.PI) / 2;
    const rr = i % 2 === 0 ? r * 1.35 : r * 0.8;
    pts.push([x + Math.cos(an) * rr, y + Math.sin(an) * rr]);
  }
  path(c, pts);
  c.fillStyle = RP.ice3;
  c.fill();
  outline(c, 0.9);
}

/** Puff of snow (kicked up, coughed): white lumps with a blue shaded underside. */
function snowPuff(c: Ctx, x: number, y: number, r: number, seed: number, n = 4): void {
  const rnd = seeded(seed);
  const blobs: [number, number, number][] = [];
  for (let i = 0; i < n; i++) blobs.push([x + (rnd() - 0.5) * r * 1.6, y + (rnd() - 0.5) * r * 0.8, r * (0.45 + rnd() * 0.35)]);
  c.fillStyle = RP.snow4;
  for (const [bx, by, br] of blobs) {
    circle(c, bx, by, br + 0.9);
    c.fill();
  }
  for (const [bx, by, br] of blobs) {
    c.fillStyle = RP.snow3;
    circle(c, bx, by, br);
    c.fill();
  }
  for (const [bx, by, br] of blobs) {
    c.fillStyle = RP.snow0;
    circle(c, bx - br * 0.2, by - br * 0.25, br * 0.72);
    c.fill();
  }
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

// ------------------------------------------------------------ Rimeling

function rimeling(hop: boolean) {
  return wrap((c) => {
    // legs
    if (hop) {
      limb(c, [[-2, -9], [-6, -7], [-10, -5]], 3.8, 2.6, true);
      iceFoot(c, -11, -4.2, 4.4, 1.7, true, -1);
      limb(c, [[1, -9], [-3, -6], [-6, -2.8]], 4, 2.8);
      iceFoot(c, -7, -2.2, 4.6, 1.8, false, -1);
    } else {
      limb(c, [[-2, -6], [-6.5, -4], [-5, -1.2]], 4, 3, true);
      iceFoot(c, -5, -0.9, 5.2, 1.8, true);
      limb(c, [[2, -6], [6, -4.5], [4.5, -1.2]], 4.2, 3.2);
    }
    c.save();
    if (hop) {
      c.translate(1, -4.5);
      c.rotate(0.16);
      c.scale(0.96, 1.06);
    } else {
      c.translate(0, 0.5);
      c.scale(1.04, 0.94);
    }
    // torso
    gem(c, [[-6, -6], [-4.5, -11], [3, -12.5], [7, -8.5], [5.5, -3.5], [-3, -3]], { core: 0.7, lw: 1.5 });
    // far arm (tiny)
    limb(c, [[-2, -10], [-6, -9], [-8, -11]], 2.6, 2, true, 1.2);
    // head
    c.save();
    c.translate(1.5, -14.5);
    c.scale(0.88, 0.86);
    shard(c, -8.5, -4.5, Math.PI + 0.55, 5, 1.8, true);
    shard(c, -9.5, 0, Math.PI + 0.15, 4.4, 1.7, true);
    const head: Pt[] = [[-10, 0.5], [-8, -6.5], [-1.5, -10], [6.5, -8.5], [10.5, -2.5], [9, 4.5], [2, 7], [-6.5, 5.5]];
    shard(c, 0.5, -9, -1.12, 9.5, 2.8);
    gem(c, head, { core: 0.8, coreAt: [-1, 0.5], coreK: 0.55, apex: [-1.5, -3] });
    // face
    eye(c, 3.2, -1.2, 2.3, 2.8, { socket: 1.1 });
    eye(c, 8, -1.6, 1.3, 2.4, { socket: 0.9 });
    brow(c, 0.5, -5.2, 5.6, -3.6, 1.4);
    if (hop) {
      c.fillStyle = RP.ice0;
      ellipse(c, 5.6, 3.6, 2.1, 1.6);
      c.fill();
      outline(c, 1);
    } else {
      c.beginPath();
      c.moveTo(1.5, 3.2);
      c.lineTo(9, 2.2);
      outline(c, 1.3);
      c.fillStyle = RP.iceRim;
      for (const tx of [3.4, 6.2]) {
        c.beginPath();
        c.moveTo(tx - 0.9, 3);
        c.lineTo(tx, 4.6);
        c.lineTo(tx + 0.9, 2.8);
        c.closePath();
        c.fill();
      }
    }
    c.restore();
    // near arm
    if (hop) limb(c, [[3, -10], [6, -12], [9, -13.5]], 2.8, 2.2, false, 1.2);
    else limb(c, [[3, -9], [6.5, -7.5], [8, -5]], 2.8, 2.2, false, 1.2);
    c.restore();
    if (!hop) iceFoot(c, 5, -0.9, 5.4, 1.9);
    else {
      // flecks of snow left behind the hop
      mote(c, -10, -0.5, 0.9, 0.3);
      mote(c, -6, 0.5, 0.7, 0.9);
    }
  });
}

// ---------------------------------------------------------- Cinderthief

interface ThiefPose {
  lean: number;
  bob: number;
  legs: [Pt[], Pt[]];
  arms: [Pt[], Pt[]];
  coal: boolean;
  reach: boolean;
}

function thiefPose(f: number): ThiefPose {
  const hipF: Pt = [-4, -14];
  const hipN: Pt = [-2, -14];
  const sh: Pt = [3.5, -24];
  if (f === 2) {
    return {
      lean: 0.22,
      bob: 1,
      legs: [
        [hipF, [-9, -8], [-14, -1.5]],
        [hipN, [4, -9], [5, -1.5]],
      ],
      arms: [
        [sh, [10, -25.5], [16.5, -25]],
        [sh, [9.5, -22.5], [16.5, -21]],
      ],
      coal: false,
      reach: true,
    };
  }
  const s = f === 0 || f === 3 ? 1 : -1;
  const coal = f >= 3;
  const fore: Pt[] = [hipN, [4, -8.5], [2.5, -1.5]];
  const back: Pt[] = [hipF, [-9, -8], [-14, -4.5]];
  const fore2: Pt[] = [hipF, [2.5, -8.5], [0.5, -1.5]];
  const back2: Pt[] = [hipN, [-7, -7.5], [-12.5, -5]];
  return {
    lean: 0,
    bob: s > 0 ? 0.6 : -0.6,
    legs: s > 0 ? [back, fore] : [fore2, back2],
    arms: coal
      ? [
          [sh, [9.5, -17.5], [13.5, -20]],
          [sh, [7, -16], [12.5, -16.5]],
        ]
      : s > 0
        ? [
            [sh, [9, -19], [14, -15.5]],
            [sh, [-1, -19.5], [-6.5, -16]],
          ]
        : [
            [sh, [-2, -20], [-7.5, -17.5]],
            [sh, [9.5, -18.5], [14.5, -14.5]],
          ],
    coal,
    reach: false,
  };
}

function claws(c: Ctx, x: number, y: number, a: number, dark: boolean, n = 3): void {
  for (let i = 0; i < n; i++) {
    const an = a + (i - (n - 1) / 2) * 0.45;
    shard(c, x, y, an, 3.6, 0.9, dark, 1);
  }
}

function thief(f: number) {
  return wrap((c) => {
    const p = thiefPose(f);
    const hip: Pt = [-3, -14];
    const up = rot(hip[0], hip[1], p.lean, 0, p.bob);
    const legW = (leg: Pt[]): Pt[] => [up(leg[0]), leg[1], leg[2]];
    const footAt = (leg: Pt[], dark: boolean) => {
      const e = leg[2];
      iceFoot(c, e[0] + 1.6, e[1] + 0.4, 5.6, 1.6, dark);
    };
    const coalAt = up([11.5, -19.5]);
    // far leg, far arm
    limb(c, legW(p.legs[0]), 3.4, 2.4, true);
    footAt(p.legs[0], true);
    const armFar = p.arms[0].map(up);
    limb(c, armFar, 3, 2.2, true, 1.3);
    if (!p.coal) {
      const a = Math.atan2(armFar[2][1] - armFar[1][1], armFar[2][0] - armFar[1][0]);
      claws(c, armFar[2][0], armFar[2][1], a, true);
    }
    // torso and head, leaning about the hip
    c.save();
    c.translate(hip[0], hip[1] + p.bob);
    c.rotate(p.lean);
    c.translate(-hip[0], -hip[1]);
    // spine crystals along the hunched back
    shard(c, -5.5, -19, Math.PI + 1.1, 4.4, 1.5, true);
    shard(c, -3.5, -23.5, -2.1, 5, 1.6, true);
    shard(c, 0.5, -26.5, -1.9, 4.2, 1.4, true);
    gem(c, [[-6.5, -13], [-7.5, -19], [-4.5, -25], [1.5, -27.5], [6.5, -25.5], [6, -20.5], [2, -15.5], [0, -12.5]], {
      core: 0.85,
      coreK: 0.6,
    });
    // far ear
    shard(c, 7, -29.5, Math.PI + 0.75, 7, 1.8, true);
    const head: Pt[] = [[4, -27], [8, -31], [13, -29.5], [18.5, -25.2], [13, -22.6], [6, -22.6]];
    gem(c, head, { core: 0.55, coreAt: [9, -25.5], apex: [10, -27.5] });
    // near ear, swept back
    shard(c, 6.5, -28.5, Math.PI + 0.42, 11, 2.3);
    // face
    eye(c, 11.8, -27, p.reach ? 2.2 : 2, p.reach ? 1.4 : 1.1, { rot: 0.3, socket: 1, blaze: p.reach });
    brow(c, 9, -29.6, 14.2, -27.6, 1.4);
    c.beginPath();
    c.moveTo(11, -23.6);
    c.lineTo(17, -24.6);
    outline(c, 1.2);
    c.fillStyle = RP.iceRim;
    for (const tx of [12.6, 15]) {
      c.beginPath();
      c.moveTo(tx - 0.8, -23.5);
      c.lineTo(tx + 0.1, -22.2);
      c.lineTo(tx + 0.8, -23.8);
      c.closePath();
      c.fill();
    }
    c.restore();
    // near leg
    limb(c, legW(p.legs[1]), 3.6, 2.6);
    footAt(p.legs[1], false);
    if (p.coal) {
      // warm light from the stolen coal on everything already drawn
      c.save();
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = radial(c, coalAt[0], coalAt[1], 0, 15, [
        [0, withAlpha(RP.fire2, 0.85)],
        [0.45, withAlpha(RP.fire1, 0.4)],
        [1, withAlpha(RP.fire1, 0)],
      ]);
      c.fillRect(coalAt[0] - 16, coalAt[1] - 16, 32, 32);
      c.restore();
      glow(c, coalAt[0], coalAt[1], 9, RP.fire1, 0.7);
      // the coal lump
      const lump: Pt[] = [];
      for (let i = 0; i < 7; i++) {
        const an = (i / 7) * Math.PI * 2 + 0.3;
        const rr = i % 2 === 0 ? 4.4 : 3.6;
        lump.push([coalAt[0] + Math.cos(an) * rr, coalAt[1] + Math.sin(an) * rr * 0.9]);
      }
      path(c, lump);
      c.fillStyle = RP.coal;
      c.fill();
      c.save();
      path(c, lump);
      c.clip();
      c.fillStyle = RP.coalHi;
      c.fillRect(coalAt[0] - 5, coalAt[1] - 5, 4, 3);
      c.strokeStyle = RP.fire1;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(coalAt[0] - 2.5, coalAt[1] + 1.5);
      c.lineTo(coalAt[0] + 0.5, coalAt[1] - 0.5);
      c.lineTo(coalAt[0] + 2.5, coalAt[1] + 1);
      c.stroke();
      c.fillStyle = RP.fire2;
      circle(c, coalAt[0] + 0.5, coalAt[1] - 0.5, 1.1);
      c.fill();
      c.fillStyle = RP.fire3;
      circle(c, coalAt[0] + 0.5, coalAt[1] - 0.5, 0.5);
      c.fill();
      c.restore();
      path(c, lump);
      outline(c, 1.4, RP.outWarm);
      // ember sparks
      c.fillStyle = RP.fire2;
      for (const [sx, sy, sr] of f === 3
        ? [
            [coalAt[0] + 3, coalAt[1] - 7, 0.7],
            [coalAt[0] - 1, coalAt[1] - 9.5, 0.5],
          ]
        : [
            [coalAt[0] + 1, coalAt[1] - 6.5, 0.6],
            [coalAt[0] - 3, coalAt[1] - 8.5, 0.7],
          ]) {
        circle(c, sx, sy, sr);
        c.fill();
      }
    }
    const armNear = p.arms[1].map(up);
    limb(c, armNear, 3.2, 2.4, false, 1.3);
    const a = Math.atan2(armNear[2][1] - armNear[1][1], armNear[2][0] - armNear[1][0]);
    claws(c, armNear[2][0], armNear[2][1], p.coal ? a - 0.6 : a, false);
    if (p.coal) {
      // the near forearm glows on its inside face
      c.save();
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = radial(c, coalAt[0], coalAt[1], 0, 8, [
        [0, withAlpha(RP.fire2, 0.6)],
        [1, withAlpha(RP.fire1, 0)],
      ]);
      c.fillRect(coalAt[0] - 9, coalAt[1] - 9, 18, 18);
      c.restore();
    }
  });
}

// ----------------------------------------------------------- Hailcaller

function hailcaller(f: number) {
  return wrap((c) => {
    const cast = f === 2;
    const s = f === 0 ? -1 : f === 1 ? 1 : 0;
    // sway: the top of the figure leans, the hem stays put
    const m = ([x, y]: Pt): Pt => [x + s * 1.6 * (-y / 44), y];
    const M = (pts: Pt[]) => pts.map(m);
    // far sleeve
    if (cast) {
      gem(c, M([[-3, -32], [-9, -38], [-13, -47], [-10.5, -48], [-6, -42], [-7, -36], [-6, -27]]), { dark: true, lw: 1.5 });
      claws(c, -12, -48, -2.2, true);
    } else {
      gem(c, M([[-4, -33], [-8.5, -29], [-11.5, -19], [-12.5, -10], [-9, -13], [-6.5, -12], [-5, -22]]), { dark: true, lw: 1.5, rim: false });
    }
    // robe with an icicle hem
    const robe: Pt[] = [[-5, -33.5], [5, -34]];
    robe.push([8, -25], [11, -13], [13.5, -2.5]);
    const teeth = 7;
    for (let i = 0; i <= teeth * 2; i++) {
      const x = 13.5 - (27 * i) / (teeth * 2);
      robe.push([x, i % 2 === 1 ? 2.5 - (i % 4 === 1 ? 0 : 1.2) : -2.2]);
    }
    robe.push([-10.5, -13], [-7.5, -25]);
    const R = M(robe);
    gem(c, R, { core: 0.85, coreK: 0.55, coreAt: m([1, -15]), apex: m([-2, -22]), lines: false, facet: 0.7 });
    // panel facets running down the robe
    c.save();
    path(c, R);
    c.clip();
    c.strokeStyle = withAlpha(RP.ice0, 0.4);
    c.lineWidth = 0.9;
    for (const [x0, x1] of [
      [-2, -6],
      [2.5, 5],
    ]) {
      const a = m([x0, -32]);
      const b = m([x1, 0]);
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      c.stroke();
    }
    c.restore();
    // hood
    const hood = M([[-5.5, -32.5], [-7, -39], [-3.5, -44.5], [3.5, -45], [7.5, -40], [6.5, -33]]);
    // crown of icicles
    const crown: [number, number, number, number][] = [
      [-4, -43, -2.35, 4.8],
      [-1.5, -44.5, -1.95, 6.5],
      [1, -45, -1.6, 8.2],
      [3.5, -44.6, -1.25, 6.5],
      [5.6, -42.6, -0.85, 4.6],
    ];
    for (const [x, y, a, l] of crown) {
      const [bx, by] = m([x, y]);
      if (cast) glow(c, bx + Math.cos(a) * l * 0.6, by + Math.sin(a) * l * 0.6, 4.5, RP.ice2, 0.7);
      shard(c, bx, by, a, l + (cast ? 1 : 0), 1.8);
    }
    gem(c, hood, { core: 0.5, apex: m([-1, -41]) });
    // face: a navy hollow with two eyes
    const face = M([[-1.2, -42], [6, -42.6], [7, -37], [2.6, -33.8], [-1.8, -36.6]]);
    path(c, face);
    c.fillStyle = RP.ice0;
    c.fill();
    outline(c, 1.1);
    const e1 = m([1.4, -39.2]);
    const e2 = m([5, -39.4]);
    if (cast) {
      eye(c, e1[0], e1[1], 1.8, 1.4, { blaze: true, socket: 0.2, halo: 1.4 });
      eye(c, e2[0], e2[1], 1.6, 1.4, { blaze: true, socket: 0.2, halo: 1.4 });
      // light rays from the eyes
      c.strokeStyle = withAlpha(RP.iceEye, 0.9);
      c.lineWidth = 0.8;
      c.beginPath();
      for (const [dx, dy] of [
        [6, -1.5],
        [5, 2],
        [4.5, -4],
      ]) {
        c.moveTo(e2[0] + 1.2, e2[1]);
        c.lineTo(e2[0] + dx, e2[1] + dy);
      }
      c.stroke();
    } else {
      eye(c, e1[0], e1[1], 1.6, 1.15, { socket: 0.2, lid: 0.25 });
      eye(c, e2[0], e2[1], 1.4, 1.1, { socket: 0.2, lid: 0.25 });
    }
    // near sleeve
    if (cast) {
      gem(c, M([[4, -32], [9, -37], [13.5, -47], [16.5, -46.5], [13, -38], [12, -28], [8, -31.5]]), { lw: 1.6 });
      claws(c, 15.2, -47.5, -1.0, false);
      // hail gathering between the raised hands
      const rnd = seeded(77);
      for (let i = 0; i < 6; i++) {
        const an = (i / 6) * Math.PI * 2 + 0.4;
        mote(c, 1.5 + Math.cos(an) * (9 + rnd() * 2), -51 + Math.sin(an) * 3.2, 1 + rnd() * 0.5, an);
      }
      sparkle(c, 1.5, -51, 2.4, RP.ice1, 0.9);
    } else {
      gem(c, M([[3.5, -32.5], [8, -31], [11, -22], [13.5, -10], [12.8, -6.5], [10.5, -10.5], [7.5, -11.5], [5, -21]]), {
        apex: m([6.5, -24]),
        lw: 1.6,
      });
      // icicle fingers peeking out of the sleeve
      const tip = m([11.5, -11]);
      shard(c, tip[0], tip[1], 1.75, 3.5, 0.9, false, 1);
    }
  });
}

// ------------------------------------------------------------- Bergback

interface BergPose {
  plated: boolean;
  rear: boolean;
  /** body transform */
  T: (p: Pt) => Pt;
  angle: number;
  dx: number;
  dy: number;
  legsFar: Pt[][];
  legsNear: Pt[][];
}

function bergPose(f: number, plated: boolean): BergPose {
  if (f === 2) {
    const piv: Pt = [-16, -14];
    const a = -0.24;
    const T = rot(piv[0], piv[1], a, 0, 0);
    return {
      plated,
      rear: true,
      T,
      angle: a,
      dx: 0,
      dy: 0,
      legsFar: [
        [T([-20, -16]), [-22, -8], [-22, -1.5]],
        [T([9, -15]), T([14, -9]), T([12, -4])],
      ],
      legsNear: [
        [T([-14, -15]), [-12, -8], [-11, -1.5]],
        [T([14, -15]), T([20, -11]), T([21, -6])],
      ],
    };
  }
  const s = f === 0 ? 1 : -1;
  const bob = f === 0 ? 0 : -0.8;
  const T = (p: Pt): Pt => [p[0], p[1] + bob];
  return {
    plated,
    rear: false,
    T,
    angle: 0,
    dx: 0,
    dy: bob,
    legsFar: [
      [T([-19, -16]), [-20 - s * 1.5, -8], [-20 - s * 2.5, -1.5]],
      [T([9, -15]), [10 + s * 1.5, -8], [10 + s * 2.5, -1.5]],
    ],
    legsNear: [
      [T([-14, -15]), [-13 + s * 1.5, -8], [-13 + s * 2.5, -1.5]],
      [T([14, -15]), [15 - s * 1.5, -8], [15 - s * 2.5, -1.5]],
    ],
  };
}

/** Rimeplate: a few big pale faceted plates, the ridge ones peaked like a glacier. */
const PLATES: Pt[][] = [
  // ridge (behind)
  [[-29, -30], [-24, -43], [-15, -51], [-8, -40], [-15, -31]],
  [[-13, -33], [-8, -46], [1, -53], [7, -41], [2, -32]],
  [[3, -32], [8, -44], [16, -47], [22, -36], [16, -29]],
  // skirt (in front)
  [[-33, -16], [-31, -30], [-20, -35], [-14, -21], [-24, -13]],
  [[-17, -19], [-18, -33], [-4, -36], [2, -20], [-8, -14]],
  [[0, -19], [-2, -33], [12, -35], [23, -27], [22, -16], [10, -14]],
];

function bergHead(c: Ctx, plated: boolean): void {
  // jaw and snout
  gem(c, [[16, -28], [25, -31], [31.5, -26], [33.5, -18], [30, -12.5], [22, -11], [16, -16]], {
    core: plated ? 0.6 : 0.9,
    dark: !plated,
    apex: [23, -24],
  });
  // nostril and mouth line
  c.fillStyle = RP.ice0;
  ellipse(c, 32, -20, 0.9, 1.5, 0.2);
  c.fill();
  c.beginPath();
  c.moveTo(22, -14.5);
  c.lineTo(31, -15.5);
  outline(c, 1.3);
  // tusk
  shard(c, 28.5, -15, -1.25, 8, 2);
  // eye under a heavy brow
  eye(c, 25.6, -23.6, 1.8, 1.4, { rot: -0.2, socket: 1 });
  if (plated) {
    gem(c, [[18, -29], [24, -34], [30.5, -30], [28, -25.5], [22, -26.5]], { lw: 1.4 });
  } else brow(c, 22.6, -27.2, 28.6, -25.2, 1.8);
}

function bergback(f: number, plated: boolean) {
  return wrap((c) => {
    const p = bergPose(f, plated);
    const footBlock = (q: Pt, dark: boolean) => {
      iceFoot(c, q[0] + 1, q[1] + 0.3, 9, 2.4, dark || !plated);
      claws(c, q[0] + 5, q[1] + 0.8, 0.15, !plated, 2);
    };
    // far legs
    for (const leg of p.legsFar) {
      limb(c, leg, 8.5, 7, true);
      footBlock(leg[2], true);
    }
    c.save();
    c.translate(-16, -14 + p.dy);
    c.rotate(p.angle);
    c.translate(16, 14);
    // hide body
    const hide: Pt[] = [[-28, -18], [-25, -31], [-12, -38], [6, -38], [18, -31], [22, -22], [16, -12], [-4, -10.5], [-22, -11.5]];
    if (plated) {
      gem(c, hide, { dark: true, core: 0.8 });
      for (const pl of PLATES) gem(c, pl, { core: 0.35, coreK: 0.45, lw: 1.5, facet: 1.2 });
    } else {
      const wet = linear(c, 0, -38, 0, -10, [
        [0, RP.ice1],
        [0.35, RP.glare0],
        [1, RP.ice0],
      ]);
      gem(c, hide, { fill: wet, facet: 0.7 });
      c.save();
      path(c, hide);
      c.clip();
      // scars where the plates sat
      c.strokeStyle = withAlpha(RP.ice2, 0.45);
      c.lineWidth = 0.8;
      for (const pl of PLATES.slice(3)) {
        path(c, pl.map(([x, y]) => [x * 0.92, y * 0.9 + 3] as Pt));
        c.stroke();
      }
      // wet sheen
      c.strokeStyle = withAlpha(RP.iceRim, 0.75);
      c.lineWidth = 1.3;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-20, -27);
      c.quadraticCurveTo(-14, -34, -4, -35.5);
      c.moveTo(-23, -21);
      c.lineTo(-21.5, -24);
      c.moveTo(4, -35);
      c.lineTo(9, -34);
      c.stroke();
      c.lineCap = 'butt';
      c.restore();
      // a few shards still clinging, dripping
      for (const [x, y, a, l] of [
        [-10, -37, -1.9, 6],
        [3, -37.5, -1.35, 5],
        [-23, -26, -2.6, 4.5],
      ]) {
        shard(c, x, y, a, l, 2.2);
      }
      c.fillStyle = RP.ice2;
      for (const [x, y, r] of [
        [-12, -8, 1.1],
        [6, -7.5, 0.9],
        [-25, -9, 0.8],
        [-2, -5.5, 0.7],
      ]) {
        c.beginPath();
        c.moveTo(x, y - r * 2.4);
        c.quadraticCurveTo(x + r, y - r * 0.4, x, y + r);
        c.quadraticCurveTo(x - r, y - r * 0.4, x, y - r * 2.4);
        c.fill();
        outline(c, 0.8);
      }
    }
    c.save();
    c.translate(18, -16);
    c.scale(1.15, 1.15);
    c.translate(-18, 16);
    bergHead(c, plated);
    c.restore();
    c.restore();
    // near legs
    for (const leg of p.legsNear) {
      limb(c, leg, 9.5, 8, !plated);
      footBlock(leg[2], false);
    }
    if (p.rear) {
      // snow shaken loose from the lifted feet
      mote(c, 25, -2, 1, 0.4);
      mote(c, 28, -6, 0.8, 1);
      mote(c, 22, -9, 0.7, 0.2);
    }
  });
}

// ----------------------------------------------------------- Rimeskater

function skaterBlade(c: Ctx, x: number, y: number, a: number, len: number): void {
  // a thin curved blade: dark runner with a bright edge, toe curled up
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.beginPath();
  c.moveTo(-len * 0.42, -0.6);
  c.lineTo(len * 0.45, -0.6);
  c.quadraticCurveTo(len * 0.62, -0.6, len * 0.6, -2.4);
  c.lineTo(len * 0.66, -2.6);
  c.quadraticCurveTo(len * 0.72, 0.9, len * 0.42, 0.9);
  c.lineTo(-len * 0.42, 0.9);
  c.closePath();
  c.fillStyle = RP.ice3;
  c.fill();
  outline(c, 1.1);
  c.restore();
}

function skater(f: number) {
  return wrap((c) => {
    const crouch = f === 2;
    const nearSupports = f === 0;
    // scarf of frost streaming back from the neck
    const w = f === 1 ? -1 : 1;
    const scarf: Pt[] = crouch
      ? [[7, -18], [0, -18], [-7, -16 + w], [-13, -18], [-18, -16]]
      : [[8, -23.5], [1, -25], [-6, -23 + w * 1.6], [-12, -26.5 - w], [-18.5, -24]];
    c.save();
    ribbon(c, scarf, 4.4, 0.6);
    const sb = bbox(scarf);
    c.fillStyle = linear(c, sb.x1, 0, sb.x0, 0, [
      [0, RP.ice2],
      [0.6, RP.ice3],
      [1, withAlpha(RP.ice3, 0.6)],
    ]);
    c.fill();
    outline(c, 1.2);
    c.restore();
    const tail = scarf[scarf.length - 1];
    mote(c, tail[0] - 0.5, tail[1] + 3.5, 0.8, 0.5);
    mote(c, tail[0] + 3, tail[1] - 3, 0.6, 0.1);
    // legs
    const sup = (dark: boolean) => {
      const legPts: Pt[] = crouch
        ? dark
          ? [[-4, -9.5], [-4, -5], [-7, -2.6]]
          : [[-2, -9.5], [5, -6], [2.5, -2.6]]
        : [[-1, -13.5], [4.5, -7.5], [2, -2.8]];
      limb(c, legPts, 3.6, 2.6, dark);
      const e = legPts[2];
      skaterBlade(c, e[0] + 1, -0.9, 0, 15);
      gem(c, [[e[0] - 2.5, e[1] - 1.2], [e[0] + 2, e[1] - 1.8], [e[0] + 4, e[1] + 1.3], [e[0] - 2.5, e[1] + 1.3]], { dark, lw: 1.1, rim: false });
    };
    const ext = (dark: boolean) => {
      const legPts: Pt[] = [[-2, -13.5], [-9, -12.2], [-15.5, -9.8]];
      limb(c, legPts, 3.4, 2.4, dark);
      skaterBlade(c, -16.5, -8.2, 0.18, 13);
      const e = legPts[2];
      gem(c, [[e[0] - 2.5, e[1] - 1.4], [e[0] + 2, e[1] - 1.8], [e[0] + 2.4, e[1] + 1.4], [e[0] - 2.5, e[1] + 1.3]], { dark, lw: 1.1, rim: false });
    };
    if (crouch) sup(true);
    else if (nearSupports) ext(true);
    else sup(true);
    // far arm
    if (crouch) limb(c, [[3, -13], [-3, -12], [-7, -10]], 2.6, 2, true, 1.2);
    else if (nearSupports) limb(c, [[6, -21], [10, -16], [13.5, -12]], 2.8, 2.1, true, 1.2);
    else limb(c, [[6, -21], [0, -20.5], [-5.5, -18.5]], 2.8, 2.1, true, 1.2);
    // upper body
    c.save();
    if (crouch) {
      c.translate(-1, 5);
      c.rotate(0.1);
    }
    gem(c, [[-6, -12.5], [-4.5, -18], [2.5, -22], [9, -23.5], [10.5, -19.5], [4.5, -15.5], [-1, -11]], { core: 0.8, coreK: 0.6 });
    // head: sleek, with a swept fin
    shard(c, 10.5, -27, Math.PI + 0.32, 10, 2.2);
    gem(c, [[7.5, -24.5], [11.5, -28.5], [16.5, -27], [19.5, -23.2], [14.5, -20.6], [9, -21.2]], { core: 0.6, coreAt: [12, -23.5], apex: [12, -26] });
    // visor eye
    eye(c, 15.2, -24.6, 2.8, 0.85, { rot: 0.12, socket: 0.9 });
    c.restore();
    // near leg
    if (crouch) sup(false);
    else if (nearSupports) sup(false);
    else ext(false);
    // near arm, swung behind
    if (crouch) limb(c, [[5, -12], [-1, -11.5], [-6, -10]], 2.9, 2.2, false, 1.2);
    else if (nearSupports) limb(c, [[6.5, -20.5], [0, -20], [-6, -17.5]], 3, 2.2, false, 1.2);
    else limb(c, [[6.5, -20.5], [10.5, -15.5], [14, -12]], 3, 2.2, false, 1.2);
    // spray of ice from the blade
    if (!crouch) {
      mote(c, -9, -1.5, 0.8, 0.2);
      mote(c, -12.5, -3, 0.65, 0.7);
    }
  });
}

// ------------------------------------------------------------- Driftmaw

function moundPath(c: Ctx, hw: number, h: number): void {
  c.beginPath();
  c.moveTo(-hw, 0.5);
  c.bezierCurveTo(-hw * 0.7, -h * 0.55, -hw * 0.45, -h, 0, -h);
  c.bezierCurveTo(hw * 0.5, -h, hw * 0.75, -h * 0.5, hw, 0.5);
  c.quadraticCurveTo(0, 3.2, -hw, 0.5);
  c.closePath();
}

function mound(steam: boolean) {
  return wrap((c) => {
    const hw = 20;
    const h = 11;
    // shaded snow skirt
    c.fillStyle = withAlpha(RP.snow3, 0.8);
    ellipse(c, 1, 1.2, hw + 1.5, 3.2);
    c.fill();
    moundPath(c, hw, h);
    c.fillStyle = linear(c, -10, -h, 6, 2, [
      [0, RP.snow0],
      [0.55, RP.snow1],
      [1, RP.snow3],
    ]);
    c.fill();
    c.save();
    moundPath(c, hw, h);
    c.clip();
    // blue shade on the lee side
    c.fillStyle = radial(c, 12, 0, 1, 16, [
      [0, withAlpha(RP.snow3, 0.9)],
      [1, withAlpha(RP.snow3, 0)],
    ]);
    c.fillRect(-hw, -h, hw * 2, h + 4);
    // the two dimples: nostrils / eyes under the snow
    c.fillStyle = withAlpha(RP.snow3, 0.95);
    ellipse(c, 3, -7.6, 1.7, 0.9, -0.1);
    c.fill();
    ellipse(c, 8.5, -6.6, 1.5, 0.8, -0.2);
    c.fill();
    c.fillStyle = RP.snow0;
    ellipse(c, 3.2, -8.5, 1.4, 0.5);
    c.fill();
    ellipse(c, 8.7, -7.4, 1.2, 0.45);
    c.fill();
    if (steam) {
      // cracks radiating from the hidden jaw
      c.strokeStyle = RP.snow4;
      c.lineWidth = 0.9;
      c.beginPath();
      for (const seg of [
        [[-6, -4], [-10, -6], [-13, -5.5]],
        [[-3, -4.5], [-4, -8], [-7, -9.5]],
        [[6, -4], [8, -9], [12, -9.5]],
        [[15, -2.5], [17, -4.5]],
      ] as Pt[][]) {
        c.moveTo(seg[0][0], seg[0][1]);
        for (const q of seg.slice(1)) c.lineTo(q[0], q[1]);
      }
      c.stroke();
      // the navy slit of jaws
      const slit: Pt[] = [[-9, -3.2], [-2, -4.8], [6, -5.2], [14, -4.2], [17.5, -2.4], [8, -2.8], [0, -2.4]];
      path(c, slit);
      c.fillStyle = RP.ice0;
      c.fill();
      c.strokeStyle = OUT;
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = RP.ice3;
      for (const tx of [-5, -1, 3, 7, 11, 14.5]) {
        c.beginPath();
        c.moveTo(tx - 0.8, -4.4 - (tx > 3 && tx < 12 ? 0.6 : 0));
        c.lineTo(tx, -2.8);
        c.lineTo(tx + 0.8, -4.6 - (tx > 3 && tx < 12 ? 0.6 : 0));
        c.closePath();
        c.fill();
      }
      // eyes waking under the snow
      c.fillStyle = withAlpha(RP.ice1, 0.85);
      ellipse(c, 3, -7.6, 1.3, 0.7);
      c.fill();
      ellipse(c, 8.5, -6.6, 1.1, 0.6);
      c.fill();
    }
    c.restore();
    moundPath(c, hw, h);
    c.strokeStyle = steam ? RP.snow4 : withAlpha(RP.snow4, 0.75);
    c.lineWidth = 1;
    c.stroke();
    if (steam) {
      // wisps of steam rising
      c.lineCap = 'round';
      for (const [x, y, k] of [
        [-4, -9, 1],
        [6, -10, -1],
        [13, -7, 1],
      ]) {
        c.beginPath();
        c.moveTo(x, y);
        c.bezierCurveTo(x + 3 * k, y - 3, x - 3 * k, y - 6, x + 1.5 * k, y - 10);
        c.strokeStyle = withAlpha(RP.snow4, 0.6);
        c.lineWidth = 3.2;
        c.stroke();
        c.strokeStyle = RP.snow0;
        c.lineWidth = 1.8;
        c.stroke();
      }
      c.lineCap = 'butt';
    } else {
      // a glint of sunlit snow
      sparkle(c, -6, -8.5, 1.4, RP.iceRim, 0.9);
    }
  });
}

function maw(f: number) {
  return wrap((c) => {
    const lunge = f === 2;
    const open = f === 0 ? 0.04 : f === 1 ? 0.3 : 0.6;
    const hinge: Pt = [-6, -14];
    const bob = f === 1 ? -0.8 : 0;
    c.save();
    if (lunge) c.translate(4, -3);
    c.translate(0, bob);
    // tail end, sunk in the snow
    gem(c, [[-22, -4], [-24, -10], [-18, -15], [-10, -15], [-8, -6]], { dark: true, lw: 1.5 });
    // back ridge
    const upRot = rot(hinge[0], hinge[1], -open * 0.75);
    const loRot = rot(hinge[0], hinge[1], open * 0.4);
    for (const [x, y, a, l] of [
      [-16, -20, -2.3, 6],
      [-10, -27, -2.05, 7],
      [-3, -30, -1.8, 6],
    ]) {
      const [bx, by] = upRot([x, y]);
      shard(c, bx, by, a - open * 0.75, l, 2.2, true);
    }
    // the mouth's dark inside
    const mouth = [upRot([-6, -14]), upRot([10, -16.5]), upRot([24, -17.5]), loRot([24, -12.5]), loRot([10, -12]), loRot([-6, -13])];
    path(c, mouth);
    c.fillStyle = RP.ice0;
    c.fill();
    if (open > 0.3) {
      glow(c, 12, -15, 10, RP.ice1, 0.5);
    }
    // lower jaw
    const lower: Pt[] = ([[-14, -3], [-8, -14], [10, -13.5], [24, -13], [21, -5], [8, -1], [-6, -1]] as Pt[]).map(loRot);
    gem(c, lower, { dark: true, core: 0.4, apex: loRot([6, -9]) });
    // lower teeth
    for (let i = 0; i < 6; i++) {
      const x = -2 + i * 4.3;
      const [bx, by] = loRot([x, -13.4 + i * 0.1]);
      shard(c, bx, by, -Math.PI / 2 + open * 0.4 - 0.15, 3.6 + (i === 4 ? 1.4 : 0), 1.3, false, 1);
    }
    // upper teeth
    for (let i = 0; i < 7; i++) {
      const x = -3 + i * 4;
      const [bx, by] = upRot([x, -15.6 - i * 0.25]);
      shard(c, bx, by, Math.PI / 2 - open * 0.75 + 0.12, 4 + (i === 5 ? 1.8 : 0), 1.4, false, 1);
    }
    // upper skull: a wedge, mostly jaw
    const upper: Pt[] = ([[-21, -9], [-14, -25], [-3, -32], [10, -28], [23, -20], [26, -16.5], [10, -16], [-6, -14]] as Pt[]).map(upRot);
    gem(c, upper, { core: 0.8, coreK: 0.55, apex: upRot([2, -23]) });
    // small mean eyes on top
    const e1 = upRot([6.5, -25.5]);
    const e2 = upRot([12, -23.5]);
    eye(c, e1[0], e1[1], 1.8, 1.3, { rot: 0.35 - open * 0.75, socket: 1, blaze: lunge });
    eye(c, e2[0], e2[1], 1.3, 1.1, { rot: 0.35 - open * 0.75, socket: 0.9, blaze: lunge });
    c.restore();
    // snow heaped around its base
    if (lunge) {
      snowPuff(c, -19, -2, 5, 31, 5);
      snowPuff(c, -8, 1, 3.5, 32, 3);
      mote(c, 20, -3, 1, 0.4);
      mote(c, -22, -12, 0.8, 0.9);
    } else {
      snowPuff(c, -18, -1.2, 6, 11 + f, 5);
      snowPuff(c, -3, 0.6, 5.5, 21 + f, 5);
      snowPuff(c, 12, 0.8, 5, 41 + f, 4);
    }
  });
}

// ------------------------------------------------------------ Hushflake

function hushflake(f: number) {
  return wrap((c) => {
    const cx = 0;
    const cy = -28;
    const a0 = f === 0 ? 0 : 0.14;
    const k = f === 0 ? 1 : 1.05;
    // trailing threads
    c.lineCap = 'round';
    for (const [x0, sway, len] of [
      [-4, 1, 12],
      [0, -1, 14.5],
      [4, 1, 11],
    ]) {
      const s = f === 0 ? sway : -sway;
      const pts: Pt[] = [
        [cx + x0, cy + 10],
        [cx + x0 + s * 2.5, cy + 10 + len * 0.5],
        [cx + x0 - s * 1.5, cy + 10 + len],
      ];
      const smp = sample(pts, 8);
      c.beginPath();
      c.moveTo(smp[0][0], smp[0][1]);
      for (const q of smp.slice(1)) c.lineTo(q[0], q[1]);
      c.strokeStyle = OUT;
      c.lineWidth = 1.7;
      c.stroke();
      c.strokeStyle = RP.ice2;
      c.lineWidth = 0.7;
      c.stroke();
      const e = smp[smp.length - 1];
      mote(c, e[0], e[1] + 1, 0.9, 0.3);
    }
    c.lineCap = 'butt';
    glow(c, cx, cy, 20, RP.ice2, 0.45 * k);
    c.save();
    c.translate(cx, cy);
    c.rotate(a0);
    c.scale(k, k);
    // six arms, each with two side branches: drawn as stroked bars in passes
    const R = 13;
    const segs: [Pt, Pt][] = [];
    const tips: [number, number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 3;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      segs.push([
        [ca * 4, sa * 4],
        [ca * R, sa * R],
      ]);
      tips.push([ca * R, sa * R, a]);
      for (const side of [-1, 1]) {
        const ba = a + side * 0.95;
        const bx = ca * 7.6;
        const by = sa * 7.6;
        segs.push([
          [bx, by],
          [bx + Math.cos(ba) * 4.2, by + Math.sin(ba) * 4.2],
        ]);
        tips.push([bx + Math.cos(ba) * 4.2, by + Math.sin(ba) * 4.2, ba]);
      }
    }
    const stroke = (w: number, col: string) => {
      c.beginPath();
      for (const [p, q] of segs) {
        c.moveTo(p[0], p[1]);
        c.lineTo(q[0], q[1]);
      }
      c.strokeStyle = col;
      c.lineWidth = w;
      c.stroke();
    };
    stroke(5.4, OUT);
    // tip points
    for (const [x, y, a] of tips) {
      const big = Math.hypot(x, y) > R - 0.5;
      const l = big ? 3.4 : 2.2;
      const b = big ? 1.9 : 1.4;
      c.beginPath();
      c.moveTo(x - Math.sin(a) * b - Math.cos(a) * 0.3, y + Math.cos(a) * b - Math.sin(a) * 0.3);
      c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      c.lineTo(x + Math.sin(a) * b - Math.cos(a) * 0.3, y - Math.cos(a) * b - Math.sin(a) * 0.3);
      c.closePath();
      c.fillStyle = RP.ice3;
      c.fill();
      outline(c, 1.1);
    }
    stroke(2.9, RP.ice1);
    c.save();
    c.translate(-0.35, -0.45);
    stroke(1.2, RP.ice3);
    c.restore();
    // central hexagon with the calm eye
    const hex: Pt[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      hex.push([Math.cos(a) * 6.8, Math.sin(a) * 6.8]);
    }
    gem(c, hex, { core: 0.9, coreK: 0.7, apex: [-0.5, -0.8], lw: 1.5 });
    c.restore();
    // the eye does not rotate: it watches, calm and level
    eye(c, cx, cy, 2.8, f === 0 ? 1.9 : 2.2, { socket: 1, lid: f === 0 ? 0.42 : 0.3 });
    c.strokeStyle = OUT;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(cx - 3.6, cy - (f === 0 ? 0.3 : 0.8));
    c.quadraticCurveTo(cx, cy - (f === 0 ? 1.4 : 2), cx + 3.6, cy - (f === 0 ? 0.3 : 0.8));
    c.stroke();
  });
}

// ------------------------------------------------------------- Galewing

/** Swept wings of ice feathers (body-local; shoulder near (4,-2)). */
const WING_UP: Pt[] = [[6, -2.5], [3, -9], [-3, -14.5], [-11, -17], [-21, -17.5], [-15.5, -14], [-18, -11.5], [-11.5, -10], [-13.5, -7], [-7, -6], [-8, -3], [-1, -1]];
const WING_DOWN: Pt[] = [[6, 0], [3, 5.5], [-3, 10.5], [-10, 14], [-19, 15.5], [-14, 11.5], [-16.5, 8.5], [-10.5, 7.5], [-12, 4.5], [-6, 4], [-7, 1.5], [-1, 1]];
const WING_FOLD: Pt[] = [[6, -3], [0, -5.5], [-9, -6.5], [-20, -5.5], [-30, -3], [-22, -1.5], [-24, 0.5], [-15, 0], [-16, 2], [-8, 1.5], [-9, 3], [-1, 2]];

function iceWing(c: Ctx, pts: Pt[], dark: boolean): void {
  gem(c, pts, { dark, core: dark ? 0 : 0.35, coreK: 0.4, apex: lerp(pts[0], pts[4], 0.45), lw: 1.4, facet: 1.2 });
  // feather splits running in from the notches of the trailing edge
  c.strokeStyle = dark ? withAlpha(OUT, 0.6) : withAlpha(RP.ice0, 0.55);
  c.lineWidth = 0.9;
  c.beginPath();
  for (const i of [6, 8, 10]) {
    const q = pts[i];
    const to = lerp(q, lerp(pts[1], pts[3], (i - 6) / 4), 0.45);
    c.moveTo(q[0], q[1]);
    c.lineTo(to[0], to[1]);
  }
  c.stroke();
}

function galewing(f: number) {
  return wrap((c) => {
    const dive = f === 2;
    const up = f === 0;
    c.save();
    c.translate(0, -20);
    if (dive) {
      c.translate(1, 1);
      c.rotate(0.36);
    }
    const W0 = dive ? WING_FOLD : up ? WING_UP : WING_DOWN;
    const W = W0.map(([x, y]) => [5 + (x - 5) * 1.22, y * 1.22] as Pt);
    // far wing, a little forward and behind the body
    iceWing(
      c,
      W.map(([x, y]) => [x * 0.86 + 4, y * 0.86 + (dive ? -1.5 : up ? -1.5 : 1.2)] as Pt),
      true,
    );
    // tail streamers
    for (const [a, l, w] of [
      [Math.PI - 0.16, 15, 2.6],
      [Math.PI + 0.02, 18, 2.8],
      [Math.PI + 0.2, 14, 2.4],
    ]) {
      const wv = dive ? 0 : up ? 0.05 : -0.05;
      shard(c, -10, 0.5, a + wv, l, w, a > Math.PI, 1.2);
    }
    // body: a swept dart of ice
    gem(c, [[-12, 0], [-5, -4.5], [6, -6], [13, -4], [16, 0], [10, 3.2], [-2, 3.5]], { core: 0.85, coreK: 0.55, apex: [3, -1.5] });
    // head and beak
    gem(c, [[9, -5], [15, -7], [19, -4], [26, -1.5], [18.5, 1.6], [11, 2]], { core: 0.5, apex: [15, -2.5], lw: 1.5 });
    c.beginPath();
    c.moveTo(19, -1);
    c.lineTo(25, -1.2);
    outline(c, 1);
    // crest
    shard(c, 13.5, -5.8, Math.PI + 0.5, 7, 1.6);
    eye(c, 16.3, -2.9, 1.7, 1.1, { rot: 0.15, socket: 0.9, blaze: dive });
    brow(c, 14, -5.2, 18.4, -3.8, 1.2);
    // near wing
    iceWing(c, W, false);
    c.restore();
    // wind curls
    c.lineCap = 'round';
    c.strokeStyle = withAlpha(RP.ice1, 0.75);
    c.lineWidth = 1.1;
    c.beginPath();
    if (dive) {
      c.moveTo(-28, -36);
      c.quadraticCurveTo(-20, -34, -14, -28);
      c.moveTo(-27, -26);
      c.quadraticCurveTo(-19, -24, -13, -18);
    } else {
      c.moveTo(-28, -16);
      c.quadraticCurveTo(-22, -14 + (up ? 0 : 2), -16, -17);
      c.moveTo(-28, -24);
      c.quadraticCurveTo(-23, -22, -19, -24);
    }
    c.stroke();
    c.lineCap = 'butt';
  });
}

// -------------------------------------------------------------- Quencher

interface QuencherPose {
  /** opening of the bellows (rotation of the lid about the mouth hinge) */
  open: number;
  /** body scale about the belly centre */
  sx: number;
  sy: number;
  /** whole-body tilt about the front foot, and drop */
  tilt: number;
  drop: number;
  mouth: number;
  legS: number;
  mode: 'walk' | 'inhale' | 'breathe' | 'daze';
}

function quencherPose(f: number): QuencherPose {
  switch (f) {
    case 2:
      return { open: 0.25, sx: 1.05, sy: 1.06, tilt: 0, drop: 0, mouth: 1, legS: 0, mode: 'inhale' };
    case 3:
      return { open: -0.06, sx: 1.08, sy: 0.84, tilt: -0.04, drop: 2, mouth: 1, legS: 0, mode: 'breathe' };
    case 4:
      return { open: 0.12, sx: 1, sy: 0.92, tilt: 0.1, drop: 4, mouth: 0.45, legS: 0, mode: 'daze' };
    default:
      return { open: f === 0 ? 0.1 : 0.06, sx: 1, sy: 1, tilt: 0, drop: f === 0 ? 0 : 0.8, mouth: 0.4, legS: f === 0 ? 1 : -1, mode: 'walk' };
  }
}

function spiralEye(c: Ctx, x: number, y: number, r: number): void {
  c.fillStyle = RP.ice0;
  circle(c, x, y, r + 1.2);
  c.fill();
  c.fillStyle = RP.iceEye;
  circle(c, x, y, r);
  c.fill();
  c.strokeStyle = RP.ice0;
  c.lineWidth = 0.9;
  c.beginPath();
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const a = t * Math.PI * 4.4;
    const rr = t * r * 0.9;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.stroke();
}

function quencher(f: number) {
  return wrap((c) => {
    const p = quencherPose(f);
    const s = p.legS;
    const C: Pt = [-6, -40];
    const H0: Pt = [24, -43];
    c.save();
    c.translate(22, 0);
    c.rotate(p.tilt);
    c.translate(-22, p.drop);
    const S = (q: Pt): Pt => [C[0] + (q[0] - C[0]) * p.sx, C[1] + (q[1] - C[1]) * p.sy];
    const H = S(H0);
    const up = (q: Pt): Pt => rot(H[0], H[1], p.open)(S(q));
    // far legs: a hind foot peeking out behind, a front arm
    iceFoot(c, -30 + s * 2, -1.5, 14, 3, true, 1);
    limb(c, [S([8, -24]), [12 - s * 2, -12], [11 - s * 2, -2]], 8.5, 6.5, true);
    iceFoot(c, 14 - s * 2, -1.5, 10, 2.6, true);
    // belly board
    const belly: Pt[] = ([[-38, -40], [H0[0] + 1, -40], [29, -33], [22, -21], [6, -14], [-14, -13], [-32, -18], [-41, -29]] as Pt[]).map(S);
    gem(c, belly, { core: 0.75, coreK: 0.55 });
    // the pleated hide between the boards (dark accordion folds)
    const topBack = up([-38, -46]);
    const botBack = S([-38, -40]);
    const n = 6;
    const amp = 2.6 + Math.max(0, p.open) * 9;
    const zig: Pt[] = [];
    for (let i = 0; i <= n * 2; i++) {
      const q = lerp(topBack, botBack, i / (n * 2));
      zig.push([q[0] - (i % 2 === 1 ? amp : 0), q[1]]);
    }
    const band: Pt[] = [H, ...zig];
    path(c, band);
    c.fillStyle = linear(c, 0, topBack[1], 0, botBack[1], [
      [0, RP.ice1],
      [1, RP.ice0],
    ]);
    c.fill();
    c.save();
    path(c, band);
    c.clip();
    for (let i = 0; i < n * 2; i++) {
      const a = zig[i];
      const b = zig[i + 1];
      c.beginPath();
      c.moveTo(H[0], H[1]);
      c.lineTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      c.closePath();
      c.fillStyle = i % 2 === 0 ? withAlpha(RP.ice2, 0.6) : withAlpha(RP.ice0, 0.5);
      c.fill();
    }
    c.restore();
    path(c, band);
    outline(c, 1.6);
    // hind leg: a folded frog haunch
    gem(c, ([[-41, -30], [-33, -38], [-19, -34], [-11, -22], [-16, -12], [-30, -9], [-40, -17]] as Pt[]).map(S), { core: 0.55, coreK: 0.5 });
    limb(c, [S([-14, -15]), [-19 - s * 1.5, -8], [-24 - s * 1.5, -3]], 8, 6.5);
    iceFoot(c, -18 - s * 1.5, -1.5, 18, 3.2);
    claws(c, -8.5 - s * 1.5, -1, 0.1, false, 3);
    // the lid: a domed back of ice with icicle handles along the ridge
    for (const [x, y, a, l] of [
      [-32, -58, -2.45, 8],
      [-22, -65, -2.05, 10],
      [-10, -68.5, -1.72, 9],
    ] as [number, number, number, number][]) {
      const b = up([x, y]);
      shard(c, b[0], b[1], a + p.open, l, 2.8);
    }
    const lid = ([[H0[0] + 2, -43.5], [20, -55], [8, -64], [-8, -69], [-24, -66], [-36, -57], [-41, -49], [-38, -46]] as Pt[]).map(up);
    gem(c, lid, { core: 0.7, coreK: 0.5, apex: up([-10, -58]) });
    // cheeks straining while inhaling
    if (p.mode === 'inhale') {
      for (const q of [up([17, -49]), S([19, -35])]) {
        c.fillStyle = radial(c, q[0] - 2, q[1] - 2, 1, 8, [
          [0, RP.ice3],
          [1, RP.ice2],
        ]);
        ellipse(c, q[0], q[1], 7, 5.6);
        c.fill();
        outline(c, 1.5);
        c.strokeStyle = withAlpha(RP.ice0, 0.6);
        c.lineWidth = 0.9;
        c.beginPath();
        c.arc(q[0] + 1, q[1], 4, -0.7, 0.9);
        c.stroke();
      }
    }
    // the funnel mouth on the hinge, flaring like a horn
    const fl = 15 + p.mouth * 3;
    const hh = 5.5 + p.mouth * 8.5;
    const ma = p.mode === 'breathe' ? -0.06 : p.mode === 'daze' ? 0.32 : -0.12;
    const ax = H[0] - 3;
    const ay = H[1] + 0.5;
    const ca = Math.cos(ma);
    const sa = Math.sin(ma);
    const F = (u: number, v: number): Pt => [ax + u * ca - v * sa, ay + u * sa + v * ca];
    const funnel: Pt[] = [F(0, -6.5), F(fl * 0.5, -5), F(fl * 0.85, -hh * 0.7), F(fl, -hh), F(fl + 2.2, -hh), F(fl + 2.2, hh), F(fl, hh), F(fl * 0.85, hh * 0.7), F(fl * 0.5, 5), F(0, 6.5)];
    gem(c, funnel, { core: 0.35, apex: F(fl * 0.45, -2) });
    // pleat rings on the spout
    c.strokeStyle = withAlpha(RP.ice0, 0.6);
    c.lineWidth = 1;
    c.beginPath();
    for (const u of [0.2, 0.4]) {
      const a = F(fl * u, -5.6);
      const b = F(fl * u, 5.6);
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
    }
    c.stroke();
    // the dark opening
    const mc = F(fl + 1.6, 0);
    if (p.mode === 'breathe') glow(c, mc[0] + 3, mc[1], 18, RP.iceEye, 0.85);
    c.fillStyle = RP.ice0;
    ellipse(c, mc[0], mc[1], 2.4 + p.mouth * 2, hh - 0.8, ma);
    c.fill();
    outline(c, 1.4);
    if (p.mode !== 'breathe') {
      c.fillStyle = OUT;
      ellipse(c, mc[0] + 0.3, mc[1], 1 + p.mouth * 1.1, (hh - 0.8) * 0.6, ma);
      c.fill();
    }
    // bulging toad eyes on the lid
    const e1 = up([4, -64.5]);
    const e2 = up([14, -59]);
    for (const [q, r] of [
      [e1, 6.2],
      [e2, 5],
    ] as [Pt, number][]) {
      gem(
        c,
        [
          [q[0] - r, q[1] + r * 0.5],
          [q[0] - r * 0.7, q[1] - r * 0.7],
          [q[0] + r * 0.3, q[1] - r],
          [q[0] + r, q[1] - r * 0.2],
          [q[0] + r * 0.7, q[1] + r * 0.7],
          [q[0] - r * 0.3, q[1] + r * 0.9],
        ],
        { lw: 1.5, core: 0.4 },
      );
    }
    if (p.mode === 'daze') {
      spiralEye(c, e1[0] + 0.5, e1[1] - 0.3, 3.6);
      spiralEye(c, e2[0] + 0.5, e2[1] - 0.3, 2.9);
    } else {
      const blaze = p.mode === 'breathe';
      const squint = p.mode === 'inhale';
      eye(c, e1[0] + 0.8, e1[1] - 0.3, 3.2, squint ? 1.1 : 2.6, { socket: 1, blaze, lid: p.mode === 'walk' ? 0.3 : 0 });
      eye(c, e2[0] + 0.8, e2[1] - 0.3, 2.5, squint ? 0.9 : 2.1, { socket: 1, blaze, lid: p.mode === 'walk' ? 0.3 : 0 });
      if (squint || blaze) {
        brow(c, e1[0] - 2.5, e1[1] - 5, e1[0] + 4, e1[1] - 2, 1.7);
        brow(c, e2[0] - 2, e2[1] - 4.2, e2[0] + 3.4, e2[1] - 1.8, 1.6);
      }
    }
    // near front leg, stout, with splayed claws
    limb(c, [S([13, -25]), [19 + s * 2, -13], [18 + s * 2.5, -2.5]], 10, 7.5);
    iceFoot(c, 21 + s * 2.5, -1.5, 12, 3);
    claws(c, 27 + s * 2.5, -0.8, 0.15, false, 3);
    c.restore();
    // what the mouth does to the air in front of it
    if (p.mode === 'inhale') {
      c.lineCap = 'round';
      const rnd = seeded(5);
      for (let i = 0; i < 6; i++) {
        const y = -62 + i * 7 + rnd() * 2;
        const x0 = 49 - rnd() * 2;
        const x1 = x0 - 6 - rnd() * 3;
        c.strokeStyle = withAlpha(RP.ice1, 0.9);
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(x0, y);
        c.quadraticCurveTo((x0 + x1) / 2, y + (-44 - y) * 0.15, x1, y + (-44 - y) * 0.4);
        c.stroke();
      }
      c.lineCap = 'butt';
      mote(c, 46, -68, 1.2, 0.3);
      mote(c, 47, -24, 1, 0.8);
    } else if (p.mode === 'breathe') {
      const ox = 44;
      const oy = -40;
      c.beginPath();
      c.moveTo(ox - 2, oy - 7);
      c.lineTo(50, oy - 17);
      c.lineTo(50, oy + 17);
      c.lineTo(ox - 2, oy + 7);
      c.closePath();
      c.fillStyle = linear(c, ox, 0, 50, 0, [
        [0, withAlpha(RP.iceRim, 0.95)],
        [1, withAlpha(RP.ice3, 0.4)],
      ]);
      c.fill();
      c.lineCap = 'round';
      for (const [dy, w] of [
        [-13, 1.2],
        [-5, 1.6],
        [4, 1.6],
        [12, 1.2],
      ]) {
        c.strokeStyle = withAlpha(RP.ice1, 0.9);
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(ox, oy + dy * 0.35);
        c.lineTo(49.5, oy + dy);
        c.stroke();
      }
      c.lineCap = 'butt';
      mote(c, 47, oy - 9, 1.2, 0.2);
      mote(c, 48, oy + 7, 1.3, 0.7);
    } else if (p.mode === 'daze') {
      // coughing: puffs of snow, and dizzy stars
      snowPuff(c, 44, -24, 3.8, 91, 3);
      snowPuff(c, 46.5, -33, 2.6, 92, 3);
      mote(c, 47, -16, 1, 0.5);
      for (const [x, y] of [
        [-6, -74],
        [6, -78],
        [17, -72],
      ]) {
        sparkle(c, x, y, 2.5, RP.ice1, 1);
      }
    }
  });
}

// ------------------------------------------------------------- Whitestag

interface StagPose {
  /** body transform about the back hip */
  bodyRot: number;
  bodyDy: number;
  /** neck rotation about the withers, and the head's extra tuck about the poll */
  neck: number;
  tuck: number;
  /** extra levelling of the antlers about their base */
  lev: number;
  legsFar: Pt[][];
  legsNear: Pt[][];
  charge: boolean;
  paw: boolean;
}

function stagPose(f: number): StagPose {
  if (f === 2) {
    // wind-up: head down, antlers levelled, a forehoof pawing the snow
    return {
      bodyRot: 0.07,
      bodyDy: 1.5,
      neck: 0.5,
      tuck: 0.75,
      lev: 0.12,
      legsFar: [
        [[-24, -34], [-22, -22], [-29, -12], [-27, -1.5]],
        [[10, -34], [11, -22], [9, -11], [10, -1.5]],
      ],
      legsNear: [
        [[-19, -32], [-17, -21], [-24, -11], [-22, -1.5]],
        [[14, -32], [20, -25], [25, -18], [23, -10]],
      ],
      charge: true,
      paw: true,
    };
  }
  if (f === 3) {
    // full stretch: a flying leap, forelegs gathered, hind legs thrust back
    return {
      bodyRot: -0.04,
      bodyDy: 3,
      neck: 0.55,
      tuck: 0.75,
      lev: 0.15,
      legsFar: [
        [[-24, -34], [-31, -27], [-38, -24], [-45, -22]],
        [[10, -34], [17, -27], [12, -20], [17, -15]],
      ],
      legsNear: [
        [[-19, -32], [-25, -23], [-32, -17], [-38, -14]],
        [[14, -32], [22, -26], [18, -18], [24, -14]],
      ],
      charge: true,
      paw: false,
    };
  }
  const s = f === 0 ? 1 : -1;
  return {
    bodyRot: 0,
    bodyDy: f === 0 ? 0 : -0.8,
    neck: f === 0 ? 0 : 0.03,
    tuck: 0,
    lev: 0,
    legsFar: [
      [[-24, -34], [-23 + s, -22], [-28 + s * 3, -12], [-26 + s * 4, -1.5]],
      [[10, -34], [11 - s, -22], [11 - s * 2, -11], [11 - s * 3.5, -1.5]],
    ],
    legsNear: [
      [[-19, -32], [-18 - s, -21], [-23 - s * 3, -11], [-21 - s * 4, -1.5]],
      [[14, -32], [15 + s, -21], [15 + s * 2, -11], [15 + s * 3.5, -1.5]],
    ],
    charge: false,
    paw: false,
  };
}

interface Branch {
  pts: Pt[];
  w0: number;
  w1: number;
}

/** A frozen-tree antler, base at (0,0): a beam sweeping back with tines rising both ways. */
const ANTLER: Branch[] = [
  { pts: [[0, 0], [-4, -8], [-12, -16], [-22, -20.5], [-31, -22]], w0: 4.8, w1: 1.6 },
  { pts: [[-1, -3], [6, -6], [11, -5.5]], w0: 2.8, w1: 1.1 },
  { pts: [[-4.5, -8.5], [-2, -17], [2, -24], [6, -27]], w0: 3.4, w1: 1.2 },
  { pts: [[-2.2, -15.5], [4, -17], [9, -16]], w0: 2.2, w1: 1 },
  { pts: [[-11.5, -15.5], [-12, -23], [-9, -29]], w0: 3, w1: 1.1 },
  { pts: [[-20, -20], [-22, -25.5], [-20, -29.5]], w0: 2.6, w1: 1 },
  { pts: [[-27, -21.5], [-31, -26], [-35, -27]], w0: 2.2, w1: 0.9 },
];
/** Little icicles hanging under the antler's branches. */
const ANTLER_ICICLES: [number, number, number][] = [
  [-8, -12.5, 3.4],
  [-16, -18.5, 3],
  [-25, -21.5, 2.6],
  [4, -5.8, 2.4],
  [3, -16.6, 2.2],
];

function antler(c: Ctx, map: (p: Pt) => Pt, dark: boolean, a: number): void {
  for (const b of ANTLER) limb(c, b.pts.map(map), b.w0, b.w1, dark, 1.3);
  for (const [x, y, l] of ANTLER_ICICLES) {
    const [bx, by] = map([x, y]);
    shard(c, bx, by, Math.PI / 2 + a * 0.25, l, 0.9, dark, 0.9);
  }
}

function stag(f: number) {
  return wrap((c) => {
    const p = stagPose(f);
    c.translate(p.charge ? -10 : -8, 0);
    const piv: Pt = [-22, -34];
    const B = rot(piv[0], piv[1], p.bodyRot, 0, p.bodyDy);
    const N: Pt = [14, -44];
    const P: Pt = [27, -63];
    const Nk = (q: Pt): Pt => B(rot(N[0], N[1], p.neck)(q));
    const Hd = (q: Pt): Pt => Nk(rot(P[0], P[1], p.tuck)(q));
    const hoof = (q: Pt, dark: boolean) => {
      gem(c, [[q[0] - 2, q[1] - 2.2], [q[0] + 2, q[1] - 2.2], [q[0] + 3, q[1] + 1.4], [q[0] - 2.4, q[1] + 1.4]], {
        fill: dark ? RP.ice0 : RP.glare0,
        lw: 1.2,
        rim: false,
        facet: 0.6,
      });
    };
    const legPts = (leg: Pt[]): Pt[] => [B(leg[0]), B(leg[1]), leg[2], leg[3]];
    const scale = p.charge ? 0.72 : 0.82;
    const antBase: Pt = [27.5, -66.5];
    const lv = rot(antBase[0], antBase[1], p.lev);
    // far legs
    for (const leg of p.legsFar) {
      limb(c, legPts(leg), 5.6, 3, true);
      hoof(leg[3], true);
    }
    // far antler (behind the head)
    antler(c, (q) => Hd(lv([antBase[0] + 5 + q[0] * scale * 0.9, antBase[1] - 0.5 + q[1] * scale * 0.9])), true, p.neck + p.tuck + p.lev);
    // tail
    {
      const t = B([-31, -45]);
      shard(c, t[0], t[1], -2.6 + p.bodyRot, 7, 2.6);
    }
    // body
    const body: Pt[] = ([[-32, -42], [-24, -50], [-8, -52], [8, -51], [18, -46], [22, -38], [16, -30], [2, -28], [-16, -29], [-28, -33]] as Pt[]).map(B);
    gem(c, body, { core: 0.85, coreK: 0.55, apex: B([-6, -44]) });
    // neck
    const neck: Pt[] = ([[8, -49], [18, -62], [26, -66], [31, -60], [25, -47], [20, -36]] as Pt[]).map(Nk);
    gem(c, neck, { core: 0.6, apex: Nk([18, -54]) });
    // mane of icicles down the throat
    for (const [x, y, a, l] of [
      [22, -40, 1.9, 6],
      [24.5, -46, 1.45, 6.5],
      [27.5, -53, 1.0, 5.5],
    ]) {
      const q = Nk([x, y]);
      shard(c, q[0], q[1], a + p.neck, l, 2, false, 1.1);
    }
    // head
    const head: Pt[] = ([[23, -66], [30, -69.5], [36, -67.5], [44, -60], [43.5, -56.5], [35, -56], [27, -58.5]] as Pt[]).map(Hd);
    gem(c, head, { core: 0.4, apex: Hd([32, -64]) });
    {
      const ear = Hd([28, -67]);
      shard(c, ear[0], ear[1], Math.PI + 0.55 + p.neck + p.tuck, 7, 2, false, 1.1);
      const nose = Hd([43.3, -58.4]);
      c.fillStyle = RP.ice0;
      circle(c, nose[0], nose[1], 1.3);
      c.fill();
      const e = Hd([33, -63.6]);
      eye(c, e[0], e[1], p.charge ? 2.3 : 1.9, 1.4, { rot: 0.25 + p.neck + p.tuck, socket: 1, blaze: p.charge });
      if (p.charge) {
        const b0 = Hd([30.5, -67.2]);
        const b1 = Hd([36, -64.8]);
        brow(c, b0[0], b0[1], b1[0], b1[1], 1.5);
      }
    }
    // near antler
    antler(c, (q) => Hd(lv([antBase[0] + q[0] * scale, antBase[1] + q[1] * scale])), false, p.neck + p.tuck + p.lev);
    // near legs
    for (const leg of p.legsNear) {
      limb(c, legPts(leg), 6.2, 3.4, false);
      hoof(leg[3], false);
    }
    if (p.paw) {
      snowPuff(c, 28, -3, 3.4, 71, 3);
      mote(c, 31, -9, 0.9, 0.4);
      mote(c, 25, -6, 0.7, 1.1);
    }
    if (f === 3) {
      snowPuff(c, -40, -3, 4, 81, 4);
      c.lineCap = 'round';
      c.strokeStyle = withAlpha(RP.ice1, 0.75);
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-46, -50);
      c.lineTo(-37, -50);
      c.moveTo(-46, -42);
      c.lineTo(-39, -42);
      c.stroke();
      c.lineCap = 'butt';
    }
  });
}

// --------------------------------------------------------------- Icicle

function icicle(c: Ctx): void {
  c.save();
  c.lineJoin = 'miter';
  glow(c, 2, 0, 7, RP.ice2, 0.5);
  const top: Pt[] = [[-10, -0.6], [-7, -3.4], [3, -2.4], [10.5, 0]];
  const bot: Pt[] = [[10.5, 0], [3, 2.4], [-7, 3.4], [-10, 0.6]];
  path(c, [...top, ...bot]);
  c.fillStyle = RP.ice2;
  c.fill();
  c.save();
  path(c, [...top, ...bot]);
  c.clip();
  path(c, [...top, [-10, 0.6]]);
  c.fillStyle = RP.ice3;
  c.fill();
  c.fillStyle = RP.ice1;
  path(c, [[10.5, 0], [3, 2.4], [-7, 3.4], [-10, 0.6], [-7, 0.6], [3, 0.5]]);
  c.fill();
  c.strokeStyle = RP.iceRim;
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(-6.5, -1.8);
  c.lineTo(5, -1);
  c.stroke();
  c.restore();
  path(c, [...top, ...bot]);
  outline(c, 1.3);
  c.restore();
}

// ---------------------------------------------------------------- sheet

const D = (w: number, h: number, feet: number, draw: (c: Ctx) => void, shadow: number, flash = true): SpriteDef => ({
  w,
  h,
  ax: 0.5,
  ay: feet / h,
  draw,
  flash,
  shadow,
});

export const RIME_ENEMY_SPRITES: Record<string, SpriteDef> = {
  rimeling_a: D(32, 36, 32, rimeling(false), 12),
  rimeling_b: D(32, 36, 32, rimeling(true), 12),
  thief_a: D(38, 40, 36, thief(0), 14),
  thief_b: D(38, 40, 36, thief(1), 14),
  thief_c: D(38, 40, 36, thief(2), 14),
  thief_d: D(38, 40, 36, thief(3), 14),
  thief_e: D(38, 40, 36, thief(4), 14),
  caller_a: D(40, 58, 54, hailcaller(0), 15),
  caller_b: D(40, 58, 54, hailcaller(1), 15),
  caller_c: D(40, 58, 54, hailcaller(2), 15),
  bergback_a: D(70, 64, 58, bergback(0, true), 26),
  bergback_b: D(70, 64, 58, bergback(1, true), 26),
  bergback_c: D(70, 64, 58, bergback(2, true), 26),
  bergback_bare_a: D(70, 64, 58, bergback(0, false), 26),
  bergback_bare_b: D(70, 64, 58, bergback(1, false), 26),
  skater_a: D(40, 36, 32, skater(0), 15),
  skater_b: D(40, 36, 32, skater(1), 15),
  skater_c: D(40, 36, 32, skater(2), 15),
  maw_mound: D(46, 24, 18, mound(false), 0, false),
  maw_steam: D(46, 30, 24, mound(true), 0, false),
  maw_a: D(52, 46, 40, maw(0), 20),
  maw_b: D(52, 46, 40, maw(1), 20),
  maw_c: D(52, 46, 40, maw(2), 20),
  flake_a: D(36, 44, 44, hushflake(0), 10),
  flake_b: D(36, 44, 44, hushflake(1), 10),
  wing_a: D(60, 42, 42, galewing(0), 14),
  wing_b: D(60, 42, 42, galewing(1), 14),
  wing_c: D(60, 42, 42, galewing(2), 14),
  quencher_a: D(100, 94, 86, quencher(0), 40),
  quencher_b: D(100, 94, 86, quencher(1), 40),
  quencher_c: D(100, 94, 86, quencher(2), 40),
  quencher_d: D(100, 94, 86, quencher(3), 40),
  quencher_e: D(100, 94, 86, quencher(4), 40),
  stag_a: D(106, 100, 95, stag(0), 34),
  stag_b: D(106, 100, 95, stag(1), 34),
  stag_c: D(106, 100, 95, stag(2), 34),
  stag_d: D(106, 100, 95, stag(3), 34),
  icicle: { w: 24, h: 10, ax: 0.5, ay: 0.5, draw: icicle },
};

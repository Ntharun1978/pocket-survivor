/**
 * The Gloam's second wave: Bog Eye, Thornback, Mire Bloat, Tangle, Tanglet.
 * Same house style as sprites.ts: thick dark outline, gloam3 -> gloam1 body,
 * magenta rim-light on the upper-left edge, glowing pale-pink eyes. All face right.
 */
import type { SpriteDef } from '../../../art/atlas';
import { circle, ellipse, glow, linear, radial, withAlpha, type Ctx } from '../../../art/draw';
import { P } from '../../../art/palette';

const OUT = '#12081c';

type Pt = [number, number];

function outline(c: Ctx, w = 1.6, col = OUT): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}

function bodyFill(c: Ctx, top: number, bottom: number): CanvasGradient {
  return linear(c, 0, top, 0, bottom, [
    [0, P.gloam3],
    [0.55, P.gloam2],
    [1, P.gloam1],
  ]);
}

/** Small glowing Gloam eye (pale pink with a magenta halo). */
function eye(c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0, hot = P.dangerHot): void {
  c.fillStyle = withAlpha(P.rim, 0.5);
  ellipse(c, x, y, rx + 1.5, ry + 1.4, rot);
  c.fill();
  c.fillStyle = hot;
  ellipse(c, x, y, rx, ry, rot);
  c.fill();
}

function qpt(p0: Pt, p1: Pt, p2: Pt, t: number): Pt {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
}

/** Points along a smooth curve through the midpoints of a control polyline. */
function sample(pts: Pt[], per = 8): Pt[] {
  if (pts.length === 2) {
    const out: Pt[] = [];
    for (let k = 0; k <= per; k++) {
      const t = k / per;
      out.push([pts[0][0] + (pts[1][0] - pts[0][0]) * t, pts[0][1] + (pts[1][1] - pts[0][1]) * t]);
    }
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

/** Builds the outline of a tapered strand (w0 at the start, w1 at the end). */
function taperPath(c: Ctx, s: Pt[], w0: number, w1: number): void {
  const n = s.length;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let j = 0; j < n; j++) {
    const a = s[Math.max(0, j - 1)];
    const b = s[Math.min(n - 1, j + 1)];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const w = (w0 + (w1 - w0) * (j / (n - 1))) / 2;
    left.push([s[j][0] - dy * w, s[j][1] + dx * w]);
    right.push([s[j][0] + dy * w, s[j][1] - dx * w]);
  }
  c.beginPath();
  c.moveTo(left[0][0], left[0][1]);
  for (let j = 1; j < n; j++) c.lineTo(left[j][0], left[j][1]);
  // rounded end cap
  const e = s[n - 1];
  c.arc(e[0], e[1], Math.max(0.01, w1 / 2), Math.atan2(left[n - 1][1] - e[1], left[n - 1][0] - e[0]), Math.atan2(right[n - 1][1] - e[1], right[n - 1][0] - e[0]), true);
  for (let j = n - 1; j >= 0; j--) c.lineTo(right[j][0], right[j][1]);
  const b0 = s[0];
  c.arc(b0[0], b0[1], Math.max(0.01, w0 / 2), Math.atan2(right[0][1] - b0[1], right[0][0] - b0[0]), Math.atan2(left[0][1] - b0[1], left[0][0] - b0[0]), true);
  c.closePath();
}

/** Inner rim-light along the upper-left edge of the current path. */
function innerRim(c: Ctx, path: () => void, d = 1.1, w = 1.6, col = P.rim): void {
  c.save();
  path();
  c.clip();
  c.translate(d, d * 1.1);
  path();
  c.strokeStyle = col;
  c.lineWidth = w;
  c.stroke();
  c.restore();
}

/** A tapered limb / root with outline; optional inner rim. */
function taper(c: Ctx, pts: Pt[], w0: number, w1: number, fill: string | CanvasGradient, rim?: string): void {
  const s = sample(pts);
  taperPath(c, s, w0, w1);
  c.fillStyle = fill;
  c.fill();
  if (rim) innerRim(c, () => taperPath(c, s, w0, w1), 0.9, 1.3, rim);
  taperPath(c, s, w0, w1);
  outline(c, 1.4);
}

/** A thorn: small triangle at (x,y) pointing along angle a. */
function thorn(c: Ctx, x: number, y: number, a: number, len: number, base: number, tip = P.rim): void {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const tx = x + dx * len;
  const ty = y + dy * len;
  c.beginPath();
  c.moveTo(x - dy * base, y + dx * base);
  c.lineTo(tx, ty);
  c.lineTo(x + dy * base, y - dx * base);
  c.closePath();
  c.fillStyle = P.gloam2;
  c.fill();
  outline(c, 1.1);
  c.strokeStyle = tip;
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(x + dx * len * 0.45 - dy * base * 0.4, y + dy * len * 0.45 + dx * base * 0.4);
  c.lineTo(tx - dx * 0.4, ty - dy * 0.4);
  c.stroke();
}

function foot(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string, toes = 0): void {
  c.fillStyle = fill;
  ellipse(c, x, y, rx, ry);
  c.fill();
  outline(c, 1.3);
  if (toes) {
    c.strokeStyle = OUT;
    c.lineWidth = 0.9;
    for (let i = 1; i <= toes; i++) {
      const tx = x - rx + (2 * rx * i) / (toes + 1) + rx * 0.2;
      c.beginPath();
      c.moveTo(tx, y + ry);
      c.lineTo(tx - 0.3, y + ry * 0.1);
      c.stroke();
    }
  }
}

// --------------------------------------------------------------- Bog Eye

function bogEye(frame: number) {
  return (c: Ctx): void => {
    const spit = frame === 2;
    const st = frame === 1 ? 1 : -1;
    const bob = frame === 1 ? -1 : 0;
    // far legs (in shadow)
    if (spit) {
      foot(c, -13, -1.6, 4.4, 1.6, P.gloam1);
      taper(c, [[4, -9], [8, -8], [10, -4.5]], 3.6, 2.6, P.gloam1);
      foot(c, 11, -4, 3, 1.5, P.gloam1);
    } else {
      foot(c, -12 + st, -1.6, 4.4, 1.6, P.gloam1);
      taper(c, [[4, -8 + bob], [6 - st, -4], [6 - st * 1.5, -1.5]], 3.6, 2.6, P.gloam1);
      foot(c, 7 - st * 1.5, -1.6, 3.2, 1.6, P.gloam1);
    }
    c.save();
    if (spit) {
      c.translate(-10, -2);
      c.rotate(-0.26);
      c.translate(10, 2);
    } else c.translate(0, bob);
    // bulb body
    const body = () => ellipse(c, 0, -13, 14.5, 10.5);
    body();
    c.fillStyle = bodyFill(c, -23.5, -2.5);
    c.fill();
    // pale belly
    c.save();
    body();
    c.clip();
    c.fillStyle = withAlpha(P.violet, 0.22);
    ellipse(c, 5, -3, 11, 5.5);
    c.fill();
    c.restore();
    innerRim(c, body, 1.2, 1.8);
    body();
    outline(c);
    // warts
    for (const [x, y, r] of [
      [-10, -16, 1.8],
      [-6, -21, 1.5],
      [-12.5, -11, 1.3],
      [-3, -11, 1.1],
    ]) {
      c.fillStyle = P.gloam3;
      circle(c, x, y, r);
      c.fill();
      outline(c, 0.9, P.gloam0);
      c.fillStyle = withAlpha(P.rim, 0.85);
      circle(c, x - r * 0.35, y - r * 0.35, r * 0.4);
      c.fill();
    }
    // wide maw
    if (spit) {
      glow(c, 13.5, -9.5, 6.5, P.danger, 0.75);
      c.fillStyle = P.gloam3;
      ellipse(c, 13, -9.5, 3.7, 4.5, 0.1);
      c.fill();
      outline(c, 1.5);
      c.fillStyle = P.danger;
      ellipse(c, 13.4, -9.5, 2.2, 2.9, 0.1);
      c.fill();
      c.fillStyle = P.dangerHot;
      circle(c, 13.8, -9.9, 1.3);
      c.fill();
    } else {
      c.beginPath();
      c.moveTo(0, -9.5);
      c.quadraticCurveTo(8, -3.5 - bob * 0.8, 14.2, -10.5);
      c.quadraticCurveTo(8, -7.5, 0, -9.5);
      c.fillStyle = P.gloam0;
      c.fill();
      outline(c, 1.4);
      // drool of glowing bile
      c.fillStyle = P.danger;
      ellipse(c, 9, -6 - bob * 0.5, 1.3, 1.6 + (frame === 1 ? 0.6 : 0));
      c.fill();
      c.fillStyle = P.dangerHot;
      circle(c, 8.8, -6.3 - bob * 0.5, 0.5);
      c.fill();
    }
    // the eye
    const ex = 3;
    const ey = -19;
    glow(c, ex, ey, 11, P.rim, 0.6);
    c.fillStyle = P.gloam2;
    circle(c, ex, ey, 8.6);
    c.fill();
    outline(c, 1.6);
    c.fillStyle = radial(c, ex - 1.5, ey - 1.5, 0.5, 7.2, [
      [0, '#ffffff'],
      [0.55, P.dangerHot],
      [1, P.rim],
    ]);
    circle(c, ex, ey, 6.6);
    c.fill();
    // slit pupil looking ahead
    c.fillStyle = P.gloam0;
    ellipse(c, ex + 2, ey + 0.3, spit ? 1.2 : 1.7, spit ? 4.8 : 4.2);
    c.fill();
    c.fillStyle = '#ffffff';
    circle(c, ex - 2.2, ey - 2.8, 1.2);
    c.fill();
    if (!spit) {
      // heavy lid
      const ly = ey - 4.6 + bob * 0.6;
      c.save();
      circle(c, ex, ey, 6.6);
      c.clip();
      c.fillStyle = P.gloam3;
      c.fillRect(ex - 8, ey - 8, 16, ly - (ey - 8));
      c.restore();
      c.strokeStyle = OUT;
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(ex - 6.4, ly);
      c.lineTo(ex + 6.4, ly);
      c.stroke();
    }
    // socket rim-light
    c.strokeStyle = P.rim;
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(ex, ey, 7.8, Math.PI * 1.05, Math.PI * 1.55);
    c.stroke();
    c.restore();
    // near legs: a big frog haunch and a stubby front leg
    const hy = spit ? -7 : -7.5 + bob;
    const haunch = () => ellipse(c, -9, hy, 6.4, 5, -0.35);
    haunch();
    c.fillStyle = linear(c, 0, hy - 5, 0, hy + 5, [
      [0, P.gloam3],
      [1, P.gloam2],
    ]);
    c.fill();
    innerRim(c, haunch, 1, 1.4);
    haunch();
    outline(c, 1.5);
    const fx = spit ? -8 : -7 - st * 1.5;
    foot(c, fx, -1.7, 5, 1.7, P.gloam2, 2);
    if (spit) {
      taper(c, [[6, -9], [11, -8.5], [13, -5]], 4.2, 3, P.gloam2, P.gloam3);
      foot(c, 14, -4.2, 3.3, 1.6, P.gloam2, 1);
    } else {
      taper(c, [[6, -8 + bob], [9 + st, -4.5], [10 + st * 1.5, -1.8]], 4.2, 3, P.gloam2, P.gloam3);
      foot(c, 11 + st * 1.5, -1.6, 3.4, 1.6, P.gloam2, 1);
    }
  };
}

// ------------------------------------------------------------- Thornback

interface BoarPose {
  map: (x: number, y: number) => Pt;
  far: Pt[][];
  near: Pt[][];
  spineLean: number;
  spineLen: number;
  ear: Pt;
  hot: boolean;
  streaks: boolean;
}

function rotAbout(cx: number, cy: number, a: number, sx = 1, sy = 1, dx = 0, dy = 0) {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  return (x: number, y: number): Pt => {
    const px = (x - cx) * sx;
    const py = (y - cy) * sy;
    return [cx + px * ca - py * sa + dx, cy + px * sa + py * ca + dy];
  };
}

function boarPose(frame: number): BoarPose {
  if (frame === 2) {
    // wind-up: head down, hunched, a front hoof pawing the mud
    return {
      map: rotAbout(-16, -8, 0.17, 0.92, 1.12, -1, 0.5),
      far: [
        [[-13, -9], [-15, -4], [-16, -1.2]],
        [[9, -9], [8, -4], [9, -1.2]],
      ],
      near: [
        [[-10, -9], [-12, -4], [-11, -1.2]],
        [[12, -8], [17, -6], [16, -2.5]],
      ],
      spineLean: -0.1,
      spineLen: 1.3,
      ear: [2, -28],
      hot: true,
      streaks: false,
    };
  }
  if (frame === 3) {
    // charge: long and low, legs flung fore and aft, ears pinned back
    return {
      map: (x, y) => [x * 1.04 - 1.5, y * 0.8 - 1],
      far: [
        [[-14, -8], [-18, -5], [-21, -2.4]],
        [[13, -8], [17, -5], [20.5, -3]],
      ],
      near: [
        [[-11, -8], [-15, -4.5], [-18, -1.2]],
        [[15, -7], [18, -4], [21, -1.6]],
      ],
      spineLean: -0.9,
      spineLen: 0.85,
      ear: [-5, -21],
      hot: true,
      streaks: true,
    };
  }
  const s = frame === 0 ? 1 : -1;
  return {
    map: (x, y) => [x - 1, y + (frame === 1 ? -0.8 : 0)],
    far: [
      [[-13, -9], [-15 - s * 1.5, -4], [-16 - s * 2.5, -1.2]],
      [[9, -9], [9 + s * 1.5, -4], [9 + s * 2.5, -1.2]],
    ],
    near: [
      [[-10, -9], [-12 + s * 1.5, -4], [-12 + s * 2.5, -1.2]],
      [[12, -9], [11 - s * 1.5, -4], [11 - s * 2.5, -1.2]],
    ],
    spineLean: -0.35,
    spineLen: 1,
    ear: [3, -30],
    hot: false,
    streaks: false,
  };
}

function hoof(c: Ctx, x: number, y: number): void {
  c.beginPath();
  c.moveTo(x - 2.3, y - 1.4);
  c.lineTo(x + 2.4, y - 1.4);
  c.lineTo(x + 2.9, y + 1.2);
  c.lineTo(x - 2.4, y + 1.2);
  c.closePath();
  c.fillStyle = P.gloam0;
  c.fill();
  outline(c, 1.1);
}

function thornback(frame: number) {
  return (c: Ctx): void => {
    const pose = boarPose(frame);
    const m = pose.map;
    const mv = (x: number, y: number) => {
      const [a, b] = m(x, y);
      c.moveTo(a, b);
    };
    const qd = (cx: number, cy: number, x: number, y: number) => {
      const [a, b] = m(cx, cy);
      const [d, e] = m(x, y);
      c.quadraticCurveTo(a, b, d, e);
    };
    const legPts = (leg: Pt[]): Pt[] => [m(leg[0][0], leg[0][1]), [leg[1][0] - (frame === 3 ? 1.5 : 1), leg[1][1]], [leg[2][0] - (frame === 3 ? 1.5 : 1), leg[2][1]]];
    if (pose.streaks) {
      // mud thrown up behind the charge
      c.fillStyle = withAlpha(P.fen3, 0.7);
      for (const [x, y, rr] of [
        [-22.5, -2, 1.4],
        [-21, -5.5, 1],
        [-23, -8, 0.8],
        [-17, -2.5, 0.9],
      ]) {
        circle(c, x, y, rr);
        c.fill();
      }
    }
    // far legs
    for (const leg of pose.far) {
      const p = legPts(leg);
      taper(c, p, 5.4, 3.2, P.gloam1);
      hoof(c, p[2][0] + 0.3, p[2][1]);
    }
    // thorn spines along the back (behind the body)
    const back1: [Pt, Pt, Pt] = [[-19, -12], [-19, -22], [-6, -23]];
    const back2: [Pt, Pt, Pt] = [[-6, -23], [4, -27], [10, -22]];
    const spines: Pt[] = [];
    for (const t of [0.3, 0.62, 0.9]) spines.push(qpt(...back1, t));
    for (const t of [0.28, 0.58, 0.86]) spines.push(qpt(...back2, t));
    spines.push([13.5, -20]);
    spines.forEach(([x, y], i) => {
      const [sx, sy] = m(x, y + 1.6);
      const len = (5.5 + (i % 2) * 2.4 + (i > 1 && i < 5 ? 1.6 : 0) - (i === 6 ? 2.5 : 0)) * pose.spineLen;
      const a = -Math.PI / 2 + pose.spineLean - (i - 3) * 0.08;
      thorn(c, sx, sy, a, len + 1.5, 2.4);
    });
    {
      const [tx, ty] = m(-19, -13);
      thorn(c, tx, ty, Math.PI * 1.08, 4, 1.4);
    }
    // body
    const bodyPath = () => {
      c.beginPath();
      mv(-19, -12);
      qd(-19, -22, -6, -23);
      qd(4, -27, 10, -22);
      qd(16, -19, 21.5, -13);
      qd(23.5, -10, 22, -7);
      qd(18, -4.5, 12, -6);
      qd(0, -4, -10, -6);
      qd(-18, -6, -19, -12);
      c.closePath();
    };
    bodyPath();
    c.fillStyle = bodyFill(c, m(0, -26)[1], m(0, -5)[1]);
    c.fill();
    innerRim(c, bodyPath, 1.2, 1.8);
    bodyPath();
    outline(c);
    // bristle texture and the jowl crease
    c.strokeStyle = withAlpha(P.gloam0, 0.75);
    c.lineWidth = 0.9;
    for (const [x, y] of [
      [-13, -15],
      [-8, -18],
      [-3, -16],
      [2, -21],
      [-10, -10],
      [-4, -11],
      [4, -14],
    ]) {
      c.beginPath();
      mv(x, y);
      const [a, b] = m(x - 2.2, y - 1.2);
      c.lineTo(a, b);
      c.stroke();
    }
    c.lineWidth = 1.3;
    c.strokeStyle = OUT;
    c.beginPath();
    mv(10.5, -20);
    qd(8, -13, 12.5, -6.5);
    c.stroke();
    // ear
    const [ex, ey] = pose.ear;
    c.beginPath();
    mv(5, -23.5);
    c.lineTo(ex, ey);
    {
      const [a, b] = m(10.5, -21.5);
      c.quadraticCurveTo((ex + a) / 2 + 2, (ey + b) / 2, a, b);
    }
    c.closePath();
    c.fillStyle = P.gloam3;
    c.fill();
    outline(c, 1.3);
    // snout disc
    {
      const [sx, sy] = m(21.6, -10);
      c.fillStyle = P.gloam3;
      ellipse(c, sx, sy, 1.9, 3);
      c.fill();
      outline(c, 1.2);
      c.fillStyle = OUT;
      circle(c, sx + 0.3, sy - 1, 0.6);
      c.fill();
      circle(c, sx + 0.3, sy + 1, 0.6);
      c.fill();
    }
    // glowing tusk
    {
      const [bx, by] = m(16, -7);
      const [tx, ty] = m(21.5, -17);
      glow(c, (bx + tx) / 2, (by + ty) / 2, 5.5, P.rim, 0.75);
      c.beginPath();
      c.moveTo(bx - 1.8, by + 0.4);
      c.quadraticCurveTo(bx + 5, by + 0.5, tx, ty);
      c.quadraticCurveTo(bx + 2, by - 2.5, bx + 1.8, by - 2.4);
      c.closePath();
      c.fillStyle = P.dangerHot;
      c.fill();
      outline(c, 1.1);
    }
    // eye
    {
      const [x, y] = m(13, -17);
      eye(c, x, y, pose.hot ? 2.4 : 2.1, pose.hot ? 1.6 : 1.7, -0.35, pose.hot ? P.danger : P.dangerHot);
      if (pose.hot) {
        c.fillStyle = P.dangerHot;
        circle(c, x + 0.4, y - 0.2, 0.8);
        c.fill();
      }
      c.strokeStyle = OUT;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x - 3.2, y - 3.2);
      c.lineTo(x + 2.8, y - 1.3);
      c.stroke();
    }
    // near legs
    for (const leg of pose.near) {
      const p = legPts(leg);
      taper(c, p, 6, 3.6, P.gloam2, P.gloam3);
      hoof(c, p[2][0] + 0.3, p[2][1]);
    }
    if (frame === 2) {
      // mud kicked up by the pawing hoof
      c.fillStyle = withAlpha(P.fen3, 0.7);
      circle(c, 19.5, -1.5, 1.3);
      c.fill();
      circle(c, 21.5, -4.5, 1);
      c.fill();
      circle(c, 18, -5.5, 0.8);
      c.fill();
    }
  };
}

// ------------------------------------------------------------ Mire Bloat

const CRACKS: Pt[][] = [
  [[-0.55, -0.55], [-0.3, -0.35], [-0.38, -0.1], [-0.12, 0.05]],
  [[0.1, -0.8], [0.18, -0.55], [0.05, -0.4]],
  [[0.1, 0.5], [-0.05, 0.65], [0.12, 0.82]],
  [[0.42, -0.78], [0.6, -0.55], [0.8, -0.52]],
  [[-0.75, 0.25], [-0.5, 0.38], [-0.55, 0.6]],
];

function bloat(frame: number) {
  return (c: Ctx): void => {
    const swell = frame === 2;
    const squash = frame === 1;
    const rx = swell ? 19.5 : squash ? 16.4 : 15.4;
    const ry = swell ? 19 : squash ? 14.2 : 15.2;
    const cy = swell ? -22 : -2.5 - ry;
    // tiny legs
    const lift = (i: number) => (swell ? 0 : (i + frame) % 2 === 0 ? 1.4 : 0);
    const legX = swell ? [-9, -3.5, 3.5, 9] : [-8, -3, 3, 8];
    legX.forEach((x, i) => {
      const far = i % 2 === 1;
      const y0 = cy + ry * 0.8;
      taper(c, [[x * 0.8, y0], [x, y0 + 3], [x + 0.5, -1.2 - lift(i)]], far ? 3.6 : 4.2, far ? 2.4 : 2.8, far ? P.gloam1 : P.gloam2);
    });
    // vent knot on top
    const ty = cy - ry;
    c.fillStyle = P.gloam2;
    ellipse(c, -1.5, ty + 0.8, 4.2, 2.8, -0.2);
    c.fill();
    outline(c, 1.4);
    c.fillStyle = swell ? P.dangerHot : P.danger;
    ellipse(c, -1.5, ty, 1.6, 1);
    c.fill();
    // the sack
    ellipse(c, 0, cy, rx, ry);
    c.fillStyle = radial(c, -rx * 0.35, cy - ry * 0.4, 1, rx * 1.3, [
      [0, P.gloam3],
      [0.55, P.gloam2],
      [1, P.gloam1],
    ]);
    c.fill();
    c.save();
    ellipse(c, 0, cy, rx, ry);
    c.clip();
    if (swell) {
      c.fillStyle = radial(c, 2, cy + 2, 1, rx, [
        [0, withAlpha(P.danger, 0.5)],
        [1, withAlpha(P.danger, 0)],
      ]);
      c.fillRect(-rx, cy - ry, rx * 2, ry * 2);
    }
    // blotches
    c.fillStyle = withAlpha(P.gloam1, 0.6);
    ellipse(c, rx * 0.45, cy + ry * 0.45, rx * 0.35, ry * 0.25, 0.4);
    c.fill();
    ellipse(c, -rx * 0.6, cy - ry * 0.05, rx * 0.18, ry * 0.12, 0.2);
    c.fill();
    c.restore();
    ellipse(c, 0, cy, rx, ry);
    outline(c, 1.7);
    // glowing fissures
    const map = ([u, v]: Pt): Pt => [u * rx, cy + v * ry];
    for (const crack of CRACKS) {
      const pts = crack.map(map);
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      c.strokeStyle = withAlpha(P.danger, swell ? 0.55 : 0.4);
      c.lineWidth = swell ? 4.4 : 3;
      c.stroke();
      c.strokeStyle = swell ? P.dangerHot : P.danger;
      c.lineWidth = swell ? 1.8 : 1.3;
      c.stroke();
      if (swell) {
        const mid = pts[Math.floor(pts.length / 2)];
        glow(c, mid[0], mid[1], 5, P.danger, 0.6);
      }
    }
    // blisters
    for (const [u, v, r] of [
      [-0.2, -0.75, 1.6],
      [0.65, -0.45, 1.3],
      [-0.15, 0.55, 1.4],
    ] as const) {
      const [x, y] = map([u, v]);
      c.fillStyle = P.gloam3;
      circle(c, x, y, r + (swell ? 0.4 : 0));
      c.fill();
      outline(c, 0.9);
      c.fillStyle = swell ? P.dangerHot : withAlpha(P.rim, 0.9);
      circle(c, x - 0.3, y - 0.3, r * 0.5);
      c.fill();
    }
    // rim light
    c.strokeStyle = P.rim;
    c.lineWidth = 1.5;
    c.beginPath();
    c.ellipse(0, cy, rx - 1.2, ry - 1.2, 0, Math.PI * 0.9, Math.PI * 1.45);
    c.stroke();
    if (swell) {
      // taut sheen
      c.fillStyle = withAlpha('#ffffff', 0.22);
      ellipse(c, -rx * 0.45, cy - ry * 0.55, rx * 0.22, ry * 0.12, -0.6);
      c.fill();
    }
    // face: small eyes, sour mouth
    const [fx, fy] = map([0.55, -0.1]);
    if (swell) {
      // straining: squeezed-shut eyes
      c.strokeStyle = P.dangerHot;
      c.lineWidth = 1.4;
      for (const ox of [-3.2, 3]) {
        c.beginPath();
        c.moveTo(fx + ox - 1.8, fy - 1.6);
        c.lineTo(fx + ox + 0.6, fy);
        c.lineTo(fx + ox - 1.8, fy + 1.4);
        c.stroke();
      }
      c.fillStyle = P.gloam0;
      ellipse(c, fx + 0.5, fy + 6, 3.2, 2.2);
      c.fill();
      c.fillStyle = withAlpha(P.danger, 0.9);
      ellipse(c, fx + 0.5, fy + 6.4, 1.8, 1.1);
      c.fill();
    } else {
      eye(c, fx - 3, fy, 1.5, 2, 0.15);
      eye(c, fx + 2.8, fy - 0.4, 1.4, 1.9, -0.15);
      c.strokeStyle = OUT;
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(fx - 3.5, fy + 5.5);
      c.quadraticCurveTo(fx, fy + 3.4 + (squash ? 0.8 : 0), fx + 3.5, fy + 5.2);
      c.stroke();
    }
    if (!swell) {
      // a wisp of marsh gas leaking from the vent
      c.fillStyle = withAlpha(P.rim, 0.35);
      circle(c, -2.5 + frame * 1.5, ty - 4, 1.5);
      c.fill();
      circle(c, -1 - frame, ty - 7.5, 1.1);
      c.fill();
    }
  };
}

// ---------------------------------------------------------------- Tangle

/** A tapered briar strand with thorns on its outer side (away from (ox,oy)). */
function briar(c: Ctx, pts: Pt[], w0: number, w1: number, ox: number, oy: number, thorns: number[], rim = false, tl = 3.6): void {
  taper(c, pts, w0, w1, P.gloam2, rim ? P.rim : P.gloam3);
  const s = sample(pts);
  for (const f of thorns) {
    const j = Math.max(1, Math.min(s.length - 2, Math.round(f * (s.length - 1))));
    const [x, y] = s[j];
    let nx = -(s[j + 1][1] - s[j - 1][1]);
    let ny = s[j + 1][0] - s[j - 1][0];
    if (nx * (x - ox) + ny * (y - oy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const a = Math.atan2(ny, nx);
    const w = (w0 + (w1 - w0) * f) / 2;
    thorn(c, x + Math.cos(a) * (w - 0.6), y + Math.sin(a) * (w - 0.6), a, tl, 1.3);
  }
}

function socketEye(c: Ctx, x: number, y: number, r: number, look: number): void {
  glow(c, x, y, r * 2.6, P.rim, 0.55);
  c.fillStyle = P.gloam0;
  circle(c, x, y, r + 1.4);
  c.fill();
  c.fillStyle = withAlpha(P.rim, 0.6);
  circle(c, x, y, r + 0.9);
  c.fill();
  c.fillStyle = P.dangerHot;
  ellipse(c, x, y, r, r * 1.15);
  c.fill();
  c.fillStyle = P.gloam0;
  ellipse(c, x + look, y + 0.2, r * 0.3, r * 0.78);
  c.fill();
}

function tangle(frame: number) {
  return (c: Ctx): void => {
    const s = frame === 0 ? 1 : -1;
    const sw = frame === 0 ? 0 : 1;
    const cy = -19 + sw * 0.4;
    // root legs: two splayed far roots, two near scuttling roots
    taper(c, [[-8, -8], [-14, -6], [-18 + s, -1.5]], 4.6, 1.6, P.gloam1);
    taper(c, [[7, -8], [14, -6], [18 + s, -1.5]], 4.6, 1.6, P.gloam1);
    // dark hollow inside the knot
    const core = () => ellipse(c, 0, cy, 14, 12.5);
    core();
    c.fillStyle = radial(c, 0, cy, 2, 15, [
      [0, P.gloam2],
      [0.6, P.gloam1],
      [1, P.gloam0],
    ]);
    c.fill();
    core();
    outline(c, 1.4);
    const ox = 0;
    const oy = cy;
    // outer wreath of briars
    briar(c, [[-12, -8], [-17, -19], [-13, -31 + sw], [-2, -35 + sw], [9, -33], [15, -25]], 5.2, 2.4, ox, oy, [0.18, 0.4, 0.62, 0.82], true, 4.2);
    briar(c, [[-4, -5], [9, -5], [16, -12], [17, -22], [12, -31 - sw]], 5.2, 2.2, ox, oy, [0.25, 0.5, 0.75], false, 4);
    briar(c, [[13, -8], [3, -4.5], [-9, -6], [-16, -14]], 4.2, 2, ox, oy, [0.5, 0.85], false, 3.4);
    // the three eyes peering out of the hollow
    socketEye(c, -6.5, -25 + sw * 0.6, 2.7, 0.9);
    socketEye(c, 6.5, -22 + sw * 0.3, 3, 1);
    socketEye(c, 1, -13 + sw * 0.5, 2.5, 0.8);
    // two thin strands crossing between the eyes
    briar(c, [[-15, -17], [-9, -18.5], [-2, -19.5], [1, -27], [-1, -33]], 2.8, 1.6, -6, -25, [], false);
    // curling briar tips standing out of the knot
    briar(c, [[-10, -31], [-14 - sw, -37], [-19, -36 + sw], [-18.5, -31.5]], 3, 1.2, -14, -32, [0.3], true, 3);
    briar(c, [[9, -31], [12 + sw, -37.5], [18, -37 + sw], [19, -33]], 3, 1.2, 13, -33, [0.35], false, 3);
    briar(c, [[15, -17], [20, -18 + sw], [20.5, -13.5]], 2.6, 1.2, 16, -16, [], false);
    // near roots in front
    taper(c, [[-3, -7], [-6 - s, -3.5], [-8 - s * 1.6, -1 - (s > 0 ? 1 : 0)]], 4.6, 2, P.gloam2, P.gloam3);
    taper(c, [[3, -7], [6 + s, -3.5], [8 + s * 1.6, -1 - (s < 0 ? 1 : 0)]], 4.6, 2, P.gloam2, P.gloam3);
  };
}

function tanglet(frame: number) {
  return (c: Ctx): void => {
    const s = frame === 0 ? 1 : -1;
    const bob = frame === 0 ? 0 : -0.8;
    // scuttling root legs
    taper(c, [[-2, -6 + bob], [-6, -5], [-8.5 + s, -0.8]], 2.6, 1, P.gloam1);
    taper(c, [[2, -6 + bob], [6, -5], [8.5 + s, -0.8]], 2.6, 1, P.gloam1);
    // sprout curling up and back, with thorns
    briar(c, [[-1, -13 + bob], [-2.5, -16.8 + bob], [-7 - s * 0.6, -17.6 + bob], [-7.8, -14.6 + bob]], 2.8, 1, -4, -15, [0.25], true, 3);
    // knot body
    const body = () => ellipse(c, 0, -10 + bob, 6.3, 5.6);
    body();
    c.fillStyle = bodyFill(c, -15, -5);
    c.fill();
    innerRim(c, body, 1, 1.4);
    body();
    outline(c, 1.4);
    thorn(c, 3.8, -13.8 + bob, -Math.PI / 2 + 0.6, 3.2, 1.2);
    thorn(c, -5.4, -8.5 + bob, Math.PI + 0.3, 2.8, 1.1);
    thorn(c, 5.6, -8 + bob, 0.2, 2.4, 1);
    // single eye
    socketEye(c, 1.3, -10 + bob, 2.8, 0.9);
    // near legs
    taper(c, [[-1, -5 + bob], [-3, -3], [-4.5 - s * 1.3, -0.8 - (s > 0 ? 0.8 : 0)]], 2.8, 1.2, P.gloam2, P.gloam3);
    taper(c, [[1, -5 + bob], [4, -3], [5 + s * 1.3, -0.8 - (s < 0 ? 0.8 : 0)]], 2.8, 1.2, P.gloam2, P.gloam3);
  };
}

export const ENEMY_SPRITES: Record<string, SpriteDef> = {
  spitter_a: { w: 38, h: 36, ax: 0.5, ay: 32 / 36, draw: bogEye(0), flash: true, shadow: 14 },
  spitter_b: { w: 38, h: 36, ax: 0.5, ay: 32 / 36, draw: bogEye(1), flash: true, shadow: 14 },
  spitter_c: { w: 38, h: 36, ax: 0.5, ay: 32 / 36, draw: bogEye(2), flash: true, shadow: 14 },
  boar_a: { w: 52, h: 40, ax: 0.5, ay: 36 / 40, draw: thornback(0), flash: true, shadow: 19 },
  boar_b: { w: 52, h: 40, ax: 0.5, ay: 36 / 40, draw: thornback(1), flash: true, shadow: 19 },
  boar_c: { w: 52, h: 40, ax: 0.5, ay: 36 / 40, draw: thornback(2), flash: true, shadow: 19 },
  boar_d: { w: 52, h: 40, ax: 0.5, ay: 36 / 40, draw: thornback(3), flash: true, shadow: 21 },
  bloat_a: { w: 50, h: 50, ax: 0.5, ay: 46 / 50, draw: bloat(0), flash: true, shadow: 16 },
  bloat_b: { w: 50, h: 50, ax: 0.5, ay: 46 / 50, draw: bloat(1), flash: true, shadow: 16 },
  bloat_c: { w: 50, h: 50, ax: 0.5, ay: 46 / 50, draw: bloat(2), flash: true, shadow: 20 },
  tangle_a: { w: 48, h: 44, ax: 0.5, ay: 40 / 44, draw: tangle(0), flash: true, shadow: 17 },
  tangle_b: { w: 48, h: 44, ax: 0.5, ay: 40 / 44, draw: tangle(1), flash: true, shadow: 17 },
  tanglet_a: { w: 24, h: 24, ax: 0.5, ay: 21 / 24, draw: tanglet(0), flash: true, shadow: 8 },
  tanglet_b: { w: 24, h: 24, ax: 0.5, ay: 21 / 24, draw: tanglet(1), flash: true, shadow: 8 },
};

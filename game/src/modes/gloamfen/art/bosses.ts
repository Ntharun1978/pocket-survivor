import type { SpriteDef } from '../../../art/atlas';
import { circle, ellipse, glow, linear, poly, radial, seeded, TAU, withAlpha, type Ctx } from '../../../art/draw';
import { P } from '../../../art/palette';

/**
 * Elite (The Snuffer) and boss (Noctua, the Hollow Moon) art.
 * Same house style as sprites.ts: thick dark outlines, bold cut-out shapes,
 * magenta rim-light on everything that belongs to the Gloam.
 */

const OUT = '#12081c';
// dull, tarnished brass: warm, but never as warm or bright as the hero's lantern
const BRASS0 = '#4a2a1c';
const BRASS1 = '#7a4a26';
const BRASS2 = '#a8703a';
const BRASS3 = '#d0a060';
// cold moon stone
const MOON_DARK = '#5a6a92';
const MOON_MID = '#a9bfd8';

function outline(c: Ctx, w = 1.6, col = OUT): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}

// ------------------------------------------------------------- the Snuffer

interface SnufferPose {
  sway: number; // body lean / hem swing
  bob: number; // vertical bob of the body
  step: number; // -1 / 1 which foot forward
  slam: boolean;
}

function snufferBell(c: Ctx, x: number, y: number, rot: number, scale = 1): void {
  // the brass cone; (x,y) is where the pole meets it; cone mouth points along +y in local space
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(scale, scale);
  // hook collar
  c.fillStyle = BRASS1;
  ellipse(c, 0, 0, 3.2, 3.2);
  c.fill();
  outline(c, 1.4);
  // cone
  c.beginPath();
  c.moveTo(-3, 2);
  c.quadraticCurveTo(-4.5, 10, -12, 19);
  c.quadraticCurveTo(0, 23.5, 12, 19);
  c.quadraticCurveTo(4.5, 10, 3, 2);
  c.closePath();
  c.fillStyle = linear(c, -12, 0, 12, 0, [
    [0, BRASS0],
    [0.35, BRASS1],
    [0.7, BRASS2],
    [1, BRASS1],
  ]);
  c.fill();
  outline(c, 1.6);
  // highlight streak
  c.strokeStyle = withAlpha(BRASS3, 0.85);
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(2.6, 5);
  c.quadraticCurveTo(4.5, 12, 8.5, 17.5);
  c.stroke();
  // soot-black mouth
  c.fillStyle = P.gloam0;
  ellipse(c, 0, 19.6, 11, 3);
  c.fill();
  outline(c, 1.2);
  // a curl of snuffed smoke still clinging
  c.strokeStyle = withAlpha(P.violet, 0.45);
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(-5, 22);
  c.quadraticCurveTo(-9, 26, -5, 29);
  c.stroke();
  c.restore();
}

function snufferPole(c: Ctx, x0: number, y0: number, x1: number, y1: number): void {
  c.lineCap = 'round';
  c.strokeStyle = OUT;
  c.lineWidth = 5.2;
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
  c.strokeStyle = '#3c2a3a';
  c.lineWidth = 2.6;
  c.stroke();
  // brass ferrules
  const n = 3;
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    c.fillStyle = BRASS2;
    circle(c, x, y, 2.3);
    c.fill();
    outline(c, 1);
  }
}

function snufferHand(c: Ctx, x: number, y: number): void {
  c.fillStyle = P.gloam3;
  circle(c, x, y, 4.4);
  c.fill();
  outline(c, 1.5, P.gloam0);
  c.strokeStyle = withAlpha(P.rim, 0.8);
  c.lineWidth = 1;
  c.beginPath();
  c.arc(x, y, 3.2, -1.4, 0.2);
  c.stroke();
}

function snufferBoot(c: Ctx, x: number, lift: number): void {
  c.beginPath();
  c.moveTo(x - 6, -6 - lift);
  c.lineTo(x + 3, -6 - lift);
  c.quadraticCurveTo(x + 11, -5 - lift, x + 10, 0 - lift);
  c.lineTo(x - 7, 0 - lift);
  c.closePath();
  c.fillStyle = P.gloam0;
  c.fill();
  outline(c, 1.4, '#000000');
  c.strokeStyle = withAlpha(P.rim, 0.6);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x + 2, -5.2 - lift);
  c.quadraticCurveTo(x + 9, -4.5 - lift, x + 9, -1.5 - lift);
  c.stroke();
}

function snuffer(pose: SnufferPose) {
  return (c: Ctx): void => {
    const { sway, bob, step, slam } = pose;
    const by = bob; // body offset (negative = up)
    const s = sway;
    const BX = -6; // the body sits a little left so the snuffer fits on the right

    const sleeve = (sx: number, sy: number, ex: number, ey: number, w: number) => {
      const dx = ex - sx;
      const dy = ey - sy;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * w;
      const ny = (dx / len) * w;
      c.beginPath();
      c.moveTo(sx + nx, sy + ny);
      c.quadraticCurveTo((sx + ex) / 2 + nx * 1.3, (sy + ey) / 2 + ny * 1.3, ex + nx * 0.75, ey + ny * 0.75);
      c.lineTo(ex - nx * 0.75, ey - ny * 0.75);
      c.quadraticCurveTo((sx + ex) / 2 - nx * 0.9, (sy + ey) / 2 - ny * 0.9, sx - nx, sy - ny);
      c.closePath();
      c.fillStyle = linear(c, sx, sy, ex, ey, [
        [0, P.gloam2],
        [1, P.gloam3],
      ]);
      c.fill();
      outline(c, 1.6, P.gloam0);
      // ragged cuff
      c.strokeStyle = withAlpha(P.rim, 0.85);
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(sx + nx * 0.9, sy + ny * 0.9);
      c.quadraticCurveTo((sx + ex) / 2 + nx * 1.2, (sy + ey) / 2 + ny * 1.2, ex + nx * 0.7, ey + ny * 0.7);
      c.stroke();
    };

    // in the slam pose the raised snuffer is behind the hood
    if (slam) {
      snufferPole(c, 26, -88 + by, -14, -114 + by);
      snufferBell(c, -14, -114 + by, 2.09, 1.25);
    }

    // feet under the hem
    snufferBoot(c, BX - 12 + step * 3, step > 0 ? 1.5 : 0);
    snufferBoot(c, BX + 10 - step * 3, step < 0 ? 1.5 : 0);

    // ---- the great cloak
    const top = -100 + by;
    c.save();
    c.translate(BX, 0);
    c.beginPath();
    c.moveTo(4 + s * 0.4, top); // hood point, leaning forward
    c.quadraticCurveTo(18, -94 + by, 21 + s * 0.3, -80 + by); // hood front
    c.quadraticCurveTo(34, -72 + by, 36, -56 + by); // front shoulder
    c.quadraticCurveTo(39 + s * 0.5, -28 + by * 0.5, 38 + s, -6);
    // tattered hem, right to left
    c.lineTo(31 + s, -1);
    c.lineTo(27 + s * 0.8, -7);
    c.lineTo(21 + s * 0.7, 1.5);
    c.lineTo(15 + s * 0.6, -5);
    c.lineTo(9 + s * 0.4, 2);
    c.lineTo(2 + s * 0.2, -6);
    c.lineTo(-5, 1);
    c.lineTo(-12 - s * 0.2, -5);
    c.lineTo(-19 - s * 0.4, 2);
    c.lineTo(-25 - s * 0.6, -4);
    c.lineTo(-32 - s * 0.8, 1);
    c.lineTo(-36 - s, -7);
    c.lineTo(-42 - s, -2);
    c.quadraticCurveTo(-41 - s * 0.5, -32 + by * 0.5, -34, -58 + by); // back
    c.quadraticCurveTo(-28, -74 + by, -20, -80 + by); // back shoulder hump
    c.quadraticCurveTo(-12, -98 + by, 4 + s * 0.4, top);
    c.closePath();
    c.fillStyle = linear(c, 0, top, 0, 0, [
      [0, P.gloam3],
      [0.45, P.gloam2],
      [1, P.gloam1],
    ]);
    c.fill();
    outline(c, 1.8, P.gloam0);

    c.save();
    c.clip();
    // back-side shadow and folds
    c.fillStyle = withAlpha(P.gloam0, 0.45);
    ellipse(c, -32, -34 + by * 0.5, 13, 36, 0.08);
    c.fill();
    c.strokeStyle = withAlpha(P.gloam0, 0.75);
    c.lineWidth = 1.6;
    for (const [x0, x1] of [
      [-16, -20 - s * 0.4],
      [0, 0 + s * 0.2],
      [16, 21 + s * 0.6],
    ]) {
      c.beginPath();
      c.moveTo(x0, -56 + by);
      c.quadraticCurveTo((x0 + x1) / 2 + 2, -28, x1, -4);
      c.stroke();
    }
    // mantle over the shoulders
    c.fillStyle = withAlpha(P.gloam3, 0.55);
    c.beginPath();
    c.moveTo(-34, -60 + by);
    c.quadraticCurveTo(0, -46 + by, 37, -58 + by);
    c.lineTo(37, -66 + by);
    c.quadraticCurveTo(0, -60 + by, -32, -68 + by);
    c.closePath();
    c.fill();
    c.strokeStyle = withAlpha(P.gloam0, 0.8);
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-34, -60 + by);
    c.quadraticCurveTo(0, -46 + by, 37, -58 + by);
    c.stroke();
    // worn violet band along the hem
    c.strokeStyle = withAlpha(P.violet, 0.35);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-44, -11);
    c.quadraticCurveTo(0, -6, 40 + s, -12);
    c.stroke();
    c.restore();

    // rim light over the hood and down the front edge
    c.strokeStyle = P.rim;
    c.lineWidth = 1.9;
    c.beginPath();
    c.moveTo(-18, -82 + by);
    c.quadraticCurveTo(-10, -96 + by, 3 + s * 0.4, top + 2);
    c.quadraticCurveTo(16, -93 + by, 19 + s * 0.3, -81 + by);
    c.stroke();
    c.beginPath();
    c.moveTo(30, -68 + by);
    c.quadraticCurveTo(35, -62 + by, 35.5, -54 + by);
    c.quadraticCurveTo(38 + s * 0.5, -28 + by * 0.5, 36.6 + s, -9);
    c.stroke();

    // ---- hood opening: a black hollow with cold eyes
    const hx = 9 + s * 0.3;
    const hy = -77 + by;
    c.beginPath();
    c.moveTo(hx - 10, hy - 5);
    c.quadraticCurveTo(hx + 2, hy - 15, hx + 12, hy - 4);
    c.quadraticCurveTo(hx + 13, hy + 9, hx + 2, hy + 11);
    c.quadraticCurveTo(hx - 10, hy + 9, hx - 10, hy - 5);
    c.closePath();
    c.fillStyle = P.void;
    c.fill();
    outline(c, 1.4, P.gloam0);
    c.fillStyle = withAlpha(P.rim, 0.45);
    ellipse(c, hx - 1.5, hy - 1, 5.2, 3.8, 0.3);
    c.fill();
    ellipse(c, hx + 7.5, hy - 1, 4.8, 3.6, -0.3);
    c.fill();
    c.fillStyle = P.dangerHot;
    poly(c, [hx - 6, hy - 2.8, hx + 2.4, hy + 0.2, hx - 3.8, hy + 1]);
    c.fill();
    poly(c, [hx + 11.4, hy - 2.8, hx + 4.6, hy + 0.2, hx + 9.8, hy + 1]);
    c.fill();
    c.fillStyle = '#ffffff';
    circle(c, hx - 1.6, hy - 0.4, 0.8);
    c.fill();
    circle(c, hx + 7.6, hy - 0.4, 0.8);
    c.fill();
    c.restore();

    if (slam) {
      // both arms flung up, gripping the pole overhead
      const hA: [number, number] = [14, -98 + by];
      const hB: [number, number] = [2, -108 + by];
      sleeve(BX - 22, -66 + by, hB[0], hB[1], 5.5);
      snufferHand(c, hB[0], hB[1]);
      sleeve(BX + 28, -64 + by, hA[0], hA[1], 6.2);
      snufferHand(c, hA[0], hA[1]);
      // wind-up streaks
      c.strokeStyle = withAlpha(P.dangerHot, 0.55);
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(10, -98 + by, 44, -2.95, -2.3);
      c.stroke();
      c.strokeStyle = withAlpha(P.rim, 0.4);
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(10, -98 + by, 49, -2.9, -2.4);
      c.stroke();
    } else {
      // snuffer carried upright on the right, bell hanging mouth-down at the top
      const px0 = 32 + s * 0.6;
      const py0 = 4;
      const px1 = 36 + s * 1.2;
      const py1 = -110 + by * 1.5;
      const hB: [number, number] = [px0 + (px1 - px0) * 0.58, -66 + by];
      const hA: [number, number] = [px0 + (px1 - px0) * 0.4, -46 + by];
      snufferHand(c, hB[0], hB[1]);
      snufferPole(c, px0, py0, px1, py1);
      snufferBell(c, px1, py1, s * 0.03, 1.25);
      sleeve(BX + 30, -60 + by, hA[0] - 1, hA[1], 6);
      snufferHand(c, hA[0], hA[1]);
    }
  };
}


// ----------------------------------------------------------- Noctua: body

const MOON_R = 62;
const VOID_R = 26;

function craters(): { x: number; y: number; r: number }[] {
  const rnd = seeded(4021);
  const out: { x: number; y: number; r: number }[] = [];
  let tries = 0;
  while (out.length < 15 && tries++ < 400) {
    const a = rnd() * TAU;
    const d = VOID_R + 8 + rnd() * (MOON_R - VOID_R - 14);
    const r = 3 + rnd() * 7.5;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    if (Math.hypot(x, y) + r > MOON_R - 4) continue;
    if (Math.hypot(x, y) - r < VOID_R + 6) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 2)) continue;
    out.push({ x, y, r });
  }
  return out;
}
const CRATERS = craters();

function moonBody(c: Ctx): void {
  // disc
  circle(c, 0, 0, MOON_R);
  c.fillStyle = radial(c, -14, -18, 6, MOON_R * 1.15, [
    [0, P.storm3],
    [0.35, P.frost],
    [0.7, MOON_MID],
    [1, MOON_DARK],
  ]);
  c.fill();

  c.save();
  circle(c, 0, 0, MOON_R);
  c.clip();
  // a faint parchment wash on the lit side
  c.fillStyle = withAlpha(P.parchment, 0.22);
  ellipse(c, -22, -24, 34, 30);
  c.fill();
  // maria: soft darker seas
  c.fillStyle = withAlpha(MOON_DARK, 0.35);
  ellipse(c, 30, -28, 20, 13, 0.6);
  c.fill();
  ellipse(c, -34, 26, 18, 14, -0.4);
  c.fill();
  ellipse(c, 18, 40, 16, 9, 0.2);
  c.fill();
  // craters
  for (const k of CRATERS) {
    c.fillStyle = withAlpha('#3e4a78', 0.55);
    circle(c, k.x, k.y, k.r);
    c.fill();
    c.fillStyle = withAlpha(P.storm3, 0.7);
    circle(c, k.x + k.r * 0.18, k.y + k.r * 0.18, k.r * 0.78);
    c.fill();
    c.fillStyle = withAlpha(MOON_MID, 1);
    circle(c, k.x + k.r * 0.12, k.y + k.r * 0.12, k.r * 0.7);
    c.fill();
    c.strokeStyle = withAlpha('#3e4a78', 0.7);
    c.lineWidth = 0.9;
    c.beginPath();
    c.arc(k.x, k.y, k.r * 0.8, Math.PI * 0.9, Math.PI * 1.75);
    c.stroke();
  }
  // night-side shadow (bottom right), turned violet
  c.fillStyle = radial(c, 40, 46, 10, 80, [
    [0, withAlpha(P.gloam3, 0.65)],
    [0.55, withAlpha(P.gloam3, 0.25)],
    [1, withAlpha(P.gloam3, 0)],
  ]);
  c.fillRect(-MOON_R, -MOON_R, MOON_R * 2, MOON_R * 2);
  c.restore();

  // outline + rim lights
  circle(c, 0, 0, MOON_R);
  outline(c, 2.2);
  c.strokeStyle = P.rim;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, MOON_R - 2.2, 0.05 * Math.PI, 0.62 * Math.PI);
  c.stroke();
  c.strokeStyle = withAlpha(P.rim, 0.5);
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(0, 0, MOON_R - 5, 0.15 * Math.PI, 0.5 * Math.PI);
  c.stroke();
  c.strokeStyle = withAlpha('#ffffff', 0.85);
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(0, 0, MOON_R - 2.6, 1.05 * Math.PI, 1.45 * Math.PI);
  c.stroke();

  // the hollow: lit lip, then a black void
  c.fillStyle = radial(c, 0, 0, VOID_R, VOID_R + 9, [
    [0, withAlpha(P.storm3, 0.9)],
    [1, withAlpha(P.storm3, 0)],
  ]);
  circle(c, 0, 0, VOID_R + 9);
  c.fill();
  circle(c, 0, 0, VOID_R + 2.5);
  c.fillStyle = P.white;
  c.fill();
  circle(c, 0, 0, VOID_R);
  c.fillStyle = radial(c, 0, 3, 2, VOID_R, [
    [0, P.void],
    [0.7, P.gloam0],
    [1, P.gloam1],
  ]);
  c.fill();
  outline(c, 2.2);
  // inner rim glow (pink, from deep inside)
  c.strokeStyle = withAlpha(P.rim, 0.55);
  c.lineWidth = 1.4;
  circle(c, 0, 0, VOID_R - 2.2);
  c.stroke();
  c.strokeStyle = withAlpha(P.rim, 0.18);
  c.lineWidth = 4;
  circle(c, 0, 0, VOID_R - 5);
  c.stroke();
}

// ----------------------------------------------------------- Noctua: cracks

function crackPaths(): number[][] {
  const rnd = seeded(913);
  const paths: number[][] = [];
  const main = 7;
  for (let i = 0; i < main; i++) {
    let a = (i / main) * TAU + (rnd() - 0.5) * 0.5 - Math.PI / 2;
    let d = VOID_R + 1;
    const pts = [Math.cos(a) * d, Math.sin(a) * d];
    const end = MOON_R - 4 - rnd() * 14;
    while (d < end) {
      d += 6 + rnd() * 6;
      if (d > end) d = end;
      a += (rnd() - 0.5) * 0.38;
      pts.push(Math.cos(a) * d, Math.sin(a) * d);
      if (rnd() < 0.35 && d < end - 8) {
        // a short branch
        let ba = a + (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 0.3);
        let bd = d;
        const br = [Math.cos(a) * d, Math.sin(a) * d];
        for (let j = 0; j < 2; j++) {
          bd += 5 + rnd() * 4;
          if (bd > MOON_R - 5) break;
          ba += (rnd() - 0.5) * 0.3;
          br.push(Math.cos(ba) * bd, Math.sin(ba) * bd);
        }
        if (br.length > 2) paths.push(br);
      }
    }
    paths.unshift(pts);
  }
  return paths;
}
const CRACKS = crackPaths();

function moonCrack(c: Ctx): void {
  const stroke = (w: number, col: string) => {
    c.strokeStyle = col;
    for (const p of CRACKS) {
      const main = p.length > 6;
      c.lineWidth = main ? w : w * 0.65;
      c.beginPath();
      c.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
      c.stroke();
    }
  };
  c.lineJoin = 'round';
  c.lineCap = 'round';
  stroke(7, withAlpha(P.danger, 0.22));
  stroke(4.2, OUT);
  stroke(2.6, P.danger);
  stroke(1, P.dangerHot);
  // molten glow welling out of the void lip
  c.strokeStyle = withAlpha(P.danger, 0.55);
  c.lineWidth = 3;
  circle(c, 0, 0, VOID_R + 1);
  c.stroke();
  c.strokeStyle = P.dangerHot;
  c.lineWidth = 1;
  circle(c, 0, 0, VOID_R + 1);
  c.stroke();
}

// ------------------------------------------------------------- Noctua: eye

function moonEye(c: Ctx): void {
  glow(c, 0, 0, 16, P.danger, 0.75);
  ellipse(c, 0, 0, 10.5, 10.5);
  c.fillStyle = radial(c, 0, 0, 1, 10.5, [
    [0, P.white],
    [0.35, P.dangerHot],
    [0.75, P.rim],
    [1, P.danger],
  ]);
  c.fill();
  outline(c, 1.6);
  // slit pupil
  c.beginPath();
  c.moveTo(0, -8);
  c.quadraticCurveTo(3, 0, 0, 8);
  c.quadraticCurveTo(-3, 0, 0, -8);
  c.closePath();
  c.fillStyle = P.gloam0;
  c.fill();
  // highlight
  c.fillStyle = P.white;
  circle(c, -4, -4.2, 1.8);
  c.fill();
}

// ------------------------------------------------------------ Noctua: wing

// Wing root sits at (0,0). The wing spans x 0..~150, y ~-78..+66.
const WING_W = 164;
const WING_H = 152;
const WING_AX = 8 / WING_W;
const WING_AY = 82 / WING_H;

function tatter(c: Ctx, pts: number[], seed: number, depth: number): void {
  // lineTo along pts with deterministic notches between points
  const rnd = seeded(seed);
  for (let i = 2; i < pts.length; i += 2) {
    const x0 = pts[i - 2];
    const y0 = pts[i - 1];
    const x1 = pts[i];
    const y1 = pts[i + 1];
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const d = depth * (0.5 + rnd() * 0.8);
    // notch points inward (to the left of travel direction)
    c.lineTo(mx - (dy / len) * -d, my + (dx / len) * -d);
    c.lineTo(x1, y1);
  }
}

function forewingPath(c: Ctx): void {
  c.beginPath();
  c.moveTo(0, -6);
  // leading edge, sweeping up and out
  c.bezierCurveTo(24, -40, 78, -76, 146, -70);
  // outer edge, coming down, tattered
  tatter(c, [146, -70, 150, -56, 144, -40, 134, -26, 120, -14, 104, -6], 77, 3.5);
  // inner trailing edge back to the root
  c.quadraticCurveTo(60, 0, 4, 2);
  c.closePath();
}

function hindwingPath(c: Ctx): void {
  c.beginPath();
  c.moveTo(2, 0);
  c.quadraticCurveTo(60, -6, 104, 8);
  tatter(c, [104, 8, 112, 22, 110, 36, 98, 46, 84, 52], 31, 3.2);
  // a long trailing tail
  c.quadraticCurveTo(76, 58, 80, 66);
  c.quadraticCurveTo(64, 62, 58, 50);
  tatter(c, [58, 50, 42, 40, 26, 28], 55, 2.6);
  c.quadraticCurveTo(10, 14, 0, 6);
  c.closePath();
}

function eyeSpot(c: Ctx, x: number, y: number, r: number, rot: number): void {
  ellipse(c, x, y, r, r * 0.82, rot);
  c.fillStyle = P.gloam0;
  c.fill();
  ellipse(c, x, y, r * 0.78, r * 0.62, rot);
  c.fillStyle = P.frost;
  c.fill();
  ellipse(c, x, y, r * 0.6, r * 0.46, rot);
  c.fillStyle = P.rim;
  c.fill();
  ellipse(c, x, y, r * 0.34, r * 0.28, rot);
  c.fillStyle = P.gloam0;
  c.fill();
  c.fillStyle = P.dangerHot;
  circle(c, x - r * 0.12, y - r * 0.1, r * 0.12);
  c.fill();
}

function moonWing(c: Ctx): void {
  // hindwing (behind)
  hindwingPath(c);
  c.fillStyle = linear(c, 0, 0, 100, 50, [
    [0, P.gloam1],
    [0.5, P.gloam2],
    [1, P.gloam3],
  ]);
  c.fill();
  outline(c, 1.8, P.gloam0);
  c.save();
  c.clip();
  // pale band and veins
  c.strokeStyle = withAlpha(P.violet, 0.35);
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(30, 6);
  c.quadraticCurveTo(80, 18, 96, 42);
  c.stroke();
  c.strokeStyle = withAlpha(P.frost, 0.45);
  c.lineWidth = 1.1;
  for (const [x, y] of [
    [104, 12],
    [108, 30],
    [92, 48],
    [74, 60],
  ]) {
    c.beginPath();
    c.moveTo(4, 3);
    c.quadraticCurveTo(x * 0.5, y * 0.3, x - 4, y - 2);
    c.stroke();
  }
  eyeSpot(c, 70, 30, 10, 0.5);
  c.restore();
  c.strokeStyle = withAlpha(P.rim, 0.85);
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(78, 60);
  c.quadraticCurveTo(64, 58, 58, 50);
  c.stroke();

  // forewing (front)
  forewingPath(c);
  c.fillStyle = linear(c, 0, 0, 150, -60, [
    [0, P.gloam1],
    [0.35, P.gloam2],
    [0.8, P.gloam3],
    [1, '#5a3896'],
  ]);
  c.fill();
  outline(c, 1.8, P.gloam0);
  c.save();
  c.clip();
  // dusky band across the wing
  c.fillStyle = withAlpha(P.gloam0, 0.35);
  c.beginPath();
  c.moveTo(40, -60);
  c.quadraticCurveTo(60, -30, 56, 4);
  c.lineTo(76, 4);
  c.quadraticCurveTo(80, -34, 62, -74);
  c.closePath();
  c.fill();
  // pale submarginal band
  c.strokeStyle = withAlpha(P.violet, 0.4);
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(126, -66);
  c.quadraticCurveTo(140, -44, 112, -12);
  c.stroke();
  // veins
  c.strokeStyle = withAlpha(P.frost, 0.5);
  c.lineWidth = 1.2;
  const tips: [number, number][] = [
    [140, -70],
    [146, -54],
    [140, -38],
    [128, -22],
    [112, -10],
    [90, -4],
  ];
  for (const [x, y] of tips) {
    c.beginPath();
    c.moveTo(4, -2);
    c.quadraticCurveTo(x * 0.45, y * 0.62 - 6, x - 3, y + 1);
    c.stroke();
  }
  // cross vein
  c.beginPath();
  c.moveTo(66, -54);
  c.quadraticCurveTo(80, -30, 64, -4);
  c.stroke();
  eyeSpot(c, 96, -38, 14, -0.35);
  // small pale crescent near the tip
  c.fillStyle = withAlpha(P.frost, 0.8);
  c.beginPath();
  c.ellipse(130, -58, 4, 2, -0.5, 0, TAU);
  c.fill();
  c.restore();
  // rim light along the leading edge
  c.strokeStyle = P.rim;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(6, -13);
  c.bezierCurveTo(28, -43, 80, -74, 144, -68);
  c.stroke();
  c.strokeStyle = withAlpha(P.rim, 0.55);
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(147, -60);
  c.lineTo(144, -44);
  c.stroke();
  // the root knuckle
  c.fillStyle = P.gloam2;
  ellipse(c, 2, 0, 7, 9);
  c.fill();
  outline(c, 1.6, P.gloam0);
  c.fillStyle = withAlpha(P.frost, 0.6);
  ellipse(c, 3, -3, 2.4, 3);
  c.fill();
}

// ------------------------------------------------------------ Noctua: halo

function moonHalo(c: Ctx): void {
  const R = 126;
  const g = c.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.2)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.05)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  circle(c, 0, 0, R);
  c.fill();
}

// ----------------------------------------------------------- shard and orb

function moonShard(c: Ctx): void {
  // anchor at the bottom tip (0,0); grows up to y=-48
  glow(c, 0, -4, 9, P.danger, 0.6);
  const outer = [0, 0, 10, -20, 12, -36, 4, -48, -6, -44, -12, -28, -9, -14];
  poly(c, outer);
  c.fillStyle = linear(c, 0, -48, 0, 0, [
    [0, P.storm3],
    [0.5, P.frost],
    [1, MOON_MID],
  ]);
  c.fill();
  // faceting
  poly(c, [0, 0, 2, -30, 4, -48, 12, -36, 10, -20]);
  c.fillStyle = withAlpha(MOON_DARK, 0.55);
  c.fill();
  poly(c, [0, 0, 2, -30, -6, -44, -12, -28, -9, -14]);
  c.fillStyle = withAlpha(P.white, 0.25);
  c.fill();
  // hot leading edge near the tip
  c.strokeStyle = withAlpha(P.danger, 0.85);
  c.lineWidth = 3.4;
  c.beginPath();
  c.moveTo(-10, -18);
  c.lineTo(-9, -14);
  c.lineTo(0, 0);
  c.lineTo(10, -20);
  c.lineTo(11, -24);
  c.stroke();
  poly(c, outer);
  outline(c, 1.6);
  c.strokeStyle = P.dangerHot;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(-8.4, -14);
  c.lineTo(0, -1.8);
  c.lineTo(9, -19.5);
  c.stroke();
  c.fillStyle = P.white;
  poly(c, [-6, -40, -2, -44, -7, -30]);
  c.fill();
}

function orb(c: Ctx): void {
  glow(c, 0, 0, 11, P.danger, 0.7);
  circle(c, 0, 0, 7.5);
  c.fillStyle = radial(c, -1.2, -1.2, 0.5, 7.5, [
    [0, P.white],
    [0.3, P.dangerHot],
    [0.65, P.rim],
    [1, P.danger],
  ]);
  c.fill();
  outline(c, 1.6);
  c.fillStyle = P.white;
  circle(c, -2.4, -2.6, 1.5);
  c.fill();
}

// ----------------------------------------------------------------- export

const SNUF_W = 104;
const SNUF_H = 160;
const SNUF_AY = 150 / SNUF_H;

export const BOSS_SPRITES: Record<string, SpriteDef> = {
  snuffer_a: {
    w: SNUF_W,
    h: SNUF_H,
    ax: 0.5,
    ay: SNUF_AY,
    draw: snuffer({ sway: -1.5, bob: 0, step: 1, slam: false }),
    flash: true,
    shadow: 36,
  },
  snuffer_b: {
    w: SNUF_W,
    h: SNUF_H,
    ax: 0.5,
    ay: SNUF_AY,
    draw: snuffer({ sway: 1.8, bob: -2, step: -1, slam: false }),
    flash: true,
    shadow: 36,
  },
  snuffer_c: {
    w: SNUF_W,
    h: SNUF_H,
    ax: 0.5,
    ay: SNUF_AY,
    draw: snuffer({ sway: -2.5, bob: -4, step: 1, slam: true }),
    flash: true,
    shadow: 36,
  },
  moon_body: { w: 132, h: 132, ax: 0.5, ay: 0.5, draw: moonBody, flash: true },
  moon_crack: { w: 132, h: 132, ax: 0.5, ay: 0.5, draw: moonCrack },
  moon_eye: { w: 36, h: 36, ax: 0.5, ay: 0.5, draw: moonEye },
  moon_wing: { w: WING_W, h: WING_H, ax: WING_AX, ay: WING_AY, draw: moonWing, flash: true },
  moon_halo: { w: 256, h: 256, ax: 0.5, ay: 0.5, draw: moonHalo },
  moon_shard: { w: 30, h: 52, ax: 0.5, ay: 50 / 52, draw: moonShard },
  orb: { w: 26, h: 26, ax: 0.5, ay: 0.5, draw: orb },
};

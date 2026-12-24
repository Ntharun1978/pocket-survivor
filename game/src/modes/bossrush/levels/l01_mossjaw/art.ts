/**
 * Mossjaw and the Lily Cistern, drawn with Canvas2D.
 *
 * The toad is seen in the game's usual 3/4 view, lit from the upper left:
 * a wide, low wedge with two bulging eyes on top (the silhouette that reads
 * at phone size), moss on its back, warts, and a pale belly whose skin is
 * thin enough to show the ward-lamp it swallowed glowing inside.
 *
 * Palette: deep green water, moss and olive skin, amber lamp light.
 */
import type { SpriteDef } from '../../../../art/atlas';
import { circle, ellipse, glow, linear, radial, seeded, TAU, withAlpha, type Ctx } from '../../../../art/draw';

export const MP = {
  out: '#0b1710',
  skin0: '#24401f',
  skin1: '#3e6a2c',
  skin2: '#5f8f3a',
  skin3: '#8db45a',
  moss1: '#5f9c32',
  moss2: '#9ccd4a',
  wart: '#2b4a20',
  wartHi: '#b9d77a',
  belly0: '#a69a5c',
  belly1: '#d8cf8e',
  belly2: '#f4ecbc',
  lamp0: '#ff9a1f',
  lamp1: '#ffc34d',
  lamp2: '#fff1b0',
  iris: '#e7d24a',
  mouth: '#5a1a22',
  tongue: '#e8566f',
  tongueHi: '#ff9fb0',
  water0: '#0a241c',
  water1: '#103326',
  water2: '#17473a',
  water3: '#2a6a52',
  pad0: '#1f5a24',
  pad1: '#347a2f',
  pad2: '#58a23e',
  pad3: '#8fcf5c',
  stone0: '#2c3430',
  stone1: '#4b5650',
  stone2: '#6d7a70',
  stone3: '#97a596',
  lily: '#f6d7e6',
  lilyPink: '#e88fb4',
  fire: '#e6ff8a',
  danger: '#ff3d6e',
  dangerHot: '#ffd0dc',
  bg: '#06140f',
};

// ------------------------------------------------------------------ helpers

function outline(c: Ctx, w = 2.2, col = MP.out): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
}

function additive(c: Ctx, fn: () => void): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  fn();
  c.restore();
}

function clip(c: Ctx, path: () => void, fn: () => void): void {
  c.save();
  path();
  c.clip();
  fn();
  c.restore();
}

// ------------------------------------------------------------------ the toad

export interface Pose {
  /** Body squash: <1 flatter and wider. */
  squash: number;
  /** Legs: tucked under (sit), coiled (crouch), hanging (air), splayed (flat). */
  legs: 'sit' | 'crouch' | 'air' | 'flat';
  /** 0 closed .. 1 wide open. */
  mouth: number;
  eyes: 'open' | 'blink' | 'daze' | 'shut';
  /** 0 = dark (the lamp is gone) .. 1.5 = blazing. */
  lamp: number;
  /** Seen from behind (facing away). */
  back?: boolean;
}

/** Hind leg (haunch + webbed foot); side = -1 left / 1 right. */
function hindLeg(c: Ctx, side: number, legs: Pose['legs'], sq: number): void {
  const s = side;
  let hx = 44 * s;
  let hy = -26 * sq;
  let fx = 54 * s;
  let fy = -2;
  let rx = 27;
  let ry = 23 * sq;
  if (legs === 'crouch') {
    hx = 46 * s;
    hy = -18;
    ry = 19;
    fx = 58 * s;
    fy = -1;
  } else if (legs === 'air') {
    hx = 40 * s;
    hy = -38;
    rx = 22;
    ry = 20;
    fx = 46 * s;
    fy = 10;
  } else if (legs === 'flat') {
    hx = 56 * s;
    hy = -14;
    rx = 26;
    ry = 15;
    fx = 82 * s;
    fy = 4;
  }
  // foot first (it sits behind the haunch)
  c.save();
  c.translate(fx, fy);
  if (legs === 'air') c.rotate(s * 0.5);
  const toe = (a: number, l: number) => {
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(Math.cos(a) * l * 0.6 - 3, Math.sin(a) * l * 0.6, Math.cos(a) * l, Math.sin(a) * l);
    c.lineWidth = 6;
    c.strokeStyle = MP.out;
    c.stroke();
    c.lineWidth = 3.4;
    c.strokeStyle = MP.skin2;
    c.stroke();
    circle(c, Math.cos(a) * l, Math.sin(a) * l, 3.2);
    c.fillStyle = MP.skin3;
    c.fill();
    outline(c, 1.4);
  };
  // webbing
  c.beginPath();
  c.moveTo(0, 0);
  for (const a of [-0.2, 0.35, 0.9]) c.lineTo(Math.cos(a * s + (s < 0 ? Math.PI : 0)) * 15, Math.sin(a * s + (s < 0 ? Math.PI : 0)) * 11 + 4);
  c.closePath();
  c.fillStyle = withAlpha(MP.skin1, 0.9);
  c.fill();
  for (const a of [-0.2, 0.35, 0.9]) toe(s > 0 ? a : Math.PI - a, 16);
  c.restore();
  // the shin, so the foot belongs to the leg
  c.beginPath();
  c.moveTo(hx + s * rx * 0.35, hy + ry * 0.5);
  c.quadraticCurveTo(fx + s * 2, (hy + fy) / 2 + 6, fx - s * 4, fy - 2);
  c.lineWidth = 13;
  c.strokeStyle = MP.out;
  c.stroke();
  c.lineWidth = 8.5;
  c.strokeStyle = MP.skin1;
  c.stroke();
  // haunch
  ellipse(c, hx, hy, rx, ry, s * -0.35);
  c.fillStyle = radial(c, hx - 8, hy - 10, 2, rx * 1.3, [
    [0, MP.skin3],
    [0.45, MP.skin2],
    [1, MP.skin0],
  ]);
  c.fill();
  outline(c);
  // a stripe or two (toad leg bands)
  c.save();
  ellipse(c, hx, hy, rx, ry, s * -0.35);
  c.clip();
  c.strokeStyle = withAlpha(MP.skin0, 0.55);
  c.lineWidth = 4;
  for (const k of [-0.4, 0.25]) {
    c.beginPath();
    c.moveTo(hx + k * rx * 1.2 - 12, hy - ry);
    c.quadraticCurveTo(hx + k * rx * 1.2 + 6 * s, hy, hx + k * rx * 1.2 - 4, hy + ry);
    c.stroke();
  }
  c.restore();
}

function armFront(c: Ctx, side: number, legs: Pose['legs']): void {
  const s = side;
  const ax = (legs === 'flat' ? 46 : 28) * s;
  const ay = legs === 'air' ? -10 : legs === 'flat' ? -6 : -2;
  c.beginPath();
  c.moveTo(ax - 8 * s, ay - 22);
  c.quadraticCurveTo(ax + 6 * s, ay - 14, ax + 2 * s, ay);
  c.lineWidth = 12;
  c.strokeStyle = MP.out;
  c.stroke();
  c.lineWidth = 8;
  c.strokeStyle = MP.skin2;
  c.stroke();
  for (const k of [-1, 0, 1]) {
    circle(c, ax + (2 + k * 6) * s + (legs === 'flat' ? k * 3 * s : 0), ay + 3 + Math.abs(k), 3.2);
    c.fillStyle = MP.skin3;
    c.fill();
    outline(c, 1.3);
  }
}

function eye(c: Ctx, x: number, y: number, r: number, mode: Pose['eyes'], look: number): void {
  // the bulge
  circle(c, x, y, r + 3);
  c.fillStyle = radial(c, x - 4, y - 5, 1, r + 4, [
    [0, MP.skin3],
    [1, MP.skin1],
  ]);
  c.fill();
  outline(c);
  if (mode === 'shut' || mode === 'blink') {
    c.beginPath();
    c.arc(x, y + 1, r * 0.8, 0.15 * Math.PI, 0.85 * Math.PI);
    outline(c, 2.4);
    if (mode === 'shut') {
      c.beginPath();
      c.moveTo(x - r * 0.7, y - 2);
      c.lineTo(x + r * 0.7, y + 3);
      outline(c, 2);
    }
    return;
  }
  circle(c, x, y, r);
  c.fillStyle = radial(c, x - 3, y - 3, 1, r, [
    [0, '#fff3a0'],
    [0.5, '#f0b62a'],
    [1, '#8a4a0a'],
  ]);
  c.fill();
  outline(c, 1.6);
  if (mode === 'daze') {
    c.beginPath();
    for (let a = 0; a < TAU * 1.6; a += 0.3) {
      const rr = (a / (TAU * 1.6)) * r * 0.8;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (a === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    outline(c, 1.8, '#2a1a08');
  } else {
    // a toad's horizontal pupil
    ellipse(c, x + look, y + 1, r * 0.62, r * 0.26);
    c.fillStyle = '#120a04';
    c.fill();
    circle(c, x - r * 0.35, y - r * 0.4, r * 0.22);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.fill();
  }
  // a heavy upper lid slanting down toward the nose: it is not friendly
  const inward = x < 0 ? 1 : -1;
  c.save();
  circle(c, x, y, r + 0.5);
  c.clip();
  c.beginPath();
  c.moveTo(x - r - 2, y - r * (inward > 0 ? 0.55 : 0.1));
  c.lineTo(x + r + 2, y - r * (inward > 0 ? 0.1 : 0.55));
  c.lineTo(x + r + 2, y - r - 4);
  c.lineTo(x - r - 2, y - r - 4);
  c.closePath();
  c.fillStyle = linear(c, x, y - r, x, y, [
    [0, MP.skin3],
    [1, MP.skin1],
  ]);
  c.fill();
  c.beginPath();
  c.moveTo(x - r - 2, y - r * (inward > 0 ? 0.55 : 0.1));
  c.lineTo(x + r + 2, y - r * (inward > 0 ? 0.1 : 0.55));
  outline(c, 2.4);
  c.restore();
  circle(c, x, y, r + 0.5);
  outline(c, 1.6);
}

/** The ward-lamp: a little iron lantern with a flame (also drawn alone when it floats free). */
export function wardLamp(c: Ctx, x: number, y: number, s: number, lit: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  if (lit > 0) additive(c, () => glow(c, 0, 0, 30, MP.lamp1, 0.8 * Math.min(1, lit)));
  // cage body
  c.beginPath();
  c.moveTo(-8, -10);
  c.lineTo(8, -10);
  c.lineTo(10, 8);
  c.lineTo(-10, 8);
  c.closePath();
  c.fillStyle = lit > 0 ? radial(c, 0, 0, 1, 12, [
    [0, MP.lamp2],
    [0.5, MP.lamp1],
    [1, MP.lamp0],
  ]) : '#3a3428';
  c.fill();
  outline(c, 1.8, '#20160a');
  // bars
  c.strokeStyle = '#2a1d0c';
  c.lineWidth = 1.6;
  for (const k of [-3.5, 0, 3.5]) {
    c.beginPath();
    c.moveTo(k * 0.9, -10);
    c.lineTo(k * 1.1, 8);
    c.stroke();
  }
  // cap and ring
  c.beginPath();
  c.moveTo(-11, -10);
  c.lineTo(0, -17);
  c.lineTo(11, -10);
  c.closePath();
  c.fillStyle = '#5a4630';
  c.fill();
  outline(c, 1.6, '#20160a');
  c.beginPath();
  c.arc(0, -20, 3.5, 0, TAU);
  outline(c, 1.8, '#5a4630');
  // base
  c.fillStyle = '#5a4630';
  c.fillRect(-11, 8, 22, 4);
  c.strokeStyle = '#20160a';
  c.lineWidth = 1.4;
  c.strokeRect(-11, 8, 22, 4);
  if (lit > 0) {
    // flame
    c.beginPath();
    c.moveTo(0, -6);
    c.quadraticCurveTo(4, 0, 0, 5);
    c.quadraticCurveTo(-4, 0, 0, -6);
    c.fillStyle = '#fffbe0';
    c.fill();
  }
  c.restore();
}

/** Warts and moss on the skin, inside the current clip. */
function skinDetail(c: Ctx, cx: number, cy: number, rx: number, ry: number, seed: number, back: boolean): void {
  const rnd = seeded(seed);
  for (let i = 0; i < (back ? 34 : 22); i++) {
    const a = rnd() * TAU;
    const d = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * rx * d;
    const y = cy + Math.sin(a) * ry * d - (back ? 0 : 8);
    if (!back && y > cy + ry * 0.15 && Math.abs(x - cx) < rx * 0.6) continue; // keep the belly clear
    const r = 2.2 + rnd() * 3.8;
    circle(c, x, y, r);
    c.fillStyle = withAlpha(MP.wart, 0.85);
    c.fill();
    circle(c, x - r * 0.3, y - r * 0.35, r * 0.45);
    c.fillStyle = withAlpha(MP.wartHi, 0.7);
    c.fill();
  }
  // moss clumps on the back / shoulders
  for (let i = 0; i < (back ? 9 : 6); i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * (back ? 2.6 : 2.2);
    const d = 0.55 + rnd() * 0.4;
    const x = cx + Math.cos(a) * rx * d;
    const y = cy + Math.sin(a) * ry * d * (back ? 0.9 : 1);
    for (let k = 0; k < 9; k++) {
      circle(c, x + (rnd() - 0.5) * 14, y + (rnd() - 0.5) * 7, 2 + rnd() * 3);
      c.fillStyle = k % 3 === 0 ? MP.moss2 : MP.moss1;
      c.fill();
    }
  }
}

export function drawToad(c: Ctx, p: Pose): void {
  const sq = p.squash;
  const flat = p.legs === 'flat';
  const by = flat ? -26 : p.legs === 'air' ? -50 : p.legs === 'crouch' ? -36 : -42;
  const rx = flat ? 66 : p.legs === 'air' ? 48 : 56;
  const ry = (flat ? 30 : p.legs === 'air' ? 46 : 40) * sq;
  const bodyPath = () => {
    c.beginPath();
    // a wide wedge: flatter top, full low sides
    c.moveTo(-rx, by + ry * 0.2);
    c.bezierCurveTo(-rx, by - ry * 0.9, -rx * 0.45, by - ry * 1.12, 0, by - ry * 1.05);
    c.bezierCurveTo(rx * 0.45, by - ry * 1.12, rx, by - ry * 0.9, rx, by + ry * 0.2);
    c.bezierCurveTo(rx, by + ry * 0.95, rx * 0.5, by + ry * 1.12, 0, by + ry * 1.12);
    c.bezierCurveTo(-rx * 0.5, by + ry * 1.12, -rx, by + ry * 0.95, -rx, by + ry * 0.2);
    c.closePath();
  };
  hindLeg(c, -1, p.legs, sq);
  hindLeg(c, 1, p.legs, sq);

  // body
  bodyPath();
  c.fillStyle = linear(c, -rx, by - ry, rx * 0.6, by + ry, [
    [0, MP.skin3],
    [0.35, MP.skin2],
    [0.75, MP.skin1],
    [1, MP.skin0],
  ]);
  c.fill();
  clip(c, bodyPath, () => {
    skinDetail(c, 0, by, rx, ry, p.back ? 71 : 33, !!p.back);
    // rim light from the lamp below / shade on the lower right
    c.fillStyle = linear(c, 0, by - ry, 0, by + ry * 1.2, [
      [0, 'rgba(255,255,255,0.10)'],
      [0.5, 'rgba(0,0,0,0)'],
      [1, 'rgba(0,10,0,0.35)'],
    ]);
    c.fillRect(-rx - 4, by - ry * 1.3, rx * 2 + 8, ry * 2.6);
    if (p.back) {
      // ridge of the spine and two paratoid glands
      c.beginPath();
      c.moveTo(0, by - ry * 1.0);
      c.quadraticCurveTo(3, by, 0, by + ry * 0.9);
      c.lineWidth = 3;
      c.strokeStyle = withAlpha(MP.skin0, 0.6);
      c.stroke();
      for (const s of [-1, 1]) {
        ellipse(c, s * rx * 0.42, by - ry * 0.55, 12, 7, s * 0.4);
        c.fillStyle = MP.skin3;
        c.fill();
        outline(c, 1.6);
      }
      // the lamp glows through the back too, faintly
      if (p.lamp > 0) additive(c, () => glow(c, 0, by + ry * 0.4, rx * 0.8, MP.lamp0, 0.25 * p.lamp));
    }
  });
  bodyPath();
  outline(c, 2.6);

  if (!p.back) {
    // belly: thin pale skin with the ward-lamp inside
    const bx = 0;
    const bby = by + ry * (flat ? 0.25 : 0.42);
    const brx = rx * 0.62;
    const bry = ry * (flat ? 0.6 : 0.58);
    const bellyPath = () => ellipse(c, bx, bby, brx, bry);
    bellyPath();
    c.fillStyle = radial(c, bx, bby, 2, brx, p.lamp > 0 ? [
      [0, '#fff4c0'],
      [0.45, '#f2c25a'],
      [1, '#9a7a34'],
    ] : [
      [0, MP.belly1],
      [1, MP.belly0],
    ]);
    c.fill();
    clip(c, bellyPath, () => {
      if (p.lamp > 0) {
        additive(c, () => {
          glow(c, bx, bby, brx * 1.25, MP.lamp1, Math.min(1, 0.65 * p.lamp));
          glow(c, bx, bby, brx * 0.6, MP.lamp2, Math.min(1, 0.55 * p.lamp));
        });
        // the lantern's shape seen through the skin
        c.globalAlpha = 0.55;
        wardLamp(c, bx, bby + 1, Math.min(1.25, bry / 18), 1);
        c.globalAlpha = 1;
      } else {
        // an empty, dark hollow
        ellipse(c, bx, bby, brx * 0.6, bry * 0.6);
        c.fillStyle = 'rgba(40,30,10,0.35)';
        c.fill();
      }
      // belly folds
      c.strokeStyle = withAlpha(MP.belly0, 0.7);
      c.lineWidth = 1.6;
      for (const k of [0.45, 0.8]) {
        c.beginPath();
        c.ellipse(bx, bby - bry * 0.6, brx * k, bry * k, 0, 0.2 * Math.PI, 0.8 * Math.PI);
        c.stroke();
      }
    });
    bellyPath();
    outline(c, 1.8, withAlpha(MP.out, 0.8));

    // mouth: a wide grim line across the face, or open
    const my = by - ry * 0.12;
    const mw = rx * 0.82;
    if (p.mouth > 0.05) {
      const open = p.mouth * 22 * (flat ? 0.6 : 1);
      c.beginPath();
      c.moveTo(-mw, my);
      c.quadraticCurveTo(0, my - 7, mw, my);
      c.quadraticCurveTo(0, my + open * 1.6, -mw, my);
      c.closePath();
      c.fillStyle = MP.mouth;
      c.fill();
      // tongue lying in the mouth
      ellipse(c, 0, my + open * 0.7, mw * 0.45, open * 0.35);
      c.fillStyle = MP.tongue;
      c.fill();
      c.beginPath();
      c.moveTo(-mw, my);
      c.quadraticCurveTo(0, my - 7, mw, my);
      c.quadraticCurveTo(0, my + open * 1.6, -mw, my);
      c.closePath();
      outline(c, 2.4);
    } else {
      c.beginPath();
      c.moveTo(-mw, my - 3);
      c.bezierCurveTo(-mw * 0.5, my + 6, mw * 0.5, my + 6, mw, my - 3);
      outline(c, 2.6);
      // corners
      for (const s of [-1, 1]) {
        c.beginPath();
        c.arc(s * mw, my - 5, 3, 0, TAU);
        outline(c, 1.6);
      }
    }
    // nostrils
    for (const s of [-1, 1]) {
      ellipse(c, s * 7, by - ry * 0.55, 2.2, 1.4);
      c.fillStyle = MP.out;
      c.fill();
    }
    armFront(c, -1, p.legs);
    armFront(c, 1, p.legs);
  }

  // eyes ride on top of the head (the silhouette)
  const ey = by - ry * (flat ? 0.95 : 0.92);
  const er = flat ? 9 : 11;
  if (p.back) {
    for (const s of [-1, 1]) {
      circle(c, s * rx * 0.46, ey + 2, er + 3);
      c.fillStyle = radial(c, s * rx * 0.46 - 3, ey - 2, 1, er + 4, [
        [0, MP.skin3],
        [1, MP.skin1],
      ]);
      c.fill();
      outline(c);
    }
  } else {
    eye(c, -rx * 0.46, ey, er, p.eyes, -1.5);
    eye(c, rx * 0.46, ey, er, p.eyes, 1.5);
  }
  // a lily on its brow, a sprig of moss: it has sat in this cistern a long time
  if (!flat || p.lamp > 0) lilyFlower(c, rx * 0.12 * (p.back ? -1 : 1), by - ry * 1.02, 0.55);
}

export function lilyFlower(c: Ctx, x: number, y: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s * 0.8);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2;
    c.save();
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(6, -6, 0, -17);
    c.quadraticCurveTo(-6, -6, 0, 0);
    c.fillStyle = k % 2 ? MP.lily : MP.lilyPink;
    c.fill();
    outline(c, 1.4, '#5a2440');
    c.restore();
  }
  circle(c, 0, 0, 4.5);
  c.fillStyle = '#ffd94a';
  c.fill();
  outline(c, 1.2, '#7a4a10');
  c.restore();
}

/** The throat sac, puffed out under the mouth (scaled by the view). */
function sac(c: Ctx): void {
  ellipse(c, 0, 0, 30, 22);
  c.fillStyle = radial(c, -8, -8, 2, 34, [
    [0, 'rgba(255,246,200,0.95)'],
    [0.5, 'rgba(232,206,120,0.85)'],
    [1, 'rgba(150,120,50,0.8)'],
  ]);
  c.fill();
  outline(c, 2.2);
  // veins and a sheen
  c.strokeStyle = 'rgba(190,90,70,0.45)';
  c.lineWidth = 1.3;
  for (const k of [-1, 0, 1]) {
    c.beginPath();
    c.moveTo(k * 10, -18);
    c.quadraticCurveTo(k * 16, 0, k * 8, 18);
    c.stroke();
  }
  ellipse(c, -11, -9, 9, 5, -0.5);
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.fill();
}

// --------------------------------------------------------------- the arena

function lilyPad(c: Ctx, r: number, seed: number): void {
  const rnd = seeded(seed);
  const notch = rnd() * TAU;
  const path = () => {
    c.beginPath();
    c.moveTo(0, 0);
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const a = notch + 0.22 + (i / n) * (TAU - 0.44);
      const rr = r * (0.97 + Math.sin(a * 5 + seed) * 0.02);
      c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
  };
  // shadow on the water
  c.save();
  c.translate(4, 6);
  path();
  c.fillStyle = 'rgba(0,12,6,0.45)';
  c.fill();
  c.restore();
  path();
  c.fillStyle = radial(c, -r * 0.3, -r * 0.35, 4, r * 1.2, [
    [0, MP.pad3],
    [0.35, MP.pad2],
    [0.8, MP.pad1],
    [1, MP.pad0],
  ]);
  c.fill();
  clip(c, path, () => {
    // veins from the centre
    c.strokeStyle = withAlpha(MP.pad0, 0.55);
    c.lineWidth = 1.6;
    for (let k = 0; k < 14; k++) {
      const a = notch + 0.3 + (k / 13) * (TAU - 0.6);
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(Math.cos(a + 0.1) * r * 0.5, Math.sin(a + 0.1) * r * 0.5, Math.cos(a) * r, Math.sin(a) * r);
      c.stroke();
    }
    // a rim curled up a little
    circle(c, 0, 0, r - 3);
    c.lineWidth = 5;
    c.strokeStyle = withAlpha(MP.pad3, 0.25);
    c.stroke();
    // water drops
    for (let k = 0; k < 5; k++) {
      const a = rnd() * TAU;
      const d = r * (0.2 + rnd() * 0.6);
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      circle(c, x, y, 2 + rnd() * 2.5);
      c.fillStyle = 'rgba(200,255,220,0.35)';
      c.fill();
      circle(c, x - 0.8, y - 0.8, 0.9);
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.fill();
    }
    // weathered brown spots
    for (let k = 0; k < 3; k++) {
      const a = rnd() * TAU;
      const d = r * (0.5 + rnd() * 0.4);
      ellipse(c, Math.cos(a) * d, Math.sin(a) * d, 6 + rnd() * 6, 4 + rnd() * 4, rnd() * 3);
      c.fillStyle = 'rgba(120,110,40,0.35)';
      c.fill();
    }
  });
  path();
  outline(c, 2.4, '#0c2a10');
}

/** Seamless water: deep green, light caustics, duckweed. */
export function drawWaterTile(size = 512): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  c.fillStyle = MP.water1;
  c.fillRect(0, 0, size, size);
  const rnd = seeded(4242);
  const wrap = (fn: (ox: number, oy: number) => void) => {
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) fn(ox, oy);
  };
  // deep and shallow patches
  for (let i = 0; i < 16; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 60 + rnd() * 120;
    const col = rnd() < 0.5 ? MP.water0 : MP.water2;
    const a = 0.35 + rnd() * 0.3;
    wrap((ox, oy) => glow(c, x + ox, y + oy, r, col, a));
  }
  // caustic net: wobbly light lines
  c.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const a = rnd() * TAU;
    const l = 14 + rnd() * 30;
    const bend = (rnd() - 0.5) * 20;
    const w = 1 + rnd() * 2;
    const al = 0.08 + rnd() * 0.12;
    wrap((ox, oy) => {
      c.beginPath();
      c.moveTo(x + ox, y + oy);
      c.quadraticCurveTo(x + ox + Math.cos(a) * l * 0.5 - Math.sin(a) * bend, y + oy + Math.sin(a) * l * 0.5 + Math.cos(a) * bend, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l);
      c.strokeStyle = withAlpha(MP.water3, al * 2);
      c.lineWidth = w;
      c.stroke();
    });
  }
  // sunken leaves and silt
  for (let i = 0; i < 10; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 6 + rnd() * 9;
    const rot = rnd() * TAU;
    wrap((ox, oy) => {
      ellipse(c, x + ox, y + oy, r, r * 0.5, rot);
      c.fillStyle = 'rgba(20,40,20,0.35)';
      c.fill();
    });
  }
  // duckweed clusters
  for (let i = 0; i < 14; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const n = 4 + Math.floor(rnd() * 9);
    for (let k = 0; k < n; k++) {
      const dx = (rnd() - 0.5) * 30;
      const dy = (rnd() - 0.5) * 20;
      const r = 1.6 + rnd() * 2;
      const col = rnd() < 0.3 ? MP.moss2 : MP.moss1;
      wrap((ox, oy) => {
        ellipse(c, x + dx + ox, y + dy + oy, r * 1.2, r);
        c.fillStyle = col;
        c.fill();
      });
    }
  }
  return cv;
}

export function drawVignette(size = 256): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  const h = size / 2;
  const g = c.createRadialGradient(h, h, 0, h, h, h * Math.SQRT2);
  g.addColorStop(0, withAlpha(MP.bg, 0));
  g.addColorStop(0.38, withAlpha(MP.bg, 0));
  g.addColorStop(0.62, withAlpha(MP.bg, 0.35));
  g.addColorStop(0.85, withAlpha(MP.bg, 0.75));
  g.addColorStop(1, withAlpha(MP.bg, 0.9));
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return cv;
}

/** One flagstone of the ring path or a block of the cistern wall, centred, drawn along +x. */
function stone(c: Ctx, w: number, h: number, seed: number, wall: boolean): void {
  const rnd = seeded(seed);
  const j = () => (rnd() - 0.5) * 3;
  const pts = [-w / 2 + j(), -h / 2 + j(), w / 2 + j(), -h / 2 + j(), w / 2 + j(), h / 2 + j(), -w / 2 + j(), h / 2 + j()];
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < 8; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fillStyle = linear(c, -w / 2, -h / 2, w / 2, h / 2, wall ? [
    [0, MP.stone2],
    [1, MP.stone1],
  ] : [
    [0, MP.stone3],
    [0.5, MP.stone2],
    [1, MP.stone1],
  ]);
  c.fill();
  outline(c, 2, '#151b18');
  // cracks and moss
  c.strokeStyle = 'rgba(20,26,22,0.5)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(-w * 0.3 + j(), -h * 0.4);
  c.lineTo(-w * 0.1 + j(), 0);
  c.lineTo(-w * 0.2 + j(), h * 0.3);
  c.stroke();
  for (let k = 0; k < 6; k++) {
    circle(c, (rnd() - 0.5) * w * 0.9, h / 2 - rnd() * h * 0.35, 1.5 + rnd() * 2.5);
    c.fillStyle = k % 2 ? MP.moss1 : withAlpha(MP.moss2, 0.8);
    c.fill();
  }
  // a top-left highlight
  c.beginPath();
  c.moveTo(pts[6] + 2, pts[7] - 2);
  c.lineTo(pts[0] + 2, pts[1] + 2);
  c.lineTo(pts[2] - 2, pts[3] + 2);
  c.strokeStyle = 'rgba(255,255,255,0.18)';
  c.lineWidth = 1.5;
  c.stroke();
}

function reeds(c: Ctx, seed: number): void {
  const rnd = seeded(seed);
  for (let k = 0; k < 9; k++) {
    const x = (rnd() - 0.5) * 30;
    const h = 40 + rnd() * 40;
    const bend = (rnd() - 0.5) * 18;
    c.beginPath();
    c.moveTo(x, 0);
    c.quadraticCurveTo(x + bend * 0.3, -h * 0.5, x + bend, -h);
    c.lineWidth = 4;
    c.strokeStyle = MP.out;
    c.stroke();
    c.lineWidth = 2.4;
    c.strokeStyle = k % 2 ? '#6f9a3c' : '#8cb24a';
    c.stroke();
    if (k % 3 === 0) {
      ellipse(c, x + bend * 0.9, -h * 0.85, 3, 9, bend * 0.02);
      c.fillStyle = '#6a3e1c';
      c.fill();
      outline(c, 1.4);
    }
  }
}

/** The level select's picture: the whole face close up, brow lily, grim mouth, lamp in the belly. */
function portrait(c: Ctx): void {
  c.save();
  c.translate(0, 72);
  c.scale(1.14, 1.34);
  drawToad(c, { squash: 1, legs: 'sit', mouth: 0.42, eyes: 'open', lamp: 1.2 });
  c.restore();
}

// ------------------------------------------------------------- the sprites

export const POSES: Record<string, Pose> = {
  sit: { squash: 1, legs: 'sit', mouth: 0, eyes: 'open', lamp: 1 },
  blink: { squash: 1, legs: 'sit', mouth: 0, eyes: 'blink', lamp: 1 },
  open: { squash: 1, legs: 'sit', mouth: 1, eyes: 'open', lamp: 1.2 },
  crouch: { squash: 0.85, legs: 'crouch', mouth: 0, eyes: 'open', lamp: 1 },
  air: { squash: 1, legs: 'air', mouth: 0.25, eyes: 'open', lamp: 1.1 },
  flat: { squash: 1, legs: 'flat', mouth: 0.4, eyes: 'daze', lamp: 1.5 },
  back: { squash: 1, legs: 'sit', mouth: 0, eyes: 'open', lamp: 1, back: true },
  backair: { squash: 1, legs: 'air', mouth: 0, eyes: 'open', lamp: 1, back: true },
  dead: { squash: 1, legs: 'flat', mouth: 0.15, eyes: 'shut', lamp: 0 },
};

/** Every sprite of the level (names begin with 'mossjaw_'). */
export function mossjawSprites(): Record<string, SpriteDef> {
  const out: Record<string, SpriteDef> = {};
  for (const [name, pose] of Object.entries(POSES)) {
    out['mossjaw_' + name] = { w: 200, h: 170, ax: 0.5, ay: 0.74, flash: true, draw: (c) => drawToad(c, pose) };
  }
  out.mossjaw_portrait = { w: 150, h: 150, ax: 0.5, ay: 0.5, draw: portrait };
  out.mossjaw_sac = { w: 72, h: 54, ax: 0.5, ay: 0.5, draw: sac };
  out.mossjaw_lamp = { w: 70, h: 70, ax: 0.5, ay: 0.5, draw: (c) => wardLamp(c, 0, 0, 1.2, 1) };
  out.mossjaw_lamp_out = { w: 40, h: 50, ax: 0.5, ay: 0.5, draw: (c) => wardLamp(c, 0, 0, 1.2, 0) };
  out.mossjaw_shadow = {
    w: 140,
    h: 60,
    ax: 0.5,
    ay: 0.5,
    draw: (c) => {
      const g = c.createRadialGradient(0, 0, 4, 0, 0, 66);
      g.addColorStop(0, 'rgba(0,10,4,0.6)');
      g.addColorStop(0.6, 'rgba(0,10,4,0.35)');
      g.addColorStop(1, 'rgba(0,10,4,0)');
      c.save();
      c.scale(1, 0.4);
      c.fillStyle = g;
      c.fillRect(-70, -70, 140, 140);
      c.restore();
    },
  };
  for (let k = 0; k < 5; k++) out['mossjaw_pad' + k] = { w: 160, h: 160, ax: 0.5, ay: 0.5, draw: (c) => lilyPad(c, 72, 11 + k * 17) };
  out.mossjaw_padglow = {
    w: 200,
    h: 200,
    ax: 0.5,
    ay: 0.5,
    draw: (c) => {
      // the colour of danger, not of lamplight: a warm gold ring would invite Wick in
      glow(c, 0, 0, 98, MP.danger, 0.75);
    },
  };
  out.mossjaw_flower = { w: 40, h: 36, ax: 0.5, ay: 0.5, draw: (c) => lilyFlower(c, 0, 0, 1) };
  out.mossjaw_bud = {
    w: 20,
    h: 26,
    ax: 0.5,
    ay: 0.9,
    draw: (c) => {
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(7, -10, 0, -20);
      c.quadraticCurveTo(-7, -10, 0, 0);
      c.fillStyle = MP.lilyPink;
      c.fill();
      outline(c, 1.4, '#5a2440');
    },
  };
  for (let k = 0; k < 3; k++) {
    out['mossjaw_stone' + k] = { w: 70, h: 40, ax: 0.5, ay: 0.5, draw: (c) => stone(c, 58, 28, 90 + k * 13, false) };
    out['mossjaw_wall' + k] = { w: 92, h: 62, ax: 0.5, ay: 0.5, draw: (c) => stone(c, 80, 48, 300 + k * 7, true) };
  }
  out.mossjaw_reeds = { w: 70, h: 96, ax: 0.5, ay: 0.95, draw: (c) => reeds(c, 5) };
  out.mossjaw_reeds2 = { w: 70, h: 96, ax: 0.5, ay: 0.95, draw: (c) => reeds(c, 19) };
  out.mossjaw_firefly = {
    w: 24,
    h: 24,
    ax: 0.5,
    ay: 0.5,
    draw: (c) => {
      glow(c, 0, 0, 12, MP.fire, 0.9);
      circle(c, 0, 0, 1.8);
      c.fillStyle = '#ffffe0';
      c.fill();
    },
  };
  out.mossjaw_drop = {
    w: 10,
    h: 14,
    ax: 0.5,
    ay: 0.5,
    draw: (c) => {
      ellipse(c, 0, 1, 3.2, 4.4);
      c.fillStyle = 'rgba(190,240,220,0.9)';
      c.fill();
      circle(c, -1, -0.5, 1);
      c.fillStyle = '#fff';
      c.fill();
    },
  };
  out.mossjaw_waterglow = { w: 256, h: 160, ax: 0.5, ay: 0.5, draw: (c) => {
    c.save();
    c.scale(1, 0.6);
    glow(c, 0, 0, 126, MP.lamp1, 0.8);
    c.restore();
  } };
  return out;
}

// ------------------------------------------------------------ arena layout

export interface Placed {
  tex: string;
  x: number;
  y: number;
  rot: number;
  scale: number;
  /** Sorts with the characters (reeds) instead of lying flat. */
  upright?: boolean;
}

/** Where every fixed piece of the Lily Cistern goes (shared by the view and the contact sheet). */
export function arenaLayout(arenaR: number, ringR: number, pads: { x: number; y: number }[]): Placed[] {
  const out: Placed[] = [];
  const rnd = seeded(808);
  // the stone ring path: two staggered courses of flagstones
  for (const [rr, n, off] of [[ringR - 15, 40, 0], [ringR + 15, 44, 0.5]] as const) {
    for (let k = 0; k < n; k++) {
      const a = ((k + off) / n) * TAU;
      out.push({ tex: 'mossjaw_stone' + (k % 3), x: Math.cos(a) * rr, y: Math.sin(a) * rr, rot: a + Math.PI / 2 + (rnd() - 0.5) * 0.08, scale: ((rr * TAU) / n / 58) * 1.03 });
    }
  }
  // the cistern wall: blocks around the rim
  const n = 52;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    const rr = arenaR + 22;
    out.push({ tex: 'mossjaw_wall' + (k % 3), x: Math.cos(a) * rr, y: Math.sin(a) * rr, rot: a + Math.PI / 2, scale: ((rr * TAU) / n / 80) * 1.04 });
  }
  pads.forEach((p, k) => {
    out.push({ tex: 'mossjaw_pad' + k, x: p.x, y: p.y, rot: k * 1.3, scale: 66 / 72 });
  });
  // small lily pads and flowers drifting in the water (no footing: decoration only)
  for (let k = 0; k < 14; k++) {
    const a = rnd() * TAU;
    const rr = 120 + rnd() * (arenaR - 170);
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (Math.abs(rr - ringR) < 50) continue;
    if (pads.some((p) => Math.hypot(p.x - x, p.y - y) < 110)) continue;
    out.push({ tex: 'mossjaw_pad' + (k % 5), x, y, rot: rnd() * TAU, scale: 0.22 + rnd() * 0.16 });
    if (k % 3 === 0) out.push({ tex: 'mossjaw_flower', x: x + 6, y: y - 2, rot: 0, scale: 0.55 });
  }
  // reeds along the wall
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * TAU + rnd() * 0.2;
    const rr = arenaR - 16 - rnd() * 10;
    out.push({ tex: k % 2 ? 'mossjaw_reeds' : 'mossjaw_reeds2', x: Math.cos(a) * rr, y: Math.sin(a) * rr, rot: 0, scale: 0.8 + rnd() * 0.4, upright: true });
  }
  // flowers on the big pads
  pads.forEach((p, k) => {
    if (k % 2 === 0) out.push({ tex: 'mossjaw_flower', x: p.x + 38, y: p.y + 24, rot: 0, scale: 0.8 });
    else out.push({ tex: 'mossjaw_bud', x: p.x - 40, y: p.y + 30, rot: 0, scale: 1, upright: true });
  });
  return out;
}

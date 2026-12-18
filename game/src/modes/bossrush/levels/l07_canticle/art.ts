// Canticle, the Organ-Saint: sprites and the Choir Rotunda floor, all painted
// with Canvas2D. Palette: burnished gold, ivory, walnut and six stained-glass
// voices (ruby, amber, gold, emerald, sapphire, violet).
//
// The body is built from parts so the view can animate it: a fan of gilded
// pipes (each one glows with its note), the saint's ivory robe with folded
// hands and the console, two leather bellows that breathe, a veiled head
// (resting / singing) and a halo of rays.
import type { SpriteDef } from '../../../../art/atlas';
import { type Ctx, TAU, circle, ellipse, glow, linear, poly, radial, roundRect, seeded, star, withAlpha } from '../../../../art/draw';
import { R, ROW_W, VOICES, secAngle } from './data';

export const GOLD = '#e8b84a';
export const GOLD_L = '#ffe9a6';
export const GOLD_D = '#8a5a1a';
export const IVORY = '#f4ead2';
export const IVORY_S = '#c9b894';
export const WOOD = '#3b2416';
export const WOOD_D = '#1d110a';

// ------------------------------------------------------------------ pipes

/** One organ pipe, anchored at its foot. Height 100 (scaled by the view). */
function pipe(c: Ctx): void {
  const w = 15;
  const h = 100;
  // foot (cone)
  c.fillStyle = linear(c, -w / 2, 0, w / 2, 0, [[0, GOLD_D], [0.35, GOLD_L], [0.55, GOLD], [1, '#5a3a10']]);
  poly(c, [-2.5, 0, 2.5, 0, w / 2, -16, -w / 2, -16]);
  c.fill();
  // body
  c.fillStyle = linear(c, -w / 2, 0, w / 2, 0, [[0, '#6a4412'], [0.22, GOLD], [0.4, GOLD_L], [0.6, GOLD], [1, '#5a3a10']]);
  c.fillRect(-w / 2, -h, w, h - 16);
  // mouth
  c.fillStyle = WOOD_D;
  poly(c, [-w / 2 + 2.5, -24, w / 2 - 2.5, -24, w / 2 - 4, -33, -w / 2 + 4, -33]);
  c.fill();
  c.strokeStyle = GOLD_L;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(-w / 2 + 3, -33.5);
  c.quadraticCurveTo(0, -40, w / 2 - 3, -33.5);
  c.stroke();
  // rim and bands
  c.fillStyle = GOLD_L;
  c.fillRect(-w / 2 - 1, -h - 2, w + 2, 3);
  c.fillStyle = withAlpha('#5a3a10', 0.7);
  c.fillRect(-w / 2, -h + 6, w, 1.5);
  c.fillRect(-w / 2, -18, w, 1.5);
  // dark outline for the phone-size silhouette
  c.strokeStyle = '#2a1606';
  c.lineWidth = 1.6;
  c.strokeRect(-w / 2, -h, w, h - 16);
}

/** The light inside a pipe when it sounds (white, tinted by the view, drawn additive). */
function pipeGlow(c: Ctx): void {
  const g = linear(c, 0, -100, 0, 0, [[0, 'rgba(255,255,255,0)'], [0.15, 'rgba(255,255,255,0.9)'], [0.7, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]);
  c.fillStyle = g;
  c.fillRect(-9, -104, 18, 100);
  glow(c, 0, -30, 16, '#ffffff', 0.9);
  glow(c, 0, -100, 14, '#ffffff', 0.8);
}

// ------------------------------------------------------------------ body

/** The robe, folded hands, console and stained roundel. Anchor at the feet. */
function body(c: Ctx): void {
  // console behind the robe
  c.fillStyle = linear(c, 0, -78, 0, 0, [[0, '#5a3620'], [1, WOOD_D]]);
  roundRect(c, -96, -70, 192, 70, 10);
  c.fill();
  c.strokeStyle = GOLD;
  c.lineWidth = 3;
  roundRect(c, -96, -70, 192, 70, 10);
  c.stroke();
  // carved arcades on the console
  c.strokeStyle = withAlpha(GOLD, 0.6);
  c.lineWidth = 1.5;
  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) < 1) continue;
    const x = i * 24;
    c.beginPath();
    c.moveTo(x - 8, -8);
    c.lineTo(x - 8, -40);
    c.arc(x, -40, 8, Math.PI, 0);
    c.lineTo(x + 8, -8);
    c.stroke();
  }
  // robe: ivory, falling in folds to a wide hem
  const robe = () => {
    c.beginPath();
    c.moveTo(-34, -128);
    c.bezierCurveTo(-58, -100, -70, -50, -84, -2);
    c.quadraticCurveTo(0, 8, 84, -2);
    c.bezierCurveTo(70, -50, 58, -100, 34, -128);
    c.quadraticCurveTo(0, -140, -34, -128);
    c.closePath();
  };
  robe();
  c.fillStyle = linear(c, -80, 0, 80, 0, [[0, IVORY_S], [0.3, IVORY], [0.55, '#fffaf0'], [1, '#b9a57c']]);
  c.fill();
  // folds
  c.strokeStyle = withAlpha('#9c8660', 0.55);
  c.lineWidth = 2;
  for (const [x0, x1] of [[-18, -40], [-6, -14], [8, 16], [20, 44]] as [number, number][]) {
    c.beginPath();
    c.moveTo(x0, -90);
    c.quadraticCurveTo((x0 + x1) / 2 + 4, -45, x1, -2);
    c.stroke();
  }
  // gold orphrey down the front with stained-glass jewels
  c.fillStyle = linear(c, -9, 0, 9, 0, [[0, GOLD_D], [0.5, GOLD_L], [1, GOLD_D]]);
  poly(c, [-8, -112, 8, -112, 13, -2, -13, -2]);
  c.fill();
  VOICES.forEach((v, i) => {
    const y = -90 + i * 15;
    c.fillStyle = v.color;
    ellipse(c, 0, y, 4.2, 4.6);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.7)';
    circle(c, -1.3, y - 1.6, 1.2);
    c.fill();
  });
  // hem trim
  c.strokeStyle = GOLD;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-84, -2);
  c.quadraticCurveTo(0, 8, 84, -2);
  c.stroke();
  robe();
  c.strokeStyle = '#3a2a14';
  c.lineWidth = 2;
  c.stroke();
  // sleeves and folded hands at the chest
  for (const sgn of [-1, 1]) {
    c.fillStyle = linear(c, sgn * 40, -120, sgn * 10, -80, [[0, IVORY_S], [1, IVORY]]);
    c.beginPath();
    c.moveTo(sgn * 32, -124);
    c.quadraticCurveTo(sgn * 50, -98, sgn * 20, -82);
    c.lineTo(sgn * 6, -92);
    c.quadraticCurveTo(sgn * 22, -104, sgn * 22, -122);
    c.closePath();
    c.fill();
    c.strokeStyle = '#3a2a14';
    c.lineWidth = 1.5;
    c.stroke();
    c.strokeStyle = GOLD;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(sgn * 20, -82);
    c.lineTo(sgn * 6, -92);
    c.stroke();
  }
  c.fillStyle = '#e9d6b4';
  poly(c, [-6, -88, 0, -112, 6, -88, 0, -84]);
  c.fill();
  c.strokeStyle = '#7a6040';
  c.lineWidth = 1;
  c.stroke();
  // stained roundel on the console (the rose of six voices)
  rose(c, 0, -26, 0);
}

/** A rose window of the six voices. */
function rose(c: Ctx, x: number, y: number, r0: number): void {
  const r = 15 + r0;
  VOICES.forEach((v, i) => {
    const a0 = secAngle(i) - Math.PI / 6;
    c.fillStyle = v.color;
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, r, a0, a0 + Math.PI / 3);
    c.closePath();
    c.fill();
  });
  c.strokeStyle = '#2a1606';
  c.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const a = secAngle(i) - Math.PI / 6;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    c.stroke();
  }
  circle(c, x, y, r);
  c.strokeStyle = GOLD;
  c.lineWidth = 2.5;
  c.stroke();
  circle(c, x, y, 4);
  c.fillStyle = GOLD_L;
  c.fill();
}

/** A leather bellows, anchored at its hinge (scaled vertically to breathe). */
function bellows(c: Ctx): void {
  c.fillStyle = linear(c, 0, -26, 0, 0, [[0, '#7a4a2a'], [1, '#3a2010']]);
  poly(c, [-22, 0, 22, 0, 26, -26, -26, -26]);
  c.fill();
  c.strokeStyle = withAlpha('#1a0c04', 0.8);
  c.lineWidth = 1.3;
  for (let i = 1; i < 5; i++) {
    const y = -i * 5.2;
    c.beginPath();
    c.moveTo(-22 - i * 0.8, y);
    c.lineTo(22 + i * 0.8, y);
    c.stroke();
  }
  c.fillStyle = GOLD;
  c.fillRect(-27, -29, 54, 4);
  c.fillRect(-23, -1, 46, 3);
  c.strokeStyle = '#2a1606';
  c.lineWidth = 1.4;
  poly(c, [-22, 0, 22, 0, 26, -26, -26, -26]);
  c.stroke();
}

/** The veiled head. `sing` opens the mouth into an O, eyes lifted. Anchor at the chin. */
function head(sing: boolean) {
  return (c: Ctx): void => {
    // veil
    c.fillStyle = linear(c, -24, 0, 24, 0, [[0, '#d8c8a4'], [0.5, '#fbf4e2'], [1, '#bba878']]);
    c.beginPath();
    c.moveTo(-23, 6);
    c.bezierCurveTo(-30, -22, -22, -50, 0, -52);
    c.bezierCurveTo(22, -50, 30, -22, 23, 6);
    c.closePath();
    c.fill();
    c.strokeStyle = '#3a2a14';
    c.lineWidth = 1.8;
    c.stroke();
    // face (porcelain mask)
    c.fillStyle = radial(c, -3, -24, 2, 20, [[0, '#fff8ec'], [1, '#e6d2b0']]);
    ellipse(c, 0, -22, 13.5, 18);
    c.fill();
    c.strokeStyle = '#8a6a44';
    c.lineWidth = 1;
    c.stroke();
    // gold circlet
    c.strokeStyle = GOLD;
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(0, -22, 15, Math.PI * 1.1, Math.PI * 1.9);
    c.stroke();
    // eyes
    c.strokeStyle = '#3a2410';
    c.fillStyle = '#3a2410';
    c.lineWidth = 1.6;
    if (sing) {
      for (const s of [-1, 1]) {
        c.beginPath();
        c.arc(s * 5.5, -25, 3, Math.PI * 1.15, Math.PI * 1.85);
        c.stroke();
      }
      // mouth: an O
      c.fillStyle = '#4a1810';
      ellipse(c, 0, -11, 3.6, 4.8);
      c.fill();
      c.fillStyle = withAlpha('#ffd27a', 0.6);
      ellipse(c, 0, -10, 2, 2.4);
      c.fill();
    } else {
      for (const s of [-1, 1]) {
        c.beginPath();
        c.arc(s * 5.5, -25, 3, Math.PI * 0.15, Math.PI * 0.85);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(-3, -11);
      c.quadraticCurveTo(0, -9.5, 3, -11);
      c.stroke();
    }
    // gold tear tracks (it has sung for a very long time)
    c.strokeStyle = withAlpha(GOLD, 0.8);
    c.lineWidth = 1.1;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 5.5, -21);
      c.lineTo(s * 6, -14);
      c.stroke();
    }
  };
}

/** Halo of rays (drawn gold; the view rotates and dims it). Anchor at its centre. */
function halo(c: Ctx): void {
  glow(c, 0, 0, 46, '#ffe7a0', 0.55);
  c.fillStyle = withAlpha(GOLD_L, 0.85);
  star(c, 0, 0, 16, 44, 32, 0);
  c.fill();
  c.strokeStyle = GOLD;
  c.lineWidth = 2;
  c.stroke();
  circle(c, 0, 0, 33);
  c.lineWidth = 4;
  c.strokeStyle = GOLD;
  c.stroke();
  circle(c, 0, 0, 33);
  c.lineWidth = 1.2;
  c.strokeStyle = '#7a4a10';
  c.stroke();
  // jewels of the six voices on the ring
  VOICES.forEach((v, i) => {
    const a = (i / 6) * TAU - Math.PI / 2;
    c.fillStyle = v.color;
    circle(c, Math.cos(a) * 33, Math.sin(a) * 33, 3.2);
    c.fill();
  });
}

// ------------------------------------------------------------------ notes, glyphs, trophy

/** A note orb: a bright sphere with a ring (white core; tinted by the view). */
function orb(c: Ctx): void {
  glow(c, 0, 0, 20, '#ffffff', 0.9);
  c.fillStyle = radial(c, -2, -2, 1, 10, [[0, '#ffffff'], [0.6, '#fff4cc'], [1, '#e0b040']]);
  circle(c, 0, 0, 8.5);
  c.fill();
  c.strokeStyle = '#7a4a10';
  c.lineWidth = 1.4;
  c.stroke();
}

/** A quaver drawn plain (tinted by the view). Anchor at the head of the note. */
function quaver(c: Ctx): void {
  c.fillStyle = '#ffffff';
  c.strokeStyle = '#ffffff';
  ellipse(c, 0, 0, 5.4, 4, -0.4);
  c.fill();
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(4.6, -1.5);
  c.lineTo(4.6, -17);
  c.quadraticCurveTo(10, -13, 10, -7);
  c.stroke();
}

/** The six voice glyphs (so a song reads without colour too). */
export function drawGlyph(c: Ctx, k: number, r: number): void {
  c.beginPath();
  switch (k) {
    case 0: // ruby: circle
      c.arc(0, 0, r * 0.8, 0, TAU);
      break;
    case 1: // amber: triangle
      poly(c, [0, -r, r * 0.9, r * 0.65, -r * 0.9, r * 0.65]);
      break;
    case 2: // gold: sun (star)
      star(c, 0, 0, 8, r, r * 0.55);
      break;
    case 3: // emerald: diamond
      poly(c, [0, -r, r * 0.75, 0, 0, r, -r * 0.75, 0]);
      break;
    case 4: // sapphire: crescent
      c.arc(0, 0, r * 0.85, 0.6, TAU - 0.6);
      c.arc(r * 0.35, 0, r * 0.6, TAU - 1.0, 1.0, true);
      c.closePath();
      break;
    default: // violet: cross
      poly(c, [-r * 0.3, -r, r * 0.3, -r, r * 0.3, -r * 0.3, r, -r * 0.3, r, r * 0.3, r * 0.3, r * 0.3, r * 0.3, r, -r * 0.3, r, -r * 0.3, r * 0.3, -r, r * 0.3, -r, -r * 0.3, -r * 0.3, -r * 0.3]);
  }
}

function glyph(k: number) {
  return (c: Ctx): void => {
    drawGlyph(c, k, 15);
    c.fillStyle = '#ffffff';
    c.fill();
    c.strokeStyle = 'rgba(20,10,4,0.85)';
    c.lineWidth = 3;
    c.stroke();
  };
}

function trophy(c: Ctx): void {
  glow(c, 0, 0, 30, '#ffe7a0', 0.5);
  for (let i = 0; i < 5; i++) {
    const x = -16 + i * 8;
    const h = 18 + (i === 2 ? 12 : i % 2 ? 6 : 0);
    c.fillStyle = linear(c, x - 3, 0, x + 3, 0, [[0, GOLD_D], [0.5, GOLD_L], [1, GOLD_D]]);
    c.fillRect(x - 3, 12 - h, 6, h);
    c.strokeStyle = '#2a1606';
    c.lineWidth = 1;
    c.strokeRect(x - 3, 12 - h, 6, h);
  }
  c.save();
  c.translate(12, -10);
  c.scale(0.8, 0.8);
  quaver(c);
  c.restore();
  c.save();
  c.translate(-14, -14);
  c.scale(0.6, 0.6);
  quaver(c);
  c.restore();
}

/** A choir stall seat (for the rim). Anchor at the front edge. */
function stall(c: Ctx): void {
  c.fillStyle = linear(c, 0, -46, 0, 0, [[0, '#5a3620'], [1, WOOD_D]]);
  poly(c, [-26, 0, 26, 0, 24, -30, 14, -46, -14, -46, -24, -30]);
  c.fill();
  c.strokeStyle = withAlpha(GOLD, 0.8);
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = '#2a1608';
  roundRect(c, -18, -30, 36, 22, 4);
  c.fill();
  c.strokeStyle = withAlpha(GOLD, 0.5);
  c.lineWidth = 1;
  c.beginPath();
  c.arc(0, -36, 6, 0, TAU);
  c.stroke();
  // a candle on each stall
  c.fillStyle = IVORY;
  c.fillRect(-2, -58, 4, 12);
  glow(c, 0, -62, 10, '#ffcf70', 0.9);
  c.fillStyle = '#fff2c0';
  ellipse(c, 0, -61, 1.6, 3);
  c.fill();
}

export function canticleSprites(): Record<string, SpriteDef> {
  const s: Record<string, SpriteDef> = {
    canticle_pipe: { w: 20, h: 106, ax: 0.5, ay: 0.97, draw: pipe, flash: true },
    canticle_pipeglow: { w: 34, h: 124, ax: 0.5, ay: 0.92, draw: pipeGlow },
    canticle_body: { w: 200, h: 150, ax: 0.5, ay: 0.95, draw: body, flash: true, shadow: 92 },
    canticle_bellows: { w: 60, h: 34, ax: 0.5, ay: 0.95, draw: bellows, flash: true },
    canticle_head: { w: 64, h: 64, ax: 0.5, ay: 0.86, draw: head(false), flash: true },
    canticle_head_sing: { w: 64, h: 64, ax: 0.5, ay: 0.86, draw: head(true), flash: true },
    canticle_halo: { w: 100, h: 100, ax: 0.5, ay: 0.5, draw: halo },
    canticle_orb: { w: 44, h: 44, ax: 0.5, ay: 0.5, draw: orb },
    canticle_quaver: { w: 24, h: 30, ax: 0.35, ay: 0.75, draw: quaver },
    canticle_trophy: { w: 64, h: 64, ax: 0.5, ay: 0.5, draw: trophy },
    canticle_stall: { w: 56, h: 70, ax: 0.5, ay: 0.92, draw: stall },
  };
  for (let k = 0; k < 6; k++) s['canticle_glyph' + k] = { w: 36, h: 36, ax: 0.5, ay: 0.5, draw: glyph(k) };
  return s;
}

// ------------------------------------------------------------------ floor

/** The repeating stone outside the rotunda. */
export function canticleGroundTile(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#140d09';
  c.fillRect(0, 0, 256, 256);
  const rnd = seeded(77);
  // large flagstones
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const v = 14 + Math.floor(rnd() * 8);
      c.fillStyle = `rgb(${v + 10},${v + 4},${v})`;
      c.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
    }
  }
  c.strokeStyle = 'rgba(200,150,60,0.08)';
  c.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    c.beginPath();
    c.moveTo(i * 64, 0);
    c.lineTo(i * 64, 256);
    c.moveTo(0, i * 64);
    c.lineTo(256, i * 64);
    c.stroke();
  }
  return cv;
}

/** The whole rotunda floor, painted once at `px` pixels per world unit. Centre of the canvas = (0, 0). */
export function paintRotunda(px = 1): HTMLCanvasElement {
  const ext = R + 110;
  const size = Math.ceil(ext * 2 * px);
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  c.translate(size / 2, size / 2);
  c.scale(px, px);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const rnd = seeded(707);
  // outer ring of dark walnut (the stalls stand on it)
  circle(c, 0, 0, R + 100);
  c.fillStyle = radial(c, 0, 0, R, R + 100, [[0, '#2a1810'], [1, '#0e0806']]);
  c.fill();
  // marble floor
  circle(c, 0, 0, R + 18);
  c.fillStyle = radial(c, 0, 0, 0, R + 18, [[0, '#3a3028'], [0.8, '#272019'], [1, '#1a1410']]);
  c.fill();
  // six sectors of stained-glass mosaic, deep and quiet until they sing
  for (let k = 0; k < 6; k++) {
    const v = VOICES[k];
    const a = secAngle(k);
    c.save();
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, R + 10, a - Math.PI / 6, a + Math.PI / 6);
    c.closePath();
    c.clip();
    c.fillStyle = radial(c, 0, 0, 40, R, [[0, withAlpha(v.deep, 0.55)], [1, withAlpha(v.deep, 0.95)]]);
    c.fill();
    // tesserae
    for (let i = 0; i < 520; i++) {
      const rr = 40 + Math.sqrt(rnd()) * (R - 30);
      const aa = a + (rnd() - 0.5) * (Math.PI / 3);
      const x = Math.cos(aa) * rr;
      const y = Math.sin(aa) * rr;
      c.fillStyle = withAlpha(rnd() < 0.5 ? v.color : v.deep, 0.12 + rnd() * 0.16);
      c.fillRect(x - 4, y - 4, 7 + rnd() * 3, 7 + rnd() * 3);
    }
    // a big quiet glyph near the rim
    c.save();
    const gx = Math.cos(a) * R * 0.72;
    const gy = Math.sin(a) * R * 0.72;
    c.translate(gx, gy);
    drawGlyph(c, k, 34);
    c.fillStyle = withAlpha(v.color, 0.22);
    c.fill();
    c.strokeStyle = withAlpha(GOLD, 0.35);
    c.lineWidth = 3;
    c.stroke();
    c.restore();
    // concentric lead rings
    c.strokeStyle = 'rgba(10,6,4,0.55)';
    c.lineWidth = 3;
    for (const rr of [R * 0.33, R * 0.62]) {
      circle(c, 0, 0, rr);
      c.stroke();
    }
    c.restore();
  }
  // gold lead lines between sectors
  for (let k = 0; k < 6; k++) {
    const a = secAngle(k) - Math.PI / 6;
    c.strokeStyle = '#120a05';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a) * (R + 10), Math.sin(a) * (R + 10));
    c.stroke();
    c.strokeStyle = GOLD;
    c.lineWidth = 3.5;
    c.stroke();
  }
  // gold rings
  for (const [rr, w] of [[R + 12, 7], [R * 0.33, 2.5], [R * 0.62, 2.5]] as [number, number][]) {
    circle(c, 0, 0, rr);
    c.strokeStyle = w > 5 ? GOLD : withAlpha(GOLD, 0.55);
    c.lineWidth = w;
    c.stroke();
  }
  // centre rose
  circle(c, 0, 0, 46);
  c.fillStyle = '#1a120c';
  c.fill();
  c.save();
  c.scale(2.6, 2.6);
  rose(c, 0, 0, 0);
  c.restore();
  // choir stalls painted on the walnut ring (the view adds candles on top)
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    if (Math.abs(a - Math.PI * 1.5) < 0.42) continue; // the organ loft
    c.save();
    c.translate(Math.cos(a) * (R + 56), Math.sin(a) * (R + 56));
    c.rotate(a + Math.PI / 2);
    c.fillStyle = '#3a2416';
    roundRect(c, -22, -26, 44, 36, 6);
    c.fill();
    c.strokeStyle = withAlpha(GOLD, 0.55);
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#1a0e08';
    roundRect(c, -15, -18, 30, 18, 4);
    c.fill();
    c.restore();
  }
  // organ loft at the north
  c.fillStyle = linear(c, 0, -R - 100, 0, -R + 30, [[0, '#0e0806'], [1, '#3a2416']]);
  poly(c, [-170, -R - 100, 170, -R - 100, 120, -R + 26, -120, -R + 26]);
  c.fill();
  c.strokeStyle = GOLD;
  c.lineWidth = 3;
  c.stroke();
  return cv;
}

/** Points of a row (band across the hall) clipped to the floor circle. */
export function rowPoly(k: number, ux: number, uy: number, rad = R + 10): number[] {
  const lo = k === 0 ? -1e9 : -R + k * ROW_W;
  const hi = k === 5 ? 1e9 : -R + (k + 1) * ROW_W;
  const pts: number[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU;
    let x = Math.cos(a) * rad;
    let y = Math.sin(a) * rad;
    const s = x * ux + y * uy;
    const cl = Math.max(lo, Math.min(hi, s));
    x -= (s - cl) * ux;
    y -= (s - cl) * uy;
    pts.push(x, y);
  }
  return pts;
}

/** Points of a sector wedge. */
export function sectorPoly(k: number, rad = R + 10): number[] {
  const a = secAngle(k);
  const pts = [0, 0];
  for (let i = 0; i <= 16; i++) {
    const t = a - Math.PI / 6 + (i / 16) * (Math.PI / 3);
    pts.push(Math.cos(t) * rad, Math.sin(t) * rad);
  }
  return pts;
}

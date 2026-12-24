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

const OUT = '#241206';

/** Lengths of the six ranks of wing pipes: the lowest voice has the longest pipe. */
export const PIPE_LEN = [186, 172, 152, 130, 108, 88] as const;

/** One gilded pipe from its foot (0, 0) up to -h, with a mouth and a rim. */
function pipeShape(c: Ctx, w: number, h: number, band?: string): void {
  c.fillStyle = linear(c, -w / 2, 0, w / 2, 0, [[0, GOLD_D], [0.35, GOLD_L], [0.55, GOLD], [1, '#5a3a10']]);
  poly(c, [-w * 0.16, 0, w * 0.16, 0, w / 2, -w, -w / 2, -w]);
  c.fill();
  c.fillStyle = linear(c, -w / 2, 0, w / 2, 0, [[0, '#6a4412'], [0.22, GOLD], [0.4, GOLD_L], [0.62, GOLD], [1, '#5a3a10']]);
  c.fillRect(-w / 2, -h, w, h - w);
  // the enamel band of its voice
  if (band) {
    c.fillStyle = linear(c, -w / 2, 0, w / 2, 0, [[0, withAlpha(band, 0.75)], [0.4, band], [1, withAlpha(band, 0.6)]]);
    c.fillRect(-w / 2, -h + w * 0.55, w, w * 1.15);
  }
  // mouth
  c.fillStyle = WOOD_D;
  poly(c, [-w * 0.34, -w * 1.5, w * 0.34, -w * 1.5, w * 0.24, -w * 2.2, -w * 0.24, -w * 2.2]);
  c.fill();
  c.strokeStyle = GOLD_L;
  c.lineWidth = Math.max(0.7, w * 0.07);
  c.beginPath();
  c.moveTo(-w * 0.32, -w * 2.2);
  c.quadraticCurveTo(0, -w * 2.75, w * 0.32, -w * 2.2);
  c.stroke();
  // outline and rim
  c.strokeStyle = OUT;
  c.lineWidth = Math.max(1, w * 0.12);
  c.beginPath();
  c.moveTo(-w * 0.16, 0);
  c.lineTo(-w / 2, -w);
  c.lineTo(-w / 2, -h);
  c.lineTo(w / 2, -h);
  c.lineTo(w / 2, -w);
  c.lineTo(w * 0.16, 0);
  c.closePath();
  c.stroke();
  c.fillStyle = GOLD_L;
  c.fillRect(-w / 2 - 1, -h - 1.5, w + 2, 3);
}

/** A wing pipe of voice k, with its glyph in the band. */
function pipe(k: number) {
  return (c: Ctx): void => {
    const h = PIPE_LEN[k];
    pipeShape(c, 17, h, VOICES[k].color);
    c.save();
    c.translate(0, -h + 19);
    drawGlyph(c, k, 6);
    c.fillStyle = OUT;
    c.fill();
    c.restore();
  };
}

/** The light inside a pipe when it sounds (white, tinted by the view, drawn additive). */
function pipeGlow(c: Ctx): void {
  const g = linear(c, 0, -100, 0, 0, [[0, 'rgba(255,255,255,0)'], [0.12, 'rgba(255,255,255,0.85)'], [0.7, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]);
  c.fillStyle = g;
  c.fillRect(-8, -104, 16, 104);
  glow(c, 0, -96, 16, '#ffffff', 0.9);
}

/** A shaft of light in the shape of a pipe: what bursts from the floor (white, tinted, additive). */
function beam(c: Ctx): void {
  c.fillStyle = linear(c, -13, 0, 13, 0, [[0, 'rgba(255,255,255,0)'], [0.2, 'rgba(255,255,255,0.55)'], [0.5, 'rgba(255,255,255,1)'], [0.8, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);
  c.fillRect(-13, -150, 26, 150);
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = linear(c, 0, -150, 0, 0, [[0, 'rgba(0,0,0,0)'], [0.35, 'rgba(0,0,0,0.75)'], [1, 'rgba(0,0,0,1)']]);
  c.fillRect(-14, -151, 28, 152);
  c.globalCompositeOperation = 'source-over';
}

// ------------------------------------------------------------------ body

/** The niche the saint stands in: a gothic organ case, hollow and dark, so its gold reads against it. */
function niche(c: Ctx): void {
  const arch = (w: number, top: number, base: number) => {
    c.beginPath();
    c.moveTo(-w, base);
    c.lineTo(-w, top + w * 1.15);
    c.quadraticCurveTo(-w * 0.9, top + w * 0.3, 0, top);
    c.quadraticCurveTo(w * 0.9, top + w * 0.3, w, top + w * 1.15);
    c.lineTo(w, base);
    c.closePath();
  };
  // side towers with their own dead pipes
  for (const s of [-1, 1]) {
    c.save();
    c.translate(s * 118, 0);
    c.fillStyle = linear(c, -30, 0, 30, 0, [[0, '#4a2c1a'], [0.5, '#5e3a22'], [1, '#2a180e']]);
    poly(c, [-30, 0, 30, 0, 28, -136, 0, -186, -28, -136]);
    c.fill();
    c.strokeStyle = GOLD;
    c.lineWidth = 2.6;
    c.stroke();
    c.fillStyle = '#130a06';
    poly(c, [-20, -14, 20, -14, 20, -128, 0, -158, -20, -128]);
    c.fill();
    for (let i = -1; i <= 1; i++) {
      c.save();
      c.translate(i * 12.5, -16);
      c.globalAlpha = 0.72;
      pipeShape(c, 10, i ? 96 : 122);
      c.restore();
    }
    c.fillStyle = GOLD_L;
    circle(c, 0, -190, 4.5);
    c.fill();
    c.restore();
  }
  // the arch
  arch(92, -330, 0);
  c.fillStyle = linear(c, 0, -330, 0, 0, [[0, '#5e3a22'], [1, '#2a180e']]);
  c.fill();
  c.strokeStyle = GOLD;
  c.lineWidth = 3;
  c.stroke();
  arch(76, -304, 0);
  c.fillStyle = linear(c, 0, -304, 0, 0, [[0, '#05030a'], [0.6, '#0c0710'], [1, '#1a0f0c']]);
  c.fill();
  c.strokeStyle = withAlpha(GOLD, 0.6);
  c.lineWidth = 1.6;
  c.stroke();
  // finial
  c.fillStyle = GOLD_L;
  star(c, 0, -336, 6, 11, 5);
  c.fill();
  // steps
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ['#2e1c12', '#3d2617', '#4e321e'][i];
    roundRect(c, -158 - i * 7, -10 + i * 7, 316 + i * 14, 9, 3);
    c.fill();
    c.strokeStyle = withAlpha(GOLD, 0.5);
    c.lineWidth = 1;
    c.stroke();
  }
}

/** One side of the saint's robe, drawn aside like a curtain. */
function curtain(c: Ctx, s: number): void {
  const shape = () => {
    c.beginPath();
    c.moveTo(s * 8, -204);
    c.bezierCurveTo(s * 28, -204, s * 44, -196, s * 45, -182);
    c.bezierCurveTo(s * 42, -150, s * 34, -128, s * 36, -108);
    c.bezierCurveTo(s * 44, -66, s * 62, -30, s * 80, -2);
    c.quadraticCurveTo(s * 56, 9, s * 30, 5);
    c.bezierCurveTo(s * 38, -30, s * 30, -74, s * 21, -108);
    c.bezierCurveTo(s * 24, -140, s * 27, -170, s * 8, -204);
    c.closePath();
  };
  shape();
  c.fillStyle = linear(c, s * 14, 0, s * 78, 0, [[0, '#fffaf0'], [0.45, IVORY], [1, '#ab966c']]);
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = withAlpha('#94794c', 0.6);
  c.lineWidth = 2;
  for (const [x0, x1] of [[26, 40], [30, 52], [34, 66]] as [number, number][]) {
    c.beginPath();
    c.moveTo(s * x0, -110);
    c.quadraticCurveTo(s * (x0 + 3), -50, s * x1, 4);
    c.stroke();
  }
  // neumes embroidered above the hem
  c.fillStyle = GOLD_D;
  for (let i = 0; i < 5; i++) {
    const x = 36 + i * 8.5;
    c.save();
    c.translate(s * x, -15 - ((i * 5) % 9));
    c.rotate(Math.PI / 4);
    c.fillRect(-2.2, -2.2, 4.4, 4.4);
    c.restore();
  }
  c.strokeStyle = GOLD;
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(s * 80, -4);
  c.quadraticCurveTo(s * 56, 7, s * 30, 3);
  c.stroke();
  c.restore();
  // the gold border along the opening
  c.strokeStyle = GOLD;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(s * 8, -204);
  c.bezierCurveTo(s * 27, -170, s * 24, -140, s * 21, -108);
  c.bezierCurveTo(s * 30, -74, s * 38, -30, s * 30, 5);
  c.stroke();
  shape();
  c.strokeStyle = OUT;
  c.lineWidth = 2.4;
  c.stroke();
}

/**
 * The saint's body: an ivory robe drawn aside, and inside it, instead of ribs
 * and legs, two ranks of organ pipes with a keyboard for a belt. Anchor at
 * the feet.
 */
function body(c: Ctx): void {
  // the hollow
  c.beginPath();
  c.moveTo(-12, -200);
  c.quadraticCurveTo(-44, -140, -24, -108);
  c.quadraticCurveTo(-52, -40, -38, 2);
  c.quadraticCurveTo(0, 8, 38, 2);
  c.quadraticCurveTo(52, -40, 24, -108);
  c.quadraticCurveTo(44, -140, 12, -200);
  c.closePath();
  c.fillStyle = linear(c, 0, -200, 0, 0, [[0, '#2a140a'], [1, '#120806']]);
  c.fill();
  glow(c, 0, -140, 34, '#ffb347', 0.5);
  glow(c, 0, -46, 42, '#ffb347', 0.35);
  // ribs: six slender pipes under an arch, one for each voice
  VOICES.forEach((v, i) => {
    const x = -17.5 + i * 7;
    c.save();
    c.translate(x, -110);
    pipeShape(c, 6.2, 74 - Math.abs(i - 2.5) * 13, v.color);
    c.restore();
  });
  // the skirt of long pipes
  for (let i = -3; i <= 3; i++) {
    c.save();
    c.translate(i * 9.6, 2 - Math.abs(i));
    pipeShape(c, 9.2, 98 - Math.abs(i) * 7);
    c.restore();
  }
  curtain(c, -1);
  curtain(c, 1);
  // shoulder plates
  for (const s of [-1, 1]) {
    c.fillStyle = linear(c, s * 16, -204, s * 48, -176, [[0, GOLD_L], [1, GOLD_D]]);
    c.beginPath();
    c.moveTo(s * 12, -203);
    c.quadraticCurveTo(s * 44, -206, s * 51, -178);
    c.quadraticCurveTo(s * 36, -186, s * 20, -184);
    c.closePath();
    c.fill();
    c.strokeStyle = OUT;
    c.lineWidth = 1.8;
    c.stroke();
  }
  // collar
  c.fillStyle = linear(c, -16, 0, 16, 0, [[0, GOLD_D], [0.45, GOLD_L], [1, GOLD_D]]);
  poly(c, [-17, -205, 17, -205, 11, -190, 0, -185, -11, -190]);
  c.fill();
  c.strokeStyle = OUT;
  c.lineWidth = 1.6;
  c.stroke();
  // the manual: two rows of keys worn as a belt
  c.fillStyle = 'rgba(10,4,2,0.55)';
  roundRect(c, -52, -99, 104, 10, 4);
  c.fill();
  c.fillStyle = linear(c, 0, -122, 0, -96, [[0, '#6e4527'], [1, '#331c0f']]);
  roundRect(c, -54, -122, 108, 26, 5);
  c.fill();
  c.strokeStyle = GOLD;
  c.lineWidth = 2.2;
  c.stroke();
  for (let r = 0; r < 2; r++) {
    const y = -118 + r * 10.5;
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 2 ? '#fff8e8' : '#efe0c0';
      c.fillRect(-48 + i * 6, y, 5.4, 8.6);
      if (i % 7 !== 2 && i % 7 !== 6) {
        c.fillStyle = '#20100a';
        c.fillRect(-48 + i * 6 + 3.8, y, 3.2, 5);
      }
    }
  }
}

/** A long sleeve and a longer ivory hand, hanging from the shoulder (anchor). */
function arm(c: Ctx): void {
  // hand first, the cuff covers the wrist
  c.fillStyle = linear(c, -6, 0, 6, 0, [[0, '#d9bf96'], [0.5, '#fff3dc'], [1, '#d9bf96']]);
  c.strokeStyle = '#6a4a2c';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(-4, 44);
  c.lineTo(-6.5, 58);
  c.lineTo(-7, 74);
  c.lineTo(-4.6, 75);
  c.lineTo(-3.6, 63);
  c.lineTo(-2.4, 81);
  c.lineTo(0.2, 81);
  c.lineTo(0.8, 63);
  c.lineTo(3, 78);
  c.lineTo(5.4, 77);
  c.lineTo(4.8, 60);
  c.lineTo(9.4, 66);
  c.lineTo(10.4, 63);
  c.lineTo(5, 44);
  c.closePath();
  c.fill();
  c.stroke();
  const sleeve = () => {
    c.beginPath();
    c.moveTo(-8, -4);
    c.quadraticCurveTo(-11, 24, -15, 50);
    c.quadraticCurveTo(0, 57, 15, 50);
    c.quadraticCurveTo(11, 24, 8, -4);
    c.closePath();
  };
  sleeve();
  c.fillStyle = linear(c, -14, 0, 14, 0, [[0, '#b9a57c'], [0.45, '#fffaf0'], [1, '#c3ae82']]);
  c.fill();
  c.strokeStyle = GOLD;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-14, 47);
  c.quadraticCurveTo(0, 54, 14, 47);
  c.stroke();
  sleeve();
  c.strokeStyle = OUT;
  c.lineWidth = 2;
  c.stroke();
}

/** A pipe worn as a leg, hanging from the hip (anchor). It walks on these. */
function leg(c: Ctx): void {
  c.save();
  c.translate(0, 58);
  pipeShape(c, 13, 62);
  c.restore();
  c.fillStyle = GOLD_L;
  ellipse(c, 0, 58, 6, 2.6);
  c.fill();
  c.strokeStyle = OUT;
  c.lineWidth = 1.2;
  c.stroke();
}

/** The rose window as a halo: dark panes waiting for light (the view lights them). */
function halo(c: Ctx): void {
  circle(c, 0, 0, 67);
  c.fillStyle = '#0d0710';
  c.fill();
  circle(c, 0, 0, 67);
  c.strokeStyle = OUT;
  c.lineWidth = 9;
  c.stroke();
  c.strokeStyle = linear(c, -60, -60, 60, 60, [[0, GOLD_L], [0.5, GOLD], [1, GOLD_D]]);
  c.lineWidth = 6;
  c.stroke();
  // tracery beads
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    c.fillStyle = i % 4 ? GOLD_D : '#fff6d6';
    circle(c, Math.cos(a) * 67, Math.sin(a) * 67, i % 4 ? 1.4 : 2.2);
    c.fill();
  }
}

/** Rays behind the halo. They turn forward for a song, backward for a reprise. */
function rays(c: Ctx): void {
  for (let i = 0; i < 24; i++) {
    c.save();
    c.rotate((i / 24) * TAU);
    const L = i % 2 ? 84 : 98;
    c.fillStyle = linear(c, 0, -64, 0, -L, [[0, GOLD], [1, GOLD_L]]);
    // bent like the teeth of a wheel, so the turning reads
    c.beginPath();
    c.moveTo(-4.5, -66);
    c.quadraticCurveTo(0, -L * 0.88, 9, -L);
    c.quadraticCurveTo(6, -L * 0.84, 4.5, -66);
    c.closePath();
    c.fill();
    c.strokeStyle = OUT;
    c.lineWidth = 1;
    c.stroke();
    c.restore();
  }
}

/** A leather bellows, anchored at its hinge (scaled vertically to breathe). */
function bellows(c: Ctx): void {
  c.fillStyle = linear(c, 0, -46, 0, 0, [[0, '#8a5230'], [1, '#3a2010']]);
  poly(c, [-20, 0, 20, 0, 27, -46, -27, -46]);
  c.fill();
  c.strokeStyle = withAlpha('#1a0c04', 0.85);
  c.lineWidth = 1.6;
  for (let i = 1; i < 6; i++) {
    const y = -i * 7.6;
    c.beginPath();
    c.moveTo(-20 - i * 1.1, y);
    c.lineTo(20 + i * 1.1, y);
    c.stroke();
  }
  poly(c, [-20, 0, 20, 0, 27, -46, -27, -46]);
  c.strokeStyle = OUT;
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = GOLD;
  c.fillRect(-29, -50, 58, 5);
  c.fillRect(-22, -2, 44, 4);
}

/** The veiled head under a mitre of small pipes. `sing` opens the mouth into an O. Anchor at the chin. */
function head(sing: boolean) {
  return (c: Ctx): void => {
    // mitre of five pipes
    [-2, 2, -1, 1, 0].forEach((i) => {
      c.save();
      c.translate(i * 8.2, -50 + Math.abs(i) * 4);
      c.rotate(i * 0.13);
      pipeShape(c, 8, 40 - Math.abs(i) * 8);
      c.restore();
    });
    // veil
    const veil = () => {
      c.beginPath();
      c.moveTo(-27, 12);
      c.bezierCurveTo(-33, -18, -27, -56, 0, -60);
      c.bezierCurveTo(27, -56, 33, -18, 27, 12);
      c.quadraticCurveTo(14, 4, 0, 6);
      c.quadraticCurveTo(-14, 4, -27, 12);
      c.closePath();
    };
    veil();
    c.fillStyle = linear(c, -28, 0, 28, 0, [[0, '#cdbb92'], [0.5, '#fbf4e2'], [1, '#ab966c']]);
    c.fill();
    c.strokeStyle = OUT;
    c.lineWidth = 2.2;
    c.stroke();
    // shadow of the veil on the face
    c.fillStyle = '#4a2c18';
    ellipse(c, 0, -24, 17.5, 25);
    c.fill();
    // porcelain mask, long and still
    c.fillStyle = radial(c, -4, -30, 3, 28, [[0, '#fffdf6'], [0.7, '#f6e6c8'], [1, '#d6b98c']]);
    ellipse(c, 0, -23, 15, 23.5);
    c.fill();
    c.strokeStyle = '#7a5836';
    c.lineWidth = 1.2;
    c.stroke();
    // gold circlet
    c.strokeStyle = GOLD;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-21, -42);
    c.quadraticCurveTo(0, -54, 21, -42);
    c.stroke();
    c.fillStyle = '#ff4a5c';
    circle(c, 0, -48, 3);
    c.fill();
    // brows, nose
    c.strokeStyle = '#a37a4c';
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(-1, -32);
    c.lineTo(-2, -21);
    c.lineTo(1.5, -20);
    c.stroke();
    // eyes
    c.strokeStyle = '#2a160a';
    c.lineWidth = 2.1;
    for (const s of [-1, 1]) {
      c.beginPath();
      if (sing) c.arc(s * 6.6, -27, 3.6, Math.PI * 1.1, Math.PI * 1.9);
      else c.arc(s * 6.6, -30, 3.8, Math.PI * 0.12, Math.PI * 0.88);
      c.stroke();
    }
    // the mouth is a pipe's mouth
    if (sing) {
      c.fillStyle = '#2a0c06';
      ellipse(c, 0, -10.5, 4.6, 7);
      c.fill();
      c.fillStyle = '#ffc65a';
      ellipse(c, 0, -8.4, 2.6, 3.6);
      c.fill();
    } else {
      c.lineWidth = 1.7;
      c.beginPath();
      c.moveTo(-4, -10.5);
      c.quadraticCurveTo(0, -9, 4, -10.5);
      c.stroke();
    }
    // gold tear tracks (it has sung for a very long time)
    c.strokeStyle = '#d99a2a';
    c.lineWidth = 1.7;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 6.8, -24);
      c.quadraticCurveTo(s * 9, -16, s * 7.4, -7);
      c.stroke();
    }
  };
}

/** The portrait: the saint singing under its window, pipes spread like wings. */
function portrait(c: Ctx): void {
  c.save();
  c.translate(0, 62);
  glow(c, 0, -64, 78, '#ffcf70', 0.5);
  for (let k = 0; k < 6; k++) {
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * (18 + k * 5), -22 + k * 5);
      c.rotate(s * (0.42 + k * 0.23));
      c.scale(0.47, 0.52);
      pipe(k)(c);
      c.restore();
    }
  }
  c.save();
  c.translate(0, -62);
  c.scale(0.72, 0.72);
  halo(c);
  VOICES.forEach((v, i) => {
    const a = secAngle(i);
    c.fillStyle = withAlpha(v.color, 0.9);
    c.beginPath();
    c.arc(0, 0, 62, a - Math.PI / 6 + 0.04, a + Math.PI / 6 - 0.04);
    c.lineTo(0, 0);
    c.closePath();
    c.fill();
    c.save();
    c.translate(Math.cos(a) * 49, Math.sin(a) * 49);
    drawGlyph(c, i, 8);
    c.fillStyle = OUT;
    c.fill();
    c.restore();
  });
  c.restore();
  c.save();
  c.translate(0, 124);
  c.scale(0.86, 0.86);
  body(c);
  c.restore();
  c.translate(0, -42);
  head(true)(c);
  c.restore();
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

// ------------------------------------------------------------------ the hymn board

/** The board under the boss bar: a stave that says how the song will play. */
function board(c: Ctx): void {
  c.fillStyle = 'rgba(16,8,6,0.86)';
  roundRect(c, -112, -19, 224, 38, 9);
  c.fill();
  c.strokeStyle = GOLD;
  c.lineWidth = 1.8;
  c.stroke();
  c.strokeStyle = withAlpha(GOLD_L, 0.28);
  c.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    c.beginPath();
    c.moveTo(-102, i * 6);
    c.lineTo(102, i * 6);
    c.stroke();
  }
}

/** A word on the board's tab. */
function label(text: string, ink: string) {
  return (c: Ctx): void => {
    c.font = "700 17px 'Grenze Gotisch', Georgia, serif";
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const w = c.measureText(text).width / 2 + 11;
    c.fillStyle = 'rgba(16,8,6,0.95)';
    roundRect(c, -w, -11, w * 2, 21, 8);
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = ink;
    c.fillText(text, 0, 0.5);
  };
}

/** The fermata, the sign for "hold this note" (white, tinted). Anchor at its centre. */
function fermata(c: Ctx): void {
  const mark = () => {
    c.beginPath();
    c.arc(0, 8, 17, Math.PI, 0);
    c.stroke();
    circle(c, 0, 5, 1.6);
    c.stroke();
  };
  c.strokeStyle = 'rgba(24,8,4,0.9)';
  c.lineWidth = 9;
  mark();
  c.strokeStyle = '#ffffff';
  c.lineWidth = 4.6;
  mark();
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
    canticle_portrait: { w: 150, h: 150, ax: 0.5, ay: 0.5, draw: portrait },
    canticle_niche: { w: 344, h: 366, ax: 0.5, ay: 0.955, draw: niche },
    canticle_body: { w: 172, h: 224, ax: 0.5, ay: 0.945, draw: body, flash: true },
    canticle_arm: { w: 44, h: 92, ax: 0.5, ay: 0.07, draw: arm },
    canticle_leg: { w: 22, h: 72, ax: 0.5, ay: 0.09, draw: leg },
    canticle_bellows: { w: 66, h: 60, ax: 0.5, ay: 0.92, draw: bellows },
    canticle_head: { w: 80, h: 114, ax: 0.5, ay: 0.87, draw: head(false) },
    canticle_head_sing: { w: 80, h: 114, ax: 0.5, ay: 0.87, draw: head(true) },
    canticle_halo: { w: 146, h: 146, ax: 0.5, ay: 0.5, draw: halo },
    canticle_rays: { w: 204, h: 204, ax: 0.5, ay: 0.5, draw: rays },
    canticle_shadow: { w: 220, h: 100, ax: 0.5, ay: 0.5, draw: () => undefined, shadow: 104 },
    canticle_pipeglow: { w: 34, h: 124, ax: 0.5, ay: 0.95, draw: pipeGlow },
    canticle_beam: { w: 28, h: 152, ax: 0.5, ay: 1, draw: beam },
    canticle_orb: { w: 44, h: 44, ax: 0.5, ay: 0.5, draw: orb },
    canticle_quaver: { w: 24, h: 30, ax: 0.35, ay: 0.75, draw: quaver },
    canticle_trophy: { w: 64, h: 64, ax: 0.5, ay: 0.5, draw: trophy },
    canticle_stall: { w: 56, h: 74, ax: 0.5, ay: 0.95, draw: stall },
    canticle_board: { w: 228, h: 42, ax: 0.5, ay: 0.5, draw: board },
    canticle_lab_fwd: { w: 120, h: 26, ax: 0.5, ay: 0.5, draw: label('In order', '#ffe08a') },
    canticle_lab_rev: { w: 120, h: 26, ax: 0.5, ay: 0.5, draw: label('Reversed', '#cbb8ff') },
    canticle_lab_all: { w: 120, h: 26, ax: 0.5, ay: 0.5, draw: label('Together', '#ff9a6a') },
    canticle_fermata: { w: 48, h: 36, ax: 0.5, ay: 0.5, draw: fermata },
  };
  for (let k = 0; k < 6; k++) {
    s['canticle_glyph' + k] = { w: 36, h: 36, ax: 0.5, ay: 0.5, draw: glyph(k) };
    s['canticle_pipe' + k] = { w: 24, h: PIPE_LEN[k] + 6, ax: 0.5, ay: (PIPE_LEN[k] + 4) / (PIPE_LEN[k] + 6), draw: pipe(k) };
  }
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
    c.fillStyle = radial(c, 0, 0, 40, R, [[0, withAlpha(v.deep, 0.4)], [1, withAlpha(v.deep, 0.72)]]);
    c.fill();
    // the mosaic, laid in courses round the centre
    for (let r = 48; r < R + 8; r += 15) {
      const n = Math.max(2, Math.round(((Math.PI / 3) * r) / 17));
      const da = Math.PI / 3 / n;
      for (let i = 0; i < n; i++) {
        const a0 = a - Math.PI / 6 + i * da + 1 / r;
        const a1 = a0 + da - 2 / r;
        const q = rnd();
        c.fillStyle = q < 0.12 ? withAlpha(v.color, 0.1 + rnd() * 0.1) : q < 0.62 ? withAlpha('#000000', rnd() * 0.3) : withAlpha(v.color, rnd() * 0.07);
        poly(c, [Math.cos(a0) * r, Math.sin(a0) * r, Math.cos(a0) * (r + 13), Math.sin(a0) * (r + 13), Math.cos(a1) * (r + 13), Math.sin(a1) * (r + 13), Math.cos(a1) * r, Math.sin(a1) * r]);
        c.fill();
      }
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
  // the southern stalls, seen from above (the view stands the others up round the rim)
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    if (Math.sin(a) < 0.6) continue;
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

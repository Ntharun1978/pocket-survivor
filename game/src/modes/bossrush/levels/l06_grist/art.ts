// Grist, the Ash-Miller, and his mill: everything drawn with Canvas2D.
//
// Grist is a rig of parts (body with the sack hood, two arms with huge hands,
// two legs, the iron lever, the flour sack) so the view can animate him by
// moving the parts. The millstone is not in the atlas: it is two big canvases
// (the outer ring and the inner disc) that the view turns every frame.
import type { SpriteDef } from '../../../../art/atlas';
import { circle, ellipse, glow, linear, poly, radial, roundRect, seeded, TAU, withAlpha, type Ctx } from '../../../../art/draw';
import { G, grooveAngles } from './sim';

/** The Ash-Miller's palette: charcoal, ash, warm stone, burlap, ember. */
export const GP = {
  char0: '#140f0d',
  char1: '#211915',
  char2: '#2e241f',
  ash0: '#4a423c',
  ash1: '#6b625a',
  ash2: '#8e857b',
  ash3: '#b4aa9e',
  ash4: '#d9d1c4',
  flour: '#efe6d6',
  stone0: '#4b3f37',
  stone1: '#65574c',
  stone2: '#7f6f62',
  stone3: '#9c8b7b',
  stone4: '#b9a896',
  burlap0: '#5d4630',
  burlap1: '#8a6c47',
  burlap2: '#b08e5f',
  burlap3: '#cdb083',
  wood0: '#2c1d12',
  wood1: '#4a3220',
  wood2: '#6d4c30',
  wood3: '#8f6a44',
  iron0: '#1d1c1d',
  iron1: '#3a383a',
  iron2: '#5f5c5e',
  iron3: '#9a9597',
  rust: '#8a4a2a',
  ember0: '#7a2410',
  ember1: '#c8461a',
  ember2: '#ff7a2a',
  ember3: '#ffb35c',
  ember4: '#ffe2a8',
  chalk: '#ece4d2',
};

const OUT = GP.char0;

function stroke(c: Ctx, w = 3, col = OUT): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}

/** Ash specks dusted over a shape (call with a clip set). */
function dust(c: Ctx, seed: number, x: number, y: number, w: number, h: number, n: number, col: string, a: number, rMax = 1.6): void {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    c.fillStyle = withAlpha(col, a * (0.4 + r() * 0.6));
    circle(c, x + r() * w, y + r() * h, 0.4 + r() * rMax);
    c.fill();
  }
}

/** A thin glowing crack. */
function emberCrack(c: Ctx, pts: number[], w = 1.6): void {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.lineWidth = w + 2.2;
  c.strokeStyle = withAlpha(GP.ember1, 0.55);
  c.stroke();
  c.lineWidth = w;
  c.strokeStyle = GP.ember3;
  c.stroke();
}

// ------------------------------------------------------------------ Grist

/** Torso, apron and the flour-sack hood. Anchor: between the hips. Faces right. */
function body(c: Ctx): void {
  // the hunched back and the great shoulders
  c.beginPath();
  c.moveTo(-32, 2);
  c.bezierCurveTo(-52, -20, -64, -52, -60, -78);
  c.bezierCurveTo(-58, -100, -36, -114, -8, -112);
  c.bezierCurveTo(22, -112, 50, -100, 60, -80);
  c.bezierCurveTo(66, -62, 56, -30, 40, 2);
  c.closePath();
  c.fillStyle = linear(c, -60, -110, 60, 0, [
    [0, GP.ash2],
    [0.45, GP.ash1],
    [1, GP.ash0],
  ]);
  c.fill();
  stroke(c, 4);
  c.save();
  c.clip();
  // shade the back, light from the ember below-front
  c.fillStyle = withAlpha(GP.char1, 0.45);
  ellipse(c, -50, -40, 30, 70);
  c.fill();
  c.fillStyle = withAlpha(GP.ember2, 0.16);
  ellipse(c, 50, -10, 26, 40);
  c.fill();
  // coarse shirt seams / folds
  c.strokeStyle = withAlpha(GP.char1, 0.5);
  c.lineWidth = 2;
  for (const [x0, y0, x1, y1] of [
    [-44, -70, -30, -20],
    [-30, -96, -20, -60],
    [40, -86, 30, -50],
  ]) {
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo((x0 + x1) / 2 + 6, (y0 + y1) / 2, x1, y1);
    c.stroke();
  }
  dust(c, 11, -64, -116, 128, 50, 70, GP.flour, 0.5, 1.8);
  c.restore();

  // the apron: flour-white canvas, stained with ash
  c.beginPath();
  c.moveTo(-24, -66);
  c.lineTo(34, -70);
  c.bezierCurveTo(44, -40, 46, -12, 42, 6);
  c.lineTo(-30, 8);
  c.bezierCurveTo(-32, -20, -30, -44, -24, -66);
  c.closePath();
  c.fillStyle = linear(c, 0, -70, 0, 8, [
    [0, GP.ash4],
    [1, GP.ash3],
  ]);
  c.fill();
  stroke(c, 3);
  c.save();
  c.clip();
  c.fillStyle = withAlpha(GP.ash1, 0.35);
  ellipse(c, -8, -8, 22, 12, 0.3);
  c.fill();
  ellipse(c, 24, -40, 10, 16, -0.4);
  c.fill();
  // handprints of ash
  c.fillStyle = withAlpha(GP.char2, 0.35);
  ellipse(c, 18, -16, 9, 7, 0.4);
  c.fill();
  for (let i = 0; i < 4; i++) {
    ellipse(c, 12 + i * 5, -26 + i * 0.5, 2, 5, 0.2);
    c.fill();
  }
  // pocket
  c.strokeStyle = withAlpha(GP.ash1, 0.8);
  c.lineWidth = 2;
  roundRect(c, -18, -30, 24, 18, 3);
  c.stroke();
  dust(c, 12, -30, -70, 76, 80, 50, GP.flour, 0.8, 1.4);
  c.restore();
  // apron straps and the rope belt
  c.strokeStyle = GP.burlap0;
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(-22, -64);
  c.lineTo(-40, -92);
  c.moveTo(32, -68);
  c.lineTo(40, -94);
  c.stroke();
  c.beginPath();
  c.moveTo(-38, -16);
  c.quadraticCurveTo(4, -6, 48, -18);
  c.lineWidth = 7;
  c.strokeStyle = OUT;
  c.stroke();
  c.lineWidth = 4.5;
  c.strokeStyle = GP.burlap1;
  c.stroke();
  // rope knot with a hanging end
  c.fillStyle = GP.burlap2;
  circle(c, -30, -15, 5);
  c.fill();
  stroke(c, 2);
  c.beginPath();
  c.moveTo(-30, -12);
  c.quadraticCurveTo(-36, 0, -32, 10);
  c.lineWidth = 3.5;
  c.strokeStyle = GP.burlap1;
  c.stroke();

  // the hood: a flour sack pulled over the head, slumped forward
  hood(c, 18, -98);
}

function hood(c: Ctx, x: number, y: number): void {
  c.save();
  c.translate(x, y);
  // the sack's flopping corner behind
  c.beginPath();
  c.moveTo(-18, -26);
  c.quadraticCurveTo(-40, -36, -44, -18);
  c.quadraticCurveTo(-36, -12, -22, -10);
  c.closePath();
  c.fillStyle = GP.burlap1;
  c.fill();
  stroke(c, 3);
  // the sack
  c.beginPath();
  c.moveTo(-26, 16);
  c.bezierCurveTo(-34, -4, -30, -30, -14, -36);
  c.bezierCurveTo(4, -42, 26, -36, 32, -18);
  c.bezierCurveTo(38, 0, 32, 18, 22, 22);
  c.bezierCurveTo(6, 26, -14, 24, -26, 16);
  c.closePath();
  c.fillStyle = radial(c, 6, -14, 4, 42, [
    [0, GP.burlap3],
    [0.55, GP.burlap2],
    [1, GP.burlap0],
  ]);
  c.fill();
  stroke(c, 3.5);
  c.save();
  c.clip();
  // the weave
  c.strokeStyle = withAlpha(GP.burlap0, 0.45);
  c.lineWidth = 1;
  for (let i = -40; i < 40; i += 4) {
    c.beginPath();
    c.moveTo(i, -44);
    c.lineTo(i + 8, 30);
    c.stroke();
  }
  c.strokeStyle = withAlpha(GP.burlap3, 0.35);
  for (let j = -44; j < 30; j += 4) {
    c.beginPath();
    c.moveTo(-40, j);
    c.lineTo(40, j + 3);
    c.stroke();
  }
  // a faded miller's stamp
  c.strokeStyle = withAlpha(GP.ember0, 0.5);
  c.lineWidth = 2;
  circle(c, -12, -18, 7);
  c.stroke();
  c.beginPath();
  c.moveTo(-17, -18);
  c.lineTo(-7, -18);
  c.moveTo(-12, -23);
  c.lineTo(-12, -13);
  c.stroke();
  dust(c, 21, -36, -44, 72, 30, 40, GP.flour, 0.6, 1.5);
  // shadow under the brow
  c.fillStyle = withAlpha(GP.char0, 0.35);
  ellipse(c, 14, 4, 22, 9);
  c.fill();
  c.restore();
  // ragged eye holes with ember light inside
  for (const [ex, ey, rx, ry] of [
    [8, -2, 6.5, 5],
    [24, 0, 5.5, 4.6],
  ]) {
    c.fillStyle = GP.char0;
    ellipse(c, ex, ey, rx + 1.5, ry + 1.5, 0.1);
    c.fill();
    c.fillStyle = radial(c, ex, ey, 0, rx, [
      [0, GP.ember4],
      [0.45, GP.ember2],
      [1, GP.ember0],
    ]);
    ellipse(c, ex, ey, rx, ry, 0.1);
    c.fill();
  }
  // a crude stitched mouth
  c.strokeStyle = GP.char1;
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(8, 12);
  c.quadraticCurveTo(16, 15, 26, 11);
  c.stroke();
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(10 + i * 4.5, 10);
    c.lineTo(11 + i * 4.5, 16);
    c.stroke();
  }
  // the rope drawing it shut at the neck
  c.beginPath();
  c.moveTo(-26, 16);
  c.quadraticCurveTo(0, 26, 24, 20);
  c.lineWidth = 6.5;
  c.strokeStyle = OUT;
  c.stroke();
  c.lineWidth = 4;
  c.strokeStyle = GP.burlap1;
  c.stroke();
  c.fillStyle = GP.burlap2;
  circle(c, 24, 20, 4.2);
  c.fill();
  stroke(c, 1.8);
  c.restore();
}

/** One arm with its huge hand, hanging from the shoulder (anchor) straight down. */
function arm(c: Ctx): void {
  // upper arm
  c.beginPath();
  c.moveTo(-15, -4);
  c.bezierCurveTo(-19, 14, -16, 32, -12, 42);
  c.lineTo(12, 42);
  c.bezierCurveTo(17, 30, 18, 12, 15, -4);
  c.bezierCurveTo(8, -12, -8, -12, -15, -4);
  c.closePath();
  c.fillStyle = linear(c, -18, 0, 18, 0, [
    [0, GP.ash0],
    [0.5, GP.ash2],
    [1, GP.ash1],
  ]);
  c.fill();
  stroke(c, 3.2);
  // forearm, wrapped in rag
  c.beginPath();
  c.moveTo(-13, 38);
  c.lineTo(-14, 64);
  c.lineTo(14, 64);
  c.lineTo(13, 38);
  c.closePath();
  c.fillStyle = GP.ash2;
  c.fill();
  stroke(c, 3);
  c.save();
  c.clip();
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 ? GP.burlap1 : GP.burlap2;
    c.beginPath();
    c.moveTo(-16, 41 + i * 6.5);
    c.lineTo(16, 38 + i * 6.5);
    c.lineTo(16, 42 + i * 6.5);
    c.lineTo(-16, 45 + i * 6.5);
    c.closePath();
    c.fill();
  }
  c.restore();
  emberCrack(c, [-6, 14, -2, 22, -5, 30], 1.3);
  // the hand: a great ash-grey mitt
  c.save();
  c.translate(0, 78);
  // fingers (curled, sausage-thick)
  for (let i = 0; i < 4; i++) {
    const fx = -15 + i * 10;
    c.fillStyle = i % 2 ? GP.ash2 : GP.ash3;
    roundRect(c, fx - 5.5, 2, 11, 20 - Math.abs(i - 1.5) * 2.5, 5.5);
    c.fill();
    stroke(c, 2.6);
  }
  // palm/back of the hand
  c.beginPath();
  c.ellipse(0, -2, 22, 18, 0, 0, TAU);
  c.fillStyle = radial(c, -4, -8, 2, 24, [
    [0, GP.ash3],
    [0.6, GP.ash2],
    [1, GP.ash1],
  ]);
  c.fill();
  stroke(c, 3.2);
  // thumb
  c.beginPath();
  c.ellipse(-20, -2, 7, 12, 0.5, 0, TAU);
  c.fillStyle = GP.ash2;
  c.fill();
  stroke(c, 2.6);
  // knuckles
  c.fillStyle = withAlpha(GP.ash4, 0.6);
  for (let i = 0; i < 4; i++) {
    ellipse(c, -14 + i * 9.5, 6, 3, 2);
    c.fill();
  }
  emberCrack(c, [6, -12, 10, -4, 7, 4, 12, 10], 1.2);
  dust(c, 31, -20, -18, 40, 30, 18, GP.flour, 0.7, 1.4);
  c.restore();
}

/** One short heavy leg with a wrapped boot. Anchor: the hip joint. */
function leg(c: Ctx): void {
  c.beginPath();
  c.moveTo(-14, -4);
  c.lineTo(-15, 26);
  c.lineTo(15, 26);
  c.lineTo(14, -4);
  c.closePath();
  c.fillStyle = linear(c, -15, 0, 15, 0, [
    [0, GP.char2],
    [0.5, '#4a3d34'],
    [1, GP.char2],
  ]);
  c.fill();
  stroke(c, 3);
  // boot wrapped in strips
  c.beginPath();
  c.moveTo(-17, 22);
  c.lineTo(-17, 34);
  c.quadraticCurveTo(-17, 40, -10, 40);
  c.lineTo(22, 40);
  c.quadraticCurveTo(26, 40, 24, 33);
  c.quadraticCurveTo(18, 26, 15, 22);
  c.closePath();
  c.fillStyle = GP.wood1;
  c.fill();
  stroke(c, 3);
  c.strokeStyle = withAlpha(GP.burlap2, 0.8);
  c.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(-16, 25 + i * 4);
    c.lineTo(16, 23 + i * 4.5);
    c.stroke();
  }
  dust(c, 41, -16, 26, 36, 14, 14, GP.ash3, 0.6, 1.4);
}

/** The iron brake-lever he carries: anchor at his grip. */
function lever(c: Ctx): void {
  // the bar
  c.beginPath();
  roundRect(c, -5, -112, 10, 150, 4);
  c.fillStyle = linear(c, -5, 0, 5, 0, [
    [0, GP.iron1],
    [0.4, GP.iron3],
    [1, GP.iron0],
  ]);
  c.fill();
  stroke(c, 3);
  // rust
  c.fillStyle = withAlpha(GP.rust, 0.6);
  ellipse(c, 1, -40, 3, 7);
  c.fill();
  ellipse(c, -1, 12, 2.5, 5);
  c.fill();
  // grip wrapping
  c.fillStyle = GP.wood2;
  roundRect(c, -6.5, -14, 13, 30, 3);
  c.fill();
  stroke(c, 2.4);
  c.strokeStyle = GP.wood0;
  c.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.moveTo(-6, -10 + i * 6);
    c.lineTo(6, -8 + i * 6);
    c.stroke();
  }
  // the ratchet head
  c.save();
  c.translate(0, -112);
  c.beginPath();
  const teeth = 9;
  for (let i = 0; i <= teeth * 2; i++) {
    const a = Math.PI + (i / (teeth * 2)) * Math.PI;
    const r = i % 2 ? 22 : 17;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fillStyle = radial(c, -4, -8, 2, 24, [
    [0, GP.iron3],
    [1, GP.iron1],
  ]);
  c.fill();
  stroke(c, 3);
  c.fillStyle = GP.iron0;
  circle(c, 0, -6, 5);
  c.fill();
  c.fillStyle = GP.ember2;
  circle(c, 0, -6, 2);
  c.fill();
  c.restore();
  // the foot that bites into the rim socket
  c.fillStyle = GP.iron1;
  poly(c, [-6, 36, 6, 36, 0, 48]);
  c.fill();
  stroke(c, 2.4);
}

/** A sack of flour (held, flying, or lying on the stone). */
function sack(c: Ctx): void {
  c.beginPath();
  c.moveTo(-14, -12);
  c.bezierCurveTo(-24, 0, -22, 18, -10, 20);
  c.lineTo(12, 20);
  c.bezierCurveTo(24, 18, 24, 0, 14, -12);
  c.quadraticCurveTo(0, -8, -14, -12);
  c.closePath();
  c.fillStyle = radial(c, -4, 2, 2, 24, [
    [0, GP.burlap3],
    [0.7, GP.burlap2],
    [1, GP.burlap0],
  ]);
  c.fill();
  stroke(c, 3);
  // the tied neck and the flour puffing out
  c.fillStyle = GP.burlap1;
  poly(c, [-8, -12, 8, -12, 5, -18, -5, -18]);
  c.fill();
  stroke(c, 2.2);
  c.fillStyle = GP.flour;
  circle(c, 0, -21, 5);
  c.fill();
  circle(c, -5, -24, 3.4);
  c.fill();
  circle(c, 5, -25, 3);
  c.fill();
  c.strokeStyle = GP.burlap0;
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(-9, -14);
  c.lineTo(9, -14);
  c.stroke();
  // a stamped mark
  c.strokeStyle = withAlpha(GP.ember0, 0.6);
  c.lineWidth = 1.6;
  circle(c, 0, 4, 6);
  c.stroke();
  c.beginPath();
  c.moveTo(-4, 4);
  c.lineTo(4, 4);
  c.moveTo(0, 0);
  c.lineTo(0, 8);
  c.stroke();
}

function shadowBlob(c: Ctx): void {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 60);
  g.addColorStop(0, 'rgba(8,5,4,0.6)');
  g.addColorStop(0.7, 'rgba(8,5,4,0.35)');
  g.addColorStop(1, 'rgba(8,5,4,0)');
  c.save();
  c.scale(1, 0.4);
  c.fillStyle = g;
  c.fillRect(-60, -60, 120, 120);
  c.restore();
}

function eyeGlow(c: Ctx): void {
  glow(c, 0, 0, 16, GP.ember2, 0.9);
  glow(c, 0, 0, 6, GP.ember4, 1);
}

// ---------------------------------------------------------------- the mill

/** The hopper on the north rim: a timber funnel full of smouldering ash, and its chute spout. Anchor: the spout's mouth. */
function hopper(c: Ctx): void {
  // standing frame
  c.fillStyle = GP.wood1;
  for (const x of [-96, 84]) {
    roundRect(c, x, -196, 12, 170, 3);
    c.fill();
    stroke(c, 3);
  }
  c.fillStyle = GP.wood2;
  roundRect(c, -104, -176, 208, 12, 3);
  c.fill();
  stroke(c, 3);
  // the funnel
  c.beginPath();
  c.moveTo(-100, -190);
  c.lineTo(100, -190);
  c.lineTo(36, -96);
  c.lineTo(-36, -96);
  c.closePath();
  c.fillStyle = linear(c, 0, -190, 0, -96, [
    [0, GP.wood3],
    [1, GP.wood1],
  ]);
  c.fill();
  stroke(c, 4);
  c.save();
  c.clip();
  c.strokeStyle = withAlpha(GP.wood0, 0.7);
  c.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const y = -186 + i * 16;
    c.beginPath();
    c.moveTo(-110, y);
    c.lineTo(110, y);
    c.stroke();
  }
  // iron bands
  c.fillStyle = GP.iron1;
  c.fillRect(-110, -170, 220, 7);
  c.fillRect(-110, -124, 220, 7);
  c.fillStyle = GP.iron3;
  for (let x = -90; x <= 90; x += 22) {
    circle(c, x, -166.5, 1.8);
    c.fill();
  }
  dust(c, 51, -100, -190, 200, 94, 60, GP.flour, 0.4, 2);
  c.restore();
  // the ash heap glowing in the mouth
  c.beginPath();
  c.ellipse(0, -190, 100, 16, 0, 0, TAU);
  c.fillStyle = GP.char1;
  c.fill();
  stroke(c, 4);
  c.beginPath();
  c.ellipse(0, -192, 86, 11, 0, 0, TAU);
  c.fillStyle = radial(c, 0, -192, 4, 86, [
    [0, GP.ember3],
    [0.35, GP.ember1],
    [0.7, GP.ash0],
    [1, GP.char1],
  ]);
  c.fill();
  dust(c, 52, -70, -200, 140, 14, 40, GP.ash3, 0.8, 2.2);
  // chute spout (a sloped trough toward the stone)
  c.beginPath();
  c.moveTo(-30, -98);
  c.lineTo(30, -98);
  c.lineTo(38, -4);
  c.lineTo(-38, -4);
  c.closePath();
  c.fillStyle = linear(c, 0, -98, 0, -4, [
    [0, GP.wood1],
    [1, GP.wood2],
  ]);
  c.fill();
  stroke(c, 4);
  c.fillStyle = GP.char1;
  poly(c, [-22, -92, 22, -92, 28, -10, -28, -10]);
  c.fill();
  c.fillStyle = withAlpha(GP.ember1, 0.45);
  poly(c, [-10, -90, 10, -90, 14, -10, -14, -10]);
  c.fill();
  // the gate across the spout
  c.fillStyle = GP.iron1;
  roundRect(c, -40, -60, 80, 10, 3);
  c.fill();
  stroke(c, 2.6);
  c.fillStyle = GP.iron3;
  circle(c, -32, -55, 2.4);
  c.fill();
  circle(c, 32, -55, 2.4);
  c.fill();
}

/** A heavy timber post of the mill's wall. Anchor: its foot. */
function post(c: Ctx): void {
  c.fillStyle = linear(c, -14, 0, 14, 0, [
    [0, GP.wood0],
    [0.5, GP.wood2],
    [1, GP.wood1],
  ]);
  roundRect(c, -14, -150, 28, 152, 4);
  c.fill();
  stroke(c, 3);
  c.strokeStyle = withAlpha(GP.wood0, 0.8);
  c.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.moveTo(-6 + i * 3, -146);
    c.lineTo(-8 + i * 3.5, -4);
    c.stroke();
  }
  c.fillStyle = GP.iron1;
  c.fillRect(-16, -120, 32, 7);
  c.fillRect(-16, -30, 32, 7);
  dust(c, 61, -14, -150, 28, 150, 30, GP.flour, 0.35, 1.6);
}

/** A wooden cog wheel of the mill's gearing (turns with the stone). */
function gear(c: Ctx): void {
  const teeth = 14;
  c.beginPath();
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / (teeth * 4)) * TAU;
    const r = i % 4 < 2 ? 62 : 52;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fillStyle = GP.wood2;
  c.fill();
  stroke(c, 3.5);
  c.beginPath();
  c.arc(0, 0, 44, 0, TAU);
  c.fillStyle = GP.wood1;
  c.fill();
  stroke(c, 3);
  // spokes
  c.strokeStyle = GP.wood3;
  c.lineWidth = 9;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    c.beginPath();
    c.moveTo(Math.cos(a) * 42, Math.sin(a) * 42);
    c.lineTo(-Math.cos(a) * 42, -Math.sin(a) * 42);
    c.stroke();
  }
  c.fillStyle = GP.iron1;
  circle(c, 0, 0, 12);
  c.fill();
  stroke(c, 2.5);
  c.fillStyle = GP.iron3;
  circle(c, -3, -3, 3);
  c.fill();
}

/** A pile of full flour sacks against the wall. */
function sackPile(c: Ctx): void {
  const pos: [number, number, number][] = [
    [-30, -4, -0.2],
    [8, -2, 0.15],
    [40, -6, 0.3],
    [-12, -30, -0.05],
    [22, -30, 0.2],
  ];
  for (const [x, y, rr] of pos) {
    c.save();
    c.translate(x, y);
    c.rotate(rr);
    c.scale(1.3, 1.1);
    sack(c);
    c.restore();
  }
}

/** A hanging ember lantern. Anchor: its hook. */
function lantern(c: Ctx): void {
  c.strokeStyle = GP.iron1;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, 10);
  c.stroke();
  c.fillStyle = GP.iron1;
  poly(c, [-9, 10, 9, 10, 11, 16, -11, 16]);
  c.fill();
  stroke(c, 2);
  c.fillStyle = radial(c, 0, 26, 1, 12, [
    [0, GP.ember4],
    [0.5, GP.ember2],
    [1, GP.ember0],
  ]);
  roundRect(c, -8, 16, 16, 20, 3);
  c.fill();
  stroke(c, 2);
  c.strokeStyle = GP.iron1;
  c.beginPath();
  c.moveTo(0, 16);
  c.lineTo(0, 36);
  c.stroke();
  c.fillStyle = GP.iron1;
  poly(c, [-10, 36, 10, 36, 6, 40, -6, 40]);
  c.fill();
}

/** A soft puff of flour and ash (clouds are built from several). */
function puff(c: Ctx): void {
  const r = seeded(77);
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const d = r() * 26;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d * 0.8;
    const rr = 20 + r() * 16;
    const g = c.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, 'rgba(236,228,212,0.55)');
    g.addColorStop(0.6, 'rgba(200,190,176,0.32)');
    g.addColorStop(1, 'rgba(160,150,140,0)');
    c.fillStyle = g;
    c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
}

function flake(c: Ctx): void {
  c.fillStyle = '#ffffff';
  poly(c, [-2.5, 0, 0, -1.6, 2.6, 0.4, 0, 1.8]);
  c.fill();
}

/** The trophy (Millwheel): a millstone wheel with an ember eye. */
function trophy(c: Ctx): void {
  c.beginPath();
  c.arc(0, 0, 26, 0, TAU);
  c.fillStyle = radial(c, -6, -8, 2, 30, [
    [0, GP.stone4],
    [0.7, GP.stone2],
    [1, GP.stone0],
  ]);
  c.fill();
  stroke(c, 3);
  c.strokeStyle = GP.char1;
  c.lineWidth = 3;
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + (k / 6) * TAU;
    c.beginPath();
    c.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
    c.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
    c.stroke();
  }
  c.strokeStyle = GP.ember3;
  c.lineWidth = 2.2;
  c.beginPath();
  c.arc(0, 0, 31, -2.4, -0.6);
  c.stroke();
  poly(c, [Math.cos(-0.6) * 31 + 4, Math.sin(-0.6) * 31 - 4, Math.cos(-0.6) * 31 + 3, Math.sin(-0.6) * 31 + 5, Math.cos(-0.6) * 31 - 5, Math.sin(-0.6) * 31 + 1]);
  c.fillStyle = GP.ember3;
  c.fill();
  c.fillStyle = GP.iron0;
  circle(c, 0, 0, 7);
  c.fill();
  c.fillStyle = GP.ember2;
  circle(c, 0, 0, 3.4);
  c.fill();
}

/** What is left of him: a heap of warm ash with the empty hood on it. Anchor: its foot. */
function heap(c: Ctx): void {
  c.beginPath();
  c.moveTo(-66, 2);
  c.bezierCurveTo(-50, -8, -40, -26, -16, -32);
  c.bezierCurveTo(4, -40, 26, -30, 40, -16);
  c.bezierCurveTo(50, -8, 60, -4, 68, 2);
  c.quadraticCurveTo(0, 12, -66, 2);
  c.closePath();
  c.fillStyle = linear(c, 0, -36, 0, 6, [
    [0, GP.ash4],
    [0.5, GP.ash2],
    [1, GP.ash0],
  ]);
  c.fill();
  stroke(c, 3.2);
  c.save();
  c.clip();
  dust(c, 88, -64, -36, 130, 42, 90, GP.char2, 0.5, 2);
  dust(c, 89, -64, -36, 130, 42, 50, GP.flour, 0.8, 1.8);
  dust(c, 90, -40, -16, 90, 20, 16, GP.ember2, 0.9, 2);
  c.restore();
  emberCrack(c, [-30, -10, -18, -14, -8, -8, 6, -12], 1.4);
  c.save();
  c.translate(10, -40);
  c.rotate(0.34);
  c.scale(0.92, 0.72);
  hood(c, 0, 0);
  // no one is looking out of it now
  for (const [ex, ey] of [
    [8, -2],
    [24, 0],
  ]) {
    c.fillStyle = GP.char0;
    ellipse(c, ex, ey, 8, 6, 0.1);
    c.fill();
  }
  c.restore();
}

/** The bust shown on the level select: the sack, the two coals, his ashen shoulders. */
function portrait(c: Ctx): void {
  c.save();
  c.translate(-14, 150);
  c.scale(1.2, 1.2);
  body(c);
  c.restore();
  c.save();
  c.translate(-2, 12);
  c.scale(1.62, 1.62);
  glow(c, 12, 0, 40, GP.ember2, 0.35);
  hood(c, 0, 0);
  glow(c, 8, -2, 11, GP.ember3, 0.7);
  glow(c, 24, 0, 10, GP.ember3, 0.7);
  c.restore();
}

export function gristSprites(): Record<string, SpriteDef> {
  return {
    grist_body: { w: 140, h: 150, ax: 0.5, ay: 0.8, draw: body, flash: true },
    grist_arm: { w: 56, h: 118, ax: 0.5, ay: 15 / 118, draw: arm, flash: true },
    grist_leg: { w: 50, h: 50, ax: 0.4, ay: 0.12, draw: leg, flash: true },
    grist_lever: { w: 52, h: 200, ax: 0.5, ay: 144 / 200, draw: lever, flash: true },
    grist_sack: { w: 52, h: 52, ax: 0.5, ay: 0.55, draw: sack },
    grist_shadow: { w: 120, h: 50, ax: 0.5, ay: 0.5, draw: shadowBlob },
    grist_eye: { w: 34, h: 34, ax: 0.5, ay: 0.5, draw: eyeGlow },
    grist_hopper: { w: 226, h: 222, ax: 0.5, ay: 214 / 222, draw: hopper },
    grist_post: { w: 36, h: 156, ax: 0.5, ay: 0.98, draw: post },
    grist_gear: { w: 130, h: 130, ax: 0.5, ay: 0.5, draw: gear },
    grist_sacks: { w: 130, h: 80, ax: 0.5, ay: 0.7, draw: sackPile },
    grist_lantern: { w: 26, h: 44, ax: 0.5, ay: 0.02, draw: lantern },
    grist_puff: { w: 110, h: 100, ax: 0.5, ay: 0.5, draw: puff },
    grist_flake: { w: 8, h: 6, ax: 0.5, ay: 0.5, draw: flake },
    grist_heap: { w: 148, h: 96, ax: 0.5, ay: 0.86, draw: heap },
    grist_portrait: { w: 150, h: 150, ax: 0.5, ay: 0.5, draw: portrait },
    grist_trophy: { w: 70, h: 70, ax: 0.5, ay: 0.5, draw: trophy },
  };
}

// -------------------------------------------------------- the millstone

/**
 * Paints one piece of the millstone to its own canvas (pixels = world units x
 * `scale`). `inner`: the disc inside the seam; otherwise the ring outside it.
 * The six master furrows lie exactly where the grooves flare; the chalk
 * numerals and the iron hoop make the turning obvious.
 */
export function paintStone(inner: boolean, scale: number): HTMLCanvasElement {
  const r0 = inner ? 0 : G.SEAM;
  const r1 = inner ? G.SEAM : G.R;
  const size = Math.ceil(r1 * 2 * scale);
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  c.translate(size / 2, size / 2);
  c.scale(scale, scale);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const rnd = seeded(inner ? 606 : 660);

  // the piece's shape
  c.beginPath();
  c.arc(0, 0, r1, 0, TAU);
  if (r0 > 0) c.arc(0, 0, r0, 0, TAU, true);
  c.closePath();
  c.save();
  c.clip('evenodd');
  c.fillStyle = radial(c, 0, 0, 0, G.R, [
    [0, GP.stone3],
    [0.45, GP.stone2],
    [0.85, GP.stone1],
    [1, GP.stone0],
  ]);
  c.fillRect(-r1, -r1, r1 * 2, r1 * 2);
  // grain: speckles and blotches of the stone
  for (let i = 0; i < (inner ? 900 : 5200); i++) {
    const a = rnd() * TAU;
    const d = r0 + Math.sqrt(rnd()) * (r1 - r0);
    const light = rnd() < 0.5;
    c.fillStyle = withAlpha(light ? GP.stone4 : GP.stone0, 0.12 + rnd() * 0.25);
    circle(c, Math.cos(a) * d, Math.sin(a) * d, 0.8 + rnd() * 2.6);
    c.fill();
  }
  for (let i = 0; i < (inner ? 6 : 26); i++) {
    const a = rnd() * TAU;
    const d = r0 + rnd() * (r1 - r0);
    c.fillStyle = withAlpha(rnd() < 0.5 ? GP.stone4 : GP.stone0, 0.08);
    ellipse(c, Math.cos(a) * d, Math.sin(a) * d, 30 + rnd() * 60, 16 + rnd() * 30, rnd() * 3);
    c.fill();
  }
  // concentric wear rings (the grinding marks), alternately light and dark
  for (let r = r0 + 14; r < r1 - 10; r += 9 + rnd() * 16) {
    c.strokeStyle = withAlpha(rnd() < 0.5 ? GP.stone4 : GP.stone0, 0.12 + rnd() * 0.1);
    c.lineWidth = 1 + rnd() * 2;
    const a0 = rnd() * TAU;
    c.beginPath();
    c.arc(0, 0, r, a0, a0 + 1 + rnd() * 4);
    c.stroke();
  }
  // the harp dress: thin furrows parallel to each master furrow
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + (k / 6) * TAU;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const nx = -uy;
    const ny = ux;
    for (let j = 1; j <= 3; j++) {
      const off = j * 34;
      const start = Math.max(r0 + 8, off * 1.9 + 30);
      const end = r1 - 14;
      if (start >= end) continue;
      c.beginPath();
      c.moveTo(ux * start + nx * off, uy * start + ny * off);
      c.lineTo(ux * end + nx * off, uy * end + ny * off);
      c.lineWidth = 6;
      c.strokeStyle = withAlpha(GP.stone0, 0.55);
      c.stroke();
      c.lineWidth = 2;
      c.strokeStyle = withAlpha(GP.stone4, 0.35);
      c.beginPath();
      c.moveTo(ux * start + nx * (off + 4), uy * start + ny * (off + 4));
      c.lineTo(ux * end + nx * (off + 4), uy * end + ny * (off + 4));
      c.stroke();
    }
  }
  // the six master furrows (the grooves that flare): deep, with a lit bevel.
  // Cold grey-brown, packed with ash: nothing on the bare stone may look alight
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + (k / 6) * TAU;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const nx = -uy;
    const ny = ux;
    const s = Math.max(r0, inner ? 26 : r0);
    const e = r1;
    c.beginPath();
    c.moveTo(ux * s, uy * s);
    c.lineTo(ux * e, uy * e);
    c.lineWidth = 30;
    c.strokeStyle = withAlpha(GP.stone0, 0.5);
    c.stroke();
    c.lineWidth = 20;
    c.strokeStyle = '#4a4138';
    c.stroke();
    c.lineWidth = 9;
    c.strokeStyle = '#5d5348';
    c.stroke();
    c.beginPath();
    c.moveTo(ux * s + nx * 11, uy * s + ny * 11);
    c.lineTo(ux * e + nx * 11, uy * e + ny * 11);
    c.lineWidth = 3;
    c.strokeStyle = withAlpha(GP.stone4, 0.85);
    c.stroke();
    // ash caught in the furrow
    for (let i = 0; i < 26; i++) {
      const d = s + rnd() * (e - s);
      c.fillStyle = withAlpha(rnd() < 0.3 ? GP.flour : GP.ash3, 0.4);
      circle(c, ux * d + nx * (rnd() - 0.5) * 12, uy * d + ny * (rnd() - 0.5) * 12, 0.8 + rnd() * 1.8);
      c.fill();
    }
  }
  // drifts of flour and ash lying on the stone
  for (let i = 0; i < (inner ? 4 : 14); i++) {
    const a = rnd() * TAU;
    const d = r0 + 20 + rnd() * (r1 - r0 - 40);
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const rr = 20 + rnd() * 40;
    const g = c.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, withAlpha(GP.flour, 0.22));
    g.addColorStop(1, withAlpha(GP.flour, 0));
    c.fillStyle = g;
    c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  // chalk: tallies, the miller's numerals at each furrow, a few circles
  c.strokeStyle = withAlpha(GP.chalk, 0.75);
  c.fillStyle = withAlpha(GP.chalk, 0.75);
  c.lineWidth = 3.2;
  const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU; // between two furrows
    const d = inner ? 140 : 470;
    c.save();
    c.translate(Math.cos(a) * d, Math.sin(a) * d);
    c.rotate(a + Math.PI / 2);
    c.font = `bold ${inner ? 36 : 58}px Georgia, serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(inner ? '•'.repeat(k + 1).slice(0, k + 1) : numerals[k], 0, 0);
    c.restore();
    if (!inner) {
      // tally marks further in
      const tx = Math.cos(a + 0.18) * 330;
      const ty = Math.sin(a + 0.18) * 330;
      c.save();
      c.translate(tx, ty);
      c.rotate(a + Math.PI / 2);
      for (let t = 0; t < 4; t++) {
        c.beginPath();
        c.moveTo(-12 + t * 7, -12);
        c.lineTo(-12 + t * 7, 12);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(-18, 9);
      c.lineTo(16, -9);
      c.stroke();
      c.restore();
    }
  }
  if (!inner) {
    // a big chalk ring and a cross where the miller marks his sacks
    for (let k = 0; k < 3; k++) {
      const a = 0.5 + k * 2.1;
      c.beginPath();
      c.arc(Math.cos(a) * 395, Math.sin(a) * 395, 26, 0.3, TAU - 0.2);
      c.stroke();
      c.beginPath();
      c.moveTo(Math.cos(a) * 395 - 10, Math.sin(a) * 395 - 10);
      c.lineTo(Math.cos(a) * 395 + 10, Math.sin(a) * 395 + 10);
      c.moveTo(Math.cos(a) * 395 + 10, Math.sin(a) * 395 - 10);
      c.lineTo(Math.cos(a) * 395 - 10, Math.sin(a) * 395 + 10);
      c.stroke();
    }
  }
  // cracks
  c.strokeStyle = withAlpha(GP.char1, 0.6);
  c.lineWidth = 1.6;
  for (let i = 0; i < (inner ? 3 : 12); i++) {
    const a = rnd() * TAU;
    let d = r0 + 10 + rnd() * (r1 - r0 - 20);
    let x = Math.cos(a) * d;
    let y = Math.sin(a) * d;
    c.beginPath();
    c.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rnd() - 0.5) * 26;
      y += (rnd() - 0.5) * 26;
      c.lineTo(x, y);
    }
    c.stroke();
    d = 0;
  }
  c.restore();

  // edges: the seam lip, the iron hoop with rivets around the rim, the eye
  if (inner) {
    c.beginPath();
    c.arc(0, 0, G.SEAM - 2, 0, TAU);
    c.lineWidth = 4;
    c.strokeStyle = GP.char1;
    c.stroke();
    c.beginPath();
    c.arc(0, 0, G.SEAM - 6, 0, TAU);
    c.lineWidth = 2;
    c.strokeStyle = withAlpha(GP.stone4, 0.5);
    c.stroke();
    // the eye of the stone and its iron rynd (a cross that turns with it)
    c.beginPath();
    c.arc(0, 0, 36, 0, TAU);
    c.fillStyle = GP.char0;
    c.fill();
    c.fillStyle = radial(c, 0, 0, 0, 36, [
      [0, withAlpha(GP.ember2, 0.65)],
      [0.5, withAlpha(GP.ember0, 0.4)],
      [1, withAlpha(GP.char0, 0)],
    ]);
    c.fill();
    c.lineWidth = 12;
    c.strokeStyle = GP.iron0;
    c.beginPath();
    c.moveTo(-46, 0);
    c.lineTo(46, 0);
    c.moveTo(0, -46);
    c.lineTo(0, 46);
    c.stroke();
    c.lineWidth = 7;
    c.strokeStyle = GP.iron2;
    c.stroke();
    c.fillStyle = GP.iron1;
    circle(c, 0, 0, 13);
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = GP.iron0;
    c.stroke();
    c.fillStyle = GP.iron3;
    for (const [x, y] of [
      [-40, 0],
      [40, 0],
      [0, -40],
      [0, 40],
    ]) {
      circle(c, x, y, 3.2);
      c.fill();
    }
  } else {
    c.beginPath();
    c.arc(0, 0, G.SEAM + 2, 0, TAU);
    c.lineWidth = 4;
    c.strokeStyle = GP.char1;
    c.stroke();
    // iron hoop
    c.beginPath();
    c.arc(0, 0, G.R - 7, 0, TAU);
    c.lineWidth = 14;
    c.strokeStyle = GP.iron0;
    c.stroke();
    c.lineWidth = 9;
    c.strokeStyle = GP.iron1;
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = withAlpha(GP.iron3, 0.7);
    c.beginPath();
    c.arc(0, 0, G.R - 9, 0, TAU);
    c.stroke();
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * TAU;
      c.fillStyle = k % 8 === 0 ? GP.ember2 : GP.iron3;
      circle(c, Math.cos(a) * (G.R - 7), Math.sin(a) * (G.R - 7), k % 8 === 0 ? 4 : 2.6);
      c.fill();
    }
    // rust streaks from the hoop
    for (let k = 0; k < 10; k++) {
      const a = rnd() * TAU;
      c.strokeStyle = withAlpha(GP.rust, 0.35);
      c.lineWidth = 3 + rnd() * 4;
      c.beginPath();
      c.moveTo(Math.cos(a) * (G.R - 14), Math.sin(a) * (G.R - 14));
      c.lineTo(Math.cos(a) * (G.R - 40 - rnd() * 30), Math.sin(a) * (G.R - 40 - rnd() * 30));
      c.stroke();
    }
  }
  return cv;
}

/** The mill's floor beyond the stone: dark boards under a film of ash. */
export function paintFloorTile(): HTMLCanvasElement {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const c = cv.getContext('2d')!;
  const rnd = seeded(6006);
  c.fillStyle = GP.char1;
  c.fillRect(0, 0, S, S);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    c.fillStyle = i % 2 ? '#2a1f19' : '#251b16';
    c.fillRect(0, y, S, 31);
    c.fillStyle = GP.char0;
    c.fillRect(0, y + 31, S, 1);
    const off = (i * 97) % S;
    c.fillRect(off, y, 1.5, 31);
    c.fillRect((off + 128) % S, y, 1.5, 31);
    c.strokeStyle = withAlpha('#3a2c22', 0.7);
    c.lineWidth = 1;
    for (let k = 0; k < 4; k++) {
      c.beginPath();
      const yy = y + 4 + rnd() * 24;
      c.moveTo(0, yy);
      c.bezierCurveTo(S * 0.3, yy + rnd() * 4 - 2, S * 0.6, yy + rnd() * 4 - 2, S, yy);
      c.stroke();
    }
  }
  for (let i = 0; i < 500; i++) {
    c.fillStyle = withAlpha(rnd() < 0.85 ? GP.ash2 : GP.ember1, 0.08 + rnd() * 0.18);
    circle(c, rnd() * S, rnd() * S, 0.5 + rnd() * 1.4);
    c.fill();
  }
  return cv;
}

/** Light falling off around the hero: smoky, warm dark at the edges. */
export function paintVignette(): HTMLCanvasElement {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const c = cv.getContext('2d')!;
  const h = S / 2;
  const R = h * Math.SQRT2;
  const g = c.createRadialGradient(h, h, 0, h, h, R);
  g.addColorStop(0, 'rgba(18,10,6,0)');
  g.addColorStop(0.36, 'rgba(18,10,6,0)');
  g.addColorStop(0.55, 'rgba(18,10,6,0.16)');
  g.addColorStop(0.74, 'rgba(18,10,6,0.52)');
  g.addColorStop(1, 'rgba(12,7,4,0.86)');
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  return cv;
}

/** Floor angles of every master furrow (both sets), for the view's flare glow. */
export const FURROWS = [...grooveAngles(0), ...grooveAngles(1)];

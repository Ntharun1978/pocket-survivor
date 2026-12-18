// Umbra and the Undercroft Heart, painted with Canvas2D (baked into the level atlas).
//
// Umbra is Wick turned inside out: the same bent hat, cloak and crook staff,
// three times his height, made of moving shadow with a cold violet-white rim
// and an unlit black lantern. Wick's amber appears only in his own light and
// the ward-lamps. Palette: near-black violet and bone.
import type { SpriteDef } from '../../../../art/atlas';
import { circle, ellipse, glow, linear, radial, seeded, TAU, withAlpha, type Ctx } from '../../../../art/draw';

export const U = {
  void: '#07040c',
  ink: '#0e0818',
  deep: '#170d27',
  violet: '#2b1a46',
  mid: '#4a3274',
  rim: '#cfc4ff',
  rim2: '#9d8cff',
  bone: '#e6dccb',
  bone2: '#b3a690',
  stone: '#1a1522',
  stone2: '#241d2f',
  stone3: '#2f2740',
  amber: '#ffb347',
  amber2: '#ffd27a',
  amberDeep: '#c46a1c',
};

const OUT = '#030106';

function outline(c: Ctx, w = 1.6, col = OUT): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}

/** A rim of cold light along the current path, clipped to its inside. */
function rimLight(c: Ctx, w: number, col = U.rim, a = 0.75): void {
  c.save();
  c.clip();
  c.lineWidth = w;
  c.strokeStyle = withAlpha(col, a);
  c.stroke();
  c.restore();
}

// ------------------------------------------------------------------- Umbra

/** The cloak: Wick's cape, tall and ragged, its hem dissolving into smoke. */
function cloak(lean: number) {
  return (c: Ctx): void => {
    const rnd = seeded(31 + lean * 7);
    c.save();
    c.scale(3, 3);
    c.beginPath();
    c.moveTo(-7.5, -29);
    c.quadraticCurveTo(-11 - lean, -15, -17 - lean * 1.5, -1);
    // ragged hem: tongues of shadow
    const n = 7;
    for (let i = 0; i < n; i++) {
      const x0 = -17 - lean * 1.5 + ((34 + lean * 1.5) * (i + 0.5)) / n;
      const x1 = -17 - lean * 1.5 + ((34 + lean * 1.5) * (i + 1)) / n;
      c.quadraticCurveTo(x0, 4 + rnd() * 5, x1, -1 + rnd() * 1.5);
    }
    c.quadraticCurveTo(11, -15, 7.5, -29);
    c.closePath();
    c.fillStyle = linear(c, -17, -29, 17, 2, [
      [0, U.deep],
      [0.45, U.ink],
      [0.8, U.void],
      [1, U.deep],
    ]);
    c.fill();
    c.restore();
    c.save();
    c.scale(3, 3);
    c.beginPath();
    c.moveTo(-7.5, -29);
    c.quadraticCurveTo(-11 - lean, -15, -17 - lean * 1.5, -1);
    c.lineTo(17, -1);
    c.quadraticCurveTo(11, -15, 7.5, -29);
    c.closePath();
    c.restore();
    // cold rim down the edges (light from behind: the inverse of Wick's lantern side)
    c.save();
    c.scale(3, 3);
    c.beginPath();
    c.moveTo(-7.5, -29);
    c.quadraticCurveTo(-11 - lean, -15, -17 - lean * 1.5, -1);
    c.moveTo(7.5, -29);
    c.quadraticCurveTo(11, -15, 17, -1);
    c.lineWidth = 1.1;
    c.strokeStyle = withAlpha(U.rim, 0.85);
    c.stroke();
    c.lineWidth = 2.6;
    c.strokeStyle = withAlpha(U.rim2, 0.22);
    c.stroke();
    // folds
    c.lineWidth = 0.7;
    c.strokeStyle = withAlpha(U.mid, 0.6);
    for (const fx of [-8, -2.5, 3.5, 9]) {
      c.beginPath();
      c.moveTo(fx * 0.4, -26);
      c.quadraticCurveTo(fx * 0.8, -14, fx, -2);
      c.stroke();
    }
    // the clasp: a dead amber gone to bone
    c.fillStyle = U.bone2;
    circle(c, 1, -25, 1.8);
    c.fill();
    c.lineWidth = 0.6;
    c.strokeStyle = OUT;
    c.stroke();
    c.restore();
  };
}

/** The head: the bent hat (bent the other way), a face of nothing, two cold eyes. */
function head(eyes: 'open' | 'wide' | 'shut') {
  return (c: Ctx): void => {
    c.save();
    c.scale(3, 3);
    // back of the brim
    c.fillStyle = U.ink;
    ellipse(c, 0, -14.5, 22, 5.8, 0.06);
    c.fill();
    outline(c, 0.8);
    // the face: a hollow
    c.fillStyle = radial(c, -1.5, -8.5, 0.5, 8.5, [
      [0, U.void],
      [0.7, U.ink],
      [1, U.deep],
    ]);
    circle(c, -1.5, -8.5, 7.8);
    c.fill();
    c.lineWidth = 0.6;
    c.strokeStyle = withAlpha(U.rim, 0.55);
    c.stroke();
    // eyes
    if (eyes !== 'shut') {
      const ry = eyes === 'wide' ? 2.5 : 1.7;
      c.save();
      glow(c, -2.4, -8.4, 5.5, U.rim2, 0.55);
      glow(c, -6.8, -8.4, 5.5, U.rim2, 0.55);
      c.restore();
      c.fillStyle = U.bone;
      ellipse(c, -2.4, -8.6, 1.25, ry, 0.1);
      c.fill();
      ellipse(c, -6.8, -8.6, 1.15, ry * 0.95, -0.1);
      c.fill();
    } else {
      c.strokeStyle = withAlpha(U.rim, 0.8);
      c.lineWidth = 0.6;
      c.beginPath();
      c.moveTo(-3.6, -8.2);
      c.lineTo(-1.2, -8.2);
      c.moveTo(-8, -8.2);
      c.lineTo(-5.6, -8.2);
      c.stroke();
    }
    // the crown of the hat, bent forward (Wick's bends back)
    c.beginPath();
    c.moveTo(11, -15);
    c.quadraticCurveTo(7, -30, 15, -41);
    c.quadraticCurveTo(-4, -34, -11.5, -15);
    c.closePath();
    c.fillStyle = linear(c, 12, -40, -12, -15, [
      [0, U.violet],
      [0.4, U.deep],
      [1, U.void],
    ]);
    c.fill();
    outline(c, 0.8);
    c.save();
    c.beginPath();
    c.moveTo(11, -15);
    c.quadraticCurveTo(7, -30, 15, -41);
    c.quadraticCurveTo(-4, -34, -11.5, -15);
    c.closePath();
    rimLight(c, 1.4, U.rim, 0.7);
    c.restore();
    // band: Wick's amber band, drained to bone
    c.beginPath();
    c.moveTo(10.6, -16);
    c.quadraticCurveTo(0, -12.5, -11.2, -16);
    c.lineTo(-9.8, -20);
    c.quadraticCurveTo(0, -17, 9.9, -20);
    c.closePath();
    c.fillStyle = U.bone2;
    c.fill();
    outline(c, 0.6);
    // front of the brim
    c.beginPath();
    c.ellipse(0, -14.5, 22, 5.8, 0.06, 0.02 * Math.PI, 0.98 * Math.PI);
    c.quadraticCurveTo(0, -11, -21.8, -14.2);
    c.closePath();
    c.fillStyle = linear(c, -21, 0, 21, 0, [
      [0, U.violet],
      [1, U.ink],
    ]);
    c.fill();
    outline(c, 0.8);
    c.strokeStyle = withAlpha(U.rim, 0.9);
    c.lineWidth = 0.7;
    c.beginPath();
    c.ellipse(0, -14.5, 21, 5, 0.06, 0.58 * Math.PI, 0.94 * Math.PI);
    c.stroke();
    c.restore();
  };
}

/** The crook staff: Wick's, gnarled and black. */
function staff(c: Ctx): void {
  c.save();
  c.scale(3, 3);
  c.strokeStyle = OUT;
  c.lineWidth = 3.4;
  c.beginPath();
  c.moveTo(0, 12);
  c.lineTo(0.6, -20);
  c.lineTo(-0.4, -34);
  c.quadraticCurveTo(0, -44, 8, -44);
  c.quadraticCurveTo(14, -44, 13, -38.5);
  c.stroke();
  c.strokeStyle = U.deep;
  c.lineWidth = 2;
  c.stroke();
  c.strokeStyle = withAlpha(U.rim, 0.7);
  c.lineWidth = 0.5;
  c.beginPath();
  c.moveTo(1, 10);
  c.lineTo(1.4, -20);
  c.lineTo(0.5, -33);
  c.stroke();
  // a hand of shadow, long fingers
  c.fillStyle = U.ink;
  c.beginPath();
  c.ellipse(0, 0, 3.4, 2.8, 0, 0, TAU);
  c.fill();
  c.strokeStyle = withAlpha(U.rim, 0.6);
  c.lineWidth = 0.5;
  c.stroke();
  c.restore();
}

/** The unlit lantern: black glass, cold rim; `drink` = it is swallowing light. */
function lantern(drink: boolean) {
  return (c: Ctx): void => {
    c.save();
    c.scale(3, 3);
    c.strokeStyle = OUT;
    c.lineWidth = 1.2;
    circle(c, 0, 2.2, 2);
    c.stroke();
    c.fillStyle = U.ink;
    c.beginPath();
    c.moveTo(-4.5, 5);
    c.lineTo(4.5, 5);
    c.lineTo(3, 3.2);
    c.lineTo(-3, 3.2);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(-4.2, 5);
    c.lineTo(4.2, 5);
    c.lineTo(5, 14);
    c.lineTo(-5, 14);
    c.closePath();
    c.fillStyle = drink
      ? radial(c, 0, 9.5, 0.3, 7, [
          [0, U.void],
          [0.45, U.violet],
          [0.8, U.rim2],
          [1, U.rim],
        ])
      : radial(c, 0, 9.5, 0.3, 7, [
          [0, U.void],
          [0.7, U.ink],
          [1, U.violet],
        ]);
    c.fill();
    c.lineWidth = 0.9;
    c.strokeStyle = withAlpha(U.rim, 0.9);
    c.stroke();
    // a flame drawn in negative: a black tongue with a pale edge
    c.beginPath();
    c.moveTo(0, 12);
    c.quadraticCurveTo(2.4, 9.5, 0, 6.2);
    c.quadraticCurveTo(-2.4, 9.5, 0, 12);
    c.fillStyle = U.void;
    c.fill();
    c.lineWidth = 0.5;
    c.strokeStyle = withAlpha(U.bone, drink ? 1 : 0.7);
    c.stroke();
    c.fillStyle = U.ink;
    c.beginPath();
    c.moveTo(-5.5, 14);
    c.lineTo(5.5, 14);
    c.lineTo(4, 16.5);
    c.lineTo(-4, 16.5);
    c.closePath();
    c.fill();
    c.strokeStyle = withAlpha(U.rim, 0.6);
    c.lineWidth = 0.5;
    c.stroke();
    c.restore();
  };
}

/** A curl of shadow smoke (tinted and faded by the view). */
function smoke(seed: number) {
  return (c: Ctx): void => {
    const rnd = seeded(seed);
    for (let i = 0; i < 5; i++) {
      const x = (rnd() - 0.5) * 14;
      const y = (rnd() - 0.5) * 10;
      const r = 7 + rnd() * 6;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, withAlpha(U.deep, 0.75));
      g.addColorStop(0.6, withAlpha(U.ink, 0.45));
      g.addColorStop(1, withAlpha(U.ink, 0));
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.strokeStyle = withAlpha(U.rim2, 0.25);
    c.lineWidth = 0.8;
    c.beginPath();
    c.arc(0, 0, 9, -2.4, -0.6);
    c.stroke();
  };
}

/** A grasping hand rising from the floor (anchor at the wrist on the ground). */
function hand(open: number) {
  return (c: Ctx): void => {
    c.save();
    // the pool it rises from
    c.fillStyle = radial(c, 0, 0, 2, 26, [
      [0, withAlpha(U.void, 0.95)],
      [0.7, withAlpha(U.ink, 0.6)],
      [1, withAlpha(U.ink, 0)],
    ]);
    ellipse(c, 0, 0, 26, 9);
    c.fill();
    // arm
    c.beginPath();
    c.moveTo(-6, 0);
    c.quadraticCurveTo(-7, -16, -5, -24);
    c.lineTo(5, -24);
    c.quadraticCurveTo(7, -14, 6, 0);
    c.closePath();
    c.fillStyle = linear(c, -6, 0, 6, 0, [
      [0, U.deep],
      [1, U.void],
    ]);
    c.fill();
    outline(c, 1.1);
    // fingers: long, crooked, spread by `open`
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * (0.22 + open * 0.2);
      const len = i === 0 || i === 4 ? 12 : 17;
      const bx = -4 + i * 2;
      c.beginPath();
      c.moveTo(bx, -24);
      const kx = bx + Math.cos(a) * len * 0.55;
      const ky = -24 + Math.sin(a) * len * 0.55;
      c.lineTo(kx, ky);
      c.lineTo(kx + Math.cos(a + 0.5 - open * 0.4) * len * 0.5, ky + Math.sin(a + 0.5 - open * 0.4) * len * 0.5);
      c.lineCap = 'round';
      c.lineWidth = 3.6;
      c.strokeStyle = OUT;
      c.stroke();
      c.lineWidth = 2;
      c.strokeStyle = U.deep;
      c.stroke();
      c.lineWidth = 0.6;
      c.strokeStyle = withAlpha(U.rim, 0.8);
      c.stroke();
    }
    c.restore();
  };
}

// ------------------------------------------------------------------- the arena

/** A ward-lamp on an iron post; lit = Wick's amber. */
function lamp(lit: boolean) {
  return (c: Ctx): void => {
    // base stone
    c.fillStyle = U.stone3;
    ellipse(c, 0, 0, 15, 6);
    c.fill();
    outline(c, 1.2);
    // post
    c.fillStyle = '#1c1824';
    c.fillRect(-2.6, -44, 5.2, 44);
    c.strokeStyle = OUT;
    c.lineWidth = 1.2;
    c.strokeRect(-2.6, -44, 5.2, 44);
    // cage
    c.beginPath();
    c.moveTo(-8, -48);
    c.lineTo(8, -48);
    c.lineTo(10, -66);
    c.lineTo(-10, -66);
    c.closePath();
    c.fillStyle = lit
      ? radial(c, 0, -57, 1, 11, [
          [0, '#fff2c8'],
          [0.45, U.amber2],
          [1, U.amberDeep],
        ])
      : radial(c, 0, -57, 1, 11, [
          [0, '#1a1426'],
          [1, '#0c0912'],
        ]);
    c.fill();
    outline(c, 1.3);
    c.strokeStyle = lit ? withAlpha('#3a2410', 0.9) : withAlpha(U.mid, 0.8);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, -48);
    c.lineTo(0, -66);
    c.moveTo(-5, -48);
    c.lineTo(-6, -66);
    c.moveTo(5, -48);
    c.lineTo(6, -66);
    c.stroke();
    // cap and ring
    c.fillStyle = '#16121e';
    c.beginPath();
    c.moveTo(-12, -66);
    c.lineTo(12, -66);
    c.lineTo(0, -75);
    c.closePath();
    c.fill();
    outline(c, 1.2);
    c.strokeStyle = OUT;
    c.lineWidth = 1.4;
    circle(c, 0, -77.5, 2.6);
    c.stroke();
    if (!lit) {
      // a curl of smoke from the snuffed wick
      c.strokeStyle = withAlpha(U.bone2, 0.5);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, -60);
      c.quadraticCurveTo(4, -64, 0, -68);
      c.stroke();
    }
  };
}

/** A warded door: a stone arch with an iron-bound door; open = black inside with cold light. */
function door(open: boolean) {
  return (c: Ctx): void => {
    // arch stones
    c.beginPath();
    c.moveTo(-24, 0);
    c.lineTo(-24, -42);
    c.arc(0, -42, 24, Math.PI, 0);
    c.lineTo(24, 0);
    c.closePath();
    c.fillStyle = linear(c, -24, 0, 24, 0, [
      [0, U.stone2],
      [0.5, U.stone3],
      [1, U.stone],
    ]);
    c.fill();
    outline(c, 1.6);
    // doorway
    c.beginPath();
    c.moveTo(-16, 0);
    c.lineTo(-16, -40);
    c.arc(0, -40, 16, Math.PI, 0);
    c.lineTo(16, 0);
    c.closePath();
    if (open) {
      c.fillStyle = radial(c, 0, -22, 2, 40, [
        [0, '#f2ecff'],
        [0.25, U.rim],
        [0.6, U.mid],
        [1, U.void],
      ]);
      c.fill();
      outline(c, 1.4);
      // the door itself swung inward: a sliver
      c.fillStyle = '#2a1f2a';
      c.fillRect(-16, -52, 5, 52);
    } else {
      c.fillStyle = linear(c, -16, 0, 16, 0, [
        [0, '#2b1f26'],
        [0.5, '#3b2a2c'],
        [1, '#241a20'],
      ]);
      c.fill();
      outline(c, 1.4);
      // planks and bands
      c.strokeStyle = withAlpha(OUT, 0.8);
      c.lineWidth = 1;
      for (const x of [-8, 0, 8]) {
        c.beginPath();
        c.moveTo(x, -54);
        c.lineTo(x, 0);
        c.stroke();
      }
      c.strokeStyle = '#4a4656';
      c.lineWidth = 2.2;
      for (const y of [-12, -36]) {
        c.beginPath();
        c.moveTo(-16, y);
        c.lineTo(16, y);
        c.stroke();
      }
    }
    // keystone
    c.fillStyle = U.stone3;
    c.beginPath();
    c.moveTo(-5, -68);
    c.lineTo(5, -68);
    c.lineTo(3.5, -60);
    c.lineTo(-3.5, -60);
    c.closePath();
    c.fill();
    outline(c, 1.1);
  };
}

/** The ward glyph of each of the ten doors (one per boss of the Undercroft). */
function glyph(i: number) {
  return (c: Ctx): void => {
    c.strokeStyle = U.amber2;
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    switch (i) {
      case 0: // Mossjaw: a lily pad
        c.arc(0, 0, 7, 0.4, TAU - 0.4);
        c.lineTo(0, 0);
        c.closePath();
        break;
      case 1: // Abbess: a candle
        c.moveTo(-3, 8);
        c.lineTo(-3, -2);
        c.lineTo(3, -2);
        c.lineTo(3, 8);
        c.moveTo(0, -4);
        c.quadraticCurveTo(3, -7, 0, -10);
        c.quadraticCurveTo(-3, -7, 0, -4);
        break;
      case 2: // Sexton: a bell
        c.moveTo(-7, 6);
        c.quadraticCurveTo(-6, -8, 0, -8);
        c.quadraticCurveTo(6, -8, 7, 6);
        c.closePath();
        c.moveTo(0, 6);
        c.lineTo(0, 9);
        break;
      case 3: // Prior: a shield
        c.moveTo(-7, -8);
        c.lineTo(7, -8);
        c.lineTo(7, 0);
        c.quadraticCurveTo(5, 7, 0, 10);
        c.quadraticCurveTo(-5, 7, -7, 0);
        c.closePath();
        break;
      case 4: // Veyra: a pane
        c.moveTo(0, -10);
        c.lineTo(8, 0);
        c.lineTo(0, 10);
        c.lineTo(-8, 0);
        c.closePath();
        c.moveTo(0, -10);
        c.lineTo(0, 10);
        break;
      case 5: // Grist: a millstone
        c.arc(0, 0, 8, 0, TAU);
        c.moveTo(3, 0);
        c.arc(0, 0, 3, 0, TAU);
        break;
      case 6: // Canticle: pipes
        for (let k = -2; k <= 2; k++) {
          c.moveTo(k * 3.5, 8);
          c.lineTo(k * 3.5, -8 + Math.abs(k) * 3);
        }
        break;
      case 7: // Sorrel: a thorn rose
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * TAU;
          c.moveTo(0, 0);
          c.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
        }
        break;
      case 8: // the Wyrd Three: three knots
        for (let k = 0; k < 3; k++) {
          const a = -Math.PI / 2 + (k / 3) * TAU;
          c.moveTo(Math.cos(a) * 5 + 3, Math.sin(a) * 5);
          c.arc(Math.cos(a) * 5, Math.sin(a) * 5, 3, 0, TAU);
        }
        break;
      default: // Umbra: a lantern drawn in negative
        c.moveTo(-5, -6);
        c.lineTo(5, -6);
        c.lineTo(6, 7);
        c.lineTo(-6, 7);
        c.closePath();
        c.moveTo(0, 4);
        c.quadraticCurveTo(2.5, 0, 0, -3);
        c.quadraticCurveTo(-2.5, 0, 0, 4);
    }
    c.stroke();
  };
}

/** A wide soft disc (lights, the darkness's holes). */
function soft(c: Ctx): void {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.4)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(-64, -64, 128, 128);
}

/** A spark of ash (trail eruptions, the dawn). */
function ash(c: Ctx): void {
  glow(c, 0, 0, 10, U.rim2, 0.9);
  c.fillStyle = U.bone;
  circle(c, 0, 0, 2.2);
  c.fill();
}

/** A shaft of dawn light (the defeat). */
function dawn(c: Ctx): void {
  const g = c.createLinearGradient(0, -300, 0, 0);
  g.addColorStop(0, 'rgba(255,240,200,0)');
  g.addColorStop(0.5, 'rgba(255,226,160,0.35)');
  g.addColorStop(1, 'rgba(255,214,140,0.6)');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-40, -300);
  c.lineTo(40, -300);
  c.lineTo(90, 0);
  c.lineTo(-90, 0);
  c.closePath();
  c.fill();
}

export function umbraSprites(): Record<string, SpriteDef> {
  const s: Record<string, SpriteDef> = {
    umbra_cloak: { w: 120, h: 110, ax: 0.5, ay: 94 / 110, draw: cloak(0), flash: true, shadow: 46 },
    umbra_cloak_b: { w: 126, h: 110, ax: 0.5, ay: 94 / 110, draw: cloak(2), flash: true, shadow: 46 },
    umbra_head: { w: 150, h: 140, ax: 0.5, ay: 128 / 140, draw: head('open'), flash: true },
    umbra_head_wide: { w: 150, h: 140, ax: 0.5, ay: 128 / 140, draw: head('wide'), flash: true },
    umbra_head_shut: { w: 150, h: 140, ax: 0.5, ay: 128 / 140, draw: head('shut'), flash: true },
    umbra_staff: { w: 60, h: 180, ax: 12 / 60, ay: 140 / 180, draw: staff },
    umbra_lantern: { w: 36, h: 56, ax: 0.5, ay: 0.08, draw: lantern(false) },
    umbra_lantern_drink: { w: 36, h: 56, ax: 0.5, ay: 0.08, draw: lantern(true) },
    umbra_smoke_a: { w: 40, h: 36, ax: 0.5, ay: 0.5, draw: smoke(3) },
    umbra_smoke_b: { w: 40, h: 36, ax: 0.5, ay: 0.5, draw: smoke(8) },
    umbra_hand_a: { w: 56, h: 52, ax: 0.5, ay: 40 / 52, draw: hand(0) },
    umbra_hand_b: { w: 56, h: 52, ax: 0.5, ay: 40 / 52, draw: hand(1) },
    umbra_lamp_lit: { w: 34, h: 86, ax: 0.5, ay: 78 / 86, draw: lamp(true) },
    umbra_lamp_out: { w: 34, h: 86, ax: 0.5, ay: 78 / 86, draw: lamp(false) },
    umbra_door: { w: 54, h: 74, ax: 0.5, ay: 70 / 74, draw: door(false) },
    umbra_door_open: { w: 54, h: 74, ax: 0.5, ay: 70 / 74, draw: door(true) },
    umbra_soft: { w: 128, h: 128, ax: 0.5, ay: 0.5, draw: soft },
    umbra_ash: { w: 22, h: 22, ax: 0.5, ay: 0.5, draw: ash },
    umbra_dawn: { w: 182, h: 302, ax: 0.5, ay: 300 / 302, draw: dawn },
  };
  for (let i = 0; i < 10; i++) s['umbra_glyph' + i] = { w: 24, h: 24, ax: 0.5, ay: 0.5, draw: glyph(i) };
  return s;
}

/** Dark stone flags with faint ward scratches (repeating 256 tile). */
export function umbraGroundTile(): HTMLCanvasElement {
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = N;
  cv.height = N;
  const c = cv.getContext('2d')!;
  c.fillStyle = U.stone;
  c.fillRect(0, 0, N, N);
  const rnd = seeded(1010);
  // flagstones
  const rows = 4;
  for (let r = 0; r < rows; r++) {
    const y0 = (r * N) / rows;
    const off = r % 2 ? N / 8 : 0;
    for (let k = -1; k < 4; k++) {
      const x0 = off + (k * N) / 4;
      const sh = 0.85 + rnd() * 0.3;
      c.fillStyle = withAlpha(rnd() < 0.5 ? U.stone2 : '#1e1828', 0.9 * sh);
      c.fillRect(x0 + 2, y0 + 2, N / 4 - 4, N / rows - 4);
      c.strokeStyle = 'rgba(0,0,0,0.55)';
      c.lineWidth = 2;
      c.strokeRect(x0 + 1, y0 + 1, N / 4 - 2, N / rows - 2);
      c.strokeStyle = 'rgba(120,100,160,0.07)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x0 + 3, y0 + 3);
      c.lineTo(x0 + N / 4 - 3, y0 + 3);
      c.stroke();
    }
  }
  // worn scratches and old soot
  for (let i = 0; i < 26; i++) {
    const x = rnd() * N;
    const y = rnd() * N;
    c.strokeStyle = `rgba(150,130,190,${0.04 + rnd() * 0.05})`;
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (rnd() - 0.5) * 18, y + (rnd() - 0.5) * 18);
    c.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const x = rnd() * N;
    const y = rnd() * N;
    const g = c.createRadialGradient(x, y, 0, x, y, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - 30, y - 30, 60, 60);
  }
  return cv;
}

/** Gentle fall-off around the hero (the real darkness is the level's own overlay). */
export function umbraVignette(): HTMLCanvasElement {
  const N = 512;
  const cv = document.createElement('canvas');
  cv.width = N;
  cv.height = N;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(N / 2, N / 2, N * 0.22, N / 2, N / 2, N / 2);
  g.addColorStop(0, 'rgba(4,2,8,0)');
  g.addColorStop(1, 'rgba(4,2,8,0.45)');
  c.fillStyle = g;
  c.fillRect(0, 0, N, N);
  return cv;
}

// Umbra and the Undercroft Heart, painted with Canvas2D (baked into the level atlas).
//
// Umbra is Wick turned inside out: the same bent hat, cloak and crook staff,
// three times his height, a hole cut in the world with a cold pale contour
// round every part of it, so it reads on a lit floor and in the dark. Wick's
// amber appears only in his own light and the ward-lamps. Palette: near-black
// violet, bone, and (phase 3) the ten colours of the wards he broke.
import type { SpriteDef } from '../../../../art/atlas';
import { circle, ellipse, glow, linear, radial, roundRect, seeded, TAU, withAlpha, type Ctx } from '../../../../art/draw';

export const U = {
  void: '#050209',
  ink: '#0b0614',
  deep: '#150b26',
  violet: '#2c1a4a',
  mid: '#5a4290',
  rim: '#d9d0ff',
  rim2: '#9d8cff',
  bone: '#f1ead9',
  bone2: '#b3a690',
  stone: '#241d36',
  stone2: '#302747',
  stone3: '#3d3358',
  brass: '#8d6a38',
  amber: '#ffb347',
  amber2: '#ffd88a',
  amberDeep: '#c46a1c',
};

/** The colour of each ward's door, in the order of the descent. */
export const WARD_COL = ['#7fe06a', '#fff0b0', '#62d9c4', '#86a8ff', '#d4f6ff', '#dba673', '#ffc93c', '#ff8f70', '#bd8cff', '#ffffff'];

const OUT = '#030106';

function outline(c: Ctx, w = 1.6, col = OUT): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}

/** Strokes several paths wide and pale: whatever is filled over them next keeps a contour of light. */
function contour(c: Ctx, paths: ((c: Ctx) => void)[], w = 0.8, a = 1): void {
  for (const [lw, al] of [
    [w * 2 + 3.4, 0.14 * a],
    [w * 2 + 1.5, 0.3 * a],
    [w * 2, 0.95 * a],
  ]) {
    c.lineWidth = lw;
    c.strokeStyle = withAlpha(al > 0.9 ? U.rim : U.rim2, al);
    for (const p of paths) {
      p(c);
      c.stroke();
    }
  }
}

// ------------------------------------------------------------------- Umbra
// (drawn in Wick's own units, then scaled by 3; it faces right)

/** The cloak outline. `rag` 0 = Wick's neat hem, 1 = torn, 2 = tongues of black fire. */
function cloakPath(rag: number, beat: number) {
  return (c: Ctx): void => {
    const rnd = seeded(31 + rag * 13);
    const w = 16 + rag * 2.4;
    const s = beat ? 1 : -1;
    c.beginPath();
    c.moveTo(-7.5, -29);
    c.bezierCurveTo(-11, -20, -w + 2, -12, -w - s * 0.8, -1);
    const n = 7;
    const span = w * 2;
    for (let i = 0; i < n; i++) {
      const x0 = -w + (span * (i + 0.5)) / n + s * (i % 2 ? 0.9 : -0.9);
      const x1 = -w + (span * (i + 1)) / n;
      const drop = [2.2, 5.5, 8.5][rag] * (0.6 + rnd() * 0.6);
      c.quadraticCurveTo(x0 - 1.4, 1 + drop * 0.4, x0, drop);
      c.quadraticCurveTo(x0 + 1.2, -1 + drop * 0.2, x1, -1 - rag * 1.2 * rnd());
    }
    c.bezierCurveTo(w - 2, -12, 11, -20, 7.5, -29);
    c.closePath();
  };
}

function cloak(rag: number, beat: number) {
  return (c: Ctx): void => {
    const path = cloakPath(rag, beat);
    c.save();
    c.scale(3, 3);
    contour(c, [path]);
    path(c);
    c.fillStyle = linear(c, 0, -29, 0, 6, [
      [0, U.deep],
      [0.4, U.ink],
      [1, U.void],
    ]);
    c.fill();
    c.save();
    path(c);
    c.clip();
    // it is a hole, not a cloth: far away inside it, a few cold stars
    const rnd = seeded(77);
    for (let i = 0; i < 5; i++) glow(c, (rnd() - 0.5) * 24, -24 + rnd() * 22, 6 + rnd() * 5, U.violet, 0.75);
    for (let i = 0; i < 26; i++) {
      c.fillStyle = withAlpha(U.rim, 0.25 + rnd() * 0.5);
      circle(c, (rnd() - 0.5) * 32, -27 + rnd() * 28, 0.18 + rnd() * 0.24);
      c.fill();
    }
    // folds
    c.lineWidth = 0.8;
    c.strokeStyle = withAlpha(U.mid, 0.55);
    for (const fx of [-9, -3, 4, 10]) {
      c.beginPath();
      c.moveTo(fx * 0.4, -26);
      c.quadraticCurveTo(fx * 0.8, -14, fx * 1.1, 0);
      c.stroke();
    }
    c.restore();
    // the clasp: Wick's amber gone to bone
    c.fillStyle = U.bone2;
    circle(c, 1, -25, 2);
    c.fill();
    outline(c, 0.6);
    c.restore();
  };
}

const brimPath = (c: Ctx): void => ellipse(c, 0, -14.5, 22.5, 5.6, -0.07);
const facePath = (c: Ctx): void => circle(c, 1.8, -8.4, 7.8);
const crownPath = (c: Ctx): void => {
  c.beginPath();
  c.moveTo(-11, -15.5);
  c.bezierCurveTo(-9.5, -26, -8.5, -33, -15, -39.5);
  c.quadraticCurveTo(-19, -42.5, -24, -38);
  c.quadraticCurveTo(-21, -47.5, -10.5, -45);
  c.bezierCurveTo(3, -40, 8, -27, 11.5, -15.5);
  c.closePath();
};

/** The head: Wick's bent hat over a face of nothing. The broken pane in it is its own sprite. */
function head(c: Ctx): void {
  c.save();
  c.scale(3, 3);
  contour(c, [brimPath, facePath, crownPath]);
  brimPath(c);
  c.fillStyle = U.ink;
  c.fill();
  facePath(c);
  c.fillStyle = radial(c, 3, -8.5, 0.5, 8.5, [
    [0, '#000000'],
    [0.7, U.void],
    [1, U.deep],
  ]);
  c.fill();
  crownPath(c);
  c.fillStyle = linear(c, -12, -44, 10, -15, [
    [0, U.violet],
    [0.45, U.deep],
    [1, U.void],
  ]);
  c.fill();
  // creases in the hat
  c.strokeStyle = withAlpha(U.mid, 0.7);
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(-12, -37);
  c.quadraticCurveTo(-7, -38, -3, -35);
  c.moveTo(-8, -30);
  c.quadraticCurveTo(-3, -31, 2, -28);
  c.stroke();
  // Wick's amber band, drained to bone
  c.beginPath();
  c.moveTo(-10.6, -16.4);
  c.quadraticCurveTo(0, -13, 11.2, -16.4);
  c.lineTo(9.9, -20.4);
  c.quadraticCurveTo(0, -17.2, -10, -20.4);
  c.closePath();
  c.fillStyle = linear(c, -11, 0, 11, 0, [
    [0, U.bone2],
    [0.7, U.bone],
    [1, U.bone2],
  ]);
  c.fill();
  outline(c, 0.6);
  // front of the brim, over the brow
  c.beginPath();
  c.ellipse(0, -14.5, 22.2, 5.4, -0.07, 0.02 * Math.PI, 0.98 * Math.PI);
  c.quadraticCurveTo(0, -11.5, 22, -14.8);
  c.closePath();
  c.fillStyle = linear(c, -21, 0, 21, 0, [
    [0, U.ink],
    [1, U.violet],
  ]);
  c.fill();
  c.strokeStyle = withAlpha(U.rim, 0.85);
  c.lineWidth = 0.8;
  c.beginPath();
  c.ellipse(0, -14.6, 21.6, 5.1, -0.07, 0.06 * Math.PI, 0.94 * Math.PI);
  c.stroke();
  c.restore();
}

/**
 * Where a face should be: one pane of a broken lantern, and a violet flame guttering behind it.
 * open = burning low; wide = flaring out through the break; narrow = blown flat; shut = an ember.
 */
function face(kind: 'open' | 'wide' | 'narrow' | 'shut') {
  const F = {
    open: { h: 8.2, w: 3.1, lean: 0.9, glow: 9, lit: 0.8 },
    wide: { h: 12.6, w: 4, lean: -1.4, glow: 13, lit: 1 },
    narrow: { h: 6, w: 3.2, lean: 3.6, glow: 9, lit: 0.7 },
    shut: { h: 1.6, w: 1, lean: 0.2, glow: 4, lit: 0.25 },
  }[kind];
  // a lantern's window, narrower above, its upper corner knocked out
  const pane = (c: Ctx): void => {
    c.beginPath();
    c.moveTo(-4, -5.6);
    c.lineTo(0.7, -5.9);
    c.lineTo(1.5, -3.1);
    c.lineTo(3, -3.9);
    c.lineTo(3.3, -1.3);
    c.lineTo(5.2, -1.9);
    c.lineTo(5.9, 5);
    c.lineTo(-5.8, 5.2);
    c.closePath();
  };
  const tongue = (c: Ctx, m: number): void => {
    const h = F.h * m;
    const w = F.w * m;
    c.beginPath();
    c.moveTo(0, 4.4);
    c.bezierCurveTo(-w * 1.3, 4.2, -w * 1.2, 4.4 - h * 0.45, F.lean * m, 4.4 - h);
    c.bezierCurveTo(w * 0.5 + F.lean * 0.4, 4.4 - h * 0.5, w * 1.5, 4.2, 0, 4.4);
    c.closePath();
  };
  return (c: Ctx): void => {
    c.save();
    c.scale(3, 3);
    glow(c, 0, 1, F.glow, U.rim2, 0.7 * F.lit);
    // glass lit from within, dark at its edges, so the flame is the brightest thing
    pane(c);
    c.fillStyle = radial(c, 0.4, 1.6, 0.5, 7.4, [
      [0, kind === 'shut' ? U.violet : '#8a63ff'],
      [0.5, kind === 'shut' ? U.deep : '#5a35c4'],
      [1, '#1c0f3c'],
    ]);
    c.fill();
    c.lineWidth = 0.8;
    c.strokeStyle = U.rim2;
    c.lineJoin = 'round';
    c.stroke();
    // two cracks from the blow, kept off the flame
    c.beginPath();
    c.moveTo(1.5, -3.1);
    c.lineTo(-1.6, -2.2);
    c.lineTo(-5.3, 0.6);
    c.moveTo(3.3, -1.3);
    c.lineTo(3.4, 1.6);
    c.lineTo(5.7, 3.2);
    c.lineWidth = 0.7;
    c.strokeStyle = U.void;
    c.stroke();
    c.shadowColor = '#b79bff';
    c.shadowBlur = 14;
    tongue(c, 1);
    c.fillStyle = '#c9b2ff';
    c.fill();
    c.shadowBlur = 0;
    tongue(c, 0.7);
    c.fillStyle = '#ffffff';
    c.fill();
    c.restore();
  };
}

/** The free arm: a ragged sleeve, a thin forearm bent at the elbow, talons. Pivot at the shoulder, hanging down. */
function arm(open: boolean) {
  const sleeve = (c: Ctx): void => {
    c.beginPath();
    c.moveTo(-3.4, -2);
    c.bezierCurveTo(-7, 4, -7.4, 9, -8.6, 14.5);
    c.quadraticCurveTo(-6.4, 12.4, -5, 16.2);
    c.quadraticCurveTo(-3.2, 13, -1.2, 17.6);
    c.quadraticCurveTo(0.4, 13.4, 2.6, 15);
    c.bezierCurveTo(3.4, 10, 4, 4, 3, -2);
    c.closePath();
  };
  const fore = (c: Ctx): void => {
    c.beginPath();
    c.moveTo(-4.4, 10);
    c.quadraticCurveTo(-5.4, 17, -1.6, 22.5);
    c.quadraticCurveTo(0.6, 24, 2, 22);
    c.quadraticCurveTo(-1.4, 16, -0.6, 10);
    c.closePath();
  };
  const talons = (c: Ctx): void => {
    c.beginPath();
    for (let i = 0; i < 5; i++) {
      const s = i - 2;
      const a = Math.PI / 2 - 0.35 - s * (open ? 0.42 : 0.17);
      const l = [6, 8.4, 9.2, 8.2, 5.6][i];
      const bx = 0.4 + Math.cos(a) * 1.2;
      const by = 22.4 + Math.sin(a) * 1;
      const kx = bx + Math.cos(a) * l * 0.55;
      const ky = by + Math.sin(a) * l * 0.55;
      const b = a - (open ? 0.35 : 0.8);
      const nx = -Math.sin(a) * 0.95;
      const ny = Math.cos(a) * 0.95;
      // each finger tapers to a point
      c.moveTo(bx + nx, by + ny);
      c.lineTo(kx + nx * 0.9, ky + ny * 0.9);
      c.lineTo(kx + Math.cos(b) * l * 0.62, ky + Math.sin(b) * l * 0.62);
      c.lineTo(kx - nx * 0.7, ky - ny * 0.7);
      c.lineTo(bx - nx, by - ny);
      c.closePath();
    }
  };
  return (c: Ctx): void => {
    c.save();
    c.scale(3, 3);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    contour(c, [talons, fore, sleeve], 0.7);
    c.fillStyle = U.void;
    talons(c);
    c.fill();
    fore(c);
    c.fill();
    sleeve(c);
    c.fillStyle = linear(c, 0, -2, 0, 17, [
      [0, U.deep],
      [1, U.void],
    ]);
    c.fill();
    c.lineWidth = 0.7;
    c.strokeStyle = withAlpha(U.mid, 0.6);
    c.beginPath();
    c.moveTo(-1, 1);
    c.quadraticCurveTo(-3.6, 7, -4.6, 13);
    c.stroke();
    c.restore();
  };
}

/** The crook staff: Wick's, gnarled and black. */
function staff(c: Ctx): void {
  c.save();
  c.scale(3, 3);
  const path = (): void => {
    c.beginPath();
    c.moveTo(0, 12);
    c.lineTo(0.6, -20);
    c.lineTo(-0.4, -34);
    c.quadraticCurveTo(0, -44, 8, -44);
    c.quadraticCurveTo(14, -44, 13, -38.5);
  };
  for (const [w, col] of [
    [5, withAlpha(U.rim2, 0.25)],
    [3.5, withAlpha(U.rim, 0.95)],
    [2, U.ink],
  ] as [number, string][]) {
    path();
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  // the hand that holds it
  c.beginPath();
  c.ellipse(0, 0, 3.8, 3, 0, 0, TAU);
  c.lineWidth = 1.5;
  c.strokeStyle = U.rim;
  c.stroke();
  c.fillStyle = U.void;
  c.fill();
  c.restore();
}

/** The unlit lantern: black glass; `drink` = it is swallowing light. */
function lantern(drink: boolean) {
  return (c: Ctx): void => {
    c.save();
    c.scale(3, 3);
    c.strokeStyle = U.rim;
    c.lineWidth = 1.1;
    circle(c, 0, 2.2, 1.8);
    c.stroke();
    const body = (): void => {
      c.beginPath();
      c.moveTo(-3.2, 3.4);
      c.lineTo(3.2, 3.4);
      c.lineTo(4.6, 5.2);
      c.lineTo(5.2, 14);
      c.lineTo(5.4, 16.4);
      c.lineTo(-5.4, 16.4);
      c.lineTo(-5.2, 14);
      c.lineTo(-4.6, 5.2);
      c.closePath();
    };
    body();
    c.lineWidth = 2.6;
    c.strokeStyle = withAlpha(U.rim2, 0.4);
    c.stroke();
    c.lineWidth = 1.5;
    c.strokeStyle = U.rim;
    c.stroke();
    c.fillStyle = drink
      ? radial(c, 0, 9.6, 1.4, 7, [
          [0, '#000000'],
          [0.3, U.violet],
          [0.55, U.rim2],
          [1, '#ffffff'],
        ])
      : radial(c, 0, 9.6, 0.3, 7.5, [
          [0, '#000000'],
          [0.7, U.ink],
          [1, U.violet],
        ]);
    c.fill();
    // a flame drawn in negative: a black tongue with a pale edge
    c.beginPath();
    c.moveTo(0, 13.2);
    c.quadraticCurveTo(3.2, 10, 0, 5.6);
    c.quadraticCurveTo(-3.2, 10, 0, 13.2);
    c.fillStyle = '#000000';
    c.fill();
    c.lineWidth = 0.6;
    c.strokeStyle = withAlpha(U.bone, drink ? 1 : 0.75);
    c.stroke();
    c.restore();
  };
}

/** The whole figure as one flat shape (its shadow on the floor, and Wick's reflection). */
function figure(c: Ctx, fill: string): void {
  const paint = (): void => {
    c.save();
    c.translate(0, -6);
    c.scale(3, 3);
    cloakPath(1, 0)(c);
    c.fill();
    c.restore();
    c.save();
    c.translate(1, -78);
    c.scale(3, 3);
    brimPath(c);
    c.fill();
    facePath(c);
    c.fill();
    crownPath(c);
    c.fill();
    c.restore();
    c.save();
    c.translate(30, -42);
    c.scale(3, 3);
    c.lineWidth = 2.6;
    c.strokeStyle = fill;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 12);
    c.lineTo(0.6, -20);
    c.lineTo(-0.4, -34);
    c.quadraticCurveTo(0, -44, 8, -44);
    c.quadraticCurveTo(14, -44, 13, -38.5);
    c.stroke();
    c.beginPath();
    c.rect(8.5, -36, 9, 11);
    c.fill();
    c.restore();
  };
  c.fillStyle = fill;
  paint();
}

/** Backlight: the figure's outline blurred into a cold flame that stands behind it. */
function aura(c: Ctx): void {
  c.save();
  c.shadowColor = '#8f78ff';
  for (const b of [70, 36, 16]) {
    c.shadowBlur = b;
    figure(c, '#4a34a0');
  }
  c.restore();
}

/** The black flame on its hat's tip, the wick unmade (additive, so only its pale edge is drawn). */
function flame(k: number) {
  return (c: Ctx): void => {
    const w = [11, 9, 12][k];
    const h = [44, 52, 47][k];
    const sway = [5, -6, 1][k];
    const path = (m: number): void => {
      c.beginPath();
      c.moveTo(0, 3);
      c.bezierCurveTo(-w * m, -4, -w * 0.9 * m, -h * 0.4 * m, sway, -h * m);
      c.bezierCurveTo(w * 0.7 * m + sway * 0.4, -h * 0.45 * m, w * m, -4, 0, 3);
      c.closePath();
    };
    glow(c, 0, -h * 0.3, 26, U.rim2, 0.6);
    path(1);
    c.fillStyle = withAlpha(U.rim2, 0.75);
    c.fill();
    path(0.78);
    c.fillStyle = '#ffffff';
    c.fill();
  };
}

/** A curl of shadow smoke. */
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
    c.strokeStyle = withAlpha(U.rim2, 0.4);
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
    c.fillStyle = radial(c, 0, 0, 2, 26, [
      [0, withAlpha(U.void, 0.95)],
      [0.7, withAlpha(U.ink, 0.6)],
      [1, withAlpha(U.ink, 0)],
    ]);
    ellipse(c, 0, 0, 26, 9);
    c.fill();
    const armP = (): void => {
      c.beginPath();
      c.moveTo(-6, 0);
      c.quadraticCurveTo(-8, -14, -6, -24);
      c.lineTo(6, -24);
      c.quadraticCurveTo(8, -14, 6, 0);
    };
    const fing = (): void => {
      c.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * (0.22 + open * 0.22);
        const len = i === 0 || i === 4 ? 12 : 17;
        const bx = -4 + i * 2;
        const kx = bx + Math.cos(a) * len * 0.55;
        const ky = -24 + Math.sin(a) * len * 0.55;
        const b = a + (0.5 - open * 0.4) * (i < 2 ? 1 : -1);
        c.moveTo(bx, -23);
        c.lineTo(kx, ky);
        c.lineTo(kx + Math.cos(b) * len * 0.55, ky + Math.sin(b) * len * 0.55);
      }
    };
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = U.rim;
    c.lineWidth = 5.4;
    fing();
    c.stroke();
    c.lineWidth = 3;
    armP();
    c.stroke();
    c.strokeStyle = U.ink;
    c.lineWidth = 3;
    fing();
    c.stroke();
    armP();
    c.fillStyle = linear(c, 0, -24, 0, 0, [
      [0, U.ink],
      [1, U.void],
    ]);
    c.fill();
    c.restore();
  };
}

// ------------------------------------------------------------------- the arena

/** A ward-lamp on an iron post; lit = Wick's amber. */
function lamp(lit: boolean) {
  return (c: Ctx): void => {
    c.fillStyle = U.stone3;
    ellipse(c, 0, 0, 17, 7);
    c.fill();
    outline(c, 1.4);
    c.fillStyle = lit ? '#57412c' : U.stone2;
    ellipse(c, 0, -3, 11, 4.4);
    c.fill();
    outline(c, 1.2);
    // post
    c.fillStyle = linear(c, -3, 0, 3, 0, [
      [0, lit ? '#6b4a26' : '#3a3150'],
      [1, '#17111f'],
    ]);
    c.fillRect(-2.8, -46, 5.6, 44);
    c.strokeStyle = OUT;
    c.lineWidth = 1.2;
    c.strokeRect(-2.8, -46, 5.6, 44);
    // cage
    c.beginPath();
    c.moveTo(-8, -48);
    c.lineTo(8, -48);
    c.lineTo(11, -68);
    c.lineTo(-11, -68);
    c.closePath();
    c.fillStyle = lit
      ? radial(c, 0, -57, 1, 12, [
          [0, '#fffbe6'],
          [0.45, U.amber2],
          [1, U.amberDeep],
        ])
      : radial(c, 0, -57, 1, 11, [
          [0, '#1a1426'],
          [1, '#0c0912'],
        ]);
    c.fill();
    outline(c, 1.5, lit ? '#2a1606' : '#8d84ad');
    c.strokeStyle = lit ? withAlpha('#3a2410', 0.9) : withAlpha('#8d84ad', 0.6);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-3.4, -48);
    c.lineTo(-4.4, -68);
    c.moveTo(3.4, -48);
    c.lineTo(4.4, -68);
    c.stroke();
    if (lit) {
      c.beginPath();
      c.moveTo(0, -50);
      c.quadraticCurveTo(5, -56, 0, -65);
      c.quadraticCurveTo(-5, -56, 0, -50);
      c.fillStyle = '#ffffff';
      c.fill();
    }
    // cap and ring
    c.fillStyle = lit ? '#4a3220' : '#2a2338';
    c.beginPath();
    c.moveTo(-13, -68);
    c.lineTo(13, -68);
    c.lineTo(0, -78);
    c.closePath();
    c.fill();
    outline(c, 1.2);
    c.strokeStyle = lit ? U.brass : '#6d6488';
    c.lineWidth = 1.4;
    circle(c, 0, -80.5, 2.6);
    c.stroke();
  };
}

/** A small lamp on the rim wall. */
function sconce(lit: boolean) {
  return (c: Ctx): void => {
    c.fillStyle = lit ? '#5a4024' : '#2b2340';
    roundRect(c, -4, -4, 8, 12, 2);
    c.fill();
    outline(c, 1);
    circle(c, 0, -8, 6);
    c.fillStyle = lit
      ? radial(c, 0, -8, 0.5, 6, [
          [0, '#ffffff'],
          [0.5, U.amber2],
          [1, U.amberDeep],
        ])
      : '#100a1a';
    c.fill();
    outline(c, 1.2, lit ? '#2a1606' : '#4c4268');
  };
}

/** One ward's sign, about 26 across, filled in its colour over dark. */
function emblem(c: Ctx, i: number, col: string): void {
  const ink = '#0b0614';
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.fillStyle = col;
  c.strokeStyle = ink;
  c.lineWidth = 1.6;
  switch (i) {
    case 0: // Mossjaw: the toad's face
      for (const x of [-6.5, 6.5]) {
        circle(c, x, -6, 4.6);
        c.fill();
      }
      ellipse(c, 0, 2, 12.5, 8.5);
      c.fill();
      c.fillStyle = ink;
      for (const x of [-6.5, 6.5]) {
        circle(c, x, -6.4, 1.9);
        c.fill();
      }
      c.beginPath();
      c.moveTo(-9, 2.5);
      c.quadraticCurveTo(0, 8.5, 9, 2.5);
      c.stroke();
      break;
    case 1: // the Abbess: a candle
      c.fillRect(-4.6, -1.5, 9.2, 13);
      c.beginPath();
      c.moveTo(0, -3);
      c.quadraticCurveTo(6.4, -7, 0, -14);
      c.quadraticCurveTo(-6.4, -7, 0, -3);
      c.fill();
      c.beginPath();
      c.moveTo(-4.6, 2.5);
      c.quadraticCurveTo(-1.5, 8, 0.5, 2.5);
      c.stroke();
      break;
    case 2: // the Sexton: a bell
      c.beginPath();
      c.moveTo(-11, 7);
      c.quadraticCurveTo(-6.5, 4, -6.5, -4);
      c.quadraticCurveTo(-6, -12, 0, -12);
      c.quadraticCurveTo(6, -12, 6.5, -4);
      c.quadraticCurveTo(6.5, 4, 11, 7);
      c.closePath();
      c.fill();
      circle(c, 0, 10, 3);
      c.fill();
      break;
    case 3: // the Prior: a shield with a cross
      c.beginPath();
      c.moveTo(-10, -11);
      c.lineTo(10, -11);
      c.lineTo(10, 0);
      c.quadraticCurveTo(8, 9, 0, 13);
      c.quadraticCurveTo(-8, 9, -10, 0);
      c.closePath();
      c.fill();
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(0, -11);
      c.lineTo(0, 12);
      c.moveTo(-10, -3);
      c.lineTo(10, -3);
      c.stroke();
      break;
    case 4: // Veyra: a hand mirror
      ellipse(c, 0, -4, 8.5, 9.5);
      c.fill();
      c.fillRect(-1.8, 5, 3.6, 8.5);
      c.lineWidth = 1.5;
      ellipse(c, 0, -4, 5.6, 6.6);
      c.stroke();
      c.beginPath();
      c.moveTo(-2.4, -1);
      c.lineTo(2.4, -7);
      c.stroke();
      break;
    case 5: // Grist: a millstone
      circle(c, 0, 0, 12);
      c.fill();
      c.lineWidth = 1.7;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        c.beginPath();
        c.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
        c.lineTo(Math.cos(a + 0.4) * 10.5, Math.sin(a + 0.4) * 10.5);
        c.stroke();
      }
      c.fillStyle = ink;
      circle(c, 0, 0, 3);
      c.fill();
      break;
    case 6: // Canticle: organ pipes
      for (let k = -2; k <= 2; k++) {
        const h = 22 - Math.abs(k) * 5;
        c.fillRect(k * 5 - 2, 11 - h, 4, h);
      }
      break;
    case 7: // Mother Sorrel: a rose in thorns
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k / 5) * TAU;
        circle(c, Math.cos(a) * 6.4, Math.sin(a) * 6.4, 5.4);
        c.fill();
        c.stroke();
      }
      c.fillStyle = ink;
      circle(c, 0, 0, 3.4);
      c.fill();
      break;
    case 8: // the Wyrd Three: three knotted rings
      c.strokeStyle = col;
      c.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        const a = -Math.PI / 2 + (k / 3) * TAU;
        circle(c, Math.cos(a) * 5.6, Math.sin(a) * 5.6 + 1, 5.8);
        c.stroke();
      }
      break;
    default: // Umbra: Wick's own hat, and a flame under it
      c.beginPath();
      c.moveTo(-13, 3);
      c.lineTo(13, 3);
      c.lineTo(6, 0);
      c.quadraticCurveTo(3, -10, -7, -13);
      c.quadraticCurveTo(-4, -7, -6, 0);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(0.6, 4.4);
      c.quadraticCurveTo(5.4, 10.4, 0, 13.6);
      c.quadraticCurveTo(-5.4, 10.4, 0.6, 4.4);
      c.fill();
  }
  c.restore();
}

/** A ward's sign on a dark roundel. */
function sign(i: number) {
  return (c: Ctx): void => {
    const col = WARD_COL[i];
    circle(c, 0, 0, 20);
    c.fillStyle = 'rgba(8,4,16,0.94)';
    c.fill();
    outline(c, 2.4, col);
    emblem(c, i, col);
  };
}

/** One of the ten doors: a shared arch, but each frame grown over by its own ward. */
function door(i: number, open: boolean) {
  return (c: Ctx): void => {
    const col = WARD_COL[i];
    const rnd = seeded(400 + i);
    const outer = (): void => {
      c.beginPath();
      c.moveTo(-36, 0);
      c.lineTo(-36, -64);
      if (i === 3) {
        c.lineTo(-36, -100); // the Prior's gatehouse is square
        c.lineTo(36, -100);
      } else if (i === 9) {
        c.quadraticCurveTo(-34, -92, -12, -116); // Umbra's leans into a hat's peak
        c.quadraticCurveTo(26, -100, 36, -64);
      } else if (i === 1 || i === 6) {
        c.quadraticCurveTo(-34, -92, 0, -112); // chapel arches come to a point
        c.quadraticCurveTo(34, -92, 36, -64);
      } else c.arc(0, -64, 36, Math.PI, 0);
      c.lineTo(36, 0);
      c.closePath();
    };
    const inner = (): void => {
      c.beginPath();
      c.moveTo(-24, 0);
      c.lineTo(-24, -60);
      if (i === 1 || i === 6 || i === 9) {
        c.quadraticCurveTo(-22, -80, 0, -92);
        c.quadraticCurveTo(22, -80, 24, -60);
      } else c.arc(0, -60, 24, Math.PI, 0);
      c.lineTo(24, 0);
      c.closePath();
    };
    outer();
    c.lineWidth = 5;
    c.strokeStyle = withAlpha(col, open ? 1 : 0.6);
    c.stroke();
    c.fillStyle = linear(c, -36, 0, 36, 0, [
      [0, U.stone2],
      [0.5, '#51456f'],
      [1, U.stone],
    ]);
    c.fill();
    c.save();
    outer();
    c.clip();
    c.fillStyle = withAlpha(col, 0.2);
    c.fillRect(-60, -140, 120, 140);
    c.strokeStyle = 'rgba(0,0,0,0.5)';
    c.lineWidth = 1.4;
    for (let y = -14; y > -70; y -= 15) {
      c.beginPath();
      c.moveTo(-37, y);
      c.lineTo(-23, y);
      c.moveTo(23, y);
      c.lineTo(37, y);
      c.stroke();
    }
    c.restore();
    inner();
    if (open) {
      c.fillStyle = radial(c, 0, -36, 3, 60, [
        [0, '#ffffff'],
        [0.3, col],
        [0.85, withAlpha(col, 0.65)],
        [1, U.violet],
      ]);
      c.fill();
      outline(c, 2);
      c.fillStyle = '#181022';
      c.beginPath();
      c.moveTo(-24, 0);
      c.lineTo(-24, -72);
      c.lineTo(-15, -64);
      c.lineTo(-15, 6);
      c.closePath();
      c.fill();
    } else {
      c.fillStyle = '#120b1d';
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = withAlpha(col, 0.1);
      c.fillRect(-30, -100, 60, 100);
      c.strokeStyle = withAlpha(col, 0.35);
      c.lineWidth = 1.4;
      for (const x of [-12, 0, 12]) {
        c.beginPath();
        c.moveTo(x, -96);
        c.lineTo(x, 0);
        c.stroke();
      }
      c.restore();
      inner();
      outline(c, 2);
    }
    // what each ward left on its frame
    c.fillStyle = col;
    c.strokeStyle = col;
    c.lineCap = 'round';
    switch (i) {
      case 0: // moss hanging from the arch
        for (let k = 0; k < 9; k++) {
          const x = -34 + k * 8.5;
          c.lineWidth = 4;
          c.beginPath();
          c.moveTo(x, -86 + Math.abs(x) * 0.75);
          c.lineTo(x + 1, -70 + Math.abs(x) * 0.72 + rnd() * 10);
          c.stroke();
        }
        break;
      case 1: // candles on the shoulders
        for (const x of [-30, 30]) {
          c.fillRect(x - 3.5, -90, 7, 22);
          glow(c, x, -96, 13, '#ffcf6a', 1);
          ellipse(c, x, -96, 3, 5.5);
          c.fill();
        }
        break;
      case 2: // bells hung either side
        for (const x of [-37, 37]) {
          c.save();
          c.translate(x, -46);
          c.scale(0.85, 0.85);
          emblem(c, 2, col);
          c.restore();
        }
        break;
      case 3: // battlements and a portcullis
        for (const x of [-30, -10, 10, 30]) c.fillRect(x - 6, -110, 12, 12);
        c.lineWidth = 3;
        c.beginPath();
        for (const x of [-16, -5, 6, 17]) {
          c.moveTo(x, -82);
          c.lineTo(x, -58);
        }
        c.moveTo(-23, -70);
        c.lineTo(23, -70);
        c.stroke();
        break;
      case 4: // shards of mirror set round it
        for (let k = 0; k < 9; k++) {
          const a = Math.PI + (k / 8) * Math.PI;
          c.save();
          c.translate(Math.cos(a) * 37, -64 + Math.sin(a) * 37);
          c.rotate(a);
          c.beginPath();
          c.moveTo(12, 0);
          c.lineTo(0, 5);
          c.lineTo(-4, 0);
          c.lineTo(0, -5);
          c.closePath();
          c.fill();
          c.restore();
        }
        break;
      case 5: // a millstone at each foot
        for (const x of [-37, 37]) {
          c.save();
          c.translate(x, -11);
          emblem(c, 5, col);
          c.restore();
        }
        break;
      case 6: // organ pipes climbing beside it
        for (const s of [-1, 1])
          for (let k = 0; k < 3; k++) {
            c.fillRect(s * (40 - k * 5.5) - 2.2, -72 - k * 13, 4.4, 56 + k * 12);
          }
        break;
      case 7: // thorn vines
        for (const s of [-1, 1]) {
          c.lineWidth = 3.4;
          c.beginPath();
          c.moveTo(s * 38, 0);
          c.bezierCurveTo(s * 22, -26, s * 46, -44, s * 30, -70);
          c.quadraticCurveTo(s * 24, -90, s * 8, -98);
          c.stroke();
          c.lineWidth = 2;
          for (let k = 0; k < 6; k++) {
            const y = -10 - k * 14;
            c.beginPath();
            c.moveTo(s * 32, y);
            c.lineTo(s * 42, y - 7);
            c.stroke();
          }
          circle(c, s * 33, -70, 6);
          c.fill();
        }
        break;
      case 8: // three threads strung across
        c.lineWidth = 2;
        for (const [y0, y1] of [
          [-22, -70],
          [-64, -30],
          [-84, -12],
        ]) {
          c.beginPath();
          c.moveTo(-34, y0);
          c.lineTo(34, y1);
          c.stroke();
          circle(c, -34, y0, 3.6);
          c.fill();
          circle(c, 34, y1, 3.6);
          c.fill();
        }
        break;
      default: // its own broken pane, burning in the dark of the door
        if (!open) {
          c.save();
          c.translate(0, -48);
          c.scale(0.9, 0.9);
          face('open')(c);
          c.restore();
        }
    }
    // its sign over the keystone
    c.save();
    c.translate(0, i === 3 ? -122 : i === 1 || i === 6 || i === 9 ? -128 : -114);
    c.scale(0.95, 0.95);
    sign(i)(c);
    c.restore();
  };
}

/** A soft pool of light: no plateau, so it never reads as a disc. */
function pool(c: Ctx): void {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 64);
  for (let i = 0; i <= 10; i++) {
    const x = i / 10;
    g.addColorStop(x, `rgba(255,255,255,${(Math.pow(1 - x * x, 2.2) * (1 - 0.25 * x)).toFixed(3)})`);
  }
  c.fillStyle = g;
  c.fillRect(-64, -64, 128, 128);
}

/** A hole in the dark: clear in the middle, soft at the edge. */
function hole(c: Ctx): void {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 64);
  for (const [o, a] of [
    [0, 1],
    [0.35, 0.96],
    [0.55, 0.74],
    [0.75, 0.32],
    [0.9, 0.08],
    [1, 0],
  ])
    g.addColorStop(o, `rgba(255,255,255,${a})`);
  c.fillStyle = g;
  c.fillRect(-64, -64, 128, 128);
}

/** A spark of ash. */
function ash(c: Ctx): void {
  glow(c, 0, 0, 10, U.rim2, 0.9);
  c.fillStyle = U.bone;
  circle(c, 0, 0, 2.2);
  c.fill();
}

/** A mote of plain light (tinted by the view). */
function mote(c: Ctx): void {
  glow(c, 0, 0, 9, '#ffffff', 0.9);
  c.fillStyle = '#ffffff';
  circle(c, 0, 0, 1.8);
  c.fill();
}

/** A pair of eyes in the dark beyond the lamps. */
function watcher(c: Ctx): void {
  for (const x of [-5.5, 5.5]) {
    glow(c, x, 0, 6, U.rim2, 0.7);
    c.fillStyle = '#ffffff';
    ellipse(c, x, 0, 3, 1.7, x < 0 ? 0.25 : -0.25);
    c.fill();
  }
}

/** The heart's seal: one lamp and its shadow, turned about a point. */
function seal(c: Ctx): void {
  const R = 106;
  circle(c, 0, 0, R);
  c.fillStyle = 'rgba(16,10,28,0.55)';
  c.fill();
  // the amber half and the violet half curl into each other
  const half = (s: number, col: string, a: number): void => {
    c.save();
    c.rotate(s > 0 ? 0 : Math.PI);
    c.beginPath();
    c.arc(0, 0, R - 8, -Math.PI / 2, Math.PI / 2);
    c.arc(0, (R - 8) / 2, (R - 8) / 2, Math.PI / 2, -Math.PI / 2, true);
    c.arc(0, -(R - 8) / 2, (R - 8) / 2, Math.PI / 2, -Math.PI / 2, false);
    c.closePath();
    c.fillStyle = withAlpha(col, a);
    c.fill();
    outline(c, 1.6, withAlpha(col, 0.55));
    // a small lantern in each eye of the seal
    c.translate(0, (R - 8) / 2);
    c.beginPath();
    c.moveTo(-9, -11);
    c.lineTo(9, -11);
    c.lineTo(12, 13);
    c.lineTo(-12, 13);
    c.closePath();
    outline(c, 2.2, withAlpha(col, 0.8));
    c.beginPath();
    c.moveTo(0, 9);
    c.quadraticCurveTo(7, 1, 0, -8);
    c.quadraticCurveTo(-7, 1, 0, 9);
    c.fillStyle = withAlpha(col, 0.7);
    c.fill();
    c.restore();
  };
  half(1, U.amber, 0.14);
  half(-1, U.rim2, 0.16);
  circle(c, 0, 0, R);
  outline(c, 3, withAlpha(U.brass, 0.9));
  circle(c, 0, 0, R - 7);
  outline(c, 1.2, withAlpha(U.brass, 0.6));
}

/** One petal of the rose window the floor becomes in phase 3 (white; tinted per ward; points along +x). */
function petal(c: Ctx): void {
  const a = Math.PI / 10 - 0.02;
  const r0 = 48;
  const r1 = 250;
  const wedge = (g0: number, g1: number, sp: number): void => {
    c.beginPath();
    c.arc(0, 0, g1, -sp, sp);
    c.arc(0, 0, g0, sp, -sp, true);
    c.closePath();
  };
  c.fillStyle = radial(c, 0, 0, r0, r1, [
    [0, 'rgba(255,255,255,0.75)'],
    [0.35, 'rgba(255,255,255,0.4)'],
    [1, 'rgba(255,255,255,0.62)'],
  ]);
  wedge(r0, r1, a);
  c.fill();
  // panes of slightly different depth, and the lead between them
  const rnd = seeded(5);
  for (const [g0, g1, n] of [
    [r0, 82, 1],
    [82, 128, 2],
    [128, 186, 3],
    [186, r1, 4],
  ]) {
    for (let k = 0; k < n; k++) {
      const s0 = -a + (2 * a * k) / n;
      const s1 = -a + (2 * a * (k + 1)) / n;
      c.beginPath();
      c.arc(0, 0, g1, s0, s1);
      c.arc(0, 0, g0, s1, s0, true);
      c.closePath();
      c.fillStyle = `rgba(0,0,0,${(rnd() * 0.4).toFixed(2)})`;
      c.globalCompositeOperation = 'destination-out';
      c.fill();
      c.globalCompositeOperation = 'source-over';
      c.lineWidth = 1.6;
      c.strokeStyle = 'rgba(255,255,255,0.9)';
      c.stroke();
    }
  }
}

/** The corona round the eclipsed floor of phase 4 (inner edge at radius 80; white, tinted by the view). */
function corona(c: Ctx): void {
  const r0 = 80;
  const R = 170;
  const g = c.createRadialGradient(0, 0, r0 - 5, 0, 0, R);
  for (const [o, a] of [
    [0, 0],
    [0.05, 0.95],
    [0.1, 0.62],
    [0.25, 0.3],
    [0.55, 0.1],
    [1, 0],
  ])
    g.addColorStop(o, `rgba(255,255,255,${a})`);
  c.fillStyle = g;
  c.fillRect(-R, -R, R * 2, R * 2);
  // streamers
  const rnd = seeded(909);
  for (let i = 0; i < 74; i++) {
    const a = (i / 74) * TAU + (rnd() - 0.5) * 0.07;
    const l = 14 + Math.pow(rnd(), 2) * 72;
    const w = 0.012 + rnd() * 0.03;
    const bend = (rnd() - 0.5) * 0.16;
    const gr = c.createRadialGradient(0, 0, r0, 0, 0, r0 + l);
    gr.addColorStop(0, `rgba(255,255,255,${(0.25 + rnd() * 0.35).toFixed(2)})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr;
    c.beginPath();
    c.moveTo(Math.cos(a - w) * r0, Math.sin(a - w) * r0);
    c.quadraticCurveTo(Math.cos(a) * (r0 + l * 0.6), Math.sin(a) * (r0 + l * 0.6), Math.cos(a + bend) * (r0 + l), Math.sin(a + bend) * (r0 + l));
    c.quadraticCurveTo(Math.cos(a + w) * (r0 + l * 0.6), Math.sin(a + w) * (r0 + l * 0.6), Math.cos(a + w) * r0, Math.sin(a + w) * r0);
    c.closePath();
    c.fill();
  }
}

/** A piece of the broken floor adrift in the dark. */
function slab(k: number) {
  return (c: Ctx): void => {
    const rnd = seeded(60 + k);
    const n = 6;
    const pts: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.5;
      const r = 17 + rnd() * 11;
      pts.push([Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.75]);
    }
    const path = (dy: number): void => {
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y + dy) : c.moveTo(x, y + dy)));
      c.closePath();
    };
    path(9);
    c.fillStyle = '#0a0612';
    c.fill();
    outline(c, 2, '#1d1430');
    path(0);
    c.fillStyle = '#352b50';
    c.fill();
    outline(c, 1.8, '#a596e0');
    c.strokeStyle = 'rgba(0,0,0,0.45)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-12, -3);
    c.lineTo(10, 4);
    c.stroke();
  };
}

/** A shaft of light falling from above (white; tinted: amber over a safe lamp, gold at dawn). */
function shaft(c: Ctx): void {
  const H = 300;
  for (const [w0, w1, a] of [
    [22, 62, 0.3],
    [15, 44, 0.34],
    [7, 24, 0.4],
  ]) {
    const g = c.createLinearGradient(0, -H, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, `rgba(255,255,255,${a * 0.55})`);
    g.addColorStop(0.9, `rgba(255,255,255,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-w0, -H);
    c.lineTo(w0, -H);
    c.lineTo(w1, 0);
    c.lineTo(-w1, 0);
    c.closePath();
    c.fill();
  }
}

/** The level-select bust: the hat, the broken pane and the dead lantern against an eclipse. */
function portrait(c: Ctx): void {
  c.save();
  c.scale(0.66, 0.66);
  corona(c);
  circle(c, 0, 0, 80);
  c.fillStyle = '#140b24';
  c.fill();
  c.restore();
  c.save();
  c.translate(-4, 76);
  c.scale(0.95, 0.95);
  cloak(1, 0)(c);
  c.restore();
  c.save();
  c.translate(2, 24 + 26);
  c.scale(0.86, 0.86);
  head(c);
  c.translate(5, -14);
  c.scale(1.3, 1.3);
  face('open')(c);
  c.restore();
  c.save();
  c.translate(52, 6);
  c.scale(0.86, 0.86);
  lantern(true)(c);
  c.restore();
}

export function umbraSprites(): Record<string, SpriteDef> {
  const s: Record<string, SpriteDef> = {
    umbra_portrait: { w: 150, h: 150, ax: 0.5, ay: 0.5, draw: portrait },
    umbra_head: { w: 170, h: 166, ax: 0.54, ay: 152 / 166, draw: head },
    umbra_staff: { w: 66, h: 184, ax: 14 / 66, ay: 142 / 184, draw: staff },
    umbra_lantern: { w: 40, h: 60, ax: 0.5, ay: 0.06, draw: lantern(false) },
    umbra_lantern_drink: { w: 40, h: 60, ax: 0.5, ay: 0.06, draw: lantern(true) },
    umbra_arm_a: { w: 84, h: 124, ax: 0.5, ay: 12 / 124, draw: arm(false) },
    umbra_arm_b: { w: 100, h: 124, ax: 0.5, ay: 12 / 124, draw: arm(true) },
    umbra_face: { w: 72, h: 72, ax: 0.5, ay: 0.5, draw: face('open') },
    umbra_face_wide: { w: 96, h: 96, ax: 0.5, ay: 0.5, draw: face('wide') },
    umbra_face_narrow: { w: 72, h: 72, ax: 0.5, ay: 0.5, draw: face('narrow') },
    umbra_face_shut: { w: 48, h: 48, ax: 0.5, ay: 0.5, draw: face('shut') },
    umbra_sil: { w: 190, h: 250, ax: 0.5, ay: 226 / 250, draw: (c) => figure(c, U.void) },
    umbra_aura: { w: 270, h: 320, ax: 0.5, ay: 266 / 320, draw: aura },
    umbra_flame0: { w: 56, h: 70, ax: 0.5, ay: 60 / 70, draw: flame(0) },
    umbra_flame1: { w: 56, h: 70, ax: 0.5, ay: 60 / 70, draw: flame(1) },
    umbra_flame2: { w: 56, h: 70, ax: 0.5, ay: 60 / 70, draw: flame(2) },
    umbra_smoke_a: { w: 40, h: 36, ax: 0.5, ay: 0.5, draw: smoke(3) },
    umbra_smoke_b: { w: 40, h: 36, ax: 0.5, ay: 0.5, draw: smoke(8) },
    umbra_hand_a: { w: 60, h: 62, ax: 0.5, ay: 50 / 62, draw: hand(0) },
    umbra_hand_b: { w: 66, h: 62, ax: 0.5, ay: 50 / 62, draw: hand(1) },
    umbra_lamp_lit: { w: 38, h: 96, ax: 0.5, ay: 86 / 96, draw: lamp(true) },
    umbra_lamp_out: { w: 38, h: 96, ax: 0.5, ay: 86 / 96, draw: lamp(false) },
    umbra_sconce_lit: { w: 20, h: 28, ax: 0.5, ay: 0.6, draw: sconce(true) },
    umbra_sconce_out: { w: 20, h: 28, ax: 0.5, ay: 0.6, draw: sconce(false) },
    umbra_pool: { w: 128, h: 128, ax: 0.5, ay: 0.5, draw: pool },
    umbra_hole: { w: 128, h: 128, ax: 0.5, ay: 0.5, draw: hole },
    umbra_ash: { w: 22, h: 22, ax: 0.5, ay: 0.5, draw: ash },
    umbra_mote: { w: 20, h: 20, ax: 0.5, ay: 0.5, draw: mote },
    umbra_watcher: { w: 26, h: 14, ax: 0.5, ay: 0.5, draw: watcher },
    umbra_seal: { w: 220, h: 220, ax: 0.5, ay: 0.5, draw: seal },
    umbra_petal: { w: 254, h: 166, ax: 0, ay: 0.5, draw: petal },
    umbra_corona: { w: 342, h: 342, ax: 0.5, ay: 0.5, draw: corona },
    umbra_shaft: { w: 128, h: 302, ax: 0.5, ay: 300 / 302, draw: shaft },
  };
  for (let r = 0; r < 3; r++) for (let b = 0; b < 2; b++) s[`umbra_cloak${r}${b}`] = { w: 146, h: 132, ax: 0.5, ay: 98 / 132, draw: cloak(r, b) };
  for (let i = 0; i < 10; i++) {
    s['umbra_sign' + i] = { w: 46, h: 46, ax: 0.5, ay: 0.5, draw: sign(i) };
    s['umbra_door' + i] = { w: 100, h: 156, ax: 0.5, ay: 151 / 156, draw: door(i, false) };
    s['umbra_door_open' + i] = { w: 100, h: 156, ax: 0.5, ay: 151 / 156, draw: door(i, true) };
  }
  for (let k = 0; k < 3; k++) s['umbra_slab' + k] = { w: 76, h: 62, ax: 0.5, ay: 0.45, draw: slab(k) };
  return s;
}

/** Pale violet flags, polished by a thousand years of vigil (repeating 256 tile; the view tints it darker as the light goes). */
export function umbraGroundTile(): HTMLCanvasElement {
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = N;
  cv.height = N;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#171126';
  c.fillRect(0, 0, N, N);
  const rnd = seeded(1010);
  const rows = 4;
  for (let r = 0; r < rows; r++) {
    const y0 = (r * N) / rows;
    const off = r % 2 ? N / 8 : 0;
    const shades = [rnd(), rnd(), rnd(), rnd()];
    for (let k = -1; k < 4; k++) {
      const x0 = off + (k * N) / 4;
      const sh = shades[(k + 4) % 4];
      c.fillStyle = sh < 0.3 ? '#3a3157' : sh < 0.7 ? '#352c50' : '#3f365f';
      c.fillRect(x0 + 1.5, y0 + 1.5, N / 4 - 3, N / rows - 3);
      // a worn, polished face: lit along the top, dark along the foot
      c.fillStyle = 'rgba(190,175,255,0.09)';
      c.fillRect(x0 + 2, y0 + 2, N / 4 - 4, 2);
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.fillRect(x0 + 2, y0 + N / rows - 5, N / 4 - 4, 3);
    }
  }
  for (let i = 0; i < 22; i++) {
    const x = rnd() * N;
    const y = rnd() * N;
    c.strokeStyle = `rgba(190,175,240,${0.04 + rnd() * 0.05})`;
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (rnd() - 0.5) * 18, y + (rnd() - 0.5) * 18);
    c.stroke();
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
  const g = c.createRadialGradient(N / 2, N / 2, N * 0.26, N / 2, N / 2, N / 2);
  g.addColorStop(0, 'rgba(4,2,8,0)');
  g.addColorStop(1, 'rgba(4,2,8,0.4)');
  c.fillStyle = g;
  c.fillRect(0, 0, N, N);
  return cv;
}

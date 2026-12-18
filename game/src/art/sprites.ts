import type { SpriteDef } from './atlas';
import { circle, ellipse, glow, linear, poly, radial, seeded, star, TAU, withAlpha, type Ctx } from './draw';
import { P } from './palette';

const OUT = '#12081c'; // shared dark outline colour

function outline(c: Ctx, w = 1.6, col = OUT): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}

// ------------------------------------------------------------------- hero

function heroCloak(c: Ctx): void {
  c.beginPath();
  c.moveTo(-7, -27);
  c.quadraticCurveTo(-10, -14, -15, -2);
  c.quadraticCurveTo(-11, 2.5, -7.5, -1);
  c.quadraticCurveTo(-4, 2.5, 0, -1);
  c.quadraticCurveTo(4, 2.5, 7.5, -1);
  c.quadraticCurveTo(11, 2.5, 15, -2);
  c.quadraticCurveTo(10, -14, 7, -27);
  c.closePath();
  c.fillStyle = linear(c, -15, 0, 15, 0, [
    [0, P.rustDark],
    [0.35, P.rust],
    [0.75, '#c9552f'],
    [1, P.rust],
  ]);
  c.fill();
  outline(c);
  // lantern-lit side
  c.save();
  c.clip();
  c.fillStyle = withAlpha(P.amber2, 0.35);
  c.beginPath();
  c.ellipse(13, -14, 8, 18, 0.2, 0, TAU);
  c.fill();
  // hem band
  c.strokeStyle = P.amber2;
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(-15, -6);
  c.quadraticCurveTo(0, -1.5, 15, -6);
  c.stroke();
  c.restore();
  // clasp and front seam
  c.strokeStyle = withAlpha(P.rustDark, 0.9);
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(1, -24);
  c.lineTo(1.5, -7);
  c.stroke();
  c.fillStyle = P.amber3;
  circle(c, 1, -23, 2.2);
  c.fill();
  outline(c, 1);
}

function heroHead(c: Ctx): void {
  // back of the brim
  c.fillStyle = '#1a2148';
  ellipse(c, 0, -14.5, 21, 5.6, -0.06);
  c.fill();
  outline(c);
  // face
  c.fillStyle = '#ffe6c0';
  circle(c, 1.5, -8.5, 7.6);
  c.fill();
  outline(c, 1.4);
  c.fillStyle = withAlpha(P.amber1, 0.35);
  circle(c, 6, -5.5, 2.4);
  c.fill();
  c.fillStyle = '#1b1226';
  ellipse(c, 2.2, -8.6, 1.3, 2.1);
  c.fill();
  ellipse(c, 6.6, -8.6, 1.2, 2);
  c.fill();
  // crown of the hat, bent backwards
  c.beginPath();
  c.moveTo(-11, -15);
  c.quadraticCurveTo(-7, -29, -13, -39);
  c.quadraticCurveTo(3, -33, 11.5, -15);
  c.closePath();
  c.fillStyle = linear(c, -12, 0, 12, 0, [
    [0, '#1d2550'],
    [0.6, '#2d3a78'],
    [1, '#3a4a92'],
  ]);
  c.fill();
  outline(c);
  // band
  c.beginPath();
  c.moveTo(-10.6, -16);
  c.quadraticCurveTo(0, -12.5, 11.2, -16);
  c.lineTo(9.8, -20);
  c.quadraticCurveTo(0, -17, -9.9, -20);
  c.closePath();
  c.fillStyle = P.amber2;
  c.fill();
  outline(c, 1);
  // front of the brim, catching the lantern light
  c.beginPath();
  c.ellipse(0, -14.5, 21, 5.6, -0.06, 0.02 * Math.PI, 0.98 * Math.PI);
  c.quadraticCurveTo(0, -11, 20.8, -14.2);
  c.closePath();
  c.fillStyle = linear(c, -21, 0, 21, 0, [
    [0, '#232c5e'],
    [1, '#4a5cae'],
  ]);
  c.fill();
  outline(c);
  c.strokeStyle = withAlpha(P.amber3, 0.8);
  c.lineWidth = 1.1;
  c.beginPath();
  c.ellipse(0, -14.5, 20, 4.8, -0.06, 0.08 * Math.PI, 0.42 * Math.PI);
  c.stroke();
}

function heroBoot(c: Ctx): void {
  c.beginPath();
  c.moveTo(-3, -7);
  c.lineTo(2, -7);
  c.lineTo(2.4, -3.2);
  c.quadraticCurveTo(6, -3, 5.6, 0);
  c.lineTo(-3.2, 0);
  c.closePath();
  c.fillStyle = '#2a1a22';
  c.fill();
  outline(c, 1.3);
}

function heroStaff(c: Ctx): void {
  c.strokeStyle = OUT;
  c.lineWidth = 4.2;
  c.beginPath();
  c.moveTo(0, 12);
  c.lineTo(0, -34);
  c.quadraticCurveTo(0, -43, 8, -43);
  c.quadraticCurveTo(13, -43, 13, -38.5);
  c.stroke();
  c.strokeStyle = '#7a5230';
  c.lineWidth = 2.2;
  c.stroke();
  c.strokeStyle = '#b98a52';
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(-0.5, 10);
  c.lineTo(-0.5, -33);
  c.stroke();
  // mitten
  c.fillStyle = '#ffe6c0';
  circle(c, 0, 0, 3.1);
  c.fill();
  outline(c, 1.2);
}

function heroLantern(c: Ctx): void {
  // hangs from (0,0)
  c.strokeStyle = OUT;
  c.lineWidth = 1.4;
  circle(c, 0, 2.2, 2);
  c.stroke();
  c.fillStyle = '#3a2a22';
  poly(c, [-4.5, 5, 4.5, 5, 3, 3.2, -3, 3.2]);
  c.fill();
  outline(c, 1.2);
  c.beginPath();
  c.moveTo(-4.2, 5);
  c.lineTo(4.2, 5);
  c.lineTo(5, 14);
  c.lineTo(-5, 14);
  c.closePath();
  c.fillStyle = radial(c, 0, 9.5, 0.5, 7, [
    [0, P.amber4],
    [0.5, P.amber3],
    [1, P.amber1],
  ]);
  c.fill();
  outline(c, 1.2);
  c.fillStyle = '#3a2a22';
  poly(c, [-5.5, 14, 5.5, 14, 4, 16.5, -4, 16.5]);
  c.fill();
  outline(c, 1.2);
  c.strokeStyle = withAlpha('#3a2a22', 0.8);
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(0, 5);
  c.lineTo(0, 14);
  c.stroke();
}

function heroScarf(c: Ctx): void {
  c.beginPath();
  c.moveTo(0, -2.4);
  c.quadraticCurveTo(8, -4.5, 17, -3);
  c.lineTo(13.5, 0);
  c.lineTo(17.5, 3.2);
  c.quadraticCurveTo(8, 3.4, 0, 2.4);
  c.closePath();
  c.fillStyle = linear(c, 0, 0, 17, 0, [
    [0, P.amber2],
    [1, P.amber3],
  ]);
  c.fill();
  outline(c, 1.2);
}

// ---------------------------------------------------------------- enemies

function shade(frame: number) {
  return (c: Ctx): void => {
    const sway = frame === 0 ? 0 : 1.6;
    const top = frame === 0 ? -29 : -30.5;
    c.beginPath();
    c.moveTo(-11, -12);
    c.quadraticCurveTo(-12, top, 0, top);
    c.quadraticCurveTo(12, top, 11, -12);
    c.lineTo(12.5 - sway * 0.4, -1);
    c.lineTo(8 + sway, -5);
    c.lineTo(4.5, 0.5);
    c.lineTo(0.5 - sway, -5);
    c.lineTo(-4, 0.5);
    c.lineTo(-8 + sway, -5);
    c.lineTo(-12.5 + sway * 0.4, -1);
    c.closePath();
    c.fillStyle = linear(c, 0, top, 0, 0, [
      [0, P.gloam3],
      [0.55, P.gloam2],
      [1, P.gloam1],
    ]);
    c.fill();
    outline(c, 1.6, P.gloam0);
    // rim light so the silhouette reads against the dark ground
    c.strokeStyle = P.rim;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-10.2, -13);
    c.quadraticCurveTo(-11, top + 1.2, 0, top + 1.2);
    c.quadraticCurveTo(7, top + 1.2, 9.5, -20);
    c.stroke();
    // eyes
    c.fillStyle = withAlpha(P.rim, 0.5);
    ellipse(c, -3.6, -17.5, 4, 4.4);
    c.fill();
    ellipse(c, 5, -17.5, 4, 4.4);
    c.fill();
    c.fillStyle = P.dangerHot;
    ellipse(c, -3.4, -17.5, 2.3, 3.1, 0.25);
    c.fill();
    ellipse(c, 5, -17.5, 2.3, 3.1, -0.25);
    c.fill();
    // mouth
    c.strokeStyle = P.gloam0;
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(-2.5, -10.5);
    c.quadraticCurveTo(1, -8.5 - sway * 0.6, 4.5, -10.5);
    c.stroke();
  };
}

function flit(frame: number) {
  return (c: Ctx): void => {
    const up = frame === 0;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 2, -1);
      if (up) {
        c.quadraticCurveTo(s * 7, -12, s * 13, -9);
        c.quadraticCurveTo(s * 11, -4, s * 12.5, 0);
        c.quadraticCurveTo(s * 7, -1.5, s * 2, 2);
      } else {
        c.quadraticCurveTo(s * 8, -3, s * 13, 2);
        c.quadraticCurveTo(s * 10, 4, s * 9.5, 8);
        c.quadraticCurveTo(s * 5, 4, s * 2, 2);
      }
      c.closePath();
      c.fillStyle = P.gloam2;
      c.fill();
      outline(c, 1.3, P.gloam0);
      c.strokeStyle = withAlpha(P.rim, 0.9);
      c.lineWidth = 1;
      c.beginPath();
      if (up) {
        c.moveTo(s * 3, -2);
        c.quadraticCurveTo(s * 7, -11, s * 12, -8.5);
      } else {
        c.moveTo(s * 3, -1);
        c.quadraticCurveTo(s * 8, -3, s * 12, 1.5);
      }
      c.stroke();
    }
    c.fillStyle = P.gloam3;
    ellipse(c, 0, 0, 3.6, 5.2);
    c.fill();
    outline(c, 1.3, P.gloam0);
    c.fillStyle = P.dangerHot;
    circle(c, -1.5, -1.6, 1.2);
    c.fill();
    circle(c, 1.5, -1.6, 1.2);
    c.fill();
  };
}

// ------------------------------------------------------------------ pickups

function gem(size: number, light: string, mid: string, dark: string) {
  return (c: Ctx): void => {
    const w = size * 0.6;
    const h = size;
    glow(c, 0, 0, size * 1.25, mid, 0.5);
    poly(c, [0, -h, w, -h * 0.25, 0, h, -w, -h * 0.25]);
    c.fillStyle = mid;
    c.fill();
    outline(c, 1.2, withAlpha('#04121a', 0.9));
    poly(c, [0, -h, w, -h * 0.25, 0, -h * 0.05]);
    c.fillStyle = light;
    c.fill();
    poly(c, [0, h, w, -h * 0.25, 0, -h * 0.05]);
    c.fillStyle = dark;
    c.fill();
    c.fillStyle = withAlpha('#ffffff', 0.9);
    poly(c, [-w * 0.45, -h * 0.35, -w * 0.1, -h * 0.72, -w * 0.05, -h * 0.3]);
    c.fill();
  };
}

// ------------------------------------------------------------- hero attacks

function moth(frame: number) {
  return (c: Ctx): void => {
    glow(c, 0, 0, 13, P.amber1, 0.55);
    const spread = frame === 0 ? 1 : 0.55;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(0, -1);
      c.quadraticCurveTo(s * 6 * spread, -11, s * 11 * spread, -6);
      c.quadraticCurveTo(s * 9 * spread, -1, s * 9 * spread, 3);
      c.quadraticCurveTo(s * 5 * spread, 6, 0, 2);
      c.closePath();
      c.fillStyle = linear(c, 0, 0, s * 11 * spread, 0, [
        [0, P.amber4],
        [0.5, P.amber2],
        [1, P.amber1],
      ]);
      c.fill();
      outline(c, 1, withAlpha(P.rustDark, 0.9));
    }
    c.fillStyle = P.amber4;
    ellipse(c, 0, 0, 2, 4.4);
    c.fill();
  };
}

function dart(c: Ctx): void {
  glow(c, 2, 0, 10, P.amber2, 0.6);
  c.beginPath();
  c.moveTo(11, 0);
  c.quadraticCurveTo(4, -4, -12, 0);
  c.quadraticCurveTo(4, 4, 11, 0);
  c.closePath();
  c.fillStyle = linear(c, -12, 0, 11, 0, [
    [0, withAlpha(P.amber1, 0)],
    [0.5, P.amber2],
    [1, P.amber4],
  ]);
  c.fill();
  c.fillStyle = '#ffffff';
  ellipse(c, 6, 0, 4, 1.7);
  c.fill();
}

function lance(c: Ctx): void {
  glow(c, 6, 0, 16, P.amber3, 0.7);
  c.beginPath();
  c.moveTo(26, 0);
  c.quadraticCurveTo(10, -6, -26, 0);
  c.quadraticCurveTo(10, 6, 26, 0);
  c.closePath();
  c.fillStyle = linear(c, -26, 0, 26, 0, [
    [0, withAlpha(P.amber2, 0)],
    [0.5, P.amber3],
    [1, '#ffffff'],
  ]);
  c.fill();
  c.fillStyle = '#ffffff';
  ellipse(c, 12, 0, 11, 2.2);
  c.fill();
}

// ----------------------------------------------------------------- generic fx

function softGlow(c: Ctx): void {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(-32, -32, 64, 64);
}

function spark(c: Ctx): void {
  const g = c.createLinearGradient(-8, 0, 8, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.7, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0.2)');
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(0, 0, 8, 1.6, 0, 0, TAU);
  c.fill();
}

function ringFx(c: Ctx): void {
  c.strokeStyle = 'rgba(255,255,255,0.25)';
  c.lineWidth = 9;
  circle(c, 0, 0, 56);
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,1)';
  c.lineWidth = 3;
  circle(c, 0, 0, 58);
  c.stroke();
}

function dot(c: Ctx): void {
  c.fillStyle = '#ffffff';
  circle(c, 0, 0, 3.5);
  c.fill();
}

function shadow(c: Ctx): void {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 16);
  g.addColorStop(0, 'rgba(2,3,10,0.55)');
  g.addColorStop(0.6, 'rgba(2,3,10,0.4)');
  g.addColorStop(1, 'rgba(2,3,10,0)');
  c.fillStyle = g;
  c.save();
  c.scale(1, 0.45);
  circle(c, 0, 0, 16);
  c.fill();
  c.restore();
}

function starFx(c: Ctx): void {
  c.fillStyle = '#ffffff';
  star(c, 0, 0, 4, 10, 2.2);
  c.fill();
}

export const SPRITES: Record<string, SpriteDef> = {
  hero_cloak: { w: 36, h: 34, ax: 0.5, ay: 30 / 34, draw: heroCloak },
  hero_head: { w: 48, h: 46, ax: 0.5, ay: 42 / 46, draw: heroHead },
  hero_boot: { w: 12, h: 10, ax: 0.4, ay: 0.88, draw: heroBoot },
  hero_staff: { w: 22, h: 62, ax: 5 / 22, ay: 47 / 62, draw: heroStaff },
  hero_lantern: { w: 14, h: 20, ax: 0.5, ay: 0.08, draw: heroLantern },
  hero_scarf: { w: 22, h: 10, ax: 0.08, ay: 0.5, draw: heroScarf },
  gem1: { w: 26, h: 26, ax: 0.5, ay: 0.5, draw: gem(7, '#c8fff0', P.mint, P.mintDark) },
  gem5: { w: 34, h: 34, ax: 0.5, ay: 0.5, draw: gem(10, '#fff6c4', P.gold, '#c98a1c') },
  gem25: { w: 44, h: 44, ax: 0.5, ay: 0.5, draw: gem(13, '#ffe0f0', '#ff8fd0', '#b23a8a') },
  moth_a: { w: 30, h: 26, ax: 0.5, ay: 0.5, draw: moth(0) },
  moth_b: { w: 30, h: 26, ax: 0.5, ay: 0.5, draw: moth(1) },
  dart: { w: 28, h: 20, ax: 0.5, ay: 0.5, draw: dart },
  lance: { w: 56, h: 32, ax: 0.5, ay: 0.5, draw: lance },
  glow: { w: 64, h: 64, ax: 0.5, ay: 0.5, draw: softGlow },
  spark: { w: 18, h: 6, ax: 0.5, ay: 0.5, draw: spark },
  ring: { w: 128, h: 128, ax: 0.5, ay: 0.5, draw: ringFx },
  dot: { w: 8, h: 8, ax: 0.5, ay: 0.5, draw: dot },
  shadow: { w: 34, h: 18, ax: 0.5, ay: 0.5, draw: shadow },
  star: { w: 22, h: 22, ax: 0.5, ay: 0.5, draw: starFx },
};

/** The Gloam's first wave. Drawn here beside the hero they were designed against; loaded with the Gloamfen mode only. */
export const GLOAM_FIRST: Record<string, SpriteDef> = {
  shade_a: { w: 34, h: 40, ax: 0.5, ay: 33 / 40, draw: shade(0), flash: true, shadow: 15 },
  shade_b: { w: 34, h: 40, ax: 0.5, ay: 33 / 40, draw: shade(1), flash: true, shadow: 15 },
  flit_a: { w: 30, h: 24, ax: 0.5, ay: 0.55, draw: flit(0), flash: true },
  flit_b: { w: 30, h: 24, ax: 0.5, ay: 0.55, draw: flit(1), flash: true },
};

// ------------------------------------------------------------------- ground

/** Seamless 512px ground tile for the fen clearing. */
export function drawGroundTile(size = 512): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  const rnd = seeded(7);
  c.fillStyle = '#132a3d';
  c.fillRect(0, 0, size, size);
  const wrap = (fn: (ox: number, oy: number) => void) => {
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) fn(ox, oy);
  };
  // large soft patches of moss and bare peat
  for (let i = 0; i < 26; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 50 + rnd() * 90;
    const col = rnd() < 0.5 ? '#1a3b47' : '#0f2135';
    wrap((ox, oy) => {
      const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, withAlpha(col, 0.55));
      g.addColorStop(1, withAlpha(col, 0));
      c.fillStyle = g;
      c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    });
  }
  // grass ticks
  c.lineCap = 'round';
  for (let i = 0; i < 230; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const h = 3 + rnd() * 5;
    const lean = (rnd() - 0.5) * 4;
    c.strokeStyle = withAlpha(rnd() < 0.3 ? '#3d8f86' : '#28606a', 0.5 + rnd() * 0.3);
    c.lineWidth = 1.2;
    wrap((ox, oy) => {
      c.beginPath();
      c.moveTo(x + ox, y + oy);
      c.lineTo(x + ox + lean, y + oy - h);
      c.stroke();
    });
  }
  // pebbles
  for (let i = 0; i < 46; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 1.5 + rnd() * 3;
    wrap((ox, oy) => {
      c.fillStyle = 'rgba(6,10,24,0.45)';
      ellipse(c, x + ox, y + oy + r * 0.5, r * 1.1, r * 0.6);
      c.fill();
      c.fillStyle = '#34506b';
      ellipse(c, x + ox, y + oy, r, r * 0.7);
      c.fill();
    });
  }
  return cv;
}

/** Screen-space darkness with a pool of lanternlight in the middle. */
export function drawVignette(size = 256): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.5);
  g.addColorStop(0, 'rgba(5,6,15,0)');
  g.addColorStop(0.45, 'rgba(5,6,15,0.12)');
  g.addColorStop(0.8, 'rgba(5,6,15,0.55)');
  g.addColorStop(1, 'rgba(5,6,15,0.82)');
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return cv;
}

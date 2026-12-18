import { circle, ellipse, glow, linear, poly, radial, roundRect, star, TAU, withAlpha, type Ctx } from './draw';
import { P } from './palette';

/**
 * Illustrated icons for skills, passives and boons. Each paints inside a
 * 64x64 box centred on (0,0). The same drawings are used on upgrade cards,
 * the HUD and the results screen.
 */
export type IconFn = (c: Ctx) => void;

function bolt(c: Ctx, pts: number[], core: string, body: string, w = 1): void {
  c.lineJoin = 'miter';
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fillStyle = body;
  c.fill();
  c.lineWidth = 2 * w;
  c.strokeStyle = core;
  c.stroke();
  c.lineJoin = 'round';
}

export const ICONS: Record<string, IconFn> = {
  storm: (c) => {
    glow(c, 0, 4, 34, P.storm1, 0.55);
    // cloud
    c.fillStyle = '#31407c';
    for (const [x, y, r] of [
      [-12, -18, 9],
      [0, -22, 11],
      [12, -18, 9],
      [-3, -14, 9],
      [8, -13, 8],
    ])
      (circle(c, x, y, r), c.fill());
    c.fillStyle = '#4a5eae';
    for (const [x, y, r] of [
      [-10, -20, 6],
      [1, -24, 7],
    ])
      (circle(c, x, y, r), c.fill());
    bolt(c, [4, -12, -9, 6, -1, 6, -8, 25, 11, 0, 2, 0, 9, -12], P.storm3, P.storm2);
  },
  storm_evo: (c) => {
    glow(c, 0, 2, 36, P.violet, 0.7);
    // crown of lightning
    c.strokeStyle = P.amber3;
    c.lineWidth = 3;
    ellipse(c, 0, 14, 21, 7);
    c.stroke();
    for (const x of [-18, -6, 6, 18]) {
      bolt(c, [x + 3, -22 + Math.abs(x) * 0.35, x - 5, -2, x, -2, x - 3, 14, x + 6, -7, x + 1, -7, x + 6, -22 + Math.abs(x) * 0.35], '#ffffff', P.amber3, 0.7);
    }
  },
  moths: (c) => {
    glow(c, 0, 0, 30, P.amber1, 0.6);
    c.strokeStyle = withAlpha(P.amber3, 0.5);
    c.lineWidth = 1.5;
    c.setLineDash([3, 4]);
    ellipse(c, 0, 2, 21, 17);
    c.stroke();
    c.setLineDash([]);
    const m = (x: number, y: number, rot: number, s: number) => {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.scale(s, s);
      for (const d of [-1, 1]) {
        c.beginPath();
        c.moveTo(0, -1);
        c.quadraticCurveTo(d * 7, -12, d * 12, -6);
        c.quadraticCurveTo(d * 9, -1, d * 9, 4);
        c.quadraticCurveTo(d * 5, 7, 0, 2);
        c.closePath();
        c.fillStyle = linear(c, 0, 0, d * 12, 0, [
          [0, P.amber4],
          [0.6, P.amber2],
          [1, P.amber1],
        ]);
        c.fill();
        c.lineWidth = 1.2;
        c.strokeStyle = P.rustDark;
        c.stroke();
      }
      c.fillStyle = P.amber4;
      ellipse(c, 0, 0, 2, 5);
      c.fill();
      c.restore();
    };
    m(0, -16, 0, 1.05);
    m(-17, 11, -2.1, 0.9);
    m(17, 11, 2.1, 0.9);
  },
  moths_evo: (c) => {
    glow(c, 0, 0, 34, P.amber1, 0.9);
    c.strokeStyle = P.amber3;
    c.lineWidth = 3;
    circle(c, 0, 0, 20);
    c.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      c.save();
      c.translate(Math.cos(a) * 20, Math.sin(a) * 20);
      c.rotate(a + Math.PI / 2);
      c.beginPath();
      c.moveTo(0, -9);
      c.quadraticCurveTo(6, 0, 0, 7);
      c.quadraticCurveTo(-6, 0, 0, -9);
      c.fillStyle = i % 2 ? P.amber4 : P.amber2;
      c.fill();
      c.restore();
    }
    c.fillStyle = P.amber4;
    star(c, 0, 0, 4, 9, 3);
    c.fill();
  },
  wick: (c) => {
    c.save();
    c.rotate(-0.6);
    glow(c, 6, 0, 26, P.amber2, 0.7);
    c.beginPath();
    c.moveTo(24, 0);
    c.quadraticCurveTo(8, -9, -26, 0);
    c.quadraticCurveTo(8, 9, 24, 0);
    c.closePath();
    c.fillStyle = linear(c, -26, 0, 24, 0, [
      [0, withAlpha(P.amber1, 0)],
      [0.45, P.amber2],
      [1, P.amber4],
    ]);
    c.fill();
    c.fillStyle = '#ffffff';
    ellipse(c, 12, 0, 9, 3.2);
    c.fill();
    c.strokeStyle = withAlpha(P.amber3, 0.8);
    c.lineWidth = 2;
    for (const y of [-11, 11]) {
      c.beginPath();
      c.moveTo(-20, y);
      c.lineTo(-4, y * 0.8);
      c.stroke();
    }
    c.restore();
  },
  wick_evo: (c) => {
    glow(c, 0, 0, 34, P.amber3, 0.9);
    for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) {
      c.save();
      c.translate(-18, 18);
      c.rotate(-Math.PI / 4 + a);
      c.beginPath();
      c.moveTo(48, 0);
      c.lineTo(6, -3);
      c.lineTo(6, 3);
      c.closePath();
      c.fillStyle = a === 0 ? '#ffffff' : P.amber3;
      c.fill();
      c.restore();
    }
    c.fillStyle = P.amber4;
    circle(c, -16, 16, 7);
    c.fill();
  },
  bright: (c) => {
    glow(c, 0, -6, 30, P.amber2, 0.8);
    c.fillStyle = '#e9dcc0';
    roundRect(c, -7, 2, 14, 22, 3);
    c.fill();
    c.fillStyle = '#b9ad8f';
    roundRect(c, -7, 2, 5, 22, 3);
    c.fill();
    c.beginPath();
    c.moveTo(0, -24);
    c.quadraticCurveTo(12, -8, 0, 3);
    c.quadraticCurveTo(-12, -8, 0, -24);
    c.fillStyle = P.amber2;
    c.fill();
    c.beginPath();
    c.moveTo(0, -13);
    c.quadraticCurveTo(6, -4, 0, 2);
    c.quadraticCurveTo(-6, -4, 0, -13);
    c.fillStyle = P.amber4;
    c.fill();
  },
  quick: (c) => {
    glow(c, 0, 0, 30, P.storm1, 0.45);
    c.strokeStyle = P.parchment;
    c.lineWidth = 3;
    poly(c, [-13, -20, 13, -20, 3, 0, 13, 20, -13, 20, -3, 0]);
    c.fillStyle = withAlpha(P.storm1, 0.18);
    c.fill();
    c.stroke();
    c.fillStyle = P.amber2;
    poly(c, [-8, -17, 8, -17, 1, -4, -1, -4]);
    c.fill();
    poly(c, [-9, 18, 9, 18, 2, 8, -2, 8]);
    c.fill();
    c.strokeStyle = P.storm2;
    c.lineWidth = 2.5;
    for (const [x, y] of [
      [-24, -10],
      [-27, 0],
      [-24, 10],
    ]) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 8, y);
      c.stroke();
    }
  },
  wide: (c) => {
    glow(c, 0, 0, 32, P.amber2, 0.5);
    for (const [r, a] of [
      [25, 0.35],
      [17, 0.6],
      [9, 1],
    ] as [number, number][]) {
      c.strokeStyle = withAlpha(P.amber3, a);
      c.lineWidth = 2.6;
      circle(c, 0, 0, r);
      c.stroke();
    }
    c.fillStyle = P.amber4;
    circle(c, 0, 0, 4.5);
    c.fill();
    c.fillStyle = P.amber3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      poly(c, [Math.cos(a) * 21, Math.sin(a) * 21, Math.cos(a + 0.22) * 29, Math.sin(a + 0.22) * 29, Math.cos(a - 0.22) * 29, Math.sin(a - 0.22) * 29]);
      c.fill();
    }
  },
  fleet: (c) => {
    glow(c, 0, 4, 28, P.mint, 0.3);
    c.beginPath();
    c.moveTo(-10, -18);
    c.lineTo(2, -18);
    c.lineTo(3, 2);
    c.quadraticCurveTo(20, 4, 19, 16);
    c.lineTo(-11, 16);
    c.closePath();
    c.fillStyle = '#7a4a2c';
    c.fill();
    c.strokeStyle = '#2a1a22';
    c.lineWidth = 2.2;
    c.stroke();
    c.fillStyle = P.amber2;
    c.fillRect(-10.5, -19, 13, 5);
    c.fillStyle = '#2a1a22';
    c.fillRect(-11, 15, 30.5, 4);
    // wing
    c.fillStyle = P.parchment;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(-9, -8 + i * 6);
      c.quadraticCurveTo(-20, -16 + i * 6, -27, -10 + i * 7);
      c.quadraticCurveTo(-18, -6 + i * 6, -9, -2 + i * 6);
      c.fill();
    }
  },
  hearth: (c) => {
    glow(c, 0, 2, 30, P.amber1, 0.55);
    c.beginPath();
    c.moveTo(0, 22);
    c.bezierCurveTo(-30, 2, -20, -22, 0, -9);
    c.bezierCurveTo(20, -22, 30, 2, 0, 22);
    c.fillStyle = linear(c, 0, -18, 0, 22, [
      [0, '#6a7088'],
      [1, '#343a54'],
    ]);
    c.fill();
    c.strokeStyle = '#1b1f36';
    c.lineWidth = 2.2;
    c.stroke();
    c.beginPath();
    c.moveTo(0, -4);
    c.quadraticCurveTo(9, 6, 0, 15);
    c.quadraticCurveTo(-9, 6, 0, -4);
    c.fillStyle = radial(c, 0, 8, 1, 10, [
      [0, P.amber4],
      [1, P.amber1],
    ]);
    c.fill();
  },
  charm: (c) => {
    glow(c, 0, 4, 30, P.mint, 0.55);
    c.strokeStyle = P.parchmentDim;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-14, -24);
    c.quadraticCurveTo(0, -10, 14, -24);
    c.stroke();
    poly(c, [0, -12, 12, 2, 0, 24, -12, 2]);
    c.fillStyle = P.mint;
    c.fill();
    poly(c, [0, -12, 12, 2, 0, 5]);
    c.fillStyle = '#c8fff0';
    c.fill();
    poly(c, [0, 24, 12, 2, 0, 5]);
    c.fillStyle = P.mintDark;
    c.fill();
    c.strokeStyle = '#04121a';
    c.lineWidth = 1.6;
    poly(c, [0, -12, 12, 2, 0, 24, -12, 2]);
    c.stroke();
    c.fillStyle = P.amber3;
    for (const d of [-1, 1]) {
      c.beginPath();
      c.moveTo(d * 12, 0);
      c.quadraticCurveTo(d * 24, -10, d * 26, 2);
      c.quadraticCurveTo(d * 20, 6, d * 12, 6);
      c.fill();
    }
  },
  mend: (c) => {
    glow(c, 0, 0, 30, P.amber1, 0.7);
    c.beginPath();
    c.moveTo(0, 20);
    c.bezierCurveTo(-28, 0, -18, -22, 0, -9);
    c.bezierCurveTo(18, -22, 28, 0, 0, 20);
    c.fillStyle = linear(c, 0, -18, 0, 20, [
      [0, P.amber3],
      [1, P.amber1],
    ]);
    c.fill();
    c.fillStyle = P.amber4;
    ellipse(c, -7, -7, 4, 3, -0.6);
    c.fill();
  },
  kindle: (c) => {
    glow(c, 0, 0, 32, P.amber2, 0.8);
    c.fillStyle = P.amber3;
    star(c, 0, 0, 8, 24, 8);
    c.fill();
    c.fillStyle = '#ffffff';
    star(c, 0, 0, 4, 14, 4);
    c.fill();
  },
  gather: (c) => {
    glow(c, 0, 0, 30, P.mint, 0.6);
    c.strokeStyle = withAlpha(P.mint, 0.7);
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * TAU * 1.6;
      const r = 26 - i * 0.5;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    for (const [x, y, s] of [
      [-16, -12, 6],
      [15, -8, 5],
      [-4, 16, 5],
      [0, 0, 8],
    ]) {
      poly(c, [x, y - s, x + s * 0.6, y, x, y + s, x - s * 0.6, y]);
      c.fillStyle = P.mint;
      c.fill();
      poly(c, [x, y - s, x + s * 0.6, y, x, y]);
      c.fillStyle = '#c8fff0';
      c.fill();
    }
  },
};

export function hasIcon(id: string): boolean {
  return id in ICONS;
}

/** Paints the framed icon for `id` into a square canvas of `px` device pixels. */
export function iconCanvas(id: string, px: number, frame: 'skill' | 'passive' | 'evolve' | 'boon' | 'gift' = 'skill'): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = px;
  cv.height = px;
  const c = cv.getContext('2d')!;
  c.scale(px / 72, px / 72);
  c.translate(36, 36);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  // frame
  const edge = frame === 'evolve' ? P.amber3 : frame === 'passive' ? P.fen3 : frame === 'boon' ? P.mint : frame === 'gift' ? P.gold : P.storm1;
  roundRect(c, -34, -34, 68, 68, 14);
  c.fillStyle = radial(c, 0, -6, 4, 50, [
    [0, frame === 'evolve' ? '#3a2a52' : '#243066'],
    [1, P.ink],
  ]);
  c.fill();
  c.save();
  roundRect(c, -34, -34, 68, 68, 14);
  c.clip();
  (ICONS[id] ?? ICONS.kindle)(c);
  c.restore();
  roundRect(c, -33, -33, 66, 66, 13);
  c.lineWidth = 2.2;
  c.strokeStyle = edge;
  c.stroke();
  roundRect(c, -30, -30, 60, 60, 11);
  c.lineWidth = 1;
  c.strokeStyle = withAlpha(edge, 0.35);
  c.stroke();
  return cv;
}

export function iconIdFor(kind: string, id: string): string {
  return kind === 'evolve' ? id + '_evo' : id;
}

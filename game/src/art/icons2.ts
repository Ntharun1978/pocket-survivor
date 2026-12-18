import { circle, ellipse, glow, linear, radial, seeded, star, TAU, withAlpha, type Ctx } from './draw';
import { ICONS } from './icons';
import { P } from './palette';
import { drawBell, drawFlask, drawGlaive, drawWisp } from './skillart';

/** Icons for the second wave of skills. Same 64x64 convention as icons.ts. */

function scaled(c: Ctx, x: number, y: number, s: number, rot: number, fn: () => void): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  fn();
  c.restore();
}

Object.assign(ICONS, {
  bell: (c: Ctx) => {
    glow(c, 0, 0, 34, P.storm1, 0.45);
    // rings of cold spreading out
    for (const [r, a] of [
      [27, 0.35],
      [21, 0.6],
    ] as const) {
      c.strokeStyle = withAlpha(P.frost, a);
      c.lineWidth = 2.4;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.arc(0, 2, r, s < 0 ? Math.PI * 0.72 : -Math.PI * 0.28, s < 0 ? Math.PI * 1.28 : Math.PI * 0.28);
        c.stroke();
      }
    }
    c.strokeStyle = withAlpha(P.storm2, 0.55);
    c.lineWidth = 2;
    ellipse(c, 0, 22, 22, 5);
    c.stroke();
    // frost crystals
    for (const [x, y, r] of [
      [-22, -18, 3.4],
      [21, -20, 2.6],
      [-19, 21, 2.4],
      [22, 17, 3],
    ] as const) {
      c.fillStyle = P.storm3;
      star(c, x, y, 6, r, r * 0.3);
      c.fill();
    }
    scaled(c, 0, 0, 1.55, 0.12, () => drawBell(c, false));
  },
  wisps: (c: Ctx) => {
    glow(c, 0, 2, 32, P.mint, 0.5);
    // dotted orbit
    c.strokeStyle = withAlpha(P.mint, 0.45);
    c.lineWidth = 1.5;
    c.setLineDash([2.5, 4]);
    ellipse(c, 0, 6, 25, 14);
    c.stroke();
    c.setLineDash([]);
    scaled(c, -18, 13, 0.85, -0.25, () => drawWisp(c, 1));
    scaled(c, 18, 11, 0.85, 0.25, () => drawWisp(c, 0));
    scaled(c, 0, -2, 1.45, 0, () => drawWisp(c, 0));
  },
  lance: (c: Ctx) => {
    // sun at the top, beam searing straight down into the ground
    glow(c, 0, -4, 36, P.amber2, 0.55);
    c.fillStyle = withAlpha(P.amber3, 0.85);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      c.save();
      c.translate(0, -19);
      c.rotate(a);
      c.beginPath();
      c.moveTo(10, -2);
      c.lineTo(i % 2 ? 12.5 : 14.5, 0);
      c.lineTo(10, 2);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.fillStyle = radial(c, 0, -19, 1, 10, [
      [0, '#ffffff'],
      [0.5, P.amber4],
      [1, P.amber2],
    ]);
    circle(c, 0, -19, 9);
    c.fill();
    // beam
    c.beginPath();
    c.moveTo(-7.5, -14);
    c.lineTo(7.5, -14);
    c.lineTo(5, 20);
    c.lineTo(-5, 20);
    c.closePath();
    c.fillStyle = linear(c, -8, 0, 8, 0, [
      [0, withAlpha(P.amber1, 0.5)],
      [0.25, P.amber2],
      [0.5, P.amber4],
      [0.75, P.amber2],
      [1, withAlpha(P.amber1, 0.5)],
    ]);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(-2.4, -14);
    c.lineTo(2.4, -14);
    c.lineTo(1.6, 20);
    c.lineTo(-1.6, 20);
    c.closePath();
    c.fill();
    // impact: scorch, flare, sparks
    c.fillStyle = 'rgba(10,6,8,0.6)';
    ellipse(c, 0, 22, 22, 5.5);
    c.fill();
    glow(c, 0, 20, 18, P.amber3, 0.9);
    c.fillStyle = P.amber4;
    ellipse(c, 0, 21, 14, 3.4);
    c.fill();
    c.fillStyle = '#ffffff';
    ellipse(c, 0, 21, 7, 2);
    c.fill();
    c.strokeStyle = P.amber3;
    c.lineWidth = 1.8;
    for (const [x, y, dx, dy] of [
      [-9, 16, -8, -7],
      [9, 16, 8, -7],
      [-14, 19, -9, -2],
      [14, 19, 9, -2],
    ]) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + dx, y + dy);
      c.stroke();
    }
  },
  flask: (c: Ctx) => {
    glow(c, 0, 4, 32, P.amber1, 0.5);
    // burning pool below
    c.fillStyle = radial(c, 0, 20, 2, 26, [
      [0, P.amber3],
      [0.45, P.amber1],
      [1, withAlpha(P.amber0, 0)],
    ]);
    ellipse(c, 0, 20, 27, 8);
    c.fill();
    for (const [x, h, s] of [
      [-17, 10, 1],
      [-7, 15, -1],
      [8, 13, 1],
      [18, 9, -1],
    ] as const) {
      const fl = (w: number, hh: number, col: string) => {
        c.beginPath();
        c.moveTo(x + s * w * 0.4, 22 - hh);
        c.bezierCurveTo(x + w * 0.5, 22 - hh * 0.6, x + w, 22 - hh * 0.35, x + w * 0.8, 22 - w * 0.4);
        c.quadraticCurveTo(x, 23.5, x - w * 0.8, 22 - w * 0.4);
        c.bezierCurveTo(x - w, 22 - hh * 0.35, x - w * 0.5, 22 - hh * 0.6, x + s * w * 0.4, 22 - hh);
        c.closePath();
        c.fillStyle = col;
        c.fill();
      };
      fl(5, h, P.amber1);
      fl(3.4, h * 0.7, P.amber2);
      fl(2, h * 0.42, P.amber4);
    }
    // splash droplets
    const rnd = seeded(5);
    c.fillStyle = P.amber2;
    for (let i = 0; i < 6; i++) {
      circle(c, (rnd() - 0.5) * 40, 6 + rnd() * 8, 1 + rnd() * 1.2);
      c.fill();
    }
    scaled(c, 1, -6, 2.05, 0.45, () => drawFlask(c));
  },
  glaive: (c: Ctx) => {
    glow(c, 0, 0, 34, P.storm1, 0.35);
    // out-and-back flight path
    c.strokeStyle = withAlpha(P.frost, 0.45);
    c.lineWidth = 2;
    c.setLineDash([3, 4]);
    ellipse(c, 0, 0, 26, 12, -0.5);
    c.stroke();
    c.setLineDash([]);
    // spin streaks
    c.lineWidth = 2.4;
    for (const a0 of [-0.35, Math.PI - 0.35]) {
      c.strokeStyle = withAlpha(P.storm3, 0.8);
      c.beginPath();
      c.arc(0, 0, 25, a0, a0 + 0.9);
      c.stroke();
      c.strokeStyle = withAlpha(P.storm2, 0.4);
      c.beginPath();
      c.arc(0, 0, 21, a0 + 0.2, a0 + 0.9);
      c.stroke();
    }
    scaled(c, 1, 2, 1.2, -0.7, () => drawGlaive(c, 0.1));
  },
});

export const ICONS2_LOADED = true;

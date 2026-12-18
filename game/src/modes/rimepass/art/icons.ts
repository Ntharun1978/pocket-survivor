import { circle, ellipse, glow, linear, poly, radial, roundRect, seeded, star, TAU, withAlpha, type Ctx } from '../../../art/draw';
import { ICONS, type IconFn } from '../../../art/icons';
import { P } from '../../../art/palette';
import { RP } from './palette';

/**
 * Icons for the Rimepass (Mode 2): skills, passives, synergies, waystone
 * gifts, achievements and boons. Same 64x64 convention as art/icons.ts:
 * every drawing is centred on (0,0) and shown on the dark navy plate.
 */

const OUT = RP.outWarm;
const WOOD = '#8a5530';
const WOOD_HI = '#b9773f';
const ASH0 = '#4a4452';
const ASH1 = '#8a8494';
const CLAY0 = '#7a3420';
const CLAY1 = '#b9553a';

function at(c: Ctx, x: number, y: number, s: number, rot: number, fn: () => void): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  fn();
  c.restore();
}

/** Three-tone flame with its base at (x,y), `h` tall, `w` half-wide, tip leaning by `lean`. */
function flame(c: Ctx, x: number, y: number, w: number, h: number, lean = 0, rim = false): void {
  const f = (ww: number, hh: number, col: string) => {
    const tx = x + lean * (hh / h);
    c.beginPath();
    c.moveTo(tx, y - hh);
    c.bezierCurveTo(tx + ww * 0.35, y - hh * 0.62, x + ww, y - hh * 0.5, x + ww, y - ww * 0.9);
    c.arc(x, y - ww * 0.9, ww, 0, Math.PI);
    c.bezierCurveTo(x - ww, y - hh * 0.5, tx - ww * 0.35, y - hh * 0.62, tx, y - hh);
    c.closePath();
    c.fillStyle = col;
    c.fill();
  };
  if (rim) {
    f(w + 1.6, h + 2.4, OUT);
  }
  f(w, h, RP.fire1);
  f(w * 0.66, h * 0.7, RP.fire2);
  f(w * 0.36, h * 0.42, RP.fire3);
}

/** A run of chain links from (x0,y0) to (x1,y1). Hot links glow orange. */
function chain(c: Ctx, x0: number, y0: number, x1: number, y1: number, n: number, size: number, hot = true): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const ang = Math.atan2(dy, dx);
  const step = Math.hypot(dx, dy) / n;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      if (i % 2 !== pass) continue;
      const t = (i + 0.5) / n;
      c.save();
      c.translate(x0 + dx * t, y0 + dy * t);
      c.rotate(ang);
      const len = step * 1.5;
      if (pass === 0) {
        const bw = size * 0.36;
        roundRect(c, -len / 2, -size / 2, len, size, size / 2);
        c.lineWidth = bw + 2.6;
        c.strokeStyle = OUT;
        c.stroke();
        c.lineWidth = bw;
        c.strokeStyle = hot ? RP.fire1 : RP.iron3;
        c.stroke();
        c.lineWidth = bw * 0.4;
        c.strokeStyle = hot ? RP.fire3 : '#a9a1b8';
        c.stroke();
      } else {
        const wid = size * 0.42;
        roundRect(c, -len / 2, -wid / 2, len, wid, wid / 2);
        c.lineWidth = 2.4;
        c.strokeStyle = OUT;
        c.stroke();
        c.fillStyle = hot ? RP.fire2 : RP.iron3;
        c.fill();
        c.fillStyle = hot ? RP.fire3 : '#a9a1b8';
        roundRect(c, -len / 2 + 2, -wid / 2 + 0.6, len - 4, wid * 0.35, wid * 0.2);
        c.fill();
      }
      c.restore();
    }
  }
}

/** A small brass lantern, 24 units tall at s=1, centred on its glass. */
function lantern(c: Ctx, x: number, y: number, s = 1): void {
  at(c, x, y, s, 0, () => {
    glow(c, 0, 0, 16, RP.fire1, 0.7);
    c.strokeStyle = OUT;
    c.lineWidth = 3.6;
    c.beginPath();
    c.arc(0, -11, 4.5, Math.PI, 0);
    c.stroke();
    c.strokeStyle = RP.brass;
    c.lineWidth = 1.8;
    c.stroke();
    // cap
    poly(c, [-7, -6, 7, -6, 4, -11, -4, -11]);
    c.fillStyle = RP.brass;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = OUT;
    c.stroke();
    // glass
    roundRect(c, -5.5, -6, 11, 12, 2);
    c.fillStyle = radial(c, 0, 0, 1, 8, [
      [0, RP.fire3],
      [0.5, RP.fire2],
      [1, RP.fire1],
    ]);
    c.fill();
    c.stroke();
    c.strokeStyle = RP.iron1;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(0, -6);
    c.lineTo(0, 6);
    c.stroke();
    // base
    roundRect(c, -7, 5, 14, 4, 1.5);
    c.fillStyle = RP.brass;
    c.fill();
    c.strokeStyle = OUT;
    c.lineWidth = 1.6;
    c.stroke();
  });
}

/** An iron firebox face with a brass-rimmed glowing grate. */
function grate(c: Ctx, x: number, y: number, w: number, h: number, bars = 4): void {
  roundRect(c, x - w / 2, y - h / 2, w, h, 3);
  c.fillStyle = linear(c, 0, y - h / 2, 0, y + h / 2, [
    [0, RP.iron3],
    [1, RP.iron1],
  ]);
  c.fill();
  c.lineWidth = 2.2;
  c.strokeStyle = OUT;
  c.stroke();
  const iw = w - 7;
  const ih = h - 7;
  roundRect(c, x - iw / 2, y - ih / 2, iw, ih, 2);
  c.fillStyle = radial(c, x, y + ih * 0.2, 1, Math.max(iw, ih) * 0.7, [
    [0, RP.fire3],
    [0.4, RP.fire2],
    [1, RP.fire0],
  ]);
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = RP.brass;
  c.stroke();
  c.strokeStyle = RP.iron0;
  c.lineWidth = Math.max(1.5, iw / (bars * 4.5));
  for (let i = 1; i < bars; i++) {
    const bx = x - iw / 2 + (iw * i) / bars;
    c.beginPath();
    c.moveTo(bx, y - ih / 2 + 1);
    c.lineTo(bx, y + ih / 2 - 1);
    c.stroke();
  }
}

/** Faceted coal lump with ember glints. */
function coalLump(c: Ctx, x: number, y: number, r: number, seed: number, glints = 2): void {
  const rnd = seeded(seed);
  const pts: number[] = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.4;
    const rr = r * (0.78 + rnd() * 0.25);
    pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.85);
  }
  poly(c, pts);
  c.fillStyle = RP.coal;
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = OUT;
  c.stroke();
  // upper facet
  poly(c, [pts[8], pts[9], pts[10], pts[11], pts[12], pts[13], x - r * 0.05, y - r * 0.1]);
  c.fillStyle = RP.coalHi;
  c.fill();
  poly(c, [pts[10], pts[11], pts[12], pts[13], x, y - r * 0.35]);
  c.fillStyle = '#5a546a';
  c.fill();
  for (let i = 0; i < glints; i++) {
    const gx = x + (rnd() - 0.5) * r * 0.9;
    const gy = y + (rnd() - 0.2) * r * 0.6;
    c.fillStyle = RP.fire1;
    circle(c, gx, gy, r * 0.16);
    c.fill();
    c.fillStyle = RP.fire3;
    circle(c, gx, gy, r * 0.07);
    c.fill();
  }
}

/** A cluster of circles drawn as one outlined cloud. */
function cloud(c: Ctx, puffs: number[][], fill: string, shade: string, edge = 1.8): void {
  c.fillStyle = OUT;
  for (const [x, y, r] of puffs) {
    circle(c, x, y, r + edge);
    c.fill();
  }
  c.fillStyle = shade;
  for (const [x, y, r] of puffs) {
    circle(c, x, y, r);
    c.fill();
  }
  c.fillStyle = fill;
  for (const [x, y, r] of puffs) {
    circle(c, x - r * 0.15, y - r * 0.2, r * 0.78);
    c.fill();
  }
}

function snowflake(c: Ctx, x: number, y: number, r: number, col: string, lw: number): void {
  c.save();
  c.translate(x, y);
  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate((i / 6) * TAU);
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -r);
    for (const t of [0.45, 0.72]) {
      const b = r * (t === 0.45 ? 0.32 : 0.22);
      c.moveTo(0, -r * t);
      c.lineTo(-b, -r * t - b);
      c.moveTo(0, -r * t);
      c.lineTo(b, -r * t - b);
    }
    c.stroke();
    c.restore();
  }
  c.restore();
}

/** Ice chip / shard polygon. */
function chip(c: Ctx, x: number, y: number, s: number, rot: number): void {
  at(c, x, y, s, rot, () => {
    poly(c, [0, -5, 3.5, -1, 2, 4, -2.5, 3, -3.5, -1.5]);
    c.fillStyle = RP.ice2;
    c.fill();
    c.lineWidth = 1.2;
    c.strokeStyle = RP.ice0;
    c.stroke();
    poly(c, [0, -5, 3.5, -1, 0, 0, -3.5, -1.5]);
    c.fillStyle = RP.ice3;
    c.fill();
  });
}

/** Water drop pointing up. */
function drop(c: Ctx, x: number, y: number, r: number, col = RP.ice2): void {
  c.beginPath();
  c.moveTo(x, y - r * 2.2);
  c.quadraticCurveTo(x + r * 1.1, y - r * 0.5, x + r, y);
  c.arc(x, y, r, 0, Math.PI);
  c.quadraticCurveTo(x - r * 1.1, y - r * 0.5, x, y - r * 2.2);
  c.fillStyle = col;
  c.fill();
  c.lineWidth = 1.2;
  c.strokeStyle = RP.ice0;
  c.stroke();
}

/** Heart path centred at (x,y) of half-width w. */
function heartPath(c: Ctx, x: number, y: number, w: number): void {
  c.beginPath();
  c.moveTo(x, y + w * 0.95);
  c.bezierCurveTo(x - w * 1.45, y - w * 0.05, x - w * 0.9, y - w * 1.15, x, y - w * 0.45);
  c.bezierCurveTo(x + w * 0.9, y - w * 1.15, x + w * 1.45, y - w * 0.05, x, y + w * 0.95);
  c.closePath();
}

/** The Emberwain: iron firebox on four jointed legs. Roughly 48 wide, 52 tall at s=1. */
function wain(c: Ctx): void {
  // back legs (darker)
  const leg = (hx: number, kx: number, fx: number, col: string) => {
    c.lineCap = 'round';
    c.strokeStyle = OUT;
    c.lineWidth = 6.5;
    c.beginPath();
    c.moveTo(hx, 6);
    c.lineTo(kx, 15);
    c.lineTo(fx, 24);
    c.stroke();
    c.strokeStyle = col;
    c.lineWidth = 3.6;
    c.stroke();
    c.fillStyle = RP.brass;
    circle(c, kx, 15, 2.4);
    c.fill();
    c.lineWidth = 1.2;
    c.strokeStyle = OUT;
    c.stroke();
    roundRect(c, fx - 4, 22.5, 8, 3.5, 1.5);
    c.fillStyle = RP.iron1;
    c.fill();
    c.stroke();
  };
  leg(-10, -15, -11, RP.iron1);
  leg(10, 15, 11, RP.iron1);
  // chimney
  roundRect(c, 6, -24, 8, 14, 1.5);
  c.fillStyle = RP.iron2;
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = OUT;
  c.stroke();
  roundRect(c, 4.5, -26, 11, 4, 1.5);
  c.fillStyle = RP.brass;
  c.fill();
  c.stroke();
  // body
  roundRect(c, -20, -12, 40, 22, 4);
  c.fillStyle = linear(c, 0, -12, 0, 10, [
    [0, RP.iron3],
    [0.5, RP.iron2],
    [1, RP.iron1],
  ]);
  c.fill();
  c.lineWidth = 2.4;
  c.strokeStyle = OUT;
  c.stroke();
  // brass top band and rivets
  roundRect(c, -21, -14, 42, 4.5, 2);
  c.fillStyle = RP.brass;
  c.fill();
  c.lineWidth = 1.8;
  c.stroke();
  c.fillStyle = RP.brassHi;
  c.fillRect(-18, -13.4, 30, 1.2);
  // grate
  roundRect(c, -12, -6, 24, 13, 2.5);
  c.fillStyle = radial(c, 0, 4, 1, 14, [
    [0, RP.fire3],
    [0.45, RP.fire2],
    [1, RP.fire0],
  ]);
  c.fill();
  c.lineWidth = 2.2;
  c.strokeStyle = RP.brass;
  c.stroke();
  c.strokeStyle = RP.iron0;
  c.lineWidth = 1.8;
  for (const bx of [-6, 0, 6]) {
    c.beginPath();
    c.moveTo(bx, -5);
    c.lineTo(bx, 6);
    c.stroke();
  }
  c.fillStyle = RP.brassHi;
  for (const [rx, ry] of [
    [-16.5, -7],
    [16.5, -7],
    [-16.5, 6],
    [16.5, 6],
  ]) {
    circle(c, rx, ry, 1.3);
    c.fill();
  }
  // front legs
  leg(-14, -20, -18, RP.iron2);
  leg(14, 20, 18, RP.iron2);
}

export const RIME_ICONS: Record<string, IconFn> = {
  // ---------------------------------------------------------------- skills
  emberleash: (c) => {
    glow(c, 0, 0, 34, RP.fire1, 0.5);
    // flames licking off the links
    for (const [x, y, h, l] of [
      [-8, 3, 12, 2],
      [1, -5, 15, 3],
      [9, -12, 10, 2],
    ] as const)
      flame(c, x, y, 3.8, h, l);
    chain(c, -13, 11, 11, -11, 5, 7);
    grate(c, 17, -16, 20, 16, 3);
    lantern(c, -18, 17, 0.95);
  },
  emberleash_evo: (c) => {
    glow(c, 0, 0, 36, RP.fire1, 0.75);
    // wheel rim of fire
    c.lineWidth = 8;
    c.strokeStyle = OUT;
    circle(c, 0, 0, 23);
    c.stroke();
    c.lineWidth = 5;
    c.strokeStyle = RP.fire1;
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = RP.fire3;
    c.stroke();
    // flame tongues trailing round the rim (it turns)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      at(c, Math.cos(a) * 24, Math.sin(a) * 24, 1, a + Math.PI / 2 + 0.9, () => flame(c, 0, 2, 3.2, 10, 0));
    }
    // four burning chain spokes
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4 + 0.15;
      chain(c, Math.cos(a) * 7, Math.sin(a) * 7, Math.cos(a) * 21, Math.sin(a) * 21, 3, 6);
    }
    // hub
    glow(c, 0, 0, 16, RP.fire3, 0.9);
    c.fillStyle = OUT;
    circle(c, 0, 0, 8.5);
    c.fill();
    c.fillStyle = RP.brass;
    circle(c, 0, 0, 7);
    c.fill();
    c.fillStyle = radial(c, 0, 0, 0, 5.5, [
      [0, '#ffffff'],
      [0.6, RP.fire3],
      [1, RP.fire2],
    ]);
    circle(c, 0, 0, 5);
    c.fill();
  },
  rimepick: (c) => {
    glow(c, 4, -6, 32, RP.ice1, 0.5);
    // swing arc
    c.lineCap = 'round';
    for (const [r, a, w] of [
      [30, 0.35, 5],
      [25, 0.6, 3],
    ] as const) {
      c.strokeStyle = withAlpha(RP.ice3, a);
      c.lineWidth = w;
      c.beginPath();
      c.arc(-14, 20, r, -2.15, -0.75);
      c.stroke();
    }
    at(c, -4, 4, 1, 0.55, () => {
      // haft
      roundRect(c, -3, -16, 6, 38, 3);
      c.fillStyle = linear(c, -3, 0, 3, 0, [
        [0, WOOD_HI],
        [1, WOOD],
      ]);
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = OUT;
      c.stroke();
      // grip bands
      c.fillStyle = RP.brass;
      for (const y of [12, 16]) {
        c.fillRect(-3.4, y, 6.8, 2.2);
      }
      // spike at the foot
      poly(c, [-2.5, 22, 2.5, 22, 0, 28]);
      c.fillStyle = RP.iron3;
      c.fill();
      c.lineWidth = 1.5;
      c.stroke();
      // head: adze behind, hooked beak in front
      c.beginPath();
      c.moveTo(-5, -22);
      c.lineTo(5, -23);
      c.quadraticCurveTo(20, -21, 25, -8);
      c.lineTo(22, -9);
      c.quadraticCurveTo(15, -15, 5, -14);
      c.lineTo(-5, -14);
      c.lineTo(-15, -16);
      c.lineTo(-17, -21);
      c.closePath();
      c.fillStyle = linear(c, 0, -23, 0, -13, [
        [0, '#b9b2c8'],
        [0.5, RP.iron3],
        [1, RP.iron1],
      ]);
      c.fill();
      c.lineWidth = 2.2;
      c.strokeStyle = OUT;
      c.stroke();
      // teeth on the beak
      c.fillStyle = RP.iron1;
      for (const [x, y] of [
        [12, -14.5],
        [17, -12.5],
      ]) {
        poly(c, [x - 2, y, x + 2, y + 0.5, x, y + 2.6]);
        c.fill();
      }
      // collar
      roundRect(c, -4.5, -24, 9, 12, 2);
      c.fillStyle = RP.iron2;
      c.fill();
      c.stroke();
      c.fillStyle = RP.brassHi;
      circle(c, 0, -18, 1.6);
      c.fill();
    });
    // ice chips flying from the beak
    chip(c, 22, 8, 1.1, 0.3);
    chip(c, 15, 18, 0.9, -0.6);
    chip(c, 26, 20, 0.7, 1.2);
    c.fillStyle = RP.iceRim;
    for (const [x, y] of [
      [20, 14],
      [27, 13],
    ]) {
      star(c, x, y, 4, 2.6, 0.8);
      c.fill();
    }
  },
  thawburst: (c) => {
    glow(c, 0, 2, 34, RP.fire1, 0.6);
    const puffs: number[][] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU - Math.PI / 2;
      const r = i % 2 ? 17 : 19;
      puffs.push([Math.cos(a) * r, 2 + Math.sin(a) * r * 0.9, i % 2 ? 7.5 : 9]);
    }
    cloud(c, puffs, RP.snow0, RP.skyGlow);
    // hot core
    glow(c, 0, 2, 18, RP.fire2, 0.9);
    c.fillStyle = OUT;
    circle(c, 0, 2, 9.5);
    c.fill();
    c.fillStyle = radial(c, 0, 2, 0, 8, [
      [0, '#ffffff'],
      [0.4, RP.fire3],
      [0.75, RP.fire2],
      [1, RP.fire1],
    ]);
    circle(c, 0, 2, 8);
    c.fill();
    // flying drops
    drop(c, -26, -16, 2.2);
    drop(c, 26, -12, 2);
    drop(c, -24, 24, 1.8);
    drop(c, 25, 25, 2);
  },
  thawburst_evo: (c) => {
    glow(c, 0, 10, 36, RP.fire1, 0.7);
    // three geysers
    for (const [x, tx, ty, w] of [
      [-6, -18, -16, 4],
      [6, 18, -16, 4],
      [0, 0, -22, 5],
    ] as const) {
      c.beginPath();
      c.moveTo(x - w, 10);
      c.quadraticCurveTo(tx - w * 0.6, (ty + 10) / 2, tx - w * 0.7, ty);
      c.lineTo(tx + w * 0.7, ty);
      c.quadraticCurveTo(tx + w * 0.6, (ty + 10) / 2, x + w, 10);
      c.closePath();
      c.lineWidth = 3.6;
      c.strokeStyle = OUT;
      c.stroke();
      c.fillStyle = linear(c, 0, 10, 0, ty, [
        [0, RP.fire2],
        [0.35, RP.ice2],
        [1, RP.ice3],
      ]);
      c.fill();
      c.strokeStyle = withAlpha('#ffffff', 0.8);
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(x - 0.5, 6);
      c.quadraticCurveTo(tx - 0.5, (ty + 10) / 2, tx - 0.5, ty + 4);
      c.stroke();
    }
    // steam caps
    cloud(
      c,
      [
        [-21, -18, 6],
        [-15, -21, 5],
        [21, -18, 6],
        [15, -21, 5],
        [-3, -24, 6.5],
        [4, -25, 6],
      ],
      RP.snow0,
      RP.skyGlow,
    );
    // heart core
    glow(c, 0, 14, 20, RP.fire2, 0.9);
    heartPath(c, 0, 14, 12);
    c.fillStyle = radial(c, -2, 12, 1, 16, [
      [0, RP.fire3],
      [0.45, RP.fire2],
      [1, RP.fire0],
    ]);
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = OUT;
    c.stroke();
    c.fillStyle = '#ffffff';
    ellipse(c, -5, 9.5, 3, 2, -0.6);
    c.fill();
    drop(c, -26, 2, 2);
    drop(c, 26, 2, 2);
  },
  coalpot: (c) => {
    glow(c, 0, 6, 34, RP.fire1, 0.45);
    // warm ring on the ground
    c.lineWidth = 3;
    c.strokeStyle = withAlpha(RP.fire2, 0.85);
    c.setLineDash([5, 4]);
    ellipse(c, 0, 19, 28, 8);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = withAlpha(RP.fire1, 0.25);
    ellipse(c, 0, 19, 26, 7);
    c.fill();
    // flame
    flame(c, 0, -2, 7.5, 26, 1, true);
    // pot body
    c.beginPath();
    c.moveTo(-17, -3);
    c.bezierCurveTo(-22, 6, -18, 20, -10, 21);
    c.lineTo(10, 21);
    c.bezierCurveTo(18, 20, 22, 6, 17, -3);
    c.closePath();
    c.fillStyle = linear(c, -18, 0, 18, 0, [
      [0, CLAY1],
      [0.6, CLAY0],
      [1, '#4a1e14'],
    ]);
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = OUT;
    c.stroke();
    // iron band
    c.fillStyle = RP.iron2;
    roundRect(c, -19.5, 5, 39, 4.5, 2);
    c.fill();
    c.lineWidth = 1.6;
    c.stroke();
    c.fillStyle = RP.brass;
    for (const x of [-12, 0, 12]) {
      circle(c, x, 7.2, 1.2);
      c.fill();
    }
    // rim with glowing coals
    ellipse(c, 0, -3, 18, 5);
    c.fillStyle = CLAY1;
    c.fill();
    c.lineWidth = 2.2;
    c.stroke();
    ellipse(c, 0, -3, 14.5, 3.4);
    c.fillStyle = radial(c, 0, -3, 1, 14, [
      [0, RP.fire3],
      [0.5, RP.fire1],
      [1, RP.fire0],
    ]);
    c.fill();
    c.fillStyle = RP.coal;
    for (const [x, r] of [
      [-9, 2.6],
      [-3, 2],
      [7, 2.8],
      [11, 1.8],
    ]) {
      circle(c, x, -3.4, r);
      c.fill();
    }
    flame(c, 0, -4, 4.6, 16, 1);
  },
  // -------------------------------------------------------------- passives
  banked: (c) => {
    glow(c, 0, 12, 34, RP.fire1, 0.75);
    // glow pooled under the mound
    c.fillStyle = radial(c, 0, 18, 2, 28, [
      [0, RP.fire2],
      [0.5, RP.fire1],
      [1, withAlpha(RP.fire0, 0)],
    ]);
    ellipse(c, 0, 18, 29, 8);
    c.fill();
    // ash mound
    c.beginPath();
    c.moveTo(-26, 18);
    c.bezierCurveTo(-22, -2, -10, -10, 0, -10);
    c.bezierCurveTo(10, -10, 22, -2, 26, 18);
    c.closePath();
    c.fillStyle = linear(c, 0, -10, 0, 18, [
      [0, ASH1],
      [0.7, ASH0],
      [1, '#7a3a28'],
    ]);
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = OUT;
    c.stroke();
    // coals peeking through the ash, with glowing seams
    coalLump(c, -14, 12, 6, 3, 0);
    coalLump(c, 12, 13, 6.5, 8, 0);
    coalLump(c, -1, 15, 5, 11, 0);
    c.strokeStyle = RP.fire1;
    c.lineWidth = 2;
    for (const pts of [
      [-20, 17, -16, 7, -9, 9, -5, 15],
      [5, 16, 7, 8, 16, 7, 19, 16],
      [-8, 2, -3, 5, 2, 0],
    ]) {
      c.beginPath();
      c.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
      c.stroke();
    }
    // ash highlight
    c.fillStyle = withAlpha('#c9c3d2', 0.7);
    ellipse(c, -6, -5, 8, 2.4, -0.2);
    c.fill();
    // the one bright ember
    glow(c, 6, -12, 14, RP.fire2, 1);
    c.fillStyle = OUT;
    circle(c, 6, -11, 5.2);
    c.fill();
    c.fillStyle = RP.fire1;
    circle(c, 6, -11, 4);
    c.fill();
    c.fillStyle = RP.fire3;
    star(c, 6, -11, 4, 3.2, 1.2, 0.3);
    c.fill();
    c.fillStyle = RP.fire2;
    for (const [x, y] of [
      [12, -20],
      [2, -22],
    ]) {
      circle(c, x, y, 1.3);
      c.fill();
    }
  },
  wool: (c) => {
    glow(c, 0, 2, 32, RP.fire1, 0.4);
    at(c, -3, 0, 1, -0.18, () => {
      // mitten silhouette
      const mitt = () => {
        c.beginPath();
        c.moveTo(-12, 12);
        c.lineTo(-12, 2);
        // thumb
        c.bezierCurveTo(-20, 0, -24, -8, -19, -11);
        c.bezierCurveTo(-15, -13, -12, -8, -11, -5);
        // hand
        c.bezierCurveTo(-12, -20, -6, -25, 1, -25);
        c.bezierCurveTo(10, -25, 14, -17, 14, -6);
        c.lineTo(14, 12);
        c.closePath();
      };
      mitt();
      c.fillStyle = linear(c, -20, 0, 14, 0, [
        [0, '#d8654a'],
        [1, P.rust],
      ]);
      c.fill();
      c.lineWidth = 2.6;
      c.strokeStyle = OUT;
      c.stroke();
      // knit pattern
      c.save();
      mitt();
      c.clip();
      c.strokeStyle = withAlpha(P.parchment, 0.9);
      c.lineWidth = 1.8;
      for (const y of [-16, -6]) {
        c.beginPath();
        for (let x = -12; x <= 14; x += 5) {
          c.moveTo(x, y);
          c.lineTo(x + 2.5, y + 3);
          c.lineTo(x + 5, y);
        }
        c.stroke();
      }
      c.fillStyle = P.parchment;
      for (const x of [-8, -2, 4, 10]) {
        circle(c, x, -11, 1.1);
        c.fill();
      }
      c.restore();
      // ribbed cuff
      roundRect(c, -14, 10, 30, 12, 3);
      c.fillStyle = P.parchment;
      c.fill();
      c.lineWidth = 2.4;
      c.strokeStyle = OUT;
      c.stroke();
      c.strokeStyle = P.parchmentDim;
      c.lineWidth = 1.5;
      for (let x = -10; x <= 12; x += 4) {
        c.beginPath();
        c.moveTo(x, 12.5);
        c.lineTo(x, 19.5);
        c.stroke();
      }
    });
    // wax candle stub
    glow(c, 20, 0, 14, RP.fire2, 0.9);
    roundRect(c, 15, 8, 10, 15, 2);
    c.fillStyle = linear(c, 15, 0, 25, 0, [
      [0, '#fff6dc'],
      [1, '#e8cf9a'],
    ]);
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = OUT;
    c.stroke();
    // drip
    c.fillStyle = '#fff6dc';
    c.beginPath();
    c.moveTo(16, 9);
    c.lineTo(19, 9);
    c.lineTo(19, 15);
    c.arc(17.5, 15, 1.5, 0, Math.PI);
    c.closePath();
    c.fill();
    c.strokeStyle = RP.iron1;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(20, 8);
    c.lineTo(20, 5);
    c.stroke();
    flame(c, 20, 6, 3.4, 13, 1);
  },
  hobnail: (c) => {
    glow(c, 0, 0, 32, RP.brass, 0.4);
    at(c, -2, 1, 1, 0.38, () => {
      // forefoot
      const fore = () => {
        c.beginPath();
        c.moveTo(-9, 2);
        c.bezierCurveTo(-14, -8, -13, -26, 0, -27);
        c.bezierCurveTo(13, -26, 14, -8, 9, 2);
        c.quadraticCurveTo(0, 5, -9, 2);
        c.closePath();
      };
      const heel = () => roundRect(c, -9, 8, 18, 18, 7);
      // upper of the boot showing around the sole
      for (const f of [fore, heel]) {
        f();
        c.fillStyle = '#5a3e30';
        c.fill();
        c.lineWidth = 6;
        c.strokeStyle = OUT;
        c.stroke();
        c.lineWidth = 3;
        c.strokeStyle = '#7a5440';
        c.stroke();
        f();
        c.fillStyle = linear(c, -12, 0, 12, 0, [
          [0, '#4a3630'],
          [1, RP.bark],
        ]);
        c.fill();
      }
      // waist between
      c.fillStyle = '#2a1e1c';
      roundRect(c, -6, 1, 12, 9, 2);
      c.fill();
      // nails
      const nails: number[][] = [];
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * 0.95 + (i / 8) * Math.PI * 1.1;
        nails.push([Math.cos(a) * 8.5, -12 + Math.sin(a) * 11]);
      }
      nails.push([-7, -2], [7, -2], [0, -12], [-3.5, -6], [3.5, -6]);
      for (const [x, y] of [
        [-5.5, 12],
        [0, 11.5],
        [5.5, 12],
        [-5.5, 17],
        [5.5, 17],
        [-5.5, 22],
        [0, 22.5],
        [5.5, 22],
        [0, 17],
      ])
        nails.push([x, y]);
      for (const [x, y] of nails) {
        c.fillStyle = OUT;
        circle(c, x, y, 2.3);
        c.fill();
        c.fillStyle = RP.brass;
        circle(c, x, y, 1.7);
        c.fill();
        c.fillStyle = RP.brassHi;
        circle(c, x - 0.5, y - 0.5, 0.8);
        c.fill();
      }
    });
    // chip of ice knocked loose
    chip(c, 21, -18, 1.4, 0.4);
    chip(c, 25, -6, 0.9, -0.5);
    c.fillStyle = RP.iceRim;
    star(c, 16, -26, 4, 2.6, 0.8);
    c.fill();
  },
  // ------------------------------------------------- synergies and sources
  web: (c) => {
    glow(c, 0, 0, 34, RP.fire1, 0.6);
    const ends: number[][] = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      ends.push([Math.cos(a) * 21, Math.sin(a) * 21 + 1]);
    }
    // faint web between the pots
    c.strokeStyle = withAlpha(RP.fire2, 0.5);
    c.lineWidth = 1.5;
    c.setLineDash([2, 3]);
    poly(c, ends.flat());
    c.stroke();
    c.setLineDash([]);
    for (const [x, y] of ends) chain(c, 0, 0, x * 0.78, y * 0.78, 3, 5);
    for (const [x, y] of ends) {
      // tiny fire pot
      flame(c, x, y - 2, 2.6, 9, 0);
      c.beginPath();
      c.moveTo(x - 5.5, y - 2);
      c.quadraticCurveTo(x - 6, y + 5, x - 3, y + 5);
      c.lineTo(x + 3, y + 5);
      c.quadraticCurveTo(x + 6, y + 5, x + 5.5, y - 2);
      c.closePath();
      c.fillStyle = CLAY1;
      c.fill();
      c.lineWidth = 1.8;
      c.strokeStyle = OUT;
      c.stroke();
    }
    glow(c, 0, 0, 12, RP.fire3, 1);
    c.fillStyle = '#ffffff';
    star(c, 0, 0, 4, 6, 2);
    c.fill();
  },
  shock: (c) => {
    glow(c, -8, 0, 26, RP.fire1, 0.7);
    glow(c, 10, 0, 26, RP.ice1, 0.7);
    // shard outline points (tall crystal), split by a crack
    const crack = [1, -27, -2, -15, 3, -6, -2, 3, 2, 12, -1, 27];
    const left = [1, -27, -14, -10, -12, 14, -1, 27];
    const right = [1, -27, 14, -12, 12, 12, -1, 27];
    const half = (outer: number[], dx: number, fill: CanvasGradient, hi: string) => {
      c.save();
      c.translate(dx, 0);
      c.beginPath();
      c.moveTo(outer[0], outer[1]);
      for (let i = 2; i < outer.length; i += 2) c.lineTo(outer[i], outer[i + 1]);
      for (let i = crack.length - 4; i >= 2; i -= 2) c.lineTo(crack[i], crack[i + 1]);
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      c.lineWidth = 2.4;
      c.strokeStyle = OUT;
      c.stroke();
      // facet highlight
      poly(c, [outer[0], outer[1], outer[2], outer[3], (outer[2] + outer[0]) / 2 + (outer[2] < 0 ? 4 : -4), 0]);
      c.fillStyle = hi;
      c.fill();
      c.restore();
    };
    half(
      left,
      -2.5,
      linear(c, -14, 0, 0, 0, [
        [0, RP.fire0],
        [0.5, RP.fire1],
        [1, RP.fire2],
      ]),
      withAlpha(RP.fire3, 0.85),
    );
    half(
      right,
      2.5,
      linear(c, 0, 0, 14, 0, [
        [0, RP.ice3],
        [0.5, RP.ice2],
        [1, RP.ice1],
      ]),
      withAlpha('#ffffff', 0.8),
    );
    // crack light
    c.strokeStyle = '#ffffff';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(crack[0], crack[1]);
    for (let i = 2; i < crack.length; i += 2) c.lineTo(crack[i], crack[i + 1]);
    c.stroke();
    // sparks and frost bits
    c.fillStyle = RP.fire2;
    for (const [x, y] of [
      [-22, -14],
      [-24, 6],
      [-19, 20],
    ]) {
      circle(c, x, y, 1.6);
      c.fill();
    }
    c.fillStyle = RP.iceRim;
    for (const [x, y] of [
      [22, -16],
      [24, 8],
    ]) {
      star(c, x, y, 4, 3, 0.9);
      c.fill();
    }
  },
  wain: (c) => {
    glow(c, 0, 2, 34, RP.fire1, 0.55);
    // chimney puff
    cloud(
      c,
      [
        [11, -27, 4],
        [17, -30, 4.5],
        [23, -27, 3.5],
      ],
      RP.snow1,
      RP.snow3,
      1.5,
    );
    at(c, 0, 4, 1.08, 0, () => wain(c));
  },
  frost: (c) => {
    glow(c, 0, 0, 34, RP.ice1, 0.8);
    snowflake(c, 0, 0, 25, RP.ice0, 6.5);
    snowflake(c, 0, 0, 24, RP.ice2, 3.6);
    snowflake(c, 0, 0, 23, RP.iceRim, 1.4);
    c.fillStyle = RP.ice0;
    star(c, 0, 0, 6, 8, 4.5);
    c.fill();
    c.fillStyle = RP.ice3;
    star(c, 0, 0, 6, 6, 3.2);
    c.fill();
  },
  heat: (c) => {
    glow(c, 0, 0, 34, RP.fire1, 0.8);
    flame(c, 0, 14, 13, 40, 2, true);
    coalLump(c, -14, 19, 7, 4, 1);
    coalLump(c, 14, 19, 7, 9, 1);
    coalLump(c, 0, 22, 7.5, 21, 2);
  },
  coal: (c) => {
    glow(c, 0, 4, 32, RP.fire1, 0.55);
    coalLump(c, 0, 3, 25, 7, 0);
    // ember glints
    for (const [x, y, r] of [
      [-8, 9, 3],
      [9, 5, 2.4],
      [2, 13, 2],
      [-12, -2, 1.8],
    ]) {
      glow(c, x, y, r * 4, RP.fire1, 0.9);
      c.fillStyle = RP.fire1;
      star(c, x, y, 4, r * 1.6, r * 0.6, 0.2);
      c.fill();
      c.fillStyle = RP.fire3;
      circle(c, x, y, r * 0.55);
      c.fill();
    }
    c.fillStyle = withAlpha('#a9a1c0', 0.8);
    poly(c, [-6, -14, 4, -17, 1, -10]);
    c.fill();
  },
  // ---------------------------------------------------------- waystone gifts
  gift_grate: (c) => {
    glow(c, 0, 0, 36, RP.fire1, 0.6);
    c.fillStyle = withAlpha(RP.fire2, 0.3);
    ellipse(c, 0, 2, 30, 14);
    c.fill();
    // flames behind the bars
    grate(c, 0, 4, 40, 26, 5);
    for (const [x, h] of [
      [-12, 13],
      [-4, 17],
      [4, 15],
      [12, 12],
    ])
      flame(c, x, 12, 3.4, h, 0);
    c.strokeStyle = RP.iron0;
    c.lineWidth = 2.6;
    for (const x of [-10.4, -3.6, 3.2, 10]) {
      c.beginPath();
      c.moveTo(x + 0.4, -5);
      c.lineTo(x + 0.4, 13);
      c.stroke();
    }
    roundRect(c, -16.5, -5.5, 33, 19, 2);
    c.strokeStyle = RP.brassHi;
    c.lineWidth = 2.2;
    c.stroke();
    // widening arrows
    for (const d of [-1, 1]) {
      poly(c, [d * 29, 4, d * 22, -4, d * 22, 12]);
      c.fillStyle = RP.fire2;
      c.fill();
      c.lineWidth = 1.8;
      c.strokeStyle = OUT;
      c.stroke();
    }
    c.strokeStyle = withAlpha(RP.fire3, 0.75);
    c.lineWidth = 2;
    for (const d of [-1, 1]) {
      c.beginPath();
      c.moveTo(d * 12, -16);
      c.lineTo(d * 24, -20);
      c.moveTo(d * 12, 22);
      c.lineTo(d * 24, 26);
      c.stroke();
    }
  },
  gift_runners: (c) => {
    glow(c, 0, 4, 32, RP.ice1, 0.4);
    // motion streaks
    c.lineCap = 'round';
    for (const [y, x0, x1, a] of [
      [-10, -28, -16, 0.6],
      [0, -30, -14, 0.8],
      [10, -28, -18, 0.6],
    ]) {
      c.strokeStyle = withAlpha(RP.snow2, a);
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(x0, y);
      c.lineTo(x1, y);
      c.stroke();
    }
    // snow spray behind the runner
    c.fillStyle = RP.snow0;
    for (const [x, y, r] of [
      [-24, 16, 2.4],
      [-28, 11, 1.6],
      [-20, 11, 1.4],
    ]) {
      circle(c, x, y, r);
      c.fill();
    }
    // the leg
    c.strokeStyle = OUT;
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(-4, -26);
    c.lineTo(8, -6);
    c.lineTo(2, 12);
    c.stroke();
    c.strokeStyle = RP.iron2;
    c.lineWidth = 5.6;
    c.stroke();
    c.strokeStyle = RP.iron3;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-5, -24);
    c.lineTo(6, -7);
    c.stroke();
    c.fillStyle = RP.brass;
    circle(c, 8, -6, 4);
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = OUT;
    c.stroke();
    c.fillStyle = RP.brassHi;
    circle(c, 7, -7, 1.4);
    c.fill();
    // struts down to the runner
    c.strokeStyle = OUT;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-8, 18);
    c.lineTo(2, 11);
    c.lineTo(12, 18);
    c.stroke();
    c.strokeStyle = RP.iron3;
    c.lineWidth = 2.4;
    c.stroke();
    // runner
    c.beginPath();
    c.moveTo(-22, 19);
    c.lineTo(16, 19);
    c.quadraticCurveTo(26, 19, 26, 11);
    c.quadraticCurveTo(26, 7, 23, 7);
    c.strokeStyle = OUT;
    c.lineWidth = 7;
    c.stroke();
    c.strokeStyle = RP.iron3;
    c.lineWidth = 4;
    c.stroke();
    c.strokeStyle = '#c9c2d8';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-20, 20.5);
    c.lineTo(16, 20.5);
    c.stroke();
    // foot
    roundRect(c, -4, 9, 12, 5, 2);
    c.fillStyle = RP.iron1;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = OUT;
    c.stroke();
  },
  gift_whistle: (c) => {
    glow(c, 6, -10, 32, RP.snow3, 0.35);
    glow(c, -6, 10, 22, RP.brass, 0.5);
    // jet of steam
    cloud(
      c,
      [
        [2, -16, 4],
        [7, -20, 5],
        [13, -23, 6.5],
        [21, -24, 7],
        [17, -16, 4.5],
        [25, -15, 4],
      ],
      RP.snow0,
      RP.snow3,
    );
    at(c, -6, 6, 1, -0.32, () => {
      // pipe below
      roundRect(c, -3, 14, 6, 12, 1.5);
      c.fillStyle = RP.iron2;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = OUT;
      c.stroke();
      // lever
      c.strokeStyle = OUT;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(0, 18);
      c.lineTo(13, 13);
      c.stroke();
      c.strokeStyle = RP.iron3;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#9a2a20';
      circle(c, 13, 13, 2.8);
      c.fill();
      c.lineWidth = 1.4;
      c.strokeStyle = OUT;
      c.stroke();
      // bell body
      roundRect(c, -7.5, -12, 15, 27, 3);
      c.fillStyle = linear(c, -7.5, 0, 7.5, 0, [
        [0, RP.brassHi],
        [0.45, RP.brass],
        [1, '#7a5420'],
      ]);
      c.fill();
      c.lineWidth = 2.2;
      c.strokeStyle = OUT;
      c.stroke();
      // mouth slot
      roundRect(c, -7.5, 4, 15, 4, 1);
      c.fillStyle = RP.iron0;
      c.fill();
      // rings
      c.fillStyle = '#7a5420';
      c.fillRect(-7.5, -4, 15, 1.6);
      c.fillRect(-7.5, 11, 15, 1.6);
      // dome cap
      c.beginPath();
      c.arc(0, -12, 7.5, Math.PI, 0);
      c.closePath();
      c.fillStyle = RP.brass;
      c.fill();
      c.lineWidth = 2.2;
      c.stroke();
      c.fillStyle = RP.brassHi;
      circle(c, 0, -20, 2.4);
      c.fill();
      c.lineWidth = 1.4;
      c.stroke();
      c.fillStyle = withAlpha('#ffffff', 0.6);
      roundRect(c, -5.5, -10, 2.2, 12, 1);
      c.fill();
    });
  },
  gift_scuttle: (c) => {
    glow(c, 0, 2, 32, RP.fire1, 0.4);
    // handle behind
    c.strokeStyle = OUT;
    c.lineWidth = 5;
    c.beginPath();
    c.arc(-6, -6, 15, Math.PI * 1.05, Math.PI * 1.75);
    c.stroke();
    c.strokeStyle = RP.brass;
    c.lineWidth = 2.6;
    c.stroke();
    // heaped coal
    for (const [x, y, r, s] of [
      [-12, -10, 7, 1],
      [-2, -13, 7.5, 2],
      [9, -8, 7, 3],
      [18, -3, 5.5, 4],
      [3, -5, 6, 5],
    ])
      coalLump(c, x, y, r, s, 1);
    // bucket with slanted lip
    c.beginPath();
    c.moveTo(-20, -8);
    c.lineTo(27, -1);
    c.lineTo(15, 9);
    c.lineTo(12, 22);
    c.lineTo(-16, 22);
    c.closePath();
    c.fillStyle = linear(c, -20, 0, 24, 0, [
      [0, RP.brassHi],
      [0.35, RP.brass],
      [1, '#7a5420'],
    ]);
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = OUT;
    c.stroke();
    // lip rim
    c.beginPath();
    c.moveTo(-20, -8);
    c.lineTo(27, -1);
    c.lineWidth = 3;
    c.strokeStyle = RP.brassHi;
    c.stroke();
    // iron bands
    c.strokeStyle = RP.iron1;
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(-18.5, 6);
    c.lineTo(14, 9);
    c.moveTo(-16.5, 17);
    c.lineTo(12.6, 17);
    c.stroke();
    // foot
    roundRect(c, -18, 21, 32, 4, 1.5);
    c.fillStyle = RP.iron2;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = OUT;
    c.stroke();
  },
  gift_stones: (c) => {
    glow(c, 0, 6, 34, RP.fire1, 0.55);
    // heat shimmer
    c.strokeStyle = withAlpha(RP.fire2, 0.75);
    c.lineWidth = 2;
    for (const x of [-12, 0, 12]) {
      c.beginPath();
      c.moveTo(x, -6);
      c.bezierCurveTo(x - 4, -12, x + 4, -16, x, -22);
      c.bezierCurveTo(x - 3, -25, x + 2, -27, x, -29);
      c.stroke();
    }
    const stone = (x: number, y: number, rx: number, ry: number, rot: number) => {
      ellipse(c, x, y, rx + 1.4, ry + 1.4, rot);
      c.fillStyle = OUT;
      c.fill();
      ellipse(c, x, y, rx, ry, rot);
      c.fillStyle = radial(c, x, y + ry * 0.2, 1, rx, [
        [0, RP.fire3],
        [0.35, RP.fire1],
        [0.75, '#7a3a2c'],
        [1, RP.slate2],
      ]);
      c.fill();
      c.fillStyle = withAlpha('#ffffff', 0.45);
      ellipse(c, x - rx * 0.35, y - ry * 0.45, rx * 0.35, ry * 0.18, rot - 0.2);
      c.fill();
    };
    stone(-13, 13, 12, 8, 0.15);
    stone(13, 14, 11, 7.5, -0.2);
    stone(0, 2, 11, 7.5, -0.05);
  },
  gift_lanterns: (c) => {
    glow(c, 0, 4, 34, RP.fire1, 0.45);
    // bar
    roundRect(c, -27, -21, 54, 5, 2.5);
    c.fillStyle = RP.iron2;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = OUT;
    c.stroke();
    c.fillStyle = RP.brass;
    for (const x of [-27, 27]) {
      circle(c, x, -18.5, 3.4);
      c.fill();
      c.stroke();
    }
    // hooks
    c.strokeStyle = RP.iron3;
    c.lineWidth = 1.8;
    for (const x of [-12, 12]) {
      c.beginPath();
      c.moveTo(x, -16);
      c.lineTo(x, -10);
      c.stroke();
    }
    lantern(c, -12, 2, 1.05);
    lantern(c, 12, 2, 1.05);
    // thrown embers
    for (const [x, y, rot] of [
      [-22, 20, -2.4],
      [22, 20, 2.4],
    ] as const) {
      c.strokeStyle = withAlpha(RP.fire2, 0.7);
      c.lineWidth = 1.6;
      c.setLineDash([2, 3]);
      c.beginPath();
      c.moveTo(x * 0.55, 12);
      c.quadraticCurveTo(x * 0.85, 13, x, y);
      c.stroke();
      c.setLineDash([]);
      at(c, x, y, 1, rot, () => flame(c, 0, 3, 3.2, 9, 0, true));
    }
  },
  gift_kettle: (c) => {
    glow(c, 0, 8, 32, RP.fire1, 0.55);
    // steam curl to a heart
    c.strokeStyle = withAlpha(RP.snow0, 0.85);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(23, -3);
    c.bezierCurveTo(28, -10, 18, -12, 20, -17);
    c.stroke();
    heartPath(c, 14, -22, 7);
    c.fillStyle = RP.snow0;
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = OUT;
    c.stroke();
    heartPath(c, 14, -22, 4);
    c.fillStyle = RP.skyGlow;
    c.fill();
    // handle
    c.strokeStyle = OUT;
    c.lineWidth = 5.4;
    c.beginPath();
    c.arc(-3, -2, 13, Math.PI * 1.1, Math.PI * 1.9);
    c.stroke();
    c.strokeStyle = RP.brass;
    c.lineWidth = 2.8;
    c.stroke();
    // spout
    c.beginPath();
    c.moveTo(10, 8);
    c.quadraticCurveTo(18, 6, 23, -4);
    c.lineTo(26, -2);
    c.quadraticCurveTo(22, 12, 12, 16);
    c.closePath();
    c.fillStyle = RP.iron2;
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = OUT;
    c.stroke();
    // body
    ellipse(c, -3, 11, 17, 12);
    c.fillStyle = radial(c, -9, 5, 1, 20, [
      [0, RP.iron3],
      [0.6, RP.iron2],
      [1, RP.iron1],
    ]);
    c.fill();
    c.lineWidth = 2.4;
    c.stroke();
    // warm glow on the belly
    c.fillStyle = withAlpha(RP.fire1, 0.55);
    ellipse(c, -3, 18, 12, 4);
    c.fill();
    // lid and knob
    ellipse(c, -3, 0, 9, 3);
    c.fillStyle = RP.iron3;
    c.fill();
    c.lineWidth = 1.8;
    c.stroke();
    c.fillStyle = RP.brass;
    circle(c, -3, -3, 2.6);
    c.fill();
    c.stroke();
    c.fillStyle = withAlpha('#ffffff', 0.4);
    ellipse(c, -11, 6, 3, 5, 0.5);
    c.fill();
  },
  // ------------------------------------------------------------ achievements
  ach_summit: (c) => {
    glow(c, 0, -12, 34, RP.fire2, 0.7);
    // rays
    c.fillStyle = withAlpha(RP.fire3, 0.7);
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI + (i / 8) * Math.PI;
      c.save();
      c.translate(0, -14);
      c.rotate(a);
      poly(c, [14, -1.6, 27, 0, 14, 1.6]);
      c.fill();
      c.restore();
    }
    // mountain
    poly(c, [-32, 30, -12, 2, -6, 6, 0, -2, 14, 12, 32, 30]);
    c.fillStyle = linear(c, -20, 0, 20, 30, [
      [0, RP.slate3],
      [1, RP.slate1],
    ]);
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = RP.out;
    c.stroke();
    poly(c, [-12, 2, -6, 6, 0, -2, 7, 5, 4, 9, 0, 6, -5, 11, -9, 7, -16, 8]);
    c.fillStyle = RP.snow0;
    c.fill();
    // brazier
    flame(c, 0, -8, 9, 26, 1, true);
    c.beginPath();
    c.moveTo(-11, -9);
    c.lineTo(11, -9);
    c.lineTo(7, -2);
    c.lineTo(-7, -2);
    c.closePath();
    c.fillStyle = RP.brass;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = OUT;
    c.stroke();
    c.fillStyle = RP.brassHi;
    c.fillRect(-10, -9, 20, 1.6);
    c.strokeStyle = OUT;
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(-5, -2);
    c.lineTo(-7, 3);
    c.moveTo(5, -2);
    c.lineTo(7, 3);
    c.stroke();
  },
  ach_tarn: (c) => {
    glow(c, 0, 0, 34, RP.ice1, 0.55);
    const disc = () => ellipse(c, 0, 4, 28, 20);
    disc();
    c.fillStyle = RP.out;
    c.fill();
    ellipse(c, 0, 4, 26.5, 18.5);
    c.fillStyle = radial(c, -6, -2, 2, 30, [
      [0, RP.ice3],
      [0.5, RP.ice2],
      [1, RP.ice1],
    ]);
    c.fill();
    // the shape under the ice
    c.save();
    ellipse(c, 0, 4, 26.5, 18.5);
    c.clip();
    c.fillStyle = withAlpha(RP.ice0, 0.7);
    c.beginPath();
    c.moveTo(-20, 10);
    c.quadraticCurveTo(-4, 0, 12, 8);
    c.lineTo(22, 2);
    c.lineTo(20, 14);
    c.lineTo(12, 11);
    c.quadraticCurveTo(-4, 20, -20, 10);
    c.fill();
    c.restore();
    // fin breaking through
    poly(c, [-4, 4, 4, -18, 8, 4]);
    c.fillStyle = RP.ice0;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = RP.out;
    c.stroke();
    poly(c, [3, -14, 4, -18, 6, 0, 4, 2]);
    c.fillStyle = RP.glare1;
    c.fill();
    // cracks
    c.strokeStyle = RP.iceRim;
    c.lineWidth = 1.8;
    for (const pts of [
      [2, 4, -10, 0, -20, -4],
      [2, 4, -8, 12, -16, 18],
      [4, 4, 14, 8, 24, 6],
      [4, 4, 10, 16, 8, 21],
      [-10, 0, -12, -8],
      [14, 8, 18, -4],
    ]) {
      c.beginPath();
      c.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
      c.stroke();
    }
    chip(c, -8, -8, 1, 0.2);
    chip(c, 14, -10, 0.9, -0.4);
  },
  ach_cairn: (c) => {
    glow(c, 0, 0, 34, RP.fire1, 0.35);
    glow(c, 0, 8, 30, RP.snow3, 0.3);
    const stone = (x: number, y: number, rx: number, ry: number, rot: number) => {
      ellipse(c, x, y, rx, ry, rot);
      c.fillStyle = linear(c, x, y - ry, x, y + ry, [
        [0, '#a9b4cc'],
        [0.5, RP.slate3],
        [1, RP.slate2],
      ]);
      c.fill();
      c.lineWidth = 2.4;
      c.strokeStyle = RP.out;
      c.stroke();
      c.fillStyle = RP.snow0;
      ellipse(c, x - rx * 0.1, y - ry * 0.5, rx * 0.62, ry * 0.32, rot);
      c.fill();
    };
    // ground
    c.fillStyle = withAlpha(RP.snow2, 0.45);
    ellipse(c, 0, 25, 29, 5);
    c.fill();
    // what is left standing
    stone(-12, 19, 14, 7, 0);
    stone(-13, 8, 10.5, 5.5, 0.1);
    // a stone tumbling off
    stone(17, 19, 8, 5.5, 0.7);
    // motion arcs
    c.strokeStyle = withAlpha(RP.snow0, 0.7);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(4, 18, 15, -1.4, -0.55);
    c.stroke();
    // the split stone, halves flying apart
    const half = (dx: number, dy: number, rot: number, side: number) => {
      at(c, 2 + dx, -10 + dy, 1, rot, () => {
        c.beginPath();
        if (side < 0) c.ellipse(0, 0, 12, 8, 0, Math.PI * 0.5, Math.PI * 1.5);
        else c.ellipse(0, 0, 12, 8, 0, -Math.PI * 0.5, Math.PI * 0.5);
        const s = side < 0 ? 1 : -1;
        c.lineTo(s * 0, -8);
        c.lineTo(s * 2, -4);
        c.lineTo(s * -1.5, 0);
        c.lineTo(s * 2, 4);
        c.lineTo(0, 8);
        c.closePath();
        c.fillStyle = linear(c, 0, -8, 0, 8, [
          [0, '#a9b4cc'],
          [0.5, RP.slate3],
          [1, RP.slate2],
        ]);
        c.fill();
        c.lineWidth = 2.4;
        c.strokeStyle = RP.out;
        c.stroke();
        c.fillStyle = RP.snow0;
        ellipse(c, side * 5, -5, 5, 2.2, 0);
        c.fill();
      });
    };
    half(-5, 1, -0.35, -1);
    half(5, -1, 0.35, 1);
    // the crack flash
    glow(c, 2, -10, 14, RP.fire2, 1);
    c.fillStyle = RP.fire3;
    star(c, 2, -10, 4, 9, 2, 0);
    c.fill();
    c.fillStyle = '#ffffff';
    star(c, 2, -10, 4, 5, 1.2, Math.PI / 4);
    c.fill();
    c.fillStyle = RP.slate3;
    for (const [x, y, r] of [
      [-10, -22, 1.8],
      [16, -24, 2],
      [22, -12, 1.5],
    ]) {
      circle(c, x, y, r);
      c.fill();
    }
  },
  ach_blaze: (c) => {
    glow(c, -4, 0, 36, RP.fire1, 0.85);
    // roaring flames above and through the grate
    flame(c, -14, -4, 7, 22, -2, true);
    flame(c, 6, -4, 7, 22, 2, true);
    flame(c, -4, -4, 9, 32, 0, true);
    grate(c, -4, 10, 38, 26, 4);
    flame(c, -12, 20, 3.4, 13, 0);
    flame(c, -4, 20, 4, 16, 0);
    flame(c, 4, 20, 3.4, 13, 0);
    // gauge at max
    const gx = 18;
    const gy = -16;
    circle(c, gx, gy, 11);
    c.fillStyle = OUT;
    c.fill();
    circle(c, gx, gy, 9.5);
    c.fillStyle = RP.brass;
    c.fill();
    circle(c, gx, gy, 7.5);
    c.fillStyle = P.parchment;
    c.fill();
    c.strokeStyle = '#d0302a';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(gx, gy, 6, -0.6, 0.9);
    c.stroke();
    c.strokeStyle = RP.iron1;
    c.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * 0.8 + (i / 4) * Math.PI * 1.3;
      c.beginPath();
      c.moveTo(gx + Math.cos(a) * 5.5, gy + Math.sin(a) * 5.5);
      c.lineTo(gx + Math.cos(a) * 7.5, gy + Math.sin(a) * 7.5);
      c.stroke();
    }
    c.strokeStyle = OUT;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(gx, gy);
    c.lineTo(gx + Math.cos(0.5) * 7, gy + Math.sin(0.5) * 7);
    c.stroke();
    c.fillStyle = OUT;
    circle(c, gx, gy, 1.8);
    c.fill();
  },
  ach_cache: (c) => {
    glow(c, 0, 4, 34, RP.fire1, 0.6);
    glow(c, 0, -6, 28, RP.ice1, 0.5);
    // spill: coal and crystals
    coalLump(c, -8, 22, 5.5, 2, 1);
    coalLump(c, 9, 23, 5, 6, 1);
    coalLump(c, 0, 18, 5, 13, 1);
    for (const [x, y, s, r] of [
      [-18, 21, 1.4, -0.3],
      [19, 20, 1.2, 0.4],
    ])
      chip(c, x, y, s, r);
    // inner glow in the gap
    glow(c, 0, 0, 16, RP.fire2, 1);
    // two halves of the ice block, split apart
    const half = (dx: number, rot: number, side: number) => {
      at(c, dx, 0, 1, rot, () => {
        // jagged split edge on the inside
        const jag = side < 0 ? [2, -16, -1, -8, 3, -2, -1, 5, 2, 12] : [2, -16, -1, -8, 3, -2, -1, 5, 2, 12].map((v, i) => (i % 2 === 0 ? v : v));
        const outer =
          side < 0
            ? [2, 12, -14, 12, -16, -4, -14, -18, 2, -16]
            : [2, 12, 18, 10, 18, -6, 14, -18, 2, -16];
        const pts = side < 0 ? [...outer, ...jag.slice(2)] : [...outer, ...jag.slice(2)];
        c.save();
        c.translate(side < 0 ? -2 : 2, 0);
        poly(c, pts);
        c.fillStyle = linear(c, -16, -18, 18, 12, [
          [0, RP.ice3],
          [0.5, RP.ice2],
          [1, RP.ice1],
        ]);
        c.fill();
        c.lineWidth = 2.4;
        c.strokeStyle = RP.out;
        c.stroke();
        // top face highlight
        poly(c, side < 0 ? [-14, -18, 2, -16, -1, -11, -12, -12] : [14, -18, 2, -16, -1, -11, 12, -12]);
        c.fillStyle = withAlpha('#ffffff', 0.75);
        c.fill();
        c.restore();
      });
    };
    half(-6, -0.22, -1);
    half(6, 0.22, 1);
    // sparkles
    c.fillStyle = RP.iceRim;
    star(c, -22, -16, 4, 3.2, 1, 0);
    c.fill();
    c.fillStyle = RP.fire3;
    star(c, 0, -2, 4, 4.5, 1.2, 0);
    c.fill();
  },
  // ------------------------------------------------------------------ boons
  stoke: (c) => {
    glow(c, 14, 2, 30, RP.fire1, 0.85);
    // big flame being fed
    flame(c, 16, 20, 11, 40, 3, true);
    // air puffs from the nozzle
    c.strokeStyle = withAlpha(RP.snow0, 0.9);
    c.lineWidth = 2.2;
    for (const [y, x0, x1] of [
      [9, 0, 6],
      [14, 2, 8],
      [19, 0, 6],
    ]) {
      c.beginPath();
      c.moveTo(x0, y);
      c.lineTo(x1, y);
      c.stroke();
    }
    at(c, -6, 4, 0.85, 0.35, () => {
      // nozzle
      poly(c, [9, -3, 24, -1.5, 24, 1.5, 9, 3]);
      c.fillStyle = RP.brass;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = OUT;
      c.stroke();
      // handles
      c.strokeStyle = OUT;
      c.lineWidth = 5.5;
      c.beginPath();
      c.moveTo(-18, -3);
      c.lineTo(-28, -5);
      c.moveTo(-17, 5);
      c.lineTo(-27, 8);
      c.stroke();
      c.strokeStyle = WOOD_HI;
      c.lineWidth = 3;
      c.stroke();
      const board = (dy: number, col: string) => {
        c.beginPath();
        c.moveTo(10, dy - 2);
        c.bezierCurveTo(2, dy - 13, -20, dy - 14, -20, dy);
        c.bezierCurveTo(-20, dy + 12, 2, dy + 11, 10, dy + 2);
        c.closePath();
        c.fillStyle = col;
        c.fill();
        c.lineWidth = 2.2;
        c.strokeStyle = OUT;
        c.stroke();
      };
      // bottom board, leather pleats, top board
      board(6, WOOD);
      c.fillStyle = '#4a3026';
      c.beginPath();
      c.moveTo(9, 0);
      c.lineTo(-19, -2);
      c.lineTo(-19, 9);
      c.lineTo(9, 5);
      c.closePath();
      c.fill();
      c.strokeStyle = '#1f1412';
      c.lineWidth = 1.4;
      for (const x of [-15, -9, -3, 3]) {
        c.beginPath();
        c.moveTo(x, -1);
        c.lineTo(x + 2, 3);
        c.lineTo(x, 7.5);
        c.stroke();
      }
      board(-3, WOOD_HI);
      // brass boss and nails on the top board
      c.fillStyle = RP.brass;
      circle(c, -7, -3, 4);
      c.fill();
      c.lineWidth = 1.6;
      c.strokeStyle = OUT;
      c.stroke();
      c.fillStyle = RP.brassHi;
      circle(c, -8, -4, 1.5);
      c.fill();
      for (const [x, y] of [
        [3, -7],
        [3, 1],
        [-16, -8],
        [-16, 2],
      ]) {
        circle(c, x, y, 1.1);
        c.fill();
      }
    });
  },
};

Object.assign(ICONS, RIME_ICONS);

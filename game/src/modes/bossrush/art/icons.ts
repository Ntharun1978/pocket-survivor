// Icons for the Ten Wards: its own powers, the trophies and the achievements.
// Same convention as art/icons.ts: 64x64, centred on (0,0), shown on the dark plate.
import { circle, ellipse, glow, poly, star, TAU, withAlpha, type Ctx } from '../../../art/draw';
import { ICONS, type IconFn } from '../../../art/icons';
import { P } from '../../../art/palette';

/** The Undercroft's colours: old bronze, ward-light, wax. */
export const BR = {
  stone0: '#1a1a2e',
  stone1: '#2b2a44',
  stone2: '#45405f',
  stone3: '#6c6488',
  bronze0: '#5a3a1c',
  bronze1: '#9a6a2e',
  bronze2: '#d9a34a',
  ward0: '#2a7a8a',
  ward1: '#5fe0d0',
  ward2: '#c9fff4',
  wax: '#f1e3c2',
  blood: '#c23a4a',
  out: '#120e1c',
};

function stroke(c: Ctx, w: number, col = BR.out): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}

/** A warding sigil: a ring with runes and a star. */
function sigil(c: Ctx, r: number, col: string, hot: string, spin = 0): void {
  glow(c, 0, 0, r * 1.5, col, 0.55);
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  stroke(c, 5, BR.out);
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  stroke(c, 2.6, col);
  for (let i = 0; i < 6; i++) {
    const a = spin + (i / 6) * TAU;
    c.beginPath();
    c.moveTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5));
    c.lineTo(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3));
    stroke(c, 2, hot);
  }
  star(c, 0, 0, 4, r * 0.62, r * 0.2, spin);
  c.fillStyle = hot;
  c.fill();
  stroke(c, 1.4, BR.out);
}

function flame(c: Ctx, x: number, y: number, w: number, h: number, a: string, b: string, d: string): void {
  const f = (ww: number, hh: number, col: string) => {
    c.beginPath();
    c.moveTo(x, y - hh);
    c.bezierCurveTo(x + ww * 0.4, y - hh * 0.6, x + ww, y - hh * 0.45, x + ww, y - ww * 0.9);
    c.arc(x, y - ww * 0.9, ww, 0, Math.PI);
    c.bezierCurveTo(x - ww, y - hh * 0.45, x - ww * 0.4, y - hh * 0.6, x, y - hh);
    c.closePath();
    c.fillStyle = col;
    c.fill();
  };
  f(w + 1.5, h + 2, BR.out);
  f(w, h, a);
  f(w * 0.65, h * 0.7, b);
  f(w * 0.35, h * 0.42, d);
}

function door(c: Ctx, w: number, h: number, lit: string): void {
  c.beginPath();
  c.moveTo(-w, h);
  c.lineTo(-w, -h + w);
  c.arc(0, -h + w, w, Math.PI, 0);
  c.lineTo(w, h);
  c.closePath();
  c.fillStyle = BR.stone2;
  c.fill();
  stroke(c, Math.min(2.4, w * 0.3));
  // the frame, thinner on a small door
  const iw = w - Math.min(5, w * 0.36);
  c.beginPath();
  c.moveTo(-iw, h);
  c.lineTo(-iw, -h + w);
  c.arc(0, -h + w, iw, Math.PI, 0);
  c.lineTo(iw, h);
  c.closePath();
  c.fillStyle = BR.stone0;
  c.fill();
  glow(c, 0, -h * 0.2, w * 1.4, lit, 0.45);
}

const BR_ICONS: Record<string, IconFn> = {
  // ---------------------------------------------------------------- powers
  wardbreaker: (c) => {
    sigil(c, 19, BR.ward1, BR.ward2);
    // the crack through the ward
    poly(c, [-22, -18, -6, -4, -10, 2, 8, 6, 4, 12, 22, 22, 2, 16, 6, 10, -12, 6, -8, 0]);
    c.fillStyle = withAlpha(BR.ward2, 0.9);
    c.fill();
    stroke(c, 1.4);
  },
  wardbreaker_evo: (c) => {
    glow(c, 0, 0, 36, P.amber2, 0.6);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      c.beginPath();
      c.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
      c.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
      stroke(c, 2.4, withAlpha(P.amber3, 0.8));
    }
    sigil(c, 17, P.amber2, P.amber4, 0.4);
  },
  lamphook: (c) => {
    glow(c, -8, 10, 26, P.amber1, 0.4);
    // the chain
    for (let i = 0; i < 5; i++) {
      ellipse(c, -20 + i * 7, 20 - i * 7, 4.2, 2.6, -Math.PI / 4 + (i % 2 ? Math.PI / 2 : 0));
      stroke(c, 4, BR.out);
      ellipse(c, -20 + i * 7, 20 - i * 7, 4.2, 2.6, -Math.PI / 4 + (i % 2 ? Math.PI / 2 : 0));
      stroke(c, 2, BR.bronze2);
    }
    // the hook
    c.beginPath();
    c.moveTo(12, -12);
    c.lineTo(14, -2);
    c.arc(8, 6, 9, -0.6, Math.PI * 0.95);
    stroke(c, 7, BR.out);
    c.beginPath();
    c.moveTo(12, -12);
    c.lineTo(14, -2);
    c.arc(8, 6, 9, -0.6, Math.PI * 0.95);
    stroke(c, 4, BR.bronze2);
    poly(c, [-1, 4, -5, -2, 2, 1]);
    c.fillStyle = BR.bronze2;
    c.fill();
    stroke(c, 1.2);
    circle(c, 12, -14, 4);
    c.fillStyle = BR.bronze1;
    c.fill();
    stroke(c, 1.6);
  },
  vigil: (c) => {
    glow(c, 0, 0, 32, P.amber1, 0.6);
    ellipse(c, 0, 18, 20, 6);
    c.fillStyle = withAlpha(P.amber2, 0.35);
    c.fill();
    flame(c, 0, 20, 12, 40, P.amber1, P.amber2, P.amber4);
    c.beginPath();
    c.arc(0, 18, 24, Math.PI * 0.1, Math.PI * 0.9);
    stroke(c, 2, withAlpha(P.amber3, 0.7));
  },
  steady: (c) => {
    glow(c, 0, 0, 30, BR.ward1, 0.35);
    // an open hand, steady, with a lit drop on the palm
    poly(c, [-14, 22, -16, 0, -12, -6, -10, 4, -8, -18, -3, -18, -2, 0, 0, -22, 5, -22, 6, 0, 9, -18, 14, -17, 13, 4, 18, -4, 22, -1, 14, 22]);
    c.fillStyle = BR.wax;
    c.fill();
    stroke(c, 2);
    flame(c, 2, 10, 4.5, 13, P.amber1, P.amber2, P.amber4);
  },
  wardsense: (c) => {
    // an eye inside a warning ring
    c.beginPath();
    c.arc(0, 0, 25, 0, TAU);
    c.setLineDash([6, 4]);
    stroke(c, 3, withAlpha(P.danger, 0.9));
    c.setLineDash([]);
    ellipse(c, 0, 0, 18, 10);
    c.fillStyle = BR.wax;
    c.fill();
    stroke(c, 2.2);
    circle(c, 0, 0, 7);
    c.fillStyle = BR.ward0;
    c.fill();
    circle(c, 0, 0, 3);
    c.fillStyle = BR.out;
    c.fill();
    circle(c, -2, -2, 1.4);
    c.fillStyle = '#fff';
    c.fill();
  },
  // -------------------------------------------------------------- trophies
  padhopper: (c) => {
    glow(c, 0, 4, 28, '#7dd36a', 0.35);
    ellipse(c, 0, 8, 24, 13);
    c.fillStyle = '#3f8a3a';
    c.fill();
    stroke(c, 2);
    poly(c, [0, 8, 24, 2, 20, 12]);
    c.fillStyle = BR.stone0;
    c.fill();
    ellipse(c, -6, 4, 9, 5);
    c.fillStyle = withAlpha('#9be38a', 0.6);
    c.fill();
    // a lamp-belly glint jumping off it
    c.beginPath();
    c.moveTo(-14, -2);
    c.quadraticCurveTo(0, -30, 14, -10);
    c.setLineDash([3, 3]);
    stroke(c, 2, P.amber3);
    c.setLineDash([]);
    circle(c, 14, -10, 4);
    c.fillStyle = P.amber2;
    c.fill();
  },
  snuffersmercy: (c) => {
    glow(c, 0, -6, 26, P.amber1, 0.35);
    // a candle snuffer over a small flame
    flame(c, -4, 18, 5, 16, P.amber1, P.amber2, P.amber4);
    poly(c, [-14, -6, 6, -6, 0, -22, -8, -22]);
    c.fillStyle = BR.bronze1;
    c.fill();
    stroke(c, 2);
    c.beginPath();
    c.moveTo(4, -16);
    c.lineTo(24, -26);
    stroke(c, 5, BR.out);
    c.beginPath();
    c.moveTo(4, -16);
    c.lineTo(24, -26);
    stroke(c, 2.6, BR.bronze2);
    poly(c, [-20, 24, 12, 24, 8, 18, -16, 18]);
    c.fillStyle = BR.wax;
    c.fill();
    stroke(c, 1.6);
  },
  gravebell: (c) => {
    glow(c, 0, 0, 28, BR.ward1, 0.3);
    c.beginPath();
    c.moveTo(-14, 12);
    c.quadraticCurveTo(-14, -18, 0, -20);
    c.quadraticCurveTo(14, -18, 14, 12);
    c.lineTo(18, 16);
    c.lineTo(-18, 16);
    c.closePath();
    c.fillStyle = BR.stone3;
    c.fill();
    stroke(c, 2.2);
    circle(c, 0, 19, 4);
    c.fillStyle = BR.bronze2;
    c.fill();
    stroke(c, 1.4);
    for (const r of [24, 29]) {
      c.beginPath();
      c.arc(0, 0, r, -0.6, 0.6);
      stroke(c, 2, withAlpha(BR.ward2, 0.8));
      c.beginPath();
      c.arc(0, 0, r, Math.PI - 0.6, Math.PI + 0.6);
      stroke(c, 2, withAlpha(BR.ward2, 0.8));
    }
  },
  ironvow: (c) => {
    // a kite shield
    poly(c, [0, -24, 20, -16, 18, 6, 0, 26, -18, 6, -20, -16]);
    c.fillStyle = '#7f8aa0';
    c.fill();
    stroke(c, 2.4);
    poly(c, [0, -18, 14, -12, 12, 4, 0, 18]);
    c.fillStyle = '#b8c2d6';
    c.fill();
    c.beginPath();
    c.moveTo(0, -18);
    c.lineTo(0, 18);
    c.moveTo(-12, -4);
    c.lineTo(12, -4);
    stroke(c, 2.6, BR.blood);
  },
  paneoftruth: (c) => {
    glow(c, 0, 0, 30, P.violet, 0.4);
    poly(c, [-14, -22, 14, -22, 18, 22, -18, 22]);
    c.fillStyle = withAlpha('#c9d8ff', 0.55);
    c.fill();
    stroke(c, 2.4);
    c.beginPath();
    c.moveTo(-8, -14);
    c.lineTo(4, 8);
    c.moveTo(2, -18);
    c.lineTo(10, -4);
    stroke(c, 2, '#ffffff');
    // the one real shadow
    ellipse(c, 0, 26, 12, 3.5);
    c.fillStyle = BR.out;
    c.fill();
  },
  millwheel: (c) => {
    glow(c, 0, 0, 28, P.amber2, 0.25);
    circle(c, 0, 0, 22);
    c.fillStyle = BR.stone3;
    c.fill();
    stroke(c, 2.4);
    circle(c, 0, 0, 6);
    c.fillStyle = BR.stone0;
    c.fill();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      c.beginPath();
      c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
      c.quadraticCurveTo(Math.cos(a + 0.5) * 16, Math.sin(a + 0.5) * 16, Math.cos(a + 0.7) * 21, Math.sin(a + 0.7) * 21);
      stroke(c, 1.8, BR.stone1);
    }
    c.beginPath();
    c.arc(0, 0, 28, -2.4, -0.6);
    stroke(c, 3, P.amber3);
    poly(c, [22, -18, 28, -10, 18, -12]);
    c.fillStyle = P.amber3;
    c.fill();
  },
  lasthymn: (c) => {
    glow(c, 0, 0, 30, BR.ward1, 0.35);
    // organ pipes and a note
    for (let i = 0; i < 5; i++) {
      const h = [26, 34, 40, 34, 26][i];
      const x = -18 + i * 9;
      poly(c, [x - 3.5, 22, x + 3.5, 22, x + 3.5, 22 - h, x - 3.5, 22 - h]);
      c.fillStyle = i === 2 ? BR.bronze2 : BR.bronze1;
      c.fill();
      stroke(c, 1.6);
    }
    circle(c, 14, -14, 5);
    c.fillStyle = BR.ward2;
    c.fill();
    stroke(c, 1.6);
    c.beginPath();
    c.moveTo(18.5, -14);
    c.lineTo(18.5, -30);
    stroke(c, 2.4, BR.ward2);
  },
  thornward: (c) => {
    glow(c, 0, 0, 28, '#d0476a', 0.3);
    c.beginPath();
    c.arc(0, 0, 18, 0, TAU);
    stroke(c, 7, BR.out);
    c.beginPath();
    c.arc(0, 0, 18, 0, TAU);
    stroke(c, 4, '#4f7a38');
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const x = Math.cos(a) * 18;
      const y = Math.sin(a) * 18;
      poly(c, [x + Math.cos(a + 1.6) * 3, y + Math.sin(a + 1.6) * 3, x + Math.cos(a) * 9, y + Math.sin(a) * 9, x - Math.cos(a + 1.6) * 3, y - Math.sin(a + 1.6) * 3]);
      c.fillStyle = '#b9d47a';
      c.fill();
      stroke(c, 1);
    }
    star(c, 0, 0, 5, 9, 4);
    c.fillStyle = '#d0476a';
    c.fill();
    stroke(c, 1.4);
  },
  threefoldcord: (c) => {
    glow(c, 0, 0, 28, P.gold, 0.3);
    const cols = ['#e05a6a', '#5fb0e0', '#e0c25a'];
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const x = -24 + t * 48;
        const y = Math.sin(t * TAU * 1.5 + (k * TAU) / 3) * 9;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      stroke(c, 5, BR.out);
      c.beginPath();
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const x = -24 + t * 48;
        const y = Math.sin(t * TAU * 1.5 + (k * TAU) / 3) * 9;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      stroke(c, 3, cols[k]);
    }
  },
  /** Fallback trophy, and the generic "ward" mark. */
  br_trophy: (c) => {
    glow(c, 0, 0, 28, P.gold, 0.35);
    star(c, 0, 0, 8, 22, 10);
    c.fillStyle = BR.bronze2;
    c.fill();
    stroke(c, 2);
    circle(c, 0, 0, 7);
    c.fillStyle = BR.ward1;
    c.fill();
    stroke(c, 1.4);
  },
  // ---------------------------------------------------------- achievements
  br_ach_first: (c) => {
    door(c, 14, 22, BR.ward1);
    poly(c, [-6, -10, 2, -2, -2, 2, 6, 12]);
    stroke(c, 2.4, BR.ward2);
  },
  br_ach_five: (c) => {
    for (let i = 0; i < 5; i++) {
      c.save();
      c.translate(-20 + i * 10, 4);
      door(c, 4.6, 12, i < 5 ? BR.ward1 : BR.stone2);
      c.restore();
    }
  },
  br_ach_clear: (c) => {
    glow(c, 0, -4, 34, P.amber3, 0.6);
    for (let i = 0; i < 10; i++) {
      const a = Math.PI + (i / 9) * Math.PI;
      c.beginPath();
      c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8 + 10);
      c.lineTo(Math.cos(a) * 28, Math.sin(a) * 28 + 10);
      stroke(c, 2.4, withAlpha(P.amber3, 0.85));
    }
    circle(c, 0, 10, 9);
    c.fillStyle = P.amber4;
    c.fill();
    stroke(c, 1.8);
  },
  br_ach_hitless: (c) => {
    glow(c, 0, 0, 30, BR.ward2, 0.35);
    c.beginPath();
    c.arc(0, 0, 20, 0, TAU);
    stroke(c, 4, BR.ward1);
    flame(c, 0, 12, 7, 24, P.amber1, P.amber2, P.amber4);
  },
  br_ach_dawnward: (c) => {
    (BR_ICONS.wardbreaker_evo as IconFn)(c);
  },
  br_ach_trophies: (c) => {
    for (let i = 0; i < 3; i++) {
      c.save();
      c.translate(-14 + i * 14, i === 1 ? -6 : 4);
      c.scale(0.5, 0.5);
      (BR_ICONS.br_trophy as IconFn)(c);
      c.restore();
    }
  },
};

/** Registers the icons, never replacing one a level brought with it. */
for (const [k, fn] of Object.entries(BR_ICONS)) if (!(k in ICONS)) ICONS[k] = fn;

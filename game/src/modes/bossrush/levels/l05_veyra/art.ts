/**
 * Level 5 art, all painted with Canvas2D: Veyra (a duchess of glass and
 * silver: faceted bell gown, a fan collar of panes, a hand-mirror), her floor
 * shadow and lantern glint (the two things only the real one has), the rim
 * panes, glass shards and falling panes, and the Mirror Hall floor.
 */
import type { SpriteDef } from '../../../../art/atlas';
import { circle, ellipse, glow, linear, poly, radial, seeded, star, TAU, withAlpha, type Ctx } from '../../../../art/draw';

export const VC = {
  silver0: '#fbf8ff',
  silver1: '#e4def4',
  silver2: '#b8afd8',
  silver3: '#8279ad',
  silver4: '#564d80',
  violet1: '#b79cff',
  violet2: '#8a63e6',
  violet3: '#5a37b0',
  violet4: '#35206e',
  violet5: '#1e1240',
  glass: '#d9ccff',
  cyan: '#b8ecff',
  skin: '#efe6f8',
  skinShade: '#c3b5dd',
  hair: '#4b3f78',
  hairHi: '#9a8fd0',
  amber: '#ffc768',
  amberHot: '#fff3cf',
  floor0: '#1d1533',
  floor1: '#241a3f',
  floor2: '#2c2150',
  grout: '#6f63a3',
  danger: 0xff4f9a,
  dangerHot: 0xffd6ec,
};

export interface Pose {
  /** Hand-mirror position (relative to the feet) and its tilt. */
  mx: number;
  my: number;
  mrot: number;
  /** The other arm raised (0 = down at the skirt, 1 = high). */
  lift: number;
  /** Which facets catch the light (animation). */
  sparkle: number;
  /** Skirt sway (-1..1). */
  sway: number;
}

const POSES: Record<string, Pose> = {
  a: { mx: 17, my: -56, mrot: 0.25, lift: 0, sparkle: 0, sway: 0 },
  b: { mx: 17, my: -58, mrot: 0.15, lift: 0, sparkle: 1, sway: 0.6 },
  c: { mx: 18, my: -57, mrot: 0.3, lift: 0.1, sparkle: 2, sway: -0.5 },
  /** Throwing: the mirror swept forward and out. */
  throw: { mx: 26, my: -48, mrot: 0.9, lift: 0.35, sparkle: 1, sway: 0.8 },
  /** Prism: the mirror raised high, angled at the pane. */
  prism: { mx: 15, my: -88, mrot: -0.35, lift: 0.2, sparkle: 2, sway: 0 },
  /** Both arms up (kaleidoscope, shuffle). */
  raise: { mx: 20, my: -86, mrot: 0, lift: 1, sparkle: 0, sway: -0.3 },
};

/** The fan of panes behind her head: her silhouette at any size. */
function collar(c: Ctx, sparkle: number): void {
  const cx = 0;
  const cy = -66;
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 2.5;
    const len = i % 2 === 0 ? 31 : 25;
    const w = 0.12;
    const x1 = cx + Math.cos(a - w) * 7;
    const y1 = cy + Math.sin(a - w) * 7;
    const x2 = cx + Math.cos(a - w * 0.6) * len;
    const y2 = cy + Math.sin(a - w * 0.6) * len;
    const x3 = cx + Math.cos(a) * (len + 5);
    const y3 = cy + Math.sin(a) * (len + 5);
    const x4 = cx + Math.cos(a + w * 0.6) * len;
    const y4 = cy + Math.sin(a + w * 0.6) * len;
    const x5 = cx + Math.cos(a + w) * 7;
    const y5 = cy + Math.sin(a + w) * 7;
    poly(c, [x1, y1, x2, y2, x3, y3, x4, y4, x5, y5]);
    const lit = (i + sparkle) % 3 === 0;
    c.fillStyle = linear(c, cx, cy, x3, y3, [
      [0, withAlpha(VC.violet3, 0.95)],
      [0.6, withAlpha(lit ? VC.glass : VC.violet2, 0.9)],
      [1, withAlpha(lit ? VC.silver0 : VC.violet1, 0.95)],
    ]);
    c.fill();
    c.strokeStyle = VC.silver1;
    c.lineWidth = 0.9;
    c.stroke();
    // a bright edge down the middle of each pane
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9);
    c.lineTo(x3, y3);
    c.strokeStyle = withAlpha(VC.silver0, lit ? 0.9 : 0.45);
    c.lineWidth = 0.8;
    c.stroke();
  }
}

/** The faceted bell gown. */
function gown(c: Ctx, p: Pose): void {
  const waistY = -45;
  const hemY = -3;
  const sw = p.sway * 2;
  // dark underskirt with crystal points showing under the hem
  const under: number[] = [];
  under.push(-15, waistY + 4);
  const pts = 9;
  for (let i = 0; i <= pts; i++) {
    const t = i / pts;
    const x = -33 + t * 66 + sw;
    under.push(x, hemY + (i % 2 === 0 ? 4 : -1));
  }
  under.push(15, waistY + 4);
  poly(c, under);
  c.fillStyle = VC.violet5;
  c.fill();
  // facets: panels from the waist to the hem
  const panels = 7;
  for (let i = 0; i < panels; i++) {
    const t0 = i / panels;
    const t1 = (i + 1) / panels;
    const wx0 = -11 + t0 * 22;
    const wx1 = -11 + t1 * 22;
    const hx0 = -31 + t0 * 62 + sw;
    const hx1 = -31 + t1 * 62 + sw;
    const mid = (t0 + t1) / 2;
    // hem points: every panel ends in a glass tooth
    const hy = hemY + Math.sin(mid * Math.PI) * 2.5;
    poly(c, [wx0, waistY, wx1, waistY, hx1, hy, (hx0 + hx1) / 2, hy + 5, hx0, hy]);
    const lit = (i + p.sparkle) % 3 === 0;
    const side = Math.abs(mid - 0.42);
    const base = side > 0.38 ? VC.violet4 : side > 0.22 ? VC.violet3 : VC.violet2;
    c.fillStyle = linear(c, 0, waistY, 0, hemY + 4, [
      [0, VC.silver2],
      [0.25, base],
      [0.8, lit ? VC.violet1 : base],
      [1, lit ? VC.glass : VC.violet3],
    ]);
    c.fill();
    c.strokeStyle = withAlpha(VC.silver1, 0.75);
    c.lineWidth = 0.7;
    c.stroke();
  }
  // a cross band of diamonds round the skirt (cut-glass rhythm)
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6;
    const x = -24 + t * 48 + sw * 0.7;
    const y = -17 + Math.sin(t * Math.PI) * 2;
    poly(c, [x, y - 4, x + 3, y, x, y + 4, x - 3, y]);
    c.fillStyle = (i + p.sparkle) % 2 === 0 ? VC.silver0 : VC.silver2;
    c.fill();
  }
  // light along the left edges, shade on the right
  poly(c, [-11, waistY, -6, waistY, -20 + sw, hemY - 1, -31 + sw, hemY]);
  c.fillStyle = withAlpha(VC.silver0, 0.22);
  c.fill();
  poly(c, [7, waistY, 11, waistY, 31 + sw, hemY, 20 + sw, hemY]);
  c.fillStyle = withAlpha(VC.violet5, 0.35);
  c.fill();
}

function bodice(c: Ctx): void {
  poly(c, [-11, -45, -9, -58, -6, -64, 6, -64, 9, -58, 11, -45, 0, -40]);
  c.fillStyle = linear(c, -10, 0, 10, 0, [
    [0, VC.silver0],
    [0.45, VC.silver1],
    [1, VC.silver3],
  ]);
  c.fill();
  c.strokeStyle = VC.silver4;
  c.lineWidth = 0.8;
  c.stroke();
  // diamond lacing
  c.beginPath();
  c.moveTo(-8, -58);
  c.lineTo(0, -46);
  c.lineTo(8, -58);
  c.moveTo(-6, -63);
  c.lineTo(0, -53);
  c.lineTo(6, -63);
  c.strokeStyle = VC.violet3;
  c.lineWidth = 0.9;
  c.stroke();
  // jewel at the breast
  poly(c, [0, -61, 2.5, -58, 0, -55, -2.5, -58]);
  c.fillStyle = VC.violet1;
  c.fill();
  circle(c, -0.7, -58.8, 0.8);
  c.fillStyle = VC.silver0;
  c.fill();
}

function head(c: Ctx): void {
  // neck
  c.fillStyle = VC.skinShade;
  c.fillRect(-2.2, -68, 4.4, 5);
  // hair, swept up
  ellipse(c, 0, -76, 8.6, 8.2);
  c.fillStyle = VC.hair;
  c.fill();
  ellipse(c, 0, -83, 5.5, 4.6);
  c.fill();
  // face
  ellipse(c, 0, -72.5, 6.2, 7.2);
  c.fillStyle = linear(c, -6, -78, 6, -66, [
    [0, VC.silver0],
    [0.5, VC.skin],
    [1, VC.skinShade],
  ]);
  c.fill();
  // fringe
  c.beginPath();
  c.moveTo(-6.6, -73);
  c.quadraticCurveTo(-5, -81, 1, -80);
  c.quadraticCurveTo(-3, -77, -6.6, -73);
  c.fillStyle = VC.hair;
  c.fill();
  c.beginPath();
  c.moveTo(6.6, -73);
  c.quadraticCurveTo(5, -80, 0, -80);
  c.quadraticCurveTo(4, -76, 6.6, -73);
  c.fill();
  // haughty, lidded eyes and a small mouth
  c.strokeStyle = VC.violet4;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(-4, -72.5);
  c.quadraticCurveTo(-2.6, -71.3, -1.2, -72.5);
  c.moveTo(1.2, -72.5);
  c.quadraticCurveTo(2.6, -71.3, 4, -72.5);
  c.stroke();
  c.beginPath();
  c.moveTo(-1.2, -68.4);
  c.quadraticCurveTo(0, -67.6, 1.2, -68.4);
  c.strokeStyle = '#a0508a';
  c.stroke();
  // hair shine
  c.beginPath();
  c.arc(0, -82, 4.3, Math.PI * 1.1, Math.PI * 1.7);
  c.strokeStyle = VC.hairHi;
  c.lineWidth = 1.1;
  c.stroke();
  // tiara of three shards
  for (const [x, h] of [[-4, 6], [0, 9], [4, 6]] as const) {
    poly(c, [x - 1.6, -85, x, -85 - h, x + 1.6, -85]);
    c.fillStyle = VC.glass;
    c.fill();
    c.strokeStyle = VC.silver0;
    c.lineWidth = 0.6;
    c.stroke();
  }
}

function arm(c: Ctx, sx: number, sy: number, hx: number, hy: number, bendOut: number): void {
  const ex = (sx + hx) / 2 + bendOut;
  const ey = (sy + hy) / 2 + 2;
  c.beginPath();
  c.moveTo(sx, sy);
  c.quadraticCurveTo(ex, ey, hx, hy);
  c.strokeStyle = VC.silver3;
  c.lineWidth = 4.4;
  c.stroke();
  c.strokeStyle = VC.silver1;
  c.lineWidth = 2.6;
  c.stroke();
  // glass cuff
  circle(c, hx, hy, 2.4);
  c.fillStyle = VC.skin;
  c.fill();
}

/** The hand-mirror: silver oval, a bright face, a handle. */
export function handMirror(c: Ctx, x: number, y: number, rot: number, s = 1): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  // handle
  c.beginPath();
  c.moveTo(0, 2);
  c.lineTo(0, 11);
  c.strokeStyle = VC.silver3;
  c.lineWidth = 2.6;
  c.stroke();
  c.strokeStyle = VC.silver1;
  c.lineWidth = 1.2;
  c.stroke();
  // frame
  ellipse(c, 0, -6, 7.6, 9.4);
  c.fillStyle = VC.silver2;
  c.fill();
  c.strokeStyle = VC.silver4;
  c.lineWidth = 0.8;
  c.stroke();
  // glass
  ellipse(c, 0, -6, 5.6, 7.4);
  c.fillStyle = linear(c, -5, -13, 5, 1, [
    [0, VC.silver0],
    [0.35, VC.cyan],
    [0.7, VC.violet1],
    [1, VC.violet3],
  ]);
  c.fill();
  c.beginPath();
  c.moveTo(-3, -10);
  c.lineTo(1, -12);
  c.moveTo(-3.6, -6.5);
  c.lineTo(2.8, -10);
  c.strokeStyle = withAlpha(VC.silver0, 0.9);
  c.lineWidth = 1;
  c.stroke();
  // little gem on top
  poly(c, [0, -17.6, 1.6, -15.6, 0, -13.8, -1.6, -15.6]);
  c.fillStyle = VC.violet1;
  c.fill();
  c.restore();
}

/** Veyra (and every reflection: they are the same picture). */
export function drawVeyra(c: Ctx, p: Pose): void {
  collar(c, p.sparkle);
  // the far arm (raised for the kaleidoscope)
  const lx = -15 - p.lift * 4;
  const ly = -30 - p.lift * 54;
  arm(c, -8, -59, lx, ly, -6 + p.lift * 3);
  gown(c, p);
  bodice(c);
  head(c);
  // a stole of silver gauze over the shoulders
  c.beginPath();
  c.moveTo(-11, -60);
  c.quadraticCurveTo(0, -55, 11, -60);
  c.quadraticCurveTo(0, -51, -11, -60);
  c.fillStyle = withAlpha(VC.silver0, 0.8);
  c.fill();
  // the mirror arm
  arm(c, 8, -59, p.mx - 1, p.my + 9, 6);
  handMirror(c, p.mx, p.my, p.mrot);
}

function veyraDef(p: Pose): SpriteDef {
  return { w: 92, h: 124, ax: 0.5, ay: 0.86, flash: true, draw: (c) => drawVeyra(c, p) };
}

/** The shadow only she casts: her own shape (bell gown, fan of panes) thrown down-right across the floor by the chandeliers. */
function shadow(c: Ctx): void {
  const shape = (grow: number, alpha: number): void => {
    c.save();
    // her height runs along the floor to the right and a little toward us
    c.transform(0.9, 0, -0.8, -0.36, 0, 1);
    c.fillStyle = `rgba(3,1,10,${alpha})`;
    c.beginPath();
    c.moveTo(-32 - grow, 4 + grow);
    c.lineTo(32 + grow, 4 + grow);
    c.lineTo(13 + grow, -44);
    c.lineTo(9 + grow, -62);
    // the fan
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI / 2 + (0.5 - i / 8) * 2.5;
      const l = 35 + grow;
      c.lineTo(Math.cos(a) * l, -66 + Math.sin(a) * l);
      if (i < 8) c.lineTo(Math.cos(a - 0.156) * l * 0.74, -66 + Math.sin(a - 0.156) * l * 0.74);
    }
    c.lineTo(-9 - grow, -62);
    c.lineTo(-13 - grow, -44);
    c.closePath();
    c.fill();
    c.restore();
  };
  shape(5, 0.25);
  shape(2.5, 0.35);
  shape(0, 0.62);
}

/** The warm glint of Wick's lantern caught in her mirror (additive). */
function glint(c: Ctx): void {
  glow(c, 0, 0, 28, VC.amber, 0.8);
  star(c, 0, 0, 4, 20, 2.4, 0);
  c.fillStyle = VC.amber;
  c.fill();
  star(c, 0, 0, 4, 13, 1.7, 0);
  c.fillStyle = VC.amberHot;
  c.fill();
  star(c, 0, 0, 4, 10, 1.6, Math.PI / 4);
  c.fillStyle = withAlpha(VC.amber, 0.95);
  c.fill();
  circle(c, 0, 0, 3.4);
  c.fillStyle = '#ffffff';
  c.fill();
}

/** The pool of chandelier light under each image (all of them). */
function lightPool(c: Ctx): void {
  c.save();
  c.scale(1, 0.42);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 46);
  g.addColorStop(0, 'rgba(236,226,255,0.85)');
  g.addColorStop(0.55, 'rgba(190,170,245,0.45)');
  g.addColorStop(1, 'rgba(150,120,230,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, 46, 0, TAU);
  c.fill();
  c.restore();
}

/** A standing pane on the rim: an arched mirror in a silver frame. */
function pane(c: Ctx, lit: boolean): void {
  const w = 28;
  const top = -96;
  // plinth
  poly(c, [-w - 6, 0, w + 6, 0, w + 2, -8, -w - 2, -8]);
  c.fillStyle = VC.silver4;
  c.fill();
  c.strokeStyle = VC.silver2;
  c.lineWidth = 1;
  c.stroke();
  // frame
  c.beginPath();
  c.moveTo(-w - 3, -6);
  c.lineTo(-w - 3, top + w);
  c.arc(0, top + w, w + 3, Math.PI, 0);
  c.lineTo(w + 3, -6);
  c.closePath();
  c.fillStyle = linear(c, -w, 0, w, 0, [
    [0, VC.silver1],
    [0.5, VC.silver2],
    [1, VC.silver4],
  ]);
  c.fill();
  // glass
  c.beginPath();
  c.moveTo(-w + 1, -9);
  c.lineTo(-w + 1, top + w);
  c.arc(0, top + w, w - 1, Math.PI, 0);
  c.lineTo(w - 1, -9);
  c.closePath();
  c.fillStyle = linear(c, -w, top, w, 0, [
    [0, lit ? VC.silver0 : '#cfc4f2'],
    [0.3, lit ? VC.glass : '#7f6fc0'],
    [0.65, lit ? VC.violet1 : VC.violet4],
    [1, lit ? VC.violet2 : VC.violet5],
  ]);
  c.fill();
  c.save();
  c.clip();
  // diagonal sheen
  for (const [o, a] of [[-10, 0.32], [6, 0.18]] as const) {
    poly(c, [-w + o, -9, -w + o + 10, -9, w + o + 10, top - 4, w + o, top - 4]);
    c.fillStyle = withAlpha(VC.silver0, a);
    c.fill();
  }
  c.restore();
  // finial gem and corner studs
  poly(c, [0, top - 8, 4, top - 3, 0, top + 2, -4, top - 3]);
  c.fillStyle = VC.violet1;
  c.fill();
  c.strokeStyle = VC.silver0;
  c.lineWidth = 0.8;
  c.stroke();
  for (const x of [-w - 3, w + 3]) {
    circle(c, x, -10, 2.4);
    c.fillStyle = VC.violet2;
    c.fill();
  }
}

/** Crack lines over a pane (drawn above it, more as it breaks). */
function paneCrack(c: Ctx): void {
  const r = seeded(55);
  c.strokeStyle = 'rgba(255,255,255,0.95)';
  c.lineWidth = 1.1;
  const ox = 4;
  const oy = -52;
  for (let i = 0; i < 9; i++) {
    let a = (i / 9) * TAU + r() * 0.4;
    let x = ox;
    let y = oy;
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      const l = 7 + r() * 9;
      a += (r() - 0.5) * 0.7;
      x += Math.cos(a) * l;
      y += Math.sin(a) * l * 1.3;
      if (Math.abs(x) > 26 || y < -92 || y > -10) break;
      c.lineTo(x, y);
    }
    c.stroke();
  }
  // a ring of spidering round the impact
  c.beginPath();
  c.arc(ox, oy, 6, 0, TAU);
  c.stroke();
}

/** A thrown glass shard (points right). */
function shard(c: Ctx): void {
  poly(c, [16, 0, 2, -5, -14, -2, -10, 0, -14, 2, 2, 5]);
  c.fillStyle = linear(c, -14, -5, 16, 5, [
    [0, withAlpha(VC.violet2, 0.6)],
    [0.5, VC.glass],
    [1, VC.silver0],
  ]);
  c.fill();
  c.strokeStyle = VC.silver0;
  c.lineWidth = 1;
  c.stroke();
  c.beginPath();
  c.moveTo(-8, 0);
  c.lineTo(14, 0);
  c.strokeStyle = withAlpha('#ffffff', 0.9);
  c.stroke();
}

/** A falling pane of glass (glass rain), seen from above as it drops. */
function fallPane(c: Ctx): void {
  c.save();
  c.rotate(0.3);
  poly(c, [-26, -34, 22, -38, 28, 30, -24, 34]);
  c.fillStyle = linear(c, -26, -34, 28, 34, [
    [0, withAlpha(VC.silver0, 0.85)],
    [0.4, withAlpha(VC.glass, 0.7)],
    [1, withAlpha(VC.violet2, 0.75)],
  ]);
  c.fill();
  c.strokeStyle = VC.silver1;
  c.lineWidth = 3;
  c.stroke();
  poly(c, [-16, -30, -6, -31, 18, 26, 8, 28]);
  c.fillStyle = withAlpha('#ffffff', 0.35);
  c.fill();
  c.restore();
}

/** A sliver of glass for shatter bursts. */
function fragment(c: Ctx): void {
  poly(c, [0, -6, 3, 1, 0, 5, -2, 0]);
  c.fillStyle = VC.glass;
  c.fill();
  c.strokeStyle = VC.silver0;
  c.lineWidth = 0.7;
  c.stroke();
}

/** A mirror point: a silver star inlaid in the floor. */
function mirrorPoint(c: Ctx): void {
  c.save();
  c.scale(1, 0.5);
  circle(c, 0, 0, 22);
  c.strokeStyle = withAlpha(VC.silver2, 0.55);
  c.lineWidth = 2;
  c.stroke();
  star(c, 0, 0, 8, 18, 6);
  c.fillStyle = withAlpha(VC.violet3, 0.55);
  c.fill();
  c.strokeStyle = withAlpha(VC.silver1, 0.6);
  c.lineWidth = 1;
  c.stroke();
  c.restore();
}

/** A light from a chandelier far above (additive). */
function chandelierLight(c: Ctx): void {
  c.save();
  c.scale(1, 0.55);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 90);
  g.addColorStop(0, 'rgba(255,240,255,0.5)');
  g.addColorStop(0.4, 'rgba(200,170,255,0.2)');
  g.addColorStop(1, 'rgba(120,90,220,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, 90, 0, TAU);
  c.fill();
  // the prisms of the chandelier throw little sparkles
  const r = seeded(9);
  for (let i = 0; i < 14; i++) {
    const a = r() * TAU;
    const d = 20 + r() * 62;
    star(c, Math.cos(a) * d, Math.sin(a) * d, 4, 3 + r() * 2.5, 0.6);
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.fill();
  }
  c.restore();
}

/** The level select's picture: her face inside its fan of panes, the lantern's glint in her mirror. */
function portrait(c: Ctx): void {
  c.save();
  c.beginPath();
  c.rect(-75, -75, 150, 150);
  c.clip();
  c.translate(-4, 146);
  c.scale(1.98, 1.98);
  drawVeyra(c, { ...POSES.a, mx: 25, my: -50, mrot: 0.3 });
  c.translate(28, -56);
  c.scale(0.5, 0.5);
  glint(c);
  c.restore();
}

export function veyraSprites(): Record<string, SpriteDef> {
  const out: Record<string, SpriteDef> = {};
  for (const k of Object.keys(POSES)) out['veyra_' + k] = veyraDef(POSES[k]);
  out.veyra_shadow = { w: 170, h: 90, ax: 0.22, ay: 0.3, draw: shadow };
  out.veyra_portrait = { w: 150, h: 150, ax: 0.5, ay: 0.5, draw: portrait };
  out.veyra_glint = { w: 72, h: 72, ax: 0.5, ay: 0.5, draw: glint };
  out.veyra_pool = { w: 100, h: 44, ax: 0.5, ay: 0.5, draw: lightPool };
  out.veyra_pane = { w: 76, h: 112, ax: 0.5, ay: 0.95, draw: (c) => pane(c, false) };
  out.veyra_pane_lit = { w: 76, h: 112, ax: 0.5, ay: 0.95, draw: (c) => pane(c, true) };
  out.veyra_pane_crack = { w: 76, h: 112, ax: 0.5, ay: 0.95, draw: paneCrack };
  out.veyra_shard = { w: 36, h: 14, ax: 0.5, ay: 0.5, draw: shard };
  out.veyra_fallpane = { w: 70, h: 84, ax: 0.5, ay: 0.5, draw: fallPane };
  out.veyra_frag = { w: 10, h: 14, ax: 0.5, ay: 0.5, draw: fragment };
  out.veyra_point = { w: 48, h: 26, ax: 0.5, ay: 0.5, draw: mirrorPoint };
  out.veyra_light = { w: 184, h: 104, ax: 0.5, ay: 0.5, draw: chandelierLight };
  return out;
}

/** Polished dark marble and glass tile, with silver grout and violet veins. */
export function veyraGround(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const c = cv.getContext('2d')!;
  const r = seeded(505);
  const cell = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const odd = (x + y) % 2 === 1;
      c.fillStyle = linear(c, x * cell, y * cell, x * cell + cell, y * cell + cell, odd
        ? [[0, '#2a2049'], [1, '#1c1534']]
        : [[0, '#1f1838'], [1, '#150f28']]);
      c.fillRect(x * cell, y * cell, cell, cell);
      // a glassy bevel
      c.fillStyle = 'rgba(220,205,255,0.06)';
      c.fillRect(x * cell + 2, y * cell + 2, cell - 4, 3);
      c.fillRect(x * cell + 2, y * cell + 2, 3, cell - 4);
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.fillRect(x * cell + 2, y * cell + cell - 5, cell - 4, 3);
    }
  }
  // marble veins that wrap around the tile edges
  c.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    let x = r() * 256;
    let y = r() * 256;
    let a = r() * TAU;
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 14; k++) {
      a += (r() - 0.5) * 0.9;
      x += Math.cos(a) * 9;
      y += Math.sin(a) * 9;
      c.lineTo(x, y);
    }
    c.strokeStyle = `rgba(160,140,220,${0.08 + r() * 0.1})`;
    c.lineWidth = 0.6 + r() * 1.2;
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        c.save();
        c.translate(ox, oy);
        c.stroke();
        c.restore();
      }
    }
  }
  // silver grout
  c.strokeStyle = 'rgba(150,138,200,0.28)';
  c.lineWidth = 1.2;
  for (let k = 0; k <= 4; k++) {
    c.beginPath();
    c.moveTo(k * cell, 0);
    c.lineTo(k * cell, 256);
    c.moveTo(0, k * cell);
    c.lineTo(256, k * cell);
    c.stroke();
  }
  // tiny diamond studs where the grout lines cross
  for (let y = 0; y <= 4; y++) {
    for (let x = 0; x <= 4; x++) {
      poly(c, [x * cell, y * cell - 3, x * cell + 3, y * cell, x * cell, y * cell + 3, x * cell - 3, y * cell]);
      c.fillStyle = 'rgba(200,190,240,0.6)';
      c.fill();
    }
  }
  // a broad reflective sheen
  c.fillStyle = radial(c, 80, 70, 0, 200, [
    [0, 'rgba(210,195,255,0.06)'],
    [1, 'rgba(210,195,255,0)'],
  ]);
  c.fillRect(0, 0, 256, 256);
  return cv;
}

/** Light falling off around the hero (cool and wide: the hall is lit from above). */
export function veyraVignette(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(256, 256, 60, 256, 256, 256);
  g.addColorStop(0, 'rgba(6,3,14,0)');
  g.addColorStop(0.6, 'rgba(6,3,14,0.12)');
  g.addColorStop(1, 'rgba(6,3,14,0.62)');
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 512);
  return cv;
}

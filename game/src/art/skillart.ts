import type { SpriteDef } from './atlas';
import { circle, ellipse, glow, linear, poly, radial, seeded, star, TAU, withAlpha, type Ctx } from './draw';
import { P } from './palette';

/**
 * Sprites and ground decals for the second wave of skills (Hush Bell,
 * Will-o'-Wisps, Sunlance, Cinder Flask, Moonglaive, Pyre Halo) plus the
 * heart-ember pickup. The draw helpers are exported so icons2.ts can reuse
 * the same drawings at icon size.
 */

const OUT = '#12081c';
// small tints / shades of palette colours
const MINT_LIGHT = '#c8fff0';
const MINT_INK = '#0b3b34';
const MOON_DEEP = '#4d6aa8';
const MOON_MID = '#9db8e6';
const FROST_DEEP = '#4f78b4';
const FROST_MID = '#86b6e6';
const OIL = '#170b0e';

function outline(c: Ctx, w = 1.6, col = OUT): void {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}

function sparkle(c: Ctx, x: number, y: number, r: number, col: string): void {
  c.fillStyle = col;
  star(c, x, y, 4, r, r * 0.28);
  c.fill();
}

// ------------------------------------------------------------------- wisp

function flameBody(c: Ctx, lean: number, top: number, w: number, bottom: number): void {
  c.beginPath();
  c.moveTo(lean, top);
  c.bezierCurveTo(lean * 0.2 + w * 0.35, top + (bottom - top) * 0.3, w, bottom - (bottom - top) * 0.45, w, bottom - w * 0.9);
  c.bezierCurveTo(w, bottom - w * 0.2, w * 0.55, bottom, 0, bottom);
  c.bezierCurveTo(-w * 0.55, bottom, -w, bottom - w * 0.2, -w, bottom - w * 0.9);
  c.bezierCurveTo(-w, bottom - (bottom - top) * 0.45, lean * 0.2 - w * 0.35, top + (bottom - top) * 0.3, lean, top);
  c.closePath();
}

/** Will-o'-wisp centred on (0,0); fits in about 22x28. */
export function drawWisp(c: Ctx, frame: number): void {
  const lean = frame === 0 ? 2.2 : -2.2;
  const top = frame === 0 ? -13 : -13.6;
  glow(c, 0, 1.5, 11, P.mint, 0.6);
  flameBody(c, lean, top, 8, 11);
  c.fillStyle = radial(c, 0, 4, 0.5, 12, [
    [0, '#f2fffa'],
    [0.35, MINT_LIGHT],
    [0.75, P.mint],
    [1, P.mintDark],
  ]);
  c.fill();
  outline(c, 1.2, withAlpha(MINT_INK, 0.85));
  // inner flame
  flameBody(c, lean * 0.6, top + 6, 4.6, 9);
  c.fillStyle = withAlpha('#f2fffa', 0.55);
  c.fill();
  // face
  c.fillStyle = MINT_INK;
  ellipse(c, -2.7, 3, 1.25, 1.85);
  c.fill();
  ellipse(c, 2.7, 3, 1.25, 1.85);
  c.fill();
  c.fillStyle = '#ffffff';
  circle(c, -2.3, 2.3, 0.5);
  c.fill();
  circle(c, 3.1, 2.3, 0.5);
  c.fill();
  c.strokeStyle = MINT_INK;
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-1.3, 6.1);
  c.quadraticCurveTo(0, 7.4, 1.3, 6.1);
  c.stroke();
  c.fillStyle = withAlpha(P.mintDark, 0.45);
  ellipse(c, -4.9, 5.4, 1.3, 0.8);
  c.fill();
  ellipse(c, 4.9, 5.4, 1.3, 0.8);
  c.fill();
  // drifting sparks (swap sides between frames to read as flicker)
  const sx = frame === 0 ? -1 : 1;
  c.fillStyle = MINT_LIGHT;
  circle(c, sx * 5.2, -10.2, 1);
  c.fill();
  c.fillStyle = withAlpha(MINT_LIGHT, 0.7);
  circle(c, -sx * 7.4, -4.5, 0.75);
  c.fill();
}

// ---------------------------------------------------------------- glaive

let crescentShift: number | null = null;
const CR = 18;
const CRI = 15;
const CRD = 8.5;

/** Visual centroid of the crescent (so a spun blade does not wobble). */
function crescentCentroid(): number {
  if (crescentShift !== null) return crescentShift;
  let sx = 0;
  let n = 0;
  for (let y = -CR; y <= CR; y += 0.25) {
    for (let x = -CR; x <= CR; x += 0.25) {
      if (x * x + y * y > CR * CR) continue;
      if ((x - CRD) * (x - CRD) + y * y < CRI * CRI) continue;
      sx += x;
      n++;
    }
  }
  crescentShift = sx / n;
  return crescentShift;
}

function crescentPath(c: Ctx, R: number, r: number, d: number): void {
  const x = (R * R - r * r + d * d) / (2 * d);
  const y = Math.sqrt(Math.max(0, R * R - x * x));
  const a1 = Math.atan2(y, x);
  const a2 = Math.atan2(y, x - d);
  c.beginPath();
  c.arc(0, 0, R, a1, TAU - a1, false);
  c.arc(d, 0, r, -a2, a2, true);
  c.closePath();
}

/** Moonglaive crescent with its visual mass centred on (0,0); radius about 21. */
export function drawGlaive(c: Ctx, haloR = 22): void {
  glow(c, 0, 0, haloR, P.frost, 0.55);
  c.save();
  c.translate(-crescentCentroid(), 0);
  // barbs on the back (behind the blade)
  for (const a of [Math.PI * 0.7, Math.PI * 1.3]) {
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    c.beginPath();
    c.moveTo(ca * (CR - 2) - sa * 3, sa * (CR - 2) + ca * 3);
    c.lineTo(ca * (CR + 3.6), sa * (CR + 3.6));
    c.lineTo(ca * (CR - 2) + sa * 3, sa * (CR - 2) - ca * 3);
    c.closePath();
    c.fillStyle = MOON_MID;
    c.fill();
    outline(c, 1.2, withAlpha(P.night1, 0.95));
  }
  crescentPath(c, CR, CRI, CRD);
  c.fillStyle = radial(c, CRD, 0, CRI, CR + 4, [
    [0, P.white],
    [0.25, P.frost],
    [0.6, MOON_MID],
    [1, MOON_DEEP],
  ]);
  c.fill();
  outline(c, 1.4, withAlpha(P.night1, 0.95));
  // fuller (groove) along the blade
  c.save();
  crescentPath(c, CR, CRI, CRD);
  c.clip();
  c.strokeStyle = withAlpha(MOON_DEEP, 0.7);
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(CRD * 0.45, 0, CR - 2.2, 0.62 * Math.PI, 1.38 * Math.PI);
  c.stroke();
  c.restore();
  // bright cutting edge on the inner curve
  const x = (CR * CR - CRI * CRI + CRD * CRD) / (2 * CRD);
  const y = Math.sqrt(CR * CR - x * x);
  const a2 = Math.atan2(y, x - CRD);
  c.strokeStyle = P.white;
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(CRD, 0, CRI + 0.4, Math.PI - (Math.PI - a2) * 0.86, Math.PI + (Math.PI - a2) * 0.86);
  c.stroke();
  c.strokeStyle = withAlpha(P.storm3, 0.6);
  c.lineWidth = 3.2;
  c.stroke();
  // leather-wrapped grip across the spine
  c.save();
  crescentPath(c, CR, CRI, CRD);
  c.clip();
  for (const a of [-0.16, 0, 0.16]) {
    c.strokeStyle = P.night2;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(Math.cos(Math.PI + a) * (CR + 1), Math.sin(Math.PI + a) * (CR + 1));
    c.lineTo(Math.cos(Math.PI + a) * (CR - 9), Math.sin(Math.PI + a) * (CR - 9));
    c.stroke();
    c.strokeStyle = withAlpha(P.frost, 0.6);
    c.lineWidth = 0.6;
    c.stroke();
  }
  c.restore();
  // glint on the back
  c.fillStyle = withAlpha('#ffffff', 0.85);
  ellipse(c, -CR + 4.2, -8.5, 1.1, 3.6, 0.35);
  c.fill();
  // tips
  const ta = Math.atan2(y, x);
  for (const s of [-1, 1]) {
    sparkle(c, Math.cos(ta) * CR, s * Math.sin(ta) * CR, 2.6, P.white);
  }
  c.restore();
}

// ----------------------------------------------------------------- flask

/** Cinder flask centred on (0,0); fits in about 14x21. */
export function drawFlask(c: Ctx): void {
  glow(c, 0, -7.2, 4, P.amber2, 0.8);
  // body
  c.beginPath();
  c.moveTo(-1.9, -4.6);
  c.lineTo(-1.9, -1.2);
  c.bezierCurveTo(-5.8, -0.2, -6.2, 8.6, 0, 8.8);
  c.bezierCurveTo(6.2, 8.6, 5.8, -0.2, 1.9, -1.2);
  c.lineTo(1.9, -4.6);
  c.closePath();
  c.fillStyle = withAlpha(P.frost, 0.6);
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = linear(c, 0, 2, 0, 9, [
    [0, P.amber2],
    [1, P.amber0],
  ]);
  c.fillRect(-7, 2.2, 14, 8);
  c.fillStyle = P.amber3;
  c.fillRect(-7, 1.6, 14, 1.1);
  c.fillStyle = withAlpha(P.amber4, 0.7);
  ellipse(c, 1.6, 5.2, 1.6, 1);
  c.fill();
  c.restore();
  c.beginPath();
  c.moveTo(-1.9, -4.6);
  c.lineTo(-1.9, -1.2);
  c.bezierCurveTo(-5.8, -0.2, -6.2, 8.6, 0, 8.8);
  c.bezierCurveTo(6.2, 8.6, 5.8, -0.2, 1.9, -1.2);
  c.lineTo(1.9, -4.6);
  outline(c, 1.2);
  // glass glint
  c.strokeStyle = withAlpha('#ffffff', 0.85);
  c.lineWidth = 0.9;
  c.beginPath();
  c.arc(0, 4.2, 3.4, 1.05 * Math.PI, 1.45 * Math.PI);
  c.stroke();
  // lip
  c.fillStyle = '#7a5230';
  c.beginPath();
  c.rect(-2.6, -5.8, 5.2, 1.6);
  c.fill();
  outline(c, 1);
  // rag
  c.beginPath();
  c.moveTo(-1.6, -5.8);
  c.quadraticCurveTo(-3.8, -4.5, -4.4, -2);
  c.lineTo(-2.6, -3.2);
  c.lineTo(-1.2, -5);
  c.closePath();
  c.fillStyle = P.parchmentDim;
  c.fill();
  outline(c, 0.8);
  // flame on the rag
  c.beginPath();
  c.moveTo(0.6, -10.2);
  c.quadraticCurveTo(3.2, -7.6, 2.2, -5.8);
  c.lineTo(-2.2, -5.8);
  c.quadraticCurveTo(-3, -7.8, 0.6, -10.2);
  c.fillStyle = P.amber1;
  c.fill();
  c.beginPath();
  c.moveTo(0.4, -8.8);
  c.quadraticCurveTo(1.8, -7.2, 1.1, -6);
  c.lineTo(-1, -6);
  c.quadraticCurveTo(-1.4, -7.3, 0.4, -8.8);
  c.fillStyle = P.amber4;
  c.fill();
}

// ----------------------------------------------------------------- heart

export function drawHeart(c: Ctx): void {
  glow(c, 0, 0, 13, P.amber1, 0.7);
  const heart = () => {
    c.beginPath();
    c.moveTo(0, 9.2);
    c.bezierCurveTo(-4, 6, -10.6, 1.6, -10.4, -3.6);
    c.bezierCurveTo(-10.2, -8.6, -3.4, -10, 0, -4.8);
    c.bezierCurveTo(3.4, -10, 10.2, -8.6, 10.4, -3.6);
    c.bezierCurveTo(10.6, 1.6, 4, 6, 0, 9.2);
    c.closePath();
  };
  heart();
  c.fillStyle = radial(c, -0.5, -0.5, 0.5, 11, [
    [0, P.amber4],
    [0.3, P.amber3],
    [0.62, P.amber1],
    [1, P.rust],
  ]);
  c.fill();
  outline(c, 1.4, P.rustDark);
  // ember cracks
  c.save();
  heart();
  c.clip();
  c.strokeStyle = withAlpha(P.rustDark, 0.55);
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(-8, -2);
  c.lineTo(-5, -0.5);
  c.lineTo(-5.6, 2.8);
  c.moveTo(7.6, 0.6);
  c.lineTo(5, 1.2);
  c.lineTo(3.8, 4.6);
  c.moveTo(-1.6, 6.2);
  c.lineTo(-0.4, 3.8);
  c.stroke();
  c.restore();
  // white-hot core and highlight
  c.fillStyle = withAlpha('#ffffff', 0.9);
  ellipse(c, 0, 0.4, 2.8, 2.2);
  c.fill();
  c.fillStyle = withAlpha('#ffffff', 0.75);
  ellipse(c, -5.6, -4.6, 2, 1.3, -0.6);
  c.fill();
  c.fillStyle = P.amber3;
  circle(c, 7.5, -9.5, 0.9);
  c.fill();
  circle(c, -3.5, -11, 0.7);
  c.fill();
}

// ------------------------------------------------------------------ bell

/** Hush bell centred on (0,0); fits in about 26x31. */
export function drawBell(c: Ctx, withGlow = true): void {
  if (withGlow) glow(c, 0, 0, 14, P.frost, 0.55);
  // clapper
  c.strokeStyle = OUT;
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(0, 6);
  c.lineTo(0.8, 10.5);
  c.stroke();
  // body
  const body = () => {
    c.beginPath();
    c.moveTo(-6, -5.5);
    c.bezierCurveTo(-6, -10.6, 6, -10.6, 6, -5.5);
    c.bezierCurveTo(6.4, 0.5, 7.8, 5.2, 12, 7.6);
    c.quadraticCurveTo(0, 11.4, -12, 7.6);
    c.bezierCurveTo(-7.8, 5.2, -6.4, 0.5, -6, -5.5);
    c.closePath();
  };
  // mouth (seen just below the lip)
  c.fillStyle = '#1d2d55';
  ellipse(c, 0, 8.4, 11.6, 2.6);
  c.fill();
  outline(c, 1.2);
  // clapper ball, peeking out of the mouth
  c.fillStyle = radial(c, 0.2, 10.8, 0.3, 3, [
    [0, P.storm3],
    [1, FROST_DEEP],
  ]);
  circle(c, 0.9, 11.3, 2.4);
  c.fill();
  outline(c, 1.1);
  body();
  c.fillStyle = linear(c, -12, 0, 12, 0, [
    [0, FROST_DEEP],
    [0.3, P.frost],
    [0.42, '#f4fcff'],
    [0.6, P.frost],
    [1, FROST_MID],
  ]);
  c.fill();
  outline(c, 1.6);
  // decorative bands
  c.save();
  body();
  c.clip();
  c.strokeStyle = FROST_DEEP;
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(-7, -2.4);
  c.quadraticCurveTo(0, -0.6, 7, -2.4);
  c.moveTo(-10, 5.2);
  c.quadraticCurveTo(0, 8, 10, 5.2);
  c.stroke();
  c.strokeStyle = withAlpha('#ffffff', 0.8);
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-10, 6.4);
  c.quadraticCurveTo(0, 9.2, 10, 6.4);
  c.stroke();
  // highlight streak
  c.fillStyle = withAlpha('#ffffff', 0.7);
  c.beginPath();
  c.moveTo(-3.6, -7.2);
  c.quadraticCurveTo(-4.6, 0, -8.4, 6.2);
  c.lineTo(-6.6, 6.6);
  c.quadraticCurveTo(-3, 0, -2.2, -7.6);
  c.closePath();
  c.fill();
  c.restore();
  // handle
  c.fillStyle = linear(c, -2, 0, 2, 0, [
    [0, FROST_DEEP],
    [0.5, P.frost],
    [1, FROST_DEEP],
  ]);
  c.beginPath();
  c.rect(-1.5, -12.6, 3, 3.6);
  c.fill();
  outline(c, 1.2);
  c.fillStyle = radial(c, -0.8, -14.4, 0.3, 3.2, [
    [0, '#ffffff'],
    [0.5, P.frost],
    [1, FROST_MID],
  ]);
  circle(c, 0, -13.6, 2.4);
  c.fill();
  outline(c, 1.2);
  sparkle(c, 9.4, -7.6, 2.6, P.white);
  sparkle(c, -10.4, -1.4, 1.8, P.storm3);
}

// -------------------------------------------------------------- firebird

export function drawFirebird(c: Ctx, frame: number): void {
  const up = frame === 0;
  glow(c, 0, 0, 17, P.amber1, 0.6);
  // tail plumes (trailing downwards: the bird faces up)
  for (const [tx, ty, w] of [
    [-6.5, 14.5, 2.2],
    [6.5, 14.5, 2.2],
    [0, 16, 2.8],
  ] as const) {
    c.beginPath();
    c.moveTo(-w, 4);
    c.quadraticCurveTo(tx * 0.3 - w, ty * 0.7, tx, ty);
    c.quadraticCurveTo(tx * 0.3 + w, ty * 0.7, w, 4);
    c.closePath();
    c.fillStyle = linear(c, 0, 4, tx * 0.2, ty, [
      [0, P.amber3],
      [0.6, P.amber1],
      [1, withAlpha(P.amber0, 0.6)],
    ]);
    c.fill();
  }
  // wings
  for (const s of [-1, 1]) {
    const tip = up ? [s * 17.5, -11] : [s * 15.5, 6];
    const root = [s * 2.6, 3.5];
    c.beginPath();
    c.moveTo(s * 2.2, -4.5);
    if (up) c.quadraticCurveTo(s * 9, -12, tip[0], tip[1]);
    else c.quadraticCurveTo(s * 10, -5.5, tip[0], tip[1]);
    // scalloped flame feathers along the trailing edge
    const n = 3;
    for (let k = 1; k <= n; k++) {
      const t0 = (k - 1) / n;
      const t1 = k / n;
      const x0 = tip[0] + (root[0] - tip[0]) * t0;
      const y0 = tip[1] + (root[1] - tip[1]) * t0;
      const x1 = tip[0] + (root[0] - tip[0]) * t1;
      const y1 = tip[1] + (root[1] - tip[1]) * t1;
      const mx = (x0 + x1) / 2 + (up ? s * 0.5 : 0);
      const my = (y0 + y1) / 2 + (up ? 4.2 : 3.4);
      c.quadraticCurveTo(mx, my, x1 + s * (k < n ? 1.2 : 0), y1 + (k < n ? 0.8 : 0));
    }
    c.closePath();
    c.fillStyle = linear(c, 0, 0, tip[0], tip[1], [
      [0, P.amber4],
      [0.4, P.amber2],
      [0.85, P.amber1],
      [1, P.rust],
    ]);
    c.fill();
    outline(c, 1, withAlpha(P.rustDark, 0.9));
    // bright leading edge
    c.strokeStyle = withAlpha(P.amber4, 0.85);
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(s * 3, -4.2);
    if (up) c.quadraticCurveTo(s * 9, -10.6, tip[0] - s * 1.5, tip[1] + 0.6);
    else c.quadraticCurveTo(s * 9.5, -4.4, tip[0] - s * 1.6, tip[1] - 0.6);
    c.stroke();
  }
  // body
  c.beginPath();
  c.moveTo(0, -9);
  c.bezierCurveTo(4.2, -7, 4, 3, 0, 7);
  c.bezierCurveTo(-4, 3, -4.2, -7, 0, -9);
  c.fillStyle = linear(c, 0, -9, 0, 7, [
    [0, P.amber4],
    [1, P.amber2],
  ]);
  c.fill();
  outline(c, 1, withAlpha(P.rustDark, 0.9));
  // head, crest and beak
  c.fillStyle = P.amber1;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 1.2, -10);
    c.quadraticCurveTo(s * 5.5, -10.5, s * 5.8, -5.6);
    c.quadraticCurveTo(s * 3.5, -8, s * 0.8, -7.6);
    c.closePath();
    c.fill();
  }
  c.beginPath();
  c.moveTo(0, -15.6);
  c.lineTo(1.6, -11.6);
  c.lineTo(-1.6, -11.6);
  c.closePath();
  c.fillStyle = P.amber3;
  c.fill();
  outline(c, 0.8, withAlpha(P.rustDark, 0.9));
  c.fillStyle = P.amber4;
  circle(c, 0, -9.6, 3.1);
  c.fill();
  outline(c, 1, withAlpha(P.rustDark, 0.9));
  c.fillStyle = '#ffffff';
  ellipse(c, 0, -1, 1.6, 3.8);
  c.fill();
  c.fillStyle = P.rustDark;
  circle(c, -1.3, -10.2, 0.7);
  c.fill();
  circle(c, 1.3, -10.2, 0.7);
  c.fill();
}

// ----------------------------------------------------------------- flames

function flame(h: number, lean: number, tongue: number) {
  return (c: Ctx): void => {
    glow(c, 0, -8, 9, P.amber1, 0.75);
    const shape = (s: number) => {
      const w = 7 * s;
      const top = -h * s;
      c.beginPath();
      c.moveTo(lean * s, top);
      c.bezierCurveTo(lean * s * 0.2 + w * 0.3, top * 0.6, w * 1.1, top * 0.42, w, -w * 0.7);
      c.quadraticCurveTo(w * 0.95, -0.4, 0, -0.4);
      c.quadraticCurveTo(-w * 0.95, -0.4, -w, -w * 0.7);
      c.bezierCurveTo(-w * 1.1, top * 0.42, lean * s * 0.2 - w * 0.3, top * 0.6, lean * s, top);
      c.closePath();
    };
    if (tongue) {
      c.beginPath();
      c.moveTo(tongue * 3, -5);
      c.quadraticCurveTo(tongue * 8.5, -9, tongue * 7.5, -h * 0.62);
      c.quadraticCurveTo(tongue * 4, -11, tongue * 1, -7);
      c.closePath();
      c.fillStyle = withAlpha(P.amber1, 0.9);
      c.fill();
    }
    shape(1);
    c.fillStyle = linear(c, 0, -h, 0, 0, [
      [0, withAlpha(P.amber0, 0.2)],
      [0.35, withAlpha(P.amber1, 0.95)],
      [1, P.amber1],
    ]);
    c.fill();
    shape(0.7);
    c.fillStyle = P.amber2;
    c.fill();
    shape(0.44);
    c.fillStyle = P.amber4;
    c.fill();
    c.fillStyle = '#ffffff';
    ellipse(c, 0, -2.6, 2.2, 2.4);
    c.fill();
  };
}

// ------------------------------------------------------------------ frost

function frostShard(c: Ctx): void {
  glow(c, 0, 0, 5, P.frost, 0.55);
  const pts = [0.4, -8.2, 3.6, -2.4, 2.2, 7.6, -0.6, 8.2, -3.5, 1.2, -2.4, -4.2];
  poly(c, pts);
  c.fillStyle = linear(c, -3, 0, 4, 0, [
    [0, FROST_MID],
    [1, P.frost],
  ]);
  c.fill();
  // lit facet
  poly(c, [0.4, -8.2, 3.6, -2.4, 2.2, 7.6, 0.2, 0.4]);
  c.fillStyle = withAlpha('#ffffff', 0.55);
  c.fill();
  poly(c, pts);
  c.strokeStyle = '#ffffff';
  c.lineWidth = 0.9;
  c.stroke();
  c.strokeStyle = withAlpha(FROST_DEEP, 0.6);
  c.lineWidth = 0.6;
  c.beginPath();
  c.moveTo(0.4, -8);
  c.lineTo(0.2, 0.4);
  c.lineTo(-0.5, 8);
  c.stroke();
}

// ----------------------------------------------------------- ground decals

function cinderPool(c: Ctx): void {
  const R = 60;
  c.fillStyle = radial(c, 0, 0, 0, R, [
    [0, withAlpha(OIL, 0.88)],
    [0.55, withAlpha('#1e0d0c', 0.88)],
    [0.72, withAlpha(P.rustDark, 0.85)],
    [0.82, withAlpha(P.amber0, 0.85)],
    [0.88, withAlpha(P.amber1, 0.7)],
    [0.94, withAlpha(P.amber1, 0.3)],
    [1, withAlpha(P.amber1, 0)],
  ]);
  circle(c, 0, 0, R);
  c.fill();
  // oily sheen
  c.lineWidth = 2;
  for (const [r, a0, a1, al] of [
    [30, 3.6, 4.6, 0.22],
    [20, 3.9, 4.8, 0.16],
    [38, 0.3, 1.1, 0.12],
    [14, 0.6, 1.5, 0.1],
  ]) {
    c.strokeStyle = withAlpha(P.amber3, al);
    c.beginPath();
    c.arc(0, 0, r, a0, a1);
    c.stroke();
  }
  c.fillStyle = withAlpha(P.amber4, 0.1);
  ellipse(c, -14, -16, 16, 7, -0.6);
  c.fill();
  // flickers on the rim
  const rnd = seeded(71);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + rnd() * 0.25;
    const r = 47 + rnd() * 4;
    glow(c, Math.cos(a) * r, Math.sin(a) * r, 7 + rnd() * 4, P.amber2, 0.35);
  }
  // ember flecks
  for (let i = 0; i < 46; i++) {
    const a = rnd() * TAU;
    const r = 14 + Math.sqrt(rnd()) * 40;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    const s = 0.6 + rnd() * 1.1;
    if (rnd() < 0.4) glow(c, x, y, s * 4, P.amber2, 0.5);
    c.fillStyle = rnd() < 0.5 ? P.amber4 : P.amber3;
    circle(c, x, y, s);
    c.fill();
  }
}

function scorch(c: Ctx): void {
  const rnd = seeded(913);
  // charred blotches, stretched along the beam (x axis)
  for (let i = 0; i < 18; i++) {
    const x = (rnd() - 0.5) * 44;
    const y = (rnd() - 0.5) * 22;
    const rx = 12 + rnd() * 10;
    const ry = 8 + rnd() * 6;
    c.save();
    c.translate(x, y);
    c.scale(1, ry / rx);
    c.fillStyle = radial(c, 0, 0, 0, rx, [
      [0, 'rgba(10,6,8,0.5)'],
      [0.6, 'rgba(10,6,8,0.26)'],
      [1, 'rgba(10,6,8,0)'],
    ]);
    circle(c, 0, 0, rx);
    c.fill();
    c.restore();
  }
  // streaks
  for (let i = 0; i < 22; i++) {
    const y = (rnd() - 0.5) * 36;
    const len = 18 + rnd() * 16 - Math.abs(y) * 0.4;
    const x = (rnd() - 0.5) * 20;
    const g = c.createLinearGradient(x - len, 0, x + len, 0);
    g.addColorStop(0, 'rgba(8,4,6,0)');
    g.addColorStop(0.5, `rgba(8,4,6,${0.3 + rnd() * 0.25})`);
    g.addColorStop(1, 'rgba(8,4,6,0)');
    c.strokeStyle = g;
    c.lineWidth = 1.2 + rnd() * 2.6;
    c.beginPath();
    c.moveTo(x - len, y + (rnd() - 0.5) * 3);
    c.quadraticCurveTo(x, y + (rnd() - 0.5) * 4, x + len, y + (rnd() - 0.5) * 3);
    c.stroke();
  }
  // embers
  for (let i = 0; i < 24; i++) {
    const x = (rnd() - 0.5) * 64;
    const y = (rnd() - 0.5) * 26;
    const s = 0.5 + rnd() * 1;
    if (rnd() < 0.5) glow(c, x, y, s * 4.5, P.amber1, 0.55);
    c.fillStyle = rnd() < 0.4 ? P.amber4 : P.amber2;
    circle(c, x, y, s);
    c.fill();
  }
}

function charged(c: Ctx): void {
  c.fillStyle = radial(c, 0, 0, 0, 60, [
    [0, withAlpha(P.storm1, 0.3)],
    [0.5, withAlpha(P.storm0, 0.14)],
    [1, withAlpha(P.storm0, 0)],
  ]);
  circle(c, 0, 0, 60);
  c.fill();
  const rnd = seeded(4242);
  const MAX = 55;
  const segs: [number, number, number, number, number][] = [];
  const walk = (x: number, y: number, a: number, len: number, depth: number) => {
    let d = 0;
    while (d < len) {
      const step = 4 + rnd() * 4;
      a += (rnd() - 0.5) * 0.9;
      const nx = x + Math.cos(a) * step;
      const ny = y + Math.sin(a) * step;
      if (Math.hypot(nx, ny) > MAX) break;
      segs.push([x, y, nx, ny, depth]);
      if (depth < 2 && rnd() < 0.22) walk(nx, ny, a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6), len * 0.35, depth + 1);
      x = nx;
      y = ny;
      d += step;
    }
  };
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.5;
    walk(Math.cos(a) * 4, Math.sin(a) * 4, a, 36 + rnd() * 18, 0);
  }
  for (const [pass, col, wMul] of [
    [0, P.storm1, 3.2],
    [1, P.storm3, 1.1],
  ] as const) {
    for (const [x0, y0, x1, y1, depth] of segs) {
      const fade = Math.max(0, 1 - Math.hypot(x1, y1) / MAX);
      c.strokeStyle = withAlpha(col, (pass === 0 ? 0.45 : 0.95) * (0.25 + 0.75 * fade) * (depth ? 0.75 : 1));
      c.lineWidth = wMul * (depth ? 0.65 : 1);
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    }
  }
  glow(c, 0, 0, 14, P.storm2, 0.6);
  for (let i = 0; i < 14; i++) {
    const a = rnd() * TAU;
    const r = 10 + rnd() * 40;
    c.fillStyle = withAlpha(P.storm3, 0.85);
    circle(c, Math.cos(a) * r, Math.sin(a) * r, 0.6 + rnd() * 0.7);
    c.fill();
  }
}

export const SKILL_SPRITES: Record<string, SpriteDef> = {
  wisp_a: { w: 26, h: 32, ax: 0.5, ay: 0.5, draw: (c) => drawWisp(c, 0) },
  wisp_b: { w: 26, h: 32, ax: 0.5, ay: 0.5, draw: (c) => drawWisp(c, 1) },
  glaive: { w: 48, h: 48, ax: 0.5, ay: 0.5, draw: (c) => drawGlaive(c) },
  flask: { w: 18, h: 24, ax: 0.5, ay: 0.5, draw: drawFlask },
  heart: { w: 30, h: 30, ax: 0.5, ay: 0.5, draw: drawHeart },
  bell: { w: 32, h: 36, ax: 0.5, ay: 0.5, draw: (c) => drawBell(c) },
  firebird_a: { w: 40, h: 36, ax: 0.5, ay: 0.5, draw: (c) => drawFirebird(c, 0) },
  firebird_b: { w: 40, h: 36, ax: 0.5, ay: 0.5, draw: (c) => drawFirebird(c, 1) },
  flame_a: { w: 22, h: 30, ax: 0.5, ay: 0.93, draw: flame(24, 2, 0) },
  flame_b: { w: 22, h: 30, ax: 0.5, ay: 0.93, draw: flame(20, -2.5, 1) },
  flame_c: { w: 22, h: 30, ax: 0.5, ay: 0.93, draw: flame(22, 0.6, -1) },
  frost: { w: 14, h: 20, ax: 0.5, ay: 0.5, draw: frostShard },
  cinder_pool: { w: 128, h: 128, ax: 0.5, ay: 0.5, draw: cinderPool },
  scorch: { w: 96, h: 96, ax: 0.5, ay: 0.5, draw: scorch },
  charged: { w: 128, h: 128, ax: 0.5, ay: 0.5, draw: charged },
};

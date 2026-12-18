import { circle, glow, radial, seeded, star, withAlpha } from './draw';
import { P } from './palette';
import { SPRITES } from './sprites';

/**
 * Launcher icon art, drawn from the same hero parts as the game.
 * Adaptive icons are 108dp with a 66dp safe zone, so the subject stays
 * inside the middle ~61% of the canvas.
 */
export function drawIconBackground(px: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = px;
  cv.height = px;
  const c = cv.getContext('2d')!;
  const u = px / 108;
  c.scale(u, u);
  c.fillStyle = radial(c, 54, 58, 6, 86, [
    [0, '#3b3f8a'],
    [0.45, '#1b2150'],
    [1, '#080a18'],
  ]);
  c.fillRect(0, 0, 108, 108);
  const rnd = seeded(11);
  for (let i = 0; i < 46; i++) {
    c.fillStyle = withAlpha(i % 5 === 0 ? P.amber3 : P.storm2, 0.25 + rnd() * 0.5);
    circle(c, rnd() * 108, rnd() * 108, 0.35 + rnd() * 0.7);
    c.fill();
  }
  return cv;
}

export function drawIconForeground(px: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = px;
  cv.height = px;
  const c = cv.getContext('2d')!;
  const u = px / 108;
  c.scale(u, u);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  // lanternlight behind everything
  glow(c, 72, 60, 34, P.amber2, 0.95);
  glow(c, 72, 60, 16, P.amber4, 0.9);
  // lantern
  c.save();
  c.translate(73, 49);
  c.scale(1.15, 1.15);
  c.rotate(0.12);
  SPRITES.hero_lantern.draw(c);
  c.restore();
  // the warden's head and hat
  c.save();
  c.translate(47, 80);
  c.scale(1.08, 1.08);
  c.rotate(-0.06);
  SPRITES.hero_head.draw(c);
  c.restore();
  // a spark of storm
  c.fillStyle = P.storm3;
  star(c, 74, 34, 4, 4.5, 1.3);
  c.fill();
  return cv;
}

/** Flat preview (what a round-masked launcher shows), used for the title screen and docs. */
export function drawIconPreview(px: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = px;
  cv.height = px;
  const c = cv.getContext('2d')!;
  c.save();
  c.beginPath();
  c.arc(px / 2, px / 2, px / 2, 0, Math.PI * 2);
  c.clip();
  // launchers crop to the inner 72dp of the 108dp layers
  const s = (px * 108) / 72;
  const o = (px - s) / 2;
  c.drawImage(drawIconBackground(Math.ceil(s)), o, o, s, s);
  c.drawImage(drawIconForeground(Math.ceil(s)), o, o, s, s);
  c.restore();
  return cv;
}

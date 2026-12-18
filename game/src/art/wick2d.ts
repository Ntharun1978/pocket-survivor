import { glow, type Ctx } from './draw';
import { P } from './palette';
import type { SpriteDef } from './atlas';
import { SPRITES } from './sprites';

/** Paints one sprite definition at (x, y) on a plain 2D canvas (menus, mode cards). */
export function stamp(c: Ctx, def: SpriteDef | undefined, x: number, y: number, scale = 1, rot = 0, flip = false): void {
  if (!def) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(flip ? -scale : scale, scale);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  def.draw(c);
  c.restore();
}

/** Wick, assembled the way the in-game puppet stands, for illustrations. `t` gives him a little life. */
export function drawWick(c: Ctx, x: number, y: number, scale: number, t: number, light = true): void {
  const breathe = Math.sin(t * 2.2) * 0.6;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  if (light) {
    const fl = 1 + Math.sin(t * 9) * 0.04 + Math.sin(t * 23) * 0.03;
    c.globalCompositeOperation = 'lighter';
    glow(c, 24, -46, 62 * fl, P.amber2, 0.5);
    glow(c, 24, -46, 20 * fl, P.amber4, 0.7);
    c.globalCompositeOperation = 'source-over';
  }
  stamp(c, SPRITES.hero_boot, -5, 0);
  stamp(c, SPRITES.hero_boot, 5, 0);
  stamp(c, SPRITES.hero_scarf, -5, -29 + breathe * 0.5, 1, Math.PI + 1.05 + Math.sin(t * 2) * 0.12);
  stamp(c, SPRITES.hero_cloak, 0, -5 + breathe * 0.3);
  stamp(c, SPRITES.hero_head, 0.5, -27 + breathe * 0.5);
  c.save();
  c.translate(10.5, -15 + breathe * 0.4);
  c.rotate(0.1);
  stamp(c, SPRITES.hero_staff, 0, 0);
  stamp(c, SPRITES.hero_lantern, 13, -38.5, 1, Math.sin(t * 2.6) * 0.08);
  c.restore();
  c.restore();
}

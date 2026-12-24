import type { Graphics } from 'pixi.js';

/**
 * Begins a free-standing arc. Pixi joins an arc to wherever the path last was,
 * so a bare `g.arc()` after another stroke drags a stray line across the arena.
 */
export function arcPath(g: Graphics, x: number, y: number, r: number, a0: number, a1: number, ccw = false): Graphics {
  return g.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r).arc(x, y, r, a0, a1, ccw);
}

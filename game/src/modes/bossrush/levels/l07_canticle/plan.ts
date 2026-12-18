// A small route planner over a song's schedule. Canticle uses it to make sure
// every song it sings can be escaped from where Wick stands (with a human
// reaction delay and less than full speed); the automated players use it to
// know where to go, as a player who remembers the order would.
import { type Cell, cellCentroid, cellDist, nearestInside } from './data';

/** One cell erupting at absolute time t. */
export interface Ev {
  t: number;
  cell: Cell;
}
/** A cell sounding (hurting) from t0 to t1. */
export interface Hold {
  cell: Cell;
  t0: number;
  t1: number;
}
/** Walk to (wx, wy), wait there until tEnter, then walk to (tx, ty) and stay. */
export interface Plan {
  t0: number;
  hx: number;
  hy: number;
  wx: number;
  wy: number;
  tEnter: number;
  tx: number;
  ty: number;
  tEnd: number;
  v: number;
}

export function planPos(p: Plan, t: number): [number, number] {
  if (t <= p.t0) return [p.hx, p.hy];
  const d1 = Math.hypot(p.wx - p.hx, p.wy - p.hy);
  const t1 = p.t0 + d1 / p.v;
  if (t < t1) {
    const f = (t - p.t0) / (t1 - p.t0);
    return [p.hx + (p.wx - p.hx) * f, p.hy + (p.wy - p.hy) * f];
  }
  if (t < p.tEnter) return [p.wx, p.wy];
  if (t >= p.tEnd) return [p.tx, p.ty];
  const f = (t - p.tEnter) / Math.max(1e-6, p.tEnd - p.tEnter);
  return [p.wx + (p.tx - p.wx) * f, p.wy + (p.ty - p.wy) * f];
}

function sameCellLoose(a: Cell, b: Cell): boolean {
  return a.g === b.g && a.k === b.k && Math.abs(a.ux - b.ux) < 1e-6 && Math.abs(a.uy - b.uy) < 1e-6;
}

function valid(p: Plan, now: number, evs: Ev[], holds: Hold[]): boolean {
  for (const ev of evs) {
    if (ev.t < now - 1e-6) continue;
    for (const dtt of [-0.06, 0, 0.06]) {
      const [x, y] = planPos(p, ev.t + dtt);
      if (cellDist(ev.cell, x, y) < (dtt === 0 ? 9 : 5)) return false;
    }
  }
  if (holds.length) {
    let end = p.tEnd;
    for (const ev of evs) end = Math.max(end, ev.t);
    for (let t = now; t <= end + 0.06; t += 0.05) {
      const [x, y] = planPos(p, t);
      for (const h of holds) if (t >= h.t0 - 0.08 && t <= h.t1 + 0.05 && cellDist(h.cell, x, y) < 7) return false;
    }
    for (const h of holds) if (h.t1 > end && cellDist(h.cell, p.tx, p.ty) < 7) return false;
  }
  return true;
}

/**
 * The quickest safe one-stop route from (hx, hy): reach a cell, entering it
 * only after its last eruption, and stay. `cells` are the candidate cells
 * (every cell of the floor's current geometry). `delay` holds Wick still for
 * a moment first (a player's reaction time).
 */
export function planEscape(
  hx: number, hy: number, now: number, evs: Ev[], holds: Hold[], speed: number, cells: Cell[], delay = 0,
): Plan | null {
  const t0 = now + delay;
  let best: Plan | null = null;
  const consider = (cell: Cell | null, tx: number, ty: number) => {
    let wx = hx;
    let wy = hy;
    let tEnter = t0;
    let lastE = -Infinity;
    if (cell) {
      for (const ev of evs) if (sameCellLoose(ev.cell, cell) && ev.t > lastE) lastE = ev.t;
      // the waiting point: just outside the cell on the way in
      if (cellDist(cell, hx, hy) > 14) {
        let px = hx;
        let py = hy;
        const n = 40;
        for (let i = 1; i <= n; i++) {
          const x = hx + ((tx - hx) * i) / n;
          const y = hy + ((ty - hy) * i) / n;
          if (cellDist(cell, x, y) < 14) break;
          px = x;
          py = y;
        }
        wx = px;
        wy = py;
      }
      tEnter = t0 + Math.hypot(wx - hx, wy - hy) / speed;
      if (lastE + 0.12 > tEnter) tEnter = lastE + 0.12;
    }
    const tEnd = tEnter + Math.hypot(tx - wx, ty - wy) / speed;
    const p: Plan = { t0, hx, hy, wx, wy, tEnter, tx, ty, tEnd, v: speed };
    if (best && p.tEnd >= best.tEnd) return;
    if (valid(p, now, evs, holds)) best = p;
  };
  consider(null, hx, hy);
  for (const c of cells) {
    const [ax, ay] = nearestInside(c, hx, hy, 22);
    consider(c, ax, ay);
    const [cx, cy] = cellCentroid(c);
    consider(c, cx, cy);
    const [mx, my] = nearestInside(c, (ax + cx) / 2, (ay + cy) / 2, 22);
    consider(c, mx, my);
  }
  return best;
}

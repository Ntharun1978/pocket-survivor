// Canticle, the Organ-Saint: numbers and floor geometry of the Choir Rotunda.
//
// The floor is six "cells", each with its own voice (colour, glyph, note).
// In phases 1-2 a cell is a 60-degree sector of the round floor; in phase 3
// the same six voices become six parallel rows across the hall, laid out
// from wherever Canticle stands (row 0 nearest it).
import { distToSegment } from '../../../../sim/sim';

/** Radius the hero may walk in (the choir stalls stand beyond it). */
export const R = 580;
/** Where the organ stands (north rim). */
export const ORGAN = { x: 0, y: -455 };

/** Hazard kinds (level 7 owns 700..799). */
export const HZ = {
  canticle: 701,
  reprise: 702,
  chord: 703,
  /** Enemy-shot kind of a note orb (a marked projectile, not a hazard). */
  orb: 704,
  sustain: 705,
  march: 706,
} as const;

export const C = {
  /** Seconds each cell stays lit while a song is shown. */
  light: 0.6,
  /** Lead-in before the first cell lights (Canticle draws breath). */
  lead: 0.25,
  /** Pause between the end of the showing and the first eruption. */
  gap: 0.8,
  /** Seconds between eruptions. */
  step: 0.5,
  /** A cell glows hot this long before it erupts. */
  hot: 0.7,
  chordWarn: 1.2,
  eruptDmg: 24,
  chordDmg: 26,
  sustainDmg: 22,
  heldDmg: 12,
  heldTick: 0.6,
  /** P2+: the last cell of each song keeps sounding this long. */
  heldDur: 8,
  /** The sustain attack's two cells keep sounding this long. */
  sustainDur: 6,
  orbs: 4,
  orbHover: 0.9,
  orbGap: 0.3,
  orbSpeed: 92,
  orbTurn: 1.6,
  orbSeek: 3,
  orbLife: 11,
  orbR: 10,
  orbDmg: 16,
  /** P3 stations Canticle walks between (on a ring around the centre). */
  stationR: 360,
  /** Hit margin of a cell (the hero's centre this close outside still counts). */
  margin: 4,
} as const;

/** The six voices: stained-glass colour, a glyph for colour-blind players, and a note (MIDI) of a C major hexachord. */
export const VOICES: { name: string; color: string; deep: string; glyph: number; midi: number }[] = [
  { name: 'ruby', color: '#ff4a5c', deep: '#7a1020', glyph: 0, midi: 60 },
  { name: 'amber', color: '#ffa526', deep: '#7a4206', glyph: 1, midi: 62 },
  { name: 'gold', color: '#ffe45c', deep: '#7a6410', glyph: 2, midi: 64 },
  { name: 'emerald', color: '#3fe08a', deep: '#0d5a32', glyph: 3, midi: 67 },
  { name: 'sapphire', color: '#4aa8ff', deep: '#0f3a78', glyph: 4, midi: 69 },
  { name: 'violet', color: '#c27bff', deep: '#4a1a7a', glyph: 5, midi: 72 },
];

/** A floor cell: a sector (g 0) or a row across the hall (g 1, laid out along u). */
export interface Cell {
  g: 0 | 1;
  k: number;
  ux: number;
  uy: number;
}

const SEC = Math.PI / 3;
/** Centre angle of sector k (sector 0 is north-east; they go clockwise on screen). */
export const secAngle = (k: number): number => -SEC + k * SEC;
export const ROW_W = (2 * R) / 6;

export function sector(k: number): Cell {
  return { g: 0, k, ux: 0, uy: 1 };
}
export function row(k: number, ux: number, uy: number): Cell {
  return { g: 1, k, ux, uy };
}

export function sectorOf(x: number, y: number): number {
  const k = Math.round((Math.atan2(y, x) + SEC) / SEC);
  return ((k % 6) + 6) % 6;
}
export function rowOf(x: number, y: number, ux: number, uy: number): number {
  const s = x * ux + y * uy;
  return Math.max(0, Math.min(5, Math.floor((s + R) / ROW_W)));
}
/** The cell of the same geometry as `like` that contains (x, y). */
export function cellAt(like: Cell, x: number, y: number): Cell {
  return like.g === 0 ? sector(sectorOf(x, y)) : row(rowOf(x, y, like.ux, like.uy), like.ux, like.uy);
}
export function sameCell(a: Cell, b: Cell): boolean {
  return a.g === b.g && a.k === b.k && (a.g === 0 || (Math.abs(a.ux - b.ux) < 1e-6 && Math.abs(a.uy - b.uy) < 1e-6));
}

/** Signed distance from a point to a cell: negative inside. */
export function cellDist(c: Cell, x: number, y: number): number {
  if (c.g === 1) {
    const s = x * c.ux + y * c.uy;
    const lo = c.k === 0 ? -1e9 : -R + c.k * ROW_W;
    const hi = c.k === 5 ? 1e9 : -R + (c.k + 1) * ROW_W;
    return Math.max(lo - s, s - hi);
  }
  const a = secAngle(c.k);
  const L = R + 200;
  const a1 = a - SEC / 2;
  const a2 = a + SEC / 2;
  const d1 = distToSegment(x, y, 0, 0, Math.cos(a1) * L, Math.sin(a1) * L);
  const d2 = distToSegment(x, y, 0, 0, Math.cos(a2) * L, Math.sin(a2) * L);
  const d = Math.min(d1, d2);
  // inside the 60-degree wedge?
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const along = x * ca + y * sa;
  const perp = -x * sa + y * ca;
  const inside = along > 0 && Math.abs(perp) <= along * Math.tan(SEC / 2);
  return inside ? -d : d;
}

/** A point well inside the cell, used for drawing, sounds and hazard records. */
export function cellCentroid(c: Cell): [number, number] {
  if (c.g === 0) {
    const a = secAngle(c.k);
    return [Math.cos(a) * R * 0.58, Math.sin(a) * R * 0.58];
  }
  const lo = -R + c.k * ROW_W;
  const s = lo + ROW_W / 2;
  return [c.ux * s, c.uy * s];
}

/** A point inside the cell at least `inset` deep, close to (x, y), inside the walkable floor. */
export function nearestInside(c: Cell, x: number, y: number, inset: number): [number, number] {
  const lim = R - 22;
  const clampR = (px: number, py: number): [number, number] => {
    const d = Math.hypot(px, py);
    return d > lim ? [(px / d) * lim, (py / d) * lim] : [px, py];
  };
  let [px, py] = clampR(x, y);
  if (cellDist(c, px, py) <= -inset) return [px, py];
  const [cx, cy] = cellCentroid(c);
  // walk toward the centroid until deep enough (the cells are convex)
  let lo = 0;
  let hi = 1;
  if (cellDist(c, cx, cy) > -inset) return [cx, cy];
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2;
    const mx = px + (cx - px) * m;
    const my = py + (cy - py) * m;
    if (cellDist(c, mx, my) <= -inset) hi = m;
    else lo = m;
  }
  [px, py] = clampR(px + (cx - px) * hi, py + (cy - py) * hi);
  return [px, py];
}

/** The six cells of one geometry. */
export function cellsLike(like: Cell): Cell[] {
  const out: Cell[] = [];
  for (let k = 0; k < 6; k++) out.push(like.g === 0 ? sector(k) : row(k, like.ux, like.uy));
  return out;
}

/** The voice a cell sings with. */
export const voiceOf = (c: Cell): number => c.k;

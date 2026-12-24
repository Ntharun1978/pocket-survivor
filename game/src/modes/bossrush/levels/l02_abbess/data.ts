// The Tallow Abbess: numbers and the chapel's fixed geometry.
// Shared by the simulation (sim.ts), the view and the tests.
import { hzBase } from '../../contract';

export const ID = 'abbess';
export const BOSS_KIND = 'abbess';
export const CANDLE_KIND = 'abbess_candle';

/** Hazard kinds 200..299. */
export const HZ = {
  /** A candle's Vesper ray (line candle -> past the hero, stopped by pews). */
  ray: hzBase(2) + 1,
  /** Wax drip (a run of drops falling one after another). */
  drip: hzBase(2) + 2,
  /** Hot trail: the marked path she glides along (a splash of molten wax). */
  trail: hzBase(2) + 3,
  /** Snuff: the circle on her as she drinks the candles' light. */
  snuff: hzBase(2) + 4,
} as const;
/** Damage source of standing in molten wax (a lingering ground effect, not a hazard). */
export const WAX_SRC = 'hz205';

export const AB = {
  arenaR: 580,
  hp: 3400,
  bossR: 36,
  /** Idle glide speed (she never chases). */
  glide: 30,
  intro: 3.2,
  rest: [1.0, 1.5] as [number, number],

  candleHp: 90,
  candleR: 15,
  candleXp: 4,
  /** Seconds a candle sings before its Vesper ray. */
  hymn: 7,
  candlesPerKindle: 3,
  maxCandles: 4,
  /** Seconds the kindle gesture takes before the candles catch. */
  kindleLight: 0.8,

  rayWarn: 1.0,
  rayHalf: 26,
  rayLen: 1300,
  rayDmg: 16,
  /** Extra ray damage for every hymn a candle has already finished. */
  rayGrow: 3,
  rayMax: 28,

  /** Drops up to and on Wick (at most), and past Wick. */
  dripTo: 4,
  dripPast: 2,
  /** Step between neighbouring drops: they touch, so the run is a seam to step over, not a scatter. */
  dripStep: 90,
  /** Seconds between one drop and the next. */
  dripBeat: 0.16,
  /** How far the seam bows to one side. */
  dripBow: 46,
  dripR: 46,
  dripWarn: 1.0,
  dripDmg: 14,

  trailWarn: 1.0,
  trailHalf: 30,
  trailLen: 520,
  trailDmg: 12,
  /** Seconds she takes to glide the marked path after it lands. */
  trailGlide: 1.0,
  waxLife: 6,
  waxSlow: 0.6,
  waxDps: 8,

  snuffWarn: 1.2,
  snuffR: 150,
  snuffDmg: 22,
  /** Fraction of her health healed per candle she drinks. */
  snuffHeal: 0.02,
};

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Pews: two blocks per row either side of the central aisle, rows facing the
 * altar in the north. They block walking and stop Vesper rays.
 */
export const PEWS: Rect[] = (() => {
  const out: Rect[] = [];
  const rows: [number, number, number][] = [
    // y, inner x, outer x
    [-150, 120, 290],
    [-10, 60, 270],
    [130, 60, 300],
    [270, 60, 270],
  ];
  const h = 24;
  for (const [y, xi, xo] of rows) {
    out.push({ x0: -xo, y0: y - h / 2, x1: -xi, y1: y + h / 2 });
    out.push({ x0: xi, y0: y - h / 2, x1: xo, y1: y + h / 2 });
  }
  return out;
})();

/** Wall sconces on the rim where candles are kindled. */
export const SCONCES: [number, number][] = (() => {
  const out: [number, number][] = [];
  const r = 440;
  const degs = [-160, -125, -55, -20, 15, 165, 55, 125];
  for (const d of degs) {
    const a = (d * Math.PI) / 180;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
})();

/** The altar (north), where she rests between glides. */
export const ALTAR: [number, number] = [0, -330];

/** Distance from the segment (x1,y1)-(x2,y2) to the first pew it enters, as a fraction 0..1 (1 = none). */
export function pewCut(x1: number, y1: number, x2: number, y2: number, pad = 0): number {
  let best = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  for (const p of PEWS) {
    // slab test (Liang-Barsky)
    let t0 = 0;
    let t1 = 1;
    const ok = clip(-dx, x1 - (p.x0 - pad)) && clip(dx, p.x1 + pad - x1) && clip(-dy, y1 - (p.y0 - pad)) && clip(dy, p.y1 + pad - y1);
    function clip(pp: number, q: number): boolean {
      if (pp === 0) return q >= 0;
      const r = q / pp;
      if (pp < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
      return true;
    }
    if (ok && t0 < best) best = t0;
  }
  return best;
}

export function inPew(x: number, y: number, pad = 0): boolean {
  for (const p of PEWS) if (x > p.x0 - pad && x < p.x1 + pad && y > p.y0 - pad && y < p.y1 + pad) return true;
  return false;
}

/** Pushes a circle of radius r out of every pew. */
export function pushOutOfPews(pos: { x: number; y: number }, r: number): void {
  for (const p of PEWS) {
    const cx = Math.max(p.x0, Math.min(p.x1, pos.x));
    const cy = Math.max(p.y0, Math.min(p.y1, pos.y));
    const dx = pos.x - cx;
    const dy = pos.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r) continue;
    if (d2 > 1e-6) {
      const d = Math.sqrt(d2);
      pos.x = cx + (dx / d) * r;
      pos.y = cy + (dy / d) * r;
    } else {
      // centre inside the pew: leave by the nearest side
      const l = pos.x - p.x0;
      const rr = p.x1 - pos.x;
      const t = pos.y - p.y0;
      const b = p.y1 - pos.y;
      const m = Math.min(l, rr, t, b);
      if (m === l) pos.x = p.x0 - r;
      else if (m === rr) pos.x = p.x1 + r;
      else if (m === t) pos.y = p.y0 - r;
      else pos.y = p.y1 + r;
    }
  }
}

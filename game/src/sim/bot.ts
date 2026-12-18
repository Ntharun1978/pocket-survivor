import { ARENA_R } from './data';
import { distToSegment, type Sim } from './sim';
import type { Card, Input } from './types';

/**
 * A simple automated player used by tests and headless playtests: it backs
 * away from nearby threats, steps out of telegraphed attacks and drifts
 * toward crystals when it is safe to do so.
 */
export function botInput(sim: Sim, out: Input = { mx: 0, my: 0 }): Input {
  const h = sim.hero;
  let fx = 0;
  let fy = 0;
  let danger = 0;
  for (const e of sim.enemies) {
    if (e.dead) continue;
    const dx = h.x - e.x;
    const dy = h.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const reach = (e.boss ? 190 : e.elite ? 150 : 95) + e.r;
    if (d < reach) {
      const w = ((reach - d) / reach) ** 2 * (e.boss || e.elite ? 3 : 1);
      fx += (dx / d) * w;
      fy += (dy / d) * w;
      danger += w;
    }
  }
  for (const s of sim.eshots) {
    const dx = h.x - s.x;
    const dy = h.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 80) {
      // sidestep across the projectile's path
      const sp = Math.hypot(s.vx, s.vy) || 1;
      const px = -s.vy / sp;
      const py = s.vx / sp;
      const side = dx * px + dy * py >= 0 ? 1 : -1;
      const w = ((80 - d) / 80) * 2.5;
      fx += px * side * w;
      fy += py * side * w;
      danger += w;
    }
  }
  for (const z of sim.hazards) {
    if (z.shape === 'circle') {
      const dx = h.x - z.x;
      const dy = h.y - z.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < z.r + 30) {
        fx += (dx / d) * 4;
        fy += (dy / d) * 4;
        danger += 4;
      }
    } else if (z.shape === 'line') {
      const d = distToSegment(h.x, h.y, z.x, z.y, z.x2, z.y2);
      if (d < z.r + 30) {
        const lx = z.x2 - z.x;
        const ly = z.y2 - z.y;
        const ll = Math.hypot(lx, ly) || 1;
        const px = -ly / ll;
        const py = lx / ll;
        const side = (h.x - z.x) * px + (h.y - z.y) * py >= 0 ? 1 : -1;
        fx += px * side * 4;
        fy += py * side * 4;
        danger += 4;
      }
    } else {
      const d = Math.hypot(h.x - z.x, h.y - z.y) || 1;
      if (Math.abs(d - z.r) < z.ringW * 0.5 + 26) {
        const dir = d < z.r ? -1 : 1;
        fx += ((h.x - z.x) / d) * dir * 4;
        fy += ((h.y - z.y) / d) * dir * 4;
        danger += 4;
      }
    }
  }
  if (danger < 0.6) {
    // safe enough: collect the nearest crystal
    let best = Infinity;
    let gx = 0;
    let gy = 0;
    for (const g of sim.gems) {
      const d = Math.hypot(g.x - h.x, g.y - h.y);
      if (d < best && d < 420) {
        best = d;
        gx = g.x - h.x;
        gy = g.y - h.y;
      }
    }
    if (best < Infinity && best > 1) {
      fx += (gx / best) * 0.9;
      fy += (gy / best) * 0.9;
    }
  }
  // stay off the arena rim
  const hd = Math.hypot(h.x, h.y);
  if (hd > ARENA_R - 220) {
    const w = (hd - (ARENA_R - 220)) / 220;
    fx -= (h.x / hd) * w * 3;
    fy -= (h.y / hd) * w * 3;
  }
  const l = Math.hypot(fx, fy);
  if (l > 0.05) {
    out.mx = fx / l;
    out.my = fy / l;
  } else {
    out.mx = 0;
    out.my = 0;
  }
  return out;
}

export type CardPolicy = (cards: Card[], sim: Sim) => number;

/** Prefers evolutions, then owned-skill tiers, then evolution partners. */
export const greedyPolicy: CardPolicy = (cards) => {
  let best = 0;
  let bs = -1;
  cards.forEach((c, i) => {
    let s = 0;
    if (c.kind === 'evolve') s = 100;
    else if (c.kind === 'skill') s = c.from > 0 ? 50 + c.from : 30;
    else if (c.kind === 'passive') s = 20 + (c.hint ? 15 : 0) + c.from;
    if (s > bs) {
      bs = s;
      best = i;
    }
  });
  return best;
};

export interface BotResult {
  phase: string;
  time: number;
  level: number;
  firstLevelAt: number;
  levelTimes: number[];
}

/** Runs a whole game headlessly. */
export function runBot(sim: Sim, maxSeconds: number, policy: CardPolicy = greedyPolicy, onStep?: (sim: Sim) => void): BotResult {
  const input: Input = { mx: 0, my: 0 };
  const dt = 1 / 60;
  const levelTimes: number[] = [];
  let guard = 0;
  while (sim.time < maxSeconds && guard++ < maxSeconds * 60 * 4) {
    if (sim.phase === 'levelup') {
      levelTimes.push(sim.time);
      sim.chooseCard(policy(sim.cards, sim));
      continue;
    }
    if (sim.phase !== 'playing') break;
    botInput(sim, input);
    sim.step(dt, input);
    sim.events.length = 0;
    if (onStep) onStep(sim);
  }
  return { phase: sim.phase, time: sim.time, level: sim.hero.level, firstLevelAt: levelTimes[0] ?? -1, levelTimes };
}

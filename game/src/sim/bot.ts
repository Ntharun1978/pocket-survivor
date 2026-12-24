import { distToSegment, type Sim } from './sim';
import { PASSIVES } from './data';
import type { Card, Input, PassiveId } from './types';

/**
 * An automated player used by tests and headless playtests. Every few ticks
 * it scores 16 headings (plus standing still) by how safe the spot a moment
 * ahead looks - enemies, telegraphed attacks, projectiles, the arena rim -
 * and by how useful it is (crystals, staying in range of the boss).
 */
const DIRS = 16;
const dirX: number[] = [];
const dirY: number[] = [];
for (let i = 0; i < DIRS; i++) {
  dirX.push(Math.cos((i / DIRS) * Math.PI * 2));
  dirY.push(Math.sin((i / DIRS) * Math.PI * 2));
}
dirX.push(0);
dirY.push(0);

export function botInput(sim: Sim, out: Input = { mx: 0, my: 0 }): Input {
  const h = sim.hero;
  const look = 0.32;
  // the richest patch of crystals worth walking to (hearts first when hurt)
  let gemX = 0;
  let gemY = 0;
  let gemD = Infinity;
  let gemBest = 0;
  const gems = sim.gems;
  const stride = gems.length > 48 ? Math.ceil(gems.length / 48) : 1;
  for (let i = 0; i < gems.length; i += stride) {
    const g = gems[i];
    const d = Math.hypot(g.x - h.x, g.y - h.y);
    if (d > 560) continue;
    let worth = 0;
    if (g.kind === 1 && h.hp < h.maxHp * 0.7) worth = 40;
    for (let j = 0; j < gems.length; j++) {
      const o = gems[j];
      const dx = o.x - g.x;
      const dy = o.y - g.y;
      if (dx < 90 && dx > -90 && dy < 90 && dy > -90) worth += o.kind === 0 ? Math.min(6, o.value) : 2;
    }
    const sc = worth / (d + 90);
    if (sc > gemBest) {
      gemBest = sc;
      gemD = d;
      gemX = g.x;
      gemY = g.y;
    }
  }
  const boss = sim.boss;
  let best = DIRS;
  let bestScore = -Infinity;
  for (let k = 0; k <= DIRS; k++) {
    const px = h.x + dirX[k] * h.speed * look;
    const py = h.y + dirY[k] * h.speed * look;
    let score = 0;
    for (const e of sim.enemies) {
      if (e.dead) continue;
      const dx = px - e.x;
      const dy = py - e.y;
      if (dx > 260 || dx < -260 || dy > 260 || dy < -260) continue;
      const d = Math.hypot(dx, dy);
      const reach = e.r + (e.boss ? 150 : e.elite ? 110 : e.kind === 'bloat' ? 80 : 64);
      if (d < reach) {
        const w = (reach - d) / reach;
        score -= w * w * (e.boss || e.elite ? 60 : 22);
        if (d < e.r + 20) score -= 40;
      }
    }
    for (const z of sim.hazards) {
      const urgency = 0.35 + z.t / z.warn;
      // how deep inside the marked area this spot is (0 = clear)
      let depth = 0;
      if (z.shape === 'circle') depth = (z.r + 24 - Math.hypot(px - z.x, py - z.y)) / (z.r + 24);
      else if (z.shape === 'line') depth = (z.r + 26 - distToSegment(px, py, z.x, z.y, z.x2, z.y2)) / (z.r + 26);
      else depth = (z.ringW * 0.5 + 24 - Math.abs(Math.hypot(px - z.x, py - z.y) - z.r)) / (z.ringW * 0.5 + 24);
      if (depth > 0) score -= (50 + 70 * depth) * urgency;
    }
    // a charging Thornback or a diving boss owns its lane until it stops
    for (const e of sim.enemies) {
      if (e.dead) continue;
      const charging = (e.kind === 'boar' && (e.state === 1 || e.state === 2)) || (e.boss && (e.state === 1 || e.state === 2));
      if (!charging) continue;
      const len = e.boss ? 640 : 340;
      const half = e.r + 26;
      const d = distToSegment(px, py, e.x, e.y, e.x + e.ax * len, e.y + e.ay * len);
      if (d < half) score -= 70 + 60 * (1 - d / half);
    }
    for (const s of sim.eshots) {
      const sx = s.x + s.vx * look;
      const sy = s.y + s.vy * look;
      const d = distToSegment(px, py, s.x, s.y, sx, sy);
      if (d < 34) score -= 55 * (1 - d / 34) + 10;
    }
    if (sim.rt.botScore) score += sim.rt.botScore(sim, px, py);
    if (gemD < Infinity) score += (gemD - Math.hypot(gemX - px, gemY - py)) * 0.13;
    if (boss) {
      // stay close enough for skills to reach, far enough to dodge
      const bd = Math.hypot(boss.x - px, boss.y - py);
      if (bd > 250) score -= (bd - 250) * 0.06;
    }
    if (k === DIRS) score -= 1.5; // prefer to keep moving
    if (score > bestScore) {
      bestScore = score;
      best = k;
    }
  }
  out.mx = dirX[best];
  out.my = dirY[best];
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
    else if (c.kind === 'skill') s = c.from > 0 ? 50 + c.from : 34;
    else if (c.kind === 'passive') s = (c.from > 0 ? 36 : 28) + (c.hint ? 15 : 0) + c.from;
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
    if (sim.tick % 4 === 0) botInput(sim, input);
    sim.step(dt, input);
    sim.events.length = 0;
    if (onStep) onStep(sim);
  }
  return { phase: sim.phase, time: sim.time, level: sim.hero.level, firstLevelAt: levelTimes[0] ?? -1, levelTimes };
}

/** For a mode about one strong foe: deepens two or three powers first, then the passives that serve them. */
export const bossPolicy: CardPolicy = (cards, sim) => {
  const owned = sim.hero.skills.length;
  let best = 0;
  let bs = -1;
  cards.forEach((c, i) => {
    let s = 0;
    if (c.kind === 'evolve') s = 100;
    else if (c.kind === 'skill') s = c.from > 0 ? 60 + c.from : owned < 3 ? 62 : 40;
    else if (c.kind === 'passive') s = PASSIVES[c.id as PassiveId]?.evoFor && sim.skill(PASSIVES[c.id as PassiveId].evoFor!) ? (c.from > 0 ? 46 : 63) : c.from > 0 ? 44 : 42;
    if (s > bs) {
      bs = s;
      best = i;
    }
  });
  return best;
};

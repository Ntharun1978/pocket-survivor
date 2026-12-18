// Deterministic Mode 1 traces. The same function records the v1.0.0 baseline
// (tests/fixtures/mode1-baseline.json, written once from the untouched v1
// source) and replays it after every engine change. Platform: Node (vitest).
import { greedyPolicy, runBot } from '../../src/sim/bot';
import { Sim } from '../../src/sim/sim';
import type { Input } from '../../src/sim/types';

export interface Trace {
  name: string;
  phase: string;
  time: number;
  ticks: number;
  level: number;
  /** Survival clock at every level-up. */
  levelTimes: number[];
  kills: number;
  eliteKills: number;
  gems: number;
  bolts: number;
  lamps: number;
  damageBy: Record<string, number>;
  damageTotal: number;
  damageTaken: number;
  /** Clock when Noctua arrived, entered each phase, and fell (-1 = never). */
  boss: { arrive: number; p1: number; p2: number; p3: number; down: number };
  build: string;
  /** Hero position, health and field counts once a minute: catches drift long before the totals do. */
  marks: string[];
}

interface Probe {
  marks: string[];
  boss: Trace['boss'];
  nextMark: number;
}

function probe(): Probe {
  return { marks: [], boss: { arrive: -1, p1: -1, p2: -1, p3: -1, down: -1 }, nextMark: 30 };
}

function watch(sim: Sim, p: Probe): void {
  if (p.boss.arrive < 0 && sim.boss) p.boss.arrive = sim.time;
  if (sim.bossPhase >= 1 && p.boss.p1 < 0) p.boss.p1 = sim.time;
  if (sim.bossPhase >= 2 && p.boss.p2 < 0) p.boss.p2 = sim.time;
  if (sim.bossPhase >= 3 && p.boss.p3 < 0) p.boss.p3 = sim.time;
  if (sim.stats.bossDefeated && p.boss.down < 0) p.boss.down = sim.time;
  if (sim.time >= p.nextMark) {
    const h = sim.hero;
    p.marks.push(`${p.nextMark}|${h.x}|${h.y}|${h.hp}|${h.level}|${sim.enemies.length}|${sim.gems.length}|${sim.stats.kills}`);
    p.nextMark += 30;
  }
}

function finish(name: string, sim: Sim, p: Probe, levelTimes: number[]): Trace {
  const s = sim.summary();
  let total = 0;
  for (const v of Object.values(s.damageBy)) total += v ?? 0;
  return {
    name,
    phase: sim.phase,
    time: sim.time,
    ticks: sim.tick,
    level: sim.hero.level,
    levelTimes,
    kills: s.kills,
    eliteKills: s.eliteKills,
    gems: s.gems,
    bolts: s.bolts,
    lamps: s.lamps,
    damageBy: s.damageBy as Record<string, number>,
    damageTotal: total,
    damageTaken: sim.stats.damageTaken,
    boss: p.boss,
    build: s.skills.map((k) => k.id + k.tier + (k.evolved ? '*' : '')).join(' ') + ' | ' + s.passives.map((k) => k.id + k.lv).join(' '),
    marks: p.marks,
  };
}

/** A whole night played by the automated player. */
export function botTrace(starter: string, seed: number): Trace {
  const sim = new Sim({ seed });
  sim.chooseStarter(starter as never);
  const p = probe();
  const r = runBot(sim, 1500, greedyPolicy, (s) => watch(s, p));
  return finish(`bot:${starter}:${seed}`, sim, p, r.levelTimes);
}

/** A night steered by a fixed formula instead of the bot, so a change to the bot cannot hide a change to the game. */
export function scriptedTrace(starter: string, seed: number, seconds: number): Trace {
  const sim = new Sim({ seed });
  sim.chooseStarter(starter as never);
  const p = probe();
  const input: Input = { mx: 0, my: 0 };
  const levelTimes: number[] = [];
  const dt = 1 / 60;
  let guard = 0;
  while (sim.time < seconds && guard++ < seconds * 240) {
    if (sim.phase === 'levelup') {
      levelTimes.push(sim.time);
      sim.chooseCard(sim.tick % 3);
      continue;
    }
    if (sim.phase !== 'playing') break;
    // a slow rosette around the middle of the clearing
    const a = sim.time * 0.9;
    const k = 0.55 + 0.45 * Math.sin(sim.time * 0.23);
    input.mx = Math.cos(a) * k;
    input.my = Math.sin(a * 1.31) * k;
    sim.hero.hp = sim.hero.maxHp; // this trace is about the world, not about surviving it
    sim.step(dt, input);
    sim.events.length = 0;
    watch(sim, p);
  }
  return finish(`scripted:${starter}:${seed}`, sim, p, levelTimes);
}

export const BASELINE_RUNS: [kind: 'bot' | 'scripted', starter: string, seed: number][] = [
  ['bot', 'storm', 1],
  ['bot', 'storm', 7],
  ['bot', 'moths', 2],
  ['bot', 'moths', 5],
  ['bot', 'wick', 3],
  ['bot', 'wick', 11],
  ['scripted', 'storm', 21],
  ['scripted', 'moths', 22],
  ['scripted', 'wick', 23],
];

export function runBaseline(): Trace[] {
  return BASELINE_RUNS.map(([kind, starter, seed]) => (kind === 'bot' ? botTrace(starter, seed) : scriptedTrace(starter, seed, 660)));
}

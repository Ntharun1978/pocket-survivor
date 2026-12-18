// Deterministic Mode 2 (the Rimepass) traces. The same function records the v2.0.0 baseline
// (tests/fixtures/mode2-baseline.json, written once from the untouched v2.0.0 source,
// branch release/v2.0.0) and replays it after every engine change. Platform: Node (vitest).
import { greedyPolicy, runBot } from '../../src/sim/bot';
import { Sim } from '../../src/sim/sim';
import type { Input } from '../../src/sim/types';
import { rs } from '../../src/modes/rimepass/state';

export interface Trace2 {
  name: string;
  phase: string;
  time: number;
  ticks: number;
  level: number;
  /** Climb clock at every card choice (level-ups and Waystone gifts). */
  levelTimes: number[];
  kills: number;
  eliteKills: number;
  midBosses: number;
  gems: number;
  damageBy: Record<string, number>;
  damageTotal: number;
  damageTaken: number;
  takenBy: Record<string, number>;
  /** The mode's own summary: height, heat low, coal, stolen, thawed, gifts, stations, fights. */
  extra: Record<string, unknown>;
  /** The wain at the end: height, heat, ring, why it stands. */
  wain: string;
  /** Gatekeepers and the Coil: `time|kind|arrive`, `|phase N` (fight phase), `|brain phase N`, every attack begun, `|gone`, and the boss kill. */
  bosses: string[];
  /** `time|leg N` / `time|stations N`: when the climb passed each stretch and station. */
  legs: string[];
  build: string;
  /** Hero, wain and field every 30 s of climb: catches drift long before the totals do. */
  marks: string[];
}

interface Probe {
  marks: string[];
  bosses: string[];
  legs: string[];
  bossId: number;
  bossKind: string;
  phase: number;
  brainPhase: number;
  logged: number;
  leg: number;
  stations: number;
  downAt: number;
  nextMark: number;
}

function probe(): Probe {
  return { marks: [], bosses: [], legs: [], bossId: -1, bossKind: '', phase: 0, brainPhase: 0, logged: 0, leg: 0, stations: 0, downAt: -1, nextMark: 30 };
}

function watch(sim: Sim, p: Probe): void {
  const st = rs(sim);
  const b = sim.boss;
  if (b && b.id !== p.bossId) {
    p.bossId = b.id;
    p.bossKind = b.kind;
    p.phase = 0;
    p.brainPhase = 0;
    p.logged = 0;
    p.bosses.push(`${sim.time}|${b.kind}|arrive`);
  }
  const brain = b ? st.brains.get(b.id) : undefined;
  if (b && brain) {
    if (brain.phase !== p.brainPhase) {
      p.brainPhase = brain.phase;
      p.bosses.push(`${sim.time}|${b.kind}|brain phase ${brain.phase}`);
    }
    while (p.logged < brain.log.length) p.bosses.push(`${sim.time}|${b.kind}|${brain.log[p.logged++]}`);
  }
  if (b && sim.bossPhase !== p.phase) {
    p.phase = sim.bossPhase;
    p.bosses.push(`${sim.time}|${b.kind}|phase ${sim.bossPhase}`);
  }
  if (!b && p.bossId >= 0 && p.bossKind) {
    p.bosses.push(`${sim.time}|${p.bossKind}|gone ${st.fightDone}`);
    p.bossKind = '';
    p.phase = 0;
  }
  if (sim.stats.bossDefeated && p.downAt < 0) {
    p.downAt = sim.time;
    p.bosses.push(`${sim.time}|defeated`);
  }
  if (st.leg !== p.leg) {
    p.leg = st.leg;
    p.legs.push(`${sim.time}|leg ${st.leg}`);
  }
  if (st.stationsDone !== p.stations) {
    p.stations = st.stationsDone;
    p.legs.push(`${sim.time}|stations ${st.stationsDone}`);
  }
  if (sim.time >= p.nextMark) {
    const h = sim.hero;
    const w = st.wain;
    p.marks.push(
      `${p.nextMark}|${h.x}|${h.y}|${h.hp}|${h.level}|${sim.enemies.length}|${sim.gems.length}|${sim.stats.kills}` +
        `|${w.x}|${w.y}|${w.u}|${w.heat}|${w.ring}|${w.halt}|${st.rime}|${st.rimeStage}|${st.leg}|${st.fight}|${st.caches.filter((c) => c.open).length}`,
    );
    p.nextMark += 30;
  }
}

function finish(name: string, sim: Sim, p: Probe, levelTimes: number[]): Trace2 {
  const s = sim.summary();
  const w = rs(sim).wain;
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
    midBosses: s.midBosses,
    gems: s.gems,
    damageBy: s.damageBy as Record<string, number>,
    damageTotal: total,
    damageTaken: sim.stats.damageTaken,
    takenBy: s.takenBy as Record<string, number>,
    extra: s.extra as Record<string, unknown>,
    wain: `${w.x}|${w.y}|${w.u}|${w.heat}|${w.ring}|${w.halt}|${w.moving}`,
    bosses: p.bosses,
    legs: p.legs,
    build: s.skills.map((k) => k.id + k.tier + (k.evolved ? '*' : '')).join(' ') + ' | ' + s.passives.map((k) => k.id + k.lv).join(' '),
    marks: p.marks,
  };
}

/** A climb played by the automated player, until it ends or `seconds` of climb have passed. */
export function botTrace(starter: string, seed: number, seconds: number): Trace2 {
  const sim = new Sim({ seed, mode: 'rimepass' });
  sim.chooseStarter(starter as never);
  const p = probe();
  const r = runBot(sim, seconds, greedyPolicy, (s) => watch(s, p));
  return finish(`bot:${starter}:${seed}:${seconds}`, sim, p, r.levelTimes);
}

/**
 * A climb steered by a fixed formula instead of the bot, so a change to the bot cannot hide a
 * change to the game: Wick circles a point just ahead of the wain on a slow rosette.
 */
export function scriptedTrace(starter: string, seed: number, seconds: number): Trace2 {
  const sim = new Sim({ seed, mode: 'rimepass' });
  sim.chooseStarter(starter as never);
  const p = probe();
  const input: Input = { mx: 0, my: 0 };
  const levelTimes: number[] = [];
  const dt = 1 / 60;
  let guard = 0;
  while (sim.time < seconds && guard++ < seconds * 240) {
    if (sim.phase === 'levelup') {
      levelTimes.push(sim.time);
      sim.chooseCard(sim.tick % Math.max(1, sim.cards.length));
      continue;
    }
    if (sim.phase !== 'playing') break;
    const w = rs(sim).wain;
    const a = sim.time * 0.9;
    const k = 0.55 + 0.45 * Math.sin(sim.time * 0.23);
    const tx = w.x + Math.cos(a) * w.ring * 0.6 * k;
    const ty = w.y - 40 + Math.sin(a * 1.31) * w.ring * 0.6 * k;
    const dx = tx - sim.hero.x;
    const dy = ty - sim.hero.y;
    const d = Math.hypot(dx, dy);
    const m = d > 1e-9 ? Math.min(1, d / 40) / d : 0;
    input.mx = dx * m;
    input.my = dy * m;
    sim.hero.hp = sim.hero.maxHp; // this trace is about the world, not about surviving it
    sim.step(dt, input);
    sim.events.length = 0;
    watch(sim, p);
  }
  return finish(`scripted:${starter}:${seed}:${seconds}`, sim, p, levelTimes);
}

export const BASELINE2_RUNS: [kind: 'bot' | 'scripted', starter: string, seed: number, seconds: number][] = [
  ['bot', 'emberleash', 1, 1500],
  ['bot', 'emberleash', 6, 1500],
  ['bot', 'rimepick', 2, 1500],
  ['bot', 'rimepick', 7, 1500],
  ['bot', 'thawburst', 4, 1500],
  ['bot', 'thawburst', 9, 1500],
  ['scripted', 'emberleash', 21, 1200],
  ['scripted', 'rimepick', 22, 1200],
  ['scripted', 'thawburst', 23, 1200],
];

export function runOne([kind, starter, seed, seconds]: (typeof BASELINE2_RUNS)[number]): Trace2 {
  return kind === 'bot' ? botTrace(starter, seed, seconds) : scriptedTrace(starter, seed, seconds);
}

export function runBaseline2(): Trace2[] {
  return BASELINE2_RUNS.map(runOne);
}

// The Ten Wards: what is remembered between launches. Everything lives in
// the mode's own `extra` record (save.ts keeps it as an opaque, size-capped
// JSON object); this file is the only place that reads or writes it.
import type { ModeSave } from '../../save';
import type { Sim } from '../../sim/sim';
import type { Hero, RunStats, Wisp } from '../../sim/types';
import type { PowerState } from './state';
import { LEVEL_COUNT } from './data';
import { br, type FightLog } from './state';

export interface BossRecord {
  attempts: number;
  victories: number;
  /** Fastest victory, seconds (0 = none yet). */
  bestTime: number;
  /** Beaten at least once without being hit. */
  hitless: boolean;
}

/** A run saved at an intermission: enough to carry on exactly where it stopped. */
export interface Checkpoint {
  v: 1;
  seed: number;
  rng: number;
  time: number;
  tick: number;
  kindle: number;
  hero: Hero;
  wisps: Wisp[];
  stats: RunStats;
  /** Level ids of the run, in order. */
  order: string[];
  startLevel: number;
  full: boolean;
  /** Index in `order` of the next fight. */
  next: number;
  trophies: string[];
  fights: FightLog[];
  folded: number;
  met: string[];
  p: PowerState;
  arenaR: number;
}

export interface BrRecord {
  bosses: Record<string, BossRecord>;
  /** Furthest level number reached in a full run. */
  furthest: number;
  /** Fastest full clear, seconds (0 = none yet). */
  fastestClear: number;
  /** Bosses defeated, all-time (every kind of run). */
  defeated: number;
  /** Bosses met at least once (their portraits show on the level select). */
  met: string[];
  full: { runs: number; clears: number };
  /** Level-select attempts are kept apart from full runs. */
  select: { runs: number; clears: number };
  /** The run saved at the last intermission, if one is waiting. */
  checkpoint: Checkpoint | null;
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

function cleanBoss(v: unknown): BossRecord {
  const p = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return { attempts: num(p.attempts), victories: num(p.victories), bestTime: num(p.bestTime), hitless: p.hitless === true };
}

function cleanPair(v: unknown): { runs: number; clears: number } {
  const p = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return { runs: num(p.runs), clears: num(p.clears) };
}

/** Only a checkpoint whose shape is whole is kept; anything else is dropped (the run is lost, never the save). */
export function validCheckpoint(v: unknown): Checkpoint | null {
  if (!v || typeof v !== 'object') return null;
  const c = v as Partial<Checkpoint>;
  const h = c.hero as Partial<Hero> | undefined;
  if (c.v !== 1 || typeof c.seed !== 'number' || typeof c.rng !== 'number' || typeof c.time !== 'number' || typeof c.next !== 'number') return null;
  if (!h || typeof h !== 'object' || !Array.isArray(h.skills) || h.skills.length === 0 || typeof h.hp !== 'number' || !(h.hp > 0) || typeof h.level !== 'number') return null;
  if (!h.passives || typeof h.passives !== 'object') return null;
  for (const s of h.skills) if (!s || typeof s.id !== 'string' || typeof s.tier !== 'number') return null;
  if (!Array.isArray(c.order) || !c.order.every((x) => typeof x === 'string') || c.next < 0 || c.next >= c.order.length) return null;
  if (!Array.isArray(c.trophies) || !Array.isArray(c.fights) || !c.stats || typeof c.stats !== 'object' || !c.p || typeof c.p !== 'object') return null;
  return c as Checkpoint;
}

/** Reads (and repairs in place) the mode's record from its save. */
export function brRecord(m: ModeSave): BrRecord {
  const x = (m.extra ?? {}) as Record<string, unknown>;
  const bosses: Record<string, BossRecord> = {};
  if (x.bosses && typeof x.bosses === 'object') for (const [k, v] of Object.entries(x.bosses as Record<string, unknown>)) bosses[k] = cleanBoss(v);
  const rec: BrRecord = {
    bosses,
    furthest: num(x.furthest),
    fastestClear: num(x.fastestClear),
    defeated: num(x.defeated),
    met: Array.isArray(x.met) ? (x.met as unknown[]).filter((s): s is string => typeof s === 'string').slice(0, 32) : [],
    full: cleanPair(x.full),
    select: cleanPair(x.select),
    checkpoint: validCheckpoint(x.checkpoint),
  };
  m.extra = rec as unknown as Record<string, unknown>;
  return rec;
}

/** Folds the fights not yet recorded (and every boss met) into the record. */
export function foldFights(rec: BrRecord, sim: Sim): void {
  const st = br(sim);
  for (let i = st.folded; i < st.fights.length; i++) {
    const f = st.fights[i];
    const b = rec.bosses[f.id] ?? (rec.bosses[f.id] = { attempts: 0, victories: 0, bestTime: 0, hitless: false });
    b.attempts++;
    if (f.won) {
      b.victories++;
      rec.defeated++;
      if (b.bestTime === 0 || f.time < b.bestTime) b.bestTime = f.time;
      if (f.hitless) b.hitless = true;
    }
    if (st.full) rec.furthest = Math.max(rec.furthest, f.level);
  }
  st.folded = st.fights.length;
  for (const id of st.met) if (!rec.met.includes(id)) rec.met.push(id);
}

/** The run as it stands at an intermission. */
export function makeCheckpoint(sim: Sim): Checkpoint {
  const st = br(sim);
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  return {
    v: 1,
    seed: sim.seed,
    rng: sim.rng.state,
    time: sim.time,
    tick: sim.tick,
    kindle: sim.kindle,
    hero: clone(sim.hero),
    wisps: clone(sim.wisps),
    stats: clone(sim.stats),
    order: st.order.map((l) => l.id),
    startLevel: st.startLevel,
    full: st.full,
    next: st.idx + 1,
    trophies: st.trophies.slice(),
    fights: clone(st.fights),
    folded: st.folded,
    met: st.met.slice(),
    p: { ...st.p },
    arenaR: st.arenaR,
  };
}

/** Writes the checkpoint (and the fights so far) into the record. */
export function storeCheckpoint(m: ModeSave, sim: Sim): BrRecord {
  const rec = brRecord(m);
  foldFights(rec, sim);
  rec.checkpoint = makeCheckpoint(sim);
  // the folded count inside the checkpoint must match what is now on record
  rec.checkpoint.folded = br(sim).folded;
  return rec;
}

/**
 * A run has ended. Folds it into the record, clears the saved run, and says
 * whether the shared records (runs, victories, best times) should count it:
 * only full runs do.
 */
export function foldRun(m: ModeSave, sim: Sim): boolean {
  const st = br(sim);
  const rec = brRecord(m);
  foldFights(rec, sim);
  rec.checkpoint = null;
  const won = sim.phase === 'victory';
  const pair = st.full ? rec.full : rec.select;
  pair.runs++;
  // a build that ends before the tenth ward cannot give a full clear (or its time)
  const whole = st.order.length === LEVEL_COUNT;
  if (won && whole) {
    pair.clears++;
    if (st.full && (rec.fastestClear === 0 || sim.time < rec.fastestClear)) rec.fastestClear = sim.time;
  }
  return st.full && (!won || whole);
}

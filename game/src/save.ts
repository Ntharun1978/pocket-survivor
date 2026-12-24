import { DIFFICULTIES, difficultyId } from './sim/difficulty';
import type { RunSummary } from './sim/sim';
import type { SkillId } from './sim/types';

/** Everything the game remembers between launches (localStorage, on-device only). */
export interface Settings {
  music: number; // 0..1
  sfx: number; // 0..1
  shake: boolean;
  reducedFlashes: boolean;
  reducedEffects: boolean;
  showFps: boolean;
  haptics: boolean;
}

/** What a mode remembers about one difficulty level. */
export interface LevelSave {
  runs: number;
  victories: number;
  bestTime: number;
  bestLevel: number;
  bestKills: number;
  fastestWin: number; // seconds, 0 = none yet
}

/** One mode's records. Every mode has its own; nothing here is shared between modes. */
export interface ModeSave {
  runs: number;
  victories: number;
  bestTime: number; // longest survival, seconds
  bestLevel: number;
  bestKills: number;
  fastestWin: number; // seconds, 0 = none yet
  eliteKills: number; // all-time
  midBosses: number; // mid-bosses defeated, all-time
  finalBosses: number; // final bosses defeated, all-time
  /** Evolutions found in this mode (shown in its journal). */
  evolutions: SkillId[];
  /** Signature interactions triggered at least once. */
  secrets: string[];
  starterWins: Record<SkillId, number>;
  /** Earned achievement ids. */
  achievements: string[];
  /** Abilities unlocked for this mode's future runs. */
  unlocks: string[];
  /** The first-run coach has been seen. */
  coachDone: boolean;
  last?: { time: number; level: number; kills: number; victory: boolean; starter: SkillId | null };
  /**
   * The mode's own records, owned and validated by that mode (Boss Rush keeps
   * its per-boss records and its saved run here). Any JSON object up to
   * EXTRA_MAX characters; absent for modes that have none.
   */
  extra?: Record<string, unknown>;
  /** The difficulty level chosen on this mode's card (since v2.1.0). */
  difficulty: number;
  /**
   * Records per difficulty level, indexed by level id (since v2.1.0). The fields above stay
   * the mode's totals and bests over every level; everything played before v2.1.0 was Normal.
   */
  levels: LevelSave[];
}

/** Largest mode-owned record kept (characters of JSON). */
export const EXTRA_MAX = 64 * 1024;

export interface SaveData {
  v: 2;
  settings: Settings;
  /** The mode card the menu opens on. */
  lastMode: string;
  modes: Record<string, ModeSave>;
}

/** v1.0.0 kept one flat record for its single mode under this key. It is read once and never changed. */
export const KEY_V1 = 'wickwarden.save.v1';
export const KEY = 'wickwarden.save.v2';
/** The mode that v1.0.0 data belongs to. */
export const V1_MODE = 'gloamfen';

export function defaultSettings(): Settings {
  return { music: 0.6, sfx: 0.8, shake: true, reducedFlashes: false, reducedEffects: false, showFps: false, haptics: true };
}

export function defaultLevelSave(): LevelSave {
  return { runs: 0, victories: 0, bestTime: 0, bestLevel: 0, bestKills: 0, fastestWin: 0 };
}

export function defaultModeSave(): ModeSave {
  return {
    runs: 0,
    victories: 0,
    bestTime: 0,
    bestLevel: 0,
    bestKills: 0,
    fastestWin: 0,
    eliteKills: 0,
    midBosses: 0,
    finalBosses: 0,
    evolutions: [],
    secrets: [],
    starterWins: {},
    achievements: [],
    unlocks: [],
    coachDone: false,
    difficulty: 0,
    levels: DIFFICULTIES.map(defaultLevelSave),
  };
}

export function defaultSave(): SaveData {
  return { v: 2, settings: defaultSettings(), lastMode: V1_MODE, modes: {} };
}

/** A mode's record, created empty the first time it is asked for. */
export function modeSave(s: SaveData, id: string): ModeSave {
  let m = s.modes[id];
  if (!m) {
    m = defaultModeSave();
    s.modes[id] = m;
  }
  return m;
}

const LEVEL_NUMS = ['runs', 'victories', 'bestTime', 'bestLevel', 'bestKills', 'fastestWin'] as const;
const NUMS = ['runs', 'victories', 'bestTime', 'bestLevel', 'bestKills', 'fastestWin', 'eliteKills', 'midBosses', 'finalBosses'] as const;

function clamp01(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.7;
}

function strings(v: unknown, max = 64): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, max) : [];
}

function cleanSettings(v: unknown): Settings {
  const d = defaultSettings();
  if (!v || typeof v !== 'object') return d;
  const p = v as Record<string, unknown>;
  const out: Settings = { ...d };
  for (const k of ['shake', 'reducedFlashes', 'reducedEffects', 'showFps', 'haptics'] as const) {
    if (typeof p[k] === 'boolean') out[k] = p[k] as boolean;
  }
  if ('music' in p) out.music = clamp01(p.music);
  if ('sfx' in p) out.sfx = clamp01(p.sfx);
  return out;
}

/** A mode-owned record: a plain JSON object no larger than EXTRA_MAX, or nothing. */
function cleanExtra(v: unknown): Record<string, unknown> | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  try {
    const raw = JSON.stringify(v);
    if (!raw || raw.length > EXTRA_MAX) return undefined;
    const out = JSON.parse(raw) as unknown;
    return out && typeof out === 'object' && !Array.isArray(out) ? (out as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** Field-by-field repair, so an older or damaged record can never break boot. */
function cleanMode(v: unknown): ModeSave {
  const d = defaultModeSave();
  if (!v || typeof v !== 'object') return d;
  const p = v as Record<string, unknown>;
  for (const k of NUMS) {
    const n = p[k];
    if (typeof n === 'number' && Number.isFinite(n) && n >= 0) d[k] = n;
  }
  d.evolutions = strings(p.evolutions);
  d.secrets = strings(p.secrets);
  d.achievements = strings(p.achievements, 256);
  d.unlocks = strings(p.unlocks);
  d.coachDone = p.coachDone === true;
  if (p.starterWins && typeof p.starterWins === 'object') {
    for (const [k, n] of Object.entries(p.starterWins as Record<string, unknown>)) {
      if (typeof n === 'number' && Number.isFinite(n) && n > 0) d.starterWins[k] = n;
    }
  }
  const extra = cleanExtra(p.extra);
  if (extra) d.extra = extra;
  const last = p.last as ModeSave['last'] | undefined;
  if (last && typeof last === 'object' && typeof last.time === 'number' && typeof last.level === 'number') {
    d.last = { time: last.time, level: last.level, kills: Number(last.kills) || 0, victory: last.victory === true, starter: typeof last.starter === 'string' ? last.starter : null };
  }
  d.difficulty = difficultyId(p.difficulty);
  if (Array.isArray(p.levels)) {
    for (let i = 0; i < d.levels.length; i++) {
      const lv = p.levels[i] as Record<string, unknown> | undefined;
      if (!lv || typeof lv !== 'object') continue;
      for (const k of LEVEL_NUMS) {
        const n = lv[k];
        if (typeof n === 'number' && Number.isFinite(n) && n >= 0) d.levels[i][k] = n;
      }
    }
  } else {
    // a record from before difficulty levels: every run in it was played on Normal
    for (const k of LEVEL_NUMS) d.levels[0][k] = d[k];
  }
  return d;
}

/**
 * v1.0.0 -> v2: the flat v1 record becomes the Gloamfen's record. Everything
 * v1 tracked is kept: settings, runs, victories, records, fastest dawn,
 * evolutions, secrets, wins per starter, the last night, the tutorial flag,
 * and the Second Thoughts boon (v1 granted it for any victory).
 */
export function migrateV1(p: unknown): SaveData {
  const out = defaultSave();
  if (!p || typeof p !== 'object') return out;
  const v1 = p as Record<string, unknown>;
  out.settings = cleanSettings(v1.settings);
  const m = cleanMode(v1); // same field names for everything v1 had
  m.coachDone = v1.tutorialDone === true;
  m.finalBosses = m.victories; // a v1 victory was always Noctua's fall
  if (m.victories > 0) m.unlocks = ['second_thoughts'];
  // nothing was ever saved without a run or the tutorial; an all-empty record stays out of the way
  out.modes[V1_MODE] = m;
  return out;
}

function parse(raw: string | null): unknown {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as unknown;
    return p && typeof p === 'object' ? p : null;
  } catch {
    return null;
  }
}

/** How the save was obtained this launch (shown nowhere; used by tests and the log). */
export let lastLoad: 'fresh' | 'v2' | 'migrated-v1' = 'fresh';

export function loadSave(): SaveData {
  try {
    const p = parse(localStorage.getItem(KEY)) as Partial<SaveData> | null;
    if (p && p.v === 2) {
      const out = defaultSave();
      out.settings = cleanSettings(p.settings);
      out.lastMode = typeof p.lastMode === 'string' ? p.lastMode : V1_MODE;
      if (p.modes && typeof p.modes === 'object') {
        for (const [id, m] of Object.entries(p.modes)) out.modes[id] = cleanMode(m);
      }
      lastLoad = 'v2';
      return out;
    }
    // No (readable) v2 save: this is a first launch after updating from v1.0.0, a fresh
    // install, or a damaged v2 file. The v1 record is never deleted, so it is the fallback.
    const v1 = parse(localStorage.getItem(KEY_V1));
    if (v1) {
      const out = migrateV1(v1);
      lastLoad = 'migrated-v1';
      storeSave(out);
      return out;
    }
  } catch {
    /* storage unavailable: play with defaults */
  }
  lastLoad = 'fresh';
  return defaultSave();
}

export function storeSave(s: SaveData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    return true;
  } catch {
    return false; // storage full / unavailable: the game still runs
  }
}

export interface RunRecord {
  /** The three bests are judged against the record of the level that was played. */
  newBestTime: boolean;
  newBestLevel: boolean;
  newBestKills: boolean;
  fastestWin: boolean;
  firstVictory: boolean;
  /** First victory on this difficulty level (and not the first of all). */
  firstVictoryAtLevel: boolean;
  newEvolutions: SkillId[];
  newSecrets: string[];
  newAchievements: string[];
  newUnlocks: string[];
}

export interface RunRules {
  /** Signature interactions this run triggered. */
  secrets: string[];
  /** Achievement ids earned now (tested by the mode against the updated record and this run). */
  achievements: (m: ModeSave) => string[];
  /** Unlock granted by a first victory ('' = none). */
  unlockOnVictory: string;
}

/** Folds a finished run into its mode's record and reports what was new. */
export function recordRun(s: SaveData, r: RunSummary, rules: RunRules): RunRecord {
  const m = modeSave(s, r.mode);
  const lv = m.levels[difficultyId(r.difficulty)];
  const rec: RunRecord = {
    newBestTime: r.time > lv.bestTime + 0.5 && lv.runs > 0,
    newBestLevel: r.level > lv.bestLevel && lv.runs > 0,
    newBestKills: r.kills > lv.bestKills && lv.runs > 0,
    fastestWin: false,
    firstVictory: false,
    firstVictoryAtLevel: false,
    newEvolutions: [],
    newSecrets: [],
    newAchievements: [],
    newUnlocks: [],
  };
  lv.runs++;
  lv.bestTime = Math.max(lv.bestTime, r.time);
  lv.bestLevel = Math.max(lv.bestLevel, r.level);
  lv.bestKills = Math.max(lv.bestKills, r.kills);
  m.runs++;
  m.bestTime = Math.max(m.bestTime, r.time);
  m.bestLevel = Math.max(m.bestLevel, r.level);
  m.bestKills = Math.max(m.bestKills, r.kills);
  m.eliteKills += r.eliteKills;
  m.midBosses += r.midBosses;
  if (r.bossDefeated) m.finalBosses++;
  if (r.victory) {
    rec.firstVictory = m.victories === 0;
    rec.firstVictoryAtLevel = lv.victories === 0 && m.victories > 0;
    m.victories++;
    lv.victories++;
    if (lv.fastestWin === 0 || r.time < lv.fastestWin) {
      rec.fastestWin = lv.fastestWin !== 0;
      lv.fastestWin = r.time;
    }
    if (m.fastestWin === 0 || r.time < m.fastestWin) m.fastestWin = r.time;
    if (r.starter) m.starterWins[r.starter] = (m.starterWins[r.starter] ?? 0) + 1;
    if (rules.unlockOnVictory && !m.unlocks.includes(rules.unlockOnVictory)) {
      m.unlocks.push(rules.unlockOnVictory);
      rec.newUnlocks.push(rules.unlockOnVictory);
    }
  }
  for (const e of r.evolutions) {
    if (!m.evolutions.includes(e)) {
      m.evolutions.push(e);
      rec.newEvolutions.push(e);
    }
  }
  for (const k of rules.secrets) {
    if (!m.secrets.includes(k)) {
      m.secrets.push(k);
      rec.newSecrets.push(k);
    }
  }
  for (const a of rules.achievements(m)) {
    if (!m.achievements.includes(a)) {
      m.achievements.push(a);
      rec.newAchievements.push(a);
    }
  }
  m.last = { time: r.time, level: r.level, kills: r.kills, victory: r.victory, starter: r.starter };
  s.lastMode = r.mode;
  storeSave(s);
  return rec;
}

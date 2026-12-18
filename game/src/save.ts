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

export interface SaveData {
  v: 1;
  settings: Settings;
  tutorialDone: boolean;
  runs: number;
  victories: number;
  bestTime: number; // longest survival, seconds
  bestLevel: number;
  bestKills: number;
  fastestWin: number; // seconds, 0 = none yet
  /** Evolutions the player has found (shown in the Grimoire). */
  evolutions: SkillId[];
  /** Signature interactions the player has triggered at least once. */
  secrets: string[];
  starterWins: Partial<Record<SkillId, number>>;
  last?: { time: number; level: number; kills: number; victory: boolean; starter: SkillId | null };
}

const KEY = 'wickwarden.save.v1';

export function defaultSave(): SaveData {
  return {
    v: 1,
    settings: { music: 0.6, sfx: 0.8, shake: true, reducedFlashes: false, reducedEffects: false, showFps: false, haptics: true },
    tutorialDone: false,
    runs: 0,
    victories: 0,
    bestTime: 0,
    bestLevel: 0,
    bestKills: 0,
    fastestWin: 0,
    evolutions: [],
    secrets: [],
    starterWins: {},
  };
}

export function loadSave(): SaveData {
  const d = defaultSave();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const p = JSON.parse(raw) as Partial<SaveData>;
    if (!p || typeof p !== 'object') return d;
    // merge field by field so an older or damaged save can never break boot
    const out: SaveData = { ...d, ...p, v: 1, settings: { ...d.settings, ...(p.settings ?? {}) } };
    out.evolutions = Array.isArray(p.evolutions) ? p.evolutions.slice(0, 16) : [];
    out.secrets = Array.isArray(p.secrets) ? p.secrets.slice(0, 16) : [];
    out.starterWins = p.starterWins && typeof p.starterWins === 'object' ? p.starterWins : {};
    for (const k of ['runs', 'victories', 'bestTime', 'bestLevel', 'bestKills', 'fastestWin'] as const) {
      if (typeof out[k] !== 'number' || !Number.isFinite(out[k])) out[k] = 0;
    }
    out.settings.music = clamp01(out.settings.music);
    out.settings.sfx = clamp01(out.settings.sfx);
    return out;
  } catch {
    return d;
  }
}

function clamp01(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.7;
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
  newBestTime: boolean;
  newBestLevel: boolean;
  newBestKills: boolean;
  fastestWin: boolean;
  firstVictory: boolean;
  newEvolutions: SkillId[];
  newSecrets: string[];
}

/** Folds a finished run into the save and reports what was new. */
export function recordRun(s: SaveData, r: RunSummary): RunRecord {
  const rec: RunRecord = {
    newBestTime: r.time > s.bestTime + 0.5 && s.runs > 0,
    newBestLevel: r.level > s.bestLevel && s.runs > 0,
    newBestKills: r.kills > s.bestKills && s.runs > 0,
    fastestWin: false,
    firstVictory: false,
    newEvolutions: [],
    newSecrets: [],
  };
  s.runs++;
  s.bestTime = Math.max(s.bestTime, r.time);
  s.bestLevel = Math.max(s.bestLevel, r.level);
  s.bestKills = Math.max(s.bestKills, r.kills);
  if (r.victory) {
    rec.firstVictory = s.victories === 0;
    s.victories++;
    if (s.fastestWin === 0 || r.time < s.fastestWin) {
      rec.fastestWin = s.fastestWin !== 0;
      s.fastestWin = r.time;
    }
    if (r.starter) s.starterWins[r.starter] = (s.starterWins[r.starter] ?? 0) + 1;
  }
  for (const e of r.evolutions) {
    if (!s.evolutions.includes(e)) {
      s.evolutions.push(e);
      rec.newEvolutions.push(e);
    }
  }
  const secrets: string[] = [];
  if (r.flashfires > 0) secrets.push('flashfire');
  if (r.shatters > 0) secrets.push('shatter');
  for (const k of secrets) {
    if (!s.secrets.includes(k)) {
      s.secrets.push(k);
      rec.newSecrets.push(k);
    }
  }
  s.last = { time: r.time, level: r.level, kills: r.kills, victory: r.victory, starter: r.starter };
  storeSave(s);
  return rec;
}

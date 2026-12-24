// The Ten Wards: per-run state. Plain data wherever it is saved.
import type { Sim } from '../../sim/sim';
import type { BossLevel, LevelCtx } from './contract';
import type { Fight } from './fight';

export type Stage =
  /** Before the starter is chosen. */
  | 'start'
  /** Level select: the quick draft before the first fight. */
  | 'draft'
  | 'fight'
  /** The boss is down; its crystals fly in. */
  | 'spoils'
  /** Intermission: healed, trophy and picks on screen. */
  | 'rest'
  /** Intermission done: waiting for the player to go on (the run is saved here). */
  | 'wait'
  /** The last boss is down. */
  | 'won';

/** One fight's outcome, folded into the per-boss records. */
export interface FightLog {
  id: string;
  level: number;
  won: boolean;
  time: number;
  hitless: boolean;
}

/** Transient numbers of the mode's own powers and trophies (saved with a run). */
export interface PowerState {
  /** Seconds since the hero was last hurt. */
  hitT: number;
  /** Wardbreaker: target id, hit-free stacks, a hit it can shrug off (Dawnward), seconds to the next burst. */
  wardTarget: number;
  wardStacks: number;
  wardGuard: number;
  wardT: number;
  /** Vigil Flame charge 0..1. */
  vigil: number;
  /** Seconds until the hook may stun again. */
  hookStun: number;
  /** Gravebell timer. */
  bellT: number;
  /** Skill casts counted toward Last Hymn. */
  hymn: number;
  /** Ward-Stones taken (each adds maximum health). */
  stones: number;
}

export interface BrState {
  /** The run's levels in order, from the level it began at. */
  order: BossLevel[];
  startLevel: number;
  /** Began at the first level there is (a full run, recorded as such). */
  full: boolean;
  /** Index in `order` of the current (or next) fight. */
  idx: number;
  stage: Stage;
  stageT: number;
  fight: Fight | null;
  /** The level on the field (stays through its intermission; the view and audio follow it). */
  level: BossLevel | null;
  /** That level's context (its arena state stays readable after the boss falls). */
  lastCtx: LevelCtx<any> | null;
  trophies: string[];
  /** Shards already shed this fight, and what one is worth. */
  shed: number;
  shardValue: number;
  /** Hits taken this fight. */
  fightHits: number;
  fights: FightLog[];
  /** Fights already folded into the saved records. */
  folded: number;
  /** Boss ids met this run (for the level-select silhouettes). */
  met: string[];
  /** Level select: picks the player still makes, then upgrades given on top (data.ts draftFor). */
  draftPicks: number;
  draftTotal: number;
  draftHoned: number;
  p: PowerState;
  /** Enemy id -> seconds of brittleness left (Wardbreaker T5). */
  brittle: Map<number, number>;
  /** Hook chains burning on a foe. */
  chains: { id: number; t: number; dps: number; tick: number }[];
  /** Gravebells waiting to ring. */
  bells: { x: number; y: number; t: number }[];
  /** Last Hymn echoes waiting to land. */
  echoes: { t: number; src: string; dmg: number }[];
  /** The last hit each source dealt (Last Hymn echoes it). */
  lastHit: Record<string, number>;
  /** A tug from the hook still to be applied. */
  pullX: number;
  pullY: number;
  pullT: number;
  /** Highest hazard id already seen (Ward-Sense stretches new marks once). */
  hzSeen: number;
  /** Set by the intermission screen: begin the next fight. */
  go: boolean;
  /** The radius of the arena the hero stands in. */
  arenaR: number;
}

export function newPowerState(): PowerState {
  return { hitT: 99, wardTarget: 0, wardStacks: 0, wardGuard: 0, wardT: 0, vigil: 0, hookStun: 0, bellT: 0, hymn: 0, stones: 0 };
}

export function br(sim: Sim): BrState {
  return sim.ms as BrState;
}

/** The trophy is carried this run. */
export function has(sim: Sim, trophy: string): boolean {
  return (sim.ms as BrState).trophies.includes(trophy);
}

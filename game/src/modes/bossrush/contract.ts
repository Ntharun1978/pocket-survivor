/**
 * Boss Rush ("The Ten Wards"): the contract every level module implements.
 *
 * One level = one boss in its own arena. Each level lives in its own folder
 * `levels/lNN_<id>/` and exports a `BossLevel` from `index.ts`. The mode's
 * rules (rules.ts) run the levels in order; the mode's view and audio
 * delegate to the current level's `view` and `audio`. Nothing outside the
 * level folder knows what a boss does.
 *
 * Coordinates: every arena is centred on (0, 0). The hero starts at
 * (0, arenaR * 0.55) (south) unless `heroStart` says otherwise. North is -y.
 */
import type { SpriteDef } from '../../art/atlas';
import type { Song } from '../../audio/music';
import type { Recipe } from '../../audio/sfx';
import type { SfxSpec } from '../../audio/sfx';
import type { BossBrain, BossSpec } from '../../sim/bossfw';
import type { EnemyDef } from '../../sim/mode';
import type { Sim } from '../../sim/sim';
import type { Enemy, Gem, Hazard, SimEvent } from '../../sim/types';
import type { Cull, EnemyArt, ViewCtx } from '../types';

/** What a level's per-fight state is handed every hook. */
export interface LevelCtx<A = unknown> {
  sim: Sim;
  /** The level's own arena state (made by `arena.init`). */
  a: A;
  /** The boss, while it lives. */
  boss: Enemy | null;
  /** The boss brain (phase, log of attacks begun). */
  brain: BossBrain<any> | null;
  /** Seconds since the fight began (intro included). */
  t: number;
}

export interface BossLevel<A = any> {
  /** 1..10 */
  level: number;
  /** Short id, also the folder suffix (e.g. 'mossjaw'). */
  id: string;
  /** The boss's name as shown (e.g. 'Mossjaw'). */
  name: string;
  /** Epithet under the name (e.g. 'the Lantern Toad'). */
  title: string;
  /** Two or three sentences of lore (level-select screen). */
  lore: string;
  /** Name of the arena (e.g. 'The Lily Cistern'). */
  arenaName: string;
  /** The core idea in a few words, for the journal ('Read the shape'). */
  idea: string;
  /** Radius of the round arena the hero may walk in. */
  arenaR: number;
  heroStart?: [number, number];
  /** Fight length the level is tuned for, seconds [min, max], for the intended build at this level. */
  targetTime: [number, number];
  /** The boss's enemy kind and stats (registered into ENEMIES by the mode). Its `hp` is the base health. */
  enemy: EnemyDef;
  /** Helpers the boss summons (registered too). */
  helpers?: EnemyDef[];
  /** The boss as data (sim/bossfw.ts). Should set `rhythm` for every phase. */
  spec: BossSpec<any>;
  /** Phase banners [title, sub] for phase 2, 3, ... (index 0 = phase 2). */
  phaseBanners: [string, string][];
  /** Boss bar: shown name and where phase ticks sit (fractions of health). */
  bar: { name: string; ticks: number[] };
  /**
   * Every distinct attack pattern this boss has, for tests and the design
   * table: attack id (as in `spec.attacks`), name, phases, and the hazard
   * kinds it can create (so the tests can measure their warning times).
   */
  patterns: { id: string; name: string; phases: number[]; hz: number[] }[];
  /** The level's arena rules. */
  arena: {
    init(sim: Sim): A;
    /**
     * Optional: moves the hero (a moving floor, a pull). Return false to let
     * the mode do the ordinary walk + clamp to the arena circle.
     */
    moveHero?(c: LevelCtx<A>, mx: number, my: number, ml: number, dt: number): boolean;
    /** Arena mechanics each tick, after enemies and skills. */
    late?(c: LevelCtx<A>, dt: number): void;
    /** Behaviour of a helper this level summons. Returns contact damage this tick. */
    behaveHelper?(c: LevelCtx<A>, e: Enemy, dt: number, dx: number, dy: number, d: number, frozen: boolean): number;
    /** Adjust damage to the boss or helpers (facing armour, shields). */
    damageMod?(c: LevelCtx<A>, e: Enemy, amount: number, src: string): number;
    onHelperDeath?(c: LevelCtx<A>, e: Enemy): void;
    /** Extra score for the automated players standing at (px, py) soon (positive = good). */
    botScore?(c: LevelCtx<A>, px: number, py: number): number;
    /** Called when the boss falls (before the mode clears the field). */
    onDefeat?(c: LevelCtx<A>): void;
  };
  /** How the level looks. Built when the level starts, destroyed when it ends. */
  view: LevelViewDef<A>;
  /** How the level sounds. */
  audio: LevelAudio;
  /** The trophy this boss grants when defeated (see trophies in rules). */
  trophy: { id: string; name: string; text: string; icon: string };
}

export interface LevelViewDef<A = any> {
  /** Colour behind the arena. */
  background: number;
  /** Sprites baked when the level starts (names must start with the level id + '_'). */
  sprites(): Record<string, SpriteDef>;
  /** Repeating floor tile (a 256x256 canvas is a good size). */
  groundTile(): HTMLCanvasElement;
  /** Light falling off around the hero (512x512 radial alpha canvas). */
  vignette?(): HTMLCanvasElement;
  /** Colours of telegraphed danger on this floor. */
  danger: { fill: number; hot: number };
  heroLight?: { tint: number; scale: number; alpha: number };
  create(ctx: ViewCtx): LevelView<A>;
}

export interface LevelView<A = any> {
  enemyArt: Record<string, EnemyArt>;
  eshotTex?: string;
  reset(sim: Sim): void;
  update(sim: Sim, a: A, dt: number, cull: Cull, low: boolean, time: number): void;
  /** Draws the boss (and any part the level animates itself). Return true when drawn. */
  drawSpecial?(e: Enemy, sim: Sim, a: A, dt: number, time: number): boolean;
  endSpecial?(): void;
  drawHazard?(g: import('pixi.js').Graphics, z: Hazard, p: number, time: number): boolean;
  hazardObject?(z: Hazard, p: number, time: number): { tex: string; x: number; y: number; scale: number; rot: number; alpha: number } | null;
  pickupTex?(g: Gem): string;
  event?(ev: SimEvent, sim: Sim, low: boolean, calm: boolean): boolean;
  /** A place to look at instead of the fight (a defeat scene). Usually null. */
  focus?(sim: Sim): [number, number] | null;
  /** How far the camera may draw back in this arena (share of the ordinary scale; 0.74 when left out). */
  readonly zoomFar?: number;
  /** What the camera keeps in the frame together with Wick (default: the boss). */
  subjects?(sim: Sim): [number, number][];
  destroy(): void;
}

export interface LevelAudio {
  /** Effects registered while the level is loaded (names start with 'br_' + id + '_'). */
  sfx: Record<string, [Recipe, SfxSpec]>;
  /** The level's fight music (name 'br_' + id). */
  songs: Record<string, (seed: number) => Song>;
  /** Which song plays during the fight. */
  music: string;
  /** Sounds for simulation events (hazards landing, mode events). Return true to suppress shared sounds. */
  event?(ev: SimEvent, sim: Sim, play: (name: string, opts?: { pan?: number; gain?: number; pitch?: number }) => void): boolean;
}

/**
 * Hazard kinds: each level owns the range level * 100 .. level * 100 + 99,
 * so warning-time tests and sounds can tell attacks apart. Shared engine
 * kinds (0..99) are never used by Boss Rush levels.
 */
export const hzBase = (level: number): number => level * 100;

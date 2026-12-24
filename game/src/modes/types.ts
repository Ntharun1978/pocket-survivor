import type { Container, Graphics } from 'pixi.js';
import type { AtlasSet, SpriteDef } from '../art/atlas';
import type { Fx } from '../render/fx';
import type { Renderer } from '../render/renderer';
import type { ModeSave } from '../save';
import type { RunSummary, Sim, SimOptions } from '../sim/sim';
import type { Enemy, Gem, Hazard, SimEvent } from '../sim/types';

/**
 * A game mode, complete: rules (registered with the engine by the mode's own
 * rules.ts), the world it draws, the sound it makes, and what the menus say
 * about it. src/modes/index.ts lists the modes; nothing else names them.
 */
export interface ModeDef {
  id: string;
  ui: ModeUi;
  view: ModeViewDef;
  audio: ModeAudio;
}

// ---------------------------------------------------------------------- view

export interface EnemyArt {
  /** Frames for the walk cycle. */
  frames: string[];
  fps: number;
  bob: number;
  /** Frame shown for a given state (wind-up, charge, swollen...), or a cycle of frames for it. */
  states?: Record<number, string | string[]>;
}

/** Layers of the world, bottom to top. A mode view adds its own display objects to them. */
export interface ViewLayers {
  decals: Container; // flat on the ground
  rim: Graphics; // where the world ends
  rimDecor: Container;
  groundFx: Container; // glows and pools on the ground
  ents: Container; // y-sorted with the characters
  shots: Container;
  add: Container; // additive light
  top: Container; // over every effect (danger marks sit above this)
  screen: Container; // screen space, over the world and under the vignette
}

export interface ViewCtx {
  atlas: AtlasSet;
  layers: ViewLayers;
  fx: Fx;
  renderer: Renderer;
}

export interface Cull {
  camX: number;
  camY: number;
  hw: number;
  top: number;
  bot: number;
}

export interface ModeViewDef {
  /** Colour behind everything. */
  background: number;
  /** Sprites for this mode's atlas. Called when the mode is entered. */
  sprites(): Record<string, SpriteDef>;
  /** The repeating ground texture. */
  groundTile(): HTMLCanvasElement;
  /** The light falling off around the hero. */
  vignette(): HTMLCanvasElement;
  create(ctx: ViewCtx): ModeView;
}

export interface ModeView {
  enemyArt: Record<string, EnemyArt>;
  /** Sprite for enemy projectiles. */
  eshotTex: string;
  /** Lantern light around the hero: tint, size and strength. */
  heroLight: { tint: number; scale: number; alpha: number };
  /** Colours of telegraphed danger on this mode's ground. */
  danger: { fill: number; hot: number };
  /** Colour of an elite's health bar (defaults to the Gloam's pink). */
  eliteBar?: number;
  /** A point the camera should look at instead of the hero (a closing scene). */
  focus?(sim: Sim): [number, number] | null;
  /**
   * Optional: full control of the camera (a boss fight frames Wick and the boss).
   * `zoom` is relative to the ordinary view (below 1 shows more), `rate` how
   * quickly it follows (per second). `view` is the ordinary view's extents in
   * world units (half width, above and below the camera point). Without this
   * hook the camera follows Wick, or `focus`, at the ordinary zoom.
   */
  camera?(sim: Sim, view: { hw: number; top: number; bot: number }): { x: number; y: number; zoom: number; rate: number } | null;
  /** How solid the player's lightning is drawn (default 1). */
  readonly boltAlpha?: number;
  /** Sprite for one of the mode's own pickups (crystal kind 3 or higher). */
  pickupTex?(g: Gem): string;
  /** How to draw a ground effect of the mode's own kind: sprite, the radius it is drawn for, blend, flames per second. */
  poolArt?(kind: string): { tex: string; r: number; add: boolean; flame: number } | undefined;
  /** A new run begins. */
  reset(sim: Sim): void;
  /** Once a frame, before characters are drawn. */
  update(sim: Sim, dt: number, cull: Cull, low: boolean, time: number): void;
  /** Draws a creature the mode animates itself (a boss). Returns true when it did. */
  drawSpecial?(e: Enemy, sim: Sim, dt: number, time: number): boolean;
  /** Called after the enemy pass with whether any special creature was drawn. */
  endSpecial?(): void;
  /** Extra squash/stretch for an ordinary enemy: returns [scaleX, wobble] overrides (and optionally how high it is off the ground) or null. */
  pose?(e: Enemy): [number, number] | [number, number, number] | null;
  /** Picks an enemy's frame itself (when its animation follows something other than its state). */
  frameFor?(e: Enemy): string | undefined;
  /** The thing flying toward a marked spot, if this mark has one. */
  hazardObject?(z: Hazard, p: number, time: number): { tex: string; x: number; y: number; scale: number; rot: number; alpha: number } | null;
  /** Draws a mark the engine does not know how to draw. Returns true when it did. */
  drawHazard?(g: Graphics, z: Hazard, p: number, time: number): boolean;
  /** First look at every simulation event. Return true to stop the shared handling of it. */
  event?(ev: SimEvent, sim: Sim, low: boolean, calm: boolean): boolean;
  /** Frees everything the view made. */
  destroy(): void;
}

// --------------------------------------------------------------------- audio

export interface ModeAudio {
  /** Registers this mode's own effects, songs and ambience. Returns the function that removes them. */
  load?(): () => void;
  /** The track that should be playing right now (run music, a mid-boss theme, the final boss theme). */
  music(sim: Sim): string;
  victory: string;
  defeat: string;
  /** A looping bed of wind, water... under the music ('' = none). */
  ambience: string;
  /** 0..1: how far the run music has built. */
  intensity(sim: Sim): number;
  /** First look at every simulation event. Return true to stop the shared sounds for it. */
  event?(ev: SimEvent, sim: Sim, play: (name: string, opts?: { pan?: number; gain?: number; pitch?: number }) => void): boolean;
}

// ------------------------------------------------------------------------ ui

export interface Achievement {
  id: string;
  name: string;
  text: string;
  /** Icon id (art/icons). */
  icon: string;
  /** Earned? Looks at the mode's saved record and, right after a run, at that run. */
  test(save: ModeSave, run: RunSummary | null): boolean;
}

export interface ModeUi {
  /** The name on the mode card. */
  title: string;
  kicker: string;
  description: string;
  difficulty: string;
  /** 1..5 */
  difficultyPips: number;
  playLabel: string;
  /** What this mode calls its book of records. */
  journal: string;
  /** Name of the final boss, for the card and the boss bar. */
  bossName: string;
  bossShort: string;
  midBossCount: number;
  /** Words this mode uses for the shared records. */
  words: { run: string; runs: string; victory: string; victories: string; bestTime: string; fastest: string; kills: string; giveUp: string; pausedSub: string; replayWin: string; replayLoss: string };
  starterTitle: string;
  starterSub: string;
  /** Coach marks for a first run. */
  coach: string[];
  resultsTitle(s: RunSummary): string;
  resultsSub(s: RunSummary): string;
  /** Extra tiles on the results screen: [label, value]. */
  resultsStats(s: RunSummary): [string, string][];
  /** Names and icons for damage sources that are not skills. */
  sources: Record<string, { name: string; icon: string }>;
  /** Banner for a boss changing phase, by enemy kind. */
  phaseBanner(kind: string, phase: number): [string, string] | null;
  /** Name shown on the boss bar for a boss of this kind, and where its phase ticks sit (fractions of health). */
  bossBar(kind: string): { name: string; ticks: number[] };
  achievements: Achievement[];
  /** Secrets shown in the journal: [id, name, text, tease, icon]. */
  secrets: [string, string, string, string, string][];
  /** Secrets this run triggered (ids from `secrets`). */
  runSecrets(s: RunSummary): string[];
  /** What a first victory unlocks: [unlock id, name, text when earned, text while locked]. */
  unlock: [string, string, string, string];
  /** The animated illustration on the mode card. Paints a w x h picture for time t (seconds); px = device pixels per unit. */
  preview(c: CanvasRenderingContext2D, w: number, h: number, t: number, px: number): void;
  /** Options for a new run that depend on this mode's saved record (unlocks). */
  simOptions(m: ModeSave): Partial<SimOptions>;
  /** The clock is drawn in its warning colour (something big is about to arrive). */
  clockLate(sim: Sim): boolean;
  /** Extra HUD for this mode (built once per run, updated every frame). */
  hud?: { build(root: HTMLElement): void; update(sim: Sim): void };
  /** Optional: the mode is balanced at one difficulty; its card offers no level buttons and its screens name none. */
  oneDifficulty?: boolean;
  /** Phase banners stay two seconds and leave when the boss falls. */
  briefBanners?: boolean;
  /** Optional: the record tiles on the mode card (default: best time, most kills, the final boss). */
  cardStats?(m: ModeSave): { label: string; value: string; won?: boolean }[];
  /**
   * Optional: a screen of the mode's own shown when Play is pressed, before
   * the starter choice (a level select, a saved run to resume). Modes without
   * it go straight to the starter choice.
   */
  preRun?: { build(api: PreRunApi): (Node | string)[] };
  /**
   * Optional: a screen of the mode's own between encounters. While `waiting`
   * is true the run is held on that screen (the simulation does not step);
   * the mode saves what it needs into its record with `checkpoint`.
   */
  interlude?: {
    waiting(sim: Sim): boolean;
    /** Called once each time the run starts waiting; the game stores the save right after. */
    checkpoint?(sim: Sim, m: ModeSave): void;
    build(sim: Sim, api: InterludeApi): (Node | string)[];
    /** The player chose to go on. */
    go(sim: Sim): void;
  };
  /**
   * Optional: folds a finished run into the mode's own record (`m.extra`).
   * Returns false to keep the run out of the shared records (practice runs).
   */
  recordRun?(m: ModeSave, sum: RunSummary, sim: Sim): boolean;
}

export interface PreRunApi {
  /** The mode's saved record. */
  save: ModeSave;
  /**
   * Starts a run with these extra options. The starter choice follows unless
   * the mode's rules began the run already (a resumed run). `replay` are the
   * options the results screen's replay button uses (default: the same).
   */
  start(opts: Partial<SimOptions>, replay?: Partial<SimOptions>): void;
  /** Back to the mode selection screen. */
  back(): void;
  /** Writes the save now. */
  store(): void;
}

export interface InterludeApi {
  /** Carry on with the run. */
  go(): void;
  /** Leave to the mode selection screen (the mode's checkpoint keeps the run). */
  leave(): void;
}

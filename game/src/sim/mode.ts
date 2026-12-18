import type { Difficulty } from './difficulty';
import type { Sim } from './sim';
import type { Card, Enemy, EnemyKind, Gem, PassiveId, SkillId } from './types';

/**
 * The simulation half of a game mode. A mode owns its world (where the hero
 * may walk, what the ground does), its pacing (timed waves or a scripted
 * sequence of encounters), its enemies and bosses, its environment and its
 * card pool. The engine (sim.ts) owns everything modes share: the hero,
 * combat, crystals, level-ups, hazards, the card flow.
 *
 * Adding a mode = one folder under src/modes that exports a ModeDef and one
 * line in src/modes/index.ts. Nothing in the engine switches on a mode id.
 */
export interface ModeRules {
  id: string;
  /** Active skills this mode's cards may offer, in offer order. */
  actives: SkillId[];
  /** The three skills offered before the run begins. */
  starters: SkillId[];
  /** Passives this mode's cards may offer. */
  passives: PassiveId[];
  /** Repeatable rewards offered when the pool runs dry (defaults to the shared boons). */
  boons?: Card[];
  /** This mode's own values for the difficulty dials, by level id (missing dials keep the shared values). */
  difficulty?: readonly Partial<Difficulty>[];
  /** Builds the per-run state. Called once from the Sim constructor, after the hero exists. */
  init(sim: Sim): ModeRuntime;
}

/** Decides what arrives and when: a wave director, or a scripted run of encounters. */
export interface Pacer {
  update(dt: number): void;
  /** Enemy health multiplier right now. */
  hpMul(): number;
}

export interface ModeRuntime {
  pacer: Pacer;
  /**
   * Moves the hero for this tick (input is already clamped to length 1; `ml`
   * is its original length) and applies whatever the world does to someone
   * walking through it.
   */
  moveHero(sim: Sim, mx: number, my: number, ml: number, dt: number): void;
  /**
   * One enemy's behaviour for this tick. `dx, dy, d` point from the enemy to
   * the hero. Returns the contact damage it deals this tick (0 = harmless).
   */
  behave(sim: Sim, e: Enemy, dt: number, dx: number, dy: number, d: number, frozen: boolean): number;
  onEnemyDeath(sim: Sim, e: Enemy): void;
  /** Environment and mode mechanics, after enemies and skills have acted. */
  late?(sim: Sim, dt: number): void;
  /** Extra effects of this mode's passives on the hero's modifiers. */
  recompute?(sim: Sim): void;
  /** Lets the mode change a hit before it lands (armour that depends on the world, for instance). */
  damageMod?(sim: Sim, e: Enemy, amount: number, src: string): number;
  /** The hero picked up one of this mode's own pickups (crystal kind 3 or higher). */
  onPickup?(sim: Sim, g: Gem): void;
  /** A crystal lying on the ground, once per tick (the world may move it). */
  gemDrift?(sim: Sim, g: Gem, dt: number): void;
  /** Applies a card kind the engine does not know (a mode's own rewards). Returns true when handled. */
  applyCard?(sim: Sim, card: Card): boolean;
  /** Extra score for the automated player standing at (px, py) a moment from now. */
  botScore?(sim: Sim, px: number, py: number): number;
  /** Mode-owned fields for the run summary. */
  summary?(sim: Sim): Record<string, number>;
}

const RULES = new Map<string, ModeRules>();

export function registerRules(r: ModeRules): void {
  RULES.set(r.id, r);
}

export function rulesFor(id: string): ModeRules {
  const r = RULES.get(id);
  if (!r) throw new Error(`Unknown mode "${id}"`);
  return r;
}

export function hasRules(id: string): boolean {
  return RULES.has(id);
}

/** Everything a mode needs to know about one enemy kind. */
export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  speed: number;
  dmg: number;
  r: number;
  xp: number;
  mass: number; // knockback resistance
  elite?: boolean;
  boss?: boolean;
}

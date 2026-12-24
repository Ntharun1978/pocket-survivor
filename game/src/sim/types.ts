export type Phase = 'starter' | 'playing' | 'levelup' | 'victory' | 'defeat';

/**
 * Skills, passives and enemy kinds are open sets: each mode registers its own
 * (see sim/mode.ts and src/modes). The engine never switches on a mode's ids.
 */
export type ModeId = string;
export type SkillId = string;
export type PassiveId = string;
export type EnemyKind = string;
/** Damage sources tracked on the statistics screen (a skill id, a named interaction, or 'other'). */
export type DamageSource = string;

export interface Input {
  /** Movement vector, length 0..1. */
  mx: number;
  my: number;
}

export interface OwnedSkill {
  id: SkillId;
  tier: number; // 1..5
  evolved: boolean;
  cd: number; // seconds until next cast
  beat: number; // cast counter (storm rhythm, wick volleys...)
  a: number; // generic angle / phase accumulator
  a2?: number;
  t: number; // generic timer
}

export interface Hero {
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: number; // -1 | 1
  aimX: number;
  aimY: number;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpNeed: number;
  iframes: number;
  hurtT: number; // recent-hit timer for animation
  castT: number; // recent-cast timer for animation
  moving: boolean;
  skills: OwnedSkill[];
  passives: Record<PassiveId, number>;
  // derived modifiers (recomputed when passives change)
  dmgMul: number;
  cdMul: number;
  areaMul: number;
  speed: number;
  pickupR: number;
  xpMul: number;
  regen: number;
  rerolls: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  kx: number; // knockback velocity
  ky: number;
  hp: number;
  maxHp: number;
  r: number;
  speed: number;
  dmg: number;
  xp: number;
  touchCd: number;
  chillT: number;
  freezeT: number;
  slowT: number; // wading through a cinder pool
  burnT: number;
  burnDps: number;
  burnTick: number;
  beat: number; // attack-pattern counter
  flash: number;
  state: number;
  t: number; // state timer
  t2: number; // secondary timer
  ax: number; // aim / memory
  ay: number;
  face: number;
  seed: number;
  /** Movement multiplier from the difficulty level (elites and bosses; 1 for everything else). */
  pace: number;
  age: number;
  elite: boolean;
  boss: boolean;
  dead: boolean;
  mothCd: number; // per-enemy hit cooldowns for persistent sources
  poolCd: number;
  glaiveCd: number;
  /** Set by a behaviour for a frame in which crowd separation must not move this enemy (a charge in progress). */
  nosep: boolean;
  /** Multiplier on damage taken (armour, shields). 1 = none. */
  armor: number;
  /** Id of the enemy that really takes this one's damage (a body part of a larger foe). 0 = itself. */
  owner: number;
  /** Fraction of a hit that reaches the owner when `owner` is set. */
  ownerMul: number;
  /** Recently heated by a fire source (seconds left). Used by mode interactions. */
  heatT: number;
  /** Stunned: cannot move or attack (seconds left). Unlike a freeze it is not cold. */
  stunT: number;
  /** The power credited with this enemy's burn damage. */
  burnSrc: DamageSource;
  /** Free slots for mode behaviours. */
  u: number;
  v: number;
}

export interface Gem {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  /** 0 = XP crystal, 1 = heart ember (heals), 2 = moth call (pulls every crystal), 3+ = the active mode's own pickups */
  kind: number;
  pulled: boolean;
  age: number;
}

export interface Shot {
  id: number;
  kind: 'wick' | 'lance' | 'glaive';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  pierce: number; // remaining extra enemies; <0 = infinite
  life: number;
  src: SkillId;
  hit: number[]; // enemy ids already hit
  burst: number; // burst radius on expiry (0 = none)
  state: number;
  t: number;
  ox: number; // origin (glaive return)
  oy: number;
}

export interface EnemyShot {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  life: number;
  kind: number;
}

/** A telegraphed enemy attack: shown for `warn` seconds, then it lands. */
export interface Hazard {
  id: number;
  shape: 'circle' | 'line' | 'ring';
  x: number;
  y: number;
  r: number; // circle radius / ring radius / line half-width
  x2: number;
  y2: number;
  ringW: number;
  warn: number;
  t: number;
  dmg: number;
  hurtsEnemies: number; // damage dealt to enemies caught in it (bloat blast)
  kind: number; // visual flavour
}

/** Hero-side lingering ground effect. */
export interface Pool {
  id: number;
  /** 'cinder' | 'charged' | 'scorch', or a ground effect drawn by the active mode. */
  kind: string;
  x: number;
  y: number;
  r: number;
  t: number;
  dur: number;
  dps: number;
  slow: number;
  tick: number;
  src: DamageSource;
}

export interface Strike {
  delay: number;
  targetId: number;
  x: number;
  y: number;
  dmg: number;
  r: number;
  big: number; // 0 normal, 1 thunderclap
  chains: number;
  chainMul: number;
  field: boolean;
  charged: boolean; // charge event already emitted
}

export interface Moth {
  ring: number;
  a: number;
  x: number;
  y: number;
}

export interface Wisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetId: number;
  cd: number;
  a: number;
}

export type SimEvent =
  | { t: 'boltCharge'; x: number; y: number; big: number }
  | { t: 'bolt'; x: number; y: number; big: number; evolved: boolean; r: number }
  | { t: 'arc'; x1: number; y1: number; x2: number; y2: number; ground: boolean }
  | { t: 'stormRoll' }
  | { t: 'hit'; x: number; y: number; dmg: number; src: DamageSource; kill: boolean; big: boolean }
  | { t: 'death'; x: number; y: number; kind: EnemyKind; r: number }
  | { t: 'gem'; x: number; y: number; value: number; kind: number }
  | { t: 'levelup'; level: number }
  | { t: 'heroHurt'; dmg: number; x: number; y: number }
  | { t: 'heroDown' }
  | { t: 'cast'; skill: SkillId; x: number; y: number; a: number; n: number }
  | { t: 'shotEnd'; x: number; y: number; kind: string; r: number }
  | { t: 'ring'; x: number; y: number; r: number; kind: string }
  | { t: 'beam'; x1: number; y1: number; x2: number; y2: number; w: number; charge: number }
  | { t: 'flask'; x1: number; y1: number; x2: number; y2: number; r: number; delay: number }
  | { t: 'wispHit'; x: number; y: number }
  | { t: 'flashfire'; x: number; y: number; r: number }
  | { t: 'shatter'; x: number; y: number }
  | { t: 'hazardHit'; x: number; y: number; r: number; shape: string; x2: number; y2: number; kind: number }
  | { t: 'enemyShot'; x: number; y: number }
  | { t: 'spawn'; kind: EnemyKind; x: number; y: number }
  | { t: 'announce'; text: string; sub: string; tone: 'wave' | 'elite' | 'boss' | 'good' }
  | { t: 'bossPhase'; phase: number }
  | { t: 'bossDown'; x: number; y: number }
  | { t: 'pickup'; kind: string; x: number; y: number }
  | { t: 'evolve'; skill: SkillId }
  | { t: 'lamp'; x: number; y: number; n: number; total: number }
  | { t: 'bossIntro'; kind: EnemyKind; x: number; y: number }
  | { t: 'cards'; source: 'level' | 'gift' }
  /** A mode's own cosmetic event: the engine only carries it to that mode's view and sound map. */
  | { t: 'm'; k: string; x: number; y: number; a: number; b: number; c: number; s: string }
  | { t: 'victory' }
  | { t: 'defeat' };

export type CardKind = 'skill' | 'passive' | 'evolve' | 'boon' | 'gift';

/** Why the three cards are on screen: a level-up, or a reward handed out between encounters. */
export interface CardContext {
  source: 'level' | 'gift';
  title: string;
  sub: string;
}

export interface Card {
  kind: CardKind;
  id: string; // SkillId | PassiveId | boon id
  title: string;
  tag: string; // "New skill", "Tier 2 → 3", ...
  from: number; // current tier / level (0 = not owned)
  to: number;
  text: string; // the actual gameplay change
  hint: string; // evolution hint ('' when none)
}

export interface RunStats {
  kills: number;
  eliteKills: number;
  damageBy: Partial<Record<DamageSource, number>>;
  damageTaken: number;
  takenBy: Record<string, number>;
  gems: number;
  bolts: number;
  flashfires: number;
  shatters: number;
  evolutions: SkillId[];
  /** Old lamps relit this night. */
  lamps: number;
  bossDefeated: boolean;
  /** Mid-bosses felled this run. */
  midBosses: number;
  starter: SkillId | null;
  /** Counters owned by the active mode (its interactions, objectives, achievements). */
  extra: Record<string, number>;
}

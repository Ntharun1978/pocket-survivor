/**
 * Level 4 — Sir Pellam, the Iron Prior: numbers in one place.
 * Core idea: he is armoured where he faces.
 */
import type { EnemyDef } from '../../../../sim/mode';

export const KIND = 'prior';

/** Hazard kinds owned by this level (400..499). */
export const HZ = {
  /** Halberd sweep: a 140° arc in front (drawn and resolved by the level, not an engine shape). */
  sweep: 401,
  /** Shield charge: the marked lane (split into segments that land in the order he runs them). */
  bash: 402,
  /** Heel kick: a circle behind him. */
  kick: 403,
  /** Javelin: a marked line; where it sticks it stands as a short wall. */
  jav: 404,
  /** Turnabout / guard flip: the shield swings round him (a close circle). */
  flip: 405,
} as const;

const DEG = Math.PI / 180;

export const PR = {
  arenaR: 620,
  hp: 6500,
  r: 34,
  /** Plodding speed per phase. */
  speed: [56, 64],
  /** Turn rate toward the hero, rad/s (idle). */
  turn: 1.2,
  /** Half-width of the armoured cone (front in phase 1, back after a Turnabout). */
  armourHalf: 65 * DEG,
  /** Damage taken through the armoured side. */
  armourMul: 0.2,
  /** Damage taken while stunned by a pillar (no armour then). */
  stunMul: 1.5,
  stun: 2.5,
  /** He stops closing in at this distance. */
  keep: 120,
  pillarR: 44,
  pillars: [
    [-240, -215],
    [240, -215],
    [-240, 235],
    [240, 235],
  ] as [number, number][],
  sweep: { r: 170, half: 70 * DEG, warn: [1.0, 0.85], rec: [0.55, 0.3], dmg: 20 },
  bash: { warn: 0.9, len: 520, half: 30, segs: 4, speed: 1400, rec: 0.7, dmg: 22, pivot: 0.75 },
  kick: { r: 90, back: 62, warn: 0.85, rec: 0.45, dmg: 16, linger: 2.0 },
  jav: { warn: 0.9, gap: 0.4, len: 470, half: 14, dmg: 16, spread: 0.42, pivot: 1.0, wallLen: 110, wallHalf: 9, wallLife: 6 },
  flip: { warn: 0.9, r: 100, dmg: 14, swap: 0.6, dur: 1.45 },
  rest: [0.8, 1.3] as [number, number],
  intro: 3.2,
};

export const PRIOR_ENEMY: EnemyDef = {
  kind: KIND,
  name: 'Sir Pellam, the Iron Prior',
  hp: PR.hp,
  speed: PR.speed[0],
  // every hurt he deals comes from a marked attack; touching him only shoves
  dmg: 0,
  r: PR.r,
  xp: 0,
  mass: 40,
  boss: true,
};

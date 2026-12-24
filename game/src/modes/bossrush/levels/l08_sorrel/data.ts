// Mother Sorrel, the Briar Queen: every number of the fight in one place.
import { hzBase } from '../../contract';

const B = hzBase(8);

/** Hazard kinds (800..899). Thorn already standing is terrain, not a hazard. */
export const HZ = {
  creep: B + 1,
  seed: B + 2,
  snare: B + 3,
  pollen: B + 4,
  wheel: B + 5,
  drag: B + 6,
  overgrow: B + 7,
} as const;

/** Damage source name for touching standing thorn (statistics). */
export const THORN_SRC = 'hz' + B;

export const SR = {
  arenaR: 620,
  hp: 12500,
  bossR: 46,
  bossDmg: 14,
  walk: 55,
  intro: 3.2,
  phases: [0.66, 0.33],
  /** Her briar mantle: damage taken x (hide + hideOpen x open fraction of the floor). */
  hide: 0.24,
  hideOpen: 0.17,

  // the thorn grid
  cell: 40,
  thornTouch: 10,
  thornTouchCd: 0.8,
  thornSlow: 0.45,
  /** The hero's reachable open ground never drops below this many cells (one cell = 40 x 40). */
  minOpen: 130,

  creepWarn: 1.2,
  creepLen: 300,
  creepHalf: 30,
  creepDmg: 14,

  bloomHp: 150,
  bloomR: 18,
  bloomMax: 4,
  bloomOpen: 0.8,
  bloomFirst: 1.6,
  bloomEvery: 3.6,
  burnR: 160,
  seedWarn: 0.92,
  seedLen: 480,
  seedHalf: 13,
  seedDmg: 12,
  /** Blooms that had to hold their seeds let them go one at a time, this far apart. */
  seedStagger: 0.3,

  snareR: 60,
  snareWarn: 1.0,
  snareDmg: 12,
  rootT: 1.2,
  /** Phase 3 lays a second snare, but only after the first has landed and only if it missed. */
  snareGap: 1.05,
  /** Nothing new is aimed at a rooted player, nor for this long after the roots let go. */
  aimAfterRoot: 0.4,
  /** A seed marked this soon before a snare closes could not be walked out of either. */
  aimBeforeSnare: 0.5,

  pollenWarn: 1.1,
  pollenHalf: 70,
  pollenPush: 420,
  pollenPushT: 0.6,

  wheelWarn: 0.82,
  wheelLen: 330,
  wheelIn: 34,
  wheelHalf: 18,
  wheelW: 0.34,
  wheelDur: 7.0,
  wheelStep: 0.26,
  wheelDmg: 14,

  dragWarn: 1.0,
  /** As wide as she is: her body touches at bossR + HERO_R - 3 = 55, a mark at its half-width + 7. */
  dragHalf: 48,
  /** The lane is marked in lengths this long; each stays until she has passed it. */
  dragSeg: 40,
  dragSpeed: 230,
  dragLen: 400,
  dragDmg: 14,
  dragTrailDelay: 0.35,

  overgrowWarn: 2.0,
  overgrowIn: 413,
  overgrowDmg: 16,

  uproot: 1.4,
} as const;

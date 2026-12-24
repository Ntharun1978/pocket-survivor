// The Ten Wards (Boss Rush): the mode's numbers, its card pool, its own
// skills and passives, and the trophy table. The shared numbers in
// sim/data.ts are never changed here: single-target rebalancing is done by
// `DAMAGE_MUL` through the mode's damageMod.
import { PASSIVES, SKILLS, type PassiveDef, type SkillDef, xpForLevel } from '../../sim/data';
import type { Card, PassiveId, SkillId } from '../../sim/types';

export const BOSSRUSH = 'bossrush';

/** Shared actives offered in this mode (Hush Bell and Cinder Flask are left out: they are built for crowds). */
export const BR_SHARED_ACTIVES: SkillId[] = ['storm', 'moths', 'wick', 'lance', 'glaive', 'wisps'];
/** The mode's own actives. */
export const BR_OWN_ACTIVES: SkillId[] = ['wardbreaker', 'lamphook', 'vigil'];
export const BR_ACTIVES: SkillId[] = [...BR_SHARED_ACTIVES, ...BR_OWN_ACTIVES];
export const BR_STARTERS: SkillId[] = ['storm', 'moths', 'wick'];
/** Moth Charm is left out: there is nothing to farm. */
export const BR_SHARED_PASSIVES: PassiveId[] = ['bright', 'quick', 'wide', 'fleet', 'hearth'];
export const BR_OWN_PASSIVES: PassiveId[] = ['steady', 'wardsense'];
export const BR_PASSIVES: PassiveId[] = [...BR_SHARED_PASSIVES, ...BR_OWN_PASSIVES];
/** Everything that exists only in this mode (tests check it never shows up elsewhere). */
export const BR_EXCLUSIVE = new Set<string>([...BR_OWN_ACTIVES, ...BR_OWN_PASSIVES]);

/**
 * Single-target rebalancing, in this mode only, by damage source and tier
 * (index 0..4 = tiers 1..5, index 5 = evolved). The shared powers were built
 * for crowds: alone against one boss an evolved Stormcall did ten times the
 * damage of a finished Sunlance. These bring every power to about the same
 * curve per second on a boss (17, 32, 52, 78, 115, evolved 230), so a run is
 * decided by how a build fits together, not by which card happened to turn up.
 * Measured by tests/report/bossdps.test.ts.
 */
export const DAMAGE_MUL: Record<string, number[]> = {
  storm: [1.15, 1.1, 0.98, 0.98, 0.8, 0.61],
  moths: [1.75, 1.8, 2.3, 1.95, 1.55, 1.8],
  wick: [0.95, 0.85, 1.0, 0.9, 1.05, 1.0],
  lance: [1.7, 1.9, 1.9, 3.0, 3.0, 3.0],
  glaive: [1.5, 1.85, 3.0, 2.75, 3.0, 3.0],
  wisps: [1.6, 1.6, 1.7, 1.7, 1.45, 1.45],
};

/** Wardbreaker. Index 0..4 = tiers 1..5, index 5 = Dawnward. */
export const WARD = {
  every: 3,
  dmg: [36, 54, 80, 110, 145, 285],
  stacks: [3, 4, 4, 5, 6, 6],
  /** Each hit-free stack adds this share of the base damage. */
  perStack: 0.3,
  range: 460,
  brittle: [0, 0, 0, 0, 0.1, 0.1],
  brittleT: 3,
  helperMul: 0.5,
};

/** Lamplighter's Hook. */
export const HOOK = {
  cd: [2.6, 2.4, 2.3, 2.1, 1.9],
  dmg: [48, 72, 58, 76, 78],
  hooks: [1, 1, 2, 2, 2],
  range: 380,
  pull: 46,
  stun: [0, 0, 0, 0.4, 0.4],
  stunEvery: 8,
  chainDps: [0, 0, 0, 0, 14],
  chainT: 3,
};

/** Vigil Flame. */
export const VIGIL = {
  dmg: [44, 80, 125, 185, 260],
  r: [120, 130, 140, 155, 170],
  /** Seconds of standing still for a full flame. */
  fill: [2.6, 2.4, 2.2, 2.0, 1.8],
  /** How fast it gathers while walking (share of the rate at rest). */
  walking: 0.35,
};

/** Steady Hand and Ward-Sense. */
export const STEADY = { per: 0.08, calm: 5 };
// (Lengthening the marks themselves was tried and dropped: a boss's own swing or charge
// keeps its timing, so a stretched mark would no longer tell the truth.)
export const SENSE = { soften: 0.05, speed: 0.04 };

export const BR_SKILLS: Record<string, SkillDef> = {
  wardbreaker: {
    id: 'wardbreaker',
    name: 'Wardbreaker',
    evoName: 'Dawnward',
    role: 'Sigil',
    blurb: 'A sigil marks the boss and bursts every 3 seconds. The longer you go unhurt, the harder it bursts.',
    tiers: [
      'A sigil marks the strongest foe and bursts every 3 seconds; each unhurt burst adds a stack (up to 3).',
      'Heavier bursts; up to 4 stacks.',
      'Heavier bursts.',
      'Heavier bursts; up to 5 stacks.',
      'Up to 6 stacks, and each burst leaves the foe brittle: +10% damage taken for 3 seconds.',
    ],
    evoText: 'The sigil never fades: every burst also strikes every helper, and your stacks survive one hit.',
    evoWith: 'steady',
  },
  lamphook: {
    id: 'lamphook',
    name: "Lamplighter's Hook",
    evoName: '',
    role: 'Hook',
    blurb: 'A hook flies to the boss and pulls you a step closer, or lets you swing away if you are walking off.',
    tiers: [
      'Every few seconds, a hook strikes the nearest foe and tugs you toward it (or away, if you walk away).',
      'A heavier hook that flies more often.',
      'Two hooks.',
      'Heavier hooks that stagger: a short stun, once every 8 seconds.',
      'The hook leaves a burning chain that hurts the foe for 3 seconds.',
    ],
    evoText: '',
    evoWith: null,
  },
  vigil: {
    id: 'vigil',
    name: 'Vigil Flame',
    evoName: '',
    role: 'Risk',
    blurb: 'A flame gathers at your feet, three times faster while you stand still, and bursts around you when full.',
    tiers: [
      'A flame gathers at your feet and bursts when full for 44 damage. Standing still fills it three times faster.',
      'A hotter flame: 80 damage, a wider burst.',
      '125 damage, and it fills faster.',
      '185 damage in a wider burst.',
      '260 damage in a wide ring, full in under 2 seconds at rest.',
    ],
    evoText: '',
    evoWith: null,
  },
};

export const BR_PASSIVE_DEFS: Record<string, PassiveDef> = {
  steady: {
    id: 'steady',
    name: 'Steady Hand',
    per: '+8% damage while unhurt for 5 seconds',
    total: (lv) => `+${lv * 8}% damage while you have not been hit for 5 seconds`,
    evoFor: 'wardbreaker',
  },
  wardsense: {
    id: 'wardsense',
    name: 'Ward-Sense',
    per: '-5% damage taken, +4% speed on a marked spot',
    total: (lv) => `Blows land ${lv * 5}% softer, and you move ${lv * 4}% faster while standing on a danger mark`,
    evoFor: null,
  },
};

Object.assign(SKILLS, BR_SKILLS);
Object.assign(PASSIVES, BR_PASSIVE_DEFS);

// ------------------------------------------------------------------ trophies

export interface TrophyDef {
  id: string;
  name: string;
  text: string;
}

/**
 * What each trophy does is implemented in rules.ts, keyed by id. The levels
 * carry the names shown on the card; these are the fallbacks (and the list
 * of effects the shell knows).
 */
export const TROPHIES: Record<string, TrophyDef> = {
  padhopper: { id: 'padhopper', name: 'Pad-Hopper', text: '+10% move speed, and you stay untouchable a little longer after a hit.' },
  snuffersmercy: { id: 'snuffersmercy', name: "Snuffer's Mercy", text: 'Helpers and summons take +25% damage from you.' },
  gravebell: { id: 'gravebell', name: 'Gravebell', text: 'Every 8 seconds a bell drops where you stand and rings 1.2 seconds later for 60 damage to foes.' },
  ironvow: { id: 'ironvow', name: 'Iron Vow', text: 'Take 20% less damage from anything in front of you (the way you walk).' },
  paneoftruth: { id: 'paneoftruth', name: 'Pane of Truth', text: 'Your skills prefer the strongest foe in reach over the nearest.' },
  millwheel: { id: 'millwheel', name: 'Millwheel', text: 'Orbiting and returning skills deal 15% more damage; +10% area.' },
  lasthymn: { id: 'lasthymn', name: 'Last Hymn', text: 'Every 5th skill cast echoes once for half its damage.' },
  thornward: { id: 'thornward', name: 'Thornward', text: 'Foes that touch you take 30 damage and are slowed for 1 second.' },
  threefoldcord: { id: 'threefoldcord', name: 'Three-Fold Cord', text: 'One more card is offered at every intermission pick (4 instead of 3).' },
};

export const TROPHY = {
  padSpeed: 1.1,
  padIframes: 0.6,
  mercy: 1.25,
  bellEvery: 8,
  bellDelay: 1.2,
  bellDmg: 60,
  bellR: 70,
  vow: 0.8,
  vowCos: 0.2,
  mill: 1.15,
  millArea: 1.1,
  hymnEvery: 5,
  hymnMul: 0.5,
  thornDmg: 30,
  thornSlow: 1,
};

// --------------------------------------------------------------- run pacing

/**
 * The hero level a full run is tuned to reach after each level's boss falls
 * (index 0 = level 1). The ward-shards a boss sheds carry exactly the XP that
 * takes an ordinary run from one mark to the next; helpers add a little.
 */
export const LEVEL_AFTER = [5, 8, 11, 13, 15, 18, 20, 22, 24, 28];

/** XP needed to go from level 1 to `level`. */
export function xpToReach(level: number): number {
  let n = 0;
  for (let l = 1; l < level; l++) n += xpForLevel(l);
  return n;
}

/** The ward-shard XP budget of level `n` (1..10). */
export function levelXp(n: number): number {
  const i = Math.max(1, Math.min(10, n)) - 1;
  const from = i === 0 ? 1 : LEVEL_AFTER[i - 1];
  return xpToReach(LEVEL_AFTER[i]) - xpToReach(from);
}

/**
 * Level select: what a descent begun at the level with index `i` is owed, so
 * its power is what a full run would carry there: the hero level, one pick per
 * level gained and two per intermission. The player makes the first `chosen`
 * picks; the rest hone what was chosen.
 */
export function draftFor(i: number): { level: number; chosen: number; honed: number } {
  if (i <= 0) return { level: 1, chosen: 0, honed: 0 };
  const level = LEVEL_AFTER[Math.min(i, LEVEL_AFTER.length) - 1];
  const total = level - 1 + 2 * i;
  const chosen = Math.min(total, 5 + Math.ceil(i * 0.6));
  return { level, chosen, honed: total - chosen };
}

/** What fills a pick when nothing is left to upgrade (the shared boons speak of nights and crystal fields). */
export const BR_BOONS: Card[] = [
  { kind: 'boon', id: 'mend', title: 'Hearth Ember', tag: 'Boon', from: 0, to: 0, text: 'Restore 40% of your health.', hint: '' },
  { kind: 'boon', id: 'kindle', title: 'Kindle', tag: 'Boon · repeatable', from: 0, to: 0, text: '+4% damage for the rest of this descent. Stacks without limit.', hint: '' },
  { kind: 'boon', id: 'wardstone', title: 'Ward-Stone', tag: 'Boon · repeatable', from: 0, to: 0, text: '+8 maximum health for the rest of this descent. Stacks without limit.', hint: '' },
];
export const WARDSTONE_HP = 8;

/** A shard falls every time the boss loses this share of its health. */
export const SHARD_STEP = 0.04;
export const SHARDS = Math.round(1 / SHARD_STEP);

/**
 * Boss health multiplier by level number. A level's own `enemy.hp` was tuned
 * alone with a drafted build; these bring whole descents (three starters, five
 * seeds, tests/report/bossrun.test.ts) to 20-30 minutes with every fight near
 * its target time for the build a run really carries there.
 */
export const BOSS_HP_MUL = [1.2, 1.65, 5.2, 4.9, 7.3, 5.2, 4.8, 5.4, 4.4, 1.65];

export const RUN = {
  /** Seconds after a boss falls before the intermission (crystals fly in). */
  spoils: 2.4,
  /** Share of missing health restored at an intermission. */
  rest: 0.5,
  /** Card picks at an intermission. */
  picks: 2,
  /** Seconds after the last boss before the victory screen. */
  win: 2.6,
};

/** How many levels a run has (the design's full count). */
export const LEVEL_COUNT = 10;

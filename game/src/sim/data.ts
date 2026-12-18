import type { EnemyDef } from './mode';
import type { EnemyKind, PassiveId, SkillId } from './types';

/**
 * The shared skill library and the Gloamfen's numbers. Other modes add their
 * own skills, passives and enemies to SKILLS / PASSIVES / ENEMIES from their
 * own folders; the pools below are the Gloamfen's.
 */

export const ARENA_R = 1000;
export const MAX_TIER = 5;
export const MAX_PASSIVE = 5;
export const MAX_ACTIVE_SLOTS = 5;
export const MAX_PASSIVE_SLOTS = 4;
export const BOSS_TIME = 600; // seconds on the survival clock
export const HERO_BASE_SPEED = 152;
export const HERO_BASE_HP = 120;
export const HERO_BASE_PICKUP = 72;

export interface SkillDef {
  id: SkillId;
  name: string;
  evoName: string;
  role: string;
  blurb: string; // shown when first offered
  tiers: string[]; // what each tier (1..5) adds, as shown on the card
  evoText: string;
  evoWith: PassiveId | null;
}

/** Per-tier numbers. Index 0..4 = tiers 1..5, index 5 = evolved form. */
export const STORM = {
  cd: [1.5, 1.45, 1.4, 1.35, 1.15, 0.95],
  strikes: [1, 2, 3, 3, 3, 4],
  dmg: [24, 24, 28, 30, 32, 36],
  radius: [36, 36, 38, 40, 42, 46],
  chains: [0, 0, 0, 3, 3, 5],
  chainMul: 0.6,
  chainRange: 125,
  range: 330,
  clapEvery: [0, 0, 0, 0, 4, 3],
  clapRoll: [0, 0, 0, 0, 4, 5], // quick strikes in the drum-roll
  clapBig: [0, 0, 0, 0, 1, 2], // heavy bolts that end the roll
  clapDmgMul: 2.8,
  groundMul: 0.35, // arc with nowhere to jump: bonus on the same target
  clapRadius: 96,
  strikeDelay: 0.16, // charge-up before a bolt lands
};

export const MOTHS = {
  count: [2, 3, 3, 4, 6, 6],
  dmg: [13, 14, 16, 18, 20, 26],
  orbit: [62, 62, 70, 70, 66, 74],
  outer: [0, 0, 0, 0, 108, 128],
  spin: [3.6, 3.6, 3.7, 4.0, 4.0, 4.4],
  hitR: [17, 17, 18, 18, 19, 22],
  hitCd: 0.45,
  knock: [40, 40, 70, 70, 80, 110],
  novaEvery: 5,
  novaR: 190,
  novaDmg: 60,
  burnDps: 9,
  burnT: 3,
};

export const WICK = {
  cd: [0.95, 0.9, 0.9, 0.8, 0.8, 0.7],
  bolts: [1, 2, 2, 3, 3, 3],
  dmg: [20, 20, 26, 26, 31, 52],
  pierce: [0, 0, 1, 1, 2, -1],
  speed: [430, 430, 450, 470, 480, 620],
  burst: [0, 0, 0, 0, 44, 0],
  radius: [7, 7, 7, 7, 8, 14],
  range: 380,
  life: 1.05,
  fanEvery: 3,
  fan: 7,
};

export const BELL = {
  cd: [6, 6, 5.6, 5.6, 5.2],
  radius: [150, 190, 200, 210, 260],
  dmg: [10, 12, 20, 22, 28],
  chill: [2.5, 3.5, 3.5, 3.5, 4],
  freeze: [0, 0, 0.8, 0.9, 1.2],
  tolls: [1, 1, 1, 2, 2],
  knock: [120, 140, 160, 160, 180],
  slow: 0.5,
  brittle: [0, 0, 0, 0, 0.25],
};

export const WISPS = {
  count: [1, 2, 2, 3, 4],
  dmg: [14, 14, 19, 21, 24],
  cd: [0.8, 0.8, 0.75, 0.7, 0.62],
  splash: [0, 0, 34, 36, 40],
  leash: 270,
  speed: 330,
  collect: [0, 0, 0, 0, 1],
};

export const LANCE = {
  cd: [7, 6.5, 6.5, 6.2, 5.5],
  dmg: [90, 130, 150, 160, 220],
  width: [28, 28, 40, 40, 52],
  beams: [1, 1, 1, 2, 2],
  scorch: [0, 0, 1, 1, 1],
  length: 470,
  charge: 0.55,
};

export const FLASK = {
  cd: [4, 3.9, 3.8, 3.8, 3.5],
  flasks: [1, 2, 2, 2, 3],
  radius: [52, 54, 68, 70, 78],
  dps: [14, 15, 19, 21, 25],
  dur: [4, 4, 4.5, 6, 6],
  slow: [0, 0, 0, 0.25, 0.25],
  range: 250,
  flashDmg: 75,
  flashMul: 1.7,
};

export const GLAIVE = {
  cd: [3, 2.9, 2.9, 2.8, 2.5],
  count: [1, 1, 2, 2, 3],
  dmg: [20, 28, 28, 30, 34],
  reach: [250, 280, 280, 300, 310],
  speed: [380, 420, 420, 440, 460],
  radius: [20, 24, 24, 24, 27],
  returnMul: [1, 1, 1, 2, 2],
};

export const SKILLS: Record<SkillId, SkillDef> = {
  storm: {
    id: 'storm',
    name: 'Stormcall',
    evoName: 'Tempest Crown',
    role: 'Lightning',
    blurb: 'Calls a lightning bolt down on a nearby foe.',
    tiers: [
      'One bolt per cast strikes a nearby foe.',
      'Two bolts per cast, on separate foes when it can.',
      'Three bolts per cast and heavier hits.',
      'Bolts arc onward through up to 3 more foes.',
      'A storm settles in: every 4th cast is a drum-roll of bolts ending in a Thunderclap.',
    ],
    evoText: 'The storm never lifts. Four bolts a cast, longer arcs, twin Thunderclaps that leave charged ground.',
    evoWith: 'quick',
  },
  moths: {
    id: 'moths',
    name: 'Ember Moths',
    evoName: 'Pyre Halo',
    role: 'Close guard',
    blurb: 'Burning moths circle you and scorch whatever they touch.',
    tiers: [
      'Two ember moths orbit you and burn foes they touch.',
      'A third moth joins the ring.',
      'Wider orbit, hotter wings, and a shove on every hit.',
      'Four moths, flying faster.',
      'Six moths in two counter-turning rings.',
    ],
    evoText: 'Moths become firebirds that set foes alight and burst outward in a ring of flame every few seconds.',
    evoWith: 'wide',
  },
  wick: {
    id: 'wick',
    name: 'Wickshot',
    evoName: 'Dawnpiercer',
    role: 'Long range',
    blurb: 'Flicks a dart of lanternlight at the nearest foe.',
    tiers: [
      'Fires a dart of light at the nearest foe.',
      'Two darts per volley.',
      'Harder hits; darts pierce one extra foe.',
      'Three darts per volley, fired faster.',
      'Darts pierce two foes and burst when they are spent.',
    ],
    evoText: 'Darts become lances of dawn that pierce everything. Every third volley fans out in seven.',
    evoWith: 'bright',
  },
  bell: {
    id: 'bell',
    name: 'Hush Bell',
    evoName: '',
    role: 'Crowd control',
    blurb: 'Tolls a bell whose ring chills and shoves back everything near you.',
    tiers: [
      'A ring of cold shoves foes back and chills them (half speed).',
      'A wider ring and a longer chill.',
      'The toll freezes foes solid for a moment.',
      'The bell tolls twice.',
      'A vast ring. Frozen foes turn brittle and take 25% more damage.',
    ],
    evoText: '',
    evoWith: null,
  },
  wisps: {
    id: 'wisps',
    name: "Will-o'-Wisps",
    evoName: '',
    role: 'Summon',
    blurb: 'A loyal wisp hunts foes near you on its own.',
    tiers: [
      'One wisp darts at foes near you.',
      'A second wisp.',
      'Wisp strikes splash onto neighbours.',
      'A third wisp, striking faster.',
      'Four wisps, and they fetch stray crystals for you.',
    ],
    evoText: '',
    evoWith: null,
  },
  lance: {
    id: 'lance',
    name: 'Sunlance',
    evoName: '',
    role: 'Burst',
    blurb: 'Gathers light, then fires a searing beam through the thickest crowd.',
    tiers: [
      'After a short charge, a beam sears everything in a line.',
      'A much stronger beam, charged more often.',
      'A wider beam that leaves a scorched trail.',
      'Fires a second beam at the next-best line.',
      'Huge, wide beams on a short fuse.',
    ],
    evoText: '',
    evoWith: null,
  },
  flask: {
    id: 'flask',
    name: 'Cinder Flask',
    evoName: '',
    role: 'Area denial',
    blurb: 'Lobs lamp oil that burns in a pool. Volatile around storms.',
    tiers: [
      'Lobs a flask that leaves a burning pool.',
      'Two flasks per throw.',
      'Larger, hotter pools.',
      'Pools last longer and slow foes wading through.',
      'Three flasks and bigger pools still.',
    ],
    evoText: '',
    evoWith: null,
  },
  glaive: {
    id: 'glaive',
    name: 'Moonglaive',
    evoName: '',
    role: 'Sweep',
    blurb: 'Hurls a crescent blade that cuts through foes and returns.',
    tiers: [
      'A crescent blade flies out and back, cutting everything it crosses.',
      'A larger, faster blade that hits harder.',
      'Two blades, thrown opposite ways.',
      'The returning cut deals double damage.',
      'Three blades with a longer reach.',
    ],
    evoText: '',
    evoWith: null,
  },
};

/** Skills whose behaviour is implemented and may be offered. */
export const ACTIVE_POOL: SkillId[] = ['storm', 'moths', 'wick', 'bell', 'wisps', 'lance', 'flask', 'glaive'];
export const STARTERS: SkillId[] = ['storm', 'moths', 'wick'];

export interface PassiveDef {
  id: PassiveId;
  name: string;
  per: string; // per-level effect
  total: (lv: number) => string;
  evoFor: SkillId | null;
}

export const PASSIVES: Record<PassiveId, PassiveDef> = {
  bright: {
    id: 'bright',
    name: 'Bright Wick',
    per: '+10% damage',
    total: (lv) => `+${lv * 10}% damage from every skill`,
    evoFor: 'wick',
  },
  quick: {
    id: 'quick',
    name: 'Quick Hands',
    per: '-7% cooldowns',
    total: (lv) => `Skills recharge ${lv * 7}% faster`,
    evoFor: 'storm',
  },
  wide: {
    id: 'wide',
    name: 'Wide Glow',
    per: '+9% area',
    total: (lv) => `+${lv * 9}% size on blasts, rings and orbits`,
    evoFor: 'moths',
  },
  fleet: {
    id: 'fleet',
    name: 'Fleet Boots',
    per: '+7% move speed',
    total: (lv) => `+${lv * 7}% movement speed`,
    evoFor: null,
  },
  hearth: {
    id: 'hearth',
    name: 'Hearthstone',
    per: '+20 max health, +0.4 health/sec',
    total: (lv) => `+${lv * 20} max health, mends ${(lv * 0.4).toFixed(1)} health a second`,
    evoFor: null,
  },
  charm: {
    id: 'charm',
    name: 'Moth Charm',
    per: '+25% pickup reach, +6% crystal value',
    total: (lv) => `+${lv * 25}% pickup reach, crystals worth ${lv * 6}% more`,
    evoFor: null,
  },
};
/** The Gloamfen's passive pool (captured before any other mode registers its own). */
export const PASSIVE_IDS = Object.keys(PASSIVES) as PassiveId[];

export type { EnemyDef };

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  shade: { kind: 'shade', name: 'Gloam Shade', hp: 16, speed: 46, dmg: 8, r: 13, xp: 1, mass: 1 },
  flit: { kind: 'flit', name: 'Duskflit', hp: 8, speed: 96, dmg: 5, r: 9, xp: 1, mass: 0.6 },
  spitter: { kind: 'spitter', name: 'Bog Eye', hp: 34, speed: 42, dmg: 8, r: 14, xp: 3, mass: 1.2 },
  boar: { kind: 'boar', name: 'Thornback', hp: 70, speed: 52, dmg: 16, r: 18, xp: 5, mass: 2.5 },
  bloat: { kind: 'bloat', name: 'Mire Bloat', hp: 60, speed: 34, dmg: 6, r: 20, xp: 5, mass: 2 },
  tangle: { kind: 'tangle', name: 'Tangle', hp: 80, speed: 42, dmg: 12, r: 18, xp: 4, mass: 2 },
  tanglet: { kind: 'tanglet', name: 'Tanglet', hp: 18, speed: 74, dmg: 6, r: 9, xp: 1, mass: 0.6 },
  snuffer: { kind: 'snuffer', name: 'The Snuffer', hp: 1500, speed: 46, dmg: 22, r: 34, xp: 60, mass: 12, elite: true },
  moon: { kind: 'moon', name: 'Noctua, the Hollow Moon', hp: 48000, speed: 40, dmg: 26, r: 58, xp: 0, mass: 40, boss: true },
};

export function xpForLevel(level: number): number {
  // XP needed to go from `level` to `level + 1`.
  return Math.floor(4 + level * 3 + level * level * 0.55);
}

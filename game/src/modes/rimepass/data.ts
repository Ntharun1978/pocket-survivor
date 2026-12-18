// Mode 2 - the Rimepass: every number of the mode, and the skills, passives
// and enemies it adds to the shared tables. DESIGN.md mirrors this file.
import { ENEMIES, PASSIVES, SKILLS, type EnemyDef, type PassiveDef, type SkillDef } from '../../sim/data';
import type { Card } from '../../sim/types';

export const RIMEPASS = 'rimepass';

// --------------------------------------------------------------------- world

export const ROAD = {
  /** Height of the summit above the start. */
  total: 9600,
  /** Half-width of the packed road. */
  half: 70,
  /** Half-width of the pass, from the road centre to the rock. */
  corridor: 430,
  /** How far behind / ahead of the wain the storm lets Wick go. */
  behind: 760,
  ahead: 820,
};

/** Where each leg begins (height); the last entry is the summit. */
export const LEGS = [0, 2200, 4200, 6400, 8600, 9600];
export const LEG_NAMES = ['Pinefoot', 'The Frozen Tarn', 'The Howling Shelf', 'The Cairnfield', 'The Summit'];

/** Centre of the road at height u (u = -y: the pass climbs north, up the screen). */
export function roadX(u: number): number {
  return 170 * Math.sin(u / 620) + 90 * Math.sin(u / 260 + 1.3);
}

export function legAt(u: number): number {
  for (let i = LEGS.length - 2; i >= 0; i--) if (u >= LEGS[i]) return i;
  return 0;
}

export const WAIN = {
  speed: 16,
  /** Gait phase per unit of `walk` (a foot comes down every pi of it). */
  stride: 7.2,
  r: 26,
  heat0: 60,
  /** Heat burned per second while it walks. */
  burn: 0.8,
  coal: 10,
  ringBase: 120,
  ringPerHeat: 1.3,
  /** Speed multiplier with the firebox empty. */
  coldSpeed: 0.5,
};

export const RIME = {
  gain: 10,
  thaw: 35,
  chilled: 40,
  numb: 75,
  slowChilled: 0.12,
  slowNumb: 0.24,
  /** Health lost per second at full Rime. */
  bite: 7,
  /** Seconds of a first climb during which Rime builds and bites at half strength. */
  learn: 75,
};

export const SNOW = { hero: 0.78, heavy: 0.6 };

export const CACHE = {
  /** Height between caches. */
  every: 520,
  first: 380,
  lumps: 3,
  /** Icebound caches start here and need this long inside the ring. */
  iceFrom: 900,
  iceEvery: 700,
  thaw: 5,
  crystals: 10,
};

/** Hazard kinds (the Gloamfen uses 1-7). */
export const HZ = { hail: 20, stomp: 21, bite: 22, swoop: 23, charge: 24, cone: 25, avalanche: 26 };

/** Mode pickup kinds (crystals use 0-2). */
export const PICK_COAL = 3;

// --------------------------------------------------------------------- pacing

export const PRESSURE = {
  /** Spawn weight per second at the start of each leg. */
  base: [0.62, 0.85, 1.0, 1.15, 1.3],
  /** Extra per minute spent in the leg. */
  perMin: 0.25,
  /** Share of the pressure at the very start, and how long it takes to reach all of it. */
  open: 0.45,
  openFor: 70,
  cap0: 22,
  capPerLeg: 8,
};

export interface Arrival {
  kind: string;
  /** Height at which this kind starts to appear. */
  from: number;
  weight: number;
  pack: [number, number];
  /** Spawn weight one pack member costs. */
  cost: number;
  title: string;
  sub: string;
}

export const ARRIVALS: Arrival[] = [
  { kind: 'rimeling', from: 0, weight: 1, pack: [4, 6], cost: 0.42, title: '', sub: '' },
  { kind: 'thief', from: 600, weight: 0.3, pack: [1, 2], cost: 1.1, title: 'Cinderthieves', sub: 'They steal the fire and run. Catch them before they reach the trees' },
  { kind: 'caller', from: 1300, weight: 0.24, pack: [1, 1], cost: 1.7, title: 'Hailcallers', sub: 'Their hail leaves cold ground inside your ring. Go and break them' },
];

// -------------------------------------------------------------------- enemies

export const RIME_ENEMIES: Record<string, EnemyDef> = {
  rimeling: { kind: 'rimeling', name: 'Rimeling', hp: 14, speed: 62, dmg: 7, r: 11, xp: 1, mass: 0.8 },
  thief: { kind: 'thief', name: 'Cinderthief', hp: 22, speed: 86, dmg: 5, r: 12, xp: 3, mass: 0.9 },
  caller: { kind: 'caller', name: 'Hailcaller', hp: 40, speed: 40, dmg: 6, r: 14, xp: 4, mass: 1.4 },
};

/** `flank`: how much faster it hops while taking its place on the circle than when it closes. */
export const RIMELING = { hopOn: 0.34, hopRest: 0.3, ringR: 128, closeAfter: 11, flank: 1.35 };
export const THIEF = { latch: 1.2, steal: 8, flee: 1.18, escape: 700, lump: 1 };
export const CALLER = { near: 300, far: 380, every: 4.5, r: 70, warn: 1.1, dmg: 12, patch: 6, patchRime: 15 };

// --------------------------------------------------------------------- skills

/** Per-tier numbers. Index 0..4 = tiers 1..5, index 5 = evolved form. */
export const LEASH = {
  len: [260, 260, 260, 340, 340, 340],
  /** Damage each time the chain touches a foe, and how soon it can touch the same one again. */
  hit: [14, 19, 20, 22, 24, 28],
  hitCd: 0.4,
  halfW: [10, 14, 14, 14, 15, 16],
  knock: 36,
  /** Seconds between flares (0 = none). */
  flareEvery: [0, 0, 3, 3, 2.8, 2.4],
  flareDmg: [0, 0, 30, 32, 36, 40],
  flareSpeed: 900,
  flareR: 26,
  flareKnock: 150,
  burn: [0, 0, 0, 3, 3, 3],
  burnDps: 6,
  /** Seconds a flare's wall of fire stays (0 = none). */
  wall: [0, 0, 0, 0, 2, 2.4],
  wallDps: 20,
  /** Extra chains turning around the wain (the Sunwheel). */
  spokes: [0, 0, 0, 0, 0, 3],
  spin: 0.9,
};

export const PICK = {
  cd: [0.95, 0.9, 0.9, 0.85, 0.8],
  dmg: [26, 34, 36, 38, 42],
  /** Half of the arc, radians. */
  half: [1.13, 1.4, 1.4, 1.4, 1.4],
  reach: [74, 76, 78, 80, 94],
  /** How much walking at a foe counts when the pick chooses between foes in reach (in units of distance). */
  lean: 34,
  smashEvery: [0, 0, 3, 3, 3],
  smashLen: 160,
  smashHalfW: 24,
  smashMul: 1.4,
  stun: 0.6,
  shards: [0, 0, 0, 3, 3],
  shardDmg: 12,
  shardRange: 110,
  back: [0, 0, 0, 0, 1],
};

export const RIME_SKILLS: Record<string, SkillDef> = {
  emberleash: {
    id: 'emberleash',
    name: 'Emberleash',
    evoName: 'Sunwheel',
    role: 'Chain',
    blurb: 'A burning chain runs from your lantern to the Emberwain. Whatever it crosses burns.',
    tiers: [
      'A burning chain joins you to the Emberwain while you are near it. Sweep it through foes.',
      'A thicker, hotter chain.',
      'Every 3 seconds a flare runs the chain, striking and shoving all it passes.',
      'A longer chain that sets foes alight.',
      'Flares leave a wall of fire along the chain.',
    ],
    evoText: 'Three more chains turn around the Emberwain like the spokes of a wheel, and all four flare.',
    evoWith: 'banked',
  },
  rimepick: {
    id: 'rimepick',
    name: 'Rimepick',
    evoName: '',
    role: 'Melee',
    blurb: 'Swings an ice pick at the nearest foe, favouring the one you walk at. It bites through any armour.',
    tiers: [
      'Swings in an arc at the nearest foe, favouring the one you walk at. Ignores armour and shields.',
      'A wider, heavier swing.',
      'Every third swing is an overhead smash that sends a shock far ahead and stuns.',
      'Foes it kills burst into three shards that strike their neighbours.',
      'Swings in front and behind at once, with a longer reach.',
    ],
    evoText: '',
    evoWith: null,
  },
};

export const RIME_PASSIVES: Record<string, PassiveDef> = {
  banked: {
    id: 'banked',
    name: 'Banked Coals',
    per: '+8% Hearthring, fire burns 6% slower',
    total: (lv) => `Hearthring ${lv * 8}% wider, the fire burns ${lv * 6}% slower`,
    evoFor: 'emberleash',
  },
  wool: {
    id: 'wool',
    name: 'Wool & Wax',
    per: '-12% Rime',
    total: (lv) => `Rime builds ${lv * 12}% slower`,
    evoFor: null,
  },
  hobnail: {
    id: 'hobnail',
    name: 'Hobnail Boots',
    per: 'less snow drag, more grip, less wind',
    total: (lv) => `Deep snow slows you ${lv * 20}% less, ${lv * 25}% more grip on ice, wind pushes ${lv * 15}% less`,
    evoFor: null,
  },
};

Object.assign(ENEMIES, RIME_ENEMIES);
Object.assign(SKILLS, RIME_SKILLS);
Object.assign(PASSIVES, RIME_PASSIVES);

/** What the Rimepass offers on its cards. Nothing here is ever offered in the Gloamfen. */
export const RIME_ACTIVES = ['emberleash', 'rimepick', 'storm', 'wisps', 'flask'];
export const RIME_STARTERS = ['emberleash', 'rimepick', 'storm'];
export const RIME_PASSIVE_POOL = ['banked', 'wool', 'hobnail', 'bright', 'quick', 'hearth'];
/** Skills, passives and enemies that exist only here. */
export const RIME_EXCLUSIVE = {
  skills: Object.keys(RIME_SKILLS),
  passives: Object.keys(RIME_PASSIVES),
  enemies: Object.keys(RIME_ENEMIES),
};

export const RIME_BOONS: Card[] = [
  { kind: 'boon', id: 'mend', title: 'Hearth Ember', tag: 'Boon', from: 0, to: 0, text: 'Restore 40% of your health.', hint: '' },
  { kind: 'boon', id: 'kindle', title: 'Kindle', tag: 'Boon · repeatable', from: 0, to: 0, text: '+4% damage for the rest of this climb. Stacks without limit.', hint: '' },
  { kind: 'boon', id: 'stoke', title: 'Stoke', tag: 'Boon · repeatable', from: 0, to: 0, text: 'The bellows roar: +25 Heat for the Emberwain.', hint: '' },
];

// ---------------------------------------------------------------------- gifts

export interface GiftDef {
  id: string;
  name: string;
  text: string;
}

export const GIFTS: GiftDef[] = [
  { id: 'gift_grate', name: 'Wide Grate', text: 'The Hearthring is 15% wider.' },
  { id: 'gift_runners', name: 'Iron Runners', text: 'The Emberwain walks 18% faster and tramples what it touches.' },
  { id: 'gift_whistle', name: 'Steam Whistle', text: 'Every 12 seconds the wain whistles: foes in the ring are thrown out and stunned.' },
  { id: 'gift_scuttle', name: 'Coal Scuttle', text: 'The fire burns 30% slower and every lump of coal gives 4 more Heat.' },
  { id: 'gift_stones', name: 'Warm Stones', text: 'Rime thaws twice as fast, and takes 3 seconds to start building when you leave the ring.' },
  { id: 'gift_lanterns', name: 'Ember Lanterns', text: 'Two lanterns on the wain throw embers at foes inside the ring.' },
  { id: 'gift_kettle', name: 'Hearth Kettle', text: 'Mend 1 health a second while you are inside the ring.' },
];

export const GIFT = {
  grate: 1.15,
  runners: 1.18,
  trample: 20,
  whistleEvery: 12,
  whistleKnock: 520,
  whistleStun: 1,
  scuttleBurn: 0.7,
  scuttleCoal: 4,
  stonesThaw: 2,
  stonesGrace: 3,
  lanternEvery: 1.2,
  lanternDmg: 20,
  kettle: 1,
};

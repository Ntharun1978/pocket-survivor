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
  // the summit plateau lies straight above the last bend
  if (u > 9600) u = 9600;
  return 170 * Math.sin(u / 620) + 90 * Math.sin(u / 260 + 1.3);
}

export function legAt(u: number): number {
  for (let i = LEGS.length - 2; i >= 0; i--) if (u >= LEGS[i]) return i;
  return 0;
}

export const WAIN = {
  speed: 18,
  /** Gait phase per unit of `walk` (a foot comes down every pi of it). */
  stride: 7.2,
  r: 26,
  heat0: 60,
  /** Heat burned per second while it walks. */
  burn: 0.7,
  /** Health mended per second inside the ring while the fire burns. */
  mend: 0.6,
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
export const HZ = {
  hail: 20,
  stomp: 21,
  bite: 22,
  swoop: 23,
  charge: 24,
  breath: 25,
  avalanche: 26,
  breach: 27,
  sweep: 28,
  floe: 29,
  boulder: 30,
  roll: 31,
  whip: 32,
  lunge: 33,
  erupt: 34,
  quench: 35,
};

/** Black ice: Wick's feet follow the stick slowly. */
export const ICE = {
  /** How fast his velocity turns toward the stick, per second (off ice it is immediate). */
  grip: 2.4,
  /** Static sheets in the Frozen Tarn: from/to (height), spacing, radius range. */
  from: 2320,
  to: 4080,
  every: 230,
  r: [52, 80],
  /** Seconds in a warm zone that melt a sheet for good, and a skater's trail. */
  melt: 10,
  trail: 9,
  trailR: 24,
};

/** Wind lanes on the Howling Shelf. */
export const WIND = {
  from: 4350,
  to: 6350,
  every: [6, 9],
  warn: 1.4,
  blow: 2.6,
  half: 90,
  push: 140,
};

export const EVENTS = {
  whiteout: { at: [3000, 8000], warn: 3, dur: 25, ring: 0.7, rime: 1.6, pressure: 1.3 },
  avalanche: { at: [5200, 9000], rumble: 2, lanes: 4, half: 75, warn: 2.2, gap: 0.9, dmg: 30, foes: 400, shove: 260 },
};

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
  /** Share of the pressure while a gatekeeper or the Coil is being fought. */
  fight: 0.3,
  /** Share of the pressure while an elite is on the road. */
  elite: 0.6,
  cap0: 22,
  capPerLeg: 5,
};

export interface Arrival {
  kind: string;
  /** Height at which this kind starts to appear. */
  from: number;
  weight: number;
  pack: [number, number];
  /** Spawn weight one pack member costs. */
  cost: number;
  /** No more than this many alive at once (the ones that wait to be hunted must not pile up). */
  max?: number;
  title: string;
  sub: string;
}

export const ARRIVALS: Arrival[] = [
  { kind: 'rimeling', from: 0, weight: 1, pack: [4, 6], cost: 0.42, title: '', sub: '' },
  { kind: 'thief', from: 600, weight: 0.3, pack: [1, 2], cost: 1.1, max: 3, title: 'Cinderthieves', sub: 'They steal the fire and run. Catch them before they reach the trees' },
  { kind: 'caller', from: 1300, weight: 0.24, pack: [1, 1], cost: 1.7, max: 2, title: 'Hailcallers', sub: 'Their hail leaves cold ground inside your ring. Go and break them' },
  { kind: 'skater', from: 2300, weight: 0.3, pack: [2, 3], cost: 0.9, max: 5, title: 'Rimeskaters', sub: 'They cut across the road and leave black ice behind them' },
  { kind: 'wing', from: 4300, weight: 0.26, pack: [1, 2], cost: 1.3, max: 3, title: 'Galewings', sub: 'They circle, then dive along a marked line. Their wake throws you' },
  { kind: 'bergback', from: 4800, weight: 0.16, pack: [1, 1], cost: 3.2, max: 2, title: 'Bergbacks', sub: 'Their plate only melts in the warmth. Lead them to the fire' },
  { kind: 'flake', from: 7000, weight: 0.16, pack: [1, 1], cost: 2.0, max: 2, title: 'Hushflakes', sub: 'Their threads shield the others. Warmth cuts a thread' },
];

// -------------------------------------------------------------------- enemies

export const RIME_ENEMIES: Record<string, EnemyDef> = {
  rimeling: { kind: 'rimeling', name: 'Rimeling', hp: 14, speed: 62, dmg: 7, r: 11, xp: 1, mass: 0.8 },
  thief: { kind: 'thief', name: 'Cinderthief', hp: 22, speed: 86, dmg: 5, r: 12, xp: 3, mass: 0.9 },
  caller: { kind: 'caller', name: 'Hailcaller', hp: 40, speed: 40, dmg: 6, r: 14, xp: 4, mass: 1.4 },
  bergback: { kind: 'bergback', name: 'Bergback', hp: 150, speed: 30, dmg: 18, r: 22, xp: 8, mass: 6 },
  skater: { kind: 'skater', name: 'Rimeskater', hp: 26, speed: 120, dmg: 9, r: 11, xp: 3, mass: 1 },
  maw: { kind: 'maw', name: 'Driftmaw', hp: 60, speed: 70, dmg: 8, r: 16, xp: 6, mass: 2.5 },
  flake: { kind: 'flake', name: 'Hushflake', hp: 30, speed: 50, dmg: 0, r: 12, xp: 5, mass: 0.7 },
  wing: { kind: 'wing', name: 'Galewing', hp: 34, speed: 150, dmg: 10, r: 13, xp: 4, mass: 0.9 },
  quencher: { kind: 'quencher', name: 'The Quencher', hp: 2000, speed: 34, dmg: 20, r: 30, xp: 60, mass: 12, elite: true },
  stag: { kind: 'stag', name: 'The Whitestag', hp: 3000, speed: 60, dmg: 22, r: 26, xp: 70, mass: 12, elite: true },
  tarnmother: { kind: 'tarnmother', name: 'Tarnmother', hp: 3400, speed: 150, dmg: 20, r: 44, xp: 0, mass: 40, boss: true },
  auldcairn: { kind: 'auldcairn', name: 'Auld Cairn', hp: 8000, speed: 38, dmg: 24, r: 42, xp: 0, mass: 40, boss: true },
  vhaldrim: { kind: 'vhaldrim', name: 'Vhaldrim, the Winter Coil', hp: 22000, speed: 120, dmg: 22, r: 34, xp: 0, mass: 40, boss: true },
  coilseg: { kind: 'coilseg', name: 'the Winter Coil', hp: 1, speed: 0, dmg: 12, r: 24, xp: 0, mass: 40 },
  coilegg: { kind: 'coilegg', name: 'Rime egg', hp: 70, speed: 0, dmg: 0, r: 14, xp: 2, mass: 40 },
};

export const BERG = { plate: 0.2, melt: 1.5, regrow: 3, stompEvery: 5, stompR: 96, stompW: 58, stompWarn: 1.0, stompDmg: 18, near: 230 };
export const SKATER = { line: 0.6, pass: 300, speedMul: 2.1, rest: 1.1, dropEvery: 40 };
export const MAW = { from: 6500, to: 8450, every: 230, ahead: [260, 520], wake: 1.5, biteR: 60, biteWarn: 0.7, biteDmg: 20, trigger: 60, hopEvery: 1.7, hop: 120, hopR: 34, hopWarn: 0.6, hopDmg: 16 };
export const FLAKE = { reach: 200, links: 3, shield: 0.4, near: 240, far: 320, every: 0.3 };
export const WING = { orbit: 230, circle: [2.4, 4], warn: 1.0, half: 34, len: 440, dive: 0.45, shove: 260, dmg: 10 };
export const QUENCH = {
  at: 3600,
  inhale: 2.2,
  pull: 62,
  drain: 3,
  drainR: 320,
  stagger: 180,
  staggerT: 2.5,
  staggerMul: 1.5,
  warn: 1.0,
  len: 360,
  half: 62,
  dmg: 20,
  rime: 50,
  ringMul: 0.55,
  ringT: 6,
  rest: 2,
};
export const STAG = { at: 7400, charges: 3, warn: 0.7, len: 520, half: 26, dash: 0.5, dmg: 22, pillarEvery: 62, pillarR: 20, pillarT: 8, melt: 1, rest: 2.5 };

export const TARN = {
  at: 4200,
  /** Centre of the lake above the gate, and its radius. */
  ahead: 440,
  r: 380,
  under: 0.3,
  crackR: 70,
  crackWarn: 1.0,
  crackDmg: 24,
  up: 4.2,
  fanAt: 0.6,
  fan: 5,
  fanSpread: 0.9,
  shotSpeed: 210,
  shotDmg: 12,
  sweepAt: 1.6,
  sweepR: 112,
  sweepW: 60,
  sweepWarn: 1.0,
  sweepDmg: 22,
  holeR: 60,
  holeT: 12,
  holeRime: 40,
  holeSlow: 0.6,
  floes: 3,
  floeHalf: 40,
  floeWarn: 1.2,
  floeGap: 0.5,
  floeDmg: 20,
  undertow: 3,
  undertowPull: 78,
  spiral: 6,
  maxHp: 10,
};

export const CAIRN = {
  at: 8600,
  ahead: 240,
  cold: 0.5,
  boulders: 3,
  boulderR: 56,
  boulderWarn: 1.1,
  boulderDmg: 22,
  blockR: 26,
  blockT: 10,
  bands: [92, 152, 212],
  bandW: 44,
  bandWarn: [0.9, 1.45, 2.0],
  bandDmg: 22,
  rollWarn: 0.9,
  rollLen: 430,
  rollHalf: 40,
  rollSpeed: 430,
  rollDmg: 28,
  rebounds: 2,
  reboundWarn: 0.7,
  scatter: 3,
  scatterMul: 2,
  steal: 12,
};

export const COIL = {
  /** The body can bruise Wick this often at most. */
  touchEvery: 1.2,
  /** The plateau: its centre above the last stop of the wain, and its radius. */
  ahead: 450,
  r: 400,
  /** Edge of the paving: as far out as Wick can go during the fight. */
  rim: 520,
  segs: 15,
  gap: 40,
  segMul: 0.35,
  r1: 330,
  r2: 215,
  speed: 120,
  intro: 3.4,
  brazierR: 250,
  brazierLight: 1.2,
  brazierCost: 10,
  brazierT: 20,
  brazierWarm: 110,
  brazierBurnR: 130,
  brazierBurn: 40,
  breathWarn: 1.1,
  breathSweep: 2.8,
  breathArc: 1.57,
  /** The beam starts this far (radians) behind Wick, on the side it turns away from. */
  breathLead: 0.4,
  breathLen: 400,
  breathHalf: 22,
  breathDmg: 14,
  breathRime: 30,
  whipR: 95,
  whipWarn: 1.1,
  whipDmg: 22,
  spineWarn: 1.0,
  spineSpeed: 190,
  spineDmg: 12,
  lungeWarn: 1.2,
  lungeHalf: 36,
  lungeSpeed: 520,
  lungeDmg: 26,
  eggs: 3,
  eggHatch: 5,
  eggBrood: 4,
  quenchR: 90,
  quenchWarn: 1.2,
  quenchDmg: 20,
  eruptR: 80,
  eruptWarn: 1.15,
  eruptGap: 0.8,
  eruptDmg: 24,
  stillWarn: 4,
  stillDmg: 60,
  stillEvery: 30,
  spent: 6,
  spentMul: 2,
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

/** Thawburst. Index 0..4 = tiers 1..5, index 5 = Geyser Heart. */
export const THAW = {
  dmg: [100, 125, 140, 155, 180, 210],
  r: [150, 150, 155, 160, 230, 230],
  /** Charge per second by the fire, and out in the cold. */
  warm: [20, 20, 25, 25, 25, 28],
  cold: 34,
  /** Released at Chilled or worse, it hits this much harder. */
  over: 1.5,
  min: 15,
  burn: [0, 3, 3, 3, 3, 3],
  burnDps: 8,
  cloud: [0, 0, 0, 3, 3, 3],
  cloudSlow: 0.4,
  hold: [0, 0, 0, 0, 2, 2],
  geysers: 3,
  geyserGap: 74,
  geyserR: 92,
  geyserMul: 0.6,
  jetEvery: 1,
  jetDmg: 45,
  jetRange: 300,
};

/** Coalpot. Index 0..4 = tiers 1..5. */
export const POT = {
  cd: [9, 9, 6, 6, 4.5],
  live: [1, 1, 2, 2, 3],
  r: [70, 85, 85, 85, 85],
  dur: [6, 8, 9, 9, 12],
  dps: [8, 10, 10, 12, 14],
  burst: [0, 0, 0, 40, 46],
  burstR: 110,
  coal: [0, 0, 0, 0, 0.15],
  coalHeat: 5,
};

export const RIME_SKILLS: Record<string, SkillDef> = {
  thawburst: {
    id: 'thawburst',
    name: 'Thawburst',
    evoName: 'Geyser Heart',
    role: 'Risk',
    blurb: 'The cold charges it. Step back into the warmth and it bursts into scalding steam around you.',
    tiers: [
      'Charges fast in the cold and slowly by the fire. Bursts when you return to warmth; harder if you came back Chilled.',
      'The steam scalds: foes burn for 3 seconds.',
      'Charges much faster by the fire.',
      'Each burst leaves a cloud that slows foes for 3 seconds.',
      'A far wider burst that clears all your Rime and holds it off for 2 seconds.',
    ],
    evoText: 'Three geysers erupt along your way back in, and every second in the cold a scalding jet strikes the nearest foe.',
    evoWith: 'wool',
  },
  coalpot: {
    id: 'coalpot',
    name: 'Coalpot',
    evoName: '',
    role: 'Ground',
    blurb: 'Sets down a pot of live coals: a small circle of warmth that burns foes and keeps the Rime off you.',
    tiers: [
      'Every 9 seconds, a coalpot where you stand: warm ground for 6 seconds that burns foes.',
      'A wider circle that lasts 8 seconds.',
      'Two pots at a time.',
      'A pot bursts when it goes out.',
      'Three pots, and foes that die beside one may leave a coal.',
    ],
    evoText: '',
    evoWith: null,
  },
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
    evoFor: 'thawburst',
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
export const RIME_ACTIVES = ['emberleash', 'rimepick', 'thawburst', 'coalpot', 'storm', 'wisps', 'flask'];
export const RIME_STARTERS = ['emberleash', 'rimepick', 'thawburst'];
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
  { id: 'gift_kettle', name: 'Hearth Kettle', text: 'The fire mends you three times as fast inside the ring.' },
];

export const GIFT = {
  /** Health mended when a gift is taken (the wain rests). */
  rest: 30,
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
  kettle: 1.2,
};

/**
 * The difficulty dials as the Rimepass uses them. Wick is tied to the Hearthring and cannot
 * outrun a crowd the way he can in open ground, so the crowd, its health and its bite grow
 * less here than the shared values; elites and gatekeepers keep the shared pace and tempo.
 */
export const RIME_DIFFICULTY = [
  {},
  { spawn: 1.3, cap: 1.25, tough: 1.15, hurt: 1.1 },
  { spawn: 1.6, cap: 1.5, tough: 1.3, hurt: 1.2 },
] as const;

import type { Sim } from '../../sim/sim';
import type { BossBrain } from '../../sim/bossfw';
import { CACHE, COIL, ICE, LEGS, ROAD, roadX, WAIN } from './data';

/** The Emberwain: the walking hearth Wick escorts up the pass. */
export interface Wain {
  x: number;
  y: number;
  /** Height climbed. */
  u: number;
  heat: number;
  /** Radius of the Hearthring right now. */
  ring: number;
  moving: boolean;
  /** Why it stands still: '' (walking), 'far' (Wick is outside the ring), 'station', 'gate', 'end'. */
  halt: string;
  /** Counts up while it walks (leg animation, footfalls). */
  walk: number;
  /** Seconds since coal last reached the firebox (the fire flares). */
  fed: number;
  /** Debounce for starting and stopping. */
  sw: number;
  /** A short-lived multiplier on the ring (a whiteout, an elite's breath). */
  ringMul: number;
}

export interface Cache {
  id: number;
  x: number;
  y: number;
  u: number;
  /** Icebound caches must be thawed inside the ring; coal caches are simply walked onto. */
  ice: boolean;
  open: boolean;
  /** Seconds thawed so far. */
  thaw: number;
}

/** A lump of coal on its way from Wick's hand to the firebox. */
export interface Spark {
  x: number;
  y: number;
  t: number;
  dur: number;
  heat: number;
}

/** Cold ground left by hail: Rime builds on it even inside the ring. */
export interface Patch {
  id: number;
  x: number;
  y: number;
  r: number;
  /** Negative while the hail is still falling. */
  t: number;
  dur: number;
}

/** A pack of Rimelings shares the moment it closes its circle. */
export interface Pack {
  n: number;
  arrived: number;
  closeAt: number;
}

export interface Chain {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** The chain from Wick to the wain (the others are the Sunwheel's spokes or run to pots). */
  main: boolean;
}

export interface Flare {
  chain: number;
  p: number;
  hit: number[];
}

/** What the passives and Waystone gifts have changed. */
export interface Mods {
  ring: number;
  speed: number;
  burn: number;
  coalBonus: number;
  rimeGain: number;
  thaw: number;
  grace: number;
  snow: number;
  grip: number;
  wind: number;
  kettle: number;
  trample: number;
  whistle: boolean;
  lanterns: boolean;
}

/** A circle of warmth: the Hearthring, a Coalpot, a lit sky-brazier. */
export interface Zone {
  x: number;
  y: number;
  r: number;
}

/** Black ice. Static sheets lie on the Tarn; skaters leave short-lived trails. */
export interface Ice {
  id: number;
  x: number;
  y: number;
  r: number;
  t: number;
  /** Infinity for a sheet that only warmth removes. */
  dur: number;
  /** Seconds spent in warmth so far. */
  melt: number;
}

/** A gust across the pass: streaks first, then it blows. */
export interface Wind {
  id: number;
  y: number;
  dir: number;
  t: number;
  half: number;
}

/** Something the hero cannot walk through: an ice pillar, a boulder, the Skyhearth. */
export interface Block {
  id: number;
  x: number;
  y: number;
  r: number;
  t: number;
  dur: number;
  kind: string;
  melt: number;
}

/** A Driftmaw still buried under the road. */
export interface Maw {
  id: number;
  x: number;
  y: number;
  /** Seconds of warmth it has felt (it steams, then wakes). */
  wake: number;
  /** Counts down once it has been stepped on (the bite is on its way). */
  bite: number;
}

export interface Thread {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export interface Pot {
  id: number;
  x: number;
  y: number;
  r: number;
  t: number;
  dur: number;
  tick: number;
}

/** Open water where the Tarnmother broke through. */
export interface Hole {
  id: number;
  x: number;
  y: number;
  r: number;
  t: number;
  dur: number;
}

export interface Brazier {
  x: number;
  y: number;
  /** Seconds of fire left. */
  lit: number;
  /** Seconds Wick has stood beside it. */
  stand: number;
}

/** Damage that lands a moment after it was decided (a geyser on its way up). */
export interface Delayed {
  t: number;
  x: number;
  y: number;
  r: number;
  dmg: number;
  src: string;
  k: string;
}

/** What the view needs to know about the Winter Coil beyond its body parts. */
export interface CoilState {
  cx: number;
  cy: number;
  head: number;
  /** Frost breath: 0 off, 1 warning, 2 burning. */
  beam: number;
  beamA: number;
  beamDir: number;
  /** Radians the beam has still to turn. */
  beamLeft: number;
  /** Run clock when the body last bruised Wick. */
  touchAt: number;
  /** 0..1 while the spines charge. */
  glow: number;
  under: boolean;
  /** Seconds of Stillwinter warning gone by (0 = none). */
  still: number;
  spent: number;
}

export interface RimeState {
  wain: Wain;
  zones: Zone[];
  /** Where the Hearthring is centred (the wain, unless something has stolen the fire). */
  ringX: number;
  ringY: number;
  ice: Ice[];
  onIce: boolean;
  winds: Wind[];
  windT: number;
  blocks: Block[];
  maws: Maw[];
  mawNext: number;
  threads: Thread[];
  shielded: Set<number>;
  threadT: number;
  pots: Pot[];
  holes: Hole[];
  braziers: Brazier[];
  delayed: Delayed[];
  /** A shove on Wick that dies away (an avalanche, a Galewing's wake). */
  pushX: number;
  pushY: number;
  /** A steady pull on Wick for this step (an inhale, an undertow, the wind). */
  dragX: number;
  dragY: number;
  /** Whiteout: seconds left of the warning and of the storm. */
  whiteWarn: number;
  white: number;
  /** Avalanche: seconds since the rumble began (-1 = none), lanes still to fall, their places. */
  avalT: number;
  avalLanes: number[];
  avalN: number;
  /** The ring is choked (a Quencher's breath). */
  chokeT: number;
  /** Auld Cairn holds the fire. */
  stealT: number;
  stealId: number;
  /** Rime is held off (a tier-five Thawburst). */
  holdT: number;
  brains: Map<number, BossBrain<any>>;
  /** Which fight is on: '' | 'tarn' | 'cairn' | 'coil'. */
  fight: string;
  fightDone: number;
  coil: CoilState | null;
  summit: boolean;
  webbed: boolean;
  rime: number;
  /** 0 clear, 1 chilled, 2 numb, 3 frostbite. */
  rimeStage: number;
  warm: boolean;
  /** Seconds outside the warmth before Rime starts (Warm Stones). */
  graceT: number;
  biteT: number;
  onRoad: boolean;
  caches: Cache[];
  sparks: Spark[];
  patches: Patch[];
  packs: Pack[];
  chains: Chain[];
  flares: Flare[];
  gifts: string[];
  mods: Mods;
  /** Height the wain may not pass yet (a station or a gate). */
  limit: number;
  leg: number;
  legT: number;
  lowWarned: boolean;
  whistleT: number;
  lanternT: number;
  /** A gift is waiting to be chosen at this station. */
  stationOpen: boolean;
  stationsDone: number;
  // run statistics
  heatMin: number;
  coal: number;
  stolen: number;
  thawed: number;
  iceOpened: number;
}

export function rs(sim: Sim): RimeState {
  return sim.ms as RimeState;
}

/** Where the coal and icebound caches lie: the same places on every climb. */
export function cacheLayout(nextId: () => number): Cache[] {
  const out: Cache[] = [];
  let side = 1;
  for (let u = CACHE.first; u < ROAD.total - 200; u += CACHE.every) {
    // keep stations and gates clear
    if (LEGS.some((g) => g > 0 && Math.abs(g - u) < 140)) continue;
    const off = 150 + (((u * 0.618) % 1) + 1) % 1 * 180;
    out.push({ id: nextId(), x: roadX(u) + side * off, y: -u, u, ice: false, open: false, thaw: 0 });
    side = -side;
  }
  let iside = -1;
  for (let u = CACHE.iceFrom; u < ROAD.total - 300; u += CACHE.iceEvery) {
    if (LEGS.some((g) => g > 0 && Math.abs(g - u) < 180)) continue;
    const off = 96 + (((u * 0.382) % 1) + 1) % 1 * 40;
    out.push({ id: nextId(), x: roadX(u) + iside * off, y: -u, u, ice: true, open: false, thaw: 0 });
    iside = -iside;
  }
  return out;
}

/** The sheets of black ice on the Frozen Tarn: the same on every climb. */
export function iceLayout(nextId: () => number): Ice[] {
  const out: Ice[] = [];
  let k = 0;
  for (let u = ICE.from; u < ICE.to; u += ICE.every, k++) {
    const f = (((u * 0.7548) % 1) + 1) % 1;
    const g = (((u * 0.5698) % 1) + 1) % 1;
    const off = (k % 3 === 0 ? 0 : k % 3 === 1 ? -1 : 1) * (60 + f * 120);
    out.push({ id: nextId(), x: roadX(u) + off, y: -u, r: ICE.r[0] + g * (ICE.r[1] - ICE.r[0]), t: 0, dur: Infinity, melt: 0 });
  }
  return out;
}

export function newState(sim: Sim): RimeState {
  const ring = WAIN.ringBase + WAIN.ringPerHeat * WAIN.heat0;
  const cx = roadX(ROAD.total);
  const cy = -(ROAD.total + COIL.ahead);
  return {
    wain: { x: roadX(0), y: 0, u: 0, heat: WAIN.heat0, ring, moving: false, halt: '', walk: 0, fed: 9, sw: 0, ringMul: 1 },
    zones: [{ x: roadX(0), y: 0, r: ring }],
    ringX: roadX(0),
    ringY: 0,
    ice: iceLayout(() => sim.id()),
    onIce: false,
    winds: [],
    windT: 4,
    blocks: [{ id: sim.id(), x: cx, y: cy, r: 40, t: 0, dur: Infinity, kind: 'skyhearth', melt: 0 }],
    maws: [],
    mawNext: 0,
    threads: [],
    shielded: new Set(),
    threadT: 0,
    pots: [],
    holes: [],
    braziers: [0, 1, 2].map((k) => {
      const a = -Math.PI / 2 + (k * Math.PI * 2) / 3;
      return { x: cx + Math.cos(a) * COIL.brazierR, y: cy + Math.sin(a) * COIL.brazierR, lit: 0, stand: 0 };
    }),
    delayed: [],
    pushX: 0,
    pushY: 0,
    dragX: 0,
    dragY: 0,
    whiteWarn: 0,
    white: 0,
    avalT: -1,
    avalLanes: [],
    avalN: 0,
    chokeT: 0,
    stealT: 0,
    stealId: 0,
    holdT: 0,
    brains: new Map(),
    fight: '',
    fightDone: 0,
    coil: null,
    summit: false,
    webbed: false,
    rime: 0,
    rimeStage: 0,
    warm: true,
    graceT: 0,
    biteT: 0,
    onRoad: true,
    caches: cacheLayout(() => sim.id()),
    sparks: [],
    patches: [],
    packs: [],
    chains: [],
    flares: [],
    gifts: [],
    mods: { ring: 1, speed: 1, burn: 1, coalBonus: 0, rimeGain: 1, thaw: 1, grace: 0, snow: 1, grip: 1, wind: 1, kettle: 0, trample: 0, whistle: false, lanterns: false },
    limit: Infinity,
    leg: 0,
    legT: 0,
    lowWarned: false,
    whistleT: 0,
    lanternT: 0,
    stationOpen: false,
    stationsDone: 0,
    heatMin: WAIN.heat0,
    coal: 0,
    stolen: 0,
    thawed: 0,
    iceOpened: 0,
  };
}

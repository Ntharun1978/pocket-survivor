import type { Sim } from '../../sim/sim';
import { CACHE, LEGS, ROAD, roadX, WAIN } from './data';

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

export interface RimeState {
  wain: Wain;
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

export function newState(sim: Sim): RimeState {
  return {
    wain: { x: roadX(0), y: 0, u: 0, heat: WAIN.heat0, ring: WAIN.ringBase + WAIN.ringPerHeat * WAIN.heat0, moving: false, halt: '', walk: 0, fed: 9, sw: 0, ringMul: 1 },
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

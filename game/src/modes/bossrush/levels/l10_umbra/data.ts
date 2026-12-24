// Level 10 — Umbra, the Wick Unmade. Every number of the fight lives here.

export const ID = 'umbra';
export const ARENA_R = 640;

/** Hazard kinds (level 10 owns 1000..1099). */
export const HZ = {
  /** Mirror mark at Umbra's feet. */
  mirrorSelf: 1001,
  /** Mirror mark at Wick's feet. */
  mirrorHero: 1002,
  beam: 1003,
  ash: 1004,
  snuff: 1005,
  hands: 1006,
  door: 1007,
  /** Lights Out: the whole floor (dealt by the level, which knows whether the light caught Umbra). */
  lightsOut: 1008,
} as const;

export const BOSS = {
  /** The design table's base health. */
  designHp: 30000,
  /**
   * Health as tuned: the measured damage of an ordinary late-run build
   * (Stormcall evolved, two more tier-5 powers, level ~26) is about 750 per
   * second against Umbra, so the table's 30000 would last 40 s. 8 x the
   * base gives the 4-5 minute target alone; whole descents are
   * tuned on top of that by BOSS_HP_MUL in the mode's shared data.ts.
   */
  hp: 240000,
  r: 30,
  /** Touching the shadow hurts (it never charges: it is always avoidable). */
  contact: 14,
  intro: 3.2,
  phases: [0.75, 0.5, 0.25],
  rest: [0.9, 1.4] as [number, number],
  /** Invulnerable this long when a phase begins (the arena transforms). */
  phaseGuard: 1.2,
  /** Easing rate of the Mirrorstep (P1) and of the everywhere-step (P4). Higher = less lag. */
  mirrorK: [3.2, 0, 0, 5.5],
  /** After a blink its touch does nothing for this long: it may have landed on Wick. */
  blinkGrace: 0.6,
  /** Phases 3 and 4 begin with a pause as long as the phase banner (2 s), so no mark is hidden behind it. */
  bannerRest: 2.1,
  /** Walking speeds: P2 creep between attacks, P2 stalk, P3 anchor drift. */
  creep: 46,
  stalk: 116,
  anchor: 90,
};

export const MIRROR = { r: 70, warn: 1.0, dmg: 22, gap4: 0.6 };
export const BEAM = { w: 26, warn: 1.1, dmg: 26, blinkLead: 0.22 };
export const ASH = { r: 36, warn: 0.8, dmg: 16, spacing: 40, lay: 0.075, past: 2.0, live: 1.2, liveEvery: 0.24 };
export const STALK = { time: 3.0 };
export const SNUFF = { r: 92, warn: 1.0, dmg: 20 };
export const HANDS = { r: 44, warn: 0.8, dmg: 18, step: 82, waves: 4, gap: 0.3, spacing: 150 };
export const DOORS = { n: 10, w: 38, warn: 1.2, dmg: 24, gap: 0.5, lanes: 4 };
/**
 * Lights Out: Umbra must stand within `pinR` of a lit lamp when it lands. It
 * is Wick's exact mirror by then, so Wick must stand within `pinR` of the
 * opposite place. `pin`: seconds the light holds it, `open`: damage taken meanwhile.
 */
export const LIGHTS = { warn: 2.8, dmg: 46, every: 25, pinR: 66, pin: 2.4, open: 1.5 };
export const LAMP = {
  /** Lamps stand at this distance from the centre (inside the P4 ring). */
  ring: 200,
  /** Standing this close relights an unlit lamp... */
  reach: 58,
  /** ...after this long. */
  relight: 1.0,
  /** A lit lamp's circle that Umbra will not enter (P2 onward). */
  keep: 96,
};
/** P4: the floor cracks and the walkable ring shrinks to this radius. */
export const RING = { r: 300, shrink: 4.5 };
/** Darkness by phase (0 = none), and during Lights Out. Only the view reads it. */
export const DARK = [0, 0.78, 0.3, 0.6];
export const DARK_LO = 0.94;

export const DOOR_NAMES = ['Mossjaw', 'the Tallow Abbess', 'Sexton Marrowbell', 'Sir Pellam', 'Veyra', 'Grist', 'Canticle', 'Mother Sorrel', 'the Wyrd Three', 'Umbra'];

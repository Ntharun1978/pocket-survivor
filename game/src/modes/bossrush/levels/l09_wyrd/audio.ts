// How the Loom Room sounds: wood, stone, steel and string.
//
// Effects: Brannoch is stone on oak (low, slow), Síle is steel (a needle's
// ring, a swish), Old Murrin is string (a wheel's whirr, a line drawn up until
// it sings, a snap). When a turn begins its sister is named by her own three
// notes, so the ear can follow the crown too; the phase-three count is three
// knocks of the loom, one in each sister's voice.
//
// Music 'br_wyrd': a round for three voices in B Dorian, a slip jig (9/8,
// 90 to 116 to the dotted crotchet), over the clack of a loom and a low
// bodhrán. Each sister has a four-bar tune over the same four chords
// (Bm D A E): Brannoch's is a slow bowed bass in dotted crotchets, Síle's a
// tin whistle in running quavers, Murrin's a hurdy-gurdy in long bent notes.
// While the fight is cool they take turns, one tune at a time. As it heats up
// the others begin to hum along, and at the end all three are sung at once and
// the round closes on itself, as the sisters do.
// What sets it apart from the other nine: the only 9/8, the only round, the
// only bright mode, the loom for a drum kit, and form that follows the fight.
import { note, type Song, type StepCtx } from '../../../../audio/music';
import type { Recipe, SfxSpec } from '../../../../audio/sfx';
import { bell, choirNote, clamp, fmBell, glide, kick, mtof, noiseHit, padNote, pluck, swell, tone, type Voice } from '../../../../audio/synth';
import type { LevelAudio } from '../../contract';
import { HZ, SIS_KINDS, SIS_NAMES } from './sim';

const smooth = (x: number, a: number, b: number): number => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

// ------------------------------------------------------------- instruments

/** The loom's frame struck by its beam: a dry oak knock. */
function oak(v: Voice, t: number, f: number, peak: number, rnd: () => number): void {
  tone(v, 'triangle', f, f * 0.72, t, 0.001, 0.07, peak, v.out, 0.05);
  tone(v, 'sine', f * 2.76, f * 2.4, t, 0.001, 0.03, peak * 0.4);
  noiseHit(v, 'white', 'bandpass', f * 5, f * 4, 2.5, t, 0.0006, 0.02, peak * 0.6, v.out, rnd);
}

/** The shuttle thrown across the warp. */
function shuttle(v: Voice, t: number, d: number, peak: number, up: boolean, rnd: () => number): void {
  noiseHit(v, 'pink', 'bandpass', up ? 900 : 2600, up ? 2600 : 900, 2.2, t, d * 0.45, d * 0.55, peak, v.out, rnd);
}

/** A string drawn tighter: its pitch climbs while it shivers. */
function tighten(v: Voice, f0: number, f1: number, t: number, d: number, peak: number): void {
  const g = v.gain(0);
  swell(g.gain, t, peak, d * 0.7, d * 0.2, d * 0.15);
  const lp = v.filter('lowpass', 2600, 1.2, g);
  const o = v.osc('sawtooth', f0, t, t + d * 1.05 + 0.03, lp);
  glide(o.frequency, t, f0, f1, d);
  const vib = v.gain(f0 * 0.02, o.frequency);
  v.osc('sine', 17, t, t + d * 1.05 + 0.03, vib);
}

/** Brannoch's voice: a bowed bass, thick and slow to speak. */
function bowBass(v: Voice, f: number, t: number, d: number, peak: number): void {
  const g = v.gain(0);
  swell(g.gain, t, peak, 0.05, Math.max(0.03, d - 0.16), 0.14);
  const lp = v.filter('lowpass', 620, 1.4, g);
  v.osc('sawtooth', f, t, t + d + 0.08, lp);
  v.osc('sawtooth', f * 1.004, t, t + d + 0.08, lp);
  // an octave up in triangle, so a phone's speaker still carries the tune
  v.osc('triangle', f * 2, t, t + d + 0.08, v.gain(0.55, g));
}

/** Síle's voice: a tin whistle, a chiff and a clean tone. */
function whistle(v: Voice, f: number, t: number, d: number, peak: number, rnd: () => number, cut: boolean): void {
  const g = v.gain(0);
  swell(g.gain, t, peak, 0.012, Math.max(0.02, d - 0.05), 0.05);
  const o = v.osc('sine', f, t, t + d + 0.05, g);
  v.osc('triangle', f, t, t + d + 0.05, v.gain(0.35, g));
  // a cut: the finger flicks a note above
  if (cut) {
    o.frequency.setValueAtTime(f * 1.19, t);
    o.frequency.setValueAtTime(f, t + 0.028);
  }
  noiseHit(v, 'white', 'bandpass', f * 2, f * 2, 3, t, 0.004, 0.035, peak * 0.5, v.out, rnd);
}

/** Murrin's voice: a hurdy-gurdy, buzzing, sliding up into every note. */
function gurdy(v: Voice, f: number, t: number, d: number, peak: number): void {
  const g = v.gain(0);
  swell(g.gain, t, peak, 0.07, Math.max(0.03, d - 0.2), 0.16);
  const bp = v.filter('bandpass', 1250, 0.9, g);
  const lp = v.filter('lowpass', 1500, 0.8, v.gain(0.5, g));
  for (const det of [-6, 6]) {
    const o = v.osc('sawtooth', f, t, t + d + 0.1, bp);
    o.connect(lp);
    o.detune.value = det;
    glide(o.frequency, t, f * 0.955, f, 0.09);
  }
}

const VOICE = [bowBass, whistle, gurdy] as const;
/** Each sister's name in three notes (B, F#, and where she goes from there). */
const CALL: number[][] = [
  [47, 54, 47],
  [83, 90, 88],
  [66, 71, 69],
];

function call(v: Voice, who: number, t: number, step: number, p: number, peak: number, rnd: () => number): void {
  CALL[who].forEach((m, i) => {
    const f = mtof(m) * p;
    const d = i === 2 ? step * 2 : step;
    if (who === 1) whistle(v, f, t + i * step, d, peak, rnd, i === 0);
    else (VOICE[who] as typeof bowBass)(v, f, t + i * step, d, peak);
  });
}

// ------------------------------------------------------------------ effects

const S = (gap: number, max: number, len: number, gain: number, jitter: number, prio: number): SfxSpec => ({ gap, max, len, gain, jitter, prio });

export const WYRD_SFX: Record<string, [Recipe, SfxSpec]> = {
  // ---- whose turn it is
  br_wyrd_turn_b: [
    (v, { p, rnd }) => {
      oak(v, v.t, 150 * p, 0.4, rnd);
      call(v, 0, v.t, 0.1, p, 0.28, rnd);
    },
    S(200, 1, 0.75, 0.7, 0, 2),
  ],
  br_wyrd_turn_s: [(v, { p, rnd }) => call(v, 1, v.t, 0.065, p, 0.16, rnd), S(200, 1, 0.55, 0.7, 0, 2)],
  br_wyrd_turn_m: [(v, { p, rnd }) => call(v, 2, v.t, 0.11, p, 0.34, rnd), S(200, 1, 0.8, 0.7, 0, 2)],
  // ---- Brannoch
  // the hammer goes up: oak groans, stone scrapes off the floor
  br_wyrd_lift: [
    (v, { p, rnd }) => {
      const t = v.t;
      tone(v, 'sawtooth', 62 * p, 118 * p, t, 0.25, 0.5, 0.16, v.filter('lowpass', 700, 3));
      noiseHit(v, 'brown', 'bandpass', 260 * p, 760 * p, 1.6, t, 0.2, 0.5, 0.7, v.out, rnd);
      for (let i = 0; i < 4; i++) oak(v, t + 0.05 + i * 0.13 + rnd() * 0.03, (240 + i * 34) * p, 0.1, rnd);
    },
    S(300, 1, 1.0, 0.75, 20, 2),
  ],
  // and comes down
  br_wyrd_slam: [
    (v, { p, rnd }) => {
      const t = v.t;
      kick(v, t, 0.45);
      tone(v, 'sine', 92 * p, 34 * p, t + 0.012, 0.004, 0.5, 0.34, v.out, 0.25);
      oak(v, t, 236 * p, 0.42, rnd);
      noiseHit(v, 'brown', 'lowpass', 1500 * p, 160 * p, 0.8, t, 0.002, 0.5, 0.8, v.out, rnd);
      for (let i = 0; i < 6; i++) noiseHit(v, 'white', 'bandpass', (700 + rnd() * 1500) * p, 600 * p, 3, t + 0.06 + rnd() * 0.32, 0.001, 0.04, 0.2, v.out, rnd);
    },
    S(120, 2, 0.8, 0.85, 40, 3),
  ],
  // the quake runs out: stone splitting, a rumble under it
  br_wyrd_quake: [
    (v, { p, rnd }) => {
      const t = v.t;
      kick(v, t, 0.6);
      noiseHit(v, 'brown', 'lowpass', 420 * p, 130 * p, 0.9, t, 0.03, 1.4, 0.9, v.out, rnd);
      tone(v, 'triangle', 74 * p, 48 * p, t, 0.02, 1.2, 0.3);
      for (let i = 0; i < 9; i++) oak(v, t + 0.08 + i * 0.1 + rnd() * 0.04, (190 + rnd() * 160) * p, 0.16, rnd);
    },
    S(400, 1, 1.6, 0.8, 20, 3),
  ],
  br_wyrd_crack: [
    (v, { p, rnd }) => {
      const t = v.t;
      tone(v, 'sine', 130 * p, 46 * p, t, 0.002, 0.2, 0.45, v.out, 0.1);
      noiseHit(v, 'white', 'bandpass', 1700 * p, 500 * p, 1.4, t, 0.001, 0.13, 0.45, v.out, rnd);
    },
    S(70, 3, 0.35, 0.6, 90, 1),
  ],
  // ---- Síle
  // the needle comes level: steel drawn, a point of ringing light
  br_wyrd_aim: [
    (v, { p, rnd }) => {
      const t = v.t;
      noiseHit(v, 'white', 'bandpass', 2600 * p, 5600 * p, 4, t, 0.05, 0.12, 0.22, v.out, rnd);
      fmBell(v, 1480 * p, t + 0.06, 0.5, 0.2, 2.41, 0.9);
      fmBell(v, 2217 * p, t + 0.1, 0.35, 0.09, 2.41, 0.6);
    },
    S(100, 2, 0.75, 1.0, 10, 2),
  ],
  br_wyrd_dash: [
    (v, { p, rnd }) => {
      const t = v.t;
      noiseHit(v, 'pink', 'bandpass', 700 * p, 4200 * p, 1.6, t, 0.02, 0.16, 0.6, v.out, rnd);
      tone(v, 'triangle', 420 * p, 1500 * p, t, 0.004, 0.1, 0.18, v.out, 0.08);
      // the pin goes into the boards and quivers
      oak(v, t + 0.09, 430 * p, 0.3, rnd);
      const g = v.gain(0);
      swell(g.gain, t + 0.09, 0.13, 0.004, 0.02, 0.3);
      const o = v.osc('sine', 1180 * p, t + 0.09, t + 0.46, g);
      v.osc('sine', 31, t + 0.09, t + 0.46, v.gain(70, o.frequency));
    },
    S(90, 3, 0.55, 0.75, 30, 2),
  ],
  // ---- Old Murrin
  // the wheel turns, a string is drawn up and up
  br_wyrd_spin: [
    (v, { p, rnd }) => {
      const t = v.t;
      tighten(v, 185 * p, 494 * p, t, 0.95, 0.2);
      tighten(v, 277 * p, 740 * p, t, 0.95, 0.09);
      for (let i = 0; i < 9; i++) noiseHit(v, 'white', 'bandpass', 1500 * p, 1200 * p, 5, t + 0.9 * (1 - Math.pow(1 - i / 9, 1.6)), 0.001, 0.02, 0.18, v.out, rnd);
    },
    S(300, 1, 1.2, 0.95, 10, 2),
  ],
  // taut
  br_wyrd_string: [
    (v, { p, rnd }) => {
      const t = v.t;
      pluck(v, 494 * p, t, 0.9, 0.42, 1.5);
      pluck(v, 740 * p, t + 0.012, 0.6, 0.2, 1.4);
      oak(v, t, 260 * p, 0.3, rnd);
    },
    S(120, 2, 1.05, 0.75, 10, 2),
  ],
  // cut: a snap, both halves whipping away down the scale
  br_wyrd_cut: [
    (v, { p, rnd }) => {
      const t = v.t;
      noiseHit(v, 'white', 'highpass', 2400 * p, 3600 * p, 0.8, t, 0.0006, 0.05, 0.5, v.out, rnd);
      tone(v, 'sawtooth', 988 * p, 196 * p, t, 0.002, 0.24, 0.16, v.filter('lowpass', 3200, 1), 0.18);
      tone(v, 'sawtooth', 740 * p, 147 * p, t + 0.035, 0.002, 0.28, 0.12, v.filter('lowpass', 2600, 1), 0.2);
      [71, 74, 78].forEach((m, i) => bell(v, mtof(m + 12) * p, t + 0.05 + i * 0.05, 0.5, 0.13));
    },
    S(120, 2, 0.9, 0.8, 10, 3),
  ],
  // it frays away by itself
  br_wyrd_fray: [
    (v, { p, rnd }) => {
      const t = v.t;
      tone(v, 'triangle', 440 * p, 165 * p, t, 0.004, 0.3, 0.2, v.out, 0.28);
      noiseHit(v, 'pink', 'bandpass', 2200 * p, 700 * p, 1.5, t, 0.01, 0.3, 0.25, v.out, rnd);
    },
    S(140, 2, 0.45, 0.55, 30, 1),
  ],
  // all three take hold and the loom closes: a chord wound tighter over the whole warning
  br_wyrd_weave: [
    (v, { p, rnd }) => {
      const t = v.t;
      for (const [a, b, g] of [
        [123, 185, 0.16],
        [185, 294, 0.13],
        [294, 440, 0.1],
      ])
        tighten(v, a * p, b * p, t, 1.5, g);
      for (let i = 0; i < 6; i++) oak(v, t + 1.5 * (1 - Math.pow(1 - i / 6, 1.5)), (170 + i * 26) * p, 0.24, rnd);
    },
    S(500, 1, 1.8, 0.75, 0, 3),
  ],
  // touched a thread, or a needle line
  br_wyrd_touch: [
    (v, { p, rnd }) => {
      const t = v.t;
      pluck(v, 1175 * p, t, 0.2, 0.3, 1.6);
      pluck(v, 1244 * p, t, 0.2, 0.25, 1.6);
      noiseHit(v, 'white', 'highpass', 3000 * p, 2600 * p, 0.8, t, 0.001, 0.06, 0.25, v.out, rnd);
    },
    S(160, 2, 0.3, 0.7, 30, 2),
  ],
  // ---- together
  br_wyrd_count: [
    (v, { p, rnd, step }) => {
      const t = v.t;
      const who = clamp(step, 0, 2);
      oak(v, t, [165, 330, 247][who] * p, 0.6, rnd);
      fmBell(v, mtof([59, 71, 66][who]) * p * 2, t, 0.3, 0.16, 2, 0.8);
    },
    S(60, 3, 0.42, 0.8, 0, 3),
  ],
  // they take their places: three shuttles thrown, one after another
  br_wyrd_spread: [
    (v, { p, rnd }) => {
      for (let i = 0; i < 3; i++) {
        shuttle(v, v.t + i * 0.13, 0.17, 0.42, i % 2 === 0, rnd);
        oak(v, v.t + 0.12 + i * 0.13, [165, 330, 247][i] * p, 0.22, rnd);
      }
    },
    S(300, 1, 0.65, 0.75, 0, 2),
  ],
  br_wyrd_phase: [
    (v, { p, rnd }) => {
      const t = v.t;
      for (let i = 0; i < 3; i++) call(v, i, t + i * 0.16, 0.12, p, [0.34, 0.1, 0.26][i], rnd);
      kick(v, t, 0.6);
      oak(v, t, 110 * p, 0.6, rnd);
      noiseHit(v, 'brown', 'lowpass', 900, 160, 0.8, t, 0.01, 0.9, 0.5, v.out, rnd);
    },
    S(800, 1, 1.3, 0.8, 0, 3),
  ],
  // ---- entrance and end
  // one sister whirls out of the loom and is named
  br_wyrd_spinout: [
    (v, { p, rnd, step }) => {
      const t = v.t;
      const who = clamp(step, 0, 2);
      for (let i = 0; i < 5; i++) shuttle(v, t + i * 0.19, 0.18, 0.22 + i * 0.03, i % 2 === 0, rnd);
      oak(v, t, 180 * p, 0.35, rnd);
      call(v, who, t + 0.98, [0.13, 0.08, 0.14][who], p, [0.42, 0.13, 0.32][who], rnd);
      if (who === 0) kick(v, t + 1.05, 0.7);
    },
    S(200, 3, 1.9, 0.8, 0, 3),
  ],
  // the last thread pulls taut, parts, and everything runs off the loom into one ball
  br_wyrd_unravel: [
    (v, { p, rnd }) => {
      const t = v.t;
      tighten(v, 247 * p, 622 * p, t, 0.8, 0.22);
      noiseHit(v, 'white', 'highpass', 2200, 3400, 0.8, t + 0.85, 0.0006, 0.06, 0.55, v.out, rnd);
      kick(v, t + 0.85, 0.5);
      // three voices running down in turn, slowing
      const run = [83, 81, 78, 76, 74, 73, 71, 69, 66, 64, 62, 59];
      run.forEach((m, i) => pluck(v, mtof(m) * p, t + 0.95 + Math.pow(i / run.length, 1.35) * 1.15, 0.5, 0.2, 1.1, v.out, 'triangle'));
      oak(v, t + 2.3, 140 * p, 0.5, rnd);
      [47, 54, 59, 62, 66].forEach((m, i) => choirNote(v, mtof(m) * p, t + 2.3, 0.15, 0.35, 0.7, 0.07 - i * 0.006, 'oo'));
      bell(v, mtof(71) * p, t + 2.32, 1.1, 0.2);
    },
    S(1000, 1, 3.8, 0.85, 0, 3),
  ],
};

// -------------------------------------------------------------------- music

/** [quaver within the bar, length in quavers, MIDI] */
type Bar = ReadonlyArray<readonly [number, number, number]>;
const run = (...m: number[]): Bar => m.map((x, i) => [i, 1, x] as const);

/** The three tunes of the round. Any one, any two, or all three fit over Bm D A E. */
const TUNES: Bar[][] = [
  // Brannoch
  [
    [[0, 3, 59], [3, 3, 54], [6, 3, 59]],
    [[0, 3, 62], [3, 3, 57], [6, 3, 54]],
    [[0, 3, 57], [3, 3, 52], [6, 3, 61]],
    [[0, 6, 56], [6, 3, 52]],
  ],
  // Síle
  [run(78, 76, 78, 83, 78, 76, 74, 76, 78), run(81, 78, 74, 78, 81, 78, 76, 74, 76), run(73, 76, 81, 76, 73, 76, 81, 83, 81), run(80, 76, 80, 83, 80, 76, 78, 80, 76)],
  // Old Murrin
  [
    [[0, 5, 71], [5, 1, 73], [6, 3, 74]],
    [[0, 6, 74], [6, 2, 73], [8, 1, 71]],
    [[0, 5, 69], [5, 1, 71], [6, 3, 73]],
    [[0, 6, 71], [6, 3, 68]],
  ],
];
const ROOTS = [47, 50, 45, 52];
const CHORDS = [
  [59, 62, 66],
  [57, 62, 66],
  [57, 61, 64],
  [56, 59, 64],
];

function sing(c: StepCtx, who: number, bar: number, pos: number, level: number): void {
  if (level < 0.04) return;
  for (const [s, len, m] of TUNES[who][bar]) {
    if (s !== pos) continue;
    const d = len * c.sd;
    if (who === 0) note(c, c.t, (v) => bowBass(v, mtof(m - 12), c.t, d * 0.94, 0.15 * level));
    else if (who === 1) note(c, c.t, (v) => whistle(v, mtof(m), c.t, d * 0.86, 0.05 * level, c.rng, s % 3 === 0));
    else note(c, c.t, (v) => gurdy(v, mtof(m), c.t, d * 0.97, 0.1 * level));
  }
}

function makeWyrd(seed: number): Song {
  return {
    spb: 3,
    fadeIn: 1.2,
    bpm: (i) => 90 + i * 26,
    play(c) {
      const pos = c.step % 9;
      const abs = Math.floor(c.step / 9);
      const bar = abs % 4;
      const block = Math.floor(abs / 4);
      const i = c.inten;
      const hum = smooth(i, 0.45, 0.7);
      const all = smooth(i, 0.72, 0.9);
      const { t, sd } = c;
      // the round: each voice is one tune behind the last; whoever is on her own tune leads
      const lead = (block + seed) % 3;
      for (let v = 0; v < 3; v++) {
        const behind = (v - lead + 3) % 3;
        const level = behind === 0 ? 1 : behind === 2 ? Math.max(0.55 * hum, 0.92 * all) : 0.88 * all;
        // the leader sings her own tune; those who join sing theirs under it
        sing(c, v, bar, pos, level * (v === 0 ? 1 : v === 1 ? 0.95 : 1));
      }
      // drone and chord
      if (pos === 0) {
        const len = sd * 9;
        note(c, t, (v) => padNote(v, mtof(ROOTS[bar]), t, 0.12, len - 0.3, 0.3, 0.045 + 0.015 * all, 520));
        note(c, t, (v) => padNote(v, mtof(ROOTS[bar] + 7), t, 0.2, len - 0.4, 0.3, 0.022, 800));
      }
      // harp, off the beat, thickening
      const h = [0, 1, 2, 1, 2, 0, 2, 1, 0][(pos + block * 2) % 9];
      if (pos % 3 !== 0 && (hum > 0 || pos % 3 === 2)) note(c, t, (v) => pluck(v, mtof(CHORDS[bar][h] + 12), t, 0.4, 0.034 + 0.02 * hum, 0.8, v.out, 'triangle'));
      // the loom: treadle, shuttle, beam
      if (pos === 0) note(c, t, (v) => oak(v, t, 128, 0.17, c.rng));
      if (pos === 3) note(c, t, (v) => shuttle(v, t, sd * 2.4, 0.045, abs % 2 === 0, c.rng));
      if (pos === 6) note(c, t, (v) => oak(v, t, 262, 0.09, c.rng));
      if (pos === 8) note(c, t, (v) => oak(v, t, 236, 0.055, c.rng));
      if (hum > 0 && (pos === 2 || pos === 5)) note(c, t, (v) => oak(v, t, 395, 0.045 * hum, c.rng));
      // bodhrán
      const beat = pos === 0 ? 0.24 : pos === 3 || pos === 6 ? 0.14 : all > 0 && (pos === 5 || pos === 8) ? 0.09 * all : 0;
      if (beat > 0 && (pos === 0 || i > 0.4)) {
        note(c, t, (v) => {
          tone(v, 'sine', 118, 62, t, 0.002, 0.2, beat * (0.6 + 0.4 * hum), v.out, 0.08);
          tone(v, 'triangle', 236, 130, t, 0.002, 0.07, beat * 0.35, v.out, 0.05);
        });
      }
      if (all > 0 && pos % 3 === 1) note(c, t, (v) => noiseHit(v, 'white', 'bandpass', 5200, 4600, 1.4, t, 0.001, 0.03, 0.03 * all, v.out, c.rng));
    },
  };
}

// ------------------------------------------------------------------- events

export const WYRD_AUDIO: LevelAudio = {
  sfx: WYRD_SFX,
  songs: { br_wyrd: makeWyrd },
  music: 'br_wyrd',
  event(ev, sim, play) {
    const pan = (x: number) => clamp((x - sim.hero.x) / 420, -0.9, 0.9);
    if (ev.t === 'bossIntro' && ev.kind === 'wyrd') return true; // each is named as she comes out
    if (ev.t === 'bossPhase') {
      play('br_wyrd_phase');
      return true;
    }
    if (ev.t === 'death' && (ev.kind === 'wyrd' || SIS_KINDS.includes(ev.kind))) return true;
    if (ev.t === 'bossDown') return true; // the unravelling is their end
    if (ev.t === 'hazardHit') {
      if (ev.kind === HZ.slam) play('br_wyrd_slam', { pan: pan(ev.x) });
      else if (ev.kind === HZ.quake) play('br_wyrd_crack', { pan: pan((ev.x + ev.x2) / 2), pitch: 0.85 + Math.random() * 0.3 });
      return ev.kind >= 900 && ev.kind < 1000;
    }
    if (ev.t !== 'm') return false;
    const at = { pan: pan(ev.x) };
    switch (ev.k) {
      case 'wyrd_crown':
        if (ev.a >= 0 && ev.a < SIS_NAMES.length) play('br_wyrd_turn_' + 'bsm'[ev.a], at);
        return true;
      case 'wyrd_spinout':
        play(SPIN[ev.a] ?? SPIN[0], at);
        return true;
      case 'wyrd_lift':
        play('br_wyrd_lift', at);
        return true;
      case 'wyrd_quake':
        play('br_wyrd_quake', at);
        return true;
      case 'wyrd_aim':
        play('br_wyrd_aim', { pan: at.pan, pitch: 1 + ev.b * 0.12 });
        return true;
      case 'wyrd_dash':
        play('br_wyrd_dash', at);
        return true;
      case 'wyrd_spin':
        play('br_wyrd_spin', at);
        return true;
      case 'wyrd_string':
        play('br_wyrd_string', at);
        return true;
      case 'wyrd_cut':
        if (ev.b >= 0) play('br_wyrd_cut', at);
        return true;
      case 'wyrd_fray':
        play('br_wyrd_fray', at);
        return true;
      case 'wyrd_weave':
        play('br_wyrd_weave', at);
        return true;
      case 'wyrd_snap':
        play('br_wyrd_cut', { pan: at.pan, pitch: 0.8 });
        return true;
      case 'wyrd_burn':
      case 'wyrd_prick':
        play('br_wyrd_touch', { pan: at.pan, pitch: ev.k === 'wyrd_prick' ? 1.35 : 1 });
        return true;
      case 'wyrd_count':
        play(COUNT[ev.a - 1] ?? COUNT[0], {});
        return true;
      case 'wyrd_spread':
        play('br_wyrd_spread', {});
        return true;
      case 'wyrd_unravel':
        play('br_wyrd_unravel', at);
        return true;
      default:
        return ev.k.startsWith('wyrd_');
    }
  },
};

/** The effects that come in three voices: `play` carries no voice number, so each has its own name. */
const SPIN = ['br_wyrd_spinout_b', 'br_wyrd_spinout_s', 'br_wyrd_spinout_m'];
const COUNT = ['br_wyrd_count_b', 'br_wyrd_count_s', 'br_wyrd_count_m'];
for (const [names, base] of [
  [SPIN, 'br_wyrd_spinout'],
  [COUNT, 'br_wyrd_count'],
] as [string[], string][]) {
  const [recipe, spec] = WYRD_SFX[base];
  names.forEach((n, who) => {
    WYRD_SFX[n] = [(v, k) => recipe(v, { ...k, step: who }), spec];
  });
  delete WYRD_SFX[base];
}

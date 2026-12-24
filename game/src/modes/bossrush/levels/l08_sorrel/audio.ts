// How the Overgrown Conservatory sounds.
//
// Music 'br_sorrel': a garden lullaby in 5/4 (three beats and two), G Dorian,
// plucked on harp and music box over a creaking bowed bass, with a pair of
// garden shears snipping on beats four and five. What makes it different from
// the other wards: it is the only one in five, and it is a canon. The tune
// starts alone; as the fight heats up it answers itself two bars later, then
// the harp doubles its pace and leaves rustle in the gaps, so the piece
// overgrows as her garden does.
// Sounds: the can and the creak (thorn is coming), the eruption, a bloom, a
// seed drawn and spat, a burn that ends in a snip, roots, breath and gust, the
// wheel, the drag, the uprooting, the overgrowth, her rise and her fall.
import { note, type Song } from '../../../../audio/music';
import type { Recipe, SfxSpec } from '../../../../audio/sfx';
import { CELESTA, MUSICBOX, bell, choirNote, clamp, fmBell, kick, mtof, noiseHit, padNote, pluck, tone, type Voice } from '../../../../audio/synth';
import type { LevelAudio } from '../../contract';
import { HZ } from './data';
import { BLOOM_KIND, BOSS_KIND } from './sim';

const smooth = (x: number, a: number, b: number): number => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

/** Shears closing: two blades, then the click of the catch. */
function snip(v: Voice, t: number, peak: number, p: number, rnd: () => number): void {
  noiseHit(v, 'white', 'bandpass', 5200 * p, 7600 * p, 3, t, 0.012, 0.05, peak * 0.8, v.out, rnd);
  fmBell(v, 2790 * p, t + 0.045, 0.12, peak * 0.4, 1.41, 1.6);
  noiseHit(v, 'white', 'highpass', 4200 * p, 4200 * p, 0.7, t + 0.045, 0.001, 0.03, peak, v.out, rnd);
}

/** Wood under strain: a run of small dry knocks that speeds up or slows down. */
function creak(v: Voice, t: number, dur: number, f0: number, f1: number, peak: number, rnd: () => number, n = 14): void {
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const f = f0 + (f1 - f0) * u;
    tone(v, 'triangle', f * (0.95 + rnd() * 0.1), f * 0.8, t + dur * Math.pow(u, 0.8), 0.001, 0.035, peak * (0.6 + rnd() * 0.4));
  }
}

/** Canes breaking through tile: a thud, splitting stone, a spray of thorns. */
function erupt(v: Voice, t: number, p: number, peak: number, rnd: () => number): void {
  tone(v, 'sine', 170 * p, 52 * p, t, 0.002, 0.26, peak, v.out, 0.14);
  noiseHit(v, 'pink', 'bandpass', 700 * p, 1900 * p, 1, t, 0.003, 0.2, peak * 0.9, v.out, rnd);
  for (let i = 0; i < 6; i++) noiseHit(v, 'white', 'bandpass', (2400 + rnd() * 2600) * p, 3200 * p, 5, t + 0.02 + i * 0.028 + rnd() * 0.01, 0.001, 0.035, peak * 0.8, v.out, rnd);
}

// ------------------------------------------------------------------ effects

const R: Record<string, Recipe> = {
  // the can tips: water, a glint, and wood stirring under the floor
  br_sorrel_pour: (v, { p, rnd }) => {
    const t = v.t;
    fmBell(v, 1175 * p, t, 0.5, 0.12, 2.76, 0.9);
    for (let i = 0; i < 9; i++) {
      const f = (700 + rnd() * 900) * p;
      tone(v, 'sine', f, f * 1.5, t + 0.12 + i * 0.07, 0.003, 0.07, 0.13);
    }
    creak(v, t + 0.25, 0.8, 130 * p, 260 * p, 0.3, rnd, 16);
  },
  br_sorrel_erupt: (v, { p, rnd }) => erupt(v, v.t, p, 0.5, rnd),
  // she throws light: a harp run up, and petals opening
  br_sorrel_bloom: (v, { p, rnd }) => {
    const t = v.t;
    [67, 70, 74, 76, 79, 82].forEach((m, i) => bell(v, mtof(m) * p, t + 0.3 + i * 0.055, 0.7, 0.16, CELESTA));
    noiseHit(v, 'pink', 'bandpass', 500 * p, 2200 * p, 1.1, t, 0.32, 0.4, 0.3, v.out, rnd);
    choirNote(v, mtof(74) * p, t + 0.3, 0.08, 0.3, 0.4, 0.1, 'ah');
  },
  // a rose draws in: two rising ticks
  br_sorrel_draw: (v, { p }) => {
    const t = v.t;
    bell(v, 1480 * p, t, 0.16, 0.26, MUSICBOX);
    bell(v, 1760 * p, t + 0.09, 0.2, 0.26, MUSICBOX);
  },
  // and spits
  br_sorrel_seed: (v, { p, rnd }) => {
    const t = v.t;
    tone(v, 'square', 900 * p, 240 * p, t, 0.001, 0.09, 0.16, v.out, 0.07);
    noiseHit(v, 'white', 'bandpass', 3600 * p, 1200 * p, 1.4, t, 0.002, 0.14, 0.4, v.out, rnd);
  },
  // thorn burning back: the snip, the whoosh, and the floor ringing clear
  br_sorrel_burn: (v, { p, rnd }) => {
    const t = v.t;
    snip(v, t, 0.34, p, rnd);
    noiseHit(v, 'pink', 'bandpass', 380 * p, 2600 * p, 0.8, t + 0.05, 0.1, 0.6, 0.55, v.out, rnd);
    for (let i = 0; i < 7; i++) noiseHit(v, 'white', 'highpass', 3000, 3000, 0.7, t + 0.15 + rnd() * 0.5, 0.001, 0.02, 0.22, v.out, rnd);
    [79, 83, 86].forEach((m, i) => bell(v, mtof(m) * p, t + 0.1 + i * 0.06, 0.8, 0.14, CELESTA));
  },
  // roots close round a spot
  br_sorrel_snare: (v, { p, rnd }) => {
    const t = v.t;
    creak(v, t, 0.85, 210 * p, 420 * p, 0.32, rnd, 20);
    tone(v, 'sine', 90 * p, 130 * p, t, 0.3, 0.6, 0.22);
  },
  br_sorrel_snap: (v, { p, rnd }) => {
    const t = v.t;
    pluck(v, 110 * p, t, 0.3, 0.4, 1.4);
    noiseHit(v, 'white', 'bandpass', 1800 * p, 900 * p, 2, t, 0.001, 0.07, 0.6, v.out, rnd);
    tone(v, 'sine', 150 * p, 60 * p, t, 0.002, 0.2, 0.4);
  },
  // the rose breathes in, a full second, rising
  br_sorrel_inhale: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'bandpass', 350 * p, 2100 * p, 2.2, t, 0.95, 0.12, 0.6, v.out, rnd);
    choirNote(v, mtof(62) * p, t, 0.8, 0.12, 0.12, 0.12, 'oo', v.out, 1.12);
  },
  br_sorrel_gust: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'bandpass', 1900 * p, 420 * p, 0.8, t, 0.03, 0.8, 0.7, v.out, rnd);
    noiseHit(v, 'white', 'highpass', 5200 * p, 3400 * p, 0.7, t, 0.05, 0.5, 0.16, v.out, rnd);
    choirNote(v, mtof(69) * p, t, 0.03, 0.25, 0.4, 0.16, 'ah', v.out, 0.88);
  },
  // the wheel winds up like a mangle
  br_sorrel_wheel: (v, { p, rnd }) => {
    const t = v.t;
    creak(v, t, 0.8, 90 * p, 180 * p, 0.42, rnd, 12);
    padNote(v, 98 * p, t, 0.6, 0.2, 0.3, 0.2, 700);
    padNote(v, 104 * p, t, 0.6, 0.2, 0.3, 0.14, 700);
  },
  // each cane passing: a low swish
  br_sorrel_turn: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'bandpass', 420 * p, 900 * p, 1.4, t, 0.06, 0.16, 0.4, v.out, rnd);
    tone(v, 'triangle', 120 * p, 96 * p, t, 0.003, 0.08, 0.2);
  },
  // she crouches: roots gather and scrape
  br_sorrel_drag: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'brown', 'bandpass', 180 * p, 620 * p, 1.2, t, 0.75, 0.4, 0.9, v.out, rnd);
    creak(v, t, 0.95, 160 * p, 330 * p, 0.28, rnd, 18);
  },
  // the bed breaks and she stands
  br_sorrel_uproot: (v, { p, rnd }) => {
    const t = v.t;
    creak(v, t, 0.75, 70 * p, 210 * p, 0.42, rnd, 22);
    erupt(v, t + 0.75, 0.75 * p, 0.55, rnd);
    noiseHit(v, 'brown', 'lowpass', 900 * p, 160 * p, 0.7, t + 0.75, 0.01, 0.8, 0.6, v.out, rnd);
    for (const m of [67, 70, 73]) choirNote(v, mtof(m) * p, t + 0.78, 0.04, 0.35, 0.5, 0.09, 'ah', v.out, 1.06);
  },
  // two seconds of glass and wood giving way
  br_sorrel_overgrow: (v, { p, rnd }) => {
    const t = v.t;
    creak(v, t, 1.9, 80 * p, 330 * p, 0.32, rnd, 40);
    padNote(v, mtof(43) * p, t, 1.6, 0.3, 0.3, 0.2, 900);
    padNote(v, mtof(49) * p, t, 1.7, 0.2, 0.3, 0.14, 900);
    for (let i = 0; i < 8; i++) fmBell(v, (2100 + rnd() * 1900) * p, t + 0.3 + rnd() * 1.6, 0.35, 0.06, 1.7, 1.2);
  },
  // her entrance: soil, five canes, a held breath, then the rose
  br_sorrel_rise: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'brown', 'lowpass', 160 * p, 420 * p, 0.8, t, 0.9, 1.0, 0.6, v.out, rnd);
    for (let i = 0; i < 6; i++) {
      creak(v, t + 0.25 + i * 0.13, 0.12, (120 + i * 26) * p, (200 + i * 30) * p, 0.26, rnd, 4);
      pluck(v, mtof([43, 50, 55, 58, 62, 64][i]) * p, t + 0.3 + i * 0.13, 0.7, 0.2, 0.8);
    }
    [67, 70, 74, 76, 79].forEach((m, i) => bell(v, mtof(m) * p, t + 2.0 + i * 0.05, 1, 0.14, CELESTA));
    for (const m of [55, 62, 70]) choirNote(v, mtof(m) * p, t + 2.05, 0.08, 0.5, 0.6, 0.09, 'ah');
    snip(v, t + 2.75, 0.3, 0.9 * p, rnd);
  },
  // her end: the tune falls apart downward, dry wood folds, one note stays
  br_sorrel_fall: (v, { p, rnd }) => {
    const t = v.t;
    snip(v, t, 0.4, 0.8 * p, rnd);
    for (const m of [67, 70, 76]) choirNote(v, mtof(m) * p, t + 0.05, 0.03, 0.5, 0.9, 0.1, 'ah', v.out, 0.72);
    noiseHit(v, 'pink', 'bandpass', 2000 * p, 300 * p, 0.8, t + 0.3, 0.2, 1.5, 0.4, v.out, rnd);
    creak(v, t + 0.6, 1.2, 240 * p, 70 * p, 0.3, rnd, 22);
    [79, 76, 74, 70, 67].forEach((m, i) => bell(v, mtof(m) * p, t + 0.55 + i * 0.2, 0.9, 0.16, MUSICBOX));
    bell(v, mtof(74) * p, t + 1.95, 1.6, 0.2, CELESTA);
  },
};

const S = (gap: number, max: number, len: number, gain: number, jitter: number, prio: number): SfxSpec => ({ gap, max, len, gain, jitter, prio });
const SP: Record<string, SfxSpec> = {
  br_sorrel_pour: S(300, 1, 1.3, 0.75, 20, 2),
  br_sorrel_erupt: S(120, 2, 0.45, 0.7, 60, 2),
  br_sorrel_bloom: S(400, 1, 1.5, 0.7, 10, 2),
  br_sorrel_draw: S(90, 2, 0.4, 0.6, 40, 2),
  br_sorrel_seed: S(80, 3, 0.3, 0.65, 80, 2),
  br_sorrel_burn: S(80, 2, 1.2, 0.8, 20, 3),
  br_sorrel_snare: S(250, 2, 1.1, 0.7, 30, 2),
  br_sorrel_snap: S(120, 2, 0.45, 0.75, 40, 2),
  br_sorrel_inhale: S(400, 1, 1.25, 0.75, 10, 2),
  br_sorrel_gust: S(400, 1, 1.0, 0.8, 20, 2),
  br_sorrel_wheel: S(500, 1, 1.3, 0.75, 10, 2),
  br_sorrel_turn: S(240, 1, 0.35, 0.5, 60, 1),
  br_sorrel_drag: S(400, 1, 1.3, 0.75, 20, 2),
  br_sorrel_uproot: S(1000, 1, 2.0, 0.85, 0, 3),
  br_sorrel_overgrow: S(1000, 1, 2.5, 0.8, 0, 3),
  br_sorrel_rise: S(1000, 1, 3.5, 0.85, 0, 3),
  br_sorrel_fall: S(1000, 1, 3.8, 0.85, 0, 3),
};

export const SORREL_SFX: Record<string, [Recipe, SfxSpec]> = Object.fromEntries(Object.keys(R).map((n) => [n, [R[n], SP[n]] as [Recipe, SfxSpec]]));

// -------------------------------------------------------------------- music

/** One bar of 5/4 in eighths: [step 0..9, length in steps, MIDI]. */
type Bar = ReadonlyArray<readonly [number, number, number]>;
/**
 * The chords go in pairs of bars, so a voice two bars behind always lands on
 * its own harmony: that is what lets the tune follow itself.
 */
const TUNE: Bar[][] = [
  [
    [[0, 2, 74], [2, 1, 72], [3, 1, 70], [4, 2, 74], [6, 2, 79], [8, 2, 77]],
    [[0, 4, 76], [4, 2, 72], [6, 4, 67]],
    [[0, 2, 70], [2, 1, 72], [3, 1, 70], [4, 2, 67], [6, 2, 70], [8, 2, 74]],
    [[0, 6, 76], [6, 2, 74], [8, 2, 72]],
    [[0, 2, 74], [2, 1, 72], [3, 1, 70], [4, 2, 74], [6, 2, 79], [8, 2, 82]],
    [[0, 4, 79], [4, 2, 76], [6, 4, 72]],
    [[0, 2, 74], [2, 2, 70], [4, 2, 67], [6, 2, 69], [8, 2, 70]],
    [[0, 6, 67], [6, 4, 64]],
  ],
  [
    [[0, 3, 77], [3, 1, 74], [4, 2, 70], [6, 2, 74], [8, 2, 77]],
    [[0, 4, 81], [4, 2, 77], [6, 4, 72]],
    [[0, 2, 82], [2, 2, 81], [4, 2, 77], [6, 2, 74], [8, 2, 70]],
    [[0, 6, 69], [6, 2, 72], [8, 2, 77]],
    [[0, 2, 74], [2, 1, 72], [3, 1, 70], [4, 2, 74], [6, 2, 79], [8, 2, 82]],
    [[0, 4, 79], [4, 2, 76], [6, 4, 72]],
    [[0, 2, 79], [2, 1, 77], [3, 1, 74], [4, 2, 70], [6, 2, 72], [8, 2, 74]],
    [[0, 6, 69], [6, 4, 66]],
  ],
];
type Chord = readonly [number, number, number, number];
const GM: Chord = [43, 50, 55, 58];
const CM: Chord = [36, 52, 55, 60];
const BB: Chord = [46, 53, 58, 62];
const FM: Chord = [41, 53, 57, 60];
const DM: Chord = [38, 50, 57, 60];
const CHORDS: Chord[][] = [
  [GM, CM, GM, CM, GM, CM, GM, CM],
  [BB, FM, BB, FM, GM, CM, GM, DM],
];
/** The harp's figure: which chord tone on each eighth (three beats up and over, two beats down). */
const HARP = [0, 2, 3, 1, 3, 2, 0, 3, 1, 2];

function makeSorrel(seed: number): Song {
  return {
    spb: 2,
    fadeIn: 1.2,
    bpm: (i) => 104 + i * 22,
    play(c) {
      const BAR = 10;
      const abs = Math.floor(c.step / BAR);
      const bar = abs % 8;
      const verse = (Math.floor(abs / 8) + (seed % 2)) % 2;
      const pos = c.step % BAR;
      const { t, sd } = c;
      const i = c.inten;
      const p2 = smooth(i, 0.2, 0.5);
      const p3 = smooth(i, 0.55, 0.9);
      const ch = CHORDS[verse][bar];

      // the harp keeps the five
      const h = ch[HARP[pos]] + 12;
      note(c, t, (v) => pluck(v, mtof(h), t, 0.55, (pos === 0 || pos === 6 ? 0.07 : 0.045) * (1 + 0.3 * p2), 0.55, v.out, 'triangle'));
      if (p3 > 0) {
        // overgrown: it runs twice as fast
        const h2 = ch[(HARP[pos] + 2) % 4] + 24;
        const t2 = t + sd / 2;
        note(c, t2, (v) => pluck(v, mtof(h2), t2, 0.3, 0.04 * p3, 0.6, v.out, 'triangle'));
      }

      // the bowed bass, leaning into beats one and four
      if (pos === 0 || pos === 6) {
        const len = (pos === 0 ? 6 : 4) * sd;
        const m = pos === 0 ? ch[0] : ch[1] - 12;
        note(c, t, (v) => {
          padNote(v, mtof(m), t, 0.09, Math.max(0.05, len - 0.3), 0.25, 0.085 + 0.04 * p2, 420 + 500 * p3);
          padNote(v, mtof(m) * 1.006, t, 0.14, Math.max(0.05, len - 0.35), 0.25, 0.04, 700);
        });
      }

      // the tune, on a music box
      const lead = (src: Bar, sh: number, vol: number, dress: 0 | 1 | 2): void => {
        for (const [s, len, m0] of src) {
          if (s !== pos) continue;
          const f = mtof(m0 + sh);
          note(c, t, (v) => {
            if (dress === 0) {
              bell(v, f * 2, t, 0.5 + len * sd * 0.5, vol, MUSICBOX);
              pluck(v, f, t, 0.35 + len * sd * 0.4, vol * 0.7, 0.8, v.out, 'triangle');
            } else if (dress === 1) {
              // the voice that follows: reedy, a little behind the beat
              padNote(v, f, t + 0.02, 0.04, Math.max(0.05, len * sd - 0.14), 0.12, vol, 1700);
            } else choirNote(v, f, t, 0.08, Math.max(0.05, len * sd - 0.16), 0.2, vol, 'oo');
          });
        }
      };
      lead(TUNE[verse][bar], 0, 0.085, 0);
      // two bars behind itself; it keeps quiet over the one bar that would clash
      if (p2 > 0) {
        const back = bar >= 2 ? TUNE[verse][bar - 2] : TUNE[1 - verse][bar + 6];
        if (!(verse === 0 && bar === 1)) lead(back, -12, 0.06 * p2, 1);
      }
      if (p3 > 0 && bar >= 4) lead(TUNE[verse][bar - 2], 0, 0.04 * p3, 2);

      // the shears: beats four and five
      if (pos === 6 || pos === 8) note(c, t, (v) => snip(v, t, (pos === 6 ? 0.045 : 0.07) + 0.03 * p2, pos === 6 ? 0.9 : 1.05, c.rng));
      // a soft foot on one and four, then leaves in every gap
      if (p2 > 0 && (pos === 0 || pos === 6)) note(c, t, (v) => kick(v, t, 0.22 * p2));
      if (p3 > 0) {
        if (pos === 3) note(c, t, (v) => kick(v, t, 0.14 * p3));
        if (pos % 2 === 1) note(c, t, (v) => noiseHit(v, 'white', 'bandpass', 4200, 6400, 1.4, t, 0.012, 0.06, 0.05 * p3, v.out, c.rng));
      }
    },
  };
}

// ------------------------------------------------------------------- events

export const SORREL_AUDIO: LevelAudio = {
  sfx: SORREL_SFX,
  songs: { br_sorrel: makeSorrel },
  music: 'br_sorrel',
  event(ev, sim, play) {
    const pan = (x: number): number => clamp((x - sim.hero.x) / 420, -1, 1);
    if (ev.t === 'bossIntro' && ev.kind === BOSS_KIND) {
      play('br_sorrel_rise');
      return true;
    }
    if (ev.t === 'death') {
      if (ev.kind === BOSS_KIND) {
        play('br_sorrel_fall');
        return true;
      }
      // a cut bloom is heard in the burn it sets off
      return ev.kind === BLOOM_KIND;
    }
    if (ev.t === 'hazardHit') {
      const at = pan((ev.x + ev.x2) / 2);
      switch (ev.kind) {
        case HZ.creep:
          play('br_sorrel_erupt', { pan: at });
          return true;
        case HZ.drag:
          // one per length of lane: footfalls
          play('br_sorrel_erupt', { pan: at, gain: 0.6 });
          return true;
        case HZ.seed:
          play('br_sorrel_seed', { pan: pan(ev.x) });
          return true;
        case HZ.snare:
          play('br_sorrel_snap', { pan: pan(ev.x), gain: 0.7 });
          return true;
        case HZ.wheel:
          play('br_sorrel_turn');
          return true;
        case HZ.overgrow:
          play('br_sorrel_erupt', { pitch: 0.7, gain: 1.3 });
          return true;
        case HZ.pollen:
          return true;
        default:
          return false;
      }
    }
    if (ev.t !== 'm') return false;
    switch (ev.k) {
      case 'sr_creep':
        play('br_sorrel_pour', { pan: pan(ev.x) });
        return true;
      case 'sr_cast':
        play('br_sorrel_bloom', { pan: pan(ev.x) });
        return true;
      case 'sr_seed':
        play('br_sorrel_draw', { pan: pan(ev.x) });
        return true;
      case 'sr_burn':
        play('br_sorrel_burn', { pan: pan(ev.x) });
        return true;
      case 'sr_snare':
        play('br_sorrel_snare', { pan: pan(ev.x) });
        return true;
      case 'sr_rooted':
        play('br_sorrel_snap', { pitch: 0.8 });
        return true;
      case 'sr_gustwarn':
        play('br_sorrel_inhale', { pan: pan(ev.x) });
        return true;
      case 'sr_gust':
        play('br_sorrel_gust', { pan: pan(ev.x) });
        return true;
      case 'sr_wheel':
        play('br_sorrel_wheel', { pan: pan(ev.x) });
        return true;
      case 'sr_drag':
        play('br_sorrel_drag', { pan: pan(ev.x) });
        return true;
      case 'sr_uproot':
        play('br_sorrel_uproot', { pan: pan(ev.x) });
        return true;
      case 'sr_overgrow':
        play('br_sorrel_overgrow');
        return true;
      default:
        return ev.k.startsWith('sr_');
    }
  },
};

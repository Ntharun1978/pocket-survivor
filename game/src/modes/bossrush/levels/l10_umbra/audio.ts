/**
 * How Umbra and the Undercroft Heart sound.
 *
 * Umbra is Wick's reflection, so its theme is the game's title tune (the
 * D minor music-box waltz of the menu) turned upside down: every step up
 * becomes the same step down. The fight is one song, 'br_umbra', in D minor,
 * that is rebuilt by each phase, on the beat:
 *
 *   1 The mirror    3/4, 132. The title tune on a music box, four bars at a
 *                   time, answered by its own reflection on low strings.
 *   2 Lamps out     4/4, 92. The tune is gone. A heartbeat, a creeping bass,
 *                   breath, and a clock out of step. Every lamp Wick relights
 *                   gives the music box a little of its tune back.
 *   3 The ten doors 10/8 (3+3+2+2), 156. A march of ten-bar rounds. Each bar
 *                   is a door, answered in the voice of the ward behind it:
 *                   log drum, chant, hand bell, anvil, glass, millstone,
 *                   organ, thorn pizzicato, three voices, and a silence.
 *   4 Collapsing    4/4, 160. Choir, organ, brass and drums over a falling
 *                   bass, the reflected tune at full size; on the second half
 *                   the true tune rises over it, right way up. Lights Out
 *                   drinks the whole orchestra: a clock and a lone music box
 *                   remain until it lands, then everything returns.
 *
 * The defeat plays the title tune itself, right way up and in D major.
 * No other ward changes metre and tempo by phase or quotes the title tune.
 *
 * Effects are hollow and breathy (air being drawn in), against warm bells
 * for anything of Wick's: a lamp lit is always the same rising chord, a lamp
 * lost the same notes falling.
 */
import { note, type Song, type StepCtx } from '../../../../audio/music';
import { S, type Recipe, type SfxSpec } from '../../../../audio/sfx';
import {
  BELL, bell, brush, CELESTA, choirNote, clamp, fmBell, glide, hat, kick, mtof, MUSICBOX, noiseHit, padNote, perc, pluck, swell, tone, type Voice,
} from '../../../../audio/synth';
import type { LevelAudio } from '../../contract';
import { HZ } from './data';
import { arenaOf } from './sim';

// ------------------------------------------------------------- instruments

/** Low bowed strings: two detuned saws, a slow bow and a dark filter. */
function strings(v: Voice, f: number, t: number, dur: number, peak: number, cut = 900): void {
  padNote(v, f, t, Math.min(0.09, dur * 0.3), Math.max(0.02, dur * 0.7), 0.18, peak, cut);
}

/** Brass: a saw pair whose filter opens after the lip, then settles. */
function brass(v: Voice, f: number, t: number, dur: number, peak: number): void {
  const g = v.gain(0);
  swell(g.gain, t, peak, 0.05, Math.max(0.03, dur - 0.1), 0.14);
  const lp = v.filter('lowpass', f * 2, 1.4, g);
  lp.frequency.setValueAtTime(f * 1.5, t);
  lp.frequency.linearRampToValueAtTime(Math.min(4200, f * 7), t + 0.1);
  lp.frequency.linearRampToValueAtTime(Math.min(2600, f * 4), t + dur);
  for (const d of [-6, 6]) v.osc('sawtooth', f, t, t + dur + 0.2, lp).detune.value = d;
}

/** Organ: an 8-foot rank with a 2-foot over it. Two oscillators only, since it plays every sixteenth. */
function organ(v: Voice, f: number, t: number, dur: number, peak: number): void {
  const g = v.gain(0);
  swell(g.gain, t, peak, 0.012, Math.max(0.02, dur - 0.03), 0.06);
  v.osc('triangle', f, t, t + dur + 0.1, v.gain(0.62, g));
  v.osc('sine', f * 4, t, t + dur + 0.1, v.gain(0.24, g));
}

/** Timpani, with enough upper body for a phone speaker. */
function timp(v: Voice, t: number, peak: number, f = 73): void {
  tone(v, 'sine', f * 1.5, f, t, 0.003, 0.55, peak, v.out, 0.06);
  tone(v, 'triangle', f * 3, f * 2.2, t, 0.002, 0.14, peak * 0.4);
}

/** Air drawn in: noise that rises and stops short. */
function inhale(v: Voice, t: number, dur: number, peak: number, rnd: () => number, f0 = 300, f1 = 2400): void {
  const g = v.gain(0);
  g.gain.setValueAtTime(0, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + 0.01);
  g.gain.exponentialRampToValueAtTime(peak, t + dur);
  g.gain.linearRampToValueAtTime(0, t + dur + 0.03);
  const f = v.filter('bandpass', f0, 1.1, g);
  glide(f.frequency, t, f0, f1, dur);
  v.noise('pink', t, t + dur + 0.05, f, 1, rnd);
}

/** A long cymbal. */
function crash(v: Voice, t: number, peak: number, d: number, rnd: () => number): void {
  noiseHit(v, 'white', 'highpass', 5200, 2600, 0.5, t, 0.004, d, peak, v.out, rnd);
  noiseHit(v, 'white', 'bandpass', 3400, 1900, 0.8, t, 0.002, d * 0.6, peak * 0.7, v.out, rnd);
}

/** A great blow: the floor, the door, the end of the light. */
function blow(v: Voice, t: number, peak: number, rnd: () => number, f = 62): void {
  tone(v, 'sine', f * 2.2, f * 0.62, t, 0.003, 0.8, peak, v.out, 0.3);
  tone(v, 'triangle', f * 4.5, f * 1.4, t, 0.002, 0.24, peak * 0.5);
  noiseHit(v, 'brown', 'lowpass', 1100, 160, 0.7, t, 0.003, 0.5, peak * 0.9, v.out, rnd);
}

// ------------------------------------------------------------------ effects

const R: Record<string, Recipe> = {
  // his own shadow grows, breathes in, tears free, and stands
  rise: (v, { rnd }) => {
    const t = v.t;
    // the title's first notes on the music box, slowing as the shadow lengthens
    [74, 77, 81].forEach((m, i) => bell(v, mtof(m), t + i * 0.3, 1.1, 0.22, MUSICBOX));
    inhale(v, t + 0.2, 1.4, 0.4, rnd, 180, 1500);
    choirNote(v, mtof(50), t + 0.7, 0.8, 0.6, 0.6, 0.14, 'oo', undefined, 0.94);
    // torn from his feet
    noiseHit(v, 'white', 'bandpass', 2600, 500, 1.6, t + 1.62, 0.02, 0.5, 0.35, v.out, rnd);
    // and the same notes, falling
    [74, 70, 67].forEach((m, i) => fmBell(v, mtof(m - 12), t + 1.75 + i * 0.3, 1.2, 0.2, 2.01, 1.8));
    blow(v, t + 2.86, 0.55, rnd);
    choirNote(v, mtof(43), t + 2.86, 0.05, 0.4, 0.7, 0.2, 'ah');
    choirNote(v, mtof(50), t + 2.86, 0.05, 0.4, 0.7, 0.16, 'ah');
  },
  // one glass note goes up, its reflection goes down
  mirror: (v, { p }) => {
    const t = v.t;
    fmBell(v, 440 * p, t, 0.9, 0.24, 2.76, 1.3);
    fmBell(v, 440 * p * 1.5, t + 0.12, 0.8, 0.2, 2.76, 1.1);
    fmBell(v, (440 * p) / 1.5, t + 0.12, 0.9, 0.24, 2.76, 1.1);
    const g = v.gain(0);
    swell(g.gain, t + 0.1, 0.12, 0.7, 0.08, 0.1);
    glide(v.osc('triangle', 220 * p, t + 0.1, t + 1.05, g).frequency, t + 0.1, 220 * p, 440 * p, 0.9);
  },
  mirror_hit: (v, { p, rnd }) => {
    const t = v.t;
    blow(v, t, 0.42, rnd, 74 * p);
    for (let i = 0; i < 5; i++) tone(v, 'sine', (1500 + rnd() * 2200) * p, null, t + rnd() * 0.07, 0.001, 0.16, 0.09);
  },
  beam_aim: (v, { p, rnd }) => {
    const t = v.t;
    inhale(v, t, 1.05, 0.34, rnd, 400, 3000);
    const g = v.gain(0);
    swell(g.gain, t, 0.16, 0.95, 0.05, 0.06);
    const lp = v.filter('lowpass', 500, 4, g);
    glide(lp.frequency, t, 400, 2200, 1.05);
    for (const d of [0, 7]) glide(v.osc('sawtooth', 110 * p, t, t + 1.12, lp).frequency, t, 110 * p * 2 ** (d / 12), 146.8 * p * 2 ** (d / 12), 1.05);
  },
  beam: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'white', 'bandpass', 3200 * p, 350, 1, t, 0.002, 0.42, 0.5, v.out, rnd);
    tone(v, 'sawtooth', 620 * p, 58, t, 0.002, 0.34, 0.24, v.filter('lowpass', 1800, 1));
    blow(v, t, 0.4, rnd, 66 * p);
  },
  // ash poured out along his footsteps
  trail: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'bandpass', 900 * p, 2600 * p, 1.4, t, 0.25, 0.4, 0.34, v.out, rnd);
    for (let i = 0; i < 9; i++) noiseHit(v, 'white', 'bandpass', 2000 + rnd() * 2400, 1800, 5, t + 0.05 + i * 0.06 + rnd() * 0.02, 0.001, 0.03, 0.3, v.out, rnd);
    fmBell(v, 233 * p, t, 0.6, 0.14, 1.41, 2);
  },
  ash: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'bandpass', 1500 * p, 420 * p, 1.1, t, 0.002, 0.13, 0.5, v.out, rnd);
    tone(v, 'sine', 210 * p, 80 * p, t, 0.002, 0.13, 0.36);
  },
  // a growl with his own footsteps in it
  stalk: (v, { p, rnd }) => {
    const t = v.t;
    const g = v.gain(0);
    swell(g.gain, t, 0.26, 0.35, 0.5, 0.5);
    const f = v.filter('bandpass', 380, 2, g);
    glide(f.frequency, t, 300, 620, 1.1);
    const am = v.gain(0.6, f);
    v.osc('square', 17, t, t + 1.4, v.gain(0.4, am.gain));
    glide(v.osc('sawtooth', 73 * p, t, t + 1.4, am).frequency, t, 73 * p, 55 * p, 1.3);
    for (const d of [0.25, 0.7, 1.15]) noiseHit(v, 'brown', 'lowpass', 500, 180, 0.8, t + d, 0.004, 0.12, 0.5, v.out, rnd);
  },
  // fingers close on a wick
  snuff: (v, { p, rnd }) => {
    const t = v.t;
    inhale(v, t, 0.92, 0.36, rnd, 2600, 500);
    [81, 80, 79].forEach((m, i) => fmBell(v, mtof(m) * p, t + i * 0.28, 0.4, 0.13, 3.01, 1));
  },
  // the lamp chord, falling
  lamp_out: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'white', 'highpass', 3800, 1200, 0.7, t, 0.004, 0.34, 0.26, v.out, rnd);
    [81, 77, 74].forEach((m, i) => bell(v, mtof(m) * p, t + i * 0.07, 0.6, 0.24, CELESTA));
    tone(v, 'sine', 146 * p, 62, t + 0.1, 0.006, 0.4, 0.3);
  },
  // the lamp chord, rising, and the catch of the flame
  lamp_lit: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'lowpass', 500, 2800, 0.8, t, 0.03, 0.4, 0.34, v.out, rnd);
    [74, 78, 81, 86].forEach((m, i) => bell(v, mtof(m) * p, t + i * 0.07, 1.1, 0.3, CELESTA));
    tone(v, 'sine', 293.7 * p, null, t, 0.02, 0.7, 0.14);
  },
  blink: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'bandpass', 2400 * p, 260, 1.2, t, 0.004, 0.2, 0.4, v.out, rnd);
    tone(v, 'sine', 440 * p, 90, t, 0.003, 0.18, 0.26);
  },
  // it strikes the floor and the hands start up
  grasp: (v, { p, rnd }) => {
    const t = v.t;
    blow(v, t + 0.1, 0.42, rnd, 58 * p);
    choirNote(v, mtof(45) * p, t + 0.12, 0.2, 0.5, 0.5, 0.15, 'oo', undefined, 1.12);
    choirNote(v, mtof(46) * p, t + 0.12, 0.2, 0.5, 0.5, 0.12, 'oo', undefined, 1.12);
  },
  hands: (v, { p, rnd }) => {
    const t = v.t;
    // nails on stone
    for (let i = 0; i < 7; i++) noiseHit(v, 'white', 'bandpass', (1300 + rnd() * 1900) * p, 900, 7, t + i * 0.035 + rnd() * 0.02, 0.001, 0.04, 0.5, v.out, rnd);
    noiseHit(v, 'brown', 'lowpass', 700, 260, 0.7, t, 0.03, 0.26, 0.42, v.out, rnd);
  },
  hand_hit: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'bandpass', 1100 * p, 380, 1, t, 0.002, 0.13, 0.55, v.out, rnd);
    tone(v, 'triangle', 190 * p, 74, t, 0.002, 0.17, 0.42);
  },
  // two knocks, the hinge, and the ward's own bell (pitched by the event)
  door: (v, { p, rnd }) => {
    const t = v.t;
    for (const d of [0, 0.12]) {
      tone(v, 'triangle', 170, 92, t + d, 0.002, 0.13, 0.5);
      noiseHit(v, 'brown', 'lowpass', 900, 240, 0.8, t + d, 0.002, 0.11, 0.55, v.out, rnd);
    }
    const g = v.gain(0);
    swell(g.gain, t + 0.18, 0.1, 0.1, 0.3, 0.2);
    const f = v.filter('bandpass', 700, 6, g);
    glide(f.frequency, t + 0.18, 520, 1250, 0.5);
    glide(v.osc('sawtooth', 62, t + 0.18, t + 0.85, f).frequency, t + 0.18, 48, 88, 0.55);
    bell(v, 293.7 * p, t + 0.16, 1.4, 0.42, BELL);
  },
  door_hit: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'white', 'bandpass', 2200 * p, 480, 0.8, t, 0.002, 0.3, 0.5, v.out, rnd);
    blow(v, t, 0.36, rnd, 80 * p);
  },
  // 2.8 s: the light is drunk; a heart beats faster and faster; then nothing
  lights_out: (v, { rnd }) => {
    const t = v.t;
    inhale(v, t, 2.62, 0.5, rnd, 160, 3600);
    const g = v.gain(0);
    swell(g.gain, t, 0.15, 2.5, 0.05, 0.08);
    for (const [a, b] of [
      [73, 294],
      [77.8, 311],
      [110, 440],
    ])
      glide(v.osc('triangle', a, t, t + 2.7, g).frequency, t, a, b, 2.62);
    let d = 0.02;
    let gap = 0.5;
    while (d < 2.55) {
      tone(v, 'sine', 112, 54, t + d, 0.003, 0.16, 0.5);
      tone(v, 'triangle', 220, 120, t + d, 0.002, 0.05, 0.22);
      d += gap;
      gap = Math.max(0.11, gap * 0.85);
    }
  },
  // it lands. If a lamp has caught Umbra the bell holds and the wave breaks; if not, there is only the blow
  lights_safe: (v, { rnd }) => {
    const t = v.t;
    blow(v, t, 0.5, rnd, 52);
    crash(v, t, 0.14, 1.3, rnd);
    [62, 66, 69, 74, 78].forEach((m, i) => bell(v, mtof(m), t + 0.05 + i * 0.05, 1.7, 0.26, CELESTA));
    choirNote(v, mtof(62), t + 0.05, 0.1, 0.7, 0.7, 0.13, 'ah');
  },
  lights_hit: (v, { rnd }) => {
    const t = v.t;
    blow(v, t, 0.7, rnd, 48);
    crash(v, t, 0.24, 1.2, rnd);
    for (const m of [38, 39, 45]) choirNote(v, mtof(m), t, 0.02, 0.5, 0.7, 0.15, 'ah', undefined, 0.84);
  },
  // each phase opens with its own sign
  phase2: (v, { rnd }) => {
    const t = v.t;
    // four lamps, four notes, down into the dark
    [81, 77, 74, 69].forEach((m, i) => bell(v, mtof(m), t + i * 0.17, 0.7, 0.3, CELESTA));
    inhale(v, t, 0.85, 0.4, rnd, 3200, 300);
    blow(v, t + 0.88, 0.5, rnd, 50);
    choirNote(v, mtof(38), t + 0.9, 0.1, 0.6, 0.9, 0.2, 'oo', undefined, 0.94);
  },
  phase3: (v, { rnd }) => {
    const t = v.t;
    // ten doors slam up around the wall
    for (let i = 0; i < 10; i++) {
      const d = i * 0.1;
      tone(v, 'triangle', 150 + i * 9, 74, t + d, 0.002, 0.14, 0.4);
      noiseHit(v, 'brown', 'lowpass', 1000, 260, 0.8, t + d, 0.002, 0.1, 0.4, v.out, rnd);
      bell(v, mtof(50 + DOOR_NOTES[i]), t + d, 0.9, 0.16, BELL);
    }
    for (const m of [50, 57, 62, 65]) brass(v, mtof(m), t + 1.02, 0.7, 0.075);
    blow(v, t + 1.02, 0.5, rnd);
  },
  phase4: (v, { rnd }) => {
    const t = v.t;
    blow(v, t, 0.6, rnd, 46);
    // the floor goes, piece by piece
    for (let i = 0; i < 12; i++) {
      const d = 0.12 + i * 0.11 + rnd() * 0.06;
      noiseHit(v, 'brown', 'bandpass', 500 + rnd() * 900, 160, 1, t + d, 0.002, 0.2, 0.55, v.out, rnd);
    }
    for (const m of [38, 50, 57, 62, 65]) choirNote(v, mtof(m), t + 0.1, 0.15, 0.9, 0.8, 0.12, 'ah');
    crash(v, t + 0.05, 0.2, 1.8, rnd);
  },
  // the title tune, right way up at last, in the major; four lamps, then the sun
  defeat: (v, { rnd }) => {
    const t = v.t;
    // the lantern breaks
    for (let i = 0; i < 9; i++) tone(v, 'sine', 1400 + rnd() * 2600, null, t + rnd() * 0.18, 0.001, 0.22, 0.1);
    blow(v, t, 0.4, rnd, 56);
    choirNote(v, mtof(50), t, 0.02, 0.3, 0.8, 0.14, 'ah', undefined, 0.5);
    // it runs back to his feet
    noiseHit(v, 'pink', 'bandpass', 700, 2800, 1.4, t + 0.5, 0.5, 0.4, 0.26, v.out, rnd);
    // D F# A | B A G | F#: the menu's first phrase, answered by the lamps
    const tune: [number, number, number][] = [
      [0.5, 74, 0.7],
      [0.78, 78, 0.7],
      [1.06, 81, 0.9],
      [1.4, 83, 1.1],
      [1.96, 81, 0.7],
      [2.16, 79, 0.7],
      [2.4, 78, 1.9],
    ];
    for (const [d, m, len] of tune) {
      bell(v, mtof(m), t + d, len, 0.34, MUSICBOX);
      if (d > 1.2) bell(v, mtof(m + 12), t + d, len * 0.8, 0.12, CELESTA);
    }
    // dawn: G, then D, opening upward
    for (const m of [43, 55, 59, 62]) padNote(v, mtof(m), t + 1.3, 0.3, 0.5, 0.5, 0.055, 1700);
    for (const m of [38, 50, 57, 62, 66]) padNote(v, mtof(m), t + 2.3, 0.25, 0.7, 1.1, 0.06, 2400);
    for (const m of [62, 66, 69]) choirNote(v, mtof(m), t + 2.3, 0.3, 0.6, 1.1, 0.09, 'ah');
    timp(v, t + 2.32, 0.34, 73);
    crash(v, t + 2.3, 0.08, 1.5, rnd);
  },
};

const SP: Record<string, SfxSpec> = {
  rise: S(3000, 1, 4.1, 0.95, 0, 5),
  mirror: S(300, 2, 1.3, 0.8, 0, 3),
  mirror_hit: S(140, 2, 0.95, 0.85, 20, 3),
  beam_aim: S(500, 1, 1.2, 0.8, 0, 3),
  beam: S(200, 1, 0.95, 0.95, 20, 4),
  trail: S(500, 1, 0.8, 1.7, 20, 3),
  ash: S(70, 3, 0.2, 0.6, 90, 1),
  stalk: S(1000, 1, 1.5, 1.5, 0, 3),
  snuff: S(500, 1, 1.05, 1.9, 0, 3),
  lamp_out: S(110, 3, 0.9, 0.75, 30, 3),
  lamp_lit: S(150, 2, 1.5, 0.85, 0, 4),
  blink: S(150, 2, 0.3, 0.7, 40, 2),
  grasp: S(500, 1, 1.5, 0.85, 0, 3),
  hands: S(120, 2, 0.4, 1.3, 60, 2),
  hand_hit: S(110, 2, 0.25, 0.7, 60, 2),
  door: S(150, 3, 1.8, 0.8, 0, 3),
  door_hit: S(150, 2, 0.95, 0.85, 30, 3),
  lights_out: S(2000, 1, 2.85, 0.95, 0, 5),
  lights_safe: S(1000, 1, 1.95, 0.9, 0, 5),
  lights_hit: S(1000, 1, 1.4, 0.68, 0, 5),
  phase2: S(2000, 1, 2.6, 0.95, 0, 5),
  phase3: S(2000, 1, 2.0, 0.95, 0, 5),
  phase4: S(2000, 1, 2.0, 1, 0, 5),
  defeat: S(3000, 1, 4.4, 1, 0, 5),
};

/** Ten bells, one per ward, in semitones above D: read the order of the doors by ear. */
const DOOR_NOTES = [0, 3, 5, 7, 8, 10, 12, 15, 17, 19];

// -------------------------------------------------------------------- music

/** What the song knows of the fight. Set by the events below; the song reads it on every step. */
const cue = { phase: 0, lightsOut: false, lamps: 0 };
export type UmbraCue = typeof cue;
/** For the offline check, which has no simulation to read. */
export const umbraCue = cue;

type Chord = readonly [number, 'M' | 'm' | 'o'];
const Dm: Chord = [2, 'm'], Gm: Chord = [7, 'm'], Am: Chord = [9, 'm'], A: Chord = [9, 'M'], Bb: Chord = [10, 'M'], C: Chord = [0, 'M'], F: Chord = [5, 'M'], Eb: Chord = [3, 'M'], Edim: Chord = [4, 'o'];
const pcs = ([r, q]: Chord): number[] => [r, r + (q === 'M' ? 4 : 3), r + (q === 'o' ? 6 : 7)];
const inOct = (pc: number, lo: number): number => lo + (((pc - lo) % 12) + 12) % 12;
const voiced = (ch: Chord, lo: number): number[] => pcs(ch).map((p) => inOct(p, lo)).sort((a, b) => a - b);

/** The title tune as scale degrees of D minor (0 = D): [8th in the bar, length, degree, raised?]. */
type Tune = ReadonlyArray<ReadonlyArray<readonly [number, number, number, number?]>>;
const TITLE: Tune = [
  [[0, 2, 0], [2, 2, 2], [4, 2, 4]],
  [[0, 4, 5], [4, 1, 4], [5, 1, 3]],
  [[0, 2, 2], [2, 2, 4], [4, 2, 6]],
  [[0, 6, 3]],
  [[0, 2, 4], [2, 2, 2], [4, 2, 0]],
  [[0, 3, 3], [3, 1, 2], [4, 2, 0]],
  [[0, 2, -1, 1], [2, 2, 1], [4, 2, 3]],
  [[0, 6, 1]],
  [[0, 2, 2], [2, 2, 5], [4, 2, 7]],
  [[0, 4, 6], [4, 2, 4]],
  [[0, 2, 3], [2, 2, 5], [4, 2, 3]],
  [[0, 4, 2], [4, 2, 0]],
  [[0, 2, 0], [2, 2, 2], [4, 2, 5]],
  [[0, 2, 3], [2, 2, 1], [4, 2, -1]],
  [[0, 3, -1, 1], [3, 1, 0], [4, 2, 1]],
  [[0, 6, 0]],
];
const TITLE_CH: Chord[] = [Dm, Bb, F, C, Dm, Gm, A, A, Bb, F, Gm, Dm, Bb, C, A, Dm];
/** The same tune turned over about its first note. The harmony follows the notes it lands on. */
const TURNED: Tune = TITLE.map((bar, b) => bar.map(([s, l, d]) => [s, l, -d, b === 14 && d === 1 ? 1 : 0] as const));
const TURNED_CH: Chord[] = [Gm, Dm, Edim, A, Gm, Dm, Am, F, Bb, C, F, Gm, Bb, Am, A, Dm];

const SCALE = [0, 2, 3, 5, 7, 8, 10];
/** A degree as a MIDI note, 0 = the D at `d0`. */
const deg = (d: number, d0: number, raised = 0): number => d0 + 12 * Math.floor(d / 7) + SCALE[((d % 7) + 7) % 7] + raised;

const BPM = [132, 92, 156, 160];
/** Steps (16ths) in a bar of each phase. */
const BAR = [12, 16, 20, 16];
/** Intensity at which each phase begins, for when nothing has told the song. */
const phaseAt = (i: number): number => (i > 0.84 ? 4 : i > 0.68 ? 3 : i > 0.52 ? 2 : 1);

function mirrorBar(c: StepCtx, k: number): void {
  const { t, sd } = c;
  const bar = Math.floor(k / 12) % 32;
  const pos = k % 12;
  // Wick's four bars, then the shadow's four, through all sixteen of the tune
  const half = Math.floor(bar / 4);
  const shadow = half % 2 === 1;
  const at = Math.floor(half / 2) * 4 + (bar % 4);
  const ch = (shadow ? TURNED_CH : TITLE_CH)[at];
  const tn = voiced(ch, 57);
  // the waltz: bass on one, dark strings on two and three
  if (pos === 0) {
    note(c, t, (v) => timp(v, t, shadow ? 0.34 : 0.24, mtof(inOct(ch[0], 38))));
    note(c, t, (v) => strings(v, mtof(inOct(ch[0], 43)), t, sd * 7, 0.1, 700));
  }
  if (pos === 4 || pos === 8) for (const m of tn) note(c, t, (v) => strings(v, mtof(m), t, sd * 1.6, 0.045, 1500));
  // a restless figure under it
  if (pos % 2 === 0) {
    const m = [tn[0], tn[1], tn[2], tn[1] + 12, tn[2], tn[1]][pos / 2];
    note(c, t, (v) => pluck(v, mtof(m), t, 0.16, pos === 0 ? 0.075 : 0.05, 1.2));
  }
  if (pos === 4 || pos === 8 || pos === 10) note(c, t, (v) => hat(v, t, 0.05, 0.04, v.out, c.rng));
  if (bar % 4 === 3 && pos >= 8) note(c, t, (v) => brush(v, t, 0.07 + (pos - 8) * 0.025, v.out, c.rng));
  if (bar % 4 === 0 && pos === 0) note(c, t, (v) => bell(v, mtof(shadow ? 50 : 62), t, 2.6, 0.16, BELL));
  for (const [s, len, d, r] of (shadow ? TURNED : TITLE)[at]) {
    if (s * 2 !== pos) continue;
    const dur = len * 2 * sd;
    if (shadow) {
      note(c, t, (v) => strings(v, mtof(deg(d, 62, r ?? 0)), t, dur, 0.16, 1700));
      note(c, t, (v) => brass(v, mtof(deg(d, 50, r ?? 0)), t, dur, 0.08));
    } else {
      note(c, t, (v) => bell(v, mtof(deg(d, 74, r ?? 0)), t, dur + 0.8, 0.26, MUSICBOX));
      note(c, t, (v) => fmBell(v, mtof(deg(d, 62, r ?? 0)), t, dur + 0.3, 0.05, 2, 0.8));
    }
  }
}

const CREEP = [0, -1, 0, 0, 1, -1, 0, 0, 0, -1, 0, 3, 1, -1, -1, 0];

function darkBar(c: StepCtx, k: number): void {
  const { t, sd } = c;
  const bar = Math.floor(k / 16) % 16;
  const pos = k % 16;
  // a heartbeat, a little faster than it should be
  if (pos === 0 || pos === 3) note(c, t, (v) => timp(v, t, pos ? 0.34 : 0.5, 55));
  if (bar % 2 === 1 && (pos === 8 || pos === 11)) note(c, t, (v) => timp(v, t, pos === 8 ? 0.36 : 0.24, 55));
  // footsteps in the bass, one semitone at a time
  if (pos % 4 === 0 || (pos === 14 && bar % 2 === 1)) {
    const m = 38 + CREEP[(bar % 4) * 4 + Math.floor(pos / 4)];
    note(c, t, (v) => pluck(v, mtof(m), t, 0.34, 0.22, 2.4));
    note(c, t, (v) => pluck(v, mtof(m + 12), t, 0.2, 0.09, 1.2));
  }
  // a clock that does not agree
  if (k % 3 === 0) note(c, t, (v) => hat(v, t, k % 6 ? 0.03 : 0.06, 0.02, v.out, c.rng));
  // held seconds in the strings, and breath
  if (pos === 0 && bar % 2 === 0) {
    const [a, b] = [[62, 63], [62, 65], [61, 62], [57, 58]][(bar / 2) % 4];
    for (const m of [a, b]) note(c, t, (v) => padNote(v, mtof(m), t, sd * 10, sd * 12, sd * 9, 0.045, 1000));
    note(c, t, (v) => choirNote(v, mtof(50), t, sd * 8, sd * 12, sd * 8, 0.055, 'oo'));
  }
  if (pos === 8 && bar % 4 === 2) note(c, t, (v) => inhale(v, t, sd * 7.5, 0.12, c.rng, 300, 1500));
  // the reflected tune, half heard, two bars in four
  if (bar % 4 < 2) {
    for (const [s, len, d] of TURNED[(Math.floor(bar / 4) * 4 + (bar % 4)) % 16]) {
      if (s * 2 === pos) note(c, t, (v) => strings(v, mtof(deg(d, 50)), t, len * 2 * sd, 0.1, 800));
    }
  } else if (cue.lamps > 0) {
    // each lamp he has lit gives a little of the true one back
    for (const [s, , d, r] of TITLE[(Math.floor(bar / 4) * 4 + (bar % 4) - 2) % 16]) {
      if (s * 2 === pos) note(c, t, (v) => bell(v, mtof(deg(d, 74, r ?? 0)), t, 1.6, 0.08 + 0.04 * cue.lamps, MUSICBOX));
    }
  }
}

const TEN_CH: Chord[] = [Dm, Dm, Bb, C, Gm, Dm, Eb, A, Bb, A];
/** The horn line: the turned tune's opening, drawn out over the ten bars. [step, length, degree, raised?] */
const HORN: Tune = [
  [[0, 12, 7], [12, 8, 5]],
  [[0, 12, 4], [12, 8, 2]],
  [[0, 12, 5], [12, 4, 6], [16, 4, 7]],
  [[0, 20, 6]],
  [[0, 12, 5], [12, 8, 3]],
  [[0, 12, 4], [12, 8, 2]],
  [[0, 12, 3], [12, 8, 5]],
  [[0, 12, 4], [12, 8, 6, 1]],
  [[0, 12, 7], [12, 4, 8], [16, 4, 9]],
  [[0, 16, 8]],
];
const GROUPS = [0, 6, 12, 16];

/** The last two beats of each bar belong to the ward behind that door. */
function wardVoice(c: StepCtx, w: number, j: number, ch: Chord): void {
  const { t, sd } = c;
  const tn = voiced(ch, 62);
  const m = tn[j % 3];
  switch (w) {
    case 0: // Mossjaw's log drum
      note(c, t, (v) => tone(v, 'sine', j % 2 ? 210 : 280, j % 2 ? 130 : 170, t, 0.002, 0.18, 0.3));
      break;
    case 1: // the Abbess's chant, in fifths
      if (j % 2 === 0) for (const o of [0, 7]) note(c, t, (v) => choirNote(v, mtof(tn[0] - 12 + (j === 2 ? 1 : 0) + o), t, 0.04, sd * 2.4, 0.2, 0.08, 'oo'));
      break;
    case 2: // the Sexton's hand bells
      if (j % 2 === 0) note(c, t, (v) => bell(v, mtof(m + 12), t, 1, 0.2, BELL));
      break;
    case 3: // the Prior's anvil
      note(c, t, (v) => {
        fmBell(v, 880, t, 0.16, j % 2 ? 0.06 : 0.13, 2.76, 3);
        noiseHit(v, 'white', 'bandpass', 3600, 3000, 3, t, 0.001, 0.05, 0.14, v.out, c.rng);
      });
      break;
    case 4: // Veyra's glass
      note(c, t, (v) => fmBell(v, mtof(tn[(4 - j + 3) % 3] + 24 - (j > 1 ? 12 : 0)), t, 0.5, 0.09, 4, 1.2));
      break;
    case 5: // Grist's millstone, grinding round
      if (j % 2 === 0) note(c, t, (v) => noiseHit(v, 'brown', 'bandpass', 260, 620, 2, t, sd * 0.9, sd * 1.2, 0.6, v.out, c.rng));
      break;
    case 6: // Canticle's organ
      note(c, t, (v) => organ(v, mtof(tn[j % 3] + (j === 3 ? 12 : 0)), t, sd * 1.1, 0.12));
      break;
    case 7: // Mother Sorrel's thorns
      note(c, t, (v) => pluck(v, mtof(m + (j > 1 ? 12 : 0)), t, 0.12, 0.13, 2.4, v.out, 'triangle'));
      break;
    case 8: // the Wyrd Three, one after another, then together
      if (j < 3) note(c, t, (v) => choirNote(v, mtof(tn[j]), t, 0.03, sd * (4.2 - j), 0.2, 0.07, 'ah'));
      break;
    default: // the last door is Umbra's own: nothing at all
  }
}

function doorsBar(c: StepCtx, k: number): void {
  const { t, sd } = c;
  const bar = Math.floor(k / 20);
  const w = bar % 10;
  const round = Math.floor(bar / 10);
  const pos = k % 20;
  const ch = TEN_CH[w];
  const g = GROUPS.indexOf(pos);
  // the last door swings on nothing: only its bell and the silence
  const hush = w === 9 && pos >= 12;
  if (hush) {
    if (pos === 12) note(c, t, (v) => inhale(v, t, sd * 7.6, 0.2, c.rng, 300, 3000));
    return;
  }
  if (g >= 0) {
    note(c, t, (v) => timp(v, t, g ? 0.3 : 0.4, mtof(inOct(ch[0], 38))));
    if (g !== 3) for (const m of voiced(ch, 50)) note(c, t, (v) => brass(v, mtof(m), t, sd * 1.5, g ? 0.03 : 0.045));
  }
  // a knock at each door, and its bell
  if (pos === 0) {
    note(c, t, (v) => bell(v, mtof(50 + DOOR_NOTES[w]), t, 2.2, 0.3, BELL));
    note(c, t, (v) => kick(v, t, 0.36));
  }
  if (pos === 12 || pos === 16) note(c, t, (v) => brush(v, t, 0.2, v.out, c.rng));
  if (pos === 6) note(c, t, (v) => kick(v, t, 0.4));
  // the marching bass, in eighths
  if (pos % 2 === 0) {
    const r = inOct(ch[0], 38);
    const m = r + [0, 0, 12, 0, 0, 12, 0, 7, 0, 12][pos / 2];
    note(c, t, (v) => pluck(v, mtof(m), t, 0.15, g >= 0 ? 0.17 : 0.1, 1.7));
    note(c, t, (v) => hat(v, t, g >= 0 ? 0.08 : 0.04, 0.035, v.out, c.rng));
  }
  if (pos >= 12 && pos < 20 && pos % 2 === 0) wardVoice(c, w, (pos - 12) / 2, ch);
  for (const [s, len, d, r] of HORN[w]) {
    if (s !== pos) continue;
    note(c, t, (v) => brass(v, mtof(deg(d, 50, r ?? 0)), t, len * sd * 0.95, 0.1));
    if (round % 2 === 1) note(c, t, (v) => choirNote(v, mtof(deg(d, 62, r ?? 0)), t, 0.06, len * sd * 0.8, 0.2, 0.085, 'ah'));
  }
}

/** Two falls of the bass from D to A, then the way out through the true tune's own chords. */
const FALL_CH: Chord[] = [Dm, C, Bb, A, Gm, Dm, Edim, A, Dm, Bb, F, C, Dm, Gm, A, A];
const FALL_BASS = [38, 36, 34, 33, 43, 41, 40, 33, 38, 34, 41, 36, 38, 43, 45, 33];
/** The turned tune's falling thirds made into one long line over eight bars: [step, length, degree, raised?]. */
const GREAT: Tune = [
  [[0, 6, 7], [6, 2, 5], [8, 8, 4]],
  [[0, 6, 6], [6, 2, 4], [8, 8, 3]],
  [[0, 6, 5], [6, 2, 3], [8, 8, 2]],
  [[0, 12, 4], [12, 4, 6, 1]],
  [[0, 6, 3], [6, 2, 5], [8, 8, 7]],
  [[0, 6, 4], [6, 2, 5], [8, 8, 7]],
  [[0, 6, 8], [6, 2, 6], [8, 8, 5]],
  [[0, 16, 4]],
];

function collapseBar(c: StepCtx, k: number): void {
  const { t, sd } = c;
  const bar = Math.floor(k / 16) % 16;
  const pos = k % 16;
  const ch = FALL_CH[bar];
  const up = voiced(ch, 62);
  const second = bar >= 8;
  // drums: the heartbeat has become a charge
  if (pos % 4 === 0 || pos === 14 || (bar % 2 === 1 && pos === 10)) note(c, t, (v) => kick(v, t, pos === 0 ? 0.62 : 0.46));
  if (pos === 4 || pos === 12) note(c, t, (v) => brush(v, t, 0.27, v.out, c.rng));
  if (pos % 2 === 0) note(c, t, (v) => hat(v, t, pos % 4 === 2 ? 0.09 : 0.045, 0.035, v.out, c.rng));
  if (bar % 4 === 3 && pos >= 8) note(c, t, (v) => timp(v, t, 0.16 + (pos - 8) * 0.03, 73));
  if (bar % 8 === 0 && pos === 0) note(c, t, (v) => crash(v, t, 0.13, 1.8, c.rng));
  // the floor goes from under it
  if (pos % 2 === 0) note(c, t, (v) => pluck(v, mtof(FALL_BASS[bar] + (pos % 8 === 6 ? 12 : 0)), t, 0.17, pos % 4 ? 0.13 : 0.2, 2.2));
  // the organ runs
  const run = [0, 1, 2, 3, 2, 1, 2, 1][pos % 8];
  const om = run === 3 ? up[0] + 12 : up[run];
  note(c, t, (v) => organ(v, mtof(om), t, sd * 0.8, pos % 4 === 0 ? 0.08 : 0.052));
  // the choir
  if (pos === 0) for (const m of voiced(ch, 57).slice(1)) note(c, t, (v) => choirNote(v, mtof(m), t, 0.07, sd * 12, 0.25, 0.065, 'ah'));
  for (const [s, len, d, r] of GREAT[bar % 8]) {
    if (s !== pos || second) continue;
    note(c, t, (v) => brass(v, mtof(deg(d, 50, r ?? 0)), t, len * sd * 0.95, 0.13));
    note(c, t, (v) => strings(v, mtof(deg(d, 62, r ?? 0)), t, len * sd * 0.95, 0.075, 2600));
  }
  // and over it the true tune, right way up, for as long as he stands
  if (second) {
    for (const [s, len, d, r] of TITLE[bar - 8]) {
      if (Math.round((s * 16) / 6) !== pos) continue;
      const dur = (len * 16 * sd) / 6;
      note(c, t, (v) => bell(v, mtof(deg(d, 74, r ?? 0)), t, dur + 0.7, 0.24, MUSICBOX));
      note(c, t, (v) => brass(v, mtof(deg(d, 62, r ?? 0)), t, dur * 0.95, 0.1));
    }
  }
}

/** Lights Out: everything has been drunk but a clock and three notes. */
function hollowBar(c: StepCtx, k: number): void {
  const { t } = c;
  if (k % 4 === 0) note(c, t, (v) => hat(v, t, 0.1, 0.02, v.out, c.rng));
  const at = [0, 6, 12, 22].indexOf(k % 32);
  if (at >= 0) note(c, t, (v) => bell(v, mtof([86, 89, 93, 94][at]), t, 1.3, 0.13, MUSICBOX));
  if (k === 0) note(c, t, (v) => padNote(v, mtof(38), t, 0.3, 1.8, 0.6, 0.06, 500));
}

function makeUmbra(): Song {
  // a fresh fight, or the song starting again mid-fight: go by the intensity until an event says better
  cue.phase = 0;
  cue.lightsOut = false;
  let cur = 0;
  let from = 0;
  let hollow = -1;
  return {
    spb: 4,
    fadeIn: 0.8,
    bpm: (i) => BPM[(cur || cue.phase || phaseAt(i)) - 1],
    play(c: StepCtx) {
      const want = cue.phase || phaseAt(c.inten);
      if (cur === 0) cur = want;
      let k = c.step - from;
      // a phase turns the music on the next beat, from the top of its own form
      if (want !== cur && k % 4 === 0) {
        cur = want;
        from = c.step;
        k = 0;
        hollow = -1;
      }
      if (cur === 4 && cue.lightsOut) {
        if (hollow < 0) hollow = c.step;
        hollowBar(c, c.step - hollow);
        return;
      }
      if (hollow >= 0) {
        // it has landed: the orchestra comes back at the head of the true tune
        hollow = -1;
        from = c.step - 8 * BAR[3];
        k = 8 * BAR[3];
        note(c, c.t, (v) => crash(v, c.t, 0.16, 2, c.rng));
      }
      [mirrorBar, darkBar, doorsBar, collapseBar][cur - 1](c, k);
    },
  };
}

// -------------------------------------------------------------- the bundle

export const UMBRA_AUDIO: LevelAudio = {
  sfx: Object.fromEntries(Object.keys(R).map((n) => ['br_umbra_' + n, [R[n], SP[n]] as [Recipe, SfxSpec]])),
  songs: { br_umbra: makeUmbra },
  music: 'br_umbra',
  event(ev, sim, play) {
    const pan = (x: number): number => clamp((x - sim.hero.x) / 420, -0.8, 0.8);
    const say = (n: string, x: number, opts: { gain?: number; pitch?: number } = {}): void => play('br_umbra_' + n, { pan: pan(x), ...opts });
    switch (ev.t) {
      // its own voices stand in for the shared roars
      case 'bossPhase':
      case 'bossIntro':
      case 'bossDown':
        return true;
      case 'announce':
        return ev.tone === 'boss';
      case 'death':
        return ev.kind === 'umbra';
      case 'hazardHit': {
        const n: Record<number, string> = { [HZ.mirrorSelf]: 'mirror_hit', [HZ.mirrorHero]: '', [HZ.beam]: 'beam', [HZ.ash]: 'ash', [HZ.snuff]: 'hand_hit', [HZ.hands]: 'hand_hit', [HZ.door]: 'door_hit', [HZ.lightsOut]: '' };
        if (!(ev.kind in n)) return false;
        if (n[ev.kind]) say(n[ev.kind], ev.x);
        return true;
      }
      case 'm':
        break;
      default:
        return false;
    }
    if (!ev.k.startsWith('umbra_')) return false;
    const k = ev.k.slice(6);
    const a = arenaOf(sim);
    cue.lamps = a.lamps.filter((l) => l.lit).length;
    switch (k) {
      case 'rise':
        cue.phase = 1;
        cue.lightsOut = false;
        play('br_umbra_rise');
        break;
      case 'phase':
        cue.phase = ev.a;
        cue.lightsOut = false;
        play('br_umbra_phase' + ev.a);
        break;
      case 'beam':
        say('beam_aim', ev.x);
        break;
      case 'lampOut':
        // the four that go together at phase 2 are in that phase's own sound
        if (!(a.phase === 2 && a.phaseT < 0.1)) say('lamp_out', ev.x);
        break;
      case 'lampLit':
        say('lamp_lit', ev.x);
        break;
      case 'door':
        say('door', ev.x, { pitch: 2 ** (DOOR_NOTES[ev.a] / 12) });
        break;
      case 'lightsOut':
        cue.lightsOut = true;
        play('br_umbra_lights_out');
        break;
      case 'lightsHit':
        cue.lightsOut = false;
        play(ev.a ? 'br_umbra_lights_safe' : 'br_umbra_lights_hit');
        break;
      case 'defeat':
        cue.lightsOut = false;
        play('br_umbra_defeat');
        break;
      case 'mirror':
      case 'trail':
      case 'stalk':
      case 'snuff':
      case 'blink':
      case 'grasp':
      case 'hands':
        say(k, ev.x);
        break;
      default:
        break; // 'doors' opens with its first door
    }
    return true;
  },
};

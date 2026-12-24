/**
 * Level 4 sound: plate iron on flagstones.
 *
 * Effects 'br_prior_*': the two sounds that matter most are how a blow went,
 * a dry high ring when his armour turns it and a short thick chop when it
 * bites, so the armoured side can be heard as well as seen. Every warning has
 * its own voice: the sweep a blade drawn along stone, the charge three boot
 * scrapes under a rattling shield, the heel kick a creak of harness, the
 * javelins a drawn-back breath, the Turnabout iron grinding round.
 *
 * Music 'br_prior': a limping march in G Dorian, 5/4 (counted 3 + 2, the way
 * he walks: long stride, short plant), 100-114 BPM. Field drum and anvil, a
 * low men's drone, and a horn call. What sets it apart from the other nine:
 * the five-beat bar, the anvil, and that the tune is turned about with him.
 * From half health the horn plays its melody upside down (every step up
 * becomes a step down, the chords mirrored with it), as the shield goes from
 * his breast to his back.
 */
import { note, type Song, type StepCtx } from '../../../../audio/music';
import { S, type Recipe, type SfxSpec } from '../../../../audio/sfx';
import { BELL, Voice, bell, choirNote, clamp, fmBell, glide, mtof, noiseHit, padNote, perc, swell, tone, type Partials } from '../../../../audio/synth';
import type { LevelAudio } from '../../contract';
import { HZ, PR } from './data';

// ------------------------------------------------------------------ helpers

/** Struck plate: stiff-bar partials, no fundamental to speak of. */
const PLATE: Partials = [[1, 1, 1], [1.52, 0.7, 0.8], [2.76, 0.6, 0.55], [4.1, 0.35, 0.35], [5.4, 0.25, 0.22]];

function plate(v: Voice, f: number, t: number, dur: number, peak: number, rnd: () => number): void {
  bell(v, f, t, dur, peak, PLATE);
  noiseHit(v, 'white', 'bandpass', 5200, 3600, 1.6, t, 0.0006, 0.018, peak * 0.5, v.out, rnd);
}

/** Loose harness: a scatter of small links. */
function jingle(v: Voice, t: number, n: number, spread: number, peak: number, rnd: () => number): void {
  for (let i = 0; i < n; i++) noiseHit(v, 'white', 'bandpass', 3200 + rnd() * 2600, 3000, 7, t + rnd() * spread, 0.0008, 0.022, peak * (0.5 + rnd() * 0.5), v.out, rnd);
}

/** A weight set down on stone. */
function thud(v: Voice, t: number, peak: number, rnd: () => number, f = 95): void {
  tone(v, 'sine', f, f * 0.48, t, 0.003, 0.17, peak);
  tone(v, 'triangle', f * 2.2, f, t, 0.002, 0.06, peak * 0.4);
  noiseHit(v, 'brown', 'lowpass', 900, 260, 0.8, t, 0.002, 0.11, peak * 0.8, v.out, rnd);
}

/** Iron dragged over stone. */
function scrape(v: Voice, t: number, a: number, d: number, f0: number, f1: number, peak: number, rnd: () => number): void {
  noiseHit(v, 'white', 'bandpass', f0, f1, 5, t, a, d, peak, v.out, rnd);
  noiseHit(v, 'pink', 'bandpass', f0 * 0.42, f1 * 0.42, 3, t, a, d, peak * 0.7, v.out, rnd);
}

/** Falling stone. */
function rubble(v: Voice, t: number, n: number, spread: number, peak: number, rnd: () => number): void {
  for (let i = 0; i < n; i++) {
    const tt = t + rnd() * spread;
    noiseHit(v, 'brown', 'bandpass', 500 + rnd() * 900, 380, 1.6, tt, 0.001, 0.05 + rnd() * 0.05, peak * (0.4 + rnd() * 0.6), v.out, rnd);
  }
}

/** A cold horn: a saw through a filter that opens with the breath. */
function horn(v: Voice, f: number, t: number, a: number, hold: number, r: number, peak: number, bright: number): void {
  const g = v.gain(0);
  swell(g.gain, t, peak, a, hold, r);
  const lp = v.filter('lowpass', f * 1.6, 1.1, g);
  lp.frequency.setValueAtTime(f * 1.4, t);
  lp.frequency.linearRampToValueAtTime(f * bright, t + a + 0.03);
  lp.frequency.linearRampToValueAtTime(f * bright * 0.6, t + a + hold + r);
  const t1 = t + a + hold + r + 0.03;
  v.osc('sawtooth', f, t, t1, lp).detune.value = -4;
  v.osc('sawtooth', f, t, t1, lp).detune.value = 5;
}

// ------------------------------------------------------------------ effects

const step: Recipe = (v, k) => {
  thud(v, v.t, 0.5, k.rnd, 88 * k.p);
  jingle(v, v.t + 0.02, 4, 0.09, 0.1, k.rnd);
};

/** Turned by the armour: high, dry, over at once. */
const glance: Recipe = (v, k) => plate(v, 1480 * k.p, v.t, 0.2, 0.42, k.rnd);

/** Bitten: cloth and what is under it. */
const bite: Recipe = (v, k) => {
  const t = v.t;
  noiseHit(v, 'pink', 'bandpass', 1500 * k.p, 480, 1.1, t, 0.001, 0.075, 0.7, v.out, k.rnd);
  tone(v, 'triangle', 250 * k.p, 95, t, 0.002, 0.1, 0.45);
};

const biteBig: Recipe = (v, k) => {
  const t = v.t;
  noiseHit(v, 'pink', 'bandpass', 1900 * k.p, 420, 1, t, 0.001, 0.11, 0.8, v.out, k.rnd);
  tone(v, 'triangle', 300 * k.p, 80, t, 0.002, 0.16, 0.6);
  bell(v, 620 * k.p, t, 0.25, 0.14, PLATE);
};

const sweepWarn: Recipe = (v, k) => {
  // the blade drawn back along the stones, its pitch climbing until it goes
  const t = v.t;
  scrape(v, t, 0.5, 0.3, 1300 * k.p, 3900 * k.p, 0.42, k.rnd);
  const g = v.gain(0);
  swell(g.gain, t + 0.08, 0.1, 0.4, 0.15, 0.2);
  const o = v.osc('triangle', 520, t + 0.08, t + 0.9, g);
  glide(o.frequency, t + 0.08, 440 * k.p, 990 * k.p, 0.7);
};

const sweep: Recipe = (v, k) => {
  const t = v.t;
  noiseHit(v, 'pink', 'bandpass', 420, 2100, 1.1, t, 0.05, 0.16, 0.8, v.out, k.rnd);
  noiseHit(v, 'white', 'bandpass', 2400, 900, 1.4, t + 0.05, 0.02, 0.16, 0.35, v.out, k.rnd);
  tone(v, 'sine', 170, 70, t, 0.02, 0.2, 0.4);
};

const bashWarn: Recipe = (v, k) => {
  // shield up, then three scrapes of the boot
  const t = v.t;
  plate(v, 392 * k.p, t, 0.3, 0.4, k.rnd);
  for (let i = 0; i < 3; i++) scrape(v, t + 0.2 + i * 0.2, 0.05, 0.1, 900 + i * 240, 520, 0.38 + i * 0.07, k.rnd);
  tone(v, 'sawtooth', 62, 98, t + 0.15, 0.55, 0.12, 0.14, v.filter('lowpass', 420, 1));
};

const dash: Recipe = (v, k) => {
  const t = v.t;
  noiseHit(v, 'brown', 'lowpass', 300, 1500, 0.8, t, 0.08, 0.3, 0.8, v.out, k.rnd);
  for (let i = 0; i < 4; i++) thud(v, t + i * 0.075, 0.32, k.rnd, 105);
  jingle(v, t, 9, 0.32, 0.16, k.rnd);
};

const crash: Recipe = (v, k) => {
  // a whole suit of armour meets a pillar; the pillar answers
  const t = v.t;
  tone(v, 'sine', 120, 34, t, 0.002, 0.5, 0.5);
  noiseHit(v, 'white', 'lowpass', 5200, 500, 0.7, t, 0.001, 0.26, 0.45, v.out, k.rnd);
  plate(v, 311 * k.p, t, 1.0, 0.5, k.rnd);
  plate(v, 466 * k.p, t + 0.05, 0.7, 0.26, k.rnd);
  rubble(v, t + 0.12, 9, 0.6, 0.5, k.rnd);
  jingle(v, t + 0.3, 8, 0.45, 0.13, k.rnd);
  // and the ringing in his helm
  tone(v, 'sine', 1865 * k.p, 1840 * k.p, t + 0.1, 0.05, 1.1, 0.07);
};

const stop: Recipe = (v, k) => {
  scrape(v, v.t, 0.01, 0.32, 2100, 700, 0.45, k.rnd);
  thud(v, v.t + 0.2, 0.4, k.rnd);
};

const kickWarn: Recipe = (v, k) => {
  // leather and buckles taking the strain
  const t = v.t;
  for (let i = 0; i < 6; i++) noiseHit(v, 'pink', 'bandpass', (520 + i * 130) * k.p, 480 + i * 130, 11, t + i * 0.095, 0.012, 0.055, 0.95, v.filter('lowpass', 6000, 0.7, v.gain(4)), k.rnd);
  jingle(v, t + 0.45, 4, 0.2, 0.12, k.rnd);
};

const kick: Recipe = (v, k) => {
  const t = v.t;
  thud(v, t, 0.6, k.rnd, 125);
  plate(v, 700 * k.p, t, 0.18, 0.22, k.rnd);
  rubble(v, t + 0.03, 4, 0.2, 0.4, k.rnd);
};

const javWarn: Recipe = (v, k) => {
  const t = v.t;
  noiseHit(v, 'pink', 'bandpass', 520, 1500, 1.6, t, 0.42, 0.16, 0.36, v.out, k.rnd);
  tone(v, 'triangle', 294 * k.p, 440 * k.p, t, 0.35, 0.2, 0.13);
  tone(v, 'triangle', 294 * k.p, 440 * k.p, t + 0.4, 0.3, 0.2, 0.13);
};

const throwIt: Recipe = (v, k) => {
  const t = v.t;
  noiseHit(v, 'white', 'bandpass', 900, 3400, 2.2, t, 0.02, 0.17, 0.6, v.out, k.rnd);
  tone(v, 'triangle', 330, 150, t, 0.004, 0.1, 0.25);
};

const javLand: Recipe = (v, k) => {
  // it bites the stone; the slabs stand up; the shaft hums
  const t = v.t;
  thud(v, t, 0.6, k.rnd, 135);
  rubble(v, t + 0.01, 6, 0.16, 0.5, k.rnd);
  const g = v.gain(0);
  perc(g.gain, t, 0.22, 0.004, 0.42);
  const trem = v.gain(0.12, g.gain);
  v.osc('sine', 27, t, t + 0.46, trem);
  v.osc('triangle', 208 * k.p, t, t + 0.46, g);
};

const wallBreak: Recipe = (v, k) => {
  thud(v, v.t, 0.45, k.rnd, 110);
  rubble(v, v.t, 9, 0.3, 0.55, k.rnd);
};

const flipWarn: Recipe = (v, k) => {
  // straps let go, and the iron grinds round him
  const t = v.t;
  for (const d of [0, 0.09]) noiseHit(v, 'white', 'bandpass', 2600, 2200, 5, t + d, 0.001, 0.03, 0.5, v.out, k.rnd);
  scrape(v, t + 0.12, 0.42, 0.22, 420 * k.p, 1700 * k.p, 0.5, k.rnd);
  tone(v, 'sawtooth', 73, 147, t + 0.12, 0.42, 0.18, 0.16, v.filter('lowpass', 620, 1.5));
};

const flip: Recipe = (v, k) => {
  // seated on the other side: two bolts, one deep plate
  const t = v.t;
  plate(v, 233 * k.p, t, 0.9, 0.55, k.rnd);
  plate(v, 349 * k.p, t + 0.07, 0.6, 0.3, k.rnd);
  thud(v, t, 0.5, k.rnd, 100);
};

const flipHit: Recipe = (v, k) => {
  noiseHit(v, 'pink', 'bandpass', 500, 1900, 1, v.t, 0.03, 0.18, 0.6, v.out, k.rnd);
  thud(v, v.t + 0.02, 0.5, k.rnd, 115);
};

const turnabout: Recipe = (v, k) => {
  // the horn of the watch, a fifth and then the fifth turned over
  const t = v.t;
  horn(v, 196 * k.p, t, 0.05, 0.3, 0.12, 0.2, 5);
  horn(v, 293.7 * k.p, t + 0.4, 0.05, 0.3, 0.12, 0.2, 5);
  horn(v, 130.8 * k.p, t + 0.8, 0.06, 0.6, 0.4, 0.26, 6);
  tone(v, 'sine', 98, 48, t + 0.8, 0.01, 0.9, 0.4);
};

const gate: Recipe = (v, k) => {
  // chain over a drum, the bars going up, and one stroke of the watch bell
  const t = v.t;
  for (let i = 0; i < 9; i++) {
    const tt = t + i * 0.075;
    noiseHit(v, 'white', 'bandpass', 1900 + (i % 2) * 500, 1500, 5, tt, 0.001, 0.035, 0.4, v.out, k.rnd);
    tone(v, 'triangle', 150, 95, tt, 0.002, 0.05, 0.2);
  }
  scrape(v, t, 0.3, 0.4, 340, 620, 0.35, k.rnd);
  plate(v, 196, t + 0.72, 1.1, 0.4, k.rnd);
  bell(v, 98, t + 0.8, 2.2, 0.4, BELL);
};

const defeat: Recipe = (v, k) => {
  // the shield, the knee, the halberd; then the gate he kept, and quiet
  const t = v.t;
  thud(v, t + 0.56, 0.6, k.rnd, 92);
  plate(v, 262, t + 0.735, 0.9, 0.5, k.rnd);
  plate(v, 277, t + 0.9, 0.5, 0.22, k.rnd);
  jingle(v, t + 0.75, 8, 0.4, 0.12, k.rnd);
  plate(v, 523, t + 1.47, 0.5, 0.26, k.rnd);
  plate(v, 494, t + 1.6, 0.3, 0.12, k.rnd);
  for (const [f, d] of [[196, 0], [293.7, 0.12], [392, 0.24], [493.9, 0.5]]) choirNote(v, f, t + 1.35 + d, 0.45, 0.6, 1.0, 0.075, 'oo');
  bell(v, 98, t + 1.4, 2.4, 0.35, BELL);
};

const SFX: Record<string, [Recipe, SfxSpec]> = {
  br_prior_step: [step, S(120, 3, 0.3, 0.5, 60)],
  br_prior_glance: [glance, S(85, 3, 0.3, 0.42, 90)],
  br_prior_bite: [bite, S(85, 3, 0.25, 0.55, 70)],
  br_prior_bitebig: [biteBig, S(85, 3, 0.4, 0.6, 70)],
  br_prior_sweepwarn: [sweepWarn, S(200, 2, 1.0, 0.75, 20, 2)],
  br_prior_sweep: [sweep, S(100, 2, 0.35, 0.95, 40, 2)],
  br_prior_bashwarn: [bashWarn, S(200, 1, 1.0, 0.85, 20, 2)],
  br_prior_dash: [dash, S(200, 1, 0.6, 0.85, 30, 2)],
  br_prior_crash: [crash, S(300, 1, 1.6, 1, 15, 3)],
  br_prior_stop: [stop, S(200, 1, 0.6, 0.7)],
  br_prior_kickwarn: [kickWarn, S(200, 1, 0.8, 0.85, 20, 2)],
  br_prior_kick: [kick, S(100, 2, 0.45, 0.9, 30, 2)],
  br_prior_javwarn: [javWarn, S(200, 1, 1.05, 0.8, 20, 2)],
  br_prior_throw: [throwIt, S(80, 2, 0.3, 0.85, 40, 2)],
  br_prior_javland: [javLand, S(80, 2, 0.6, 0.85, 40, 2)],
  br_prior_wallbreak: [wallBreak, S(80, 2, 0.55, 0.7)],
  br_prior_flipwarn: [flipWarn, S(200, 1, 0.9, 0.85, 20, 2)],
  br_prior_flip: [flip, S(200, 1, 1.1, 0.9, 15, 2)],
  br_prior_fliphit: [flipHit, S(100, 1, 0.4, 0.8)],
  br_prior_turnabout: [turnabout, S(500, 1, 2.0, 0.9, 0, 3)],
  br_prior_gate: [gate, S(500, 1, 4.0, 0.9, 0, 3)],
  br_prior_defeat: [defeat, S(500, 1, 4.8, 1, 0, 3)],
};

// --------------------------------------------------------------------- song

/** G Dorian, by degree (0 = G). Its steps read the same upward and downward, so a tune can be turned over inside it. */
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const deg = (d: number, tonic = 55): number => tonic + 12 * Math.floor(d / 7) + DORIAN[((d % 7) + 7) % 7];
/** Root and fifth change places, the third stays: chord tones stay chord tones. */
const mirror = (d: number): number => 4 - d;

/** Chord roots per bar: i, VII, i, IV | i, III, VII, i. */
const ROOTS = [0, -1, 0, 3, 0, 2, -1, 0];
/** The watch-call, per bar: [step, length, degree]; 20 steps to a bar, accents on 0 and 12. */
const CALL: [number, number, number][][] = [
  [[0, 6, 0], [6, 2, 0], [8, 4, 2], [12, 8, 4]],
  [[0, 8, 3], [8, 4, 1], [12, 8, -1]],
  [[0, 6, 0], [6, 2, 2], [8, 4, 4], [12, 8, 7]],
  [[0, 12, 5], [12, 4, 3], [16, 4, 5]],
  [[0, 6, 4], [6, 2, 4], [8, 4, 2], [12, 8, 0]],
  [[0, 8, 6], [8, 4, 4], [12, 8, 2]],
  [[0, 4, 1], [4, 4, 3], [8, 4, 5], [12, 4, 3], [16, 4, 1]],
  [[0, 16, 0]],
];

const smooth = (x: number, a: number, b: number): number => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

function field(c: StepCtx, t: number, peak: number, open: boolean): void {
  // a deep rope-tension drum: skin, and the snares under it
  note(c, t, (v) => {
    tone(v, 'sine', open ? 130 : 190, open ? 58 : 120, t, 0.002, open ? 0.26 : 0.09, peak);
    noiseHit(v, 'white', 'bandpass', 1900, 1300, 0.9, t, 0.001, open ? 0.07 : 0.1, peak * (open ? 0.25 : 0.6), v.out, c.rng);
  });
}

function anvil(c: StepCtx, t: number, peak: number, f: number): void {
  note(c, t, (v) => {
    bell(v, f, t, 0.55, peak, PLATE);
    noiseHit(v, 'white', 'bandpass', 5200, 4200, 2, t, 0.0005, 0.012, peak * 0.5, v.out, c.rng);
  });
}

function makePrior(): Song {
  let turned = false;
  return {
    spb: 4,
    fadeIn: 0.8,
    bpm: (i) => 100 + 14 * smooth(i, 0.4, 0.95),
    play(c) {
      const BAR = 20;
      const bar = Math.floor(c.step / BAR) % 8;
      const pos = c.step % BAR;
      const { t, sd } = c;
      const i = c.inten;
      const p1 = smooth(i, 0.42, 0.58);
      const p2 = smooth(i, 0.64, 0.7);
      const p3 = smooth(i, 0.78, 0.95);
      // the tune turns about on a bar line
      if (pos === 0) turned = i > 0.67;
      const root = turned ? mirror(ROOTS[bar] + 4) : ROOTS[bar];

      // the march: long stride (3), short plant (2)
      const lift = 0.72 + 0.28 * smooth(i, 0.35, 0.8);
      if (pos === 0) field(c, t, 0.52 * lift, true);
      if (pos === 12) field(c, t, 0.44 * lift, true);
      if (pos === 8 || pos === 16) field(c, t, 0.2, false);
      if (p1 > 0 && (pos === 6 || pos === 10 || pos === 18 || pos === 19)) field(c, t, 0.12 * p1, false);
      if (p2 > 0 && (pos === 3 || pos === 5 || pos === 14 || pos === 15)) field(c, t, 0.11 * p2, false);
      if (p3 > 0 && pos % 2 === 1) field(c, t, 0.06 * p3, false);
      // the anvil answers the plant; both feet once he has turned
      if (pos === 12) anvil(c, t, 0.075, 740);
      if (pos === 0 && p2 > 0.5) anvil(c, t, 0.06, 622);
      if (pos === 16 && p3 > 0.3) anvil(c, t, 0.045, 880);

      // men's drone, root and fifth, a breath before each bar line
      if (pos === 0) {
        const len = sd * BAR;
        note(c, t, (v) => choirNote(v, mtof(deg(root, 43)), t, 0.25, len - 0.7, 0.4, 0.075 * lift, 'oo'));
        note(c, t, (v) => choirNote(v, mtof(deg(root + 4, 43)), t, 0.35, len - 0.8, 0.4, 0.05 + 0.02 * p2, p2 > 0.5 ? 'ah' : 'oo'));
        note(c, t, (v) => padNote(v, mtof(deg(root, 31)), t, 0.05, len - 0.4, 0.3, 0.075 * lift, 420));
      }
      // low strings walk in the gaps of the step
      if (p1 > 0 && (pos === 0 || pos === 4 || pos === 8 || pos === 12 || pos === 16)) {
        const d = root + [0, 0, 4, 0, 2][pos / 4];
        note(c, t, (v) => {
          const lp = v.filter('lowpass', 900 + 500 * p3, 1.2);
          tone(v, 'sawtooth', mtof(deg(d, 43)), null, t, 0.006, sd * 2.6, 0.07 * p1, lp);
        });
      }
      // the call: one horn, then a second a third away, then trumpets an octave up
      for (const [s, len, d0] of CALL[bar]) {
        if (s !== pos) continue;
        const d = turned ? mirror(d0) : d0;
        const hold = Math.max(0.05, len * sd - 0.17);
        note(c, t, (v) => horn(v, mtof(deg(d)), t, 0.035, hold, 0.12, 0.055 + 0.03 * p1, 4.2 + 2 * p2));
        if (p2 > 0) note(c, t, (v) => horn(v, mtof(deg(d - 2)), t, 0.045, hold, 0.12, 0.036 * p2, 3.6));
        if (p3 > 0) note(c, t, (v) => horn(v, mtof(deg(d + 7)), t + 0.008, 0.02, hold * 0.8, 0.1, 0.028 * p3, 5));
      }
      // a cold high bell marks the turned phrase
      if (p2 > 0.5 && pos === 0 && bar % 4 === 0) note(c, t, (v) => fmBell(v, mtof(deg(root + 14)), t, 1.6, 0.04, 2.76, 1.1));
    },
  };
}

// ------------------------------------------------------------------ events

export const PRIOR_AUDIO: LevelAudio = {
  sfx: SFX,
  songs: { br_prior: () => makePrior() },
  music: 'br_prior',
  event(ev, sim, play) {
    if (ev.t === 'bossDown') return true;
    if (ev.t === 'hazardHit') {
      if (ev.kind < 400 || ev.kind > 499) return false;
      const p = { pan: clamp((ev.x - sim.hero.x) / 340, -0.8, 0.8) };
      if (ev.kind === HZ.kick) play('br_prior_kick', p);
      else if (ev.kind === HZ.flip) play('br_prior_fliphit', p);
      return true;
    }
    if (ev.t !== 'm' || !ev.k.startsWith('prior_')) return false;
    const p = { pan: clamp((ev.x - sim.hero.x) / 340, -0.8, 0.8) };
    switch (ev.k) {
      case 'prior_hit':
        play(ev.a === 1 ? 'br_prior_glance' : ev.a === 2 ? 'br_prior_bitebig' : 'br_prior_bite', p);
        break;
      case 'prior_step':
        play('br_prior_step', p);
        break;
      case 'prior_gate':
        play('br_prior_gate');
        break;
      case 'prior_sweepWarn':
        // phase 2 winds up faster: the scrape climbs from higher
        play('br_prior_sweepwarn', { ...p, pitch: ev.b < PR.sweep.warn[0] ? 1.18 : 1 });
        break;
      case 'prior_sweep':
        play('br_prior_sweep', p);
        break;
      case 'prior_bashWarn':
        play('br_prior_bashwarn', p);
        break;
      case 'prior_dash':
        play('br_prior_dash', p);
        break;
      case 'prior_crash':
        play('br_prior_crash', p);
        break;
      case 'prior_stop':
        play('br_prior_stop', p);
        break;
      case 'prior_kickWarn':
        play('br_prior_kickwarn', p);
        break;
      case 'prior_javWarn':
        play('br_prior_javwarn', p);
        break;
      case 'prior_throw':
        play('br_prior_throw', p);
        break;
      case 'prior_javLand':
        play('br_prior_javland', p);
        break;
      case 'prior_wallBreak':
        play('br_prior_wallbreak', p);
        break;
      case 'prior_flipWarn':
        play('br_prior_flipwarn', p);
        break;
      case 'prior_flip':
        play('br_prior_flip', p);
        break;
      case 'prior_turnabout':
        play('br_prior_turnabout');
        break;
      case 'prior_kneel':
        play('br_prior_defeat');
        break;
      default:
        break;
    }
    return true;
  },
};

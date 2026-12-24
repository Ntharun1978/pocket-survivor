// How the Ash-Mill sounds: stone on stone, dry timber, iron and embers.
//
// Music 'br_grist': a hurdy-gurdy dance in C minor, 5/4 counted 3 + 2, 88-108
// BPM. What makes it different: the drum is the mill. One bar is one turn of
// the stone, a long grind that swells over three beats and scrapes back over
// two, and the "damsel" (the wooden peg that shakes grain down a real mill)
// clatters on top of it instead of a hat. The tune and the drone are both a
// hurdy-gurdy, which is itself a turning wheel. As the fight heats up an iron
// bar strikes on beat four, a bass voice doubles the tune and the damsel runs.
//
// Effects follow the view's two colours. What moves the floor (lever, reversal,
// seam) is iron and stone; what burns (chute, furrows, sacks) is ash and fire.
import { S, type Recipe, type SfxSpec } from '../../../../audio/sfx';
import { note, type Song, type StepCtx } from '../../../../audio/music';
import { choirNote, clamp, fmBell, glide, mtof, noiseHit, swell, tone, type Voice } from '../../../../audio/synth';
import type { LevelAudio } from '../../contract';
import { HZ } from './sim';

// ------------------------------------------------------------------ helpers

/** Stone turning on stone: two bands of low noise, throbbing at `r0` teeth a second and gliding to `r1`. */
function grind(v: Voice, t: number, a: number, hold: number, r: number, peak: number, r0: number, r1: number, rnd: () => number): void {
  const len = a + hold + r;
  const env = v.gain(0);
  swell(env.gain, t, peak, a, hold, r);
  const throb = v.gain(0.6, env);
  const depth = v.gain(0.4, throb.gain);
  glide(v.osc('triangle', r0, t, t + len + 0.03, depth).frequency, t, r0, r1, len);
  const low = v.filter('bandpass', 170, 0.9, throb);
  v.noise('brown', t, t + len + 0.03, low, 1, rnd);
  const grit = v.filter('bandpass', 900, 1.4, v.gain(0.35, throb));
  glide(grit.frequency, t, 700 + r0 * 30, 700 + r1 * 30, len);
  v.noise('pink', t, t + len + 0.03, grit, 1, rnd);
}

/** A heavy body meeting the stone. */
function thud(v: Voice, t: number, peak: number, rnd: () => number, f = 95): void {
  tone(v, 'sine', f, f * 0.45, t, 0.003, 0.32, peak);
  tone(v, 'triangle', f * 2.4, f, t, 0.002, 0.09, peak * 0.35);
  noiseHit(v, 'brown', 'lowpass', 520, 160, 0.8, t, 0.003, 0.2, peak * 0.8, v.out, rnd);
}

/** Dry wood knocking on wood. */
function clack(v: Voice, t: number, f: number, peak: number, rnd: () => number): void {
  tone(v, 'triangle', f, f * 0.86, t, 0.001, 0.05, peak);
  noiseHit(v, 'white', 'bandpass', f * 2.6, f * 2.2, 5, t, 0.0006, 0.025, peak * 0.7, v.out, rnd);
}

/** The iron bar. */
function iron(v: Voice, t: number, f: number, dur: number, peak: number, rnd: () => number): void {
  fmBell(v, f, t, dur, peak, 1.41, 2.4);
  fmBell(v, f * 2.32, t, dur * 0.5, peak * 0.4, 2.76, 1.2);
  noiseHit(v, 'white', 'bandpass', 3000, 2200, 2.5, t, 0.0006, 0.03, peak * 0.6, v.out, rnd);
}

/** Fire taking hold: a soft breath, opening upward. */
function whoomp(v: Voice, t: number, d: number, peak: number, rnd: () => number): void {
  noiseHit(v, 'pink', 'lowpass', 260, 1500, 0.8, t, 0.05, d, peak, v.out, rnd);
  tone(v, 'sine', 70, 120, t, 0.03, d * 0.6, peak * 0.5);
}

// ------------------------------------------------------------------ effects

/** The entrance, timed to the climb: the hopper shaken twice, a leap, the landing at 2.15 s, his roar. */
const rise: Recipe = (v, k) => {
  const t = v.t;
  grind(v, t, 0.5, 1.2, 0.5, 0.4, 3, 9, k.rnd);
  for (let i = 0; i < 12; i++) clack(v, t + 0.15 + i * 0.11 + k.rnd() * 0.04, 240 + k.rnd() * 160, 0.12 + (i % 5 === 2 ? 0.16 : 0), k.rnd);
  thud(v, t + 0.4, 0.4, k.rnd, 130);
  thud(v, t + 1.0, 0.5, k.rnd, 120);
  noiseHit(v, 'pink', 'bandpass', 500, 1100, 0.9, t + 1.55, 0.2, 0.35, 0.2, v.out, k.rnd);
  thud(v, t + 2.15, 1, k.rnd, 88);
  iron(v, t + 2.2, 147, 1.3, 0.22, k.rnd);
  growl(v, t + 2.45, 1.0, 0.5, k.rnd);
};

/** Grist's voice: not a throat but a sack full of embers being blown on. */
function growl(v: Voice, t: number, d: number, peak: number, rnd: () => number): void {
  const g = v.gain(0);
  swell(g.gain, t, peak, 0.12, d * 0.45, d * 0.45);
  const f = v.filter('bandpass', 420, 1.6, g);
  glide(f.frequency, t, 300, 560, d * 0.5);
  for (const m of [31, 31.3, 38]) {
    const o = v.osc('sawtooth', mtof(m), t, t + d + 0.1, f);
    glide(o.frequency, t, mtof(m) * 1.12, mtof(m) * 0.84, d);
  }
  v.noise('pink', t, t + d + 0.1, f, 1, rnd);
}

/** Warning: the hopper's boards rattle faster and faster until the ash comes down. */
const chute: Recipe = (v, k) => {
  const t = v.t;
  let at = 0;
  for (let i = 0; at < 1.15; i++) {
    clack(v, t + at, 300 + (i % 3) * 55, 0.16 + 0.18 * at, k.rnd);
    at += 0.17 - 0.09 * at;
  }
  noiseHit(v, 'pink', 'bandpass', 900, 2200, 1.6, t + 0.1, 0.9, 0.2, 0.16, v.out, k.rnd);
};

/** The river of ash lands and burns. */
const burn: Recipe = (v, k) => {
  const t = v.t;
  thud(v, t, 0.5, k.rnd, 80);
  whoomp(v, t, 0.6, 0.5, k.rnd);
  const g = v.gain(0);
  swell(g.gain, t, 0.22, 0.1, 1.5, 0.8);
  v.noise('brown', t, t + 2.5, v.filter('lowpass', 700, 0.7, g), 1, k.rnd);
  for (let i = 0; i < 9; i++) noiseHit(v, 'white', 'bandpass', 2400 + k.rnd() * 1800, 1800, 4, t + 0.2 + k.rnd() * 1.6, 0.001, 0.02, 0.1, v.out, k.rnd);
};

/** Warning: he strikes the stone and the furrows start to glow (a rising third, held under grit). */
const groove: Recipe = (v, k) => {
  const t = v.t;
  thud(v, t, 0.5, k.rnd, 105);
  for (const [m, at] of [[48, 0.05], [51, 0.4], [55, 0.75]]) {
    const g = v.gain(0);
    swell(g.gain, t + at, 0.1, 0.2, 0.75 - at * 0.6, 0.2);
    v.osc('sawtooth', mtof(m), t + at, t + at + 1.3, v.filter('lowpass', 900, 1, g));
  }
  noiseHit(v, 'pink', 'bandpass', 500, 2600, 1.8, t, 1.05, 0.12, 0.2, v.out, k.rnd);
};

const flare: Recipe = (v, k) => {
  const t = v.t;
  whoomp(v, t, 0.45, 0.6, k.rnd);
  noiseHit(v, 'white', 'bandpass', 1600, 3400, 1, t, 0.01, 0.3, 0.2, v.out, k.rnd);
  tone(v, 'sawtooth', 196 * k.p, 98 * k.p, t, 0.005, 0.2, 0.12);
};

/** A sack goes up: his grunt of effort and the cloth in the air, falling. */
const sack: Recipe = (v, k) => {
  const t = v.t;
  noiseHit(v, 'pink', 'bandpass', 420, 1300, 1.2, t, 0.06, 0.3, 0.4, v.out, k.rnd);
  tone(v, 'triangle', 460 * k.p, 190 * k.p, t + 0.12, 0.12, 0.8, 0.1);
};

const burst: Recipe = (v, k) => {
  const t = v.t;
  thud(v, t, 0.65, k.rnd, 110 * k.p);
  noiseHit(v, 'pink', 'lowpass', 2600, 400, 0.7, t, 0.004, 0.45, 0.45, v.out, k.rnd);
  noiseHit(v, 'white', 'highpass', 3600, 2600, 0.7, t + 0.02, 0.02, 0.35, 0.1, v.out, k.rnd);
};

/**
 * Warning: the lever. Three teeth of the ratchet, half a second apart (the
 * arrows on the floor jump with them), over a creak that rises if the stone
 * will turn sunwise and sinks if it will turn the other way.
 */
const lever = (up: boolean): Recipe => (v, k) => {
  const t = v.t;
  const seq = up ? [48, 51, 55] : [55, 51, 48];
  seq.forEach((m, i) => {
    iron(v, t + i * 0.5, mtof(m), 0.55, 0.42 + i * 0.06, k.rnd);
    clack(v, t + i * 0.5 + 0.06, 210, 0.3, k.rnd);
  });
  const g = v.gain(0);
  swell(g.gain, t, 0.1, 0.3, 1.0, 0.2);
  const f = v.filter('bandpass', 700, 5, g);
  glide(f.frequency, t, up ? 500 : 1100, up ? 1100 : 500, 1.45);
  const o = v.osc('sawtooth', 60, t, t + 1.55, f);
  glide(o.frequency, t, up ? 44 : 78, up ? 78 : 44, 1.45);
};

/** The stone is wrenched the other way: it catches, screams once and finds its pace again. */
const reverse: Recipe = (v, k) => {
  const t = v.t;
  thud(v, t, 0.95, k.rnd, 82);
  iron(v, t, 98, 1.6, 0.34, k.rnd);
  noiseHit(v, 'white', 'bandpass', 2100, 1200, 7, t + 0.02, 0.05, 0.4, 0.3, v.out, k.rnd);
  grind(v, t + 0.05, 0.2, 0.7, 0.6, 0.6, 2.5, 10, k.rnd);
};

/** Warning: the seam. Teeth come up round the inner stone, one after another. */
const seam: Recipe = (v, k) => {
  const t = v.t;
  for (let i = 0; i < 10; i++) iron(v, t + i * 0.115, mtof(i % 2 ? 54 : 48), 0.16, 0.12 + i * 0.022, k.rnd);
  grind(v, t, 0.9, 0.2, 0.15, 0.35, 4, 14, k.rnd);
};

const split: Recipe = (v, k) => {
  const t = v.t;
  thud(v, t, 1, k.rnd, 76);
  // two stones a semitone apart, pulling against each other
  for (const m of [36, 37]) {
    const g = v.gain(0);
    swell(g.gain, t, 0.13, 0.05, 0.7, 0.8);
    v.osc('sawtooth', mtof(m), t, t + 1.6, v.filter('lowpass', 520, 1, g));
  }
  grind(v, t, 0.1, 1.0, 0.7, 0.6, 12, 8, k.rnd);
};

const splitEnd: Recipe = (v, k) => {
  const t = v.t;
  grind(v, t, 0.05, 0.2, 0.35, 0.4, 9, 4, k.rnd);
  thud(v, t + 0.3, 0.5, k.rnd, 100);
  clack(v, t + 0.34, 220, 0.3, k.rnd);
};

/** The seam throws Wick aside. */
const fling: Recipe = (v, k) => {
  const t = v.t;
  iron(v, t, 294, 0.35, 0.3, k.rnd);
  noiseHit(v, 'pink', 'bandpass', 700, 2200, 1.2, t, 0.02, 0.28, 0.4, v.out, k.rnd);
};

const phase: Recipe = (v, k) => {
  const t = v.t;
  growl(v, t, 1.3, 0.6, k.rnd);
  whoomp(v, t + 0.15, 0.9, 0.5, k.rnd);
  grind(v, t, 0.6, 0.6, 0.8, 0.5, 4, 12, k.rnd);
  iron(v, t + 0.1, 73.4, 2, 0.3, k.rnd);
};

/** The defeat, timed to the fall: the stone drags to a halt, he pours away as ash, the bar rings down at 1.35 s. */
const defeat: Recipe = (v, k) => {
  const t = v.t;
  grind(v, t, 0.05, 0.9, 1.1, 0.8, 9, 0.9, k.rnd);
  growl(v, t, 0.6, 0.3, k.rnd);
  noiseHit(v, 'pink', 'lowpass', 1900, 500, 0.7, t + 0.65, 0.35, 1.1, 0.4, v.out, k.rnd);
  iron(v, t + 1.35, 196, 1.5, 0.36, k.rnd);
  iron(v, t + 1.58, 196, 0.8, 0.16, k.rnd);
  // the last of the drone, letting go
  for (const m of [36, 43, 48]) {
    const g = v.gain(0);
    swell(g.gain, t + 0.1, 0.09, 0.2, 0.9, 1.6);
    const o = v.osc('sawtooth', mtof(m), t + 0.1, t + 2.9, v.filter('lowpass', 700, 0.8, g));
    glide(o.frequency, t + 0.9, mtof(m), mtof(m) * 0.7, 1.9);
  }
  thud(v, t + 1.95, 0.45, k.rnd, 70);
};

const SFX: Record<string, [Recipe, SfxSpec]> = {
  br_grist_rise: [rise, S(500, 1, 3.7, 0.82, 0, 3)],
  br_grist_chute: [chute, S(300, 2, 1.4, 1.2, 20, 2)],
  br_grist_burn: [burn, S(300, 2, 2.6, 0.8, 20, 2)],
  br_grist_groove: [groove, S(200, 2, 1.7, 0.9, 10, 2)],
  br_grist_flare: [flare, S(90, 3, 0.6, 0.85, 30, 2)],
  br_grist_sack: [sack, S(60, 4, 1.1, 1.2, 40)],
  br_grist_burst: [burst, S(60, 4, 0.6, 0.85, 40, 2)],
  br_grist_lever_sun: [lever(true), S(400, 1, 1.7, 1, 0, 3)],
  br_grist_lever_wid: [lever(false), S(400, 1, 1.7, 1, 0, 3)],
  br_grist_reverse: [reverse, S(400, 1, 1.8, 0.86, 0, 3)],
  br_grist_seam: [seam, S(400, 1, 1.4, 0.9, 0, 3)],
  br_grist_split: [split, S(400, 1, 1.9, 0.82, 0, 3)],
  br_grist_splitend: [splitEnd, S(400, 1, 0.8, 0.8)],
  br_grist_fling: [fling, S(150, 2, 0.5, 0.9, 20, 2)],
  br_grist_phase: [phase, S(500, 1, 2.3, 0.92, 0, 3)],
  br_grist_defeat: [defeat, S(500, 1, 3.2, 1, 0, 3)],
};

// --------------------------------------------------------------------- song

/** One bar = 5 beats = 20 sixteenths. */
const BAR = 20;
/** Bass root (midi) per bar: C C Ab Bb, C Fm Ab G, twice, the second time by way of Eb. */
const ROOT = [36, 36, 32, 34, 36, 41, 32, 31, 39, 39, 34, 36, 32, 41, 31, 36];
/** The tune: [sixteenth, length, midi]. A stamping 3 + 2, one breath every four bars. */
const TUNE: readonly (readonly [number, number, number][])[] = [
  [[0, 4, 60], [4, 2, 63], [6, 2, 65], [8, 4, 67], [12, 6, 67], [18, 2, 65]],
  [[0, 4, 63], [4, 2, 65], [6, 2, 63], [8, 4, 62], [12, 8, 60]],
  [[0, 4, 60], [4, 2, 63], [6, 2, 65], [8, 4, 68], [12, 4, 67], [16, 4, 65]],
  [[0, 4, 65], [4, 2, 67], [6, 2, 65], [8, 4, 62], [12, 8, 58]],
  [[0, 4, 60], [4, 2, 63], [6, 2, 65], [8, 4, 67], [12, 6, 72], [18, 2, 70]],
  [[0, 4, 68], [4, 2, 67], [6, 2, 65], [8, 4, 68], [12, 8, 65]],
  [[0, 4, 63], [4, 2, 65], [6, 2, 63], [8, 4, 60], [12, 4, 63], [16, 4, 60]],
  [[0, 8, 59], [8, 4, 62], [12, 8, 67]],
  [[0, 4, 70], [4, 2, 67], [6, 2, 70], [8, 4, 75], [12, 6, 74], [18, 2, 72]],
  [[0, 4, 70], [4, 2, 72], [6, 2, 70], [8, 4, 67], [12, 8, 63]],
  [[0, 4, 65], [4, 2, 67], [6, 2, 70], [8, 4, 74], [12, 4, 72], [16, 4, 70]],
  [[0, 4, 67], [4, 2, 70], [6, 2, 67], [8, 4, 63], [12, 8, 60]],
  [[0, 4, 72], [4, 2, 70], [6, 2, 68], [8, 4, 72], [12, 6, 68], [18, 2, 67]],
  [[0, 4, 65], [4, 2, 67], [6, 2, 68], [8, 4, 65], [12, 8, 60]],
  [[0, 4, 62], [4, 2, 63], [6, 2, 65], [8, 4, 67], [12, 4, 71], [16, 4, 74]],
  [[0, 12, 72], [12, 8, 60]],
];
/** The damsel's knocks: always, and the ones that fill in as it runs faster. */
const KNOCK = new Set([0, 3, 6, 8, 11, 12, 15, 18]);
const RUN = new Set([2, 5, 9, 10, 14, 16, 17, 19]);

const smooth = (x: number, a: number, b: number): number => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

/** A hurdy-gurdy string: a reedy saw with a slow bow edge; `buzz` is the rattling bridge. */
function gurdy(c: StepCtx, t: number, m: number, len: number, peak: number, buzz: number): void {
  note(c, t, (v) => {
    const f = mtof(m);
    const g = v.gain(0);
    swell(g.gain, t, peak, 0.03, Math.max(0.02, len - 0.07), 0.09);
    const t1 = t + len + 0.1;
    const body = v.filter('lowpass', 2100, 0.8, g);
    const nose = v.filter('bandpass', 1300, 2.2, v.gain(0.9, g));
    for (const det of [-6, 5]) {
      const o = v.osc('sawtooth', f, t, t1, body);
      o.connect(nose);
      o.detune.setValueAtTime(det - 25, t);
      o.detune.linearRampToValueAtTime(det, t + 0.05);
    }
    if (buzz > 0) noiseHit(v, 'white', 'bandpass', 2600, 2000, 3, t, 0.004, 0.07, buzz, v.out, c.rng);
  });
}

function makeGrist(): Song {
  return {
    spb: 4,
    fadeIn: 1.2,
    bpm: (i) => 88 + 20 * smooth(i, 0.25, 0.95),
    play(c) {
      const bar = Math.floor(c.step / BAR) % 16;
      const pos = c.step % BAR;
      const { t, sd, inten } = c;
      const beat = sd * 4;
      const p2 = smooth(inten, 0.3, 0.55);
      const p3 = smooth(inten, 0.65, 0.92);
      const root = ROOT[bar];

      // the stone: forward over three beats, back over two
      if (pos === 0) note(c, t, (v) => grind(v, t, beat * 1.5, beat * 0.9, beat * 0.5, 0.2 + 0.06 * p2, 5, 9, c.rng));
      if (pos === 12) note(c, t, (v) => grind(v, t, beat * 0.5, beat * 0.7, beat * 0.6, 0.14 + 0.06 * p2, 9, 5, c.rng));
      // and its weight, on one and four
      if (pos === 0 || pos === 12) note(c, t, (v) => thud(v, t, pos === 0 ? 0.42 : 0.3, c.rng, 84));
      if (p3 > 0 && (pos === 6 || pos === 16)) note(c, t, (v) => thud(v, t, 0.2 * p3, c.rng, 96));
      // the damsel, knocking the grain down
      if (KNOCK.has(pos) || (p2 > 0.3 && RUN.has(pos))) {
        const run = !KNOCK.has(pos);
        const pk = (pos === 0 || pos === 12 ? 0.085 : 0.05) * (run ? 0.6 * p2 : 1);
        const f = pos === 0 || pos === 12 ? 330 : pos % 3 ? 440 : 392;
        // (the quick ones are a bare knock: two sources fewer matter at sixteen a bar)
        note(c, t, (v) => (run ? void tone(v, 'triangle', f, f * 0.86, t, 0.001, 0.05, pk) : clack(v, t, f, pk, c.rng)));
      }
      // the iron bar on beat four
      if (p2 > 0 && pos === 12) note(c, t, (v) => iron(v, t, mtof(60), 0.7, 0.06 * p2, c.rng));

      // drone: open fifth on C the whole way through, as the instrument has it
      if (pos === 0) for (const m of [48, 55]) gurdy(c, t, m, sd * BAR - 0.02, 0.026, 0);
      // bass: long, then two stamps
      if (pos === 0) note(c, t, (v) => tone(v, 'triangle', mtof(root + 12), null, t, 0.012, beat * 2.4, 0.13));
      if (pos === 12 || pos === 16) note(c, t, (v) => tone(v, 'triangle', mtof(root + (pos === 16 ? 19 : 12)), null, t, 0.01, beat * 0.9, 0.11));

      // the tune rests for the first two bars, so the mill is heard alone
      if (c.step < BAR * 2) return;
      for (const [s, len, m] of TUNE[bar]) {
        if (s !== pos) continue;
        const dur = len * sd * 0.94;
        gurdy(c, t, m, dur, 0.062 + 0.02 * p2, pos === 0 || pos === 12 ? 0.03 + 0.03 * p2 : 0.012);
        if (p2 > 0.2 && len >= 4) gurdy(c, t, m - 5, dur, 0.018 * p2, 0);
        if (p3 > 0 && len >= 4) note(c, t, (v) => choirNote(v, mtof(m - 12), t, 0.06, Math.max(0.05, dur - 0.1), 0.25, 0.05 * p3, 'ah'));
      }
    },
  };
}

// ------------------------------------------------------------------- events

export const GRIST_AUDIO: LevelAudio = {
  sfx: SFX,
  songs: { br_grist: () => makeGrist() },
  music: 'br_grist',
  event(ev, sim, play) {
    const pan = (x: number): number => clamp((x - sim.hero.x) / 320, -1, 1);
    if (ev.t === 'hazardHit') {
      if (ev.kind === HZ.groove) play('br_grist_flare', { pan: pan(ev.x) });
      else if (ev.kind === HZ.sack) play('br_grist_burst', { pan: pan(ev.x) });
      else return ev.kind >= 600 && ev.kind < 700; // the chute has its own 'grist_burn'
      return true;
    }
    if (ev.t === 'bossDown') {
      play('br_grist_defeat', { pan: pan(ev.x) });
      return true;
    }
    if (ev.t !== 'm' || !ev.k.startsWith('grist_')) return false;
    const p = { pan: pan(ev.x) };
    switch (ev.k) {
      case 'grist_rise':
      case 'grist_chute':
      case 'grist_burn':
      case 'grist_groove':
      case 'grist_sack':
      case 'grist_seam':
      case 'grist_split':
      case 'grist_phase':
      case 'grist_reverse':
        play('br_' + ev.k, p);
        break;
      case 'grist_lever':
        play(ev.a > 0 ? 'br_grist_lever_sun' : 'br_grist_lever_wid', p);
        break;
      case 'grist_splitEnd':
        play('br_grist_splitend');
        break;
      case 'grist_throw':
        play('br_grist_fling', p);
        break;
      default:
        break;
    }
    return true;
  },
};

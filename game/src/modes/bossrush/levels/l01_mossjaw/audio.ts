/**
 * Mossjaw's sounds and its fight music.
 *
 * Effects: wet, low and woody. The toad's croak is a pulsed formant buzz; its
 * throat swelling is a rising hum you learn to dread (it is the croak's
 * warning); water splashes are brown-noise thumps with droplet pings.
 *
 * Music, 'br_mossjaw': a slow swamp shuffle in E minor, swung triplet feel
 * (12/8 over a 4/4 pulse), 84-96 BPM. A plucked "frog bass" that blooms
 * downward into each note, a log drum, a guiro scrape on the backbeat, a
 * woody kalimba comping the chords and, as the fight heats up, a breathy
 * ocarina tune. Every fourth bar ends on a two-note "ribbit".
 */
import { note, type Song, type StepCtx } from '../../../../audio/music';
import { S, type Recipe, type SfxSpec } from '../../../../audio/sfx';
import { Voice, choirNote, clamp, fmBell, glide, makeRng, mtof, noiseHit, perc, swell, tone } from '../../../../audio/synth';
import type { LevelAudio } from '../../contract';
import { HZ } from './data';

// ------------------------------------------------------------- instruments

/** Pulsed formant buzz: the toad's voice. */
function croakVoice(v: Voice, t: number, f: number, dur: number, peak: number, rate: number, f1 = 420, f2 = 260): void {
  const g = v.gain(0, v.out);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.03);
  g.gain.setValueAtTime(peak, t + dur * 0.7);
  g.gain.linearRampToValueAtTime(0, t + dur);
  const bp = v.filter('bandpass', f1, 3, g);
  glide(bp.frequency, t, f1, f2, dur);
  const lp = v.filter('lowpass', 1400, 0.7, g);
  // amplitude pulses make it a croak rather than a tone
  const am = v.gain(0.5, bp);
  am.connect(lp);
  const lfoAmt = v.gain(0.5, am.gain);
  v.osc('square', rate, t, t + dur + 0.02, lfoAmt);
  const o = v.osc('sawtooth', f, t, t + dur + 0.02, am);
  glide(o.frequency, t, f * 1.08, f * 0.9, dur);
  const o2 = v.osc('sawtooth', f * 1.01, t, t + dur + 0.02, am);
  o2.detune.value = 12;
}

/** Splash: a brown-noise thump and a bright spray. */
function splashNoise(v: Voice, t: number, peak: number, rnd: () => number, big = 1): void {
  noiseHit(v, 'brown', 'lowpass', 900, 200, 0.7, t, 0.004, 0.35 * big, peak, v.out, rnd);
  noiseHit(v, 'white', 'bandpass', 2600, 1200, 0.9, t + 0.01, 0.01, 0.28 * big, peak * 0.45, v.out, rnd);
  tone(v, 'sine', 120, 50, t, 0.002, 0.22 * big, peak * 0.8);
  for (let i = 0; i < 4 + 3 * big; i++) {
    const tt = t + 0.06 + rnd() * 0.4 * big;
    const f = 900 + rnd() * 1500;
    tone(v, 'sine', f, f * 1.6, tt, 0.002, 0.05, peak * 0.18);
  }
}

/** A wooden bar (kalimba / marimba). */
function wood(v: Voice, f: number, t: number, dur: number, peak: number): void {
  fmBell(v, f, t, dur, peak, 4.0, 0.9);
  tone(v, 'triangle', f * 2, null, t, 0.002, dur * 0.25, peak * 0.2);
}

/** The frog bass: a pluck that blooms down into the note. */
function frogBass(v: Voice, f: number, t: number, dur: number, peak: number): void {
  const g = v.gain(0, v.out);
  perc(g.gain, t, peak, 0.006, dur);
  const lp = v.filter('lowpass', f * 5, 2.5, g);
  glide(lp.frequency, t, f * 8, f * 1.5, dur * 0.5);
  const o = v.osc('triangle', f * 1.5, t, t + dur + 0.03, lp);
  glide(o.frequency, t, f * 1.5, f, 0.07);
  const s = v.osc('sine', f, t, t + dur + 0.03, g);
  s.detune.value = -4;
}

function logDrum(v: Voice, t: number, peak: number, f = 92): void {
  tone(v, 'sine', f * 1.8, f, t, 0.002, 0.28, peak, v.out, 0.05);
  tone(v, 'triangle', f * 3.1, f * 2.2, t, 0.001, 0.06, peak * 0.35);
}

/** Guiro scrape: noise chopped into quick ridges. */
function guiro(v: Voice, t: number, dur: number, peak: number, rnd: () => number): void {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const tt = t + (i / n) * dur;
    noiseHit(v, 'white', 'bandpass', 3000 + i * 120, 2600, 2.5, tt, 0.002, dur / n * 0.8, peak * (0.6 + 0.4 * (i / n)), v.out, rnd);
  }
}

/** Breathy ocarina. */
function ocarina(v: Voice, f: number, t: number, dur: number, peak: number, rnd: () => number): void {
  const g = v.gain(0, v.out);
  swell(g.gain, t, peak, 0.05, Math.max(0.02, dur - 0.12), 0.12);
  const lp = v.filter('lowpass', f * 3, 0.8, g);
  const o = v.osc('sine', f, t, t + dur + 0.05, lp);
  const vib = v.gain(f * 0.008, o.frequency);
  v.osc('sine', 5, t, t + dur + 0.05, vib);
  v.osc('triangle', f, t, t + dur + 0.05, v.gain(0.25, lp));
  noiseHit(v, 'pink', 'bandpass', f * 2, f * 2, 3, t, 0.02, Math.min(0.15, dur), peak * 0.2, v.out, rnd);
}

// ------------------------------------------------------------------ effects

const R: Record<string, Recipe> = {
  // the throat swells: a rising hum that means a cone is coming
  croak_swell: (v, { p, rnd }) => {
    const t = v.t;
    const g = v.gain(0, v.out);
    swell(g.gain, t, 0.35, 0.9, 0.2, 0.1);
    const lp = v.filter('lowpass', 300, 2, g);
    glide(lp.frequency, t, 260, 900, 1.2);
    const o = v.osc('sawtooth', 55 * p, t, t + 1.25, lp);
    glide(o.frequency, t, 55 * p, 92 * p, 1.2);
    noiseHit(v, 'brown', 'lowpass', 400, 900, 1, t, 0.6, 0.6, 0.12, v.out, rnd);
  },
  croak: (v, { p }) => {
    const t = v.t;
    croakVoice(v, t, 72 * p, 0.62, 0.42, 24, 520, 240);
    tone(v, 'sine', 90 * p, 40, t, 0.003, 0.4, 0.32);
  },
  tongue_aim: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'bandpass', 700 * p, 1600 * p, 4, t, 0.03, 0.22, 0.6, v.out, rnd);
    tone(v, 'sine', 300 * p, 520 * p, t, 0.02, 0.18, 0.22);
  },
  tongue: (v, { p, rnd }) => {
    const t = v.t;
    // thwip...
    noiseHit(v, 'white', 'highpass', 2500 * p, 5000 * p, 0.7, t, 0.002, 0.08, 0.35, v.out, rnd);
    tone(v, 'sine', 1300 * p, 260 * p, t, 0.002, 0.12, 0.35, v.out, 0.1);
    // ...thock (it sticks)
    tone(v, 'triangle', 220 * p, 120 * p, t + 0.1, 0.002, 0.09, 0.4);
    noiseHit(v, 'pink', 'bandpass', 900, 500, 2, t + 0.1, 0.002, 0.1, 0.3, v.out, rnd);
  },
  pad_glow: (v, { p }) => {
    const t = v.t;
    fmBell(v, 523 * p, t, 0.7, 0.3, 2.0, 1.2);
    fmBell(v, 784 * p, t + 0.09, 0.6, 0.2, 2.0, 1.0);
  },
  hop: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'bandpass', 500 * p, 1800 * p, 1.2, t, 0.04, 0.3, 0.3, v.out, rnd);
    splashNoise(v, t, 0.35, rnd, 0.6);
    croakVoice(v, t, 110 * p, 0.14, 0.3, 30, 700, 500);
  },
  land: (v, { p, rnd }) => {
    const t = v.t;
    splashNoise(v, t, 0.5, rnd, 1.4);
    tone(v, 'sine', 70 * p, 32, t, 0.003, 0.5, 0.4, v.out, 0.3);
  },
  daze: (v, { p }) => {
    const t = v.t;
    for (let i = 0; i < 3; i++) fmBell(v, (1180 - i * 120) * p, t + i * 0.11, 0.3, 0.2, 3.1, 0.7);
  },
  entrance: (v, { p, rnd }) => {
    const t = v.t;
    // bubbles rising
    for (let i = 0; i < 14; i++) {
      const tt = t + i * 0.055 + rnd() * 0.04;
      const f = (300 + rnd() * 500) * p;
      tone(v, 'sine', f, f * 2.2, tt, 0.003, 0.06, 0.12);
    }
    // it breaks the surface
    splashNoise(v, t + 0.85, 0.42, rnd, 1.6);
    // and croaks the lamp's hymn
    croakVoice(v, t + 2.3, 66 * p, 0.75, 0.38, 20, 480, 220);
    croakVoice(v, t + 2.3, 99 * p, 0.75, 0.25, 20, 700, 380);
    const g = v.gain(0, v.out);
    swell(g.gain, t + 0.3, 0.08, 0.8, 1.4, 0.8);
    v.osc('sine', 164.8 * p, t + 0.3, t + 3.35, g);
  },
  defeat: (v, { p, rnd }) => {
    const t = v.t;
    // a last croak, falling
    croakVoice(v, t, 60 * p, 0.9, 0.32, 14, 420, 160);
    // the lamp rises: a little tune that slows
    const notes = [76, 79, 83, 81, 79];
    notes.forEach((m, i) => fmBell(v, mtof(m) * p, t + 0.4 + i * 0.28 + i * i * 0.02, 1.1, 0.16, 2.0, 0.8));
    // it gutters and goes out
    for (let i = 0; i < 5; i++) noiseHit(v, 'pink', 'bandpass', 1800, 1200, 2, t + 1.7 + i * 0.07 + rnd() * 0.03, 0.002, 0.03, 0.1, v.out, rnd);
    noiseHit(v, 'white', 'highpass', 4000, 1500, 0.6, t + 2.15, 0.01, 0.35, 0.2, v.out, rnd);
    choirNote(v, 164.8 * p, t + 2.2, 0.3, 0.3, 0.6, 0.1, 'oo');
  },
};

const SP: Record<string, SfxSpec> = {
  croak_swell: S(600, 1, 1.3, 0.8, 0, 3),
  croak: S(400, 1, 0.7, 0.95, 20, 4),
  tongue_aim: S(150, 2, 0.3, 0.6, 40, 2),
  tongue: S(120, 2, 0.25, 0.8, 50, 3),
  pad_glow: S(300, 1, 0.75, 0.7, 0, 2),
  hop: S(250, 1, 0.5, 0.8, 30, 3),
  land: S(250, 1, 0.9, 0.95, 20, 4),
  daze: S(500, 1, 0.65, 0.6, 30, 1),
  entrance: S(3000, 1, 3.4, 0.9, 0, 5),
  defeat: S(3000, 1, 3.15, 0.95, 0, 5),
};

/** Every effect as [recipe, spec], under its registered name. */
export const MOSS_SFX: Record<string, [Recipe, SfxSpec]> = Object.fromEntries(Object.keys(R).map((n) => ['br_mossjaw_' + n, [R[n], SP[n]] as [Recipe, SfxSpec]]));

// -------------------------------------------------------------------- music

type Chord = readonly [number, 'M' | 'm' | '7'];
const Em: Chord = [4, 'm'], Am: Chord = [9, 'm'], B7: Chord = [11, '7'], C: Chord = [0, 'M'], G: Chord = [7, 'M'], D: Chord = [2, 'M'];
const CHORDS: Chord[] = [Em, Em, Am, Em, Em, Em, B7, Em, C, Am, Em, G, C, D, B7, Em];
const tones = ([r, q]: Chord): number[] => (q === 'M' ? [r, r + 4, r + 7] : q === 'm' ? [r, r + 3, r + 7] : [r, r + 4, r + 10]);
const inOct = (pc: number, lo: number): number => lo + (((pc - lo) % 12) + 12) % 12;

/** Ocarina tune, two 8-bar halves; entries [step in bar (0..11, triplet 8ths), length in steps, MIDI]. */
type Bar = ReadonlyArray<readonly [number, number, number]>;
const TUNE: Bar[] = [
  [[0, 3, 71], [3, 2, 74], [5, 1, 76], [6, 6, 74]],
  [[0, 2, 71], [2, 1, 69], [3, 3, 67], [6, 6, 64]],
  [[0, 3, 69], [3, 2, 72], [5, 1, 74], [6, 3, 76], [9, 3, 74]],
  [[0, 9, 71], [9, 3, 67]],
  [[0, 3, 71], [3, 2, 74], [5, 1, 76], [6, 3, 79], [9, 3, 76]],
  [[0, 2, 74], [2, 1, 76], [3, 3, 74], [6, 6, 71]],
  [[0, 3, 75], [3, 3, 71], [6, 3, 69], [9, 3, 66]],
  [[0, 12, 64]],
  [[0, 3, 67], [3, 3, 72], [6, 3, 76], [9, 3, 72]],
  [[0, 3, 69], [3, 2, 72], [5, 1, 76], [6, 6, 72]],
  [[0, 3, 71], [3, 3, 67], [6, 3, 64], [9, 3, 67]],
  [[0, 6, 74], [6, 6, 71]],
  [[0, 3, 72], [3, 3, 76], [6, 3, 79], [9, 3, 76]],
  [[0, 3, 74], [3, 3, 78], [6, 6, 81]],
  [[0, 3, 78], [3, 3, 75], [6, 3, 71], [9, 3, 66]],
  [[0, 12, 64]],
];

const smooth = (x: number, a: number, b: number): number => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

function makeMossjaw(seed: number): Song {
  let loopSeen = -1;
  let rest = new Set<number>();
  return {
    spb: 3,
    fadeIn: 1.2,
    bpm: (i) => 84 + 12 * i,
    play(c: StepCtx) {
      const BAR = 12;
      const loop = Math.floor(c.step / (BAR * 16));
      if (loop !== loopSeen) {
        loopSeen = loop;
        const r = makeRng(seed + loop * 7919);
        // some passes leave a bar or two of the tune out, so it breathes
        rest = new Set(loop === 0 ? [] : [Math.floor(r() * 16), Math.floor(r() * 16)]);
      }
      const bar = Math.floor(c.step / BAR) % 16;
      const pos = c.step % BAR;
      const ch = CHORDS[bar];
      const i = c.inten;
      const { t, sd } = c;
      const beat = pos % 3 === 0;
      const swingAnd = pos % 3 === 2;
      const tn = tones(ch);

      // log drum on 1 and 3, a ghost on the swung "and" of 4
      if (pos === 0 || pos === 6) note(c, t, (v) => logDrum(v, t, pos === 0 ? 0.42 : 0.32));
      if (pos === 11 && i > 0.3) note(c, t, (v) => logDrum(v, t, 0.16 * i, 120));
      // guiro on 2 and 4
      if (pos === 3 || pos === 9) note(c, t, (v) => guiro(v, t, sd * 1.6, 0.05 + 0.04 * i, c.rng));
      // frog bass: root, fifth, swung pickup
      const bassAt: Record<number, number> = { 0: 0, 5: 7, 6: 0, 11: tn[1] - tn[0] };
      if (pos in bassAt) {
        const m = inOct(tn[0], 40) + bassAt[pos];
        note(c, t, (v) => frogBass(v, mtof(m), t, sd * (pos === 0 || pos === 6 ? 2.4 : 1.2), 0.3));
      }
      // kalimba comping on the swung offbeats
      const comp = smooth(i, 0.1, 0.4);
      if (comp > 0 && swingAnd) {
        const k = (pos / 3) | 0;
        const m = inOct(tn[(k + 1) % 3], 64);
        note(c, t, (v) => wood(v, mtof(m), t, 0.45, 0.08 * comp));
      }
      if (beat && pos === 0) note(c, t, (v) => wood(v, mtof(inOct(tn[0], 59)), t, 0.6, 0.06));
      // a low pad under it all when the fight is quiet
      const pad = 1 - smooth(i, 0.4, 0.8);
      if (pad > 0 && pos === 0 && bar % 2 === 0) {
        note(c, t, (v) => choirNote(v, mtof(inOct(tn[0], 52)), t, 0.6, sd * BAR * 1.4, 0.8, 0.05 * pad, 'oo'));
      }
      // the ocarina tune
      const mel = smooth(i, 0.25, 0.55);
      if (mel > 0 && !rest.has(bar)) {
        for (const [s, len, m] of TUNE[bar]) {
          if (s !== pos) continue;
          note(c, t, (v) => ocarina(v, mtof(m), t, len * sd * 0.95, 0.11 * mel, c.rng));
        }
      }
      // ribbit: every fourth bar ends with the toad's two-note call
      if (bar % 4 === 3 && (pos === 9 || pos === 11)) {
        const f = pos === 9 ? 98 : 82;
        note(c, t, (v) => croakVoice(v, t, f, sd * 1.2, 0.12, 26, 600, 380));
      }
    },
  };
}

// -------------------------------------------------------------- the bundle

export const AUDIO: LevelAudio = {
  sfx: MOSS_SFX,
  songs: { br_mossjaw: makeMossjaw },
  music: 'br_mossjaw',
  event(ev, sim, play) {
    const pan = (x: number) => clamp((x - sim.hero.x) / 420, -1, 1);
    if (ev.t === 'm' && ev.s === 'mossjaw') {
      const name: Record<string, string> = { tongueAim: 'tongue_aim', padGlow: 'pad_glow', leap: 'hop', land: 'land', croakSwell: 'croak_swell', croak: 'croak' };
      const n = name[ev.k];
      if (n) play('br_mossjaw_' + n, { pan: pan(ev.x) });
      if (ev.k === 'land') play('br_mossjaw_daze', { pan: pan(ev.x), gain: 0.7 });
      return true;
    }
    if (ev.t === 'hazardHit' && ev.kind === HZ.tongue) {
      play('br_mossjaw_tongue', { pan: pan(ev.x) });
      return true;
    }
    if (ev.t === 'hazardHit' && (ev.kind === HZ.flop || ev.kind === HZ.croak)) return true;
    if (ev.t === 'bossIntro' && ev.kind === 'mossjaw') {
      play('br_mossjaw_entrance');
      return true;
    }
    if (ev.t === 'bossDown') {
      play('br_mossjaw_defeat');
      return true;
    }
    return false;
  },
};

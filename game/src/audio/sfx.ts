// Sound-effect recipes. Each recipe builds one sound into a Voice starting at
// v.t. Levels inside a recipe aim for a dry peak of roughly 0.3-0.8; the
// engine scales by the spec gain and the effects volume, and the master chain
// compresses and limits the sum.
import {
  BELL, CELESTA, MUSICBOX, Voice, bell, choirNote, clamp, fmBell, glide, noiseHit, perc, pluck, swell, tone,
} from './synth';

export interface SfxCtx {
  /** Pitch multiplier (opts.pitch times a small random detune). */
  p: number;
  rnd: () => number;
  /** Position in the current quick run of pickups (gem only). */
  step: number;
}

export interface SfxSpec {
  /** Minimum time between triggers in ms; closer triggers are dropped. */
  gap: number;
  /** Max simultaneous voices of this name; the oldest is stolen beyond that. */
  max: number;
  /** Intended maximum length in seconds (the checker fails anything longer). */
  len: number;
  /** Base gain multiplier. */
  gain: number;
  /** Random detune range in cents (plus or minus). */
  jitter: number;
  /** Higher priority voices may steal lower ones when the global cap is hit. */
  prio: number;
}

export type Recipe = (v: Voice, k: SfxCtx) => void;

// Major pentatonic run for gem pickups, C5 upwards: the reward loop.
const PENTA = [0, 2, 4, 7, 9];
export function gemFreq(step: number): number {
  const s = Math.min(step, 12);
  const midi = 72 + 12 * Math.floor(s / 5) + PENTA[s % 5];
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** A short burst of randomly-timed gain bumps: the "rolling" in thunder. */
function rumble(v: Voice, t: number, dur: number, rnd: () => number, to: AudioNode, rise = false): GainNode {
  const g = v.gain(0, to);
  let x = t;
  g.gain.setValueAtTime(0.4, t);
  while (x < t + dur) {
    const prog = (x - t) / dur;
    const base = rise ? 0.35 + 0.65 * prog : 1 - 0.5 * prog;
    g.gain.setTargetAtTime(base * (0.45 + 0.55 * rnd()), x, 0.025);
    x += 0.04 + rnd() * 0.07;
  }
  return g;
}

/** Electric crack: white-noise transient plus scattered micro crackles. */
function crack(v: Voice, t: number, peak: number, k: SfxCtx, crackles: number, spread: number): void {
  const { p, rnd } = k;
  noiseHit(v, 'white', 'highpass', 2200 * p, 1400 * p, 0.7, t, 0.0008, 0.05, peak, v.out, rnd);
  noiseHit(v, 'white', 'bandpass', 3200 * p, 1800 * p, 1.4, t, 0.0008, 0.09, peak * 0.55, v.out, rnd);
  for (let i = 0; i < crackles; i++) {
    const tt = t + 0.004 + rnd() * spread;
    noiseHit(v, 'white', 'bandpass', (1800 + rnd() * 2600) * p, 1500 * p, 2, tt, 0.0005, 0.012 + rnd() * 0.02, peak * (0.3 + 0.4 * rnd()), v.out, rnd);
  }
}

/** Glass shards: scattered short sine pings with an inharmonic partial. */
function shards(v: Voice, t: number, n: number, spread: number, peak: number, k: SfxCtx, lo = 1500, hi = 3800): void {
  for (let i = 0; i < n; i++) {
    const tt = t + Math.pow(k.rnd(), 1.6) * spread;
    const f = (lo + k.rnd() * (hi - lo)) * k.p;
    const d = 0.05 + k.rnd() * 0.12;
    tone(v, 'sine', f, null, tt, 0.001, d, peak * (0.5 + 0.5 * k.rnd()));
    tone(v, 'sine', f * 1.51, null, tt, 0.001, d * 0.5, peak * 0.25);
  }
}

const R: Record<string, Recipe> = {
  // ---------------------------------------------------------------- UI / hero
  ui_tap: (v, { p }) => {
    fmBell(v, 1046 * p, v.t, 0.12, 0.35, 2, 0.6);
    tone(v, 'triangle', 523 * p, null, v.t, 0.002, 0.05, 0.12);
  },
  ui_back: (v, { p }) => {
    fmBell(v, 880 * p, v.t, 0.09, 0.3, 2, 0.5);
    fmBell(v, 659 * p, v.t + 0.07, 0.12, 0.3, 2, 0.5);
  },
  card_show: (v, k) => {
    const { p, rnd } = k;
    noiseHit(v, 'pink', 'bandpass', 1200 * p, 4000 * p, 1.2, v.t, 0.18, 0.3, 0.12, v.out, rnd);
    [659, 784, 988].forEach((f, i) => bell(v, f * p, v.t + i * 0.07, 0.4, 0.28, CELESTA));
  },
  card_pick: (v, { p }) => {
    const t = v.t;
    [523, 659, 784].forEach((f) => bell(v, f * p, t, 0.65, 0.22, CELESTA));
    bell(v, 1046 * p, t + 0.05, 0.6, 0.18, CELESTA);
    pluck(v, 262 * p, t, 0.3, 0.2, 1.2, v.out, 'triangle');
  },
  level_up: (v, k) => {
    const { p } = k;
    // Music-box run up the pentatonic, landing on a held chord.
    [523, 587, 659, 784, 880, 1046].forEach((f, i) => bell(v, f * p, v.t + i * 0.06, i === 5 ? 0.9 : 0.3, 0.3, MUSICBOX));
    [523, 659, 784].forEach((f) => bell(v, f * p, v.t + 0.36, 0.8, 0.12, CELESTA));
    noiseHit(v, 'white', 'bandpass', 5000, 3500, 2, v.t + 0.3, 0.05, 0.5, 0.04, v.out, k.rnd);
  },
  evolve: (v, k) => {
    const { p } = k;
    const t = v.t;
    // Wide rising arpeggio, a warm choir bloom and a final chord.
    const notes = [392, 523, 587, 659, 784, 1046, 1175, 1318];
    notes.forEach((f, i) => bell(v, f * p, t + i * 0.1, 0.6, 0.22, CELESTA));
    choirNote(v, 262 * p, t, 0.6, 0.6, 0.8, 0.22, 'ah');
    choirNote(v, 392 * p, t + 0.1, 0.6, 0.5, 0.8, 0.16, 'ah');
    [523, 659, 784, 1046].forEach((f) => bell(v, f * p, t + 0.85, 1.2, 0.16, BELL));
    noiseHit(v, 'pink', 'bandpass', 800, 5000, 1.5, t, 0.7, 0.4, 0.08, v.out, k.rnd);
  },
  gem: (v, k) => {
    const f = gemFreq(k.step) * k.p;
    fmBell(v, f, v.t, 0.22, 0.38, 4, 0.5);
    tone(v, 'sine', f * 2, null, v.t, 0.001, 0.06, 0.08);
  },
  heart: (v, { p }) => {
    const t = v.t;
    // Warm "ba-dum" rising, then a soft chime.
    tone(v, 'triangle', 330 * p, 392 * p, t, 0.01, 0.16, 0.4);
    tone(v, 'triangle', 440 * p, 523 * p, t + 0.13, 0.01, 0.2, 0.4);
    bell(v, 784 * p, t + 0.2, 0.5, 0.2, CELESTA);
  },
  hero_hurt: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    tone(v, 'sine', 220 * p, 90 * p, t, 0.003, 0.18, 0.55);
    noiseHit(v, 'pink', 'lowpass', 1800, 400, 0.8, t, 0.002, 0.12, 0.35, v.out, rnd);
    // A muted, slightly sour pluck bending down: "ow", not an alarm.
    const o = tone(v, 'triangle', 466 * p, 370 * p, t + 0.01, 0.004, 0.22, 0.25);
    o.detune.value = 30;
  },
  hero_down: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    [784, 659, 587, 523, 440].forEach((f, i) => bell(v, f * p, t + i * 0.16 + i * i * 0.02, 0.45, 0.24, MUSICBOX));
    // The lantern going out: a breathy falling whoosh.
    noiseHit(v, 'pink', 'bandpass', 2000, 250, 1.2, t + 0.1, 0.25, 1.1, 0.16, v.out, rnd);
    tone(v, 'sine', 330 * p, 165 * p, t + 0.4, 0.3, 0.9, 0.18);
  },
  step: (v, k) => {
    noiseHit(v, 'brown', 'lowpass', (1000 + k.rnd() * 400) * k.p, 500, 1, v.t, 0.004, 0.05, 0.5, v.out, k.rnd);
    noiseHit(v, 'white', 'bandpass', 1400 * k.p, 900, 1, v.t, 0.002, 0.025, 0.06, v.out, k.rnd);
  },

  // ---------------------------------------------------------------- lightning
  bolt_charge: (v, k) => {
    const g = v.gain(0);
    perc(g.gain, v.t, 0.22, 0.09, 0.06);
    const am = v.gain(0.5, g);
    v.osc('square', 55, v.t, v.t + 0.17, v.gain(0.5, am.gain));
    const o = v.osc('triangle', 900 * k.p, v.t, v.t + 0.17, am);
    glide(o.frequency, v.t, 900 * k.p, 2400 * k.p, 0.15);
  },
  bolt: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    crack(v, t, 0.55, k, 5, 0.05);
    // Zap down-sweep, then a short mid-range body so it reads on a phone.
    tone(v, 'sawtooth', 2200 * p, 260 * p, t, 0.001, 0.06, 0.14);
    noiseHit(v, 'brown', 'bandpass', 600 * p, 250, 0.9, t + 0.005, 0.01, 0.3, 0.45, v.out, rnd);
    tone(v, 'sine', 140 * p, 60, t, 0.002, 0.18, 0.25);
  },
  bolt_big: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    crack(v, t, 0.75, k, 12, 0.12);
    tone(v, 'sawtooth', 2600 * p, 180 * p, t, 0.001, 0.09, 0.18);
    // Rolling thunder body: brown noise with a lowpass falling 1500 -> 260 Hz,
    // shaped by random rumble bumps, plus a mid "boom" band and a sub thump.
    const body = v.gain(0);
    swell(body.gain, t, 0.9, 0.02, 0.15, 1.05);
    const r = rumble(v, t, 1.1, rnd, body);
    const lp = v.filter('lowpass', 1500, 0.7, r);
    glide(lp.frequency, t, 1500, 260, 1.1);
    v.noise('brown', t, t + 1.25, lp, 1, rnd);
    noiseHit(v, 'pink', 'bandpass', 380, 220, 1.2, t + 0.01, 0.015, 0.7, 0.35, v.out, rnd);
    tone(v, 'sine', 110, 40, t, 0.004, 0.6, 0.45, v.out, 0.4);
  },
  thunder_roll: (v, k) => {
    const { rnd } = k;
    const t = v.t;
    // Low rising rumble, an intake of breath before the Thunderclap.
    const g = v.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.25, t + 0.15);
    g.gain.linearRampToValueAtTime(0.8, t + 0.8);
    g.gain.linearRampToValueAtTime(0, t + 0.92);
    const r = rumble(v, t, 0.9, rnd, g, true);
    const lp = v.filter('lowpass', 380, 1.2, v.gain(0.7, r));
    glide(lp.frequency, t, 380, 1800, 0.85);
    v.noise('brown', t, t + 0.94, lp, 1, rnd);
    // Mid-range grumble so a phone speaker hears the roll, not just the sub.
    const mid = v.filter('bandpass', 300, 1.2, v.gain(1.8, r));
    glide(mid.frequency, t, 260, 650, 0.85);
    v.noise('pink', t, t + 0.94, mid, 1, rnd);
    const o = v.osc('sine', 70, t, t + 0.94, v.gain(0.2, g));
    glide(o.frequency, t, 70, 150, 0.9);
  },
  arc: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    const g = v.gain(0);
    perc(g.gain, t, 0.3, 0.002, 0.1);
    const bp = v.filter('bandpass', 1800 * p, 2, g);
    const o = v.osc('sawtooth', 600 * p, t, t + 0.12, bp);
    // Jittery pitch: the zig-zag of a jumping arc.
    for (let i = 0; i < 8; i++) o.frequency.setValueAtTime((300 + rnd() * 1400) * p, t + i * 0.012);
    noiseHit(v, 'white', 'highpass', 3000, 2000, 0.7, t, 0.001, 0.03, 0.2, v.out, rnd);
  },

  // ---------------------------------------------------------------- skills
  dart: (v, k) => {
    const { p, rnd } = k;
    noiseHit(v, 'white', 'bandpass', 3200 * p, 800 * p, 2.5, v.t, 0.005, 0.07, 0.35, v.out, rnd);
    pluck(v, 880 * p, v.t, 0.09, 0.15, 1, v.out, 'triangle');
  },
  lance_volley: (v, k) => {
    const { p, rnd } = k;
    noiseHit(v, 'pink', 'bandpass', 900 * p, 4200 * p, 2, v.t, 0.02, 0.28, 0.4, v.out, rnd);
    bell(v, 1318 * p, v.t + 0.02, 0.3, 0.16, CELESTA);
    bell(v, 1760 * p, v.t + 0.06, 0.25, 0.12, CELESTA);
  },
  moth_hit: (v, k) => {
    noiseHit(v, 'pink', 'bandpass', 2000 * k.p, 1200, 1.5, v.t, 0.001, 0.03, 0.18, v.out, k.rnd);
    tone(v, 'sine', 620 * k.p, 480 * k.p, v.t, 0.002, 0.06, 0.18);
  },
  nova: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // Fiery ring: a whoomp that opens up, crackles and settles.
    const g = v.gain(0);
    perc(g.gain, t, 0.6, 0.04, 0.7);
    const lp = v.filter('lowpass', 300, 1.2, g);
    lp.frequency.setValueAtTime(300, t);
    lp.frequency.exponentialRampToValueAtTime(3200 * p, t + 0.08);
    lp.frequency.exponentialRampToValueAtTime(600, t + 0.7);
    v.noise('pink', t, t + 0.76, lp, 1, rnd);
    tone(v, 'sine', 180 * p, 60, t, 0.005, 0.35, 0.45);
    for (let i = 0; i < 7; i++) noiseHit(v, 'white', 'bandpass', 2500 + rnd() * 2000, 2000, 3, t + 0.05 + rnd() * 0.4, 0.001, 0.02, 0.12, v.out, rnd);
  },
  bell: (v, { p }) => {
    // Cold clear toll with a long decay; a little shimmer partial on top.
    bell(v, 587 * p, v.t, 2.2, 0.6, BELL);
    tone(v, 'sine', 587 * p * 3.01, null, v.t, 0.002, 0.6, 0.04);
  },
  wisp_hit: (v, { p }) => {
    tone(v, 'sine', 1760 * p, null, v.t, 0.001, 0.09, 0.22);
    tone(v, 'sine', 1760 * p * 2.76, null, v.t, 0.001, 0.03, 0.06);
  },
  beam_charge: (v, k) => {
    const { p } = k;
    const t = v.t;
    // Rising hum: two detuned saws through an opening lowpass with tremolo.
    const g = v.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.75);
    g.gain.linearRampToValueAtTime(0, t + 0.85);
    const am = v.gain(0.7, g);
    const lfo = v.osc('sine', 9, t, t + 0.87, v.gain(0.3, am.gain));
    glide(lfo.frequency, t, 9, 26, 0.8);
    const lp = v.filter('lowpass', 400, 4, am);
    glide(lp.frequency, t, 400, 3000 * p, 0.8);
    for (const d of [-12, 12]) {
      const o = v.osc('sawtooth', 165 * p, t, t + 0.87, lp);
      o.detune.value = d;
      glide(o.frequency, t, 165 * p, 330 * p, 0.8);
    }
  },
  beam_fire: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // Searing burst: bright noise blast + a harsh-ish saw chord, quickly
    // darkening, under a low whump.
    noiseHit(v, 'white', 'bandpass', 4000 * p, 1500, 0.9, t, 0.003, 0.45, 0.38, v.out, rnd);
    const g = v.gain(0);
    perc(g.gain, t, 0.2, 0.005, 0.55);
    const lp = v.filter('lowpass', 5000, 1, g);
    glide(lp.frequency, t, 5000, 500, 0.55);
    for (const f of [330, 495, 660]) v.osc('sawtooth', f * p, t, t + 0.58, lp);
    tone(v, 'sine', 150, 55, t, 0.004, 0.4, 0.4);
  },
  flask_throw: (v, k) => {
    noiseHit(v, 'pink', 'bandpass', 700, 1800, 1.5, v.t, 0.03, 0.15, 0.25, v.out, k.rnd);
    tone(v, 'sine', 2300 * k.p, null, v.t + 0.01, 0.001, 0.08, 0.1);
  },
  flask_break: (v, k) => {
    const { rnd } = k;
    const t = v.t;
    noiseHit(v, 'white', 'highpass', 3000, 2000, 0.7, t, 0.001, 0.08, 0.35, v.out, rnd);
    shards(v, t, 6, 0.08, 0.12, k);
    // Whoosh of flame catching.
    const g = v.gain(0);
    g.gain.setValueAtTime(0, t + 0.03);
    g.gain.linearRampToValueAtTime(0.4, t + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    const bp = v.filter('bandpass', 350, 1.1, g);
    glide(bp.frequency, t + 0.03, 350, 1500, 0.4);
    v.noise('pink', t + 0.03, t + 0.77, bp, 1, rnd);
  },
  flashfire: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // Blue explosive whoomp: deep body, upward-opening blast, electric fizz.
    tone(v, 'sine', 140 * p, 45, t, 0.004, 0.6, 0.55, v.out, 0.3);
    const g = v.gain(0);
    perc(g.gain, t, 0.6, 0.015, 0.8);
    const lp = v.filter('lowpass', 250, 1.5, g);
    lp.frequency.setValueAtTime(250, t);
    lp.frequency.exponentialRampToValueAtTime(4500, t + 0.07);
    lp.frequency.exponentialRampToValueAtTime(400, t + 0.8);
    v.noise('pink', t, t + 0.84, lp, 1, rnd);
    crack(v, t + 0.01, 0.3, k, 8, 0.25);
    bell(v, 1568 * p, t + 0.03, 0.5, 0.1, CELESTA);
  },
  shatter: (v, k) => {
    const { rnd } = k;
    // Ice crackle: a dense spray of tiny high clicks plus glassy pings.
    for (let i = 0; i < 14; i++) noiseHit(v, 'white', 'bandpass', 3000 + rnd() * 2500, 3000, 4, v.t + Math.pow(rnd(), 1.5) * 0.3, 0.0005, 0.012, 0.25, v.out, rnd);
    shards(v, v.t, 7, 0.28, 0.14, k, 2000, 4200);
    noiseHit(v, 'white', 'highpass', 2500, 2500, 0.7, v.t, 0.001, 0.05, 0.25, v.out, rnd);
  },
  glaive: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    const g = v.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.45, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    const bp = v.filter('bandpass', 600, 3, g);
    bp.frequency.setValueAtTime(600 * p, t);
    bp.frequency.exponentialRampToValueAtTime(3200 * p, t + 0.12);
    bp.frequency.exponentialRampToValueAtTime(900 * p, t + 0.34);
    v.noise('white', t, t + 0.36, bp, 1, rnd);
    tone(v, 'sine', 1240 * p, null, t + 0.05, 0.01, 0.25, 0.06);
    tone(v, 'sine', 3100 * p, null, t + 0.05, 0.01, 0.12, 0.03);
  },

  // ---------------------------------------------------------------- the Gloam
  enemy_hit: (v, k) => {
    noiseHit(v, 'pink', 'bandpass', 900 * k.p, 500, 1.4, v.t, 0.002, 0.06, 0.4, v.out, k.rnd);
    tone(v, 'sine', 240 * k.p, 150 * k.p, v.t, 0.002, 0.08, 0.3);
  },
  enemy_die: (v, k) => {
    const { p, rnd } = k;
    // Hollow breathy "hoo": resonant band of noise sliding down.
    noiseHit(v, 'pink', 'bandpass', 1300 * p, 320 * p, 7, v.t, 0.01, 0.28, 0.9, v.out, rnd);
    noiseHit(v, 'white', 'lowpass', 2500, 600, 0.7, v.t, 0.003, 0.12, 0.15, v.out, rnd);
    tone(v, 'triangle', 420 * p, 210 * p, v.t, 0.01, 0.2, 0.15);
  },
  spit: (v, k) => {
    tone(v, 'sine', 620 * k.p, 200 * k.p, v.t, 0.004, 0.16, 0.4);
    noiseHit(v, 'pink', 'bandpass', 1200, 500, 2, v.t, 0.003, 0.12, 0.25, v.out, k.rnd);
  },
  hazard_hit: (v, k) => {
    noiseHit(v, 'brown', 'lowpass', 1400, 300, 0.8, v.t, 0.003, 0.28, 0.6, v.out, k.rnd);
    tone(v, 'sine', 200 * k.p, 80, v.t, 0.003, 0.22, 0.4);
    noiseHit(v, 'pink', 'bandpass', 900, 600, 3, v.t + 0.02, 0.01, 0.15, 0.25, v.out, k.rnd);
  },
  boar_charge: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // Snort (amplitude-chopped low noise), then a rushing whoosh.
    const g = v.gain(0);
    perc(g.gain, t, 1.0, 0.01, 0.18);
    const am = v.gain(0.5, g);
    v.osc('square', 32, t, t + 0.21, v.gain(0.5, am.gain));
    v.noise('brown', t, t + 0.21, v.filter('bandpass', 350 * p, 2, am), 1, rnd);
    noiseHit(v, 'pink', 'bandpass', 400, 2200, 1.4, t + 0.12, 0.25, 0.25, 0.5, v.out, rnd);
  },
  bloat_pop: (v, k) => {
    const { p, rnd } = k;
    tone(v, 'sine', 340 * p, 70, v.t, 0.002, 0.25, 0.55, v.out, 0.15);
    noiseHit(v, 'brown', 'lowpass', 2500, 400, 1, v.t, 0.001, 0.25, 0.5, v.out, rnd);
    for (let i = 0; i < 4; i++) tone(v, 'sine', (300 + rnd() * 400) * p, 700 * p, v.t + 0.08 + i * 0.06 + rnd() * 0.03, 0.002, 0.05, 0.12);
  },
  elite_arrive: (v, k) => {
    const { p } = k;
    const t = v.t;
    // Ominous low horn with a tritone rub, filter slowly opening.
    const g = v.gain(0);
    swell(g.gain, t, 0.2, 0.6, 0.5, 0.65);
    const lp = v.filter('lowpass', 300, 2, g);
    glide(lp.frequency, t, 300, 1600, 1.1);
    for (const [f, d] of [[110, -6], [110, 6], [155.6, 0], [220, 0]] as const) {
      const o = v.osc('sawtooth', f * p, t, t + 1.8, lp);
      o.detune.value = d;
    }
    bell(v, 147 * p, t, 1.6, 0.3, BELL);
  },
  elite_slam: (v, k) => {
    const { rnd } = k;
    tone(v, 'sine', 130 * k.p, 42, v.t, 0.003, 0.6, 0.42, v.out, 0.3);
    noiseHit(v, 'brown', 'lowpass', 2200, 300, 0.8, v.t, 0.002, 0.6, 0.6, v.out, rnd);
    noiseHit(v, 'pink', 'bandpass', 420, 240, 1.3, v.t, 0.004, 0.5, 0.5, v.out, rnd);
    tone(v, 'triangle', 260 * k.p, 150, v.t, 0.003, 0.3, 0.25);
    noiseHit(v, 'white', 'highpass', 2000, 1500, 0.7, v.t, 0.001, 0.05, 0.15, v.out, rnd);
  },

  // ---------------------------------------------------------------- Noctua
  boss_arrive: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    bell(v, 110 * p, t, 2.4, 0.5, BELL);
    // Choir sliding down an octave while the fen rumbles up.
    for (const [f, d] of [[440, 0], [523, 0.05], [659, 0.1]] as const) choirNote(v, f * p, t + d, 0.6, 0.9, 0.9, 0.12, 'oo', v.out, 0.5);
    // Rumble: noise -> swell -> random bumps -> opening lowpass -> out.
    const lp = v.filter('lowpass', 250, 1, v.gain(0.9));
    glide(lp.frequency, t, 250, 700, 1.4);
    const rg = v.gain(0, rumble(v, t, 2.3, rnd, lp));
    swell(rg.gain, t, 0.6, 1.2, 0.5, 0.7);
    v.noise('brown', t, t + 2.45, rg, 1, rnd);
  },
  boss_roar: (v, k) => {
    const { p } = k;
    const t = v.t;
    // Growl: low saws chopped at 28 Hz through a sweeping vowel band.
    const g = v.gain(0);
    swell(g.gain, t, 0.5, 0.15, 0.6, 0.8);
    const am = v.gain(0.55, g);
    v.osc('sine', 28, t, t + 1.6, v.gain(0.45, am.gain));
    const bp = v.filter('bandpass', 500, 2.5, am);
    bp.frequency.setValueAtTime(400, t);
    bp.frequency.exponentialRampToValueAtTime(1100, t + 0.5);
    bp.frequency.exponentialRampToValueAtTime(350, t + 1.5);
    for (const [f, d] of [[82, -10], [82, 10], [116, 0]] as const) {
      const o = v.osc('sawtooth', f * p, t, t + 1.6, bp);
      o.detune.value = d;
      glide(o.frequency, t + 0.6, f * p, f * p * 0.8, 0.9);
    }
    choirNote(v, 311 * p, t + 0.05, 0.3, 0.5, 0.7, 0.1, 'ah');
    choirNote(v, 330 * p, t + 0.05, 0.3, 0.5, 0.7, 0.1, 'ah');
  },
  boss_shot: (v, k) => {
    tone(v, 'sine', 760 * k.p, 320 * k.p, v.t, 0.004, 0.2, 0.35);
    fmBell(v, 1175 * k.p, v.t, 0.2, 0.12, 1.41, 1.5);
    noiseHit(v, 'pink', 'lowpass', 1500, 400, 1, v.t, 0.003, 0.1, 0.15, v.out, k.rnd);
  },
  boss_dive: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    const g = v.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.6, t + 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    const bp = v.filter('bandpass', 300, 1.8, g);
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(2000, t + 0.45);
    bp.frequency.exponentialRampToValueAtTime(400, t + 1.0);
    v.noise('pink', t, t + 1.02, bp, 1, rnd);
    tone(v, 'triangle', 520 * p, 160 * p, t + 0.3, 0.15, 0.55, 0.25);
  },
  boss_beam: (v, k) => {
    const { p } = k;
    const t = v.t;
    choirNote(v, 294 * p, t, 0.25, 0.6, 0.5, 0.16, 'oo');
    choirNote(v, 311 * p, t, 0.25, 0.6, 0.5, 0.12, 'oo');
    const g = v.gain(0);
    swell(g.gain, t, 0.22, 0.2, 0.7, 0.45);
    const bp = v.filter('bandpass', 800, 6, g);
    bp.frequency.setValueAtTime(800, t);
    bp.frequency.linearRampToValueAtTime(2400, t + 0.7);
    bp.frequency.linearRampToValueAtTime(1200, t + 1.35);
    v.osc('sawtooth', 147 * p, t, t + 1.38, bp);
  },
  boss_down: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    crack(v, t, 0.6, k, 10, 0.2);
    shards(v, t + 0.05, 22, 1.6, 0.13, k, 1200, 4000);
    bell(v, 98 * p, t, 2.9, 0.45, BELL);
    choirNote(v, 523 * p, t + 0.1, 0.2, 0.4, 2.1, 0.11, 'oo');
    choirNote(v, 392 * p, t + 0.1, 0.2, 0.4, 2.1, 0.11, 'oo');
    const lp = v.filter('lowpass', 1200, 0.8);
    glide(lp.frequency, t, 1200, 200, 2.6);
    const rg = v.gain(0, rumble(v, t, 2.6, rnd, lp));
    swell(rg.gain, t, 0.7, 0.05, 0.4, 2.3);
    v.noise('brown', t, t + 2.8, rg, 1, rnd);
  },

  // ---------------------------------------------------------------- misc
  announce: (v, { p }) => {
    bell(v, 220 * p, v.t, 1.4, 0.45, BELL);
    bell(v, 659 * p, v.t + 0.02, 1.0, 0.2, CELESTA);
  },
  victory: (v, { p }) => {
    [523, 659, 784, 1046].forEach((f, i) => bell(v, f * p, v.t + i * 0.08, 1.2, 0.2, CELESTA));
    pluck(v, 262 * p, v.t, 0.8, 0.25, 1, v.out, 'triangle');
  },
  defeat: (v, { p }) => {
    bell(v, 440 * p, v.t, 0.7, 0.3, MUSICBOX);
    bell(v, 349 * p, v.t + 0.35, 1.1, 0.3, MUSICBOX);
    tone(v, 'triangle', 220 * p, 175 * p, v.t, 0.05, 1.2, 0.2);
  },
};

/** Per-name limits. Durations are the intended maximum length. */
export const S = (gap: number, max: number, len: number, gain = 1, jitter = 30, prio = 1): SfxSpec => ({ gap, max, len, gain, jitter, prio });
export const SPECS: Record<string, SfxSpec> = {
  ui_tap: S(40, 2, 0.2, 0.8, 10, 3),
  ui_back: S(40, 2, 0.3, 0.8, 10, 3),
  card_show: S(80, 1, 0.7, 0.8, 0, 3),
  card_pick: S(80, 1, 0.8, 0.9, 0, 3),
  evolve: S(300, 1, 2.3, 0.9, 0, 4),
  level_up: S(200, 1, 1.2, 0.9, 0, 4),
  gem: S(30, 4, 0.3, 0.55, 8, 2),
  heart: S(100, 1, 0.75, 0.9, 0, 3),
  hero_hurt: S(120, 1, 0.35, 0.9, 40, 4),
  hero_down: S(500, 1, 1.75, 1, 0, 5),
  step: S(120, 1, 0.1, 0.18, 120, 0),
  bolt_charge: S(40, 3, 0.2, 0.5, 60, 1),
  bolt: S(45, 3, 0.45, 0.85, 50, 2),
  bolt_big: S(150, 2, 1.4, 1, 30, 3),
  thunder_roll: S(400, 1, 1.0, 0.9, 0, 3),
  arc: S(40, 3, 0.16, 0.55, 80, 1),
  dart: S(45, 3, 0.18, 0.8, 60, 1),
  lance_volley: S(80, 2, 0.4, 1.0, 30, 1),
  moth_hit: S(50, 3, 0.12, 0.45, 80, 0),
  nova: S(150, 2, 0.85, 0.85, 20, 2),
  bell: S(200, 2, 2.5, 0.75, 10, 2),
  wisp_hit: S(45, 3, 0.15, 0.4, 60, 0),
  beam_charge: S(200, 2, 0.95, 0.7, 0, 2),
  beam_fire: S(150, 2, 0.65, 0.85, 20, 2),
  flask_throw: S(80, 2, 0.3, 0.9, 50, 1),
  flask_break: S(80, 3, 0.85, 0.75, 40, 1),
  flashfire: S(100, 2, 0.95, 0.9, 30, 3),
  shatter: S(70, 2, 0.45, 0.6, 40, 2),
  glaive: S(70, 3, 0.4, 0.9, 50, 1),
  enemy_hit: S(45, 3, 0.15, 0.5, 120, 0),
  enemy_die: S(50, 4, 0.35, 0.9, 150, 0),
  spit: S(80, 2, 0.25, 0.5, 80, 1),
  hazard_hit: S(80, 2, 0.35, 0.65, 60, 1),
  boar_charge: S(150, 2, 0.65, 0.9, 60, 1),
  bloat_pop: S(80, 2, 0.4, 0.7, 60, 1),
  elite_arrive: S(800, 1, 1.85, 0.9, 0, 4),
  elite_slam: S(200, 2, 0.75, 0.9, 30, 3),
  boss_arrive: S(1500, 1, 2.6, 1, 0, 5),
  boss_roar: S(800, 1, 1.75, 0.95, 0, 5),
  boss_shot: S(60, 3, 0.3, 0.55, 60, 1),
  boss_dive: S(400, 1, 1.1, 0.85, 0, 3),
  boss_beam: S(300, 2, 1.45, 0.8, 0, 3),
  boss_down: S(1500, 1, 3.1, 1, 0, 5),
  announce: S(500, 1, 1.5, 0.8, 0, 4),
  victory: S(500, 1, 1.5, 0.9, 0, 4),
  defeat: S(500, 1, 1.5, 0.9, 0, 4),
};

/** The effects every mode shares (the ones built in at start). */
export const SFX_NAMES = Object.keys(R);

/**
 * Adds a mode's own effects for as long as that mode is loaded. Returns the
 * function that removes them again.
 */
export function registerSfx(set: Record<string, [Recipe, SfxSpec]>): () => void {
  const names = Object.keys(set);
  for (const n of names) {
    R[n] = set[n][0];
    SPECS[n] = set[n][1];
  }
  return () => {
    for (const n of names) {
      delete R[n];
      delete SPECS[n];
    }
  };
}

/**
 * Build one effect into a new Voice on `dest` at `t`. Returns the Voice
 * (already armed to disconnect itself when it ends).
 */
export function buildSfx(ac: BaseAudioContext, dest: AudioNode, t: number, name: string, k: SfxCtx, level: number, pan = 0): Voice {
  const v = new Voice(ac, dest, t, clamp(level, 0, 4));
  if (pan) {
    // Re-route the voice output through a panner.
    v.out.disconnect();
    v.out.connect(v.pan(pan, dest));
  }
  R[name]?.(v, k);
  v.done();
  return v;
}

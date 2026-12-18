// The Rimepass: sound effects. Daylight on a frozen pass: wind, iron, coal
// fire, steam, cracking ice and glass, stone. Every recipe builds one sound
// into a Voice starting at v.t (see src/audio/sfx.ts for the conventions);
// RIME_SFX is registered by the mode with registerSfx().
//
// The small instruments at the top (reed, frame drum, glass, iron, wind
// grain...) are also used by songs.ts.
import { S, type Recipe, type SfxCtx, type SfxSpec } from '../../../audio/sfx';
import { Voice, choirNote, glide, noiseHit, perc, swell, tone, type NoiseColor } from '../../../audio/synth';

type K = SfxCtx;

// ---------------------------------------------------------------------------
// Building blocks.

/** Gain node with a linear attack / hold / linear release envelope. */
export function env(v: Voice, t: number, peak: number, a: number, hold: number, r: number, to: AudioNode = v.out): GainNode {
  const g = v.gain(0, to);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setValueAtTime(peak, t + a + hold);
  g.gain.linearRampToValueAtTime(0, t + a + hold + r);
  return g;
}

/** Filtered noise with a linear envelope; the cutoff glides f0 -> f1 over the whole sound. */
export function band(
  v: Voice, color: NoiseColor, type: BiquadFilterType, f0: number, f1: number, q: number,
  t: number, a: number, hold: number, r: number, peak: number, rnd: () => number, to: AudioNode = v.out,
): BiquadFilterNode {
  const g = env(v, t, peak, a, hold, r, to);
  const f = v.filter(type, f0, q, g);
  if (f1 !== f0) glide(f.frequency, t, f0, f1, a + hold + r);
  v.noise(color, t, t + a + hold + r + 0.02, f, 1, rnd);
  return f;
}

/** Dispersive "pew" of ice under strain: a sine falling fast from f0 to f1. */
function chirp(v: Voice, t: number, f0: number, f1: number, d: number, peak: number): void {
  tone(v, 'sine', f0, f1, t, 0.0008, d, peak, v.out, d * 0.6);
}

/** Glass: pure sine with two thin inharmonic partials. */
export function glass(v: Voice, f: number, t: number, d: number, peak: number, to: AudioNode = v.out): void {
  tone(v, 'sine', f, null, t, 0.0015, d, peak, to);
  if (f * 2.76 < 9000) tone(v, 'sine', f * 2.76, null, t, 0.001, d * 0.4, peak * 0.28, to);
  if (f * 5.4 < 9000) tone(v, 'sine', f * 5.4, null, t, 0.001, d * 0.18, peak * 0.1, to);
}

/** Struck iron: inharmonic partials with fast-decaying highs and a tick. */
const IRON: ReadonlyArray<readonly [number, number, number]> = [[1, 1, 1], [2.41, 0.55, 0.6], [3.93, 0.3, 0.4], [5.47, 0.16, 0.25]];
export function iron(v: Voice, f: number, t: number, d: number, peak: number, rnd: () => number, to: AudioNode = v.out): void {
  for (const [r, a, dec] of IRON) {
    if (f * r > 8500) continue;
    tone(v, 'sine', f * r, null, t, 0.001, d * dec, peak * a * 0.5, to);
  }
  noiseHit(v, 'white', 'bandpass', Math.min(6000, f * 4), Math.min(5000, f * 3), 2, t, 0.0005, 0.012, peak * 0.3, to, rnd);
}

/** Low body thump (sine drop). */
function thud(v: Voice, t: number, peak: number, f0: number, f1: number, d: number): void {
  tone(v, 'sine', f0, f1, t, 0.003, d, peak, v.out, d * 0.5);
}

/** Stone knock: short low band of brown noise and a woody body. */
function knock(v: Voice, t: number, peak: number, f: number, rnd: () => number): void {
  noiseHit(v, 'brown', 'bandpass', f * 1.4, f, 2.2, t, 0.001, 0.05, peak, v.out, rnd);
  tone(v, 'triangle', f * 0.9, f * 0.7, t, 0.001, 0.035, peak * 0.35);
}

/** Coal-fire crackles: tiny scattered clicks. */
function crackles(v: Voice, t: number, n: number, spread: number, peak: number, rnd: () => number): void {
  for (let i = 0; i < n; i++) {
    const tt = t + rnd() * spread;
    noiseHit(v, 'white', 'bandpass', 1400 + rnd() * 2400, 1200, 3, tt, 0.0005, 0.006 + rnd() * 0.012, peak * (0.4 + 0.6 * rnd()), v.out, rnd);
  }
}

/** Ice crack: hard white transient, a cold body and a few falling chirps. */
function iceCrack(v: Voice, t: number, peak: number, k: K, n = 3, spread = 0.06): void {
  const { p, rnd } = k;
  noiseHit(v, 'white', 'highpass', 3800 * p, 2600 * p, 0.7, t, 0.0005, 0.03, peak, v.out, rnd);
  noiseHit(v, 'white', 'bandpass', 1700 * p, 900 * p, 1.2, t, 0.001, 0.07, peak * 0.45, v.out, rnd);
  for (let i = 0; i < n; i++) {
    const f0 = (2600 + rnd() * 2600) * p;
    chirp(v, t + rnd() * spread, f0, f0 * (0.14 + rnd() * 0.1), 0.05 + rnd() * 0.08, peak * 0.3);
  }
}

/** Steam hiss: high band of white noise. */
function hiss(v: Voice, t: number, a: number, hold: number, r: number, peak: number, rnd: () => number, f0 = 4200, f1 = 2600): void {
  band(v, 'white', 'bandpass', f0, f1, 0.9, t, a, hold, r, peak, rnd);
}

/** Fire flaring: a thump and a lowpass that throws open and settles. */
export function whoomph(v: Voice, t: number, peak: number, dur: number, k: K, top = 2600): void {
  const { p, rnd } = k;
  thud(v, t, peak * 0.8, 120 * p, 45, dur * 0.6);
  const g = v.gain(0);
  perc(g.gain, t, peak, 0.03, dur);
  const lp = v.filter('lowpass', 200, 1.1, g);
  lp.frequency.setValueAtTime(200, t);
  lp.frequency.exponentialRampToValueAtTime(top * p, t + 0.09);
  lp.frequency.exponentialRampToValueAtTime(450, t + dur);
  v.noise('pink', t, t + dur + 0.05, lp, 1, rnd);
}

/** A swish of air: band of pink noise arcing f0 -> fMid -> f1. */
function whoosh(v: Voice, t: number, dur: number, peak: number, f0: number, fMid: number, f1: number, q: number, rnd: () => number, color: NoiseColor = 'pink'): void {
  const g = v.gain(0);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + dur * 0.45);
  g.gain.linearRampToValueAtTime(0, t + dur);
  const bp = v.filter('bandpass', f0, q, g);
  bp.frequency.setValueAtTime(f0, t);
  bp.frequency.exponentialRampToValueAtTime(fMid, t + dur * 0.45);
  bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
  v.noise(color, t, t + dur + 0.02, bp, 1, rnd);
}

/** Randomly bumping gain: rolling, grinding, rumbling. */
function bumps(v: Voice, t: number, dur: number, rnd: () => number, to: AudioNode, rise = false, rate = 0.06): GainNode {
  const g = v.gain(0, to);
  g.gain.setValueAtTime(0.4, t);
  let x = t;
  while (x < t + dur) {
    const prog = (x - t) / dur;
    const base = rise ? 0.3 + 0.7 * prog : 1 - 0.5 * prog;
    g.gain.setTargetAtTime(base * (0.4 + 0.6 * rnd()), x, rate * 0.35);
    x += rate * (0.6 + rnd() * 0.9);
  }
  return g;
}

/** Wind: a band of noise whose level and centre rise and fall together. */
export function windGrain(v: Voice, t: number, dur: number, peak: number, fLo: number, fHi: number, q: number, rnd: () => number, color: NoiseColor = 'pink', to: AudioNode = v.out): void {
  const g = v.gain(0, to);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + dur * 0.5);
  g.gain.linearRampToValueAtTime(0, t + dur);
  const bp = v.filter('bandpass', fLo, q, g);
  bp.frequency.setValueAtTime(fLo, t);
  bp.frequency.exponentialRampToValueAtTime(fHi, t + dur * 0.5);
  bp.frequency.exponentialRampToValueAtTime(fLo * 1.1, t + dur);
  v.noise(color, t, t + dur + 0.02, bp, 1, rnd);
}

/**
 * Low reed / horn: square and saw through a lowpass that opens on the
 * attack, delayed vibrato and a breath of noise. Used by the songs too.
 */
export function reed(
  v: Voice, f: number, t: number, a: number, hold: number, r: number, peak: number,
  bright = 1, to: AudioNode = v.out, rnd: () => number = Math.random, breath = true,
): void {
  const g = v.gain(0, to);
  swell(g.gain, t, peak, a, hold, r);
  const top = Math.min(4500, f * 3.2 * bright + 250);
  const lp = v.filter('lowpass', top, 1.1, g);
  lp.frequency.setValueAtTime(f * 1.2 + 120, t);
  lp.frequency.linearRampToValueAtTime(top, t + Math.max(0.02, a));
  const t1 = t + a + hold + r + 0.03;
  const vib = v.gain(0);
  vib.disconnect();
  vib.gain.setValueAtTime(0, t);
  vib.gain.linearRampToValueAtTime(f * 0.005, t + a + Math.min(0.4, hold));
  v.osc('sine', 4.7, t, t1, vib);
  const sq = v.osc('square', f, t, t1, v.gain(0.55, lp));
  const sw = v.osc('sawtooth', f, t, t1, v.gain(0.45, lp));
  sq.detune.value = -4;
  sw.detune.value = 4;
  vib.connect(sq.frequency);
  vib.connect(sw.frequency);
  if (breath) {
    const bg = v.gain(0, to);
    swell(bg.gain, t, peak * 0.18, a * 0.6, hold, r * 0.6);
    v.noise('pink', t, t1, v.filter('bandpass', Math.min(5000, f * 3), 2, bg), 1, rnd);
  }
}

/** Warm brass: saws with a brightness swell (filter follows the envelope). */
export function brass(v: Voice, f: number, t: number, a: number, hold: number, r: number, peak: number, bright = 1, to: AudioNode = v.out): void {
  const g = v.gain(0, to);
  swell(g.gain, t, peak, a, hold, r);
  const lp = v.filter('lowpass', 300, 0.8, g);
  const top = Math.min(6000, f * 5 * bright + 400);
  lp.frequency.setValueAtTime(f + 100, t);
  lp.frequency.exponentialRampToValueAtTime(top, t + a);
  lp.frequency.exponentialRampToValueAtTime(Math.max(f * 1.5, top * 0.55), t + a + hold + r);
  const t1 = t + a + hold + r + 0.03;
  for (const d of [-6, 0, 6]) {
    const o = v.osc('sawtooth', f, t, t1, lp);
    o.detune.value = d;
  }
}

/** Frame drum: low skin thump with a soft pitch drop. */
export function frameDrum(v: Voice, t: number, peak: number, f: number, rnd: () => number): void {
  tone(v, 'sine', f * 1.7, f, t, 0.002, 0.36, peak, v.out, 0.05);
  tone(v, 'triangle', f * 2.4, f * 2, t, 0.001, 0.08, peak * 0.22);
  noiseHit(v, 'brown', 'bandpass', 300, 170, 1.3, t, 0.002, 0.1, peak * 0.55, v.out, rnd);
}

/** Rim tap on a frame drum: dry knock with a short ring. */
export function rimTap(v: Voice, t: number, peak: number, rnd: () => number, bright = 1): void {
  noiseHit(v, 'white', 'bandpass', 2400 * bright, 1900 * bright, 2.2, t, 0.001, 0.03, peak, v.out, rnd);
  tone(v, 'triangle', 610 * bright, 540 * bright, t, 0.001, 0.045, peak * 0.4);
}

/** Plucked strings with a faint octave: a little like a dulcimer. */
export function strum(v: Voice, f: number, t: number, dur: number, peak: number): void {
  const g = v.gain(0);
  perc(g.gain, t, peak, 0.003, dur);
  const lp = v.filter('lowpass', Math.min(8000, f * 5), 1.2, g);
  glide(lp.frequency, t, Math.min(8000, f * 6), Math.max(f * 1.3, 200), dur * 0.5);
  v.osc('sawtooth', f, t, t + dur + 0.03, lp);
  tone(v, 'triangle', f * 2.003, null, t, 0.002, dur * 0.6, peak * 0.25);
}

// ---------------------------------------------------------------------------
// Recipes.

const R: Record<string, Recipe> = {
  // ------------------------------------------------------- wain and warmth
  rp_wain_step: (v, k) => {
    const { p, rnd } = k;
    thud(v, v.t, 0.6, 85 * p, 42, 0.2);
    noiseHit(v, 'brown', 'lowpass', 600 * p, 200, 0.9, v.t, 0.004, 0.1, 0.45, v.out, rnd);
    iron(v, (150 + rnd() * 20) * p, v.t + 0.006, 0.14, 0.08, rnd);
  },
  rp_wain_start: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // Creak: a slow pulse train through a narrow band, pulling faster.
    const g = env(v, t, 0.3, 0.06, 0.3, 0.12);
    const bp = v.filter('bandpass', 650 * p, 6, g);
    const o = v.osc('sawtooth', 28, t, t + 0.5, bp);
    glide(o.frequency, t, 28, 55, 0.45);
    // Two chuffs of steam and the first heavy step.
    for (const [dt, pk] of [[0.45, 0.4], [0.72, 0.3]] as const) band(v, 'white', 'bandpass', 1900 * p, 1200 * p, 1, t + dt, 0.01, 0.05, 0.2, pk, rnd);
    thud(v, t + 0.45, 0.45, 90 * p, 40, 0.25);
    iron(v, 140 * p, t + 0.45, 0.25, 0.1, rnd);
  },
  rp_wain_stop: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    thud(v, t, 0.5, 80 * p, 38, 0.3);
    iron(v, 120 * p, t, 0.35, 0.14, rnd);
    hiss(v, t + 0.05, 0.03, 0.2, 0.85, 0.22, rnd, 4200, 2200);
  },
  rp_whistle: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // Three-pipe chime whistle: a little flat on the attack, then true.
    for (const [f, pk] of [[587, 0.16], [740, 0.13], [880, 0.12]] as const) {
      const g = v.gain(0);
      swell(g.gain, t, pk, 0.08, 0.65, 0.3);
      const o = v.osc('triangle', f * p * 0.93, t, t + 1.06, g);
      glide(o.frequency, t, f * p * 0.93, f * p, 0.1);
      band(v, 'white', 'bandpass', f * p, f * p, 14, t, 0.06, 0.65, 0.3, pk * 1.2, rnd);
    }
    hiss(v, t, 0.02, 0.7, 0.3, 0.08, rnd, 5000, 3500);
  },
  rp_fire_low: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // Weak sputters that fail to catch, and a low two-note warning.
    for (const [dt, pk] of [[0, 0.4], [0.22, 0.28], [0.5, 0.2]] as const) {
      const g = v.gain(0);
      perc(g.gain, t + dt, pk, 0.02, 0.16);
      v.noise('pink', t + dt, t + dt + 0.2, v.filter('lowpass', 700, 1.4, g), 1, rnd);
      crackles(v, t + dt, 2, 0.1, 0.2, rnd);
    }
    tone(v, 'triangle', 220 * p, 208 * p, t, 0.01, 0.25, 0.22);
    tone(v, 'triangle', 185 * p, 175 * p, t + 0.3, 0.01, 0.4, 0.22);
  },
  rp_coal_pick: (v, k) => {
    const { p, rnd } = k;
    // Two lumps knocking: stony, a touch glassy.
    for (const dt of [0, 0.05]) {
      tone(v, 'sine', (1700 + rnd() * 300) * p, null, v.t + dt, 0.001, 0.05, 0.25);
      tone(v, 'sine', (2900 + rnd() * 300) * p, null, v.t + dt, 0.001, 0.03, 0.12);
      knock(v, v.t + dt, 0.35, 700 * p, rnd);
    }
  },
  rp_coal_feed: (v, k) => {
    whoomph(v, v.t, 0.55, 0.6, k);
    crackles(v, v.t + 0.05, 8, 0.55, 0.22, k.rnd);
  },
  rp_cache_open: (v, k) => {
    const { p } = k;
    iceCrack(v, v.t, 0.5, k, 4, 0.12);
    glass(v, 1568 * p, v.t + 0.14, 0.6, 0.18);
    glass(v, 2093 * p, v.t + 0.22, 0.6, 0.14);
    glass(v, 2637 * p, v.t + 0.3, 0.5, 0.1);
  },
  rp_thaw: (v, k) => {
    const { p, rnd } = k;
    hiss(v, v.t, 0.06, 0.25, 0.4, 0.2, rnd, 5200, 2600);
    for (let i = 0; i < 3; i++) {
      const tt = v.t + 0.1 + rnd() * 0.5;
      tone(v, 'sine', 600 * p, 1500 * p, tt, 0.001, 0.05, 0.16, v.out, 0.04);
    }
  },
  rp_chill: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // Frost taking hold: a slow glassy creak and a thin tightening tone.
    const g = env(v, t, 0.22, 0.15, 0.3, 0.25);
    const bp = v.filter('bandpass', 1700 * p, 8, g);
    const o = v.osc('sawtooth', 16, t, t + 0.72, bp);
    glide(o.frequency, t, 16, 34, 0.7);
    const sg = env(v, t, 0.07, 0.3, 0.15, 0.25);
    const s = v.osc('sine', 2600 * p, t, t + 0.72, sg);
    glide(s.frequency, t, 2600 * p, 3150 * p, 0.7);
    noiseHit(v, 'white', 'highpass', 4500, 4500, 0.7, t + 0.5, 0.001, 0.02, 0.12, v.out, rnd);
  },
  rp_frostbite: (v, k) => {
    const { p, rnd } = k;
    noiseHit(v, 'white', 'highpass', 4000 * p, 2800 * p, 0.7, v.t, 0.0005, 0.025, 0.5, v.out, rnd);
    chirp(v, v.t, 4200 * p, 700 * p, 0.08, 0.22);
    glass(v, 3000 * p, v.t + 0.005, 0.12, 0.08);
  },
  rp_warm: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    for (const f of [147, 220, 294]) {
      const g = v.gain(0);
      swell(g.gain, t, 0.07, 0.25, 0.1, 0.45);
      const lp = v.filter('lowpass', 500, 0.7, g);
      glide(lp.frequency, t, 500, 1100, 0.3);
      v.osc('sawtooth', f * p, t, t + 0.83, lp);
    }
    band(v, 'pink', 'lowpass', 400, 900, 0.7, t, 0.25, 0.1, 0.45, 0.12, rnd);
  },
  rp_gift: (v, k) => {
    const { p, rnd } = k;
    knock(v, v.t, 0.45, 260 * p, rnd);
    thud(v, v.t, 0.35, 140 * p, 70, 0.15);
    iron(v, 523 * p, v.t + 0.08, 0.8, 0.22, rnd);
    iron(v, 784 * p, v.t + 0.16, 0.7, 0.16, rnd);
    crackles(v, v.t + 0.12, 6, 0.6, 0.14, rnd);
  },
  rp_waystone: (v, k) => {
    const { p } = k;
    const t = v.t;
    // Deep stone hum with slow beating, the filter opening as it wakes.
    const g = v.gain(0);
    swell(g.gain, t, 0.2, 0.5, 0.7, 0.7);
    const lp = v.filter('lowpass', 180, 1.5, g);
    glide(lp.frequency, t, 180, 900, 1.2);
    for (const [f, d] of [[55, -5], [55, 5], [110, 3], [165, 0]] as const) {
      const o = v.osc(f === 55 ? 'sine' : 'triangle', f * p, t, t + 1.93, lp);
      o.detune.value = d;
    }
    whoomph(v, t + 0.55, 0.35, 0.7, k, 1800);
  },
  rp_gate: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // Horn call up a fifth, doubled at the octave below.
    for (const m of [1, 0.5]) {
      reed(v, 147 * p * m, t, 0.06, 0.22, 0.08, m === 1 ? 0.22 : 0.16, 1.2, v.out, rnd);
      reed(v, 220 * p * m, t + 0.38, 0.08, 0.65, 0.4, m === 1 ? 0.24 : 0.16, 1.2, v.out, rnd);
    }
  },

  // ------------------------------------------------------- standard enemies
  rp_rimeling_die: (v, k) => {
    const { p, rnd } = k;
    glass(v, (2800 + rnd() * 900) * p, v.t, 0.09, 0.22);
    glass(v, (3600 + rnd() * 700) * p, v.t + 0.03 + rnd() * 0.03, 0.07, 0.14);
    noiseHit(v, 'white', 'highpass', 5000, 5000, 0.7, v.t, 0.0005, 0.012, 0.15, v.out, rnd);
  },
  rp_ice_die: (v, k) => {
    const { p, rnd } = k;
    iceCrack(v, v.t, 0.45, k, 2, 0.04);
    for (let i = 0; i < 6; i++) glass(v, (1600 + rnd() * 2400) * p, v.t + Math.pow(rnd(), 1.5) * 0.2, 0.06 + rnd() * 0.08, 0.1);
    noiseHit(v, 'brown', 'lowpass', 700, 200, 1, v.t, 0.002, 0.1, 0.3, v.out, rnd);
  },
  rp_thief_latch: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // Reverse-enveloped sizzle: something drinking the heat.
    const g = v.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.3, t + 0.3);
    g.gain.linearRampToValueAtTime(0, t + 0.36);
    const bp = v.filter('bandpass', 1200 * p, 1.5, g);
    glide(bp.frequency, t, 1200 * p, 4200 * p, 0.32);
    v.noise('white', t, t + 0.38, bp, 1, rnd);
    crackles(v, t, 5, 0.3, 0.12, rnd);
    tone(v, 'sine', 300 * p, 620 * p, t, 0.25, 0.08, 0.15, v.out, 0.32);
  },
  rp_thief_steal: (v, k) => {
    const { p } = k;
    const o = tone(v, 'triangle', 1500 * p, 360 * p, v.t, 0.01, 0.28, 0.32, v.out, 0.26);
    const vib = v.gain(40 * p, o.frequency);
    v.osc('sine', 17, v.t, v.t + 0.3, vib);
    tone(v, 'square', 375 * p, 90 * p, v.t, 0.01, 0.22, 0.05, v.out, 0.2);
  },
  rp_thief_drop: (v, k) => {
    const { p, rnd } = k;
    for (let i = 0; i < 6; i++) {
      const tt = v.t + Math.pow(rnd(), 1.3) * 0.32;
      tone(v, 'sine', (1500 + rnd() * 1200) * p, null, tt, 0.001, 0.04, 0.14);
      knock(v, tt, 0.2, (500 + rnd() * 300) * p, rnd);
    }
    crackles(v, v.t, 6, 0.4, 0.16, rnd);
  },
  rp_thief_gone: (v, k) => {
    const { p, rnd } = k;
    [1200, 1360, 1290, 1520].forEach((f, i) => {
      const tt = v.t + i * 0.09;
      tone(v, 'triangle', f * p, f * p * 1.25, tt, 0.004, 0.05, 0.22 * (1 - i * 0.2), v.out, 0.04);
    });
    whoosh(v, v.t + 0.1, 0.5, 0.12, 900, 2400, 1500, 1.5, rnd);
  },
  rp_hail_call: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    const g = env(v, t, 0.24, 0.12, 0.2, 0.2);
    const am = v.gain(0.75, g);
    v.osc('sine', 11, t, t + 0.54, v.gain(0.25, am.gain));
    const o = v.osc('sine', 900 * p, t, t + 0.54, am);
    glide(o.frequency, t, 900 * p, 2300 * p, 0.45);
    whoosh(v, t, 0.5, 0.08, 1500, 3500, 3000, 2, rnd, 'white');
  },
  rp_hail_land: (v, k) => {
    const { p, rnd } = k;
    for (let i = 0; i < 5; i++) {
      const tt = v.t + rnd() * 0.3;
      thud(v, tt, 0.3, (170 + rnd() * 40) * p, 70, 0.09);
      noiseHit(v, 'white', 'highpass', 3000, 2500, 0.7, tt, 0.0005, 0.015, 0.18, v.out, rnd);
      glass(v, (2400 + rnd() * 1500) * p, tt, 0.05, 0.06);
    }
  },
  rp_berg_stomp: (v, k) => {
    const { p, rnd } = k;
    thud(v, v.t, 0.7, 95 * p, 34, 0.5);
    noiseHit(v, 'brown', 'lowpass', 900, 150, 0.9, v.t, 0.003, 0.4, 0.55, v.out, rnd);
    iceCrack(v, v.t + 0.02, 0.32, k, 3, 0.1);
  },
  rp_plate_melt: (v, k) => {
    const { rnd } = k;
    hiss(v, v.t, 0.04, 0.2, 0.15, 0.22, rnd, 4800, 3000);
    iceCrack(v, v.t + 0.36, 0.45, k, 2, 0.05);
  },
  rp_skater_pass: (v, k) => {
    const { p, rnd } = k;
    for (const dt of [0, 0.24]) {
      whoosh(v, v.t + dt, 0.26, 0.5, 2200 * p, 4400 * p, 1900 * p, 3, rnd, 'white');
      band(v, 'pink', 'bandpass', 900 * p, 700 * p, 1.2, v.t + dt, 0.05, 0.08, 0.12, 0.12, rnd);
    }
  },
  rp_maw_wake: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    hiss(v, t, 0.05, 0.3, 0.3, 0.2, rnd, 3800, 2400);
    // Growl: low saws chopped by a slow tremolo through a mouth-like band.
    const g = env(v, t + 0.15, 0.45, 0.15, 0.4, 0.35);
    const am = v.gain(0.55, g);
    v.osc('sine', 22, t + 0.15, t + 1.07, v.gain(0.45, am.gain));
    const bp = v.filter('bandpass', 420 * p, 2.2, am);
    glide(bp.frequency, t + 0.15, 380 * p, 620 * p, 0.6);
    for (const d of [-12, 12]) {
      const o = v.osc('sawtooth', 68 * p, t + 0.15, t + 1.07, bp);
      o.detune.value = d;
    }
  },
  rp_maw_bite: (v, k) => {
    const { p, rnd } = k;
    for (const dt of [0, 0.035]) {
      noiseHit(v, 'white', 'highpass', 3000 * p, 2000, 0.8, v.t + dt, 0.0005, 0.02, 0.4, v.out, rnd);
      tone(v, 'sine', 950 * p, 280 * p, v.t + dt, 0.001, 0.045, 0.28);
    }
    thud(v, v.t + 0.035, 0.35, 140 * p, 60, 0.12);
  },
  rp_flake_thread: (v, k) => {
    const { p } = k;
    const t = v.t;
    const g = env(v, t, 1, 0.15, 0.2, 0.35);
    const am = v.gain(0.7, g);
    v.osc('sine', 7, t, t + 0.72, v.gain(0.3, am.gain));
    for (const [r, pk] of [[1, 0.12], [1.5, 0.08], [2, 0.06], [2.76, 0.03]] as const) v.osc('sine', 1320 * p * r, t, t + 0.72, v.gain(pk, am));
  },
  rp_thread_cut: (v, k) => {
    const { p, rnd } = k;
    glass(v, 2637 * p, v.t, 0.35, 0.22);
    chirp(v, v.t + 0.01, 3600 * p, 600 * p, 0.09, 0.22);
    noiseHit(v, 'white', 'highpass', 3500, 3000, 0.7, v.t, 0.0005, 0.02, 0.3, v.out, rnd);
  },
  rp_wing_swoop: (v, k) => {
    const { p, rnd } = k;
    whoosh(v, v.t, 0.32, 0.85, 500 * p, 2600 * p, 700 * p, 1.5, rnd);
  },

  // ------------------------------------------------------- elites
  rp_quench_inhale: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    const g = v.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.45, t + 1.9);
    g.gain.linearRampToValueAtTime(0, t + 1.97);
    const am = v.gain(0.7, g);
    const lfo = v.osc('sine', 6, t, t + 2, v.gain(0.3, am.gain));
    glide(lfo.frequency, t, 6, 22, 1.9);
    const bp = v.filter('bandpass', 300 * p, 1.6, am);
    glide(bp.frequency, t, 300 * p, 3000 * p, 1.9);
    v.noise('pink', t, t + 2, bp, 1, rnd);
    const o = v.osc('sine', 60 * p, t, t + 2, v.gain(0.25, g));
    glide(o.frequency, t, 60 * p, 130 * p, 1.9);
  },
  rp_quench_breath: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    band(v, 'white', 'bandpass', 1800 * p, 800 * p, 0.8, t, 0.03, 0.5, 0.5, 0.45, rnd);
    band(v, 'brown', 'lowpass', 700, 300, 0.8, t, 0.03, 0.4, 0.5, 0.4, rnd);
    for (const f of [1760, 1865, 2093]) {
      const g = env(v, t, 0.035, 0.1, 0.5, 0.4);
      v.osc('sine', f * p, t, t + 1.02, g);
    }
  },
  rp_quench_stagger: (v, k) => {
    const { p } = k;
    iceCrack(v, v.t, 0.45, k, 2, 0.04);
    const g = v.gain(0);
    perc(g.gain, v.t + 0.02, 0.3, 0.005, 0.15);
    const am = v.gain(0.5, g);
    v.osc('square', 26, v.t + 0.02, v.t + 0.2, v.gain(0.5, am.gain));
    const o = v.osc('sawtooth', 115 * p, v.t + 0.02, v.t + 0.2, v.filter('lowpass', 700, 2, am));
    glide(o.frequency, v.t + 0.02, 115 * p, 70 * p, 0.15);
  },
  rp_stag_charge: (v, k) => {
    const { p, rnd } = k;
    // Gallop (da-da-DUM) twice, then a rush of air.
    [0, 0.07, 0.15, 0.36, 0.43, 0.51].forEach((dt, i) => {
      const acc = i % 3 === 2 ? 1 : 0.6;
      thud(v, v.t + dt, 0.4 * acc, 150 * p, 70, 0.08);
      knock(v, v.t + dt, 0.3 * acc, 420 * p, rnd);
      noiseHit(v, 'white', 'highpass', 3500, 3000, 0.7, v.t + dt, 0.0005, 0.012, 0.12 * acc, v.out, rnd);
    });
    whoosh(v, v.t + 0.3, 0.6, 0.35, 400 * p, 2000 * p, 800 * p, 1.2, rnd);
  },
  rp_pillar_rise: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // Ice growing: a crackle train that speeds up and climbs.
    let x = 0;
    while (x < 0.8) {
      const pr = x / 0.8;
      noiseHit(v, 'white', 'bandpass', (1500 + 3000 * pr) * p, 1500 * p, 4, t + x, 0.0005, 0.012, 0.2 + 0.15 * pr, v.out, rnd);
      x += 0.07 - 0.05 * pr + rnd() * 0.02;
    }
    const g = env(v, t, 0.12, 0.6, 0.1, 0.12);
    const o = v.osc('sine', 220 * p, t, t + 0.84, g);
    glide(o.frequency, t, 220 * p, 880 * p, 0.8);
    glass(v, 1760 * p, t + 0.75, 0.2, 0.12);
    band(v, 'brown', 'lowpass', 300, 600, 1, t, 0.3, 0.3, 0.2, 0.2, rnd);
  },
  rp_pillar_melt: (v, k) => {
    const { p, rnd } = k;
    hiss(v, v.t, 0.04, 0.25, 0.25, 0.25, rnd, 4500, 2800);
    thud(v, v.t + 0.35, 0.45, 110 * p, 45, 0.35);
    noiseHit(v, 'brown', 'lowpass', 1200, 200, 0.9, v.t + 0.35, 0.003, 0.4, 0.45, v.out, rnd);
    for (let i = 0; i < 4; i++) chirp(v, v.t + 0.35 + rnd() * 0.2, (1800 + rnd() * 1200) * p, 300 * p, 0.12, 0.08);
  },

  // ------------------------------------------------------- Tarn (mid-boss 1)
  rp_tarn_crack: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // Lake ice "singing" outward: long dispersive chirps getting further away.
    for (let i = 0; i < 8; i++) {
      const tt = t + i * 0.13 + rnd() * 0.05;
      const far = 1 - i / 10;
      const f0 = (2200 - i * 140 + rnd() * 400) * p;
      chirp(v, tt, f0, f0 * 0.08, 0.22, 0.26 * far);
      noiseHit(v, 'white', 'bandpass', 2500 * p * far, 1500 * p, 1, tt, 0.0005, 0.025, 0.22 * far, v.out, rnd);
    }
    thud(v, t, 0.45, 70 * p, 32, 0.9);
  },
  rp_tarn_breach: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    iceCrack(v, t, 0.45, k, 3, 0.08);
    thud(v, t, 0.6, 100 * p, 35, 0.5);
    const g = v.gain(0);
    perc(g.gain, t, 0.55, 0.02, 0.9);
    const lp = v.filter('lowpass', 300, 0.9, g);
    lp.frequency.setValueAtTime(300, t);
    lp.frequency.exponentialRampToValueAtTime(5000 * p, t + 0.06);
    lp.frequency.exponentialRampToValueAtTime(600, t + 0.9);
    v.noise('pink', t, t + 0.95, lp, 1, rnd);
    for (let i = 0; i < 6; i++) {
      const tt = t + 0.25 + rnd() * 0.7;
      const f = (180 + rnd() * 300) * p;
      tone(v, 'sine', f, f * 2.2, tt, 0.002, 0.05, 0.12, v.out, 0.05);
    }
  },
  rp_tarn_dive: (v, k) => {
    const { p, rnd } = k;
    whoosh(v, v.t, 0.5, 0.4, 2200 * p, 900 * p, 260 * p, 1.2, rnd);
    tone(v, 'sine', 420 * p, 110 * p, v.t + 0.18, 0.01, 0.3, 0.4, v.out, 0.2);
    for (let i = 0; i < 5; i++) {
      const tt = v.t + 0.35 + rnd() * 0.4;
      const f = (220 + rnd() * 280) * p;
      tone(v, 'sine', f, f * 2, tt, 0.002, 0.045, 0.1, v.out, 0.04);
    }
  },
  rp_tarn_tail: (v, k) => {
    const { p, rnd } = k;
    whoosh(v, v.t, 0.5, 0.5, 300 * p, 1200 * p, 400 * p, 1, rnd);
    band(v, 'white', 'lowpass', 3500, 900, 0.8, v.t + 0.3, 0.01, 0.1, 0.3, 0.3, rnd);
    thud(v, v.t + 0.32, 0.5, 120 * p, 45, 0.35);
  },
  rp_floe_slide: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    const g = env(v, t, 0.6, 0.08, 0.55, 0.3);
    const gr = bumps(v, t, 0.9, rnd, g, false, 0.04);
    v.noise('brown', t, t + 0.95, v.filter('bandpass', 420 * p, 1.4, gr), 1, rnd);
    v.noise('white', t, t + 0.95, v.filter('bandpass', 2600 * p, 2, v.gain(0.12, gr)), 1, rnd);
    thud(v, t, 0.3, 70 * p, 40, 0.8);
  },
  rp_undertow: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    const g = v.gain(0);
    swell(g.gain, t, 0.55, 0.8, 1.4, 0.7);
    const bp = v.filter('bandpass', 320 * p, 2, g);
    // A slow swirl of the band centre.
    v.osc('sine', 0.9, t, t + 2.95, v.gain(160 * p, bp.frequency));
    v.noise('pink', t, t + 2.95, bp, 1, rnd);
    const o = v.osc('sine', 48 * p, t, t + 2.95, v.gain(0.35, g));
    v.osc('sine', 0.5, t, t + 2.95, v.gain(6 * p, o.frequency));
  },

  // ------------------------------------------------------- Cairn (mid-boss 2)
  rp_cairn_step: (v, k) => {
    const { p, rnd } = k;
    thud(v, v.t, 0.6, 85 * p, 38, 0.35);
    noiseHit(v, 'brown', 'bandpass', 380 * p, 250, 1.4, v.t, 0.002, 0.12, 0.5, v.out, rnd);
    knock(v, v.t + 0.04 + rnd() * 0.04, 0.22, 500 * p, rnd);
    knock(v, v.t + 0.1 + rnd() * 0.06, 0.15, 650 * p, rnd);
  },
  rp_cairn_boulder: (v, k) => {
    const { p, rnd } = k;
    thud(v, v.t, 0.75, 75 * p, 28, 0.6);
    noiseHit(v, 'brown', 'lowpass', 1300, 150, 0.9, v.t, 0.003, 0.5, 0.6, v.out, rnd);
    for (let i = 0; i < 4; i++) knock(v, v.t + 0.05 + rnd() * 0.35, 0.25, (350 + rnd() * 400) * p, rnd);
  },
  rp_cairn_roll: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    const g = env(v, t, 0.7, 0.2, 1.0, 0.3);
    const r = bumps(v, t, 1.5, rnd, g, false, 0.08);
    v.noise('brown', t, t + 1.52, v.filter('lowpass', 500 * p, 1, r), 1, rnd);
    v.noise('pink', t, t + 1.52, v.filter('bandpass', 260 * p, 1.5, v.gain(0.6, r)), 1, rnd);
    // The knock of the stone turning over.
    for (let x = 0.1; x < 1.35; x += 0.13 + rnd() * 0.05) knock(v, t + x, 0.18, (300 + rnd() * 150) * p, rnd);
  },
  rp_cairn_shatter: (v, k) => {
    const { p, rnd } = k;
    thud(v, v.t, 0.5, 100 * p, 40, 0.3);
    noiseHit(v, 'brown', 'lowpass', 1600, 250, 0.9, v.t, 0.002, 0.25, 0.45, v.out, rnd);
    for (let i = 0; i < 12; i++) knock(v, v.t + Math.pow(rnd(), 1.4) * 0.6, 0.18 + rnd() * 0.15, (400 + rnd() * 900) * p, rnd);
  },
  rp_cairn_steal: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // A whoosh played backwards: swelling, then sucked shut.
    const g = v.gain(0);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.55);
    g.gain.linearRampToValueAtTime(0, t + 0.6);
    const bp = v.filter('bandpass', 300 * p, 1.3, g);
    glide(bp.frequency, t, 300 * p, 2600 * p, 0.55);
    v.noise('pink', t, t + 0.62, bp, 1, rnd);
    crackles(v, t + 0.2, 7, 0.38, 0.15, rnd);
    thud(v, t + 0.56, 0.3, 160 * p, 70, 0.1);
  },

  // ------------------------------------------------------- the Coil (final boss)
  rp_coil_intro: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    const g = v.gain(0);
    swell(g.gain, t, 0.16, 1.8, 0.6, 0.55);
    const lp = v.filter('lowpass', 150, 1.4, g);
    glide(lp.frequency, t, 150, 1000, 2.3);
    for (const [f, d] of [[41, -8], [41, 8], [61.5, 0], [82, 4]] as const) {
      const o = v.osc('sawtooth', f * p, t, t + 2.98, lp);
      o.detune.value = d;
      glide(o.frequency, t, f * p, f * p * 1.33, 2.4);
    }
    choirNote(v, 123 * p, t + 0.3, 1.4, 0.7, 0.5, 0.06, 'oo');
    for (const dt of [0.8, 1.5, 2.1, 2.45]) iceCrack(v, t + dt, 0.25 + dt * 0.06, k, 2, 0.05);
  },
  rp_coil_breath: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    const g = v.gain(0);
    swell(g.gain, t, 0.35, 0.1, 1.05, 0.3);
    const am = v.gain(0.75, g);
    v.osc('sine', 13, t, t + 1.5, v.gain(0.25, am.gain));
    v.noise('white', t, t + 1.5, v.filter('bandpass', 2500 * p, 1.8, am), 1, rnd);
    v.noise('pink', t, t + 1.5, v.filter('lowpass', 600, 0.8, v.gain(0.6, am)), 1, rnd);
    for (const f of [1760, 1865, 1976]) {
      const sg = v.gain(0);
      swell(sg.gain, t, 0.03, 0.2, 0.9, 0.3);
      v.osc('sine', f * p, t, t + 1.45, sg);
    }
  },
  rp_coil_whip: (v, k) => {
    const { p, rnd } = k;
    whoosh(v, v.t, 0.16, 0.35, 600 * p, 3000 * p, 2400 * p, 1.4, rnd);
    const t = v.t + 0.15;
    noiseHit(v, 'white', 'highpass', 3000 * p, 2000, 0.7, t, 0.0005, 0.05, 0.6, v.out, rnd);
    chirp(v, t, 5000 * p, 400 * p, 0.14, 0.25);
    thud(v, t, 0.5, 130 * p, 45, 0.35);
    noiseHit(v, 'brown', 'lowpass', 1500, 250, 0.8, t, 0.002, 0.3, 0.35, v.out, rnd);
  },
  rp_coil_spines: (v, k) => {
    const { p, rnd } = k;
    for (let i = 0; i < 7; i++) {
      const tt = v.t + i * 0.05 + rnd() * 0.02;
      const f = (2400 + rnd() * 600) * p;
      tone(v, 'sine', f, f * 0.5, tt, 0.002, 0.09, 0.14);
      noiseHit(v, 'white', 'bandpass', 4000 * p, 2500 * p, 2, tt, 0.001, 0.06, 0.16, v.out, rnd);
    }
    glass(v, 3136 * p, v.t + 0.36, 0.15, 0.08);
  },
  rp_coil_lunge: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    const g = v.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.42);
    g.gain.linearRampToValueAtTime(0, t + 0.5);
    const bp = v.filter('bandpass', 250 * p, 1.2, g);
    glide(bp.frequency, t, 250 * p, 1900 * p, 0.45);
    v.noise('pink', t, t + 0.52, bp, 1, rnd);
    thud(v, t + 0.44, 0.6, 110 * p, 38, 0.3);
    noiseHit(v, 'white', 'lowpass', 4000, 600, 0.8, t + 0.44, 0.002, 0.2, 0.3, v.out, rnd);
  },
  rp_coil_egg: (v, k) => {
    const { p, rnd } = k;
    [0, 0.18, 0.32].forEach((dt, i) => {
      noiseHit(v, 'white', 'highpass', 3500 * p, 2500, 0.8, v.t + dt, 0.0005, 0.02, 0.2 + 0.12 * i, v.out, rnd);
      chirp(v, v.t + dt, (2500 + i * 500) * p, 800 * p, 0.05, 0.12 + 0.05 * i);
    });
    const t = v.t + 0.45;
    iceCrack(v, t, 0.45, k, 3, 0.05);
    thud(v, t, 0.35, 200 * p, 90, 0.12);
    glass(v, 1976 * p, t + 0.04, 0.35, 0.12);
  },
  rp_coil_quench: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    hiss(v, t, 0.01, 0.2, 0.5, 0.3, rnd, 3800, 2200);
    thud(v, t, 0.6, 120 * p, 45, 0.4);
    // Muffled flame choked off: lowpass closing on pink noise.
    const g = v.gain(0);
    perc(g.gain, t, 0.45, 0.01, 0.6);
    const lp = v.filter('lowpass', 2200, 1, g);
    glide(lp.frequency, t, 2200, 140, 0.4);
    v.noise('pink', t, t + 0.65, lp, 1, rnd);
  },
  rp_coil_burrow: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    const g = env(v, t, 0.65, 0.1, 0.6, 0.3);
    const am = v.gain(0.55, g);
    v.osc('square', 18, t, t + 1.02, v.gain(0.45, am.gain));
    const bp = v.filter('bandpass', 650 * p, 1.4, am);
    glide(bp.frequency, t, 650 * p, 150 * p, 1);
    v.noise('brown', t, t + 1.02, bp, 1, rnd);
    for (let i = 0; i < 3; i++) chirp(v, t + 0.1 + rnd() * 0.6, (2000 + rnd() * 1000) * p, 300 * p, 0.1, 0.07);
  },
  rp_coil_erupt: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    thud(v, t, 0.75, 70 * p, 28, 0.6);
    const g = v.gain(0);
    perc(g.gain, t, 0.55, 0.02, 0.9);
    const lp = v.filter('lowpass', 300, 1, g);
    lp.frequency.setValueAtTime(300, t);
    lp.frequency.exponentialRampToValueAtTime(3200 * p, t + 0.08);
    lp.frequency.exponentialRampToValueAtTime(500, t + 0.9);
    v.noise('pink', t, t + 0.95, lp, 1, rnd);
    iceCrack(v, t + 0.01, 0.35, k, 4, 0.15);
    for (let i = 0; i < 5; i++) glass(v, (1800 + rnd() * 2000) * p, t + 0.1 + rnd() * 0.4, 0.1, 0.07);
  },
  rp_stillwinter_warn: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // A cold choir sliding upward over 4 s, wind rising underneath.
    for (const [f, pk] of [[247, 0.09], [294, 0.07], [370, 0.06]] as const) choirNote(v, f * p, t, 3.4, 0.3, 0.25, pk, 'oo', v.out, 1.5);
    windGrain(v, t, 3.95, 0.35, 300 * p, 2200 * p, 1, rnd);
    for (const f of [1760, 1976]) {
      const sg = env(v, t + 1, 0.04, 2.5, 0.2, 0.25);
      const o = v.osc('sine', f * p, t + 1, t + 4, sg);
      glide(o.frequency, t + 1, f * p, f * p * 1.5, 2.9);
    }
  },
  rp_stillwinter: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    thud(v, t, 0.5, 75 * p, 24, 1.2);
    noiseHit(v, 'white', 'lowpass', 9000, 300, 0.7, t, 0.004, 1.5, 0.4, v.out, rnd);
    noiseHit(v, 'brown', 'lowpass', 1200, 120, 0.8, t, 0.004, 1.2, 0.35, v.out, rnd);
    // Then a near-silent ringing of frozen air.
    for (const f of [2093, 2217, 2349, 2637]) tone(v, 'sine', f * p, null, t + 0.05, 0.3, 2.6, 0.018);
  },
  rp_coil_shatter: (v, k) => {
    const { p, rnd } = k;
    noiseHit(v, 'white', 'highpass', 3500 * p, 2500, 0.7, v.t, 0.0005, 0.03, 0.45, v.out, rnd);
    chirp(v, v.t, (3000 + rnd() * 1500) * p, 500 * p, 0.08, 0.18);
    glass(v, (1800 + rnd() * 1800) * p, v.t + 0.02, 0.12, 0.1);
    thud(v, v.t, 0.3, (140 + rnd() * 40) * p, 55, 0.18);
  },
  rp_brazier_light: (v, k) => {
    whoomph(v, v.t, 0.5, 0.45, k, 2200);
    crackles(v, v.t + 0.05, 4, 0.35, 0.18, k.rnd);
  },
  rp_skyhearth: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    whoomph(v, t, 0.5, 1.2, k, 3000);
    // Warm D major bloom opening up, crackling all through.
    for (const f of [73.4, 110, 146.8, 185, 220, 293.7]) brass(v, f * p, t + 0.1, 0.9, 0.8, 1.1, 0.045, 0.8);
    const g = env(v, t, 0.25, 0.4, 1.4, 1.1);
    v.noise('pink', t, t + 2.95, v.filter('lowpass', 900, 0.7, g), 1, rnd);
    crackles(v, t + 0.1, 18, 2.5, 0.16, rnd);
    iron(v, 1175 * p, t + 1.0, 1.2, 0.08, rnd);
    iron(v, 1480 * p, t + 1.15, 1.1, 0.06, rnd);
  },

  // ------------------------------------------------------- events
  rp_whiteout: (v, k) => {
    const { p, rnd } = k;
    windGrain(v, v.t, 2.4, 0.5, 250 * p, 1100 * p, 0.8, rnd);
    windGrain(v, v.t + 0.2, 2.2, 0.08, 2000 * p, 4500 * p, 1.5, rnd, 'white');
    windGrain(v, v.t + 0.4, 1.9, 0.12, 600 * p, 1300 * p, 10, rnd);
  },
  rp_avalanche_rumble: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    const g = v.gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.75, t + 1.9);
    g.gain.linearRampToValueAtTime(0, t + 2.0);
    const r = bumps(v, t, 2, rnd, g, true, 0.07);
    const lp = v.filter('lowpass', 200, 1, r);
    glide(lp.frequency, t, 200, 800, 1.9);
    v.noise('brown', t, t + 2.02, lp, 1, rnd);
    v.noise('pink', t, t + 2.02, v.filter('bandpass', 300 * p, 1.2, v.gain(0.8, r)), 1, rnd);
    const o = v.osc('sine', 38 * p, t, t + 2.02, v.gain(0.3, g));
    glide(o.frequency, t, 38 * p, 55 * p, 1.9);
  },
  rp_avalanche_hit: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    thud(v, t, 0.65, 80 * p, 30, 0.6);
    noiseHit(v, 'pink', 'lowpass', 4000, 400, 0.8, t, 0.005, 1.0, 0.6, v.out, rnd);
    noiseHit(v, 'brown', 'lowpass', 900, 150, 0.8, t, 0.005, 0.9, 0.5, v.out, rnd);
    for (let i = 0; i < 6; i++) thud(v, t + 0.1 + rnd() * 0.7, 0.2, (90 + rnd() * 60) * p, 50, 0.15);
  },
  rp_wind_lane: (v, k) => {
    const { p, rnd } = k;
    windGrain(v, v.t, 0.9, 0.5, 400 * p, 1600 * p, 0.9, rnd);
    windGrain(v, v.t + 0.1, 0.75, 0.12, 900 * p, 1500 * p, 9, rnd);
  },

  // ------------------------------------------------------- skills
  rp_leash_flare: (v, k) => {
    const { p, rnd } = k;
    whoosh(v, v.t, 0.28, 0.7, 600 * p, 3500 * p, 2500 * p, 1.4, rnd);
    crackles(v, v.t, 6, 0.3, 0.25, rnd);
    for (let i = 0; i < 3; i++) iron(v, (1900 + i * 230) * p, v.t + 0.04 + i * 0.07, 0.07, 0.12, rnd);
  },
  rp_leash_wall: (v, k) => {
    const { p, rnd } = k;
    whoomph(v, v.t, 0.5, 0.5, k, 2400);
    band(v, 'pink', 'lowpass', 1400 * p, 600, 0.8, v.t + 0.05, 0.1, 0.4, 0.35, 0.3, rnd);
    crackles(v, v.t + 0.05, 10, 0.75, 0.18, rnd);
  },
  rp_pick_swing: (v, k) => {
    const { p, rnd } = k;
    whoosh(v, v.t, 0.14, 0.3, 600 * p, 1800 * p, 1000 * p, 1.5, rnd);
    glass(v, (2900 + rnd() * 500) * p, v.t + 0.09, 0.07, 0.1);
    noiseHit(v, 'white', 'highpass', 3500, 3500, 0.7, v.t + 0.09, 0.0005, 0.012, 0.2, v.out, rnd);
  },
  rp_pick_smash: (v, k) => {
    const { p, rnd } = k;
    whoosh(v, v.t, 0.16, 0.3, 400 * p, 1500 * p, 900 * p, 1.4, rnd);
    const t = v.t + 0.14;
    thud(v, t, 0.7, 110 * p, 38, 0.4);
    iceCrack(v, t, 0.4, k, 3, 0.08);
    iron(v, 330 * p, t, 0.45, 0.16, rnd);
    noiseHit(v, 'brown', 'lowpass', 1500, 200, 0.9, t, 0.002, 0.3, 0.4, v.out, rnd);
  },
  rp_pick_shard: (v, k) => {
    const { p, rnd } = k;
    for (let i = 0; i < 5; i++) {
      const tt = v.t + i * 0.04 + rnd() * 0.03;
      const f = (2200 + rnd() * 1800) * p;
      glass(v, f, tt, 0.1, 0.12);
      chirp(v, tt, f * 1.3, f * 0.5, 0.05, 0.06);
    }
  },
  rp_thaw_burst: (v, k) => {
    const { p, rnd } = k;
    band(v, 'white', 'bandpass', 2600 * p, 1200 * p, 0.8, v.t, 0.005, 0.1, 0.5, 0.45, rnd);
    noiseHit(v, 'pink', 'lowpass', 1200, 250, 0.9, v.t, 0.003, 0.2, 0.4, v.out, rnd);
    thud(v, v.t, 0.3, 140 * p, 60, 0.15);
  },
  rp_geyser: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    band(v, 'brown', 'lowpass', 200, 500, 1, t, 0.3, 0.02, 0.05, 0.4, rnd);
    const t1 = t + 0.32;
    thud(v, t1, 0.6, 100 * p, 38, 0.4);
    band(v, 'white', 'bandpass', 2400 * p, 1500 * p, 0.7, t1, 0.01, 0.4, 0.6, 0.35, rnd);
    band(v, 'pink', 'lowpass', 2500, 500, 0.8, t1, 0.02, 0.3, 0.6, 0.4, rnd);
    for (let i = 0; i < 5; i++) {
      const tt = t1 + 0.5 + rnd() * 0.5;
      tone(v, 'sine', (500 + rnd() * 500) * p, 1500 * p, tt, 0.001, 0.04, 0.08, v.out, 0.035);
    }
  },
  rp_pot_set: (v, k) => {
    const { p, rnd } = k;
    tone(v, 'sine', 270 * p, 180 * p, v.t, 0.002, 0.09, 0.45);
    noiseHit(v, 'brown', 'bandpass', 520 * p, 420 * p, 2, v.t, 0.001, 0.06, 0.4, v.out, rnd);
    whoomph(v, v.t + 0.12, 0.25, 0.35, k, 1600);
    crackles(v, v.t + 0.15, 3, 0.25, 0.14, rnd);
  },
  rp_pot_burst: (v, k) => {
    const { p, rnd } = k;
    for (let i = 0; i < 4; i++) knock(v, v.t + rnd() * 0.05, 0.3, (600 + rnd() * 500) * p, rnd);
    whoomph(v, v.t + 0.02, 0.5, 0.55, k, 2800);
    crackles(v, v.t + 0.05, 8, 0.6, 0.18, rnd);
  },
  rp_shock: (v, k) => {
    const { p, rnd } = k;
    hiss(v, v.t, 0.005, 0.05, 0.12, 0.2, rnd, 4500, 3000);
    iceCrack(v, v.t + 0.06, 0.55, k, 3, 0.06);
    chirp(v, v.t + 0.06, 5000 * p, 300 * p, 0.2, 0.2);
    thud(v, v.t + 0.06, 0.35, 150 * p, 60, 0.15);
  },
  rp_sunwheel: (v, k) => {
    const { p, rnd } = k;
    const t = v.t;
    // A whirl: the noise band spins (fast LFO) while climbing.
    const g = env(v, t, 0.7, 0.25, 0.3, 0.35);
    const bp = v.filter('bandpass', 600 * p, 2, g);
    glide(bp.frequency, t, 600 * p, 2400 * p, 0.8);
    const lfo = v.osc('sine', 7, t, t + 0.92, v.gain(350 * p, bp.frequency));
    glide(lfo.frequency, t, 7, 12, 0.8);
    v.noise('pink', t, t + 0.92, bp, 1, rnd);
    crackles(v, t + 0.1, 6, 0.7, 0.14, rnd);
    [587, 740, 880, 1175].forEach((f, i) => iron(v, f * p, t + 0.2 + i * 0.1, 0.45, 0.1, rnd));
  },
};

/** Specs: S(gap ms, max voices, max length s, gain, jitter cents, priority). */
const SP: Record<string, SfxSpec> = {
  rp_wain_step: S(300, 1, 0.3, 0.35, 60, 0),
  rp_wain_start: S(800, 1, 1.05, 0.8, 0, 2),
  rp_wain_stop: S(800, 1, 1.15, 0.75, 0, 2),
  rp_whistle: S(1200, 1, 1.1, 0.75, 0, 4),
  rp_fire_low: S(900, 1, 0.95, 0.8, 0, 4),
  rp_coal_pick: S(60, 2, 0.2, 0.7, 60, 2),
  rp_coal_feed: S(150, 2, 0.75, 0.85, 30, 3),
  rp_cache_open: S(200, 2, 0.95, 0.8, 30, 3),
  rp_thaw: S(300, 1, 0.75, 0.7, 60, 2),
  rp_chill: S(400, 1, 0.75, 0.8, 30, 3),
  rp_frostbite: S(350, 1, 0.2, 0.75, 40, 3),
  rp_warm: S(500, 1, 0.85, 0.8, 0, 3),
  rp_gift: S(300, 1, 1.0, 0.8, 0, 3),
  rp_waystone: S(1000, 1, 1.95, 0.85, 0, 4),
  rp_gate: S(1500, 1, 1.55, 0.9, 0, 4),

  rp_rimeling_die: S(40, 4, 0.15, 0.45, 150, 0),
  rp_ice_die: S(60, 3, 0.4, 0.6, 100, 1),
  rp_thief_latch: S(150, 2, 0.4, 0.7, 50, 2),
  rp_thief_steal: S(150, 2, 0.35, 0.75, 50, 2),
  rp_thief_drop: S(150, 2, 0.45, 0.7, 50, 2),
  rp_thief_gone: S(200, 2, 0.65, 0.7, 40, 1),
  rp_hail_call: S(150, 2, 0.55, 0.6, 60, 1),
  rp_hail_land: S(100, 2, 0.42, 0.65, 60, 1),
  rp_berg_stomp: S(150, 2, 0.55, 0.8, 50, 2),
  rp_plate_melt: S(150, 2, 0.5, 0.7, 50, 1),
  rp_skater_pass: S(150, 2, 0.55, 0.6, 80, 1),
  rp_maw_wake: S(300, 2, 1.1, 0.75, 40, 2),
  rp_maw_bite: S(100, 2, 0.22, 0.75, 60, 2),
  rp_flake_thread: S(200, 2, 0.75, 0.55, 40, 1),
  rp_thread_cut: S(100, 2, 0.4, 0.6, 60, 1),
  rp_wing_swoop: S(120, 2, 0.35, 0.6, 80, 1),

  rp_quench_inhale: S(1000, 1, 2.0, 0.8, 0, 3),
  rp_quench_breath: S(400, 1, 1.05, 0.8, 0, 3),
  rp_quench_stagger: S(200, 1, 0.3, 0.85, 30, 3),
  rp_stag_charge: S(400, 2, 0.95, 0.8, 30, 2),
  rp_pillar_rise: S(150, 2, 0.95, 0.65, 40, 2),
  rp_pillar_melt: S(150, 2, 0.75, 0.7, 40, 2),

  rp_tarn_crack: S(600, 1, 1.25, 0.85, 0, 4),
  rp_tarn_breach: S(600, 1, 1.05, 0.9, 0, 4),
  rp_tarn_dive: S(400, 1, 0.75, 0.85, 0, 3),
  rp_tarn_tail: S(300, 1, 0.75, 0.85, 20, 3),
  rp_floe_slide: S(200, 2, 0.95, 0.75, 40, 2),
  rp_undertow: S(1500, 1, 2.95, 0.8, 0, 3),
  rp_cairn_step: S(250, 1, 0.45, 0.8, 40, 2),
  rp_cairn_boulder: S(200, 2, 0.75, 0.85, 40, 3),
  rp_cairn_roll: S(500, 2, 1.55, 0.8, 30, 3),
  rp_cairn_shatter: S(300, 1, 0.75, 0.85, 30, 3),
  rp_cairn_steal: S(600, 1, 0.7, 0.85, 0, 4),

  rp_coil_intro: S(3000, 1, 3.05, 0.9, 0, 5),
  rp_coil_breath: S(800, 1, 1.5, 0.85, 0, 4),
  rp_coil_whip: S(250, 2, 0.6, 0.9, 30, 3),
  rp_coil_spines: S(250, 2, 0.5, 0.75, 30, 2),
  rp_coil_lunge: S(400, 1, 0.75, 0.9, 20, 3),
  rp_coil_egg: S(150, 2, 0.85, 0.75, 50, 2),
  rp_coil_quench: S(400, 1, 0.8, 0.9, 0, 4),
  rp_coil_burrow: S(500, 1, 1.0, 0.85, 0, 3),
  rp_coil_erupt: S(500, 1, 1.0, 0.9, 0, 4),
  rp_stillwinter_warn: S(4000, 1, 4.05, 0.9, 0, 5),
  rp_stillwinter: S(4000, 1, 3.05, 1, 0, 5),
  rp_coil_shatter: S(40, 4, 0.3, 0.7, 100, 3),
  rp_brazier_light: S(200, 2, 0.55, 0.85, 40, 3),
  rp_skyhearth: S(3000, 1, 3.05, 1, 0, 5),

  rp_whiteout: S(2000, 1, 2.45, 0.8, 0, 3),
  rp_avalanche_rumble: S(1500, 1, 2.05, 0.85, 0, 3),
  rp_avalanche_hit: S(400, 2, 1.1, 0.9, 30, 3),
  rp_wind_lane: S(300, 2, 0.95, 0.65, 50, 1),

  rp_leash_flare: S(100, 2, 0.4, 0.65, 50, 1),
  rp_leash_wall: S(250, 2, 0.95, 0.75, 30, 2),
  rp_pick_swing: S(150, 2, 0.2, 0.55, 80, 1),
  rp_pick_smash: S(150, 2, 0.65, 0.85, 40, 2),
  rp_pick_shard: S(100, 2, 0.35, 0.6, 60, 1),
  rp_thaw_burst: S(150, 2, 0.65, 0.75, 40, 2),
  rp_geyser: S(300, 2, 1.4, 0.8, 30, 2),
  rp_pot_set: S(150, 2, 0.5, 0.7, 50, 1),
  rp_pot_burst: S(100, 3, 0.65, 0.8, 50, 2),
  rp_shock: S(100, 2, 0.4, 0.75, 50, 2),
  rp_sunwheel: S(400, 1, 0.95, 0.75, 20, 2),
};

/** Every Rimepass effect as [recipe, spec]; the mode passes this to registerSfx(). */
export const RIME_SFX: Record<string, [Recipe, SfxSpec]> = Object.fromEntries(
  Object.keys(R).map((n) => [n, [R[n], SP[n]] as [Recipe, SfxSpec]]),
);

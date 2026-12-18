// Low-level synthesis toolkit shared by sound effects and music.
//
// Everything here works on a BaseAudioContext, so the exact same code renders
// live (AudioContext) and offline (OfflineAudioContext, used by
// tools/audio-check.mjs). No samples, no worklets: oscillators, filters,
// gains and a few generated noise buffers.

export type NoiseColor = 'white' | 'pink' | 'brown';

export const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);
/** Smallest positive value used as the floor of exponential ramps. */
const EPS = 0.0001;

/** Small deterministic PRNG (mulberry32); returns floats in [0, 1). */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Noise buffers (one set per context, generated once, 2 s, looped with a
// random start offset so repeated hits never sound identical).

const noiseCache = new WeakMap<BaseAudioContext, Record<NoiseColor, AudioBuffer>>();

function makeNoise(ac: BaseAudioContext, color: NoiseColor, rnd: () => number): AudioBuffer {
  const len = Math.floor(ac.sampleRate * 2);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const w = rnd() * 2 - 1;
    let s: number;
    if (color === 'white') s = w;
    else if (color === 'pink') {
      // Paul Kellet's economy pink filter.
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      s = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
      b6 = w * 0.115926;
    } else {
      last = (last + 0.02 * w) / 1.02;
      s = last;
    }
    d[i] = s;
    const a = Math.abs(s);
    if (a > peak) peak = a;
  }
  // Normalise so every colour peaks at ~0.9; recipes then reason in one scale.
  const k = 0.9 / (peak || 1);
  for (let i = 0; i < len; i++) d[i] *= k;
  return buf;
}

export function noiseBuffers(ac: BaseAudioContext): Record<NoiseColor, AudioBuffer> {
  let set = noiseCache.get(ac);
  if (!set) {
    const rnd = makeRng(0x5eed);
    set = { white: makeNoise(ac, 'white', rnd), pink: makeNoise(ac, 'pink', rnd), brown: makeNoise(ac, 'brown', rnd) };
    noiseCache.set(ac, set);
  }
  return set;
}

// ---------------------------------------------------------------------------
// Envelope helpers. All take absolute context times.

/** Attack to `peak` in `a` seconds, then exponential decay to silence over `d`. */
export function perc(p: AudioParam, t: number, peak: number, a: number, d: number): void {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + a);
  p.exponentialRampToValueAtTime(Math.max(EPS, peak * 0.0005), t + a + d);
  p.setValueAtTime(0, t + a + d + 0.005);
}

/** Slow swell: attack, hold, release (all linear-ish; good for pads). */
export function swell(p: AudioParam, t: number, peak: number, a: number, hold: number, r: number): void {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + a);
  p.setValueAtTime(peak, t + a + hold);
  p.exponentialRampToValueAtTime(Math.max(EPS, peak * 0.0005), t + a + hold + r);
  p.setValueAtTime(0, t + a + hold + r + 0.005);
}

/** Exponential glide of a frequency-like (positive) param. */
export function glide(p: AudioParam, t: number, from: number, to: number, dur: number): void {
  p.setValueAtTime(Math.max(EPS, from), t);
  p.exponentialRampToValueAtTime(Math.max(EPS, to), t + Math.max(0.001, dur));
}

/** Where a node can be connected: another node or a modulatable parameter. */
export type Dest = AudioNode | AudioParam;
export function link(src: AudioNode, to: Dest): void {
  if (to instanceof AudioNode) src.connect(to);
  else src.connect(to);
}

// ---------------------------------------------------------------------------
// Voice: owns every node of one sound (an effect or a music note) so it can be
// stopped early (voice stealing) and is always disconnected when it ends.

export class Voice {
  readonly nodes: AudioNode[] = [];
  readonly srcs: AudioScheduledSourceNode[] = [];
  /** Context time at which the last source stops. */
  end: number;
  /** Output of the voice; its gain is the per-trigger volume. */
  readonly out: GainNode;
  private lastSrc: AudioScheduledSourceNode | null = null;
  private disposed = false;
  onDispose: (() => void) | null = null;

  constructor(readonly ac: BaseAudioContext, dest: AudioNode, readonly t: number, level = 1) {
    this.out = ac.createGain();
    this.out.gain.value = level;
    this.out.connect(dest);
    this.nodes.push(this.out);
    this.end = t;
  }

  /** Register a node created elsewhere so it is disconnected with the voice. */
  add<T extends AudioNode>(n: T): T {
    this.nodes.push(n);
    return n;
  }

  gain(value: number, to: Dest = this.out): GainNode {
    const g = this.ac.createGain();
    g.gain.value = value;
    link(g, to);
    this.nodes.push(g);
    return g;
  }

  filter(type: BiquadFilterType, freq: number, q: number, to: AudioNode = this.out): BiquadFilterNode {
    const f = this.ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.connect(to);
    this.nodes.push(f);
    return f;
  }

  pan(x: number, to: AudioNode = this.out): AudioNode {
    if (!x || typeof this.ac.createStereoPanner !== 'function') return to;
    const p = this.ac.createStereoPanner();
    p.pan.value = clamp(x, -1, 1);
    p.connect(to);
    this.nodes.push(p);
    return p;
  }

  private track(s: AudioScheduledSourceNode, t0: number, t1: number): void {
    s.start(t0);
    s.stop(t1);
    this.srcs.push(s);
    this.nodes.push(s);
    if (t1 >= this.end || !this.lastSrc) {
      this.end = Math.max(this.end, t1);
      this.lastSrc = s;
    }
  }

  osc(type: OscillatorType, freq: number, t0: number, t1: number, to: Dest): OscillatorNode {
    const o = this.ac.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    link(o, to);
    this.track(o, t0, t1);
    return o;
  }

  noise(color: NoiseColor, t0: number, t1: number, to: AudioNode, rate = 1, rnd: () => number = Math.random): AudioBufferSourceNode {
    const s = this.ac.createBufferSource();
    s.buffer = noiseBuffers(this.ac)[color];
    s.loop = true;
    s.playbackRate.value = rate;
    s.connect(to);
    const off = rnd() * 1.5;
    s.start(t0, off);
    s.stop(t1);
    this.srcs.push(s);
    this.nodes.push(s);
    if (t1 >= this.end || !this.lastSrc) {
      this.end = Math.max(this.end, t1);
      this.lastSrc = s;
    }
    return s;
  }

  /** Call once after building: disconnects everything when the last source ends. */
  done(): void {
    const last = this.lastSrc;
    if (!last) {
      this.dispose();
      return;
    }
    last.onended = () => this.dispose();
  }

  /** Fade out quickly and stop at `at` (+40 ms). Used for voice stealing. */
  kill(at: number): void {
    if (this.disposed) return;
    const g = this.out.gain;
    try {
      g.cancelScheduledValues(at);
      g.setValueAtTime(g.value, at);
      g.linearRampToValueAtTime(0, at + 0.035);
      for (const s of this.srcs) s.stop(at + 0.04);
      this.end = Math.min(this.end, at + 0.04);
    } catch {
      this.dispose();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const n of this.nodes) {
      try {
        n.disconnect();
      } catch {
        /* already disconnected */
      }
    }
    this.nodes.length = 0;
    this.srcs.length = 0;
    this.lastSrc = null;
    if (this.onDispose) this.onDispose();
  }

  get isDisposed(): boolean {
    return this.disposed;
  }
}

// ---------------------------------------------------------------------------
// Reusable instrument voices. Each adds nodes to a Voice; `to` defaults to v.out.

/** Plain oscillator with a percussive envelope and optional exponential glide. */
export function tone(
  v: Voice, type: OscillatorType, f0: number, f1: number | null,
  t: number, a: number, d: number, peak: number, to: AudioNode = v.out, glideDur?: number,
): OscillatorNode {
  const g = v.gain(0, to);
  perc(g.gain, t, peak, a, d);
  const o = v.osc(type, f0, t, t + a + d + 0.02, g);
  if (f1 !== null) glide(o.frequency, t, f0, f1, glideDur ?? a + d);
  return o;
}

/** Filtered noise burst. The filter cutoff glides from fFrom to fTo over the sound. */
export function noiseHit(
  v: Voice, color: NoiseColor, ftype: BiquadFilterType, fFrom: number, fTo: number, q: number,
  t: number, a: number, d: number, peak: number, to: AudioNode = v.out, rnd: () => number = Math.random,
): BiquadFilterNode {
  const g = v.gain(0, to);
  perc(g.gain, t, peak, a, d);
  const f = v.filter(ftype, fFrom, q, g);
  if (fTo !== fFrom) glide(f.frequency, t, fFrom, fTo, a + d);
  v.noise(color, t, t + a + d + 0.02, f, 1, rnd);
  return f;
}

/** Bell-like partial sets: [frequency ratio, relative amplitude, relative decay]. */
export type Partials = ReadonlyArray<readonly [number, number, number]>;
/** Cold church-ish bell (inharmonic minor-third hum/tierce series). */
export const BELL: Partials = [[0.5, 0.35, 1.3], [1, 1, 1], [1.19, 0.4, 0.8], [1.5, 0.3, 0.6], [2.0, 0.35, 0.5], [2.74, 0.25, 0.35], [4.07, 0.12, 0.2]];
/** Warm celesta / glockenspiel. */
export const CELESTA: Partials = [[1, 1, 1], [3.0, 0.18, 0.25], [4.16, 0.12, 0.15]];
/** Music-box tine: bright, quick, a little metallic. */
export const MUSICBOX: Partials = [[1, 1, 1], [2.0, 0.22, 0.45], [5.4, 0.1, 0.12]];

/** Additive bell: one sine per partial, each with its own decay. */
export function bell(v: Voice, f: number, t: number, dur: number, peak: number, partials: Partials = BELL, to: AudioNode = v.out): void {
  const sum = partials.reduce((s, p) => s + p[1], 0);
  for (const [r, amp, dec] of partials) {
    const freq = f * r;
    if (freq > 9000) continue; // nothing useful (or pleasant) up there on a phone
    const g = v.gain(0, to);
    perc(g.gain, t, (peak * amp) / sum, 0.003, dur * dec);
    v.osc('sine', freq, t, t + dur * dec + 0.03, g);
  }
}

/** Two-operator FM bell: cheap (2 oscillators) so music can use it freely. */
export function fmBell(v: Voice, f: number, t: number, dur: number, peak: number, ratio = 3.5, index = 1.6, to: AudioNode = v.out): void {
  const g = v.gain(0, to);
  perc(g.gain, t, peak, 0.004, dur);
  const car = v.osc('sine', f, t, t + dur + 0.03, g);
  const mg = v.gain(0, car.frequency);
  // Modulation index decays faster than the note: bright strike, pure tail.
  perc(mg.gain, t, f * index, 0.002, dur * 0.35);
  v.osc('sine', f * ratio, t, t + dur + 0.03, mg);
}

/** Plucked string: bright saw/triangle with a closing lowpass, plus a tiny noise pick. */
export function pluck(v: Voice, f: number, t: number, dur: number, peak: number, bright = 1, to: AudioNode = v.out, type: OscillatorType = 'sawtooth'): void {
  const g = v.gain(0, to);
  perc(g.gain, t, peak, 0.003, dur);
  const lp = v.filter('lowpass', Math.min(12000, f * 6 * bright), 1.5, g);
  glide(lp.frequency, t, Math.min(12000, f * 7 * bright), Math.max(f * 1.2, 180), dur * 0.6);
  v.osc(type, f, t, t + dur + 0.03, lp);
}

/** Soft pad note: two detuned saws through a lowpass, slow swell. */
export function padNote(v: Voice, f: number, t: number, a: number, hold: number, r: number, peak: number, cutoff = 1400, to: AudioNode = v.out): void {
  const g = v.gain(0, to);
  swell(g.gain, t, peak, a, hold, r);
  const lp = v.filter('lowpass', cutoff, 0.6, g);
  const t1 = t + a + hold + r + 0.03;
  const o1 = v.osc('sawtooth', f, t, t1, lp);
  const o2 = v.osc('sawtooth', f, t, t1, lp);
  o1.detune.value = -7;
  o2.detune.value = 7;
}

/** Choir-like "aah/ooh": detuned saws through two vowel formants with vibrato. */
export function choirNote(v: Voice, f: number, t: number, a: number, hold: number, r: number, peak: number, vowel: 'ah' | 'oo' = 'ah', to: AudioNode = v.out, bend = 1): void {
  const g = v.gain(0, to);
  swell(g.gain, t, peak, a, hold, r);
  const [f1, f2] = vowel === 'ah' ? [750, 1150] : [350, 850];
  const b1 = v.filter('bandpass', f1, 5, g);
  const b2 = v.filter('bandpass', f2, 7, v.gain(0.6, g));
  // Narrow formant filters drop a lot of level; the mix gain compensates.
  const mix = v.add(v.ac.createGain());
  mix.gain.value = 2.2;
  mix.connect(b1);
  mix.connect(b2);
  const t1 = t + a + hold + r + 0.03;
  const vib = v.add(v.ac.createGain());
  vib.gain.value = f * 0.006;
  v.osc('sine', 5.2, t, t1, vib);
  for (const det of [-9, 0, 9]) {
    const o = v.osc('sawtooth', f, t, t1, mix);
    o.detune.value = det;
    vib.connect(o.frequency);
    if (bend !== 1) glide(o.frequency, t, f, f * bend, a + hold + r);
  }
}

/** Soft kick: sine drop with a triangle overtone so a phone speaker still hears it. */
export function kick(v: Voice, t: number, peak: number, to: AudioNode = v.out): void {
  tone(v, 'sine', 160, 48, t, 0.002, 0.32, peak, to, 0.12);
  tone(v, 'triangle', 320, 110, t, 0.001, 0.07, peak * 0.4, to, 0.05);
}

/** Brushy snare: band-passed noise plus a short body tone. */
export function brush(v: Voice, t: number, peak: number, to: AudioNode = v.out, rnd: () => number = Math.random): void {
  noiseHit(v, 'white', 'bandpass', 2400, 1500, 0.8, t, 0.004, 0.16, peak, to, rnd);
  tone(v, 'triangle', 210, 170, t, 0.002, 0.07, peak * 0.35, to);
}

/** Soft hat: short high band of noise (kept below the piercing range). */
export function hat(v: Voice, t: number, peak: number, d = 0.045, to: AudioNode = v.out, rnd: () => number = Math.random): void {
  noiseHit(v, 'white', 'bandpass', 6500, 6000, 1.2, t, 0.001, d, peak, to, rnd);
}

// ---------------------------------------------------------------------------
// Master chain shared by the engine and the offline checker.

/** Stereo impulse: decaying noise that darkens over time (cheap plate/hall). */
export function makeImpulse(ac: BaseAudioContext, seconds: number, rnd: () => number): AudioBuffer {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const x = i / len;
      // One-pole lowpass whose coefficient falls with time: highs die first.
      const k = 0.85 - 0.75 * x;
      lp += k * ((rnd() * 2 - 1) - lp);
      d[i] = lp * Math.pow(1 - x, 2.6) * (i < 40 ? i / 40 : 1);
    }
  }
  return buf;
}

export interface MixChain {
  /** Music enters here (its gain is the music volume). */
  music: GainNode;
  /** Effects enter here (its gain is the effects volume). */
  sfx: GainNode;
  /** Reverb send for single voices that want extra space (boss, bells). */
  reverb: GainNode;
  nodes: AudioNode[];
}

/** Soft clipper curve: linear up to 0.8, then smoothly saturates to < 0.99. */
function softClipCurve(): Float32Array<ArrayBuffer> {
  const n = 2049;
  const c = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const ax = Math.abs(x);
    const y = ax <= 0.8 ? ax : 0.8 + 0.185 * Math.tanh((ax - 0.8) / 0.185);
    c[i] = Math.sign(x) * y;
  }
  return c;
}

/**
 * music ─┬───────────────┐
 *        └─ rev send ──┐ │
 * sfx ───┬─────────────┼─┤
 *        └─ rev send ──┤ │
 *                  convolver → mix → highpass → shelf → compressor → limiter → soft clip → out
 */
export function createMixChain(ac: BaseAudioContext, dest: AudioNode, musicLevel: number, sfxLevel: number): MixChain {
  const nodes: AudioNode[] = [];
  const add = <T extends AudioNode>(n: T): T => {
    nodes.push(n);
    return n;
  };
  const mix = add(ac.createGain());
  mix.gain.value = 0.9;
  const hp = add(ac.createBiquadFilter());
  hp.type = 'highpass';
  hp.frequency.value = 45;
  hp.Q.value = 0.7;
  const shelf = add(ac.createBiquadFilter());
  shelf.type = 'highshelf';
  shelf.frequency.value = 6500;
  shelf.gain.value = -4; // tame anything piercing on a tiny speaker
  const comp = add(ac.createDynamicsCompressor());
  comp.threshold.value = -16;
  comp.knee.value = 10;
  comp.ratio.value = 3.5;
  comp.attack.value = 0.004;
  comp.release.value = 0.2;
  const lim = add(ac.createDynamicsCompressor());
  lim.threshold.value = -3;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.001;
  lim.release.value = 0.08;
  const clip = add(ac.createWaveShaper());
  clip.curve = softClipCurve();
  const out = add(ac.createGain());
  out.gain.value = 0.95;
  mix.connect(hp);
  hp.connect(shelf);
  shelf.connect(comp);
  comp.connect(lim);
  lim.connect(clip);
  clip.connect(out);
  out.connect(dest);

  const conv = add(ac.createConvolver());
  conv.normalize = true;
  conv.buffer = makeImpulse(ac, 1.9, makeRng(0xbe11));
  const revOut = add(ac.createGain());
  revOut.gain.value = 0.9;
  conv.connect(revOut);
  revOut.connect(mix);
  const reverb = add(ac.createGain());
  reverb.gain.value = 1;
  reverb.connect(conv);

  const music = add(ac.createGain());
  music.gain.value = musicLevel;
  music.connect(mix);
  const mSend = add(ac.createGain());
  mSend.gain.value = 0.32;
  music.connect(mSend);
  mSend.connect(conv);

  const sfx = add(ac.createGain());
  sfx.gain.value = sfxLevel;
  sfx.connect(mix);
  const sSend = add(ac.createGain());
  sSend.gain.value = 0.1;
  sfx.connect(sSend);
  sSend.connect(conv);

  return { music, sfx, reverb, nodes };
}

// Page side of canticle-audio.mjs: renders level 7's sounds offline and measures them.
import '../../src/modes'; // first: the simulation and the modes import each other
import { CANTICLE_AUDIO, CANTICLE_SFX } from '../../src/modes/bossrush/levels/l07_canticle/audio';
import { VOICES } from '../../src/modes/bossrush/levels/l07_canticle/data';
import { Voice, createMixChain, makeRng, mtof } from '../../src/audio/synth';

const SR = 44100;
const goertzel = (d: Float32Array, f: number, a: number, b: number): number => {
  const w = (2 * Math.PI * f) / SR;
  let s1 = 0;
  let s2 = 0;
  for (let i = a; i < b; i++) {
    const s0 = d[i] + 2 * Math.cos(w) * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  return Math.sqrt(s1 * s1 + s2 * s2 - 2 * Math.cos(w) * s1 * s2) / (b - a);
};
const measure = (d: Float32Array) => {
  let peak = 0;
  let sum = 0;
  let end = 0;
  for (let i = 0; i < d.length; i++) {
    const x = Math.abs(d[i]);
    if (!(x <= 1e6)) return { peak: NaN, rms: NaN, dur: NaN };
    peak = Math.max(peak, x);
    sum += x * x;
    if (x > 0.001) end = i;
  }
  return { peak, rms: Math.sqrt(sum / Math.max(1, end)), dur: end / SR };
};
const NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

async function fx(name: string, pitch: number): Promise<Float32Array> {
  const [recipe, spec] = CANTICLE_SFX[name];
  const ac = new OfflineAudioContext(1, Math.ceil((spec.len + 0.6) * SR), SR);
  const v = new Voice(ac, ac.destination, 0.005, spec.gain);
  recipe(v, { p: pitch, rnd: makeRng(5), step: 0 });
  v.done();
  return (await ac.startRendering()).getChannelData(0);
}

(window as any).__canticle = {
  async effects() {
    const out: unknown[] = [];
    for (const n of Object.keys(CANTICLE_SFX)) out.push({ name: n.slice(12), len: CANTICLE_SFX[n][1].len, ...measure(await fx(n, 1)) });
    return out;
  },
  /** For each voice: which note of C3..B5 is the strongest in the sung and in the erupting sound. */
  async voices() {
    const out: unknown[] = [];
    for (const v of VOICES) {
      const row: Record<string, unknown> = { voice: v.name, want: v.midi };
      for (const n of ['sing', 'erupt']) {
        const d = await fx('br_canticle_' + n, Math.pow(2, (v.midi - 60) / 12));
        let best = 0;
        let at = 0;
        for (let m = 48; m < 84; m++) {
          const g = goertzel(d, mtof(m), 3000, 15000);
          if (g > best) {
            best = g;
            at = m;
          }
        }
        row[n] = at;
      }
      out.push(row);
    }
    return out;
  },
  /** The song at an intensity: level, and the share of tonal energy on each pitch class (C3..B6). */
  async music(inten: number) {
    const secs = 24;
    const ac = new OfflineAudioContext(2, secs * SR, SR);
    const mix = createMixChain(ac, ac.destination, 0.35, 0.8);
    const song = CANTICLE_AUDIO.songs.br_canticle(3);
    const sd = 60 / song.bpm(inten) / song.spb;
    const rng = makeRng(9);
    for (let s = 0; s * sd < secs - 0.1; s++) song.play({ ac, out: mix.music, t: 0.05 + s * sd, sd, step: s, inten, rng });
    const d = (await ac.startRendering()).getChannelData(0);
    const pc = new Array(12).fill(0);
    let mid = 0;
    let all = 0;
    for (let m = 36; m < 96; m++) {
      let e = 0;
      for (let k = 1; k < 23; k++) e += goertzel(d, mtof(m), k * SR, k * SR + 22050) ** 2;
      pc[m % 12] += e;
      all += e;
      if (m >= 60 && m <= 72) mid += e;
    }
    const tot = pc.reduce((a, b) => a + b, 0);
    return { ...measure(d), pcs: pc.map((x, i) => `${NOTE[i]} ${((100 * x) / tot).toFixed(1)}%`).join('  '), octaveOfVoices: ((100 * mid) / all).toFixed(1) + '%' };
  },
};

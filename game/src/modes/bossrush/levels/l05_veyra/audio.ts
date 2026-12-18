/**
 * Level 5 sound: glass and silver. Effects are 'br_veyra_*'; the fight music
 * 'br_veyra' is a glassy waltz in E harmonic minor: celesta-like FM bells on
 * the tune, a pizzicato bass on the downbeat, two glass chinks on beats two
 * and three, a soft string pad, and a music-box counter-line that joins as
 * the fight heats up.
 */
import { note, type Song } from '../../../../audio/music';
import type { Recipe, SfxCtx, SfxSpec } from '../../../../audio/sfx';
import {
  CELESTA, MUSICBOX, bell, choirNote, clamp, fmBell, glide, makeRng, mtof, noiseHit, padNote, pluck, tone, type Voice,
} from '../../../../audio/synth';
import type { LevelAudio } from '../../contract';
import { HZ } from './logic';

/** Scattered glass pings with an inharmonic partial. */
function pings(v: Voice, t: number, n: number, spread: number, peak: number, k: SfxCtx, lo = 1800, hi = 4200): void {
  for (let i = 0; i < n; i++) {
    const tt = t + Math.pow(k.rnd(), 1.5) * spread;
    const f = (lo + k.rnd() * (hi - lo)) * k.p;
    const d = 0.06 + k.rnd() * 0.16;
    tone(v, 'sine', f, null, tt, 0.001, d, peak * (0.5 + 0.5 * k.rnd()));
    tone(v, 'sine', f * 1.47, null, tt, 0.001, d * 0.5, peak * 0.25);
  }
}

/** The crack of a pane: a bright transient and splinters. */
function crackHit(v: Voice, t: number, peak: number, k: SfxCtx): void {
  noiseHit(v, 'white', 'highpass', 3000 * k.p, 2000 * k.p, 0.7, t, 0.0008, 0.06, peak, v.out, k.rnd);
  noiseHit(v, 'white', 'bandpass', 4200 * k.p, 2600 * k.p, 2, t + 0.01, 0.001, 0.14, peak * 0.5, v.out, k.rnd);
  pings(v, t + 0.005, 7, 0.22, peak * 0.4, k);
}

const R: Record<string, Recipe> = {
  br_veyra_throw: (v, k) => {
    // a sliver of glass leaves her hand
    noiseHit(v, 'white', 'bandpass', 2400 * k.p, 6000 * k.p, 3, v.t, 0.04, 0.16, 0.45, v.out, k.rnd);
    fmBell(v, 2093 * k.p, v.t + 0.02, 0.25, 0.3, 2.76, 1.2);
  },
  br_veyra_shard: (v, k) => {
    noiseHit(v, 'white', 'highpass', 5000 * k.p, 3000 * k.p, 1, v.t, 0.001, 0.05, 0.25, v.out, k.rnd);
    pings(v, v.t, 3, 0.06, 0.18, k, 2600, 5000);
  },
  br_veyra_blink: (v, k) => {
    tone(v, 'sine', 1200 * k.p, 2600 * k.p, v.t, 0.01, 0.18, 0.4);
    tone(v, 'triangle', 1800 * k.p, 3900 * k.p, v.t + 0.03, 0.01, 0.14, 0.15);
    noiseHit(v, 'pink', 'bandpass', 5000, 9000, 2, v.t, 0.05, 0.15, 0.06, v.out, k.rnd);
  },
  br_veyra_shuffle: (v, k) => {
    // glissandi crossing each other: the images change places
    for (let i = 0; i < 4; i++) {
      const up = i % 2 === 0;
      const f0 = (up ? 900 : 2600) * k.p * (1 + i * 0.07);
      const f1 = (up ? 2600 : 900) * k.p * (1 + i * 0.07);
      tone(v, 'sine', f0, f1, v.t + i * 0.06, 0.02, 0.42, 0.2);
    }
    [1568, 1976, 2349, 2637].forEach((f, i) => bell(v, f * k.p, v.t + 0.48 + i * 0.03, 0.4, 0.1, CELESTA));
  },
  br_veyra_prism_charge: (v, k) => {
    // light gathering in the hand-mirror: a rising shimmer with tremolo
    const g = v.gain(0);
    g.gain.setValueAtTime(0.0001, v.t);
    g.gain.linearRampToValueAtTime(0.09, v.t + 1.1);
    g.gain.linearRampToValueAtTime(0.0001, v.t + 1.2);
    const trem = v.gain(0.035, g.gain);
    v.osc('sine', 9, v.t, v.t + 1.22, trem);
    const o = v.osc('triangle', 660 * k.p, v.t, v.t + 1.22, g);
    glide(o.frequency, v.t, 660 * k.p, 1980 * k.p, 1.15);
    const o2 = v.osc('sine', 990 * k.p, v.t, v.t + 1.22, g);
    glide(o2.frequency, v.t, 990 * k.p, 2970 * k.p, 1.15);
    noiseHit(v, 'pink', 'bandpass', 2000, 8000, 4, v.t, 1.0, 0.15, 0.05, v.out, k.rnd);
  },
  br_veyra_prism_fire: (v, k) => {
    const bp = v.filter('bandpass', 1800 * k.p, 2);
    const g = v.gain(0, bp);
    g.gain.setValueAtTime(0.4, v.t);
    g.gain.exponentialRampToValueAtTime(0.001, v.t + 0.45);
    v.osc('sawtooth', 220 * k.p, v.t, v.t + 0.46, g);
    v.osc('sawtooth', 331 * k.p, v.t, v.t + 0.46, g);
    noiseHit(v, 'white', 'highpass', 2500, 1200, 0.8, v.t, 0.002, 0.3, 0.3, v.out, k.rnd);
    bell(v, 1318 * k.p, v.t, 0.6, 0.18, CELESTA);
    bell(v, 1976 * k.p, v.t + 0.04, 0.5, 0.12, CELESTA);
  },
  br_veyra_crack: (v, k) => {
    // a reflection cracks and falls apart
    crackHit(v, v.t, 0.5, k);
    tone(v, 'sine', 1760 * k.p, 880 * k.p, v.t + 0.02, 0.005, 0.3, 0.1);
  },
  br_veyra_rain: (v, k) => {
    // panes whistle down from the dark
    tone(v, 'sine', 3200 * k.p, 900 * k.p, v.t, 0.05, 1.0, 0.22);
    tone(v, 'sine', 2700 * k.p, 760 * k.p, v.t + 0.12, 0.05, 0.9, 0.17);
  },
  br_veyra_smash: (v, k) => {
    crackHit(v, v.t, 0.55, k);
    noiseHit(v, 'pink', 'lowpass', 900, 300, 0.7, v.t, 0.002, 0.2, 0.3, v.out, k.rnd);
  },
  br_veyra_kaleido: (v, k) => {
    // a turning music box
    [0, 3, 7, 12, 15, 19, 24].forEach((s, i) => bell(v, mtof(76 + s) * k.p, v.t + i * 0.07, 0.5, 0.25, MUSICBOX));
  },
  br_veyra_entrance: (v, k) => {
    // she steps out of the glass: a harp-like run and a swell
    [64, 67, 71, 74, 76, 79, 83, 86, 88].forEach((m, i) => fmBell(v, mtof(m) * k.p, v.t + i * 0.09, 0.9, 0.12, 3, 0.9));
    choirNote(v, mtof(52) * k.p, v.t + 0.2, 0.8, 1.2, 1.0, 0.16, 'oo');
    choirNote(v, mtof(59) * k.p, v.t + 0.3, 0.8, 1.1, 1.0, 0.12, 'oo');
    noiseHit(v, 'pink', 'bandpass', 3000, 9000, 2, v.t, 1.2, 0.8, 0.05, v.out, k.rnd);
  },
  br_veyra_phase: (v, k) => {
    [76, 79, 83, 88].forEach((m) => bell(v, mtof(m) * k.p, v.t, 1.4, 0.12, CELESTA));
    choirNote(v, mtof(64) * k.p, v.t, 0.4, 0.8, 0.9, 0.16, 'ah');
    crackHit(v, v.t + 0.05, 0.25, k);
  },
  br_veyra_defeat: (v, k) => {
    // every pane breaks; the light falls away in a cascade
    crackHit(v, v.t, 0.7, k);
    crackHit(v, v.t + 0.18, 0.5, k);
    pings(v, v.t + 0.1, 24, 1.4, 0.2, k, 1500, 5200);
    [88, 86, 83, 81, 79, 76, 74, 71, 67, 64].forEach((m, i) => bell(v, mtof(m) * k.p, v.t + 0.3 + i * 0.12, 1.0, 0.12, CELESTA));
    choirNote(v, mtof(52) * k.p, v.t + 0.3, 0.6, 1.4, 1.2, 0.18, 'oo');
    choirNote(v, mtof(59) * k.p, v.t + 0.4, 0.6, 1.3, 1.2, 0.13, 'oo');
  },
};

const S = (gap: number, max: number, len: number, gain: number, jitter: number, prio: number): SfxSpec => ({ gap, max, len, gain, jitter, prio });
const SP: Record<string, SfxSpec> = {
  br_veyra_throw: S(80, 3, 0.3, 0.55, 80, 1),
  br_veyra_shard: S(40, 4, 0.3, 0.5, 120, 1),
  br_veyra_blink: S(150, 1, 0.3, 0.5, 40, 1),
  br_veyra_shuffle: S(400, 1, 0.95, 0.7, 0, 2),
  br_veyra_prism_charge: S(500, 1, 1.25, 0.75, 0, 3),
  br_veyra_prism_fire: S(300, 1, 0.65, 0.85, 0, 3),
  br_veyra_crack: S(100, 2, 0.45, 0.75, 60, 2),
  br_veyra_rain: S(400, 1, 1.25, 0.6, 30, 2),
  br_veyra_smash: S(60, 3, 0.45, 0.7, 80, 2),
  br_veyra_kaleido: S(800, 1, 1.0, 0.6, 0, 2),
  br_veyra_entrance: S(2000, 1, 3.0, 0.85, 0, 4),
  br_veyra_phase: S(2000, 1, 2.2, 0.85, 0, 4),
  br_veyra_defeat: S(3000, 1, 3.0, 0.95, 0, 5),
};

export const VEYRA_SFX: Record<string, [Recipe, SfxSpec]> = Object.fromEntries(Object.keys(R).map((n) => [n, [R[n], SP[n]] as [Recipe, SfxSpec]]));

// ------------------------------------------------------------------ music

type Chord = readonly [number, 'M' | 'm' | 'd'];
const pcs = ([r, q]: Chord): number[] => [r, (r + (q === 'M' ? 4 : 3)) % 12, (r + (q === 'd' ? 6 : 7)) % 12];
const voicing = (ch: Chord, lo: number): number[] => pcs(ch).map((pc) => lo + ((pc - lo) % 12 + 12) % 12).sort((a, b) => a - b);
const rootIn = (ch: Chord, lo: number): number => lo + ((ch[0] - lo) % 12 + 12) % 12;

const Em: Chord = [4, 'm'], B: Chord = [11, 'M'], Am: Chord = [9, 'm'], C: Chord = [0, 'M'], G: Chord = [7, 'M'], D: Chord = [2, 'M'], Fs: Chord = [6, 'd'];
/** 16 bars of 3/4. */
const CHORDS: Chord[] = [Em, B, Em, Am, C, G, Fs, B, Em, B, Em, D, G, C, Am, B];
/** Melody: [eighth (0..5), length in eighths, MIDI]; two versions of each 8-bar half. */
type Bar = ReadonlyArray<readonly [number, number, number]>;
const MEL: [Bar[], Bar[]][] = [
  [
    [
      [[0, 3, 71], [3, 1, 72], [4, 2, 71]], [[0, 2, 75], [2, 2, 78], [4, 2, 75]],
      [[0, 4, 76], [4, 2, 79]], [[0, 2, 81], [2, 2, 79], [4, 2, 76]],
      [[0, 3, 79], [3, 1, 81], [4, 2, 79]], [[0, 2, 74], [2, 2, 71], [4, 2, 74]],
      [[0, 2, 72], [2, 2, 75], [4, 2, 78]], [[0, 6, 75]],
    ],
    [
      [[0, 1, 71], [1, 1, 76], [2, 2, 79], [4, 2, 83]], [[0, 3, 81], [3, 1, 78], [4, 2, 75]],
      [[0, 2, 76], [2, 2, 71], [4, 2, 67]], [[0, 2, 69], [2, 2, 72], [4, 2, 76]],
      [[0, 2, 79], [2, 2, 76], [4, 2, 72]], [[0, 3, 74], [3, 1, 79], [4, 2, 83]],
      [[0, 2, 81], [2, 2, 78], [4, 2, 75]], [[0, 4, 71], [4, 2, 75]],
    ],
  ],
  [
    [
      [[0, 3, 76], [3, 1, 75], [4, 2, 76]], [[0, 2, 78], [2, 2, 75], [4, 2, 71]],
      [[0, 4, 79], [4, 2, 76]], [[0, 2, 78], [2, 2, 74], [4, 2, 69]],
      [[0, 3, 71], [3, 1, 74], [4, 2, 79]], [[0, 2, 76], [2, 2, 72], [4, 2, 67]],
      [[0, 2, 69], [2, 2, 72], [4, 2, 76]], [[0, 2, 75], [2, 2, 71], [4, 2, 66]],
    ],
    [
      [[0, 2, 83], [2, 2, 79], [4, 2, 76]], [[0, 2, 78], [2, 2, 83], [4, 2, 87]],
      [[0, 4, 88], [4, 2, 83]], [[0, 2, 81], [2, 2, 78], [4, 2, 74]],
      [[0, 3, 79], [3, 1, 83], [4, 2, 86]], [[0, 2, 84], [2, 2, 79], [4, 2, 76]],
      [[0, 2, 81], [2, 2, 76], [4, 2, 72]], [[0, 3, 75], [3, 3, 71]],
    ],
  ],
];

function makeWaltz(seed: number): Song {
  let planLoop = -1;
  let plan = [0, 0];
  return {
    spb: 2,
    fadeIn: 1.2,
    bpm: (i) => 138 + 18 * i,
    play(c) {
      const BAR = 6;
      const bars = CHORDS.length;
      const loop = Math.floor(c.step / (BAR * bars));
      if (loop !== planLoop) {
        planLoop = loop;
        const r = makeRng(seed + loop * 7919);
        plan = [loop === 0 ? 0 : r() < 0.5 ? 0 : 1, r() < 0.5 ? 0 : 1];
      }
      const bar = Math.floor(c.step / BAR) % bars;
      const pos = c.step % BAR;
      const ch = CHORDS[bar];
      const i = c.inten;
      const { t, sd } = c;
      const barLen = sd * BAR;

      // pad: a breath of strings under every bar
      if (pos === 0) {
        for (const m of voicing(ch, 55)) note(c, t, (v) => padNote(v, mtof(m), t, barLen * 0.3, barLen * 0.5, barLen * 0.5, 0.035 + 0.02 * i, 1100 + 700 * i));
        // pizzicato bass on the downbeat
        note(c, t, (v) => pluck(v, mtof(rootIn(ch, 40)), t, 0.5, 0.3, 0.8, v.out, 'triangle'));
      }
      // beats two and three: two glass chinks of the chord
      if (pos === 2 || pos === 4) {
        const vs = voicing(ch, 67);
        note(c, t, (v) => {
          for (const m of vs) fmBell(v, mtof(m), t, 0.35, 0.045 + 0.02 * i, 3.5, 0.9);
        });
      }
      // a fifth on beat two from the bass when the fight is hot
      if (pos === 2 && i > 0.4) note(c, t, (v) => pluck(v, mtof(rootIn(ch, 40) + 7), t, 0.35, 0.16, 0.7, v.out, 'triangle'));
      // the tune: celesta-like FM bells
      const half = bar >> 3;
      const mel = MEL[half][plan[half]][bar & 7];
      for (const [p, len, m] of mel) {
        if (p * 1 !== pos) continue;
        const dur = len * sd * 1.1 + 0.2;
        note(c, t, (v) => {
          fmBell(v, mtof(m), t, dur, 0.13, 3, 1.1);
          bell(v, mtof(m + 12), t, dur * 0.6, 0.035, CELESTA);
        });
      }
      // music-box counter-line (arpeggio up the chord) as she gets serious
      if (i > 0.25) {
        const vs = voicing(ch, 79);
        const arp = [vs[0], vs[1], vs[2], vs[0] + 12, vs[2], vs[1]];
        const m = arp[pos];
        note(c, t, (v) => bell(v, mtof(m), t, 0.3, 0.03 * clamp((i - 0.25) * 2, 0, 1), MUSICBOX));
      }
    },
  };
}

export const VEYRA_AUDIO: LevelAudio = {
  sfx: VEYRA_SFX,
  songs: { br_veyra: makeWaltz },
  music: 'br_veyra',
  event(ev, _sim, play) {
    if (ev.t === 'm') {
      if (!ev.k.startsWith('v5_')) return false;
      const map: Record<string, string> = {
        v5_throw: 'br_veyra_throw',
        v5_blink: 'br_veyra_blink',
        v5_shuffle: 'br_veyra_shuffle',
        v5_prismCharge: 'br_veyra_prism_charge',
        v5_prismFire: 'br_veyra_prism_fire',
        v5_crack: 'br_veyra_crack',
        v5_rain: 'br_veyra_rain',
        v5_kaleido: 'br_veyra_kaleido',
        v5_entrance: 'br_veyra_entrance',
        v5_phase: 'br_veyra_phase',
        v5_defeat: 'br_veyra_defeat',
      };
      const name = map[ev.k];
      if (name) play(name, { pan: clamp(ev.x / 400, -1, 1) * 0.6 });
      return true;
    }
    if (ev.t === 'hazardHit') {
      if (ev.kind === HZ.shard || ev.kind === HZ.kaleido) {
        play('br_veyra_shard', { gain: 0.7 });
        return true;
      }
      if (ev.kind === HZ.rain) {
        play('br_veyra_smash');
        return true;
      }
      if (ev.kind === HZ.prism || ev.kind === HZ.prismBounce) return true;
      return false;
    }
    if (ev.t === 'death' && (ev.kind === 'veyra_mirror' || ev.kind === 'veyra')) return true;
    return false;
  },
};

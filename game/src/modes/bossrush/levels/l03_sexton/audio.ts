// Level 3 audio: the Belled Yard. Bronze hand-bells, a passing-bell, wet soil
// and iron, and 'br_sexton', a funeral march in D minor (4/4, 60-68 BPM) led
// by hand-bells over a muffled drum and an organ pad, with a passing-bell on
// the downbeat that tolls on every half-bar once the yard wakes.
import { S, type Recipe, type SfxSpec } from '../../../../audio/sfx';
import { note, type Song, type StepCtx } from '../../../../audio/music';
import { BELL, Voice, bell, choirNote, clamp, fmBell, mtof, noiseHit, padNote, tone } from '../../../../audio/synth';
import type { LevelAudio } from '../../contract';
import { HZ } from './sim';

// ------------------------------------------------------------------ helpers

/** A struck bronze bell (BELL partials) with a tiny clapper tick. */
function bronze(v: Voice, f: number, t: number, dur: number, peak: number, rnd: () => number): void {
  bell(v, f, t, dur, peak);
  noiseHit(v, 'white', 'bandpass', Math.min(6000, f * 5), Math.min(5000, f * 4), 3, t, 0.0005, 0.01, peak * 0.25, v.out, rnd);
}

/** Soil: a low brown-noise thump. */
function soil(v: Voice, t: number, peak: number, rnd: () => number, f = 300): void {
  noiseHit(v, 'brown', 'lowpass', f * 2, f * 0.6, 0.7, t, 0.004, 0.18, peak, v.out, rnd);
  tone(v, 'sine', 90, 50, t, 0.004, 0.16, peak * 0.5);
}

/** Iron spade on grit. */
function scrape(v: Voice, t: number, d: number, peak: number, rnd: () => number): void {
  noiseHit(v, 'white', 'bandpass', 2600, 1400, 2.5, t, 0.03, d, peak, v.out, rnd);
  noiseHit(v, 'pink', 'bandpass', 700, 500, 1.5, t, 0.02, d * 0.8, peak * 0.6, v.out, rnd);
}

// ------------------------------------------------------------------ effects

const sow: Recipe = (v, k) => {
  const t = v.t;
  // a flick of the wrist, a bell's clink in the air, then it bites the soil
  noiseHit(v, 'pink', 'bandpass', 900, 2200, 1.2, t, 0.02, 0.12, 0.25, v.out, k.rnd);
  fmBell(v, 1480 * k.p, t + 0.03, 0.25, 0.08, 3.5, 1.1);
  soil(v, t + 0.3, 0.45, k.rnd, 380);
  fmBell(v, 740 * k.p, t + 0.3, 0.2, 0.06, 2.7, 0.8);
};

const tick: Recipe = (v, k) => {
  const t = v.t;
  noiseHit(v, 'white', 'highpass', 5200, 5200, 1, t, 0.0005, 0.012, 0.35, v.out, k.rnd);
  tone(v, 'sine', 2400 * k.p, null, t, 0.001, 0.03, 0.12);
};

const ringS: Recipe = (v, k) => bronze(v, 880 * k.p, v.t, 1.1, 0.5, k.rnd);
const ringM: Recipe = (v, k) => bronze(v, 587 * k.p, v.t, 1.4, 0.55, k.rnd);
const ringL: Recipe = (v, k) => bronze(v, 392 * k.p, v.t, 1.8, 0.6, k.rnd);

const dud: Recipe = (v, k) => {
  // a bell rung under a rag: all thud, no bloom
  const t = v.t;
  noiseHit(v, 'brown', 'lowpass', 500, 200, 1, t, 0.002, 0.08, 0.35, v.out, k.rnd);
  tone(v, 'sine', 330 * k.p, 300 * k.p, t, 0.002, 0.12, 0.12);
};

const tollWind: Recipe = (v, k) => {
  // he lifts the bell: a breath of cold air rising
  noiseHit(v, 'pink', 'bandpass', 400, 1600, 2, v.t, 0.35, 0.3, 0.7, v.out, k.rnd);
};

const toll: Recipe = (v, k) => {
  const t = v.t;
  // the hand-bell, close and hard, and the passing-bell answering far below
  bronze(v, 659 * k.p, t, 1.6, 0.6, k.rnd);
  bronze(v, 662 * k.p, t + 0.18, 1.2, 0.35, k.rnd);
  bell(v, 110 * k.p, t + 0.02, 2.6, 0.55, BELL);
  tone(v, 'sine', 55, 52, t, 0.01, 1.2, 0.25);
};

const dig: Recipe = (v, k) => scrape(v, v.t, 0.22, 0.6, k.rnd);

const shovel: Recipe = (v, k) => {
  const t = v.t;
  scrape(v, t, 0.16, 0.6, k.rnd);
  noiseHit(v, 'pink', 'bandpass', 600, 1800, 1, t + 0.12, 0.05, 0.2, 0.2, v.out, k.rnd);
};

const land: Recipe = (v, k) => {
  const t = v.t;
  soil(v, t, 0.6, k.rnd, 260);
  for (let i = 0; i < 5; i++) noiseHit(v, 'white', 'bandpass', 1800 + k.rnd() * 1800, 1500, 3, t + 0.03 + k.rnd() * 0.18, 0.001, 0.02, 0.12, v.out, k.rnd);
};

const mound: Recipe = (v, k) => {
  const t = v.t;
  soil(v, t, 0.7, k.rnd, 200);
  tone(v, 'sine', 70, 38, t, 0.005, 0.35, 0.4);
  // bones rattling up through the soil
  for (let i = 0; i < 6; i++) {
    const tt = t + 0.04 + i * 0.03 + k.rnd() * 0.02;
    noiseHit(v, 'white', 'bandpass', 1100 + k.rnd() * 900, 900, 6, tt, 0.001, 0.025, 0.16, v.out, k.rnd);
  }
};

const riseWind: Recipe = (v, k) => {
  noiseHit(v, 'brown', 'lowpass', 220, 120, 0.8, v.t, 0.2, 0.3, 0.35, v.out, k.rnd);
};

const postLit: Recipe = (v, k) => {
  const t = v.t;
  // the flame leaps across: a quick flutter of air, then the old wick takes with a warm glass ring
  noiseHit(v, 'pink', 'bandpass', 500, 2400, 1.4, t, 0.03, 0.16, 0.4, v.out, k.rnd);
  noiseHit(v, 'pink', 'lowpass', 300, 1500, 0.8, t + 0.16, 0.02, 0.3, 0.4, v.out, k.rnd);
  fmBell(v, 523 * k.p, t + 0.17, 0.9, 0.13, 2, 0.6);
  fmBell(v, 784 * k.p, t + 0.23, 0.8, 0.1, 2, 0.6);
};

/** It has cooled: one small clink, an invitation. */
const postReady: Recipe = (v, k) => {
  fmBell(v, 784 * k.p, v.t, 0.4, 0.05, 2, 0.5);
};

const postOut: Recipe = (v, k) => {
  noiseHit(v, 'pink', 'bandpass', 1200, 300, 1, v.t, 0.01, 0.35, 0.2, v.out, k.rnd);
};

const hush: Recipe = (v, k) => {
  noiseHit(v, 'pink', 'lowpass', 900, 300, 0.7, v.t, 0.01, 0.15, 0.2, v.out, k.rnd);
};

const enter: Recipe = (v, k) => {
  const t = v.t;
  // timed to the climb: the soil jumps, a bell under the earth, two heaves over
  // the lip, his boots landing, and the hand-bell rung once at his full height
  for (const [at, p] of [[0.1, 0.3], [0.34, 0.35], [0.55, 0.6]]) soil(v, t + at, p, k.rnd, 240);
  bell(v, 98, t + 0.5, 3, 0.5, BELL);
  scrape(v, t + 0.62, 0.24, 0.2, k.rnd);
  scrape(v, t + 1.2, 0.3, 0.26, k.rnd);
  soil(v, t + 1.98, 0.8, k.rnd, 200);
  bronze(v, 587, t + 2.56, 1.7, 0.42, k.rnd);
  bronze(v, 591, t + 2.8, 1.4, 0.24, k.rnd);
};

const wake: Recipe = (v, k) => {
  const t = v.t;
  tone(v, 'sine', 48, 34, t, 0.05, 1.6, 0.5);
  noiseHit(v, 'brown', 'lowpass', 300, 120, 0.8, t, 0.2, 1.2, 0.45, v.out, k.rnd);
  bell(v, 73.4, t + 0.3, 3, 0.45, BELL);
};

const defeat: Recipe = (v, k) => {
  const t = v.t;
  // every bell in the yard, once, falling away; three pulls, and the earth closes over him
  const notes = [880, 784, 659, 587, 523, 440, 392, 293.7];
  notes.forEach((f, i) => bronze(v, f, t + 0.25 + i * 0.14, 1.6, 0.32, k.rnd));
  bell(v, 73.4, t + 0.1, 4, 0.6, BELL);
  for (const at of [0.5, 0.95, 1.42]) scrape(v, t + at, 0.2, 0.16, k.rnd);
  noiseHit(v, 'brown', 'lowpass', 260, 90, 0.8, t + 0.4, 0.5, 1.4, 0.4, v.out, k.rnd);
  soil(v, t + 1.8, 0.85, k.rnd, 180);
};

const SFX: Record<string, [Recipe, SfxSpec]> = {
  br_sexton_sow: [sow, S(60, 6, 0.7, 0.8)],
  br_sexton_tick: [tick, S(50, 4, 0.1, 0.6, 60)],
  br_sexton_ring_s: [ringS, S(40, 6, 1.4, 0.75, 25, 2)],
  br_sexton_ring_m: [ringM, S(40, 6, 1.6, 0.8, 25, 2)],
  br_sexton_ring_l: [ringL, S(40, 6, 2.0, 0.85, 25, 2)],
  br_sexton_dud: [dud, S(40, 4, 0.3, 0.7)],
  br_sexton_tollwind: [tollWind, S(200, 1, 0.8, 0.7)],
  br_sexton_toll: [toll, S(300, 2, 2.8, 1, 10, 3)],
  br_sexton_dig: [dig, S(100, 2, 0.4, 0.7)],
  br_sexton_shovel: [shovel, S(100, 3, 0.45, 0.8)],
  br_sexton_land: [land, S(60, 4, 0.4, 0.85)],
  br_sexton_mound: [mound, S(60, 4, 0.5, 0.9, 30, 2)],
  br_sexton_risewind: [riseWind, S(200, 1, 0.6, 0.7)],
  br_sexton_postlit: [postLit, S(200, 2, 1.1, 0.9, 10, 2)],
  br_sexton_postready: [postReady, S(200, 2, 0.6, 0.6)],
  br_sexton_postout: [postOut, S(200, 2, 0.5, 0.6)],
  br_sexton_hush: [hush, S(60, 3, 0.3, 0.6)],
  br_sexton_enter: [enter, S(500, 1, 4.8, 1, 0, 3)],
  br_sexton_wake: [wake, S(500, 1, 3.4, 1, 0, 3)],
  br_sexton_defeat: [defeat, S(500, 1, 4.2, 1, 0, 3)],
};

// --------------------------------------------------------------------- song

type Chord = [number, 'M' | 'm'];
const Dm: Chord = [2, 'm'], Gm: Chord = [7, 'm'], A: Chord = [9, 'M'], Bb: Chord = [10, 'M'], F: Chord = [5, 'M'];
const CHORDS: Chord[] = [Dm, Dm, Gm, A, Dm, Bb, Gm, A, Dm, F, Bb, A, Gm, Dm, A, Dm];
/** Hand-bell tune per bar: [step, length in steps, midi]. The march's dotted figure: long, dotted, short, long. */
const MEL: [number, number, number][][] = [
  [[0, 4, 74], [4, 3, 74], [7, 1, 74], [8, 8, 74]],
  [[0, 4, 77], [4, 3, 76], [7, 1, 76], [8, 4, 74], [12, 3, 74], [15, 1, 73]],
  [[0, 8, 74], [8, 4, 70], [12, 4, 74]],
  [[0, 8, 73], [8, 8, 69]],
  [[0, 4, 74], [4, 3, 74], [7, 1, 74], [8, 8, 74]],
  [[0, 4, 77], [4, 3, 74], [7, 1, 74], [8, 8, 70]],
  [[0, 4, 79], [4, 4, 77], [8, 4, 74], [12, 4, 70]],
  [[0, 8, 73], [8, 4, 76], [12, 4, 73]],
  [[0, 4, 77], [4, 3, 77], [7, 1, 77], [8, 8, 77]],
  [[0, 4, 81], [4, 3, 79], [7, 1, 77], [8, 8, 72]],
  [[0, 4, 77], [4, 4, 74], [8, 8, 70]],
  [[0, 8, 76], [8, 4, 73], [12, 4, 69]],
  [[0, 4, 79], [4, 3, 77], [7, 1, 74], [8, 8, 70]],
  [[0, 4, 74], [4, 3, 74], [7, 1, 74], [8, 8, 77]],
  [[0, 4, 76], [4, 3, 73], [7, 1, 76], [8, 8, 73]],
  [[0, 16, 74]],
];

const rootIn = (ch: Chord, lo: number): number => lo + (((ch[0] - lo) % 12) + 12) % 12;
const triad = (ch: Chord, lo: number): number[] => {
  const r = rootIn(ch, lo);
  return [r, r + (ch[1] === 'M' ? 4 : 3), r + 7];
};
const smooth = (x: number, a: number, b: number): number => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

/** Muffled funeral drum: a soft kick under a damped skin. */
function drum(c: StepCtx, t: number, peak: number): void {
  note(c, t, (v) => {
    tone(v, 'sine', 80, 46, t, 0.004, 0.45, peak);
    noiseHit(v, 'brown', 'lowpass', 400, 160, 0.8, t, 0.003, 0.12, peak * 0.6, v.out, c.rng);
  });
}

function makeSexton(): Song {
  return {
    spb: 4,
    fadeIn: 1.2,
    bpm: (i) => 60 + 8 * smooth(i, 0.3, 0.9),
    play(c) {
      const BAR = 16;
      const bar = Math.floor(c.step / BAR) % 16;
      const pos = c.step % BAR;
      const ch = CHORDS[bar];
      const i = c.inten;
      const { t, sd } = c;
      const barLen = sd * BAR;
      const p2 = smooth(i, 0.35, 0.6);
      const p3 = smooth(i, 0.7, 0.95);

      // the march: drum on 1 and 3, with the dragging grace before 3
      if (pos === 0) drum(c, t, 0.55);
      if (pos === 8) drum(c, t, 0.45);
      if (pos === 6 || pos === 7) drum(c, t, 0.16 + 0.06 * (pos - 6));
      if (p2 > 0 && (pos === 4 || pos === 12)) drum(c, t, 0.22 * p2);
      // the passing-bell: once a bar, every half-bar when the yard wakes
      if (pos === 0 || (pos === 8 && p2 > 0.5)) {
        const f = mtof(rootIn(Dm, 38));
        note(c, t, (v) => bell(v, f, t, 3.2, pos === 0 ? 0.11 : 0.07, BELL));
      }
      // organ pad (and low root) for each bar
      if (pos === 0) {
        for (const m of triad(ch, 50)) note(c, t, (v) => padNote(v, mtof(m), t, 0.5, barLen - 0.6, 0.8, 0.03, 650));
        note(c, t, (v) => padNote(v, mtof(rootIn(ch, 26)), t, 0.3, barLen - 0.4, 0.6, 0.05, 300));
      }
      // low bass on the beats, a step walk into the next bar
      if (pos % 4 === 0) {
        const m = rootIn(ch, 38) + (pos === 12 ? 7 : 0);
        note(c, t, (v) => tone(v, 'triangle', mtof(m), null, t, 0.01, sd * 3.2, 0.09));
      }
      // hand-bells carry the tune; a choir doubles it an octave down when it grows
      for (const [s, len, m] of MEL[bar]) {
        if (s !== pos) continue;
        const dur = Math.min(2.2, len * sd + 0.4);
        note(c, t, (v) => fmBell(v, mtof(m), t, dur, 0.07, 3.5, 1.1));
        note(c, t, (v) => fmBell(v, mtof(m + 12), t, dur * 0.5, 0.018, 2.76, 0.6));
        if (p3 > 0) note(c, t, (v) => choirNote(v, mtof(m - 12), t, 0.12, len * sd - 0.2, 0.4, 0.04 * p3, 'oo'));
      }
      // phase 2: a ticking of small bells on the off-beats, like fuses burning
      if (p2 > 0 && pos % 2 === 1) {
        const vs = triad(ch, 86);
        note(c, t, (v) => fmBell(v, mtof(vs[(pos >> 1) % 3]), t, 0.18, 0.012 * p2, 5, 0.5));
      }
    },
  };
}

// ------------------------------------------------------------------ events

export const SEXTON_AUDIO: LevelAudio = {
  sfx: SFX,
  songs: { br_sexton: () => makeSexton() },
  music: 'br_sexton',
  event(ev, sim, play) {
    const pan = (x: number) => clamp((x - sim.hero.x) / 320, -1, 1);
    if (ev.t === 'hazardHit') {
      if (ev.kind < 300 || ev.kind >= 400) return false;
      if (ev.kind === HZ.bellS) play('br_sexton_ring_s', { pan: pan(ev.x) });
      else if (ev.kind === HZ.bellM) play('br_sexton_ring_m', { pan: pan(ev.x) });
      else if (ev.kind === HZ.bellL) play('br_sexton_ring_l', { pan: pan(ev.x) });
      else if (ev.kind === HZ.shovel) play('br_sexton_land', { pan: pan(ev.x) });
      else if (ev.kind === HZ.mound) play('br_sexton_mound', { pan: pan(ev.x) });
      return true;
    }
    if (ev.t === 'bossDown') return true;
    if (ev.t !== 'm' || ev.s !== 'sexton') return false;
    const p = { pan: pan(ev.x) };
    switch (ev.k) {
      case 'sx_sow':
        play('br_sexton_sow', { ...p, pitch: ev.a < 2 ? 1.25 : ev.a < 3 ? 1 : 0.8 });
        break;
      case 'sx_tick':
        play('br_sexton_tick', { ...p, gain: 0.7, pitch: ev.a < 0.6 ? 1.3 : 1 });
        break;
      case 'sx_tollwind':
        play('br_sexton_tollwind', p);
        break;
      case 'sx_toll':
        play('br_sexton_toll', p);
        break;
      case 'sx_dig':
        play('br_sexton_dig', p);
        break;
      case 'sx_shovel':
        play('br_sexton_shovel', { pan: pan(ev.b) });
        break;
      case 'sx_risewind':
        play('br_sexton_risewind', p);
        break;
      case 'sx_mound':
        break;
      case 'sx_dud':
        play('br_sexton_dud', p);
        break;
      case 'sx_hush':
        play('br_sexton_hush', p);
        break;
      case 'sx_postlit':
        play('br_sexton_postlit', p);
        break;
      case 'sx_postready':
        play('br_sexton_postready', p);
        break;
      case 'sx_postout':
        play('br_sexton_postout', p);
        break;
      case 'sx_enter':
        play('br_sexton_enter', p);
        break;
      case 'sx_wake':
        play('br_sexton_wake', p);
        break;
      case 'sx_defeat':
        play('br_sexton_defeat', p);
        break;
      default:
        break;
    }
    return true;
  },
};

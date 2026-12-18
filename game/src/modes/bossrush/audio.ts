// The Ten Wards: sound. The shell owns the intermission's calm music and the
// sounds of its own powers and trophies; each level's effects and fight music
// are registered when that level comes onto the field and removed when it
// leaves (only the current boss is ever loaded).
import { note, registerSongs, type Song, type StepCtx } from '../../audio/music';
import { registerSfx, type Recipe, type SfxSpec } from '../../audio/sfx';
import { bell, CELESTA, choirNote, fmBell, MUSICBOX, mtof, noiseHit, padNote, pluck, tone } from '../../audio/synth';
import type { Sim } from '../../sim/sim';
import type { ModeAudio } from '../types';
import type { BossLevel } from './contract';
import { BOSSRUSH } from './data';
import { br } from './state';

const S = (gap: number, max: number, len: number, gain = 1, jitter = 30, prio = 1): SfxSpec => ({ gap, max, len, gain, jitter, prio });

const SFX: Record<string, [Recipe, SfxSpec]> = {
  br_hook: [
    (v, k) => {
      noiseHit(v, 'white', 'bandpass', 2600 * k.p, 1200 * k.p, 3, v.t, 0.002, 0.08, 0.35, v.out, k.rnd);
      fmBell(v, 1400 * k.p, v.t + 0.02, 0.14, 0.18, 2.7, 1.2);
      tone(v, 'triangle', 300 * k.p, 180 * k.p, v.t, 0.003, 0.09, 0.2);
    },
    S(70, 3, 0.25, 0.8, 40),
  ],
  br_ward: [
    (v, k) => {
      bell(v, 660 * k.p, v.t, 0.7, 0.3, CELESTA);
      bell(v, 990 * k.p, v.t + 0.03, 0.6, 0.2, CELESTA);
      noiseHit(v, 'pink', 'highpass', 3000, 6000, 1, v.t, 0.004, 0.2, 0.1, v.out, k.rnd);
    },
    S(120, 2, 0.8, 0.8, 20),
  ],
  br_vigil: [
    (v, k) => {
      noiseHit(v, 'pink', 'lowpass', 400 * k.p, 2400 * k.p, 0.8, v.t, 0.02, 0.4, 0.5, v.out, k.rnd);
      tone(v, 'sine', 110 * k.p, 70 * k.p, v.t, 0.01, 0.35, 0.35);
    },
    S(120, 2, 0.5, 0.9, 20),
  ],
  br_bell_drop: [(v, k) => bell(v, 392 * k.p, v.t, 0.5, 0.15), S(200, 2, 0.6, 0.6, 10)],
  br_bell_ring: [
    (v, k) => {
      bell(v, 196 * k.p, v.t, 1.4, 0.4);
      bell(v, 294 * k.p, v.t + 0.01, 1.0, 0.15);
    },
    S(150, 2, 1.5, 0.9, 10),
  ],
  br_echo: [
    (v, k) => {
      choirNote(v, 523 * k.p, v.t, 0.03, 0.08, 0.3, 0.18, 'oo');
      bell(v, 1046 * k.p, v.t + 0.04, 0.4, 0.12, MUSICBOX);
    },
    S(150, 2, 0.5, 0.8, 10),
  ],
  br_thorn: [(v, k) => noiseHit(v, 'white', 'bandpass', 1800 * k.p, 900 * k.p, 2, v.t, 0.002, 0.1, 0.3, v.out, k.rnd), S(90, 2, 0.15, 0.7, 40)],
  br_shards: [
    (v, k) => {
      for (let i = 0; i < 4; i++) tone(v, 'sine', (1800 + k.rnd() * 1800) * k.p, null, v.t + i * 0.03, 0.001, 0.12, 0.12);
    },
    S(90, 2, 0.3, 0.7, 40),
  ],
  br_trophy: [
    (v, k) => {
      [392, 523, 659, 784].forEach((f, i) => bell(v, f * k.p, v.t + i * 0.08, 1.0, 0.25, CELESTA));
      choirNote(v, 392 * k.p, v.t + 0.1, 0.15, 0.4, 0.8, 0.12);
    },
    S(300, 1, 1.5, 0.9, 0, 3),
  ],
  br_door: [
    (v, k) => {
      noiseHit(v, 'brown', 'lowpass', 300, 120, 0.7, v.t, 0.05, 0.9, 0.6, v.out, k.rnd);
      tone(v, 'sawtooth', 55, 45, v.t, 0.05, 0.8, 0.12);
      bell(v, 147, v.t + 0.3, 1.6, 0.18);
    },
    S(500, 1, 1.8, 0.9, 0, 3),
  ],
};

// ------------------------------------------------------------- rest music

/**
 * br_rest: the intermission. D major in 3/4, slow; a music box over a warm
 * pad, like a lamp left burning in a quiet room. 16 bars, then again.
 */
const REST_CHORDS = [
  [50, 54, 57],
  [47, 50, 54],
  [43, 47, 50],
  [45, 49, 52],
  [50, 54, 57],
  [52, 55, 59],
  [43, 47, 50],
  [45, 49, 52],
];
const REST_MEL = [
  [74, 0, 76, 78, 0, 0],
  [74, 0, 71, 0, 73, 74],
  [71, 0, 0, 67, 0, 69],
  [73, 0, 0, 0, 0, 0],
  [78, 0, 76, 74, 0, 0],
  [76, 0, 79, 0, 78, 76],
  [74, 0, 71, 0, 69, 71],
  [69, 0, 0, 0, 0, 0],
];

function restSong(): Song {
  return {
    bpm: () => 76,
    spb: 2,
    fadeIn: 2,
    play(c: StepCtx) {
      const bar = Math.floor(c.step / 6) % 8;
      const pos = c.step % 6;
      const ch = REST_CHORDS[bar];
      if (pos === 0) {
        const dur = c.sd * 6;
        for (const m of ch) note(c, c.t, (v) => padNote(v, mtof(m), c.t, dur * 0.3, dur * 0.5, dur * 0.6, 0.05, 900));
        note(c, c.t, (v) => pluck(v, mtof(ch[0] - 12), c.t, dur * 0.8, 0.12, 0.5, v.out, 'triangle'));
      }
      const m = REST_MEL[bar][pos];
      if (m > 0) note(c, c.t, (v) => bell(v, mtof(m), c.t, 1.2, 0.11, MUSICBOX));
      if (pos === 3 && c.rng() < 0.5) note(c, c.t, (v) => bell(v, mtof(ch[1] + 24), c.t, 0.8, 0.04, CELESTA));
    },
  };
}

const SONGS: Record<string, (seed: number) => Song> = { br_rest: restSong };

// --------------------------------------------------------- level loading

let loadedLevel: BossLevel | null = null;
let unloadLevel: (() => void) | null = null;

/** Registers the sounds of the level on the field (and drops the last one's). */
function followLevel(lv: BossLevel | null): void {
  if (lv === loadedLevel) return;
  unloadLevel?.();
  unloadLevel = null;
  loadedLevel = lv;
  if (!lv) return;
  const a = registerSfx(lv.audio.sfx);
  const b = registerSongs(lv.audio.songs);
  unloadLevel = () => {
    a();
    b();
  };
}

function levelOf(sim: Sim): BossLevel | null {
  if (sim.mode.id !== BOSSRUSH || !sim.ms) return null;
  const st = br(sim);
  return st.level ?? st.order[st.idx] ?? null;
}

const SHELL_SOUND: Record<string, string> = {
  hook: 'br_hook',
  ward: 'br_ward',
  vigil: 'br_vigil',
  bell: 'br_bell_drop',
  bellRing: 'br_bell_ring',
  echo: 'br_echo',
  thorn: 'br_thorn',
  shards: 'br_shards',
  trophy: 'br_trophy',
};

export const BOSSRUSH_AUDIO: ModeAudio = {
  load() {
    const a = registerSfx(SFX);
    const b = registerSongs(SONGS);
    return () => {
      followLevel(null);
      a();
      b();
    };
  },
  victory: 'victory',
  defeat: 'defeat',
  ambience: '',
  music(sim) {
    const lv = levelOf(sim);
    followLevel(lv);
    const st = br(sim);
    if (!lv || st.stage === 'start' || st.stage === 'draft' || st.stage === 'rest' || st.stage === 'wait') return 'br_rest';
    if (st.stage === 'won') return 'none';
    return lv.audio.music in lv.audio.songs || ['night', 'boss'].includes(lv.audio.music) ? lv.audio.music : 'boss';
  },
  intensity(sim) {
    const b = sim.boss;
    return b ? Math.min(1, 0.35 + 0.65 * (1 - b.hp / b.maxHp)) : 0.15;
  },
  event(ev, sim, play) {
    const lv = levelOf(sim);
    followLevel(lv);
    if (ev.t === 'm' && ev.k in SHELL_SOUND) {
      const pan = Math.max(-0.7, Math.min(0.7, (ev.x - sim.hero.x) / 300));
      play(SHELL_SOUND[ev.k], { pan });
      return true;
    }
    if (ev.t === 'm' && ev.k === 'interlude') {
      play('br_door');
      return true;
    }
    if (lv?.audio.event && lv.audio.event(ev, sim, play)) return true;
    return false;
  },
};

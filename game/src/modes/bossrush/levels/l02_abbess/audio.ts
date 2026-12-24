// How the Wax Chapel sounds.
//
// Music 'br_abbess': plainchant in E Phrygian over an organ drone, with the
// chapel bell on the downbeat. As the fight heats up a second voice joins a
// fourth below (organum), a hand-bell answers the chant, and a slow censer
// pulse comes in. Sounds: kindle, a candle catching, the hymn's last note
// (the ray is coming), the ray, wax drops, the hiss of the trail, the snuff's
// long in-breath, a candle put out, her heal, her rise and her melting.
import { note, type Song } from '../../../../audio/music';
import type { Recipe, SfxSpec } from '../../../../audio/sfx';
import { bell, choirNote, clamp, fmBell, kick, mtof, noiseHit, padNote, tone, type Voice } from '../../../../audio/synth';
import type { LevelAudio } from '../../contract';
import { BOSS_KIND, HZ } from './data';

const smooth = (x: number, a: number, b: number): number => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

/** A low organ note: two detuned pads and a quiet fifth. */
function organ(v: Voice, f: number, t: number, a: number, hold: number, r: number, peak: number): void {
  padNote(v, f, t, a, hold, r, peak, 900);
  padNote(v, f * 1.003, t, a, hold, r, peak * 0.6, 1300);
  padNote(v, f * 1.5, t, a, hold, r, peak * 0.25, 1100);
}

// ------------------------------------------------------------------ effects

const R: Record<string, Recipe> = {
  // her raised hands throw fire to the sconces: a rising breath of flame and a chime
  br_abbess_kindle: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'bandpass', 300 * p, 2400 * p, 1.2, t, 0.12, 0.55, 0.5, v.out, rnd);
    bell(v, 988 * p, t + 0.2, 1.1, 0.22);
    bell(v, 1319 * p, t + 0.34, 0.9, 0.16);
  },
  // one candle catches
  br_abbess_lit: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'white', 'highpass', 1800 * p, 3000 * p, 0.8, t, 0.004, 0.12, 0.25, v.out, rnd);
    noiseHit(v, 'pink', 'lowpass', 900 * p, 300 * p, 0.7, t + 0.02, 0.02, 0.3, 0.35, v.out, rnd);
    fmBell(v, 1568 * p, t + 0.03, 0.5, 0.08, 2, 0.8);
  },
  // two seconds of a hymn left: three quickening strikes of a hand-bell, each a step higher
  br_abbess_last: (v, { p }) => {
    const t = v.t;
    [83, 84, 88].forEach((m, i) => {
      const tt = t + [0, 0.34, 0.6][i];
      fmBell(v, mtof(m) * p, tt, 0.45, 0.16 + i * 0.05, 3.5, 1.4);
      tone(v, 'triangle', mtof(m - 12) * p, null, tt, 0.002, 0.12, 0.1);
    });
  },
  // the hymn's last note: a sustained sung tone and a bell — the ray is marked
  br_abbess_hymn: (v, { p }) => {
    const t = v.t;
    choirNote(v, mtof(76) * p, t, 0.05, 0.5, 0.35, 0.22, 'ah');
    choirNote(v, mtof(71) * p, t, 0.05, 0.5, 0.35, 0.14, 'ah');
    bell(v, mtof(88) * p, t, 0.9, 0.14);
  },
  // the Vesper ray lands
  br_abbess_ray: (v, { p, rnd }) => {
    const t = v.t;
    tone(v, 'sawtooth', 1400 * p, 380 * p, t, 0.004, 0.42, 0.12, v.out, 0.3);
    tone(v, 'sine', 700 * p, 220 * p, t, 0.004, 0.5, 0.3);
    noiseHit(v, 'white', 'bandpass', 5000 * p, 1500 * p, 1.1, t, 0.002, 0.35, 0.3, v.out, rnd);
  },
  // drops of hot wax plop on stone
  br_abbess_drip: (v, { p, rnd }) => {
    const t = v.t;
    tone(v, 'sine', 950 * p, 260 * p, t, 0.002, 0.09, 0.4, v.out, 0.06);
    noiseHit(v, 'white', 'highpass', 3500 * p, 5000 * p, 0.8, t + 0.03, 0.002, 0.18, 0.18, v.out, rnd);
  },
  // the trail is marked: wax begins to boil
  br_abbess_trail: (v, { p, rnd }) => {
    const t = v.t;
    for (let i = 0; i < 6; i++) tone(v, 'sine', (500 + rnd() * 700) * p, (200 + rnd() * 100) * p, t + rnd() * 0.7, 0.002, 0.07, 0.12);
    noiseHit(v, 'pink', 'bandpass', 600 * p, 1200 * p, 0.9, t, 0.3, 0.6, 0.18, v.out, rnd);
  },
  // she glides it: a long sizzle
  br_abbess_glide: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'white', 'highpass', 2600 * p, 4200 * p, 0.7, t, 0.05, 0.9, 0.3, v.out, rnd);
    tone(v, 'sine', 140 * p, 70 * p, t, 0.01, 0.5, 0.3);
  },
  // the snuff: a long in-breath that pulls the room's light in
  br_abbess_snuff: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'bandpass', 2400 * p, 300 * p, 1.6, t, 0.9, 0.35, 0.4, v.out, rnd);
    choirNote(v, mtof(52) * p, t, 0.7, 0.3, 0.3, 0.12, 'oo', v.out, 0.94);
  },
  // the snuff lands
  br_abbess_snuffhit: (v, { p, rnd }) => {
    const t = v.t;
    kick(v, t, 0.45 * p);
    noiseHit(v, 'pink', 'lowpass', 1400 * p, 200 * p, 0.8, t, 0.005, 0.45, 0.4, v.out, rnd);
  },
  // a candle goes out
  br_abbess_out: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'white', 'bandpass', 2000 * p, 700 * p, 1.4, t, 0.01, 0.25, 0.35, v.out, rnd);
  },
  // she drinks the light: a warm rising arpeggio
  br_abbess_heal: (v, { p }) => {
    const t = v.t;
    [64, 67, 71, 76].forEach((m, i) => bell(v, mtof(m + 12) * p, t + i * 0.08, 0.7, 0.12));
    choirNote(v, mtof(64) * p, t, 0.1, 0.4, 0.4, 0.1, 'ah');
  },
  // her rise: organ swell, the great bell, a choir chord opening
  br_abbess_rise: (v, { p }) => {
    const t = v.t;
    organ(v, mtof(40) * p, t, 0.8, 1.4, 0.9, 0.16);
    bell(v, mtof(52) * p, t + 0.2, 2.6, 0.32);
    for (const m of [64, 71, 76]) choirNote(v, mtof(m) * p, t + 1.3, 0.5, 0.8, 0.7, 0.07, 'ah');
    bell(v, mtof(52) * p, t + 2.0, 1.2, 0.18);
  },
  // her melting: the chant slides down and the bell tolls once more
  br_abbess_melt: (v, { p }) => {
    const t = v.t;
    for (const m of [64, 71, 76]) choirNote(v, mtof(m) * p, t, 0.1, 1.4, 0.9, 0.08, 'ah', v.out, 0.84);
    bell(v, mtof(40) * p, t + 0.3, 2.8, 0.34);
    noiseHit(v, 'pink', 'lowpass', 900 * p, 150 * p, 0.6, t, 0.2, 2.0, 0.2);
  },
};

const S = (gap: number, max: number, len: number, gain: number, jitter: number, prio: number): SfxSpec => ({ gap, max, len, gain, jitter, prio });
const SP: Record<string, SfxSpec> = {
  br_abbess_kindle: S(300, 1, 1.4, 0.7, 20, 2),
  br_abbess_lit: S(60, 3, 0.6, 0.6, 80, 1),
  br_abbess_last: S(200, 2, 1.1, 0.7, 10, 2),
  br_abbess_hymn: S(120, 2, 1.0, 0.75, 20, 2),
  br_abbess_ray: S(80, 3, 0.6, 0.7, 40, 2),
  br_abbess_drip: S(45, 4, 0.3, 0.55, 120, 1),
  br_abbess_trail: S(300, 1, 1.0, 0.6, 40, 1),
  br_abbess_glide: S(300, 1, 1.0, 0.6, 40, 1),
  br_abbess_snuff: S(400, 1, 1.4, 0.75, 10, 2),
  br_abbess_snuffhit: S(300, 1, 0.6, 0.8, 20, 2),
  br_abbess_out: S(60, 3, 0.35, 0.55, 80, 1),
  br_abbess_heal: S(300, 1, 1.0, 0.65, 10, 2),
  br_abbess_rise: S(1000, 1, 3.4, 0.85, 0, 3),
  br_abbess_melt: S(1000, 1, 3.2, 0.85, 0, 3),
};

export const ABBESS_SFX: Record<string, [Recipe, SfxSpec]> = Object.fromEntries(Object.keys(R).map((n) => [n, [R[n], SP[n]] as [Recipe, SfxSpec]]));

// -------------------------------------------------------------------- music

/** E Phrygian chant, 8 bars of 4/4 in eighths: [step, length in steps, MIDI]. */
type Bar = ReadonlyArray<readonly [number, number, number]>;
const CHANT: Bar[][] = [
  [
    [[0, 2, 64], [2, 2, 65], [4, 4, 67]],
    [[0, 2, 69], [2, 2, 67], [4, 2, 65], [6, 2, 67]],
    [[0, 4, 69], [4, 2, 71], [6, 2, 72]],
    [[0, 6, 71], [6, 2, 69]],
    [[0, 2, 67], [2, 2, 69], [4, 2, 67], [6, 2, 65]],
    [[0, 4, 64], [4, 4, 65]],
    [[0, 2, 67], [2, 2, 65], [4, 2, 64], [6, 2, 62]],
    [[0, 8, 64]],
  ],
  [
    [[0, 4, 71], [4, 2, 72], [6, 2, 71]],
    [[0, 2, 69], [2, 2, 71], [4, 4, 72]],
    [[0, 2, 74], [2, 2, 72], [4, 2, 71], [6, 2, 69]],
    [[0, 6, 71], [6, 2, 72]],
    [[0, 2, 71], [2, 2, 69], [4, 2, 67], [6, 2, 69]],
    [[0, 4, 67], [4, 4, 65]],
    [[0, 2, 64], [2, 2, 65], [4, 2, 67], [6, 2, 65]],
    [[0, 8, 64]],
  ],
];
/** Drone root per bar (E, with the Phrygian F and the low D for colour). */
const DRONE = [40, 40, 41, 40, 38, 40, 41, 40];
/** Hand-bell answers on the off-beats once the fight heats up. */
const HANDBELL = [76, 0, 71, 0, 77, 0, 76, 0];

function makeAbbess(seed: number): Song {
  return {
    spb: 2,
    fadeIn: 1.5,
    bpm: (i) => 62 + i * 8,
    play(c) {
      const BAR = 8;
      const bar = Math.floor(c.step / BAR) % 8;
      const verse = Math.floor(c.step / (BAR * 8) + seed) % 2;
      const pos = c.step % BAR;
      const { t, sd } = c;
      const i = c.inten;
      const p2 = smooth(i, 0.3, 0.55);
      const p3 = smooth(i, 0.6, 0.85);
      const barLen = sd * BAR;
      // the organ drone
      if (pos === 0) {
        note(c, t, (v) => organ(v, mtof(DRONE[bar]), t, 0.6, barLen - 0.4, 0.9, 0.06));
        // the chapel bell on every other downbeat, every downbeat later on
        if (bar % 2 === 0 || p3 > 0) note(c, t, (v) => bell(v, mtof(DRONE[bar] + 12), t, 2.6, 0.12 + 0.06 * p3));
      }
      // the chant: one voice, then organum a fourth below
      for (const [s, len, m] of CHANT[verse][bar]) {
        if (s !== pos) continue;
        const dur = len * sd;
        const vow = bar % 4 === 3 ? 'oo' : 'ah';
        note(c, t, (v) => choirNote(v, mtof(m), t, 0.12, Math.max(0.05, dur - 0.2), 0.35, 0.07, vow));
        if (p2 > 0) note(c, t, (v) => choirNote(v, mtof(m - 5), t, 0.12, Math.max(0.05, dur - 0.2), 0.35, 0.05 * p2, 'oo'));
      }
      // hand-bells answer
      if (p2 > 0 && HANDBELL[pos] && bar % 2 === 1) note(c, t, (v) => fmBell(v, mtof(HANDBELL[pos] + 12), t, 0.8, 0.03 * p2, 3.01, 1.1));
      // the censer's slow swing
      if (p3 > 0) {
        if (pos === 0 || pos === 4) note(c, t, (v) => kick(v, t, 0.16 * p3));
        if (pos === 2 || pos === 6) note(c, t, (v) => noiseHit(v, 'white', 'bandpass', 5200, 4800, 2, t, 0.002, 0.05, 0.03 * p3, v.out, c.rng));
      }
    },
  };
}

// ------------------------------------------------------------------- events

export const AUDIO: LevelAudio = {
  sfx: ABBESS_SFX,
  songs: { br_abbess: makeAbbess },
  music: 'br_abbess',
  event(ev, sim, play) {
    const pan = (x: number) => clamp((x - sim.hero.x) / 420, -1, 1);
    if (ev.t === 'bossIntro' && ev.kind === BOSS_KIND) {
      play('br_abbess_rise');
      return true;
    }
    if (ev.t === 'death' && ev.kind === BOSS_KIND) {
      play('br_abbess_melt');
      return true;
    }
    if (ev.t === 'hazardHit') {
      switch (ev.kind) {
        case HZ.ray:
          play('br_abbess_ray', { pan: pan(ev.x) });
          return true;
        case HZ.drip:
          play('br_abbess_drip', { pan: pan(ev.x), pitch: 0.9 + Math.random() * 0.25 });
          return true;
        case HZ.trail:
          return true;
        case HZ.snuff:
          play('br_abbess_snuffhit', { pan: pan(ev.x) });
          return true;
        default:
          return false;
      }
    }
    if (ev.t !== 'm') return false;
    switch (ev.k) {
      case 'abKindle':
        play('br_abbess_kindle', { pan: pan(ev.x) });
        return true;
      case 'abLit':
        play('br_abbess_lit', { pan: pan(ev.x) });
        return true;
      case 'abLast':
        play('br_abbess_last', { pan: pan(ev.x) });
        return true;
      case 'abHymn':
        play('br_abbess_hymn', { pan: pan(ev.x), pitch: 1 + ev.c * 0.06 });
        return true;
      case 'abDrip':
        return true;
      case 'abTrail':
        play('br_abbess_trail', { pan: pan(ev.x) });
        return true;
      case 'abGlide':
        play('br_abbess_glide', { pan: pan(ev.x) });
        return true;
      case 'abSnuff':
        play('br_abbess_snuff', { pan: pan(ev.x) });
        return true;
      case 'abSnuffed':
        play('br_abbess_out', { pan: pan(ev.x) });
        return true;
      case 'abHeal':
        play('br_abbess_heal', { pan: pan(ev.x) });
        return true;
      default:
        return false;
    }
  },
};

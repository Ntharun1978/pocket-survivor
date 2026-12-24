/**
 * How the Choir Rotunda sounds.
 *
 * The sung notes are the game. Each of the six voices owns one pitch of a C
 * hexachord (C D E G A C, data.ts); a cell sings it, clear and soft, when it is
 * shown, and the full organ plays the same pitch when it erupts. Neither is
 * ever detuned, so the order can be followed by ear alone.
 *
 * The music, 'br_canticle', is built round them. What makes it different from
 * the other nine: a processional in 5/4 (3 + 2) for pipe organ alone, at a
 * fixed 100 beats a minute, so a cell is shown on every beat. It uses only the
 * voices' own pitch classes (C D E G A: no F, no B), so no sung note can clash
 * with it, and it leaves their octave (C4 to C5) empty: pedals below, flutes
 * and the hymn above. While a song is sung the hymn and the toccata stop to
 * listen. A held note is taken up by the music as a throbbing reed for as long
 * as its cell sounds. With intensity it gains the choir, the hymn, the
 * toccata's sixteenths, and drums under the pedal.
 */
import { type Song, note } from '../../../../audio/music';
import type { Recipe, SfxSpec } from '../../../../audio/sfx';
import { BELL, CELESTA, Voice, bell, choirNote, clamp, glide, kick, mtof, noiseHit, padNote, swell, tone } from '../../../../audio/synth';
import type { LevelAudio } from '../../contract';
import { C, HZ, VOICES } from './data';

/** The boss's kind (boss.ts). */
const KIND = 'canticle';

const smooth = (x: number, a: number, b: number): number => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

// ------------------------------------------------------------- instruments

type Stops = ReadonlyArray<readonly [number, number]>;
/** Stops as [ratio to the note, level]. */
const FLUTE: Stops = [[1, 1], [2, 0.22], [3, 0.08]];
const PRINCIPAL: Stops = [[1, 1], [2, 0.55], [3, 0.26], [4, 0.2]];
const PEDAL: Stops = [[1, 1], [2, 0.7], [3, 0.3], [4, 0.28]];

/** An organ pipe: steady tone, a breath of chiff at the start, a short release. */
function pipe(v: Voice, f: number, t: number, dur: number, peak: number, stops: Stops, rnd?: () => number, a = 0.018, r = 0.09): void {
  const g = v.gain(0, v.out);
  swell(g.gain, t, peak, a, Math.max(0.01, dur - a), r);
  for (const [k, l] of stops) {
    if (f * k > 7000) continue;
    v.osc('sine', f * k, t, t + dur + r + 0.02, v.gain(l, g));
  }
  if (rnd) noiseHit(v, 'white', 'bandpass', Math.min(6000, f * 5), Math.min(5000, f * 4), 3, t, 0.003, 0.045, peak * 0.35, v.out, rnd);
}

/** A reed that throbs (the held notes). */
function reed(v: Voice, f: number, t: number, dur: number, peak: number): void {
  const g = v.gain(0, v.out);
  swell(g.gain, t, peak, 0.05, dur * 0.35, dur * 0.5);
  const lp = v.filter('lowpass', f * 4, 1.4, g);
  const am = v.gain(0.72, lp);
  v.osc('sine', 9, t, t + dur + 0.05, v.gain(0.28, am.gain));
  v.osc('sawtooth', f, t, t + dur + 0.05, am);
  v.osc('sine', f, t, t + dur + 0.05, v.gain(0.8, g));
}

const M = VOICES.map((v) => v.midi);
const BASE = M[0];
const pitchOf = (voice: number): number => Math.pow(2, (M[voice] - BASE) / 12);
const f0 = mtof(BASE);

// ------------------------------------------------------------------ effects

const R: Record<string, Recipe> = {
  // a cell is shown: one sung note, `p` picks the voice
  sing: (v, { p, rnd }) => {
    const t = v.t;
    const f = f0 * p;
    pipe(v, f, t, 0.5, 0.3, FLUTE, rnd, 0.02, 0.16);
    choirNote(v, f, t, 0.05, 0.36, 0.24, 0.2, 'ah');
    bell(v, f * 2, t, 0.5, 0.14, CELESTA);
  },
  // a cell erupts: the same note on full organ, with the floor under it
  erupt: (v, { p, rnd }) => {
    const t = v.t;
    const f = f0 * p;
    pipe(v, f, t, 0.34, 0.3, PRINCIPAL, rnd, 0.006, 0.3);
    padNote(v, f, t, 0.008, 0.26, 0.28, 0.2, 3200);
    tone(v, 'triangle', f / 2, null, t, 0.004, 0.42, 0.2);
    noiseHit(v, 'pink', 'bandpass', 500, 3600, 0.9, t, 0.03, 0.4, 0.3, v.out, rnd);
    kick(v, t, 0.34);
  },
  // this song will play as it is sung: two bells climbing home
  call: (v, { p }) => {
    const t = v.t;
    bell(v, mtof(79) * p, t, 0.4, 0.2, CELESTA);
    bell(v, mtof(84) * p, t + 0.1, 0.7, 0.3, CELESTA);
  },
  // this song will play backward: the same bells reversed, swelling out of nothing and cut off, going down
  recall: (v, { p, rnd }) => {
    const t = v.t;
    [84, 79, 76].forEach((m, i) => {
      const t0 = t + i * 0.1;
      const g = v.gain(0, v.out);
      g.gain.setValueAtTime(0.0005, t0);
      g.gain.exponentialRampToValueAtTime(0.26, t0 + 0.15);
      g.gain.linearRampToValueAtTime(0, t0 + 0.165);
      v.osc('sine', mtof(m) * p, t0, t0 + 0.18, g);
      v.osc('sine', mtof(m) * 3 * p, t0, t0 + 0.18, v.gain(0.2, g));
    });
    const g = v.gain(0, v.out);
    g.gain.setValueAtTime(0.0005, t);
    g.gain.exponentialRampToValueAtTime(0.2, t + 0.36);
    g.gain.linearRampToValueAtTime(0, t + 0.38);
    const hp = v.filter('highpass', 3000, 0.7, g);
    v.noise('white', t, t + 0.4, hp, 1, rnd);
  },
  // everything together: a rolled cluster of bells
  callall: (v, { p }) => {
    const t = v.t;
    [79, 84, 88].forEach((m, i) => bell(v, mtof(m) * p, t + i * 0.025, 0.6, 0.18, CELESTA));
    tone(v, 'triangle', mtof(43) * p, null, t, 0.01, 0.5, 0.3);
  },
  // a rank of pipes stands up in the dark
  wake: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'brown', 'lowpass', 700, 180, 0.8, t, 0.02, 0.22, 0.4, v.out, rnd);
    pipe(v, (f0 / 2) * p, t + 0.04, 0.5, 0.26, PRINCIPAL, rnd, 0.05, 0.4);
  },
  // the bellows fill, the ranks answer, the window lights
  entrance: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'bandpass', 180, 900, 0.9, t, 0.9, 1.4, 0.3, v.out, rnd);
    pipe(v, mtof(36) * p, t + 0.3, 2.5, 0.2, PEDAL, undefined, 0.8, 0.5);
    for (const m of [48, 55, 60, 64, 67, 72]) pipe(v, mtof(m) * p, t + 2.5, 0.55, 0.07, PRINCIPAL, rnd, 0.02, 0.55);
    for (const m of [60, 67, 76]) choirNote(v, mtof(m) * p, t + 2.5, 0.08, 0.45, 0.5, 0.1, 'ah');
    bell(v, mtof(48) * p, t + 2.5, 1.2, 0.25, BELL);
  },
  // four notes gather at the pipes
  orbs: (v, { p, rnd }) => {
    const t = v.t;
    [0, 2, 3, 5].forEach((k, i) => pipe(v, mtof(M[k] + 12) * p, t + i * 0.09, 0.5 - i * 0.06, 0.13, FLUTE, rnd, 0.03, 0.25));
    noiseHit(v, 'pink', 'bandpass', 900, 2600, 2, t, 0.35, 0.3, 0.14, v.out, rnd);
  },
  // one of them leaves
  orbgo: (v, { p, rnd }) => {
    const t = v.t;
    const f = f0 * 2 * p;
    tone(v, 'sine', f, f * 0.5, t + 0.04, 0.01, 0.3, 0.26);
    bell(v, f, t, 0.35, 0.22, CELESTA);
    noiseHit(v, 'white', 'bandpass', 3200, 1200, 1.4, t, 0.01, 0.2, 0.16, v.out, rnd);
  },
  // a pipe set down on the marble
  step: (v, { p, rnd }) => {
    const t = v.t;
    tone(v, 'sine', 98 * p, 46, t, 0.002, 0.26, 0.6, v.out, 0.09);
    bell(v, 392 * p, t, 0.35, 0.18, [[1, 1, 1], [2.76, 0.5, 0.5], [5.4, 0.25, 0.25]]);
    noiseHit(v, 'brown', 'lowpass', 900, 300, 0.8, t, 0.002, 0.12, 0.4, v.out, rnd);
  },
  // the held notes are damped
  hush: (v, { p, rnd }) => {
    const t = v.t;
    noiseHit(v, 'pink', 'lowpass', 1800, 200, 0.7, t, 0.01, 0.45, 0.4, v.out, rnd);
    tone(v, 'sine', 220 * p, 98 * p, t, 0.01, 0.4, 0.22);
  },
  // a new part of the service: every stop pulled out
  phase: (v, { p, rnd }) => {
    const t = v.t;
    for (const m of [36, 48, 55, 60, 64, 67, 74]) pipe(v, mtof(m) * p, t, 1.1, 0.07, PRINCIPAL, m > 50 ? rnd : undefined, 0.03, 0.8);
    for (const m of [60, 69, 76]) choirNote(v, mtof(m) * p, t + 0.1, 0.3, 0.7, 0.7, 0.1, 'ah');
    bell(v, mtof(48) * p, t, 2, 0.3, BELL);
    noiseHit(v, 'pink', 'bandpass', 300, 2600, 0.8, t, 0.4, 0.9, 0.18, v.out, rnd);
  },
  // the wind goes out of it: a chord sags, the pipes fall, and the six notes are sung back one by one
  defeat: (v, { p, rnd }) => {
    const t = v.t;
    for (const m of [48, 55, 60, 64]) {
      const g = v.gain(0, v.out);
      swell(g.gain, t, 0.09, 0.01, 0.35, 1.0);
      const o = v.osc('sawtooth', mtof(m) * p, t, t + 1.45, v.filter('lowpass', 1600, 0.8, g));
      glide(o.frequency, t + 0.15, mtof(m) * p, mtof(m - 7) * p, 1.2);
    }
    for (let i = 0; i < 6; i++) {
      const tt = t + 0.75 + i * 0.17;
      tone(v, 'sine', 150 - i * 8, 55, tt, 0.002, 0.18, 0.24, v.out, 0.08);
      bell(v, (520 + rnd() * 380) * p, tt, 0.3, 0.09, [[1, 1, 1], [2.76, 0.5, 0.5]]);
    }
    M.forEach((m, i) => {
      choirNote(v, mtof(m) * p, t + 0.8 + i * 0.24, 0.06, 0.3, 0.6, 0.11, 'oo');
      bell(v, mtof(m + 12) * p, t + 0.8 + i * 0.24, 0.9, 0.1, CELESTA);
    });
    bell(v, mtof(48) * p, t + 2.35, 1.6, 0.26, BELL);
  },
};

const S = (gap: number, max: number, len: number, gain: number, jitter: number, prio: number): SfxSpec => ({ gap, max, len, gain, jitter, prio });
const SP: Record<string, SfxSpec> = {
  // no jitter and no gap: these are the notes to remember, and a chord sings three at once
  sing: S(0, 4, 0.8, 0.95, 0, 5),
  erupt: S(0, 5, 0.75, 0.8, 0, 5),
  call: S(300, 1, 0.85, 1.1, 0, 4),
  recall: S(300, 1, 0.45, 1.2, 0, 4),
  callall: S(300, 1, 0.8, 0.9, 0, 4),
  wake: S(60, 3, 1.05, 0.7, 0, 3),
  entrance: S(3000, 1, 3.8, 0.85, 0, 5),
  orbs: S(300, 1, 0.8, 0.7, 0, 3),
  orbgo: S(40, 4, 0.45, 0.6, 0, 3),
  step: S(120, 2, 0.45, 0.6, 40, 2),
  hush: S(300, 1, 0.55, 0.7, 0, 3),
  phase: S(800, 1, 2.8, 0.85, 0, 5),
  defeat: S(3000, 1, 4.6, 0.9, 0, 5),
};

export const CANTICLE_SFX: Record<string, [Recipe, SfxSpec]> = Object.fromEntries(Object.keys(R).map((n) => ['br_canticle_' + n, [R[n], SP[n]] as [Recipe, SfxSpec]]));

// -------------------------------------------------------------------- music

/** What the fight is doing, for the song: it listens while a song is sung, and carries the held notes. */
const hall: { singTo: number; held: { voice: number; to: number }[] } = { singTo: 0, held: [] };
const clock = (): number => (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);

/** Chords of the ground, only from C D E G A: [pedal, chord notes below the voices' octave]. */
const GROUND: readonly (readonly [number, readonly number[]])[] = [
  [36, [48, 52, 55]],
  [33, [45, 52, 57]],
  [40, [52, 55, 57]],
  [43, [50, 55, 57]],
  [36, [48, 55, 57]],
  [45, [48, 52, 57]],
  [38, [50, 55, 57]],
  [43, [50, 55, 52]],
];
/** The hymn, above the voices: [beat, beats, MIDI] for each bar of five. */
const HYMN: readonly (readonly (readonly [number, number, number])[])[] = [
  [[0, 2, 79], [2, 1, 81], [3, 2, 84]],
  [[0, 3, 81], [3, 1, 79], [4, 1, 76]],
  [[0, 2, 79], [2, 1, 76], [3, 2, 74]],
  [[0, 5, 79]],
  [[0, 2, 84], [2, 1, 86], [3, 2, 88]],
  [[0, 3, 84], [3, 1, 81], [4, 1, 79]],
  [[0, 1, 81], [1, 1, 79], [2, 1, 76], [3, 2, 74]],
  [[0, 3, 79], [3, 2, 74]],
];
/** The flutes' figure, in eighths over a bar of ten: steps up the pentatonic. */
const FIGURE = [0, 2, 4, 3, 1, 2, 5, 4, 2, 1];
const PENTA = [76, 79, 81, 84, 86, 88, 91, 93];

function makeCanticle(seed: number): Song {
  hall.singTo = 0;
  hall.held.length = 0;
  return {
    spb: 4,
    fadeIn: 1.2,
    bpm: () => 100,
    play(c) {
      const BAR = 20;
      const bar = Math.floor(c.step / BAR) % 8;
      const verse = Math.floor(c.step / (BAR * 8));
      const pos = c.step % BAR;
      const beat = pos / 4;
      const { t, sd } = c;
      const i = c.inten;
      const bt = sd * 4;
      const [ped, chord] = GROUND[bar];
      const now = clock();
      const listening = now < hall.singTo;
      const choir = smooth(i, 0.36, 0.55);
      const hymn = smooth(i, 0.42, 0.6);
      const tocc = smooth(i, 0.62, 0.85);
      const drum = smooth(i, 0.5, 0.75);

      // the pedal walks three and two
      if (pos === 0) note(c, t, (v) => pipe(v, mtof(ped), t, bt * 2.7, 0.1 + 0.08 * i, PEDAL, undefined, 0.03, 0.2));
      if (pos === 12) note(c, t, (v) => pipe(v, mtof(ped + (bar % 2 ? 0 : 7) + (ped < 36 ? 12 : 0)), t, bt * 1.6, 0.08 + 0.07 * i, PEDAL, undefined, 0.03, 0.2));
      // soft diapasons, one breath a bar
      if (pos === 0) for (const m of chord) note(c, t, (v) => pipe(v, mtof(m), t, bt * 4.6, 0.032, FLUTE, undefined, 0.25, 0.45));
      if (choir > 0 && pos === 0) for (const m of chord.slice(1)) note(c, t, (v) => choirNote(v, mtof(m), t, 0.5, bt * 3.6, 0.8, 0.045 * choir, 'oo'));
      // the flutes' figure, high and light; while a song is sung only its first note of each group stays
      if (pos % 2 === 0 && (!listening || pos === 0 || pos === 12)) {
        const k = pos / 2;
        const m = PENTA[(FIGURE[(k + ((verse + seed) % 3) * 3) % 10] + (bar % 4 === 3 ? 1 : 0)) % PENTA.length];
        const acc = pos === 0 || pos === 12 ? 1 : 0.65;
        note(c, t, (v) => pipe(v, mtof(m), t, sd * 1.4, 0.042 * acc, FLUTE, undefined, 0.012, 0.12));
      }
      // the hymn itself
      if (hymn > 0 && !listening) {
        for (const [b, len, m] of HYMN[bar]) {
          if (b !== beat) continue;
          note(c, t, (v) => pipe(v, mtof(m), t, len * bt * 0.94, 0.09 * hymn, PRINCIPAL, c.rng, 0.03, 0.18));
        }
      }
      // the toccata: sixteenths between the hands
      if (tocc > 0 && !listening && pos % 4 !== 0) {
        const m = PENTA[(pos * 3 + bar * 2) % 5] + (pos % 4 === 2 ? 0 : 12);
        note(c, t, (v) => pipe(v, mtof(Math.min(96, m)), t, sd * 0.7, 0.042 * tocc, FLUTE, undefined, 0.008, 0.06));
      }
      // drums under the pedal: the procession's feet
      if (drum > 0) {
        if (pos === 0 || pos === 12) note(c, t, (v) => kick(v, t, 0.42 * drum));
        if (pos === 8 || pos === 16) note(c, t, (v) => tone(v, 'sine', 130, 84, t, 0.003, 0.2, 0.16 * drum));
        if (pos % 4 === 2) note(c, t, (v) => noiseHit(v, 'white', 'bandpass', 5200, 4600, 1.6, t, 0.002, 0.05, 0.035 * drum, v.out, c.rng));
      }
      // held notes throb for as long as their cell sounds
      if (pos % 4 === 0) {
        for (let k = hall.held.length - 1; k >= 0; k--) {
          const h = hall.held[k];
          if (now > h.to - 0.1) hall.held.splice(k, 1);
          else note(c, t, (v) => reed(v, mtof(M[h.voice]), t, bt * 0.95, 0.1));
        }
      }
    },
  };
}

// ------------------------------------------------------------------- events

export const CANTICLE_AUDIO: LevelAudio = {
  sfx: CANTICLE_SFX,
  songs: { br_canticle: makeCanticle },
  music: 'br_canticle',
  event(ev, sim, play) {
    const pan = (x: number) => clamp((x - sim.hero.x) / 520, -0.8, 0.8);
    const sound = (n: string, o?: { pan?: number; gain?: number; pitch?: number }) => play('br_canticle_' + n, o);
    if (ev.t === 'bossIntro' && ev.kind === KIND) {
      hall.held.length = 0;
      hall.singTo = 0;
      sound('entrance');
      return true;
    }
    if (ev.t === 'bossDown') {
      hall.held.length = 0;
      sound('defeat');
      return true;
    }
    if (ev.t === 'bossPhase') return true; // cant_phase speaks for it
    if (ev.t === 'death' && ev.kind === KIND) return true;
    if (ev.t === 'hazardHit' && ev.kind >= 700 && ev.kind < 800) return true;
    if (ev.t !== 'm') return false;
    switch (ev.k) {
      case 'cant_song': {
        if (!ev.a) return true;
        hall.singTo = clock() + C.lead + ev.a * C.light + C.gap + (ev.b === 2 ? 0 : (ev.a - 1) * C.step) + 0.5;
        sound(ev.b === 1 ? 'recall' : ev.b === 2 ? 'callall' : 'call');
        return true;
      }
      case 'cant_chord': {
        if (ev.a === ev.b) return true; // no chord could be sung
        hall.singTo = clock() + C.chordWarn + 0.5;
        sound('callall');
        for (const k of [ev.a, ev.b, ev.c]) sound('sing', { pitch: pitchOf(k), gain: 0.7 });
        return true;
      }
      case 'cant_light':
        if (ev.b !== HZ.chord) sound('sing', { pitch: pitchOf(ev.a), pan: pan(ev.x) });
        return true;
      case 'cant_erupt': {
        const many = ev.b === HZ.chord || ev.b === HZ.sustain;
        sound('erupt', { pitch: pitchOf(ev.a), pan: pan(ev.x), gain: many ? 0.62 : 1 });
        if (ev.c > 0) hall.held.push({ voice: ev.a, to: clock() + (ev.b === HZ.sustain ? C.sustainDur : C.heldDur) });
        return true;
      }
      case 'cant_heldEnd': {
        const i = hall.held.findIndex((h) => h.voice === ev.a);
        if (i >= 0) hall.held.splice(i, 1);
        return true;
      }
      case 'cant_hush':
        hall.held.length = 0;
        sound('hush', { pan: pan(ev.x) });
        return true;
      case 'cant_march':
        hall.singTo = clock() + 4.6;
        sound('call');
        return true;
      case 'cant_wake':
        sound('wake', { pitch: pitchOf(Math.min(5, ev.a - 1)) });
        return true;
      case 'cant_orbs':
        sound('orbs', { pan: pan(ev.x) });
        return true;
      case 'cant_orbGo':
        sound('orbgo', { pitch: pitchOf(ev.a), pan: pan(ev.x) });
        return true;
      case 'cant_step':
        sound('step', { pan: pan(ev.x), pitch: ev.a % 2 ? 1 : 0.89 });
        return true;
      case 'cant_phase':
        sound('phase');
        return true;
      default:
        return false;
    }
  },
};

// Procedural music: a small step sequencer plus five songs.
//
// A TrackPlayer owns one song and a gain node. The engine calls
// scheduleUntil() from a setInterval look-ahead loop (and the checker calls
// it once for 40 s on an OfflineAudioContext). Every note is its own Voice
// that disconnects itself when it ends, so nothing accumulates.
import {
  BELL, CELESTA, MUSICBOX, Voice, bell, brush, choirNote, clamp, fmBell, hat, kick, makeRng, mtof, padNote, pluck,
} from './synth';

export type SongName = string;

export interface StepCtx {
  ac: BaseAudioContext;
  out: AudioNode;
  /** Context time of this step. */
  t: number;
  /** Length of one step in seconds. */
  sd: number;
  /** Absolute step index since the track started. */
  step: number;
  /** Smoothed intensity 0..1. */
  inten: number;
  rng: () => number;
}

export interface Song {
  /** Tempo in beats per minute for a given intensity. */
  bpm(inten: number): number;
  /** Sequencer steps per beat (4 = 16ths, 2 = 8ths). */
  spb: number;
  /** Fade-in time of the track. */
  fadeIn: number;
  play(c: StepCtx): void;
}

/** Build one note (or a few nodes) as a self-cleaning Voice. */
export function note(c: StepCtx, t: number, build: (v: Voice) => void): void {
  const v = new Voice(c.ac, c.out, t);
  build(v);
  v.done();
}

const smooth = (x: number, a: number, b: number): number => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

// ---------------------------------------------------------------------------
// Harmony helpers.

/** Chord as [root pitch class, 'M' | 'm']. */
type Chord = readonly [number, 'M' | 'm'];
const chordPcs = ([r, q]: Chord): number[] => [r, (r + (q === 'M' ? 4 : 3)) % 12, (r + 7) % 12];

/** Voice a chord's pitch classes as MIDI notes inside [lo, lo + 12). */
function voice(ch: Chord, lo: number): number[] {
  return chordPcs(ch)
    .map((pc) => lo + ((pc - lo) % 12 + 12) % 12)
    .sort((a, b) => a - b);
}

/** Root of a chord as the MIDI note in [lo, lo + 12). */
const rootIn = (ch: Chord, lo: number): number => lo + ((ch[0] - lo) % 12 + 12) % 12;

// ---------------------------------------------------------------------------
// NIGHT: A minor, 32 bars, 4/4 in 16ths. Melody built from motif
// variations picked by a seeded generator each time round, so the tune keeps
// its shape (statement / answer / statement / cadence) but is never quite the
// same twice in a 10 minute run.

const Am: Chord = [9, 'm'], F: Chord = [5, 'M'], C: Chord = [0, 'M'], G: Chord = [7, 'M'];
const E: Chord = [4, 'M'], Dm: Chord = [2, 'm'];
const NIGHT_CHORDS: Chord[] = [
  Am, F, C, G, Am, F, G, E,
  Am, F, C, G, Dm, F, E, Am,
  Dm, Am, Dm, E, F, C, Dm, E,
  F, G, Am, C, Dm, F, E, E,
];
/** A natural minor, semitones above A. */
const AMIN = [0, 2, 3, 5, 7, 8, 10];
/** Pitch class to scale degree in A minor. */
const DEG: Record<number, number> = { 9: 0, 11: 1, 0: 2, 2: 3, 4: 4, 5: 5, 7: 6 };

/** Motif: [step, length in steps, scale degree relative to the chord root]. */
type Motif = ReadonlyArray<readonly [number, number, number]>;
const STATEMENTS: Motif[] = [
  [[0, 4, 4], [4, 2, 2], [6, 2, 3], [8, 8, 4]],
  [[0, 3, 0], [3, 1, 1], [4, 4, 2], [8, 4, 4], [12, 4, 2]],
  [[0, 2, 4], [2, 2, 5], [4, 4, 4], [8, 2, 2], [10, 2, 1], [12, 4, 0]],
  [[0, 6, 7], [6, 2, 6], [8, 4, 4], [12, 4, 2]],
  [[2, 2, 2], [4, 2, 4], [6, 2, 7], [8, 6, 6], [14, 2, 4]],
  [[0, 4, 2], [4, 4, 0], [8, 2, -1], [10, 2, 0], [12, 4, 2]],
  [[0, 2, 0], [2, 2, 2], [4, 2, 4], [6, 2, 2], [8, 8, 4]],
  [[0, 8, 4], [8, 4, 5], [12, 4, 4]],
];
const ANSWERS: Motif[] = [
  [[0, 4, 2], [4, 4, 1], [8, 8, 0]],
  [[0, 2, 4], [2, 2, 2], [4, 4, 0], [8, 4, -1], [12, 4, 0]],
  [[0, 6, 4], [6, 2, 2], [8, 8, 2]],
  [[4, 2, 4], [6, 2, 3], [8, 4, 2], [12, 4, 1]],
  [[0, 4, 7], [4, 4, 4], [8, 8, 2]],
  [[0, 3, 2], [3, 3, 4], [6, 2, 2], [8, 8, 0]],
];
const CADENCES: Motif[] = [
  [[0, 14, 0]],
  [[0, 4, 2], [4, 12, 0]],
  [[0, 8, 4], [8, 8, 2]],
  [[0, 4, 1], [4, 4, -1], [8, 8, 0]],
];

/** MIDI note for a melody degree over a chord (A minor, raised 7th over E). */
function nightMelodyNote(ch: Chord, deg: number): number {
  const rootDeg = DEG[ch[0]] ?? 0;
  // Keep the chord root between E4 and D5 so the line stays in one register.
  const base = rootDeg >= 4 ? rootDeg - 7 : rootDeg;
  const d = base + deg;
  const oct = Math.floor(d / 7);
  const pcDeg = ((d % 7) + 7) % 7;
  let m = 69 + 12 * oct + AMIN[pcDeg];
  if (ch === E && pcDeg === 6) m += 1; // G -> G# over the dominant
  return m;
}

function makeNight(seed: number): Song {
  let planLoop = -1;
  let plan: Motif[] = [];
  /** Choose the 32 bar motifs for one pass of the form. */
  const makePlan = (loop: number): Motif[] => {
    const r = makeRng(seed + loop * 7919);
    const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
    const out: Motif[] = [];
    const sA = pick(STATEMENTS);
    for (let sec = 0; sec < 4; sec++) {
      // Sections 1 and 2 share their opening statement (A, A'), so the tune
      // has a recognisable head; B and C get fresh material.
      const s1 = sec < 2 ? sA : pick(STATEMENTS);
      const s2 = pick(STATEMENTS);
      out.push(s1, pick(ANSWERS), s1, pick(CADENCES), s2, pick(ANSWERS), pick(STATEMENTS), pick(CADENCES));
    }
    return out;
  };
  return {
    spb: 4,
    fadeIn: 1,
    bpm: (i) => 88 + 24 * i,
    play(c) {
      const BAR = 16;
      const loop = Math.floor(c.step / (BAR * 32));
      if (loop !== planLoop) {
        planLoop = loop;
        plan = makePlan(loop);
      }
      const bar = Math.floor(c.step / BAR) % 32;
      const pos = c.step % BAR;
      const ch = NIGHT_CHORDS[bar];
      const i = c.inten;
      const { t, sd } = c;
      const barLen = sd * BAR;

      // Pad: one swell per bar.
      if (pos === 0) {
        const cut = 900 + 900 * i;
        for (const m of voice(ch, 55)) note(c, t, (v) => padNote(v, mtof(m), t, barLen * 0.35, barLen * 0.5, barLen * 0.6, 0.045, cut));
      }
      // Melody (celesta), always present; it is the tune.
      for (const [s, len, deg] of plan[bar]) {
        if (s !== pos) continue;
        const m = nightMelodyNote(ch, deg);
        const dur = len * sd + 0.4;
        note(c, t, (v) => fmBell(v, mtof(m), t, dur, 0.13, 4, 1.1));
      }
      // Pulse: soft 8th-note plucks of root / fifth / octave.
      if (pos % 2 === 0) {
        const r = rootIn(ch, 45);
        const seq = [0, 7, 12, 7];
        const m = r + seq[(pos / 2) % 4];
        const acc = pos % 8 === 0 ? 1 : 0.7;
        note(c, t, (v) => pluck(v, mtof(m), t, 0.22, 0.07 * acc * (1 - 0.3 * i), 0.8));
      }
      // Bass from intensity 0.2.
      const bassAmt = smooth(i, 0.15, 0.35);
      if (bassAmt > 0 && (pos === 0 || pos === 6 || pos === 8 || (i > 0.6 && pos === 14))) {
        const m = rootIn(ch, 33) + (pos === 14 ? 7 : 0);
        note(c, t, (v) => pluck(v, mtof(m + 12), t, 0.32, 0.24 * bassAmt, 1.6));
      }
      // Percussion from 0.45, busier from 0.8.
      const drAmt = smooth(i, 0.4, 0.55);
      if (drAmt > 0) {
        const busy = i > 0.8;
        if (pos === 0 || pos === 8 || (busy && pos === 10)) note(c, t, (v) => kick(v, t, 0.6 * drAmt));
        if (pos === 4 || pos === 12) note(c, t, (v) => brush(v, t, 0.22 * drAmt, v.out, c.rng));
        if (pos % 2 === 0 || busy) {
          const acc = pos % 4 === 2 ? 1 : 0.55;
          note(c, t, (v) => hat(v, t, 0.07 * acc * drAmt, 0.04, v.out, c.rng));
        }
      }
      // Counter arpeggio from 0.65: 16ths of chord tones, an octave up.
      const arpAmt = smooth(i, 0.6, 0.8);
      if (arpAmt > 0) {
        const tones = voice(ch, 67);
        const pat = [0, 1, 2, 3, 2, 1, 0, 1];
        const k = pat[pos % 8];
        const m = k === 3 ? tones[0] + 12 : tones[k];
        note(c, t, (v) => pluck(v, mtof(m), t, 0.13, 0.08 * arpAmt * (pos % 4 === 0 ? 1 : 0.7), 1.3, v.out, 'triangle'));
      }
      // Very late: a low choir doubling the chord root, for dread.
      const choirAmt = smooth(i, 0.85, 1);
      if (choirAmt > 0 && pos === 0 && bar % 2 === 0) {
        const m = rootIn(ch, 52);
        note(c, t, (v) => choirNote(v, mtof(m), t, barLen * 0.5, barLen, barLen * 0.6, 0.05 * choirAmt, 'oo'));
      }
    },
  };
}

// ---------------------------------------------------------------------------
// TITLE: D minor waltz, 66 BPM, music box over a soft pad.

const Dmin: Chord = [2, 'm'], Bb: Chord = [10, 'M'], Fm: Chord = [5, 'M'], Cm: Chord = [0, 'M'];
const Gm: Chord = [7, 'm'], A: Chord = [9, 'M'];
const TITLE_CHORDS: Chord[] = [Dmin, Bb, Fm, Cm, Dmin, Gm, A, A, Bb, Fm, Gm, Dmin, Bb, Cm, A, Dmin];
/** [8th step in bar, length in 8ths, MIDI]. */
const TITLE_MEL: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [[0, 2, 74], [2, 2, 77], [4, 2, 81]],
  [[0, 4, 82], [4, 1, 81], [5, 1, 79]],
  [[0, 2, 77], [2, 2, 81], [4, 2, 84]],
  [[0, 6, 79]],
  [[0, 2, 81], [2, 2, 77], [4, 2, 74]],
  [[0, 3, 79], [3, 1, 77], [4, 2, 74]],
  [[0, 2, 73], [2, 2, 76], [4, 2, 79]],
  [[0, 6, 76]],
  [[0, 2, 77], [2, 2, 82], [4, 2, 86]],
  [[0, 4, 84], [4, 2, 81]],
  [[0, 2, 79], [2, 2, 82], [4, 2, 79]],
  [[0, 4, 77], [4, 2, 74]],
  [[0, 2, 74], [2, 2, 77], [4, 2, 82]],
  [[0, 2, 79], [2, 2, 76], [4, 2, 72]],
  [[0, 3, 73], [3, 1, 74], [4, 2, 76]],
  [[0, 6, 74]],
];

function makeTitle(): Song {
  return {
    spb: 2,
    fadeIn: 1.5,
    bpm: () => 66,
    play(c) {
      const BAR = 6;
      const bar = Math.floor(c.step / BAR) % 16;
      const pass = Math.floor(c.step / (BAR * 16));
      const pos = c.step % BAR;
      const ch = TITLE_CHORDS[bar];
      const { t, sd } = c;
      if (pos === 0) {
        for (const m of voice(ch, 57)) note(c, t, (v) => padNote(v, mtof(m), t, 0.9, sd * BAR - 0.6, 1.4, 0.035, 900));
      }
      // Left-hand music box: root, then third/fifth on beats 2 and 3.
      if (pos % 2 === 0) {
        const vs = voice(ch, 62);
        const m = pos === 0 ? rootIn(ch, 50) : vs[pos / 2];
        note(c, t, (v) => bell(v, mtof(m), t, 0.9, 0.06, MUSICBOX));
      }
      for (const [s, len, m0] of TITLE_MEL[bar]) {
        if (s !== pos) continue;
        // Every other pass, a gentle grace note from above on long notes.
        if (pass % 2 === 1 && len >= 3 && c.rng() < 0.7) {
          const g = m0 + 2;
          note(c, t - 0.07, (v) => bell(v, mtof(g), t - 0.07, 0.4, 0.05, MUSICBOX));
        }
        note(c, t, (v) => bell(v, mtof(m0), t, len * sd + 0.9, 0.14, MUSICBOX));
      }
    },
  };
}

// ---------------------------------------------------------------------------
// BOSS: D phrygian-minor, 140 BPM, 16ths: driving ostinato, tolling bell,
// choir pad, drums; an eerie high line on the second half.

const Eb: Chord = [3, 'M'];
const BOSS_CHORDS: Chord[] = [Dmin, Dmin, Eb, Dmin, Dmin, Dmin, Bb, Cm, Dmin, Dmin, Eb, Dmin, Gm, Gm, A, A];
const OSTINATO = [0, 0, 12, 0, 1, 0, 12, 0, 0, 0, 12, 0, 3, 1, 0, -2];
const ACCENT = new Set([0, 3, 6, 8, 11, 14]);
const BOSS_HIGH: ReadonlyArray<number | null> = [81, 82, 81, 77, 79, 77, 74, 76];

function makeBoss(): Song {
  return {
    spb: 4,
    fadeIn: 0.6,
    bpm: () => 140,
    play(c) {
      const BAR = 16;
      const bar = Math.floor(c.step / BAR) % 16;
      const pos = c.step % BAR;
      const ch = BOSS_CHORDS[bar];
      const { t, sd } = c;
      const barLen = sd * BAR;
      // Ostinato (low plucked saw), accents in a 3-3-2 pattern.
      const r = rootIn(ch, 48);
      const m = r + OSTINATO[pos];
      const acc = ACCENT.has(pos) ? 1 : 0.6;
      note(c, t, (v) => pluck(v, mtof(m), t, 0.13, 0.12 * acc, 1.1));
      // Tolling low bell every two bars.
      if (pos === 0 && bar % 2 === 0) note(c, t, (v) => bell(v, mtof(rootIn(ch, 50)), t, 3.2, 0.3, BELL));
      // Choir pad per two bars.
      if (pos === 0 && bar % 2 === 0) {
        for (const n of voice(ch, 57)) note(c, t, (v) => choirNote(v, mtof(n), t, 0.4, barLen * 2 - 0.6, 0.7, 0.04, 'ah'));
      }
      // Drums.
      if (pos % 4 === 0) note(c, t, (v) => kick(v, t, 0.5));
      if (pos === 4 || pos === 12) note(c, t, (v) => brush(v, t, 0.2, v.out, c.rng));
      if (pos % 2 === 0) note(c, t, (v) => hat(v, t, pos % 4 === 2 ? 0.08 : 0.045, 0.04, v.out, c.rng));
      // Second half: a slow, high, moonlit line.
      if (bar >= 8 && pos === 0) {
        const hm = BOSS_HIGH[bar - 8];
        if (hm !== null) note(c, t, (v) => fmBell(v, mtof(hm), t, barLen, 0.09, 3.01, 1.4));
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Stingers. They play once at step 0, then leave a quiet ambience: a slow pad
// chord every 8 s (plus a stray music-box note for the victory).

function makeStinger(kind: 'victory' | 'defeat'): Song {
  const SD = 0.125; // 120 BPM in 16ths, only used to pace the ambience
  const START = Math.round((kind === 'victory' ? 6 : 5) / SD);
  const EVERY = Math.round(8 / SD);
  return {
    spb: 4,
    fadeIn: 0.05,
    bpm: () => 120,
    play(c) {
      const { t } = c;
      if (c.step === 0) {
        if (kind === 'victory') victoryStinger(c, t);
        else defeatStinger(c, t);
        return;
      }
      if (c.step >= START && (c.step - START) % EVERY === 0) {
        const ch: number[] = kind === 'victory' ? [60, 64, 67, 71] : [57, 60, 64, 71];
        const cut = kind === 'victory' ? 1100 : 650;
        for (const m of ch) note(c, t, (v) => padNote(v, mtof(m), t, 3, 2, 3.5, 0.025, cut));
        if (kind === 'victory') {
          const pent = [72, 74, 76, 79, 81, 84];
          const m = pent[Math.floor(c.rng() * pent.length)];
          note(c, t + 2, (v) => bell(v, mtof(m), t + 2, 1.2, 0.05, MUSICBOX));
        }
      }
    },
  };
}

function victoryStinger(c: StepCtx, t: number): void {
  // Bell arpeggio up, then F -> G -> C brass swells under a rising line.
  [72, 76, 79, 84].forEach((m, i) => note(c, t + i * 0.15, (v) => bell(v, mtof(m), t + i * 0.15, 0.9, 0.16, CELESTA)));
  note(c, t, (v) => kick(v, t, 0.4));
  const brass = (ms: number[], t0: number, hold: number, rel: number) => {
    for (const m of ms) note(c, t0, (v) => padNote(v, mtof(m), t0, 0.08, hold, rel, 0.05, 2400));
  };
  brass([53, 57, 60, 65], t + 0.6, 0.6, 0.4);
  brass([55, 59, 62, 67], t + 1.4, 0.6, 0.4);
  brass([48, 60, 64, 67, 72], t + 2.2, 2.0, 1.6);
  const line: Array<[number, number, number]> = [[0.6, 81, 0.8], [1.0, 84, 0.6], [1.4, 83, 0.8], [1.8, 86, 0.6], [2.2, 84, 2.6]];
  for (const [dt, m, d] of line) note(c, t + dt, (v) => fmBell(v, mtof(m), t + dt, d, 0.14, 4, 1.0));
  [2.0, 2.07, 2.14].forEach((dt) => note(c, t + dt, (v) => kick(v, t + dt, 0.25)));
  note(c, t + 2.2, (v) => kick(v, t + 2.2, 0.55));
  [84, 88, 91, 96].forEach((m, i) => note(c, t + 2.3 + i * 0.1, (v) => bell(v, mtof(m), t + 2.3 + i * 0.1, 1.2, 0.07, CELESTA)));
}

function defeatStinger(c: StepCtx, t: number): void {
  // A music-box phrase falling and slowing, over Am fading into a sad F minor.
  const notes: Array<[number, number]> = [[0, 76], [0.45, 74], [0.95, 72], [1.55, 71], [2.3, 69]];
  for (const [dt, m] of notes) note(c, t + dt, (v) => bell(v, mtof(m), t + dt, dt > 2 ? 2.4 : 1.0, 0.15, MUSICBOX));
  note(c, t + 2.3, (v) => bell(v, mtof(57), t + 2.3, 2.5, 0.12, BELL));
  for (const m of [57, 60, 64]) note(c, t, (v) => padNote(v, mtof(m), t, 0.5, 1.5, 0.8, 0.04, 900));
  for (const m of [53, 56, 60]) note(c, t + 2.1, (v) => padNote(v, mtof(m), t + 2.1, 0.6, 0.6, 2.0, 0.04, 650));
}

/** Songs a loaded mode brings with it (name -> factory). */
const EXTRA: Record<string, (seed: number) => Song> = {};

/** Adds a mode's songs and ambience beds while that mode is loaded. Returns the function that removes them. */
export function registerSongs(set: Record<string, (seed: number) => Song>): () => void {
  const names = Object.keys(set);
  for (const n of names) EXTRA[n] = set[n];
  return () => {
    for (const n of names) delete EXTRA[n];
  };
}

export function hasSong(name: SongName): boolean {
  return name in EXTRA || ['title', 'night', 'boss', 'victory', 'defeat'].includes(name);
}

/** One-shot tracks (they cut in fast and never loop). */
const STINGERS = new Set(['victory', 'defeat']);
export function registerStinger(name: string): void {
  STINGERS.add(name);
}
export const isStinger = (name: string): boolean => STINGERS.has(name);

export function makeSong(name: SongName, seed: number): Song {
  if (EXTRA[name]) return EXTRA[name](seed);
  switch (name) {
    case 'night':
      return makeNight(seed);
    case 'boss':
      return makeBoss();
    case 'victory':
    case 'defeat':
      return makeStinger(name);
    default:
      return makeTitle();
  }
}

// ---------------------------------------------------------------------------

export class TrackPlayer {
  readonly out: GainNode;
  private readonly song: Song;
  private next: number;
  private step = 0;
  private inten = 0;
  private readonly rng: () => number;
  private stopped = false;

  constructor(private readonly ac: BaseAudioContext, dest: AudioNode, readonly name: SongName, start: number, seed: number, inten: number) {
    this.song = makeSong(name, seed);
    this.rng = makeRng(seed ^ 0x9e37);
    this.inten = inten;
    this.out = ac.createGain();
    this.out.gain.setValueAtTime(0, start);
    this.out.gain.linearRampToValueAtTime(1, start + this.song.fadeIn);
    this.out.connect(dest);
    this.next = start;
  }

  /**
   * Schedule every step that starts before `until`. When `mute` is set the
   * sequence advances without creating nodes (music volume at zero).
   */
  scheduleUntil(until: number, targetInten: number, mute: boolean): void {
    if (this.stopped) return;
    // If the clock ran away from us (tab throttled), skip ahead instead of
    // firing a burst of late notes.
    const now = this.ac.currentTime;
    if (this.next < now - 0.2) this.next = now + 0.05;
    let guard = 0;
    while (this.next < until && guard++ < 256) {
      // Intensity glides so layers fade in rather than switch.
      this.inten += (clamp(targetInten, 0, 1) - this.inten) * 0.05;
      const sd = 60 / this.song.bpm(this.inten) / this.song.spb;
      if (!mute) {
        this.song.play({ ac: this.ac, out: this.out, t: this.next, sd, step: this.step, inten: this.inten, rng: this.rng });
      }
      this.step++;
      this.next += sd;
    }
  }

  /** Fade out over `dur` seconds and stop scheduling. */
  fadeOut(dur: number): void {
    if (this.stopped) return;
    this.stopped = true;
    const now = this.ac.currentTime;
    const g = this.out.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + dur);
  }

  dispose(): void {
    this.stopped = true;
    try {
      this.out.disconnect();
    } catch {
      /* ignore */
    }
  }
}

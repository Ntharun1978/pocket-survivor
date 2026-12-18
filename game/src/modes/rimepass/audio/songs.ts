// The Rimepass: music and ambience. Step-sequencer songs in the same shape as
// src/audio/music.ts (a Song plays one step at a time; c.inten is the
// smoothed music intensity 0..1). The mode registers RIME_SONGS with
// registerSongs() and each name in RIME_STINGERS with registerStinger().
//
//   rp_climb   run music: 6/8, D Dorian, frame drum, reed drone and melody
//   rp_gate    mid-boss: 5/4, C minor, ostinato and heavy drum
//   rp_coil    final boss: 8/8 (3+3+2), B minor, choir and icy ostinato
//   rp_wind    ambience bed: wind and the odd creak of ice
//   rp_summit  victory stinger (the great fire catches)
//   rp_frozen  defeat stinger (the line freezes)
import { note, type Song, type StepCtx } from '../../../audio/music';
import { choirNote, clamp, makeRng, mtof, padNote, tone } from '../../../audio/synth';
import { brass, frameDrum, glass, iron, reed, rimTap, strum, whoomph, windGrain } from './sfx';

const smooth = (x: number, a: number, b: number): number => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

/** Chord as [root pitch class, 'M' | 'm']. */
type Chord = readonly [number, 'M' | 'm'];
const pcs = ([r, q]: Chord): number[] => [r, (r + (q === 'M' ? 4 : 3)) % 12, (r + 7) % 12];
/** Chord tones as MIDI notes inside [lo, lo + 12), sorted. */
const voicing = (ch: Chord, lo: number): number[] => pcs(ch).map((pc) => lo + ((pc - lo) % 12 + 12) % 12).sort((a, b) => a - b);
const rootIn = (ch: Chord, lo: number): number => lo + ((ch[0] - lo) % 12 + 12) % 12;

/** A melody bar: [position, length, MIDI] in the song's own grid unit. */
type Bar = ReadonlyArray<readonly [number, number, number]>;

// ---------------------------------------------------------------------------
// rp_climb: 6/8 in D Dorian, 32 bars (4 sections of 8). The beat is the dotted
// quarter (66-72 per minute: a steady uphill walk), 6 sixteenths per beat, 12
// per bar. Melody positions are in eighths (0..5).

const Dm: Chord = [2, 'm'], G: Chord = [7, 'M'], C: Chord = [0, 'M'], Am: Chord = [9, 'm'];
const F: Chord = [5, 'M'], Em: Chord = [4, 'm'];
const CLIMB_CHORDS: Chord[] = [
  Dm, Dm, G, Dm, C, Am, G, Dm,
  Dm, Dm, G, Dm, F, C, G, Am,
  F, G, Am, Am, F, G, C, Am,
  Dm, Em, F, G, Am, G, C, Dm,
];

/** Two versions of each 8-bar section; each pass picks one per section. */
const CLIMB_MEL: ReadonlyArray<readonly [Bar[], Bar[]]> = [
  [
    [
      [[0, 2, 62], [2, 1, 65], [3, 2, 69], [5, 1, 67]], [[0, 3, 65], [3, 3, 62]],
      [[0, 2, 67], [2, 1, 71], [3, 2, 74], [5, 1, 72]], [[0, 6, 69]],
      [[0, 2, 67], [2, 1, 64], [3, 2, 67], [5, 1, 69]], [[0, 3, 72], [3, 2, 71], [5, 1, 69]],
      [[0, 2, 67], [2, 1, 65], [3, 3, 64]], [[0, 6, 62]],
    ],
    [
      [[0, 1, 62], [1, 1, 64], [2, 1, 65], [3, 2, 69], [5, 1, 71]], [[0, 2, 72], [2, 1, 71], [3, 3, 69]],
      [[0, 2, 71], [2, 1, 67], [3, 3, 74]], [[0, 3, 72], [3, 3, 69]],
      [[0, 2, 67], [2, 1, 69], [3, 2, 72], [5, 1, 71]], [[0, 3, 69], [3, 3, 64]],
      [[0, 2, 67], [2, 1, 65], [3, 2, 64], [5, 1, 60]], [[0, 6, 62]],
    ],
  ],
  [
    [
      [[3, 1, 69], [4, 1, 71], [5, 1, 72]], [[0, 3, 74], [3, 2, 72], [5, 1, 71]],
      [[0, 2, 71], [2, 1, 67], [3, 3, 62]], [[0, 2, 65], [2, 1, 64], [3, 3, 62]],
      [[0, 2, 65], [2, 1, 69], [3, 2, 72], [5, 1, 74]], [[0, 3, 76], [3, 2, 74], [5, 1, 72]],
      [[0, 2, 71], [2, 1, 72], [3, 2, 74], [5, 1, 71]], [[0, 6, 69]],
    ],
    [
      [[0, 3, 62], [3, 3, 69]], [[0, 2, 74], [2, 1, 72], [3, 2, 69], [5, 1, 67]],
      [[0, 6, 71]], [[0, 2, 69], [2, 1, 65], [3, 3, 62]],
      [[0, 3, 72], [3, 2, 69], [5, 1, 65]], [[0, 3, 67], [3, 3, 64]],
      [[0, 2, 62], [2, 1, 67], [3, 3, 71]], [[0, 3, 69], [3, 3, 64]],
    ],
  ],
  [
    [
      [[0, 2, 72], [2, 1, 74], [3, 3, 76]], [[0, 2, 74], [2, 1, 72], [3, 3, 71]],
      [[0, 3, 72], [3, 2, 69], [5, 1, 72]], [[0, 6, 76]],
      [[0, 2, 77], [2, 1, 76], [3, 2, 74], [5, 1, 72]], [[0, 3, 74], [3, 2, 71], [5, 1, 67]],
      [[0, 2, 72], [2, 1, 74], [3, 3, 76]], [[0, 6, 69]],
    ],
    [
      [[0, 1, 69], [1, 1, 72], [2, 1, 74], [3, 3, 76]], [[0, 3, 74], [3, 3, 71]],
      [[0, 2, 69], [2, 1, 71], [3, 2, 72], [5, 1, 76]], [[0, 3, 74], [3, 3, 72]],
      [[0, 2, 72], [2, 1, 69], [3, 3, 65]], [[0, 2, 67], [2, 1, 71], [3, 3, 74]],
      [[0, 3, 76], [3, 2, 74], [5, 1, 72]], [[0, 6, 69]],
    ],
  ],
  [
    [
      [[0, 3, 69], [3, 3, 65]], [[0, 2, 67], [2, 1, 64], [3, 3, 71]],
      [[0, 2, 69], [2, 1, 65], [3, 3, 72]], [[0, 3, 71], [3, 2, 74], [5, 1, 71]],
      [[0, 2, 72], [2, 1, 71], [3, 3, 69]], [[0, 2, 67], [2, 1, 71], [3, 3, 67]],
      [[0, 2, 64], [2, 1, 67], [3, 2, 64], [5, 1, 60]], [[0, 6, 62]],
    ],
    [
      [[0, 6, 69]], [[0, 6, 67]],
      [[0, 3, 65], [3, 3, 69]], [[0, 6, 71]],
      [[0, 3, 72], [3, 3, 69]], [[0, 3, 67], [3, 3, 71]],
      [[0, 3, 72], [3, 2, 67], [5, 1, 64]], [[0, 6, 62]],
    ],
  ],
];
/** Plucked-string figure over a bar (eighth index -> chord-tone index; 3 = octave root). */
const CLIMB_ARP = [0, 2, 1, 3, 2, 1];

function makeClimb(seed: number): Song {
  let planLoop = -1;
  /** Per section: which version (0/1), or -1 for a rest (drone and drum only). */
  let plan: number[] = [];
  return {
    spb: 6,
    fadeIn: 1.5,
    bpm: (i) => 66 + 6 * i,
    play(c) {
      const BAR = 12;
      const loop = Math.floor(c.step / (BAR * 32));
      if (loop !== planLoop) {
        planLoop = loop;
        const r = makeRng(seed + loop * 4801);
        // First pass is always the plain statement; afterwards anything goes,
        // and section 3 or 4 may drop the tune for a breather.
        plan = [0, 1, 2, 3].map((s) => (loop === 0 && s === 0 ? 0 : (s >= 2 && r() < 0.2 ? -1 : r() < 0.5 ? 0 : 1)));
      }
      const bar = Math.floor(c.step / BAR) % 32;
      const pos = c.step % BAR;
      const sec = bar >> 3;
      const ch = CLIMB_CHORDS[bar];
      const i = c.inten;
      const { t, sd } = c;
      const barLen = sd * BAR;
      const e8 = sd * 2;

      // Drone: D and A on a low reed, one long breath every two bars.
      if (pos === 0 && bar % 2 === 0) {
        for (const [m, pk] of [[38, 0.07], [45, 0.05]] as const) {
          note(c, t, (v) => reed(v, mtof(m), t, barLen * 0.5, barLen * 1.1, barLen * 0.6, pk, 0.55 + 0.35 * i, v.out, c.rng, false));
        }
      }

      // Frame drum: thump on 1, rim on 2 even at rest; busier with intensity.
      const busy = smooth(i, 0.2, 0.45);
      const drive = smooth(i, 0.55, 0.8);
      const full = smooth(i, 0.8, 0.95);
      if (pos === 0) note(c, t, (v) => frameDrum(v, t, 0.42 + 0.15 * drive, 88, c.rng));
      if (pos === 6) note(c, t, (v) => (busy > 0.5 ? frameDrum(v, t, 0.26 * busy, 96, c.rng) : rimTap(v, t, 0.09, c.rng)));
      if (busy > 0 && (pos === 4 || pos === 10)) note(c, t, (v) => rimTap(v, t, 0.1 * busy, c.rng));
      if (drive > 0 && (pos === 2 || pos === 8)) note(c, t, (v) => rimTap(v, t, 0.07 * drive, c.rng, 1.15));
      if (drive > 0 && (pos === 3 || pos === 9 || (full > 0 && pos % 2 === 1))) note(c, t, (v) => rimTap(v, t, 0.035 * drive, c.rng, 1.3));
      if (full > 0 && (pos === 4 || pos === 10)) note(c, t, (v) => frameDrum(v, t, 0.2 * full, 110, c.rng));

      // Bass: chord root on a soft low string from the middle of the range.
      const bass = smooth(i, 0.3, 0.55);
      if (bass > 0 && (pos === 0 || (pos === 8 && drive > 0.3))) {
        const m = rootIn(ch, 38) + (pos === 8 ? 7 : 0);
        note(c, t, (v) => strum(v, mtof(m), t, 0.6, 0.12 * bass));
      }

      // Plucked strings: an eighth-note figure on the chord, joining later.
      const pl = smooth(i, 0.35, 0.6);
      if (pl > 0 && pos % 2 === 0) {
        const vs = voicing(ch, 55);
        const k = CLIMB_ARP[pos / 2];
        const m = k === 3 ? vs[0] + 12 : vs[k];
        note(c, t, (v) => strum(v, mtof(m), t, 0.35, 0.06 * pl * (pos === 0 ? 1 : 0.75)));
      }

      // Melody on the reed, fading in from low intensity.
      const mel = smooth(i, 0.12, 0.4);
      const ver = plan[sec];
      if (mel > 0 && ver >= 0) {
        for (const [s, len, m] of CLIMB_MEL[sec][ver][bar % 8]) {
          if (s * 2 !== pos) continue;
          const dur = len * e8;
          note(c, t, (v) => reed(v, mtof(m), t, 0.05, Math.max(0.05, dur - 0.08), 0.22, 0.1 * mel, 1.1, v.out, c.rng));
        }
      }
      // Below that, a quiet two-note horn call every eight bars keeps the open road company.
      if (mel < 1 && bar % 8 === 4 && pos === 0) {
        const amt = 1 - mel;
        note(c, t, (v) => reed(v, mtof(57), t, 0.08, e8 * 2 - 0.1, 0.2, 0.06 * amt, 0.9, v.out, c.rng));
        note(c, t + e8 * 3, (v) => reed(v, mtof(62), t + e8 * 3, 0.1, e8 * 5, 0.6, 0.06 * amt, 0.9, v.out, c.rng));
      }

      // Counter-line: a second, softer reed holding chord tones up high.
      const ctr = smooth(i, 0.65, 0.9);
      if (ctr > 0 && (pos === 0 || pos === 6)) {
        const vs = voicing(ch, 69);
        const m = pos === 0 ? vs[1] : vs[2];
        note(c, t, (v) => reed(v, mtof(m), t, 0.15, barLen * 0.5 - 0.25, 0.3, 0.045 * ctr, 0.8, v.out, c.rng, false));
      }
    },
  };
}

// ---------------------------------------------------------------------------
// rp_gate: 5/4 in C minor, 126 BPM in 16ths (20 steps a bar), 16 bars.
// Eighths group 3+3+2+2; the ostinato and the drum lean on that.

const Cm: Chord = [0, 'm'], Ab: Chord = [8, 'M'], GM: Chord = [7, 'M'], Fm: Chord = [5, 'm'];
const Eb: Chord = [3, 'M'], Bb: Chord = [10, 'M'];
const GATE_CHORDS: Chord[] = [Cm, Cm, Ab, GM, Cm, Cm, Fm, GM, Ab, Eb, Fm, Cm, Ab, Bb, GM, GM];
/** Ostinato in eighths: semitones above the chord root ('3' becomes the chord's third). */
const GATE_OST = [0, 12, 7, 0, 12, 8, 0, 3, 7, 3];
const GATE_ACC = new Set([0, 3, 6, 8]);
/** Horn melody for bars 8-15, positions/lengths in 16ths. */
const GATE_MEL: Bar[] = [
  [[0, 8, 72], [8, 4, 70], [12, 8, 68]],
  [[0, 12, 67], [12, 8, 70]],
  [[0, 8, 68], [8, 4, 67], [12, 8, 65]],
  [[0, 20, 67]],
  [[0, 8, 72], [8, 4, 75], [12, 8, 74]],
  [[0, 12, 74], [12, 8, 70]],
  [[0, 8, 71], [8, 4, 72], [12, 8, 74]],
  [[0, 20, 71]],
];

function makeGate(): Song {
  return {
    spb: 4,
    fadeIn: 0.6,
    bpm: () => 126,
    play(c) {
      const BAR = 20;
      const bar = Math.floor(c.step / BAR) % 16;
      const pos = c.step % BAR;
      const ch = GATE_CHORDS[bar];
      const i = c.inten;
      const { t, sd } = c;
      const barLen = sd * BAR;

      // Ostinato on low strings, eighths.
      if (pos % 2 === 0) {
        const e = pos / 2;
        let off = GATE_OST[e];
        if (off === 3 && ch[1] === 'M') off = 4;
        const m = rootIn(ch, 36) + off;
        const acc = GATE_ACC.has(e) ? 1 : 0.6;
        note(c, t, (v) => strum(v, mtof(m), t, 0.2, 0.11 * acc));
      }
      // Drums: deep frame drum on the group starts, rims between, iron on 3.
      if (pos === 0) note(c, t, (v) => frameDrum(v, t, 0.6, 70, c.rng));
      if (pos === 6 || pos === 16) note(c, t, (v) => frameDrum(v, t, 0.4, 82, c.rng));
      if (pos === 12) {
        note(c, t, (v) => frameDrum(v, t, 0.45, 76, c.rng));
        note(c, t, (v) => iron(v, 196, t, 0.35, 0.07, c.rng));
      }
      if (pos % 2 === 0 && ![0, 6, 12, 16].includes(pos)) note(c, t, (v) => rimTap(v, t, 0.09, c.rng));
      if (i > 0.5 && pos % 2 === 1) note(c, t, (v) => rimTap(v, t, 0.04 * smooth(i, 0.5, 0.8), c.rng, 1.3));
      // Low horn pedal and stab every bar; a reed pad every two.
      if (pos === 0) {
        const r = rootIn(ch, 36);
        note(c, t, (v) => reed(v, mtof(r), t, 0.03, 0.12, 0.15, 0.08, 1.3, v.out, c.rng, false));
        note(c, t, (v) => reed(v, mtof(r + 7), t, 0.03, 0.12, 0.15, 0.06, 1.3, v.out, c.rng, false));
        if (bar % 2 === 0) for (const m of voicing(ch, 55)) note(c, t, (v) => padNote(v, mtof(m), t, 0.4, barLen * 2 - 0.8, 0.6, 0.03, 800));
      }
      // Second half: the horn takes the tune, the octave below doubling it.
      if (bar >= 8) {
        for (const [s, len, m] of GATE_MEL[bar - 8]) {
          if (s !== pos) continue;
          const dur = len * sd;
          note(c, t, (v) => reed(v, mtof(m), t, 0.06, dur - 0.12, 0.25, 0.1, 1.2, v.out, c.rng));
          note(c, t, (v) => reed(v, mtof(m - 12), t, 0.06, dur - 0.12, 0.25, 0.06, 1, v.out, c.rng, false));
        }
      }
      // First half: icy pings answering the accents.
      if (bar < 8 && (pos === 7 || pos === 13)) {
        const vs = voicing(ch, 84);
        note(c, t, (v) => glass(v, mtof(vs[pos === 7 ? 2 : 1]), t, 0.25, 0.035));
      }
    },
  };
}

// ---------------------------------------------------------------------------
// rp_coil: 8/8 (3+3+2) in B minor, 70 BPM quarters in 16ths: 16 steps, about
// 3.4 s a bar, 16 bars. Phases of the fight raise the layers.

const Bm: Chord = [11, 'm'], GC: Chord = [7, 'M'], Emc: Chord = [4, 'm'];
const Fs: Chord = [6, 'M'], D: Chord = [2, 'M'];
const COIL_CHORDS: Chord[] = [Bm, Bm, GC, GC, Emc, Emc, Fs, Fs, Bm, Bm, D, D, GC, Emc, Fs, Fs];
/** Icy ostinato over 16ths in 6+6+4: chord-tone indexes (3 = octave root). */
const COIL_ICE = [0, 2, 1, 2, 1, 2, 0, 2, 1, 2, 1, 2, 3, 2, 1, 2];
const COIL_MEL: Bar[] = [
  [[0, 12, 66], [12, 4, 69]],
  [[0, 6, 71], [6, 6, 69], [12, 4, 66]],
  [[0, 16, 67]],
  [[0, 6, 71], [6, 6, 74], [12, 4, 71]],
  [[0, 12, 76], [12, 4, 74]],
  [[0, 6, 71], [6, 6, 67], [12, 4, 64]],
  [[0, 12, 66], [12, 4, 70]],
  [[0, 16, 73]],
  [[0, 6, 74], [6, 6, 73], [12, 4, 71]],
  [[0, 16, 66]],
  [[0, 6, 69], [6, 6, 74], [12, 4, 78]],
  [[0, 12, 76], [12, 4, 74]],
  [[0, 12, 74], [12, 4, 71]],
  [[0, 6, 67], [6, 6, 71], [12, 4, 76]],
  [[0, 12, 73], [12, 4, 70]],
  [[0, 16, 66]],
];
/** Low-string pulse in eighths, 3+3+2: semitones above the root. */
const COIL_LOW = [0, 0, 7, 0, 0, 7, 12, 10];

function makeCoil(): Song {
  return {
    spb: 4,
    fadeIn: 1,
    bpm: () => 70,
    play(c) {
      const BAR = 16;
      const bar = Math.floor(c.step / BAR) % 16;
      const pos = c.step % BAR;
      const ch = COIL_CHORDS[bar];
      const i = c.inten;
      const { t, sd } = c;
      const barLen = sd * BAR;
      const p2 = smooth(i, 0.25, 0.45);
      const p3 = smooth(i, 0.55, 0.75);
      const p4 = smooth(i, 0.82, 0.97);

      // Deep drum on the 3+3+2 group starts.
      const dr = 0.75 + 0.25 * p3;
      if (pos === 0) note(c, t, (v) => frameDrum(v, t, 0.6 * dr, 52, c.rng));
      if (pos === 6) note(c, t, (v) => frameDrum(v, t, 0.4 * dr, 58, c.rng));
      if (pos === 12) note(c, t, (v) => frameDrum(v, t, 0.45 * dr, 55, c.rng));
      if (p3 > 0 && (pos === 3 || pos === 9 || pos === 14)) note(c, t, (v) => rimTap(v, t, 0.08 * p3, c.rng, 0.9));
      if (p4 > 0) {
        if (pos === 10 || pos === 15) note(c, t, (v) => frameDrum(v, t, 0.35 * p4, 64, c.rng));
        if (pos % 2 === 1) note(c, t, (v) => rimTap(v, t, 0.035 * p4, c.rng, 1.2));
        if (pos === 0 && bar % 2 === 1) note(c, t, (v) => iron(v, 123, t, 0.9, 0.08 * p4, c.rng));
      }
      // Choir: a held chord per bar ('oo' early, opening to 'ah' later).
      if (pos === 0) {
        const vow = i > 0.5 ? 'ah' : 'oo';
        for (const m of voicing(ch, 52)) note(c, t, (v) => choirNote(v, mtof(m), t, 0.9, barLen - 1.2, 1.1, 0.035 + 0.02 * p3, vow));
        note(c, t, (v) => reed(v, mtof(rootIn(ch, 31)), t, 0.6, barLen - 0.7, 0.9, 0.07, 0.6, v.out, c.rng, false));
        if (p4 > 0) note(c, t, (v) => choirNote(v, mtof(rootIn(ch, 64)), t, 0.9, barLen - 1.2, 1.1, 0.04 * p4, 'ah'));
      }
      // Icy high ostinato: eighths from the start, every 16th once the fight heats up.
      if (pos % 2 === 0 || p2 > 0) {
        const vs = voicing(ch, 83);
        const k = COIL_ICE[pos];
        const m = k === 3 ? vs[0] + 12 : vs[k];
        const amt = pos % 2 === 0 ? 1 : p2;
        const acc = pos === 0 || pos === 6 || pos === 12 ? 1 : 0.65;
        note(c, t, (v) => glass(v, mtof(m), t, 0.3, 0.04 * amt * acc));
      }
      // Phase 2: low strings pulse.
      if (p2 > 0 && pos % 2 === 0) {
        const m = rootIn(ch, 35) + COIL_LOW[pos / 2];
        const acc = pos === 0 || pos === 6 || pos === 12 ? 1 : 0.6;
        note(c, t, (v) => strum(v, mtof(m), t, 0.3, 0.13 * p2 * acc));
      }
      // Phase 3: the horn melody (phase 4 doubles it an octave down).
      if (p3 > 0) {
        for (const [s, len, m] of COIL_MEL[bar]) {
          if (s !== pos) continue;
          const dur = len * sd;
          note(c, t, (v) => reed(v, mtof(m), t, 0.12, dur - 0.3, 0.4, 0.13 * p3, 1.1, v.out, c.rng));
          if (p4 > 0) note(c, t, (v) => brass(v, mtof(m - 12), t, 0.15, dur - 0.35, 0.4, 0.035 * p4, 0.8));
        }
      }
    },
  };
}

// ---------------------------------------------------------------------------
// rp_wind: ambience. One overlapping wind grain every 2 s (each 4 s long, so
// the triangle envelopes sum to a steady bed), a slow gust cycle on top, and
// now and then the creak of ice far off. Never repeats, never seams.

function makeWind(seed: number): Song {
  const r = makeRng(seed ^ 0x51ce);
  // Two incommensurate gust cycles give a slow, irregular breathing.
  const ph1 = r() * Math.PI * 2;
  const ph2 = r() * Math.PI * 2;
  let lastCreak = -10;
  return {
    spb: 1,
    fadeIn: 3,
    bpm: () => 30,
    play(c) {
      const { t, sd, step } = c;
      const i = c.inten;
      const gust = 0.55 + 0.3 * Math.sin(step * 0.37 + ph1) + 0.15 * Math.sin(step * 0.13 + ph2) + 0.15 * (c.rng() - 0.5);
      const g = clamp(gust, 0.25, 1.1);
      const dur = sd * 2;
      // Body: low-mid band, louder and higher with the frost.
      const lo = 220 + 260 * i;
      const hi = lo * (1.4 + 0.9 * g);
      note(c, t, (v) => {
        windGrain(v, t, dur, (0.22 + 0.22 * i) * g, lo, hi, 0.7, c.rng);
        // Air: a thin band of white noise up high.
        windGrain(v, t, dur, (0.02 + 0.04 * i) * g, 2400 + 1600 * i, 4200 + 2000 * i, 1.4, c.rng, 'white');
      });
      // A whistle in the rocks once it blows hard.
      const wh = smooth(i, 0.35, 0.8) * smooth(g, 0.6, 0.9);
      if (wh > 0) {
        const f = 650 + 500 * i + 250 * c.rng();
        note(c, t, (v) => windGrain(v, t, dur, 0.06 * wh, f, f * 1.25, 11, c.rng));
      }
      // Very occasional ice creak in the distance (about once a minute).
      if (step - lastCreak > 12 && c.rng() < 0.05) {
        lastCreak = step;
        const tt = t + c.rng() * sd;
        note(c, tt, (v) => {
          const eg = v.gain(0);
          eg.gain.setValueAtTime(0, tt);
          eg.gain.linearRampToValueAtTime(0.07, tt + 0.3);
          eg.gain.linearRampToValueAtTime(0, tt + 0.9);
          const bp = v.filter('bandpass', 520, 6, eg);
          const o = v.osc('sawtooth', 22, tt, tt + 0.92, bp);
          o.frequency.setValueAtTime(22, tt);
          o.frequency.linearRampToValueAtTime(38, tt + 0.9);
          tone(v, 'sine', 1300, 160, tt + 0.6, 0.001, 0.25, 0.035, v.out, 0.15);
        });
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Stingers: everything at step 0, then a quiet tail (a low pad every 8 s).

function makeRimeStinger(kind: 'summit' | 'frozen'): Song {
  const SD = 0.125;
  const START = Math.round((kind === 'summit' ? 7.5 : 5.5) / SD);
  const EVERY = Math.round(8 / SD);
  return {
    spb: 4,
    fadeIn: 0.05,
    bpm: () => 120,
    play(c) {
      const { t } = c;
      if (c.step === 0) {
        if (kind === 'summit') summit(c, t);
        else frozen(c, t);
        return;
      }
      if (c.step >= START && (c.step - START) % EVERY === 0) {
        if (kind === 'summit') {
          for (const m of [50, 57, 62, 66]) note(c, t, (v) => padNote(v, mtof(m), t, 3, 2, 3.5, 0.022, 1000));
          note(c, t + 1, (v) => iron(v, mtof(86), t + 1, 1.2, 0.03, c.rng));
        } else {
          for (const m of [50, 57, 64]) note(c, t, (v) => padNote(v, mtof(m), t, 3, 2, 3.5, 0.02, 600));
          note(c, t + 2, (v) => glass(v, mtof(93), t + 2, 1.5, 0.02));
        }
      }
    },
  };
}

function summit(c: StepCtx, t: number): void {
  const k = { p: 1, rnd: c.rng, step: 0 };
  // The fire catches.
  note(c, t, (v) => whoomph(v, t, 0.45, 1.0, k, 2400));
  note(c, t, (v) => frameDrum(v, t, 0.6, 70, c.rng));
  // Rising horn figure in D major (the climb's Dorian, resolved).
  const rise: Array<[number, number, number]> = [[0.35, 62, 0.3], [0.65, 66, 0.3], [0.95, 69, 0.3], [1.25, 74, 0.5], [1.75, 76, 0.5], [2.25, 78, 2.2]];
  for (const [dt, m, d] of rise) note(c, t + dt, (v) => reed(v, mtof(m), t + dt, 0.05, d, 0.6, 0.12, 1.3, v.out, c.rng));
  // Brass swells: G -> A -> D (with an added ninth), the last held and bright.
  const chord = (ms: number[], t0: number, a: number, hold: number, rel: number, pk: number, br: number) => {
    for (const m of ms) note(c, t0, (v) => brass(v, mtof(m), t0, a, hold, rel, pk, br));
  };
  chord([43, 55, 59, 62], t + 0.35, 0.4, 0.4, 0.3, 0.04, 0.9);
  chord([45, 57, 61, 64], t + 1.25, 0.4, 0.5, 0.3, 0.04, 1);
  chord([38, 50, 57, 62, 66, 69, 76], t + 2.25, 0.25, 2.4, 2.2, 0.04, 1.3);
  // Drum roll into the chord.
  [1.8, 1.92, 2.03, 2.13].forEach((dt, n) => note(c, t + dt, (v) => frameDrum(v, t + dt, 0.25 + n * 0.06, 85, c.rng)));
  note(c, t + 2.25, (v) => frameDrum(v, t + 2.25, 0.7, 62, c.rng));
  // Sparks of iron and a warm roar under it all.
  [86, 90, 93, 98].forEach((m, n) => note(c, t + 2.35 + n * 0.12, (v) => iron(v, mtof(m), t + 2.35 + n * 0.12, 1.4, 0.05, c.rng)));
  note(c, t + 2.25, (v) => windGrain(v, t + 2.25, 4.4, 0.12, 300, 700, 0.6, c.rng));
}

function frozen(c: StepCtx, t: number): void {
  // A falling reed line, slowing as it goes.
  const line: Array<[number, number, number]> = [[0, 69, 0.3], [0.4, 67, 0.35], [0.85, 65, 0.4], [1.35, 64, 0.5], [1.95, 62, 1.3]];
  for (const [dt, m, d] of line) note(c, t + dt, (v) => reed(v, mtof(m), t + dt, 0.05, d, 0.45, 0.11, 0.9, v.out, c.rng));
  note(c, t, (v) => reed(v, mtof(38), t, 0.4, 2.2, 1.6, 0.07, 0.5, v.out, c.rng, false));
  // It freezes: a thin glassy cluster swelling in, beating slowly.
  for (const [m, pk] of [[93, 0.022], [94, 0.018], [95, 0.016], [98, 0.012]] as const) {
    note(c, t + 2.1, (v) => {
      const g = v.gain(0);
      g.gain.setValueAtTime(0, t + 2.1);
      g.gain.linearRampToValueAtTime(pk, t + 3.1);
      g.gain.setValueAtTime(pk, t + 3.6);
      g.gain.linearRampToValueAtTime(0, t + 5.0);
      v.osc('sine', mtof(m), t + 2.1, t + 5.02, g);
    });
  }
  note(c, t + 2.1, (v) => glass(v, mtof(93), t + 2.1, 1.5, 0.05));
  // And the wind takes over.
  note(c, t + 0.5, (v) => windGrain(v, t + 0.5, 4.5, 0.3, 250, 900, 0.7, c.rng));
  note(c, t + 1.5, (v) => windGrain(v, t + 1.5, 3.5, 0.04, 2500, 4200, 1.4, c.rng, 'white'));
}

/** Every Rimepass track; the mode passes this to registerSongs(). */
export const RIME_SONGS: Record<string, (seed: number) => Song> = {
  rp_climb: makeClimb,
  rp_gate: () => makeGate(),
  rp_coil: () => makeCoil(),
  rp_wind: makeWind,
  rp_summit: () => makeRimeStinger('summit'),
  rp_frozen: () => makeRimeStinger('frozen'),
};

/** The one-shot tracks above (register each with registerStinger()). */
export const RIME_STINGERS: string[] = ['rp_summit', 'rp_frozen'];

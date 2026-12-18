// Test page for tools/audio-check.mjs (never shipped). Renders every effect
// and music track through OfflineAudioContext, measures them, draws a
// contact sheet, and stress-tests the live engine.
import { AudioEngine, VOICE_CAP, type SfxName } from './audio';
import { SPECS, buildSfx, registerSfx } from './sfx';
import { TrackPlayer, registerSongs, registerStinger, type SongName } from './music';
import { createMixChain, makeRng } from './synth';
import { RIME_SFX } from '../modes/rimepass/audio/sfx';
import { RIME_SONGS, RIME_STINGERS } from '../modes/rimepass/audio/songs';

// Mode 2 (the Rimepass) brings its own effects and songs: register them so
// they are rendered, measured and stress-tested alongside the built-in ones.
registerSfx(RIME_SFX);
registerSongs(RIME_SONGS);
for (const n of RIME_STINGERS) registerStinger(n);
/** Every effect name, built-in and registered. */
const SFX_NAMES = Object.keys(SPECS);

const SR = 44100;

interface Stats {
  name: string;
  dur: number;
  len: number;
  peak: number;
  rms: number;
  centroid: number;
  bad: boolean;
}

/** In-place radix-2 FFT magnitude of a real frame (Hann window). */
function spectrum(x: Float32Array, off: number, n: number): Float32Array {
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = off + i < x.length ? x[off + i] : 0;
    re[i] = s * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
  }
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
        const a = i + k, b = i + k + len / 2;
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
      }
    }
  }
  const mag = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) mag[i] = Math.hypot(re[i], im[i]);
  return mag;
}

function mono(buf: AudioBuffer): Float32Array {
  const a = buf.getChannelData(0);
  const b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a;
  const m = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) m[i] = 0.5 * (a[i] + b[i]);
  return m;
}

function measure(name: string, buf: AudioBuffer, len: number): Stats {
  let peak = 0;
  let bad = false;
  let lastLoud = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const v = d[i];
      if (!Number.isFinite(v)) bad = true;
      const a = Math.abs(v);
      if (a > peak) peak = a;
      if (a > 0.001 && i > lastLoud) lastLoud = i;
    }
  }
  const m = mono(buf);
  const end = Math.max(1, lastLoud);
  let sq = 0;
  for (let i = 0; i < end; i++) sq += m[i] * m[i];
  const rms = Math.sqrt(sq / end);
  // Energy-weighted spectral centroid over 2048-sample frames.
  let num = 0, den = 0;
  for (let off = 0; off < end; off += 1024) {
    const mag = spectrum(m, off, 2048);
    let e = 0, fc = 0;
    for (let k = 1; k < mag.length; k++) {
      const p = mag[k] * mag[k];
      e += p;
      fc += p * (k * SR) / 2048;
    }
    if (e > 0) {
      num += fc;
      den += e;
    }
  }
  return { name, dur: lastLoud / SR, len, peak, rms, centroid: den > 0 ? num / den : 0, bad };
}

async function renderSfx(name: SfxName, step = 0): Promise<{ stats: Stats; buf: AudioBuffer }> {
  const spec = SPECS[name];
  const oac = new OfflineAudioContext(2, Math.ceil(SR * (spec.len + 0.8)), SR);
  buildSfx(oac, oac.destination, 0.01, name, { p: 1, rnd: makeRng(name.length * 977 + step), step }, spec.gain, 0);
  const buf = await oac.startRendering();
  return { stats: measure(step ? `${name}#${step}` : name, buf, spec.len + 0.01), buf };
}

// ---------------------------------------------------------------------------

const MUSIC_LEVEL = 0.5 * 0.7; // engine default: music volume 0.7 x music level

async function renderMusic(track: SongName, inten: number, secs: number, master: boolean): Promise<Stats> {
  const oac = new OfflineAudioContext(2, SR * secs, SR);
  let dest: AudioNode;
  if (master) {
    dest = createMixChain(oac, oac.destination, MUSIC_LEVEL, 0.8).music;
  } else {
    const g = oac.createGain();
    g.gain.value = MUSIC_LEVEL;
    g.connect(oac.destination);
    dest = g;
  }
  const p = new TrackPlayer(oac, dest, track, 0, 12345, inten);
  p.scheduleUntil(secs, inten, false);
  const buf = await oac.startRendering();
  return measure(`${track}${track === 'night' || track.startsWith('rp_') ? '@' + inten : ''}${master ? '' : ' (raw)'}`, buf, secs);
}

// ---------------------------------------------------------------------------
// Contact sheet: waveform envelope over a log-frequency spectrogram per effect.

function drawCell(ctx: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, buf: AudioBuffer, st: Stats): void {
  const m = mono(buf);
  const span = Math.max(0.3, st.len * 1.05);
  const n = Math.min(m.length, Math.floor(span * SR));
  ctx.fillStyle = '#0b0f1e';
  ctx.fillRect(x0, y0, w, h);
  const wh = 44;
  const sh = h - wh - 16;
  // Spectrogram (0..8 kHz, log axis from 60 Hz).
  const cols = w;
  const frames: Float32Array[] = [];
  let top = 1e-9;
  for (let c = 0; c < cols; c++) {
    const mag = spectrum(m, Math.floor((c / cols) * n), 512);
    for (const x of mag) if (x > top) top = x;
    frames.push(mag);
  }
  for (let c = 0; c < cols; c++) {
    const mag = frames[c];
    for (let r = 0; r < sh; r++) {
      const fr = 60 * Math.pow(8000 / 60, 1 - r / sh);
      const k = Math.min(mag.length - 1, Math.round((fr * 512) / SR));
      const db = 20 * Math.log10(mag[k] / top + 1e-9);
      const u = Math.max(0, Math.min(1, (db + 72) / 72));
      if (u <= 0) continue;
      ctx.fillStyle = `rgb(${Math.round(255 * Math.min(1, u * 1.6))},${Math.round(200 * u * u)},${Math.round(90 + 120 * u)})`;
      ctx.fillRect(x0 + c, y0 + wh + r, 1, 1);
    }
  }
  // Waveform envelope, normalised to this sound's peak so its shape reads.
  ctx.fillStyle = '#9ff0ff';
  const norm = 1 / Math.max(1e-6, st.peak);
  for (let c = 0; c < cols; c++) {
    const a = Math.floor((c / cols) * n), b = Math.floor(((c + 1) / cols) * n);
    let pk = 0;
    for (let i = a; i < b; i++) pk = Math.max(pk, Math.abs(m[i]));
    const hh = Math.max(1, pk * norm * (wh - 2));
    ctx.fillRect(x0 + c, y0 + wh / 2 - hh / 2, 1, hh);
  }
  // Marker at the measured end.
  ctx.fillStyle = '#ff5fa8';
  ctx.fillRect(x0 + Math.min(w - 1, (st.dur / span) * w), y0, 1, h - 16);
  ctx.fillStyle = '#f4e7c6';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText(`${st.name}  ${st.dur.toFixed(2)}s / span ${span.toFixed(2)}s`, x0 + 3, y0 + h - 4);
}

// ---------------------------------------------------------------------------

async function stress(): Promise<{ state: string; errors: string[]; maxLive: number; cap: number; calls: number; after: number }> {
  const errors: string[] = [];
  const eng = new AudioEngine();
  // Everything must be a no-op before unlock.
  try {
    eng.play('bolt');
    eng.setMusic('night');
    eng.setIntensity(0.5);
    eng.setVolumes(0.7, 0.8);
    eng.suspend();
    eng.resume();
  } catch (e) {
    errors.push('pre-unlock: ' + String(e));
  }
  eng.unlock();
  eng.unlock();
  await new Promise((r) => setTimeout(r, 300));
  const ac = (eng as unknown as { ac: AudioContext | null }).ac;
  const state = ac ? ac.state : 'none';
  eng.setIntensity(1);
  let maxLive = 0;
  let calls = 0;
  const names = SFX_NAMES;
  const rnd = makeRng(99);
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const iv = setInterval(() => {
      const el = performance.now() - t0;
      // 600 calls over 3 s, in bursts of 3 every 15 ms.
      for (let k = 0; k < 3 && calls < 600; k++) {
        const name = names[Math.floor(rnd() * names.length)];
        try {
          eng.play(name, { pan: rnd() * 2 - 1, gain: 0.5 + rnd(), pitch: 0.8 + rnd() * 0.4 });
        } catch (e) {
          errors.push(String(e));
        }
        calls++;
      }
      try {
        if (calls === 150) eng.setMusic('boss');
        if (calls === 300) eng.setVolumes(0, 0.8);
        if (calls === 330) eng.setVolumes(0.7, 0.8);
        if (calls === 360) {
          eng.suspend();
          eng.resume();
        }
        if (calls === 450) eng.setMusic('victory');
        if (calls === 520) eng.setMusic('night');
      } catch (e) {
        errors.push(String(e));
      }
      maxLive = Math.max(maxLive, eng.liveVoices);
      if (calls >= 600 && el > 0) {
        clearInterval(iv);
        resolve();
      }
    }, 15);
  });
  maxLive = Math.max(maxLive, eng.maxVoicesSeen);
  await new Promise((r) => setTimeout(r, 4000));
  const after = eng.liveVoices;
  eng.setMusic('none');
  eng.suspend();
  return { state, errors, maxLive, cap: VOICE_CAP, calls, after };
}

// ---------------------------------------------------------------------------

interface Win {
  __audioCheck?: {
    sfx(): Promise<Stats[]>;
    music(): Promise<Stats[]>;
    stress: typeof stress;
  };
  __audioReady?: boolean;
}

const win = window as unknown as Win;
win.__audioCheck = {
  async sfx() {
    const out: Stats[] = [];
    const cells: Array<{ buf: AudioBuffer; st: Stats }> = [];
    for (const n of SFX_NAMES) {
      const r = await renderSfx(n);
      out.push(r.stats);
      cells.push({ buf: r.buf, st: r.stats });
    }
    const g10 = await renderSfx('gem', 10);
    out.push(g10.stats);
    const W = 250, H = 120, COLS = 6;
    const cv = document.createElement('canvas');
    cv.id = 'sheet';
    cv.width = COLS * (W + 6);
    cv.height = Math.ceil(cells.length / COLS) * (H + 6);
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    if (ctx) cells.forEach((c, i) => drawCell(ctx, (i % COLS) * (W + 6), Math.floor(i / COLS) * (H + 6), W, H, c.buf, c.st));
    return out;
  },
  async music() {
    const out: Stats[] = [];
    for (const t of ['title', 'boss', 'victory', 'defeat'] as const) out.push(await renderMusic(t, 0, 40, true));
    for (const i of [0, 0.5, 1]) out.push(await renderMusic('night', i, 40, true));
    out.push(await renderMusic('title', 0, 40, false));
    for (const i of [0, 1]) out.push(await renderMusic('night', i, 40, false));
    out.push(await renderMusic('boss', 0, 40, false));
    for (const t of ['rp_gate', 'rp_summit', 'rp_frozen'] as const) out.push(await renderMusic(t, 0, 40, true));
    for (const i of [0, 0.5, 1]) out.push(await renderMusic('rp_climb', i, 40, true));
    for (const i of [0, 0.5, 1]) out.push(await renderMusic('rp_coil', i, 40, true));
    for (const i of [0, 1]) out.push(await renderMusic('rp_wind', i, 40, true));
    for (const i of [0, 1]) out.push(await renderMusic('rp_climb', i, 40, false));
    return out;
  },
  stress,
};
win.__audioReady = true;

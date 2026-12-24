// Measures every synthesized sound and the music, then stress-tests the live
// engine, all in headless Chromium.
//   node tools/audio-check.mjs [sheet.png]
// Exit code 1 on any failure (NaN, clipping, silence, over-long effect,
// weak intensity curve, exceptions or voice cap exceeded).
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const sheet = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'audio-sfx.png'));
const outDir = 'dist-audiocheck-' + process.pid;
execFileSync('npx', ['vite', 'build', '--config', 'vite.audiocheck.config.ts', '--outDir', outDir, '--logLevel', 'error'], { cwd: root, stdio: 'inherit' });

const fails = [];
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('file://' + path.join(root, outDir, 'audio-check.html'));
  await page.waitForFunction(() => window.__audioReady, null, { timeout: 15000 });

  const f = (x, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : String(x));
  const pad = (s, n) => String(s).padEnd(n);
  const lpad = (s, n) => String(s).padStart(n);

  // 1. Effects.
  const sfx = await page.evaluate(() => window.__audioCheck.sfx());
  console.log('\nSFX (dry, offline 44.1 kHz)');
  console.log(pad('name', 21) + lpad('dur s', 7) + lpad('max s', 7) + lpad('peak', 7) + lpad('rms', 7) + lpad('cent Hz', 9) + '  result');
  for (const s of sfx) {
    const why = [];
    if (s.bad) why.push('NaN/Inf');
    if (s.peak > 1) why.push('clips');
    if (s.peak < 0.02) why.push('silent');
    if (s.dur > s.len) why.push('too long');
    if (why.length) fails.push(`sfx ${s.name}: ${why.join(', ')}`);
    console.log(pad(s.name, 21) + lpad(f(s.dur, 2), 7) + lpad(f(s.len, 2), 7) + lpad(f(s.peak), 7) + lpad(f(s.rms), 7) + lpad(Math.round(s.centroid), 9) + '  ' + (why.join(', ') || 'ok'));
  }
  const el = await page.$('#sheet');
  if (el) {
    await el.screenshot({ path: sheet });
    console.log('contact sheet:', sheet);
  }

  // 2. Music.
  const music = await page.evaluate(() => window.__audioCheck.music());
  console.log('\nMUSIC (40 s offline, default music volume; master chain unless "raw")');
  console.log(pad('track', 20) + lpad('peak', 7) + lpad('rms', 7) + lpad('rms dB', 8) + lpad('cent Hz', 9) + '  result');
  for (const s of music) {
    const why = [];
    if (s.bad) why.push('NaN/Inf');
    if (s.peak > 1) why.push('clips');
    if (s.peak < 0.02) why.push('silent');
    if (why.length) fails.push(`music ${s.name}: ${why.join(', ')}`);
    console.log(pad(s.name, 20) + lpad(f(s.peak), 7) + lpad(f(s.rms), 7) + lpad(f(20 * Math.log10(s.rms), 1), 8) + lpad(Math.round(s.centroid), 9) + '  ' + (why.join(', ') || 'ok'));
  }
  const n0 = music.find((m) => m.name === 'night@0');
  const n1 = music.find((m) => m.name === 'night@1');
  const gainDb = 20 * Math.log10(n1.rms / n0.rms);
  const ok = gainDb >= 3;
  if (!ok) fails.push(`night intensity 1 only ${gainDb.toFixed(1)} dB above intensity 0`);
  const r0 = music.find((m) => m.name === 'night@0 (raw)');
  const r1 = music.find((m) => m.name === 'night@1 (raw)');
  const rawDb = r0 && r1 ? 20 * Math.log10(r1.rms / r0.rms) : NaN;
  console.log(`night intensity 0 -> 1: ${gainDb >= 0 ? '+' : ''}${gainDb.toFixed(1)} dB RMS after master (${rawDb >= 0 ? '+' : ''}${rawDb.toFixed(1)} dB before) ${ok ? 'ok' : 'FAIL (want >= +3 dB)'}`);

  // Rimepass layers must build with intensity too (climb, coil, wind).
  for (const [song, min] of [['rp_climb', 3], ['rp_coil', 3], ['rp_wind', 3]]) {
    const a = music.find((m) => m.name === song + '@0');
    const b = music.find((m) => m.name === song + '@1');
    const db = 20 * Math.log10(b.rms / a.rms);
    const good = db >= min;
    if (!good) fails.push(`${song} intensity 1 only ${db.toFixed(1)} dB above intensity 0`);
    console.log(`${song} intensity 0 -> 1: ${db >= 0 ? '+' : ''}${db.toFixed(1)} dB RMS after master ${good ? 'ok' : `FAIL (want >= +${min} dB)`}`);
  }

  // 3. Stress test on a live AudioContext.
  const st = await page.evaluate(() => window.__audioCheck.stress());
  console.log('\nSTRESS (live AudioContext, music on)');
  console.log(`context ${st.state}, ${st.calls} play() calls in 3 s, peak live voices ${st.maxLive} / cap ${st.cap}, after 4 s idle ${st.after}, exceptions ${st.errors.length}`);
  if (st.state !== 'running') fails.push(`stress: context state ${st.state}`);
  if (st.errors.length) fails.push('stress exceptions: ' + st.errors.slice(0, 3).join(' | '));
  if (st.maxLive > st.cap) fails.push(`stress: ${st.maxLive} voices > cap ${st.cap}`);
  if (st.after > 2) fails.push(`stress: ${st.after} voices still live after idle`);
  if (errors.length) fails.push('page errors: ' + errors.join(' | '));
} finally {
  await browser.close();
  execFileSync('rm', ['-rf', path.join(root, outDir)]);
}
if (fails.length) {
  console.log('\nFAIL\n  ' + fails.join('\n  '));
  process.exit(1);
}
console.log('\nPASS');

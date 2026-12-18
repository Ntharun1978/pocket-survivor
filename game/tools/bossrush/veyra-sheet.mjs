// Visual review sheet for Boss Rush level 5 (Veyra): every sprite, plus a mock
// of the Mirror Hall at phone scale. Headless Chromium on the cloud machine.
//   node tools/bossrush/veyra-sheet.mjs [out.png]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const here = path.dirname(fileURLToPath(import.meta.url));
const game = path.resolve(here, '../..');
const out = path.resolve(process.argv[2] || path.join(game, '../docs/screenshots/v3/sheets/veyra.png'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'veyra-sheet-'));
const entry = path.join(tmp, 'entry.ts');
fs.writeFileSync(entry, `
import { veyraSprites, veyraGround, VC } from ${JSON.stringify(path.join(game, 'src/modes/bossrush/levels/l05_veyra/art.ts'))};
import { paintMock } from ${JSON.stringify(path.join(here, 'veyra-mock.ts'))};
import { VEYRA_AUDIO } from ${JSON.stringify(path.join(game, 'src/modes/bossrush/levels/l05_veyra/audio.ts'))};
import { buildSfx, registerSfx } from ${JSON.stringify(path.join(game, 'src/audio/sfx.ts'))};
import { TrackPlayer, registerSongs } from ${JSON.stringify(path.join(game, 'src/audio/music.ts'))};
import { makeRng } from ${JSON.stringify(path.join(game, 'src/audio/synth.ts'))};
import { live } from ${JSON.stringify(path.join(here, 'veyra-live.ts'))};
(window as any).sheet = () => paintMock(veyraSprites(), veyraGround(), VC);
(window as any).live = () => live(412, 732).then((c) => ({ width: c.width, height: c.height }));
const SR = 44100;
function stats(name: string, buf: AudioBuffer) {
  let peak = 0, sum = 0, last = 0, nan = false;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) {
      const x = Math.abs(d[i]);
      if (!Number.isFinite(d[i])) nan = true;
      if (x > peak) peak = x;
      sum += d[i] * d[i];
      if (x > 0.003) last = Math.max(last, i);
    }
  }
  return { name, peak: +peak.toFixed(3), rms: +Math.sqrt(sum / (buf.length * buf.numberOfChannels)).toFixed(4), dur: +(last / SR).toFixed(2), nan };
}
(window as any).audioCheck = async () => {
  registerSfx(VEYRA_AUDIO.sfx);
  registerSongs(VEYRA_AUDIO.songs);
  const out: any[] = [];
  for (const name of Object.keys(VEYRA_AUDIO.sfx)) {
    const spec = VEYRA_AUDIO.sfx[name][1];
    const oac = new OfflineAudioContext(2, Math.ceil(SR * (spec.len + 0.8)), SR);
    buildSfx(oac, oac.destination, 0.01, name, { p: 1, rnd: makeRng(name.length * 977), step: 0 }, spec.gain, 0);
    out.push({ ...stats(name, await oac.startRendering()), len: spec.len });
  }
  for (const inten of [0.1, 0.9]) {
    const oac = new OfflineAudioContext(2, SR * 14, SR);
    const g = oac.createGain();
    g.gain.value = 0.35;
    g.connect(oac.destination);
    const p = new TrackPlayer(oac, g, 'br_veyra', 0, 12345, inten);
    p.scheduleUntil(14, inten, false);
    out.push(stats('br_veyra@' + inten, await oac.startRendering()));
  }
  return out;
};
`);
await build({
  configFile: false,
  root: game,
  logLevel: 'silent',
  build: { lib: { entry, formats: ['iife'], name: 'VeyraSheet', fileName: () => 'bundle.js' }, outDir: tmp, emptyOutDir: false, minify: false },
});
const js = fs.readFileSync(path.join(tmp, 'bundle.js'), 'utf8');
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1700, height: 1500 } });
page.on('pageerror', (e) => console.error('page error', e));
await page.setContent('<html><body style="margin:0;background:#000"></body></html>');
await page.addScriptTag({ content: js });
const audio = await page.evaluate(() => (window).audioCheck());
for (const a of audio) console.log(JSON.stringify(a));
const lsize = await page.evaluate(() => (window).live());
const size = await page.evaluate(() => (window).sheet());
await page.setViewportSize({ width: Math.max(size.width, lsize.width), height: size.height + lsize.height + 10 });
fs.mkdirSync(path.dirname(out), { recursive: true });
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log('wrote', out);

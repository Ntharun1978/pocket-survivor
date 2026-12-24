// Measures level 7's sounds offline in headless Chromium: length and level of every effect, whether each
// voice really sings and erupts on its own note, and which pitch classes the fight song uses.
//   node tools/bossrush/canticle-audio.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { rolldown } from 'rolldown';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const bundle = await rolldown({ input: path.join(here, 'canticle-audio-entry.ts'), logLevel: 'silent' });
const { output } = await bundle.generate({ format: 'iife' });
const browser = await chromium.launch();
let bad = 0;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => { bad++; console.log('page error:', String(e)); });
  await page.setContent('<body></body>');
  await page.addScriptTag({ content: 'var __DEVHOOKS__ = false, __VERSION_NAME__ = "check", __VERSION_CODE__ = "0";' });
  await page.addScriptTag({ content: output[0].code });
  for (const s of await page.evaluate(() => window.__canticle.effects())) {
    const ok = s.peak > 0.05 && s.peak < 1 && s.dur <= s.len;
    if (!ok) bad++;
    console.log(s.name.padEnd(10), 'dur', s.dur.toFixed(2), '/', s.len, ' peak', s.peak.toFixed(2), ' rms', s.rms.toFixed(3), ok ? '' : '  <-- CHECK');
  }
  for (const v of await page.evaluate(() => window.__canticle.voices())) {
    const ok = v.sing === v.want && v.erupt === v.want;
    if (!ok) bad++;
    console.log(v.voice.padEnd(10), 'note', v.want, ' sung', v.sing, ' erupts', v.erupt, ok ? 'ok' : '  <-- WRONG NOTE');
  }
  for (const i of [0.35, 0.6, 1]) {
    const m = await page.evaluate((x) => window.__canticle.music(x), i);
    if (!(m.peak > 0.02 && m.peak < 1)) bad++;
    console.log(`song at ${i}: peak ${m.peak.toFixed(2)} rms ${m.rms.toFixed(3)}  in the voices' octave ${m.octaveOfVoices}\n   ${m.pcs}`);
  }
} finally {
  await browser.close();
}
process.exitCode = bad ? 1 : 0;

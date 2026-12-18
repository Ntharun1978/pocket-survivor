// Captures the save file that v2.0.0 itself writes after real play (the v2 migration fixture).
// Run once against the untouched v2.0.0 source (branch release/v2.0.0), dev bundle (npm run build:dev):
// a fresh install, settings changed through the real settings screen, one Mode 1 night and one
// Rimepass climb played to the end by the bot, then localStorage is read back.
// Platform: headless Chromium on the cloud machine. These are NOT Android captures.
//   node tools/save-v2-fixture.mjs [saveFile]
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './drive.mjs';

const saveFile = path.resolve(process.argv[2] || 'tests/fixtures/save-v2.0.0.json');
const g = await launch({ width: 412, height: 915, dsf: 1 }); // no save injected: a fresh install
const state = () => g.page.evaluate(() => { const s = window.__ww.game.sim; return { t: s.time, screen: window.__ww.game.screen, phase: s.phase, mode: s.mode.id }; });
const waitFor = async (pred, ms = 900000) => { const end = Date.now() + ms; for (;;) { const s = await state(); if (pred(s) || Date.now() > end) return s; await g.wait(200); } };
const log = [];

// settings changed through the real settings screen, so the fixture carries non-default values
await g.tapText('Settings');
await g.page.locator('.toggle').nth(0).tap(); // screen shake off
await g.page.locator('.toggle').nth(2).tap(); // reduced effects on
const sl = await g.page.locator('.slider').nth(1).boundingBox();
await g.page.touchscreen.tap(sl.x + sl.width * 0.5, sl.y + sl.height / 2); // effects volume to half
await g.tapText('Done');
await g.wait(400);

const play = async (mode, starter, seed, speed) => {
  await g.hooks({ seed, bot: false, autoCards: false, speed: 1 });
  await g.start(starter, mode);
  await g.hooks({ bot: true, autoCards: true, speed });
  const s = await waitFor((s) => s.screen === 'results');
  await g.hooks({ speed: 1 });
  await g.wait(1000);
  log.push(`${mode}, starter ${starter}, seed ${seed}: ${s.phase} at ${s.t.toFixed(0)} s (${s.screen})`);
  return s;
};

// one Gloamfen night (Mode 1), then one Rimepass climb (Mode 2), both played to the end by the bot
await play('gloamfen', 0, 11, 8);
await g.tapText('Modes');
await g.wait(600);
await play('rimepass', 2, 4, 8);
await g.tapText('Modes');
await g.wait(600);

const raw = await g.page.evaluate(() => ({ v2: localStorage.getItem('wickwarden.save.v2'), v1: localStorage.getItem('wickwarden.save.v1') }));
fs.mkdirSync(path.dirname(saveFile), { recursive: true });
fs.writeFileSync(saveFile, raw.v2);
console.log(JSON.stringify({ platform: 'headless Chromium, cloud machine, v2.0.0 dev bundle', log, errors: g.errors, v1KeyPresent: raw.v1 !== null, save: JSON.parse(raw.v2) }, null, 1));
await g.browser.close();

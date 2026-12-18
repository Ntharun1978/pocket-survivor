// Milestone-1 capture, run once against the untouched v1.0.0 source (dev bundle):
//  - reference screenshots of Mode 1 at fixed clock times of one seeded, bot-played night
//  - the save file that v1.0.0 itself wrote after real nights (the migration test fixture)
// It only works on the v1.0.0 source (branch release/v1.0.0): later versions open on mode selection,
// where tools/mode1-shots.mjs takes the matching pictures.
// Platform: headless Chromium on the cloud machine. These are NOT Android captures.
//   node tools/baseline-v1.mjs <shotDir> <saveFile>
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './drive.mjs';

const out = path.resolve(process.argv[2] || '../docs/screenshots/baseline-v1');
const saveFile = path.resolve(process.argv[3] || 'tests/fixtures/save-v1.0.0.json');
fs.mkdirSync(out, { recursive: true });
const f = (n) => path.join(out, n + '.png');
const g = await launch({ width: 412, height: 915, dsf: 2 }); // no save injected: a fresh install
const state = () => g.page.evaluate(() => { const s = window.__ww.game.sim; return { t: s.time, screen: window.__ww.game.screen, phase: s.phase, boss: s.boss ? s.boss.hp / s.boss.maxHp : null }; });
const waitFor = async (pred, ms = 400000) => { const end = Date.now() + ms; for (;;) { const s = await state(); if (pred(s) || Date.now() > end) return s; await g.wait(100); } };
const log = [];

// settings changed through the real settings screen, so the fixture carries non-default values
await g.tapText('Settings');
await g.page.locator('.toggle').nth(1).tap(); // reduced flashes on
await g.page.locator('.toggle').nth(3).tap(); // show FPS on
const sl = await g.page.locator('.slider').first().boundingBox();
await g.page.touchscreen.tap(sl.x + sl.width * 0.35, sl.y + sl.height / 2); // music down
await g.tapText('Done');
await g.shot(f('00-title'));

// night 1: Stormcall, seed 11, the bot plays it through
await g.hooks({ seed: 11 });
await g.start(0);
await g.hooks({ bot: true, autoCards: true, speed: 1 });
for (const t of [20, 150, 330, 500]) {
  const s = await g.until(t, 8);
  if (s.screen !== 'run') break;
  await g.hooks({ bot: true, autoCards: true, speed: 1 });
  await g.wait(700);
  await g.shot(f(`night-${String(t).padStart(3, '0')}s`));
}
let s = await g.until(609, 8);
if (s.screen === 'run') { await g.hooks({ bot: true, autoCards: true, speed: 1 }); await g.wait(600); await g.shot(f('boss-1-waxing')); }
await g.hooks({ speed: 4 });
s = await waitFor((s) => (s.boss !== null && s.boss < 0.6) || s.screen !== 'run');
if (s.screen === 'run') { await g.hooks({ speed: 1 }); await g.wait(1500); await g.shot(f('boss-2-eclipse')); }
await g.hooks({ speed: 4 });
s = await waitFor((s) => (s.boss !== null && s.boss < 0.27) || s.screen !== 'run');
if (s.screen === 'run') { await g.hooks({ speed: 1 }); await g.wait(1700); await g.shot(f('boss-3-hollow')); }
await g.hooks({ speed: 6 });
s = await waitFor((s) => s.screen === 'results');
await g.hooks({ speed: 1 });
await g.wait(1200);
await g.shot(f('results'));
log.push(`night 1: ${s.phase} at ${s.t.toFixed(0)} s`);

// night 2 and 3: the other starters, so the fixture has more than one run in it
for (const [starter, seed] of [[1, 5], [2, 3]]) {
  await g.tapText('Title');
  await g.wait(400);
  await g.hooks({ seed, bot: false, autoCards: false });
  await g.start(starter);
  await g.hooks({ bot: true, autoCards: true, speed: 8 });
  s = await waitFor((s) => s.screen === 'results');
  await g.hooks({ speed: 1 });
  await g.wait(800);
  log.push(`night with starter ${starter}, seed ${seed}: ${s.phase} at ${s.t.toFixed(0)} s`);
}
const raw = await g.page.evaluate(() => localStorage.getItem('wickwarden.save.v1'));
fs.mkdirSync(path.dirname(saveFile), { recursive: true });
fs.writeFileSync(saveFile, raw);
console.log(JSON.stringify({ platform: 'headless Chromium, cloud machine, v1.0.0 dev bundle', log, errors: g.errors, save: JSON.parse(raw) }, null, 1));
await g.browser.close();

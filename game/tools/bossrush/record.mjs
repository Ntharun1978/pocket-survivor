// Records a clip of one ward as the automated player fights it (it only steers and picks cards).
// Platform: headless Chromium on the cloud machine (software rendering), dev bundle. NOT an Android capture;
// the clip's smoothness says nothing about a phone.
//   node tools/bossrush/record.mjs <out.webm> <ward> [seconds] [seed]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch } from '../drive.mjs';
const [o, ward = '1', secs = '40', seed = '5'] = process.argv.slice(2);
const out = path.resolve(o);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ww-rec-'));
const g = await launch({ width: 412, height: 915, dsf: 1, save: { v: 1, tutorialDone: true }, video: dir });
const p = g.page;
await p.evaluate((s) => { window.__wwBrAll(); window.__ww.seed = s; document.querySelector('.mode-card[data-mode="bossrush"]').scrollIntoView(); }, Number(seed));
await g.wait(900);
await p.locator('.mode-card[data-mode="bossrush"] .mode-play').tap();
await p.waitForSelector('.br-tile');
await g.wait(700);
await p.locator('.br-tile').nth(Number(ward) - 1).tap();
await g.wait(600);
await p.locator('.br-go').tap();
await p.waitForSelector('.card.starter');
await g.wait(900);
await p.locator('.card.starter').first().tap();
await p.evaluate(() => { window.__ww.bot = true; });
const end = Date.now() + Number(secs) * 1000;
while (Date.now() < end) {
  const s = await p.evaluate(() => window.__ww.game.screen);
  if (s === 'cards') { await g.wait(900); await p.locator('.card').first().tap({ timeout: 2000 }).catch(() => {}); }
  else if (s === 'interlude') { await g.wait(2500); await p.locator('#overlay .btn').first().tap().catch(() => {}); }
  else if (s !== 'run') break;
  await g.wait(100);
}
const video = p.video();
await g.ctx.close();
fs.copyFileSync(await video.path(), out);
await g.browser.close();
fs.rmSync(dir, { recursive: true, force: true });
console.log(JSON.stringify({ platform: 'headless Chromium, cloud machine', out, bytes: fs.statSync(out).size, errors: g.errors }));

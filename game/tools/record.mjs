// Records a short clip of ordinary bot play: the first seconds of a night, the first level-up card
// (picked with a real tap) and what follows.
// Platform: headless Chromium on the cloud machine (software rendering), dev bundle. NOT an Android capture;
// the clip's smoothness says nothing about a phone.
//   node tools/record.mjs <out.webm> [seconds] [seed] [starterIndex]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch } from './drive.mjs';
const out = path.resolve(process.argv[2] || '../docs/screenshots/recording-first-minute.webm');
const seconds = Number(process.argv[3] || 45);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ww-rec-'));
const g = await launch({ width: 412, height: 915, dsf: 1, save: { v: 1, tutorialDone: true }, video: dir });
await g.hooks({ seed: Number(process.argv[4] || 5) });
await g.wait(1500);
await g.enter(process.argv[6] || 'gloamfen');
await g.wait(900);
await g.page.locator('.card').nth(Number(process.argv[5] || 0)).tap();
await g.wait(600);
await g.hooks({ bot: true, autoCards: false, speed: 1 });
const end = Date.now() + seconds * 1000;
let picks = 0;
while (Date.now() < end) {
  const screen = await g.page.evaluate(() => window.__ww.game.screen);
  if (screen === 'cards') {
    await g.wait(1600); // long enough to read the cards in the clip
    try { await g.page.locator('.card').nth(picks % 3 === 2 ? 1 : 0).tap({ timeout: 3000 }); picks++; } catch { /* the cards were still locked; try again next pass */ }
  } else if (screen !== 'run') break;
  await g.wait(100);
}
const video = g.page.video();
await g.ctx.close();
fs.copyFileSync(await video.path(), out);
await g.browser.close();
fs.rmSync(dir, { recursive: true, force: true });
console.log(JSON.stringify({ platform: 'headless Chromium, cloud machine', out, bytes: fs.statSync(out).size, cardsPicked: picks, errors: g.errors }));

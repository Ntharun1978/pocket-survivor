// Renders the launcher icon PNGs from the game's own procedural art.
// Runs the dev-hooks build in headless Chromium and writes into android/res.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const res = path.resolve(here, '../../android/res');
const docs = path.resolve(here, '../../docs');
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('file://' + path.resolve(here, '../dist-dev/index.html'));
await page.waitForFunction(() => window.__ww);
const save = (file, dataUrl) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
};
const big = await page.evaluate(() => window.__ww.appIcon(432));
save(path.join(res, 'mipmap-xxxhdpi/ic_launcher_foreground.png'), big.fg);
save(path.join(res, 'mipmap-xxxhdpi/ic_launcher_background.png'), big.bg);
const prev = await page.evaluate(() => window.__ww.appIcon(512));
save(path.join(docs, 'icon-preview.png'), prev.preview);
const pages = await page.evaluate(() => window.__ww.atlasPages());
pages.forEach((p, i) => save(path.join(docs, 'art', `atlas-page${i}.png`), p));
await browser.close();
console.log('icons written');

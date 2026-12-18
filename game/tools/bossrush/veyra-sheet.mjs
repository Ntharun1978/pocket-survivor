// Visual review sheet for Boss Rush level 5 (Veyra): every sprite, plus a mock
// of the Mirror Hall at phone scale. Headless Chromium on the cloud machine.
//   node tools/bossrush/veyra-sheet.mjs [out.png]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'rolldown';

const here = path.dirname(fileURLToPath(import.meta.url));
const game = path.resolve(here, '../..');
const out = path.resolve(process.argv[2] || path.join(game, '../docs/screenshots/v3/sheets/veyra.png'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'veyra-sheet-'));
const entry = path.join(tmp, 'entry.ts');
fs.writeFileSync(entry, `
import { veyraSprites, veyraGround, VC } from ${JSON.stringify(path.join(game, 'src/modes/bossrush/levels/l05_veyra/art.ts'))};
import { paintMock } from ${JSON.stringify(path.join(here, 'veyra-mock.ts'))};
(window as any).sheet = () => paintMock(veyraSprites(), veyraGround(), VC);
`);
await build({ input: entry, output: { file: path.join(tmp, 'bundle.js'), format: 'iife' }, logLevel: 'silent' });
const js = fs.readFileSync(path.join(tmp, 'bundle.js'), 'utf8');
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
page.on('pageerror', (e) => console.error('page error', e));
await page.setContent('<html><body style="margin:0;background:#000"></body></html>');
await page.addScriptTag({ content: js });
const size = await page.evaluate(() => (window).sheet());
await page.setViewportSize(size);
fs.mkdirSync(path.dirname(out), { recursive: true });
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log('wrote', out);

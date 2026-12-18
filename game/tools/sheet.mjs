// Renders sprites / icons from game/src/art to a contact-sheet PNG.
//   node tools/sheet.mjs <out.png> [--names=a,b,prefix*] [--icons=id,id:passive] [--scale=4] [--bg=dark]
// Rebuilds the preview bundle each time, so it always shows the current source.
// Platform: headless Chromium on the cloud machine.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const [out, ...rest] = process.argv.slice(2);
if (!out) {
  console.error('usage: node tools/sheet.mjs <out.png> [--names=..] [--icons=..] [--scale=4] [--bg=dark]');
  process.exit(2);
}
const params = new URLSearchParams();
for (const a of rest) {
  const m = a.match(/^--(\w+)=(.*)$/);
  if (m) params.set(m[1], m[2]);
}
const outDir = 'dist-preview-' + process.pid;
execFileSync('npx', ['vite', 'build', '--config', 'vite.preview.config.ts', '--outDir', outDir, '--logLevel', 'error'], { cwd: root, stdio: 'inherit' });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('file://' + path.join(root, outDir, 'preview.html') + '?' + params.toString());
await page.waitForFunction(() => window.__previewReady, null, { timeout: 15000 }).catch(() => {});
await page.screenshot({ path: path.resolve(out), fullPage: true });
await browser.close();
execFileSync('rm', ['-rf', path.join(root, outDir)]);
if (errors.length) {
  console.error('page errors:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('wrote', out);

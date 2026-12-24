// Contact sheet for Boss Rush level 4 (Sir Pellam): bakes the level's sprites
// with Canvas2D in headless Chromium, composes the knight's rig in eight
// facings and every pose.
//   node tools/bossrush/prior-sheet.mjs [out.png]  (default docs/screenshots/v3/sheets/prior.png)
// The yard itself, the marks and the effects: tools/bossrush/shots.mjs 4.
import { build } from 'rolldown';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const game = resolve(here, '../..');
const lvl = join(game, 'src/modes/bossrush/levels/l04_prior');
const out = resolve(process.argv[2] ?? resolve(game, '../docs/screenshots/v3/sheets/prior.png'));
const tmp = mkdtempSync(join(tmpdir(), 'prior-sheet-'));

const entry = `
import { priorSprites, drawYardTile, drawBody, C } from ${JSON.stringify(join(lvl, 'art.ts'))};
import { rig } from ${JSON.stringify(join(lvl, 'rig.ts'))};
import { PR } from ${JSON.stringify(join(lvl, 'data.ts'))};
const SC = 2;
const defs = priorSprites();
const baked = {};
for (const [name, d] of Object.entries(defs)) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(d.w * SC); cv.height = Math.ceil(d.h * SC);
  const c = cv.getContext('2d');
  c.scale(SC, SC); c.translate(d.ax * d.w, d.ay * d.h);
  d.draw(c);
  baked[name] = { cv, d };
}
function put(c, name, x, y, rot = 0, sx = 1, sy = 1, alpha = 1) {
  const b = baked[name]; if (!b) { console.log('missing', name); return; }
  c.save(); c.globalAlpha = alpha; c.translate(x, y); c.rotate(rot); c.scale(sx, sy);
  c.drawImage(b.cv, -b.d.ax * b.d.w, -b.d.ay * b.d.h, b.d.w, b.d.h);
  c.restore();
}
function knight(c, x, y, inp, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  put(c, 'prior_shadow', 0, 2);
  for (const p of rig(inp)) put(c, p.tex, p.x, p.y, p.rot, p.sx, p.sy, p.alpha ?? 1);
  c.restore();
}
const W = 1800, H = 3950;
const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const c = cv.getContext('2d');
c.fillStyle = '#0d1016'; c.fillRect(0, 0, W, H);
c.fillStyle = '#dfe6ef'; c.font = 'bold 26px sans-serif';
c.fillText('Sir Pellam, the Iron Prior - level 4 sheet (sprites x2, poses x0.9)', 20, 36);
// 1. every sprite, x2
let x = 20, y = 70, row = 0;
const names = Object.keys(baked);
for (const n of names) {
  const b = baked[n]; const w = b.d.w * 2, h = b.d.h * 2;
  if (x + w > W - 20) { x = 20; y += row + 26; row = 0; }
  c.fillStyle = '#171c25'; c.fillRect(x, y, w, h);
  c.drawImage(b.cv, x, y, w, h);
  c.fillStyle = '#8b97a8'; c.font = '11px sans-serif'; c.fillText(n.replace('prior_', ''), x, y + h + 12);
  x += w + 8; row = Math.max(row, h);
}
y += row + 40;
// 2. eight facings x poses, at x0.62 (on a flagstone strip)
const tile = document.createElement('canvas'); tile.width = 256; tile.height = 256; drawYardTile(tile.getContext('2d'));
const pat = c.createPattern(tile, 'repeat');
c.fillStyle = pat; c.fillRect(0, y - 10, W, 1240);
c.fillStyle = '#dfe6ef'; c.font = 'bold 20px sans-serif'; c.fillText('Facings (E..NE) - walk / shield on back (phase 2) / sweep wind-up / strike / charge / kick / throw / flip / stun / kneel x3', 20, y + 14);
const acts = [
  ['walk', 0, false], ['walk', 0, true], ['sweepWind', 0.7, false], ['sweepStrike', 0.5, false], ['dash', 0.5, false], ['kick', 0.5, false], ['throw', 0.4, true], ['flip', 0.45, false], ['stun', 0.3, false], ['kneel', 0.2, false], ['kneel', 0.5, false], ['kneel', 1, false],
];
for (let i = 0; i < 8; i++) {
  const face = (i * Math.PI) / 4;
  for (let j = 0; j < acts.length; j++) {
    const [act, p, back] = acts[j];
    knight(c, 70 + j * 150, y + 170 + i * 145, { face, shieldBack: back, act, p, stepPh: 1.2 + i, moving: act === 'walk', half: PR.sweep.half, time: 1 }, 0.9);
  }
}
document.title = 'done';
`;
writeFileSync(join(tmp, 'entry.ts'), entry);
await build({ input: join(tmp, 'entry.ts'), output: { file: join(tmp, 'bundle.js'), format: 'iife' }, logLevel: 'warn' });
writeFileSync(join(tmp, 'index.html'), '<!doctype html><html><body style="margin:0;background:#000"><canvas id="c"></canvas><script src="bundle.js"></script></body></html>');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1800, height: 3950 } });
page.on('console', (m) => console.log('[page]', m.text()));
page.on('pageerror', (e) => console.log('[page error]', e.message));
await page.goto('file://' + join(tmp, 'index.html'));
await page.waitForFunction(() => document.title === 'done', null, { timeout: 30000 });
mkdirSync(dirname(out), { recursive: true });
await page.locator('#c').screenshot({ path: out });
await browser.close();
console.log('wrote', out);

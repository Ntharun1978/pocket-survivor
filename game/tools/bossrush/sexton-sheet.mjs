// Renders Sexton Marrowbell's sprites and a phone-sized arena mock to a PNG.
//   node tools/bossrush/sexton-sheet.mjs [out.png]
// Bundles levels/l03_sexton/art.ts with vite, paints in headless Chromium.
// Platform: headless Chromium on the cloud machine.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const out = path.resolve(process.argv[2] ?? path.join(root, '../docs/screenshots/v3/sheets/sexton.png'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sxsheet-'));
const art = path.join(root, 'src/modes/bossrush/levels/l03_sexton/art.ts');
fs.writeFileSync(
  path.join(tmp, 'entry.ts'),
  `import * as A from ${JSON.stringify(art)};\n(window as any).SXART = A;\n`,
);
await build({
  root: tmp,
  logLevel: 'error',
  configFile: false,
  build: { outDir: path.join(tmp, 'out'), lib: { entry: path.join(tmp, 'entry.ts'), formats: ['iife'], name: 'SXB', fileName: () => 'b.js' }, minify: false },
});
const js = fs.readFileSync(path.join(tmp, 'out', 'b.js'), 'utf8');

const page = await (await chromium.launch()).newPage({ viewport: { width: 1400, height: 3000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.setContent('<html><body style="margin:0;background:#222"><canvas id=c></canvas></body></html>');
await page.addScriptTag({ content: js });
await page.evaluate(() => {
  const A = window.SXART;
  const defs = A.sextonSprites();
  const SCALE = 2;
  const bake = (name, flash) => {
    const d = defs[name];
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(d.w * SCALE);
    cv.height = Math.ceil(d.h * SCALE);
    const c = cv.getContext('2d');
    c.scale(SCALE, SCALE);
    c.translate(d.ax * d.w, d.ay * d.h);
    if (d.shadow && !flash) {
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.beginPath();
      c.ellipse(0, 0, d.shadow, d.shadow * 0.42, 0, 0, Math.PI * 2);
      c.fill();
    }
    d.draw(c);
    if (flash) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = '#fff';
      c.fillRect(0, 0, cv.width, cv.height);
    }
    return { cv, d };
  };
  const W = 1400;
  const H = 3000;
  const cv = document.getElementById('c');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d');
  c.fillStyle = '#15171c';
  c.fillRect(0, 0, W, H);
  c.font = '12px sans-serif';
  // ---- sprite rows (1x = as baked at ART_SCALE 2, i.e. about phone size x2)
  let x = 10;
  let y = 10;
  let rowH = 0;
  const names = Object.keys(defs);
  for (const n of names) {
    const { cv: s } = bake(n, false);
    if (x + s.width > W - 10) {
      x = 10;
      y += rowH + 22;
      rowH = 0;
    }
    c.fillStyle = '#20232a';
    c.fillRect(x, y, s.width, s.height);
    c.drawImage(s, x, y);
    c.fillStyle = '#aaa';
    c.fillText(n.replace('sexton_', ''), x + 2, y + s.height + 13);
    x += s.width + 8;
    rowH = Math.max(rowH, s.height);
  }
  // flash silhouette sample
  {
    const { cv: s } = bake('sexton_stand', true);
    c.drawImage(s, x, y);
    c.fillStyle = '#aaa';
    c.fillText('flash', x + 2, y + s.height + 13);
  }
  y += rowH + 40;
  // ---- arena mock: a phone-width view (430 x 640 world units) at 1.5x
  const VW = 430;
  const VH = 640;
  const S = 1.5;
  const ox = 10;
  const oy = y;
  c.save();
  c.beginPath();
  c.rect(ox, oy, VW * S, VH * S);
  c.clip();
  c.translate(ox, oy);
  c.scale(S, S);
  const tile = A.sextonGround();
  const pat = c.createPattern(tile, 'repeat');
  c.fillStyle = pat;
  c.fillRect(0, 0, VW, VH);
  // world origin: centre of the arena at (215, 330) - view shows y -330..310
  c.translate(215, 330);
  const put = (n, wx, wy, sc = 1, flip = 1, alpha = 1) => {
    const { cv: s, d } = bake(n, false);
    c.save();
    c.globalAlpha = alpha;
    c.translate(wx, wy);
    c.scale(flip * sc / SCALE, sc / SCALE);
    c.drawImage(s, -d.ax * s.width, -d.ay * s.height);
    c.restore();
  };
  // rim
  c.strokeStyle = 'rgba(143,195,238,0.25)';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(0, 0, 600, 0, Math.PI * 2);
  c.stroke();
  put('sexton_grave', 0, -210);
  const ents = [];
  ents.push(['sexton_stone_0', 95, -190 - 26]);
  ents.push(['sexton_stone_1', -165, -95 - 26]);
  ents.push(['sexton_stone_2', 165, 95 - 26]);
  ents.push(['sexton_stone_3', -95, 165 - 26]);
  ents.push(['sexton_post_off', -233, 233]);
  ents.push(['sexton_post_on', 233, 233]);
  ents.push(['sexton_post_off', 160, -233]);
  // danger marks for bells (the view's look)
  const bells = [[-60, 60, 's', 0.3], [70, 70, 'm', 0.65], [-20, 190, 'l', 0.85], [120, 170, 'l', 0.2]];
  for (const [bx, by, k, f] of bells) {
    const r = 70;
    c.fillStyle = 'rgba(143,195,238,0.08)';
    c.beginPath();
    c.arc(bx, by, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(143,195,238,0.75)';
    c.lineWidth = 2.5;
    c.stroke();
    // fuse ring: remaining fraction
    const rr = k === 's' ? 16 : k === 'm' ? 20 : 25;
    c.strokeStyle = 'rgba(10,12,18,0.7)';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(bx, by - 8, rr, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = f > 0.7 ? '#f0fbff' : '#8fc3ee';
    c.lineWidth = 3.5;
    c.beginPath();
    c.arc(bx, by - 8, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - f));
    c.stroke();
    ents.push(['sexton_bell_' + k, bx, by]);
  }
  // a shovel mark
  c.fillStyle = 'rgba(143,195,238,0.1)';
  c.beginPath();
  c.arc(-150, 30, 60, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(143,195,238,0.8)';
  c.stroke();
  ents.push(['sexton_sow_b', 20, -110]);
  ents.sort((a, b) => a[2] - b[2]);
  for (const [n, ex, ey] of ents) put(n, ex, ey, n.startsWith('sexton_sow') ? 1.15 : 1);
  put('sexton_clod', -110, -40);
  // the hero stand-in
  c.fillStyle = '#ffd27a';
  c.beginPath();
  c.arc(-10, 120, 12, 0, Math.PI * 2);
  c.fill();
  c.globalCompositeOperation = 'lighter';
  put('sexton_mist', -120, -20, 2.2, 1, 0.35);
  put('sexton_mist', 140, 260, 2.6, 1, 0.3);
  c.restore();
  // vignette
  c.drawImage(A.sextonVignette(), ox, oy, VW * S, VH * S);
  c.fillStyle = '#ddd';
  c.fillText('arena mock: 430 x 640 world units (phone width) at 1.5x', ox, oy + VH * S + 16);
  // ---- phone-size boss row: every frame at true scale (1 world unit = 1 css px * 1.25 boss scale)
  let px = ox + VW * S + 20;
  let py = oy;
  c.fillStyle = '#ddd';
  c.fillText('frames at phone size (boss scale 1.25, 1 unit = 1 px)', px, py + 12);
  py += 20;
  const fr = names.filter((n) => /sexton_(walk|stand|sow|dig|toll|rise|fall)/.test(n));
  let k = 0;
  for (const n of fr) {
    const { cv: s, d } = bake(n, false);
    const cx = px + (k % 5) * 95 + 45;
    const cy = py + Math.floor(k / 5) * 150 + 130;
    c.fillStyle = c.createPattern(tile, 'repeat');
    c.fillRect(cx - 45, cy - 125, 92, 145);
    c.drawImage(s, cx - d.ax * s.width * 1.25 / SCALE, cy - d.ay * s.height * 1.25 / SCALE, (s.width * 1.25) / SCALE, (s.height * 1.25) / SCALE);
    c.fillStyle = '#aaa';
    c.fillText(n.replace('sexton_', ''), cx - 40, cy + 18);
    k++;
  }
  window.__done = true;
});
fs.mkdirSync(path.dirname(out), { recursive: true });
await page.locator('#c').screenshot({ path: out });
await page.context().browser().close();
fs.rmSync(tmp, { recursive: true, force: true });
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('wrote', out);

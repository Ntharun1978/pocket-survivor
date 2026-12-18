// Contact sheet for Boss Rush level 1 (Mossjaw): every sprite, an arena mock
// and a phone-size crop, rendered in headless Chromium.
//   node tools/bossrush/l01_mossjaw-sheet.mjs [out.png]
// Platform: headless Chromium on the cloud machine.
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const out = path.resolve(process.argv[2] ?? path.join(root, '../docs/screenshots/v3/sheets/l01_mossjaw.png'));
const lv = path.join(root, 'src/modes/bossrush/levels/l01_mossjaw');
const tmp = mkdtempSync(path.join(tmpdir(), 'l01sheet-'));

const entry = `
import { spriteToCanvas } from ${JSON.stringify(path.join(root, 'src/art/atlas.ts'))};
import { mossjawSprites, drawWaterTile, arenaLayout, POSES, MP } from ${JSON.stringify(path.join(lv, 'art.ts'))};
import { MJ, padsFor } from ${JSON.stringify(path.join(lv, 'data.ts'))};

const defs = mossjawSprites();
const cache = {};
function spr(name, s) {
  const k = name + '@' + s;
  return (cache[k] ??= spriteToCanvas(defs[name], s));
}
function put(c, name, x, y, s, rot = 0, alpha = 1, add = false) {
  const d = defs[name];
  const cv = spr(name, Math.max(0.5, s * 2));
  c.save();
  c.globalAlpha = alpha;
  if (add) c.globalCompositeOperation = 'lighter';
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s / Math.max(0.5, s * 2), s / Math.max(0.5, s * 2));
  c.drawImage(cv, -d.ax * cv.width, -d.ay * cv.height);
  c.restore();
}
function label(c, t, x, y) {
  c.fillStyle = '#cfe8c0';
  c.font = '13px sans-serif';
  c.fillText(t, x, y);
}

function arena(c, cx, cy, s, focus) {
  // world -> canvas: (x, y) -> (cx + x*s, cy + y*s)
  const pads = padsFor();
  c.save();
  c.fillStyle = MP.bg;
  c.fillRect(cx - 700 * s, cy - 700 * s, 1400 * s, 1400 * s);
  c.beginPath();
  c.arc(cx, cy, (MJ.arenaR + 4) * s, 0, Math.PI * 2);
  c.save();
  c.clip();
  const tile = drawWaterTile(512);
  const pat = c.createPattern(tile, 'repeat');
  pat.setTransform(new DOMMatrix().translate(cx, cy).scale(s * 0.5));
  c.fillStyle = pat;
  c.fillRect(cx - 700 * s, cy - 700 * s, 1400 * s, 1400 * s);
  c.restore();
  const items = arenaLayout(MJ.arenaR, MJ.ringR, pads);
  for (const it of items) if (!it.upright) put(c, it.tex, cx + it.x * s, cy + it.y * s, it.scale * s, it.rot);
  // the glowing target pad and the danger marks
  const tp = pads[2];
  put(c, 'mossjaw_padglow', cx + tp.x * s, cy + tp.y * s, s, 0, 0.8, true);
  const dz = MP.danger;
  c.lineWidth = 3;
  c.strokeStyle = dz;
  c.fillStyle = 'rgba(255,61,110,0.18)';
  c.beginPath();
  c.arc(cx + tp.x * s, cy + tp.y * s, 90 * s, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  const toad = pads[0];
  const hero = focus ?? { x: 40, y: 20 };
  const a = Math.atan2(hero.y - toad.y, hero.x - toad.x);
  // tongue line
  const nx = -Math.sin(a) * 22 * s, ny = Math.cos(a) * 22 * s;
  const x1 = cx + (toad.x + Math.cos(a) * 30) * s, y1 = cy + (toad.y + Math.sin(a) * 30) * s;
  const x2 = x1 + Math.cos(a) * 470 * s, y2 = y1 + Math.sin(a) * 470 * s;
  c.beginPath();
  c.moveTo(x1 + nx, y1 + ny); c.lineTo(x2 + nx, y2 + ny); c.lineTo(x2 - nx, y2 - ny); c.lineTo(x1 - nx, y1 - ny); c.closePath();
  c.fill(); c.stroke();
  // croak cone from pad 4
  const cp = pads[4];
  const ca = Math.atan2(hero.y - cp.y, hero.x - cp.x);
  c.beginPath();
  c.moveTo(cx + cp.x * s, cy + cp.y * s);
  c.arc(cx + cp.x * s, cy + cp.y * s, MJ.croakLen * s, ca - MJ.croakHalf, ca + MJ.croakHalf);
  c.closePath();
  c.fill(); c.stroke();
  for (const it of items) if (it.upright) put(c, it.tex, cx + it.x * s, cy + it.y * s, it.scale * s, it.rot);
  // the toad and its light
  put(c, 'mossjaw_waterglow', cx + toad.x * s, cy + (toad.y + 20) * s, s, 0, 0.5, true);
  put(c, 'mossjaw_shadow', cx + toad.x * s, cy + (toad.y + 28) * s, s);
  put(c, 'mossjaw_sit', cx + toad.x * s, cy + (toad.y + 30) * s, s * 1.0);
  put(c, 'mossjaw_back', cx + cp.x * s, cy + (cp.y + 30) * s, s * 1.0);
  // a hero stand-in
  c.fillStyle = '#ffe9a8';
  c.beginPath();
  c.arc(cx + hero.x * s, cy + (hero.y - 12) * s, 12 * s, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

const W = 1500, H = 2140;
const cv = document.createElement('canvas');
cv.width = W; cv.height = H;
document.body.appendChild(cv);
const c = cv.getContext('2d');
c.fillStyle = '#10201a';
c.fillRect(0, 0, W, H);
// 1. the toad's poses at 1.6x (world units)
const names = Object.keys(POSES);
names.forEach((n, i) => {
  const x = 140 + (i % 5) * 300, y = 250 + Math.floor(i / 5) * 270;
  c.fillStyle = '#17473a';
  c.fillRect(x - 140, y - 210, 290, 250);
  put(c, 'mossjaw_shadow', x, y - 2, 1.6);
  put(c, 'mossjaw_' + n, x, y, 1.6);
  label(c, n, x - 130, y + 30);
});
// small pieces
const small = ['mossjaw_sac', 'mossjaw_lamp', 'mossjaw_lamp_out', 'mossjaw_pad0', 'mossjaw_pad3', 'mossjaw_padglow', 'mossjaw_flower', 'mossjaw_bud', 'mossjaw_stone0', 'mossjaw_wall1', 'mossjaw_reeds', 'mossjaw_firefly', 'mossjaw_drop'];
small.forEach((n, i) => {
  const x = 70 + i * 110, y = 650;
  const add = n.includes('glow') || n.includes('firefly');
  put(c, n, x, y, n.includes('pad') ? 0.6 : 1.2, 0, 1, add);
  c.save(); c.font = '10px sans-serif'; c.fillStyle = '#cfe8c0'; c.fillText(n.replace('mossjaw_', ''), x - 40, y + 70); c.restore();
});
// 2. the arena
label(c, 'arena mock (0.55 px per unit)', 20, 760);
arena(c, 380, 1110, 0.55, null);
// 3. phone-size crop: ~0.9 px per unit, 390 x 700
label(c, 'phone size (0.9 px/unit, 390x700)', 820, 760);
c.save();
c.beginPath();
c.rect(820, 780, 390, 700);
c.clip();
const pads = padsFor();
arena(c, 820 + 195 - pads[0].x * 0.9, 780 + 350 - (pads[0].y + 150) * 0.9, 0.9, { x: 30, y: -80 });
c.restore();
// 4. lily tile
label(c, 'water tile', 20, 1500);
c.drawImage(drawWaterTile(512), 20, 1510, 300, 300);
window.__ready = true;
`;
writeFileSync(path.join(tmp, 'entry.ts'), entry);
const { build } = await import('vite');
await build({
  root: tmp,
  configFile: false,
  logLevel: 'error',
  build: { outDir: path.join(tmp, 'dist'), emptyOutDir: true, minify: false, lib: { entry: path.join(tmp, 'entry.ts'), formats: ['iife'], name: 'Sheet', fileName: () => 'sheet.js' } },
});
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 2140 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.setContent('<!doctype html><html><body style="margin:0;background:#000"></body></html>');
await page.addScriptTag({ content: readFileSync(path.join(tmp, 'dist', 'sheet.js'), 'utf8') });
await page.waitForFunction(() => window.__ready, null, { timeout: 20000 }).catch(() => {});
mkdirSync(path.dirname(out), { recursive: true });
await page.screenshot({ path: out, fullPage: true });
await browser.close();
rmSync(tmp, { recursive: true, force: true });
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('wrote', out);

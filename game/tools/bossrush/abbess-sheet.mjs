// Renders the Tallow Abbess's sprites and a mock of the Wax Chapel to a PNG.
//   node tools/bossrush/abbess-sheet.mjs [out.png]
// Bundles the level's art with rolldown, paints it in headless Chromium.
// Platform: headless Chromium on the cloud machine.
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'rolldown';
const { chromium } = createRequire(import.meta.url)('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const game = path.resolve(here, '../..');
const out = path.resolve(process.argv[2] ?? path.join(game, '../docs/screenshots/v3/sheets/abbess.png'));
const lvl = path.join(game, 'src/modes/bossrush/levels/l02_abbess');
const tmp = mkdtempSync(path.join(tmpdir(), 'abbess-sheet-'));
const entry = path.join(tmp, 'entry.ts');
writeFileSync(
  entry,
  `
import { abbessSprites, abbessGround } from ${JSON.stringify(path.join(lvl, 'art.ts'))};
import { PEWS, SCONCES, ALTAR, AB } from ${JSON.stringify(path.join(lvl, 'data.ts'))};
import { VIEW } from ${JSON.stringify(path.join(lvl, 'view.ts'))};
(window as any).ART = { abbessSprites, abbessGround, PEWS, SCONCES, ALTAR, AB, danger: VIEW.danger };
`,
);
await build({ input: entry, output: { format: 'iife', file: path.join(tmp, 'bundle.js') }, logLevel: 'silent', platform: 'browser' });
const js = readFileSync(path.join(tmp, 'bundle.js'), 'utf8');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.setContent('<html><body style="margin:0;background:#111"><canvas id="cv"></canvas></body></html>');
await page.addScriptTag({ content: js });
await page.evaluate(() => {
  const A = window.ART;
  const defs = A.abbessSprites();
  const S = 1.3;
  const W = 1400;
  const cv = document.getElementById('cv');
  cv.width = W;
  cv.height = 2300;
  const c = cv.getContext('2d');
  c.fillStyle = '#1a100c';
  c.fillRect(0, 0, cv.width, cv.height);
  c.font = '13px sans-serif';
  const paint = (name, x, y, s) => {
    const d = defs[name];
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    if (d.shadow) {
      c.save();
      c.scale(1, 0.42);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, d.shadow);
      g.addColorStop(0, 'rgba(2,3,10,0.5)');
      g.addColorStop(1, 'rgba(2,3,10,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, d.shadow, 0, 6.283);
      c.fill();
      c.restore();
    }
    d.draw(c);
    c.restore();
  };
  // 1. sprite sheet at 2x
  let x = 20;
  let y = 20;
  let rowH = 0;
  const names = Object.keys(defs).filter((n) => !n.startsWith('abbess_pew_'));
  for (const n of names) {
    const d = defs[n];
    const w = d.w * S;
    const h = d.h * S;
    if (x + w > W - 20) {
      x = 20;
      y += rowH + 26;
      rowH = 0;
    }
    c.fillStyle = '#2a1c16';
    c.fillRect(x, y, w, h);
    paint(n, x + d.ax * w, y + d.ay * h, S);
    c.fillStyle = '#cbb';
    c.fillText(n, x, y + h + 14);
    x += w + 12;
    rowH = Math.max(rowH, h);
  }
  y += rowH + 30;
  // 2. phone-size crop of the chapel (1 world unit = 1 css px at 390 wide; the game shows ~430 units across)
  const tile = A.abbessGround(256);
  const drawArena = (ox, oy, vw, vh, cx, cy, sc, label) => {
    c.save();
    c.beginPath();
    c.rect(ox, oy, vw, vh);
    c.clip();
    c.translate(ox + vw / 2, oy + vh / 2);
    c.scale(sc, sc);
    c.translate(-cx, -cy);
    c.fillStyle = '#140b08';
    c.fillRect(cx - 2000, cy - 2000, 4000, 4000);
    c.save();
    c.beginPath();
    c.arc(0, 0, A.AB.arenaR, 0, 6.283);
    c.clip();
    for (let ty = -768; ty < 768; ty += 256) for (let tx = -768; tx < 768; tx += 256) c.drawImage(tile, tx, ty);
    c.restore();
    c.lineWidth = 26;
    c.strokeStyle = '#22160f';
    c.beginPath();
    c.arc(0, 0, A.AB.arenaR + 13, 0, 6.283);
    c.stroke();
    // stained light (additive)
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.35;
    for (const [sx, sy] of [[-150, -420], [0, -440], [150, -420]]) paint('abbess_stain', sx, sy, 1.4);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    // wax trail
    c.lineCap = 'round';
    c.lineWidth = 60;
    c.strokeStyle = 'rgba(176,122,58,0.9)';
    c.beginPath();
    c.moveTo(-170, -150);
    c.lineTo(80, 60);
    c.stroke();
    c.lineWidth = 46;
    c.strokeStyle = 'rgba(243,201,139,0.95)';
    c.stroke();
    // danger marks: a drip and a Vesper ray
    const d = '#' + A.danger.fill.toString(16).padStart(6, '0');
    const hot = '#' + A.danger.hot.toString(16).padStart(6, '0');
    for (const [dx, dy] of [[0, 170], [120, 170], [-120, 170], [0, 290], [0, 50]]) {
      c.fillStyle = d + '30';
      c.beginPath();
      c.arc(dx, dy, 46, 0, 6.283);
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = hot;
      c.stroke();
    }
    c.save();
    c.translate(A.SCONCES[4][0], A.SCONCES[4][1]);
    const ang = Math.atan2(200 - A.SCONCES[4][1], -40 - A.SCONCES[4][0]);
    c.rotate(ang);
    c.fillStyle = d + '30';
    c.fillRect(0, -26, 520, 52);
    c.lineWidth = 3;
    c.strokeStyle = d;
    c.strokeRect(0, -26, 520, 52);
    c.restore();
    // things, y-sorted
    const things = [];
    for (const p of A.PEWS) things.push([((p.x0 + p.x1) / 2), p.y1, 'abbess_pew_' + Math.round(p.x1 - p.x0)]);
    A.SCONCES.forEach(([sx, sy], i) => things.push([sx, sy, i % 3 === 1 ? 'abbess_stand' : 'abbess_candle_' + 'abc'[i % 3]]));
    things.push([A.ALTAR[0], A.ALTAR[1] - 40, 'abbess_altar']);
    things.push([-170, -150, 'abbess_glide_a']);
    things.push([-40, 210, 'HERO']);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283;
      things.push([Math.cos(a) * (A.AB.arenaR + 8), Math.sin(a) * (A.AB.arenaR + 8), 'abbess_pillar']);
    }
    things.sort((a, b) => a[1] - b[1]);
    for (const [tx, ty, n] of things) {
      if (n === 'HERO') {
        c.fillStyle = '#3f6fd8';
        c.beginPath();
        c.arc(tx, ty - 14, 12, 0, 6.283);
        c.fill();
        c.fillStyle = '#ffd27a';
        c.beginPath();
        c.arc(tx + 10, ty - 20, 4, 0, 6.283);
        c.fill();
      } else paint(n, tx, ty, 1);
    }
    c.restore();
    c.fillStyle = '#eee';
    c.fillText(label, ox + 6, oy + 16);
  };
  drawArena(20, y, 390, 844, -60, 40, 390 / 430, 'phone crop (390 px wide = 430 world units)');
  drawArena(430, y, 940, 940, 0, 0, 940 / 1240, 'whole chapel');
});
await page.locator('#cv').screenshot({ path: out });
await browser.close();
rmSync(tmp, { recursive: true, force: true });
if (errors.length) {
  console.error('page errors:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('wrote', out);

// Renders the Wyrd Three's sprites and their puppet poses to a PNG (no game needed).
//   node tools/bossrush/wyrd-sheet.mjs out.png
// Bundles the level's art with rolldown, paints it in headless Chromium.
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'rolldown';
const { chromium } = createRequire(import.meta.url)('playwright');

const game = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = path.resolve(process.argv[2] ?? 'wyrd.png');
const lvl = path.join(game, 'src/modes/bossrush/levels/l09_wyrd');
const tmp = mkdtempSync(path.join(tmpdir(), 'wyrd-sheet-'));
const entry = path.join(tmp, 'entry.ts');
writeFileSync(entry, `import { wyrdSprites, wyrdGround } from ${JSON.stringify(path.join(lvl, 'art.ts'))};
import { Rig } from ${JSON.stringify(path.join(lvl, 'rig.ts'))};
(window as any).ART = { wyrdSprites, wyrdGround, Rig };`);
await build({ input: entry, output: { format: 'iife', file: path.join(tmp, 'bundle.js') }, logLevel: 'silent', platform: 'browser' });
const js = readFileSync(path.join(tmp, 'bundle.js'), 'utf8');
rmSync(tmp, { recursive: true, force: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.setContent('<html><body style="margin:0;background:#111"><canvas id="cv"></canvas></body></html>');
await page.addScriptTag({ content: js });
await page.evaluate(() => {
  const A = window.ART;
  const defs = A.wyrdSprites();
  const cv = document.getElementById('cv');
  const W = 1500, S = 1.25;
  cv.width = W;
  cv.height = 2000;
  const c = cv.getContext('2d');
  c.lineJoin = c.lineCap = 'round';
  const pat = c.createPattern(A.wyrdGround(), 'repeat');
  pat.setTransform(new DOMMatrix().scale(0.5 * S));
  c.fillStyle = pat;
  c.fillRect(0, 0, W, cv.height);
  c.font = '12px sans-serif';
  const poses = [
    ['idle', { act: 0, speed: 0, aim: 0.3, left: 9 }],
    ['walk', { act: 0, speed: 200, aim: 0.3, left: 9 }],
    ['wind-up', { act: 1, speed: 0, aim: 0.5, left: 0.5 }],
    ['strike', { act: 2, speed: 0, aim: 0.5, left: 9 }],
    ['dash', { act: 3, speed: 0, aim: 0.2, left: 9 }],
    ['weave', { act: 4, speed: 0, aim: 0, left: 9 }],
  ];
  for (let who = 0; who < 3; who++) {
    poses.forEach(([label, k], i) => {
      const rig = new A.Rig(who);
      for (let f = 0; f < 47; f++) rig.update({ ...k, time: 1 + f / 60 }, 1 / 60);
      c.save();
      c.translate(130 + i * 245, 290 + who * 270);
      c.fillStyle = '#ccc';
      c.fillText(label, -20, 24);
      c.scale(S, S);
      for (const p of rig.parts) {
        if (!p.on) continue;
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.scale(p.sx, p.sy);
        defs[p.tex].draw(c);
        c.restore();
      }
      c.translate(rig.crownX, rig.crownY - 6);
      defs['wyrd_crown_' + 'bsm'[who]].draw(c);
      c.restore();
    });
  }
  let x = 10, y = 880, h = 0;
  for (const [n, d] of Object.entries(defs)) {
    const w = d.w * S;
    if (x + w > W - 10) { x = 10; y += h + 18; h = 0; }
    c.save();
    c.translate(x + d.ax * w, y + d.ay * d.h * S);
    c.scale(S, S);
    d.draw(c);
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,.15)';
    c.lineWidth = 1;
    c.strokeRect(x, y, w, d.h * S);
    c.fillStyle = '#ccc';
    c.fillText(n.replace('wyrd_', ''), x, y + d.h * S + 12);
    x += w + 8;
    h = Math.max(h, d.h * S);
  }
});
await page.locator('#cv').screenshot({ path: out });
await browser.close();
if (errors.length) { console.log('ERRORS', errors.slice(0, 4)); process.exitCode = 1; } else console.log(out);

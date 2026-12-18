// Contact sheet for Boss Rush level 4 (Sir Pellam): bakes the level's sprites
// with Canvas2D in headless Chromium, composes the knight's rig in eight
// facings and every pose, and mocks the Prior's Yard at phone scale.
//   node tools/bossrush/prior-sheet.mjs  ->  docs/screenshots/v3/sheets/prior.png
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
const out = resolve(game, '../docs/screenshots/v3/sheets/prior.png');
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
const W = 1800, H = 3900;
const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const c = cv.getContext('2d');
c.fillStyle = '#0d1016'; c.fillRect(0, 0, W, H);
c.fillStyle = '#dfe6ef'; c.font = 'bold 26px sans-serif';
c.fillText('Sir Pellam, the Iron Prior - level 4 sheet (world units x2 top, x1 = phone scale below)', 20, 36);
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
c.fillStyle = pat; c.fillRect(0, y - 10, W, 820);
c.fillStyle = '#dfe6ef'; c.font = 'bold 20px sans-serif'; c.fillText('Facings (E..NE) - walk / shield on back (phase 2) / sweep wind-up / strike / charge / kick / throw / flip / stun', 20, y + 14);
const acts = [
  ['walk', 0, false], ['walk', 0, true], ['sweepWind', 0.7, false], ['sweepStrike', 0.5, false], ['dash', 0.5, false], ['kick', 0.5, false], ['throw', 0.4, true], ['flip', 0.45, false], ['stun', 0.3, false],
];
for (let i = 0; i < 8; i++) {
  const face = (i * Math.PI) / 4;
  for (let j = 0; j < acts.length; j++) {
    const [act, p, back] = acts[j];
    knight(c, 90 + j * 190, y + 150 + i * 82 - (i % 2) * 0, { face, shieldBack: back, act, p, stepPh: 1.2 + i, moving: act === 'walk', half: PR.sweep.half, time: 1 }, 0.62);
  }
}
y += 840;
// 3. the yard mock at phone scale (1 unit = 1 px, a 430 x 760 window like a phone), twice
function yard(ox, oy, title, scene) {
  const vw = 430, vh = 760;
  c.save(); c.beginPath(); c.rect(ox, oy, vw, vh); c.clip();
  c.translate(ox + vw / 2, oy + vh / 2 - scene.cy);
  c.fillStyle = '#07090d'; c.fillRect(-1000, -1000, 2000, 2000);
  c.save(); c.beginPath(); c.arc(0, 0, PR.arenaR, 0, Math.PI * 2); c.clip(); c.fillStyle = pat; c.fillRect(-700, -700, 1400, 1400); c.restore();
  c.strokeStyle = '#3a404b'; c.lineWidth = 14; c.beginPath(); c.arc(0, 0, PR.arenaR + 7, 0, Math.PI * 2); c.stroke();
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 + 0.26; put(c, 'prior_banner', Math.cos(a) * (PR.arenaR + 14), Math.sin(a) * (PR.arenaR + 14)); }
  put(c, 'prior_gate_dark', 0, -PR.arenaR + 4); put(c, 'prior_portcullis', 0, -PR.arenaR + 4 - (scene.gate ?? 0)); put(c, 'prior_gate', 0, -PR.arenaR + 4);
  scene.under?.(c);
  const items = [];
  for (const [px, py] of PR.pillars) items.push([py, () => put(c, scene.cracked && px < 0 && py < 0 ? 'prior_pillar_cr' : 'prior_pillar', px, py)]);
  for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
    const bx = Math.cos(a) * 560, by = Math.sin(a) * 560;
    items.push([by, () => { put(c, 'prior_brazier', bx, by); put(c, 'prior_fire_1', bx, by - 50); c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(bx, by - 60, 0, bx, by - 60, 90); g.addColorStop(0, 'rgba(255,170,80,0.35)'); g.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g; c.fillRect(bx - 90, by - 150, 180, 180); c.restore(); }]);
  }
  items.push([scene.by, () => knight(c, scene.bx, scene.by, scene.k)]);
  items.push([scene.hy, () => { c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(scene.hx, scene.hy, 12, 5, 0, 0, 7); c.fill(); c.fillStyle = '#ffb347'; c.beginPath(); c.arc(scene.hx, scene.hy - 14, 11, 0, 7); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 2; c.stroke(); }]);
  items.sort((a, b) => a[0] - b[0]); for (const [, f] of items) f();
  scene.over?.(c);
  c.restore();
  c.fillStyle = '#dfe6ef'; c.font = 'bold 16px sans-serif'; c.fillText(title, ox, oy - 8);
}
function armourArc(c, bx, by, face, back) {
  const cen = back ? face + Math.PI : face;
  c.lineWidth = 7; c.strokeStyle = 'rgba(150,190,235,0.75)';
  c.beginPath(); c.arc(bx, by, 50, cen - PR.armourHalf, cen + PR.armourHalf); c.stroke();
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,120,100,0.4)';
  c.beginPath(); c.arc(bx, by, 50, cen + PR.armourHalf + 0.15, cen - PR.armourHalf - 0.15 + Math.PI * 2); c.stroke();
}
function sweepArc(c, bx, by, face, p) {
  const a0 = face - PR.sweep.half, a1 = face + PR.sweep.half, R = PR.sweep.r;
  c.fillStyle = 'rgba(255,59,59,' + (0.1 + p * 0.12) + ')'; c.beginPath(); c.moveTo(bx, by); c.arc(bx, by, R, a0, a1); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,59,59,0.16)'; c.beginPath(); c.moveTo(bx, by); c.arc(bx, by, R * p, a0, a1); c.closePath(); c.fill();
  c.strokeStyle = p > 0.7 ? '#ffd0c0' : '#ff3b3b'; c.lineWidth = 3; c.beginPath(); c.moveTo(bx, by); c.arc(bx, by, R, a0, a1); c.closePath(); c.stroke();
}
function lane(c, x1, y1, x2, y2, r) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L * r, ny = dx / L * r;
  c.fillStyle = 'rgba(255,59,59,0.16)'; c.beginPath(); c.moveTo(x1 + nx, y1 + ny); c.lineTo(x2 + nx, y2 + ny); c.lineTo(x2 - nx, y2 - ny); c.lineTo(x1 - nx, y1 - ny); c.closePath(); c.fill();
  c.strokeStyle = '#ff3b3b'; c.lineWidth = 2.5; c.stroke();
}
const bx = 0, by = -80;
yard(30, y + 30, 'Phase 1: facing south, sweep winding up (front armoured: blue arc)', {
  cy: -60, bx, by, hx: 40, hy: 180, gate: 60,
  k: { face: Math.PI / 2 - 0.3, shieldBack: false, act: 'sweepWind', p: 0.8, stepPh: 0, moving: false, half: PR.sweep.half, time: 0 },
  under: (c) => { armourArc(c, bx, by, Math.PI / 2 - 0.3, false); sweepArc(c, bx, by, Math.PI / 2 - 0.3, 0.8); },
});
yard(490, y + 30, 'Charge lane into a pillar (stun), cracked pillar', {
  cy: -120, bx: -60, by: -40, hx: -150, hy: -140, cracked: true,
  k: { face: Math.atan2(-175, -180), shieldBack: false, act: 'bash', p: 0.5, stepPh: 0, moving: false, time: 0 },
  under: (c) => { armourArc(c, -60, -40, Math.atan2(-175, -180), false); lane(c, -60, -40, -184, -168, 30); },
});
yard(950, y + 30, 'Phase 2: shield on his back, javelin walls', {
  cy: 40, bx: 0, by: 0, hx: 20, hy: 200,
  k: { face: Math.PI / 2 + 0.1, shieldBack: true, act: 'throw', p: 0.3, stepPh: 0, moving: false, time: 0 },
  under: (c) => { armourArc(c, 0, 0, Math.PI / 2 + 0.1, true); lane(c, 0, 30, -40, 400, 14);
    for (const [x1, y1, x2, y2] of [[60, 150, 110, 250], [-160, 200, -210, 300]]) { const a = Math.atan2(y2 - y1, x2 - x1); put(c, 'prior_javwall', (x1 + x2) / 2, (y1 + y2) / 2, a); } },
});
yard(1410 - 50, y + 30, 'Stunned (stars) / walking north', {
  cy: -80, bx: 60, by: -60, hx: 60, hy: 120,
  k: { face: -Math.PI / 2 + 0.4, shieldBack: false, act: 'walk', p: 0, stepPh: 0.8, moving: true, time: 0 },
  under: (c) => armourArc(c, 60, -60, -Math.PI / 2 + 0.4, false),
  over: (c) => { for (let k = 0; k < 3; k++) { const a = k * 2.1; put(c, 'prior_star', 60 + Math.cos(a) * 22, -60 - 125 + Math.sin(a) * 7); } },
});
document.title = 'done';
`;
writeFileSync(join(tmp, 'entry.ts'), entry);
await build({ input: join(tmp, 'entry.ts'), output: { file: join(tmp, 'bundle.js'), format: 'iife' }, logLevel: 'warn' });
writeFileSync(join(tmp, 'index.html'), '<!doctype html><html><body style="margin:0;background:#000"><canvas id="c"></canvas><script src="bundle.js"></script></body></html>');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1800, height: 3900 } });
page.on('console', (m) => console.log('[page]', m.text()));
page.on('pageerror', (e) => console.log('[page error]', e.message));
await page.goto('file://' + join(tmp, 'index.html'));
await page.waitForFunction(() => document.title === 'done', null, { timeout: 30000 });
mkdirSync(dirname(out), { recursive: true });
await page.locator('#c').screenshot({ path: out });
await browser.close();
console.log('wrote', out);

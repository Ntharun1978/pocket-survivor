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
const argOut = process.argv.slice(2).find((x) => !x.startsWith('--'));
const out = path.resolve(argOut ?? path.join(root, '../docs/screenshots/v3/sheets/' + (process.argv.includes('--live') ? 'l01_mossjaw_live.png' : 'l01_mossjaw.png')));
const lv = path.join(root, 'src/modes/bossrush/levels/l01_mossjaw');
const tmp = mkdtempSync(path.join(tmpdir(), 'l01sheet-'));
const live = process.argv.includes('--live');
const imp = (p) => JSON.stringify(path.join(root, p));
const liveEntry = `
import { Renderer } from ${imp('src/render/renderer.ts')};
import { Sim } from ${imp('src/sim/sim.ts')};
import { registerRules } from ${imp('src/sim/mode.ts')};
import { botInput } from ${imp('src/sim/bot.ts')};
import { fightBehave, fightDamageMod, fightDeath, fightLate, fightMoveHero, startFight } from ${imp('src/modes/bossrush/fight.ts')};
import { LEVEL } from ${imp('src/modes/bossrush/levels/l01_mossjaw/index.ts')};

let f = null;
registerRules({ id: 'sheet-l01', actives: ['storm'], starters: ['storm'], passives: ['bright'], init: () => ({
  pacer: { update() {}, hpMul: () => 1 },
  moveHero: (sim, mx, my, ml, dt) => fightMoveHero(f, sim, mx, my, ml, dt),
  behave: (sim, e, dt, dx, dy, d, fr) => fightBehave(f, sim, e, dt, dx, dy, d, fr),
  late: (sim, dt) => fightLate(f, sim, dt),
  damageMod: (sim, e, a, src) => fightDamageMod(f, sim, e, a, src),
  onEnemyDeath(sim, e) { if (fightDeath(f, sim, e)) sim.onBossDown(e); },
  botScore: (sim, px, py) => LEVEL.arena.botScore(f.ctx, px, py),
}) });

const W = 390, H = 760;
const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
const R = new Renderer();
await R.init(canvas, W, H, 1);
R.resize(W, H, 1);
let lv = null;
R.loadMode({
  background: LEVEL.view.background,
  sprites: LEVEL.view.sprites,
  groundTile: LEVEL.view.groundTile,
  vignette: LEVEL.view.vignette,
  create(ctx) {
    lv = LEVEL.view.create(ctx);
    return {
      enemyArt: lv.enemyArt, eshotTex: lv.eshotTex ?? 'glow', heroLight: LEVEL.view.heroLight, danger: LEVEL.view.danger,
      reset: (s) => lv.reset(s),
      update: (sim, dt, cull, low, time) => lv.update(sim, f.ctx.a, dt, cull, low, time),
      drawSpecial: (e, sim, dt, time) => lv.drawSpecial(e, sim, f.ctx.a, dt, time),
      endSpecial: () => lv.endSpecial(),
      drawHazard: (g, z, p, t) => lv.drawHazard(g, z, p, t),
      event: (ev, sim, low, calm) => lv.event(ev, sim, low, calm),
      destroy: () => lv.destroy(),
    };
  },
});
const sim = new Sim({ seed: 3, mode: 'sheet-l01' });
sim.chooseStarter('storm');
sim.skill('storm').tier = 2;
f = startFight(sim, LEVEL, 1);
sim.hero.x = 60; sim.hero.y = -40;
R.reset(sim);
const shots = [];
const input = { mx: 0, my: 0 };
const dt = 1 / 60;
const a = f.ctx.a;
const want = [
  ['intro 0.5', () => a.act === 'intro' && a.actT >= 0.5],
  ['intro 1.3', () => a.act === 'intro' && a.actT >= 1.3],
  ['intro 2.6', () => a.act === 'intro' && a.actT >= 2.6],
  ['tongue warn', () => a.act === 'tongue' && a.actT >= 0.8],
  ['tongue lash', () => a.act === 'tongue' && a.tongue > 0.9],
  ['hop crouch', () => a.act === 'hop' && a.actT >= 0.3],
  ['hop air', () => a.act === 'hop' && a.actT >= 0.85],
  ['hop land', () => a.act === 'hop' && a.actT >= 1.36],
  ['stuck', () => a.act === 'hop' && a.actT >= 2.4],
  ['croak warn', () => a.act === 'croak' && a.actT >= 0.9],
  ['croak blast', () => a.act === 'croak' && a.actT >= 1.42],
];
let k = 0;
let killAt = -1;
for (let i = 0; i < 60 * 70 && shots.length < 15; i++) {
  if (sim.phase === 'levelup') sim.chooseCard(0);
  if (sim.tick % 4 === 0) botInput(sim, input);
  // keep Wick near the toad so the frames show both
  if (f.ctx.boss && a.act !== 'intro') {
    const b = f.ctx.boss; const dx = b.x - sim.hero.x, dy = b.y - sim.hero.y; const d = Math.hypot(dx, dy);
    if (d > 260) { input.mx = dx / d; input.my = dy / d; }
  }
  if (sim.phase === 'playing' || sim.winT > 0) sim.step(dt, input);
  R.handleEvents(sim.events, sim);
  sim.events.length = 0;
  R.frame(sim, dt);
  if (k < want.length && want[k][1]()) {
    shots.push([want[k][0], canvas.toDataURL()]);
    k++;
    if (k === want.length) killAt = i + 30;
  }
  if (i === killAt && f.ctx.boss) sim.damage(f.ctx.boss, 1e6, 'storm');
  if (killAt > 0 && i > killAt) {
    const t = (i - killAt) / 60;
    for (const [lab, at] of [['defeat 0.3', 0.3], ['defeat 1.3', 1.3], ['defeat 2.0', 2.0], ['defeat 2.6', 2.6]]) {
      if (Math.abs(t - at) < 0.5 / 60 && !shots.some((s) => s[0] === lab)) shots.push([lab, canvas.toDataURL()]);
    }
  }
}
// grid them
const cols = 5, sc = 0.72;
const out = document.createElement('canvas');
out.width = Math.ceil(cols * W * sc + 20);
out.height = Math.ceil(Math.ceil(shots.length / cols) * (H * sc + 24) + 10);
const c = out.getContext('2d');
c.fillStyle = '#0a1410'; c.fillRect(0, 0, out.width, out.height);
for (let i = 0; i < shots.length; i++) {
  const img = new Image();
  img.src = shots[i][1];
  await img.decode();
  const x = 10 + (i % cols) * W * sc, y = 10 + Math.floor(i / cols) * (H * sc + 24);
  c.drawImage(img, x, y, W * sc - 6, H * sc);
  c.fillStyle = '#cfe8c0'; c.font = '14px sans-serif'; c.fillText(shots[i][0], x + 4, y + H * sc + 16);
}
document.body.innerHTML = '';
document.body.appendChild(out);
window.__audio = { shots: shots.map((s) => s[0]) };
window.__ready = true;
`;

const entry = `
import { spriteToCanvas } from ${JSON.stringify(path.join(root, 'src/art/atlas.ts'))};
import { mossjawSprites, drawWaterTile, arenaLayout, POSES, MP } from ${JSON.stringify(path.join(lv, 'art.ts'))};
import { MJ, padsFor } from ${JSON.stringify(path.join(lv, 'data.ts'))};
import { AUDIO } from ${JSON.stringify(path.join(lv, 'audio.ts'))};
import { registerSfx, buildSfx, SPECS } from ${JSON.stringify(path.join(root, 'src/audio/sfx.ts'))};
import { registerSongs, TrackPlayer } from ${JSON.stringify(path.join(root, 'src/audio/music.ts'))};
import { makeRng } from ${JSON.stringify(path.join(root, 'src/audio/synth.ts'))};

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
// 5. audio: render every effect and the song offline, measure, draw the waveforms
registerSfx(AUDIO.sfx);
registerSongs(AUDIO.songs);
function stats(buf) {
  const d = buf.getChannelData(0);
  let peak = 0, sum = 0, last = 0;
  for (let i = 0; i < d.length; i++) {
    const a = Math.abs(d[i]);
    if (a > peak) peak = a;
    sum += d[i] * d[i];
    if (a > 0.002) last = i;
  }
  return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4), len: +(last / buf.sampleRate).toFixed(2), nan: Number.isNaN(sum) };
}
function wave(buf, x, y, w, h, name, st) {
  const d = buf.getChannelData(0);
  c.fillStyle = '#0b1712';
  c.fillRect(x, y, w, h);
  c.strokeStyle = '#ffc34d';
  c.beginPath();
  for (let i = 0; i < w; i++) {
    let m = 0;
    const a = Math.floor((i / w) * d.length), b = Math.floor(((i + 1) / w) * d.length);
    for (let j = a; j < b; j++) m = Math.max(m, Math.abs(d[j]));
    c.moveTo(x + i, y + h / 2 - m * h / 2);
    c.lineTo(x + i, y + h / 2 + m * h / 2);
  }
  c.stroke();
  c.fillStyle = '#cfe8c0';
  c.font = '11px sans-serif';
  c.fillText(name + '  peak ' + st.peak + '  rms ' + st.rms + '  len ' + st.len + 's', x + 4, y + 12);
}
(async () => {
  const out = {};
  let row = 0;
  label(c, 'audio (offline render)', 400, 1500);
  for (const name of Object.keys(AUDIO.sfx)) {
    const spec = SPECS[name];
    const oac = new OfflineAudioContext(1, Math.ceil(44100 * (spec.len + 0.4)), 44100);
    buildSfx(oac, oac.destination, 0.01, name, { p: 1, rnd: makeRng(name.length * 977), step: 0 }, spec.gain, 0);
    const buf = await oac.startRendering();
    const st = stats(buf);
    st.specLen = spec.len;
    out[name] = st;
    wave(buf, 400 + (row % 2) * 540, 1510 + Math.floor(row / 2) * 52, 520, 46, name.replace('br_mossjaw_', ''), st);
    row++;
  }
  for (const inten of [0.15, 0.9]) {
    const secs = 14;
    const oac = new OfflineAudioContext(1, 44100 * secs, 44100);
    const p = new TrackPlayer(oac, oac.destination, AUDIO.music, 0, 12345, inten);
    p.scheduleUntil(secs, inten, false);
    const buf = await oac.startRendering();
    const st = stats(buf);
    out['song@' + inten] = st;
    wave(buf, 400, 1510 + Math.ceil(row / 2) * 52, 1060, 46, 'br_mossjaw @ intensity ' + inten, st);
    row += 2;
  }
  window.__audio = out;
  window.__ready = true;
})().catch((e) => { console.error(String(e && e.stack || e)); window.__ready = true; });
`;
writeFileSync(path.join(tmp, 'entry.ts'), live ? liveEntry : entry);
const { build } = await import('vite');
await build({
  root: tmp,
  configFile: false,
  logLevel: 'error',
  build: { outDir: path.join(tmp, 'dist'), emptyOutDir: true, minify: false, lib: { entry: path.join(tmp, 'entry.ts'), formats: ['es'], fileName: () => 'sheet.js' } },
});
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 2140 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.setContent('<!doctype html><html><body style="margin:0;background:#000"></body></html>');
await page.addScriptTag({ type: 'module', content: readFileSync(path.join(tmp, 'dist', 'sheet.js'), 'utf8') });
await page.waitForFunction(() => window.__ready, null, { timeout: 120000 }).catch(() => {});
mkdirSync(path.dirname(out), { recursive: true });
await page.screenshot({ path: out, fullPage: true });
console.log(JSON.stringify(await page.evaluate(() => window.__audio), null, 1));
await browser.close();
rmSync(tmp, { recursive: true, force: true });
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('wrote', out);

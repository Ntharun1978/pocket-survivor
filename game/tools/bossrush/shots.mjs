// Captures one Boss Rush level as the real game draws it: the entrance, then every attack in every
// phase it belongs to (while it warns, and as it lands), and the defeat, tiled into one contact sheet.
// Platform: headless Chromium on the cloud machine, dev bundle (never Android).
//   npm run build:dev && node tools/bossrush/shots.mjs <level 1..10> [out.png] [--dist dir] [--raw dir]
//     [--only attackId@phase,...] [--times 0.5,1.0,1.6] [--cols 6] [--tile 300] [--safe] [--dsf 1]
// --times: seconds after the attack begins. --raw also writes each frame at full size.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args.splice(i, 2)[1]; };
const dist = path.resolve(opt('dist', path.join(root, 'dist-dev')));
const raw = opt('raw', '');
const only = opt('only', '');
const times = opt('times', '0.55,1.05,1.7').split(',').map(Number);
const cols = Number(opt('cols', 6));
const tile = Number(opt('tile', 300));
const dsf = Number(opt('dsf', 1));
const calm = opt('calm', '') === '1'; // --calm 1: reduced flashes and reduced effects
const n = Number(args[0] ?? 1);
const out = path.resolve(args[1] ?? path.join(root, `../docs/screenshots/v3/sheets/l${String(n).padStart(2, '0')}_game.png`));
const W = 412, H = 915;

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dsf, hasTouch: true, isMobile: true })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
if (calm) await page.addInitScript(() => localStorage.setItem('wickwarden.save.v1', JSON.stringify({ v: 1, tutorialDone: true, settings: { music: 0, sfx: 0, shake: false, reducedFlashes: true, reducedEffects: true, showFps: true, haptics: false } })));
await page.goto('file://' + path.join(dist, 'index.html'));
await page.waitForSelector('.btn', { timeout: 12000 }).catch(() => { console.log('boot failed:', errors); process.exit(1); });
await page.waitForTimeout(400);
const info = await page.evaluate((n) => {
  window.__wwBrAll();
  const w = window.__ww, g = w.game;
  w.seed = 11;
  g.save.lastMode = 'bossrush';
  document.querySelector('.mode-card[data-mode="bossrush"]')?.scrollIntoView();
  g.mode = g.modeOf ? g.modeOf('bossrush') : g.mode;
  return { n };
}, n);
const card = page.locator('.mode-card[data-mode="bossrush"]');
await card.scrollIntoViewIfNeeded();
await page.waitForTimeout(350);
await card.locator('.mode-play').tap();
await page.waitForSelector('.br-tile');
await page.waitForTimeout(300);
await page.evaluate((n) => { const g = window.__ww.game; g.ms.coachDone = true; window.__ww.autoCards = true; g.showStarter({ modeData: { start: n } }); }, n);
await page.waitForSelector('.card.starter');
await page.waitForTimeout(200);
await page.evaluate(() => { window.__ww.freeze = true; });
await page.locator('.card.starter').first().tap();
await page.waitForTimeout(300);

const frames = [];
const shoot = async (label) => {
  await page.waitForTimeout(40);
  const buf = await page.screenshot();
  frames.push({ label, src: 'data:image/png;base64,' + buf.toString('base64') });
  if (raw) { fs.mkdirSync(raw, { recursive: true }); fs.writeFileSync(path.join(raw, `${String(frames.length).padStart(2, '0')}-${label.replace(/[^a-z0-9.]+/gi, '_')}.png`), buf); }
};
// through the draft to the first moment of the fight
await page.evaluate(() => {
  const w = window.__ww, sim = w.game.sim;
  w.adv(4, { bot: false, until: () => sim.ms.stage === 'fight' });
});
const lv = await page.evaluate(() => { const l = window.__ww.game.sim.ms.fight.level; return { id: l.id, intro: l.spec.intro, phases: l.spec.phases, patterns: l.patterns.map((p) => ({ id: p.id, phases: p.phases })) }; });
if (!only) {
  let at = 0;
  for (const t of [0.25, 0.55, 0.9]) {
    const to = t * lv.intro;
    await page.evaluate((s) => window.__ww.adv(s, { bot: false, safe: true }), to - at);
    at = to;
    await shoot(`entrance ${to.toFixed(1)}s`);
  }
}
await page.evaluate((s) => window.__ww.adv(s, { bot: true, safe: true }), lv.intro + 0.4);
const plan = [];
const want = only ? only.split(',').map((s) => s.split('@')) : null;
for (let ph = 1; ph <= lv.phases.length + 1; ph++) {
  plan.push({ phase: ph });
  for (const p of lv.patterns) {
    const first = ph === Math.min(...p.phases);
    const wanted = want ? want.some(([id, q]) => id === p.id && (q ? Number(q) === ph : first)) : first;
    if (wanted) plan.push({ phase: ph, id: p.id });
  }
}
for (const st of plan) {
  if (!st.id) {
    if (st.phase === 1) continue;
    await page.evaluate(({ f }) => {
      const w = window.__ww, sim = w.game.sim, c = sim.ms.fight.ctx;
      c.boss.hp = c.boss.maxHp * f;
      w.adv(0.7, { safe: true });
    }, { f: lv.phases[st.phase - 2] - 0.005 });
    if (!want) await shoot(`phase ${st.phase} begins`);
    // whatever the phase opens with runs its course
    await page.evaluate(() => { const w = window.__ww, sim = w.game.sim, b = sim.ms.fight.ctx.brain; w.adv(6, { safe: true, until: () => b.mode === 'idle' && b.t > 0.2 }); });
    continue;
  }
  const ok = await page.evaluate(({ id }) => {
    const w = window.__ww, sim = w.game.sim, c = sim.ms.fight.ctx, b = c.brain;
    // hold its health so the phase cannot move on
    const hold = c.boss.hp;
    w.holdHp = hold;
    w.adv(3, { safe: true, until: () => ((c.boss.hp = hold), b.mode === 'idle' && sim.hazards.length === 0) });
    b.interrupt(0);
    b.force(id);
    const k = b.log.length;
    return w.adv(5, { safe: true, until: () => ((c.boss.hp = hold), b.log.slice(k).includes(id)) });
  }, st);
  let at = 0;
  for (const t of times) {
    await page.evaluate((s) => { const w = window.__ww, c = w.game.sim.ms.fight?.ctx; w.adv(s, { safe: true, until: () => { if (c?.boss) c.boss.hp = w.holdHp; return false; } }); }, t - at);
    at = t;
    await shoot(`${ok ? '' : 'NOT SEEN '}P${st.phase} ${st.id} +${t}s`);
  }
}
if (!only) {
  await page.evaluate(() => { const w = window.__ww, sim = w.game.sim, c = sim.ms.fight.ctx; const f = sim.ms.fights.length;
    // (a boss may take its wounds through its bodies only, a share at a time: strike everything until it falls)
    for (let i = 0; i < 40 && sim.ms.fights.length === f; i++) { sim.damage(c.boss, c.boss.maxHp * 50, 'storm'); for (const e of sim.enemies.slice()) if (!e.dead && e !== c.boss) sim.damage(e, c.boss.maxHp * 50, 'storm'); w.adv(0.02, { safe: true }); }
    w.adv(0.3, { safe: true }); });
  await shoot('defeat 0.3s');
  await page.evaluate(() => window.__ww.adv(0.9, { safe: true }));
  await shoot('defeat 1.2s');
}
const th = Math.round((tile * H) / W);
const rows = Math.ceil(frames.length / cols);
const sheet = await (await browser.newContext({ viewport: { width: cols * (tile + 6), height: rows * (th + 24) } })).newPage();
await sheet.setContent(`<body style="margin:0;background:#111;color:#ddd;font:14px sans-serif;display:grid;grid-template-columns:repeat(${cols},${tile}px);gap:4px 6px">${frames.map((f) => `<div><div style="height:20px;overflow:hidden">${f.label}</div><img width=${tile} height=${th} src="${f.src}"></div>`).join('')}</body>`);
await sheet.waitForTimeout(300);
fs.mkdirSync(path.dirname(out), { recursive: true });
await sheet.screenshot({ path: out });
await browser.close();
console.log(`${lv.id}: ${frames.length} frames -> ${out}`);
if (errors.length) { console.log('PAGE ERRORS:', [...new Set(errors)].slice(0, 5)); process.exitCode = 1; }

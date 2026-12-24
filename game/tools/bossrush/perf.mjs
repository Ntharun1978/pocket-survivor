// Script time per frame in every ward, phase by phase, with a full late build and the shared bot walking.
// Platform: headless Chromium on the cloud machine (software WebGL, no GPU): it shows where script time
// goes and which ward costs most; it says nothing reliable about a phone's frame rate.
//   npm run build:dev && node tools/bossrush/perf.mjs [wards, e.g. 1,2,3] [cpu throttle] [reduced]
import { launch } from '../drive.mjs';
const wards = (process.argv[2] || '1,2,3,4,5,6,7,8,9,10').split(',').map(Number);
const throttle = Number(process.argv[3] || 1);
const reduced = process.argv[4] === 'reduced';
const g = await launch({ width: 412, height: 915, save: { v: 1, tutorialDone: true, settings: { music: 0, sfx: 0, shake: true, reducedFlashes: false, reducedEffects: reduced, showFps: false, haptics: false } } });
const p = g.page;
await p.evaluate(() => { window.__wwBrAll(); window.__ww.seed = 5; window.__ww.autoCards = true; const c = document.querySelector('.mode-card[data-mode="bossrush"]'); c.scrollIntoView(); });
await g.wait(300);
await p.locator('.mode-card[data-mode="bossrush"] .mode-play').tap();
await p.waitForSelector('.br-tile');
if (throttle > 1) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: throttle });
const q = (a, f) => { const s = [...a].sort((x, y) => x - y); return +(s[Math.min(s.length - 1, Math.floor(s.length * f))] ?? 0).toFixed(2); };
for (const n of wards) {
  await p.evaluate((n) => { const gm = window.__ww.game; gm.ms.coachDone = true; gm.showStarter({ modeData: { start: n } }); }, n);
  await p.waitForSelector('.card.starter');
  await p.locator('.card.starter').first().tap();
  await p.waitForFunction(() => window.__ww.game.sim.boss, null, { timeout: 20000 });
  const phases = await p.evaluate(() => {
    const s = window.__ww.game.sim;
    s.hero.skills.length = 0;
    for (const [id, evo] of [['storm', 1], ['moths', 1], ['wick', 1], ['flask', 0], ['wardbreaker', 1]]) { const k = s.addSkill(id); k.tier = 5; k.evolved = !!evo; }
    s.recomputeMods(); s.hero.maxHp = s.hero.hp = 1e9; s.hero.xpMul = 0;
    window.__ww.bot = true;
    return window.__ww.game.mode.ui.bossBar(s.boss.kind).ticks;
  });
  await g.wait(3500);
  const out = [];
  for (let k = 0; k <= phases.length; k++) {
    if (k) await p.evaluate((f) => { const s = window.__ww.game.sim; if (s.boss) s.boss.hp = Math.min(s.boss.hp, s.boss.maxHp * f - 1); }, [...phases].sort((a, b) => b - a)[k - 1]);
    await g.wait(k ? 1200 : 0);
    await p.evaluate(() => { const s = window.__ww.game.sim; s.hero.maxHp = s.hero.hp = 1e9; if (s.boss) window.__ww.hold = s.boss.hp; window.__ww.perf = { sim: [], draw: [], frame: [] }; });
    await g.wait(4000);
    const r = await p.evaluate(() => { const s = window.__ww.game.sim; const w = window.__ww.perf; if (s.boss) s.boss.hp = Math.max(s.boss.hp, window.__ww.hold); return { ...w, hz: s.hazards.length }; });
    out.push(`P${k + 1} sim ${q(r.sim, 0.5)}/${q(r.sim, 0.95)} draw ${q(r.draw, 0.5)}/${q(r.draw, 0.95)}/${q(r.draw, 1)}`);
  }
  console.log(`ward ${String(n).padStart(2)}  ${out.join('  |  ')}`);
  await p.evaluate(() => { window.__ww.bot = false; window.__ww.game.showHub(); });
  await g.wait(400);
}
console.log('ms per frame of script, median/p95(/max); throttle', throttle, reduced ? 'reduced effects' : '', g.errors.length ? 'PAGE ERRORS ' + JSON.stringify(g.errors.slice(0, 3)) : 'no page errors');
await g.browser.close();

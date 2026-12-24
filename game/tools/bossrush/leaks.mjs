// Enters every ward in turn, plays it briefly, leaves, and does the whole round again: what the second
// and third rounds keep is a leak. Platform: headless Chromium on the cloud machine, dev bundle.
//   npm run build:dev && node tools/bossrush/leaks.mjs [rounds] [wards]
import { launch } from '../drive.mjs';
const rounds = Number(process.argv[2] || 3);
const wards = (process.argv[3] || '1,2,3,4,5,6,7,8,9,10').split(',').map(Number);
const g = await launch({ width: 412, height: 915, dsf: 1 });
const p = g.page;
const cdp = await g.ctx.newCDPSession(p);
await p.evaluate(() => { window.__wwBrAll(); Object.assign(window.__ww, { autoCards: true, seed: 5 }); document.querySelector('.mode-card[data-mode="bossrush"]').scrollIntoView(); });
await g.wait(300);
await p.locator('.mode-card[data-mode="bossrush"] .mode-play').tap();
await p.waitForSelector('.br-tile');
const stat = async () => {
  await cdp.send('HeapProfiler.collectGarbage');
  const m = await cdp.send('Runtime.getHeapUsage');
  const c = await p.evaluate(() => { const r = window.__ww.game.renderer.app.renderer; const live = (h) => Object.values(h.items).filter(Boolean).length; return { contexts: live(r.graphicsContext._managedContexts), buffers: live(r.buffer._managedBuffers), textures: (r.texture.managedTextures ?? []).filter(Boolean).length }; });
  return { ...c, heapKB: Math.round(m.usedSize / 1024) };
};
for (let k = 1; k <= rounds; k++) {
  const per = [];
  for (const n of wards) {
    await p.evaluate((n) => { const gm = window.__ww.game; gm.ms.coachDone = true; gm.showStarter({ modeData: { start: n } }); }, n);
    await p.waitForSelector('.card.starter');
    await p.locator('.card.starter').first().tap();
    await p.waitForFunction(() => window.__ww.game.sim.ms.stage === 'fight', null, { timeout: 20000 });
    await p.evaluate(() => { const s = window.__ww.game.sim; window.__ww.adv(5, { bot: true, safe: true }); if (s.boss) s.boss.hp = s.boss.maxHp * 0.2; window.__ww.adv(5, { bot: true, safe: true }); });
    await g.wait(120);
    await p.evaluate(() => { window.__ww.game.finishRun(); window.__ww.game.showHub(); });
    await g.wait(120);
    per.push(`${n}:${(await stat()).contexts}`);
  }
  console.log(`round ${k}`, JSON.stringify(await stat()), 'contexts after ward', per.join(' '));
}
console.log(g.errors.length ? 'PAGE ERRORS ' + JSON.stringify(g.errors.slice(0, 3)) : 'no page errors');
await g.browser.close();

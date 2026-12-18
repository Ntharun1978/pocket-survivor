// Stress test: a crowded late wave with five maxed/evolved skills, then the boss on top.
// Platform: headless Chromium on the cloud machine (software WebGL, no GPU). The numbers say
// where script time goes; they say nothing reliable about a phone's frame rate.
import { launch } from './drive.mjs';
const throttle = Number(process.argv[2] || 1);
const reduced = process.argv[3] === 'reduced';
const g = await launch({ width: 412, height: 915, save: reduced ? { v: 1, tutorialDone: true, settings: { music: 0.6, sfx: 0.8, shake: true, reducedFlashes: false, reducedEffects: true, showFps: true, haptics: false } } : { v: 1, tutorialDone: true } });
const cdp = await g.page.context().newCDPSession(g.page);
await g.hooks({ seed: 3 });
await g.start(0);
await g.sim(`(sim) => {
  sim.hero.maxHp = sim.hero.hp = 1e9;
  sim.hero.skills.length = 0;
  for (const [id, evo] of [['storm', 1], ['moths', 1], ['wick', 1], ['flask', 0], ['bell', 0]]) { const s = sim.addSkill(id); s.tier = 5; s.evolved = !!evo; }
  for (const p of ['bright', 'quick', 'wide']) sim.hero.passives[p] = 5;
  sim.recomputeMods(); sim.hero.xpMul = 0; sim.recomputeMods = () => {};
  sim.time = 500;
  sim.director.hpMul = () => 80; // tanky, so the field stays crowded under a maxed build
}`);
if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
const stat = (a) => { const s = [...a].sort((x, y) => x - y); const q = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))]; return { avg: +(s.reduce((n, v) => n + v, 0) / s.length).toFixed(2), p50: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2), max: +s[s.length - 1].toFixed(2) }; };
const measure = async (label, seconds) => {
  await g.hooks({ bot: true, perf: { sim: [], draw: [], frame: [] } });
  await g.wait(seconds * 1000);
  const r = await g.page.evaluate(() => { const p = window.__ww.perf; const s = window.__ww.game.sim; return { p, enemies: s.enemies.length, gems: s.gems.length, shots: s.shots.length, pools: s.pools.length, t: s.time }; });
  if (!r.p.sim.length) { console.log(label, 'no frames', JSON.stringify(await g.page.evaluate(() => ({ screen: window.__ww.game.screen, phase: window.__ww.game.sim.phase }))), JSON.stringify(g.errors.slice(0, 3))); return; }
  console.log(label, JSON.stringify({ frames: r.p.sim.length, enemies: r.enemies, gems: r.gems, shots: r.shots, pools: r.pools, simMs: stat(r.p.sim), drawMs: stat(r.p.draw), frameMs: stat(r.p.frame) }));
};
const crowd = `(sim) => { const kinds = ['shade','flit','tanglet','spitter','boar','bloat','tangle','shade']; const need = 230 - sim.enemies.length; for (let i = 0; i < need; i++) { const a = i * 2.399; const d = 90 + (i % 40) * 9; sim.spawnEnemy(kinds[i % kinds.length], sim.hero.x + Math.cos(a) * d, sim.hero.y + Math.sin(a) * d * 1.7, 80); } }`;
await g.sim(crowd);
await g.wait(4000);
await measure('late wave', 10);
await g.shot(process.argv[4] || '/tmp/perf-late.png');
await g.sim(`(sim) => { sim.time = 599.5; }`);
await g.wait(9000);
await g.sim(crowd);
await g.wait(1500);
await measure('boss + crowd', 10);
await g.shot((process.argv[4] || '/tmp/perf-late.png').replace('.png', '-boss.png'));
console.log('errors', JSON.stringify(g.errors));
await g.browser.close();

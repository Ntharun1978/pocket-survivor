// Stress test for Mode 2 (the Rimepass): a crowd of every Rime kind around the wain with five maxed
// skills (three evolved) during a whiteout, then the Winter Coil's last phase with braziers lit and a brood on top.
// Platform: headless Chromium on the cloud machine (software WebGL, no GPU). The numbers say where
// script time goes; they say nothing reliable about a phone's frame rate.
//   node tools/perf-rimepass.mjs [cpuThrottle] [reduced] [shot.png]
import { launch } from './drive.mjs';
const throttle = Number(process.argv[2] || 1);
const reduced = process.argv[3] === 'reduced';
const shot = process.argv[4] || '/tmp/perf-rime.png';
const g = await launch({ width: 412, height: 915, save: reduced ? { v: 1, tutorialDone: true, settings: { music: 0.6, sfx: 0.8, shake: true, reducedFlashes: false, reducedEffects: true, showFps: true, haptics: false } } : { v: 1, tutorialDone: true } });
const cdp = await g.page.context().newCDPSession(g.page);
await g.hooks({ seed: 3 });
await g.start(0, 'rimepass');
await g.sim(`(sim) => {
  sim.hero.maxHp = sim.hero.hp = 1e9;
  sim.hero.skills.length = 0;
  for (const [id, evo] of [['emberleash', 1], ['thawburst', 1], ['storm', 1], ['coalpot', 0], ['rimepick', 0]]) { const s = sim.addSkill(id); s.tier = 5; s.evolved = !!evo; }
  for (const p of ['banked', 'wool', 'quick', 'bright']) sim.hero.passives[p] = 5;
  sim.recomputeMods(); sim.hero.xpMul = 0;
  for (const e of sim.enemies) e.dead = true;
  sim.director.skipTo(7950); // just below the second whiteout, on the Cairnfield
  sim.director.spawning = false;
  sim.ms.wain.heat = 100;
}`);
if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
const stat = (a) => { const s = [...a].sort((x, y) => x - y); const q = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))]; return { avg: +(s.reduce((n, v) => n + v, 0) / s.length).toFixed(2), p50: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2), max: +s[s.length - 1].toFixed(2) }; };
const measure = async (label, seconds) => {
  await g.hooks({ bot: true, autoCards: true, perf: { sim: [], draw: [], frame: [] } });
  await g.wait(seconds * 1000);
  const r = await g.page.evaluate(() => { const p = window.__ww.perf; const s = window.__ww.game.sim; const m = s.ms; return { p, enemies: s.enemies.length, gems: s.gems.length, shots: s.shots.length, hazards: s.hazards.length, pools: s.pools.length, zones: m.zones.length, ice: m.ice.length, blocks: m.blocks.length, u: Math.round(m.wain.u), fight: m.fight, phase: s.phase }; });
  if (!r.p.sim.length) { console.log(label, 'no frames', JSON.stringify(g.errors.slice(0, 3))); return; }
  const { p, ...rest } = r;
  console.log(label, JSON.stringify({ frames: p.sim.length, ...rest, simMs: stat(p.sim), drawMs: stat(p.draw), frameMs: stat(p.frame) }));
};
const crowd = `(sim, g, n) => { const kinds = ['rimeling','rimeling','skater','caller','bergback','flake','wing','thief','rimeling','skater']; const need = n - sim.enemies.length; for (let i = 0; i < need; i++) { const a = i * 2.399; const d = 110 + (i % 40) * 9; sim.spawnEnemy(kinds[i % kinds.length], sim.hero.x + Math.cos(a) * d, sim.hero.y + Math.sin(a) * d * 1.6, 60); } sim.hero.hp = sim.hero.maxHp = 1e9; }`;
await g.sim(crowd, 200);
await g.wait(5000);
await g.sim(crowd, 200);
await measure('cairnfield crowd + whiteout', 10);
await g.shot(shot);
// the summit: the Winter Coil in its last phase, braziers lit, a hatched brood and a crowd on top
await g.sim(`(sim) => { for (const e of sim.enemies) e.dead = true; sim.director.skipTo(9596); sim.ms.wain.heat = 100; }`);
await g.wait(9000);
await g.sim(`(sim) => { if (sim.boss) sim.boss.hp = sim.boss.maxHp * 0.3; sim.boss && (sim.boss.maxHp *= 50, sim.boss.hp *= 50); for (const b of sim.ms.braziers) b.lit = 20; sim.hero.hp = sim.hero.maxHp = 1e9; }`);
await g.wait(6000);
await g.sim(`(sim, g, n) => { const need = n - sim.enemies.length; for (let i = 0; i < need; i++) { const a = i * 2.399; const d = 80 + (i % 30) * 8; sim.spawnEnemy(i % 3 ? 'rimeling' : 'skater', sim.hero.x + Math.cos(a) * d, sim.hero.y + Math.sin(a) * d, 60); } for (const b of sim.ms.braziers) b.lit = 20; }`, 160);
await g.wait(1500);
await measure('winter coil phase 3 + crowd', 10);
await g.shot(shot.replace('.png', '-coil.png'));
console.log('errors', JSON.stringify(g.errors));
await g.browser.close();

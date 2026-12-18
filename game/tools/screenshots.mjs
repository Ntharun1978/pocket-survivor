// Captures the review screenshots from one ordinary bot-played run (no cheats: the bot only steers and
// picks cards) plus the menu screens.
// Platform: headless Chromium on the cloud machine, dev bundle (dist-dev). These are NOT Android captures.
//   node tools/screenshots.mjs <outDir> <width> <height> [seed] [starterIndex] [mode]
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './drive.mjs';

const out = path.resolve(process.argv[2] || '../docs/screenshots/tall');
const width = Number(process.argv[3] || 412);
const height = Number(process.argv[4] || 915);
const seeds = process.argv[5] ? [Number(process.argv[5])] : [11, 5, 23, 42, 7];
const starter = Number(process.argv[6] || 0);
const mode = process.argv[7] || 'gloamfen';
fs.mkdirSync(out, { recursive: true });
const f = (n) => path.join(out, n + '.png');
const state = (g) => g.page.evaluate(() => {
  const s = window.__ww.game.sim;
  const storm = s.hero.skills.find((k) => k.id === 'storm');
  return { t: s.time, screen: window.__ww.game.screen, phase: s.phase, level: s.hero.level, enemies: s.enemies.length, evolved: !!(storm && storm.evolved), boss: s.boss ? s.boss.hp / s.boss.maxHp : null };
});
const waitFor = async (g, pred, ms = 120000) => {
  const end = Date.now() + ms;
  for (;;) {
    const s = await state(g);
    if (pred(s) || Date.now() > end) return s;
    await g.wait(80);
  }
};

async function run(seed) {
  const g = await launch({ width, height, dsf: 2, save: { v: 1, tutorialDone: true } });
  const log = [];
  await g.wait(1200);
  await g.shot(f('01-modes'));
  await g.hooks({ seed });
  await g.enter(mode);
  await g.wait(400);
  await g.shot(f('02-starter-choice'));
  await g.page.locator('.card').nth(starter).tap();
  await g.wait(400);
  await g.hooks({ bot: true, autoCards: false, speed: 1 });
  let s = await waitFor(g, (s) => s.screen === 'cards');
  log.push('first level-up at ' + s.t.toFixed(1) + ' s');
  await g.wait(900);
  await g.shot(f('04-upgrade-cards'));
  await g.page.locator('.card').nth(0).tap();
  await g.wait(300);
  await g.hooks({ bot: true, autoCards: true, speed: 1 });
  const t1 = s.t + 9;
  await waitFor(g, (s) => s.t >= t1 && s.enemies >= 4);
  await g.catch(f('03-early-combat'), 'death', 1, 0.05, false, 15000);

  // evolved lightning, whenever the bot's build gets there
  await g.hooks({ bot: true, autoCards: true, speed: 8 });
  s = await waitFor(g, (s) => s.evolved || s.t > 520 || s.screen !== 'run', 200000);
  await g.hooks({ speed: 1 });
  log.push((s.evolved ? 'Tempest Crown at ' : 'no evolution by ') + s.t.toFixed(0) + ' s');
  if (s.screen !== 'run') { await g.browser.close(); return { ok: false, log, s }; }
  if (s.evolved) {
    await g.wait(1500);
    await g.catch(f('06-evolved-lightning'), 'bolt', 1, 0.04, true, 30000);
    // frame sequence of one Thunderclap in slow motion
    await g.catch(f('seq-thunderclap-0'), 'boltCharge', 1, 0.0, false, 30000, true);
    for (let i = 1; i < 8; i++) await g.step(f('seq-thunderclap-' + i), 0.03);
    await g.release();
  }
  // the most crowded moment the late game offers this run
  await g.hooks({ bot: true, autoCards: true, speed: 6 });
  s = await waitFor(g, (s) => (s.t > 400 && s.enemies >= 85) || s.t > 590 || s.screen !== 'run', 200000);
  await g.hooks({ speed: 1 });
  if (s.screen !== 'run') { await g.browser.close(); return { ok: false, log, s }; }
  await g.wait(400);
  s = await state(g);
  log.push('late wave: ' + s.enemies + ' enemies at ' + s.t.toFixed(0) + ' s, level ' + s.level);
  await g.shot(f('05-crowded-late-wave'));
  s = await g.until(600 + 9, 8);
  if (s.screen !== 'run') { await g.browser.close(); return { ok: false, log, s }; }
  await g.wait(500);
  await g.shot(f('07-boss-arrives'));
  await g.hooks({ speed: 4 });
  s = await waitFor(g, (s) => (s.boss !== null && s.boss < 0.6) || s.screen !== 'run', 200000);
  await g.hooks({ speed: 1 });
  if (s.screen === 'run') { await g.wait(1600); await g.shot(f('08-boss-eclipse')); }
  await g.hooks({ speed: 4 });
  s = await waitFor(g, (s) => (s.boss !== null && s.boss < 0.27) || s.screen !== 'run', 200000);
  await g.hooks({ speed: 1 });
  if (s.screen === 'run') { await g.wait(1800); await g.shot(f('09-boss-hollow')); }
  await g.hooks({ speed: 4 });
  s = await waitFor(g, (s) => s.screen === 'results', 300000);
  await g.hooks({ speed: 1 });
  await g.wait(1500);
  await g.shot(f('10-results'));
  log.push('run ended: ' + s.phase + ' at ' + s.t.toFixed(0) + ' s, level ' + s.level);

  // menus
  await g.tapText('Modes');
  await g.wait(500);
  await g.page.locator(`.mode-card[data-mode="${mode}"] .mode-ach`).tap();
  await g.wait(500);
  await g.shot(f('11-grimoire'));
  await g.page.evaluate(() => window.__ww.game.back());
  await g.wait(400);
  await g.hooks({ seed: seed + 1, bot: false, autoCards: false });
  await g.start(1, mode);
  await g.hooks({ bot: true });
  await g.wait(5000);
  await g.page.locator('.hud-pause').tap();
  await g.wait(500);
  await g.shot(f('12-pause'));
  await g.tapText('Settings');
  await g.wait(500);
  await g.shot(f('13-settings'));
  const errors = g.errors.slice();
  await g.browser.close();
  return { ok: true, log, errors, s };
}

for (const seed of seeds) {
  const r = await run(seed);
  console.log(JSON.stringify({ platform: 'headless Chromium, cloud machine', size: width + 'x' + height, seed, ...r }));
  if (r.ok) break;
}

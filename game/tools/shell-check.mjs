// Checks of the multi-mode shell in headless Chromium (cloud machine, not Android), dev bundle:
// mode selection, entering and leaving every mode, pause / Back / background, the journal,
// release of a mode's content on exit, repeated switching, and a v1.0.0 save arriving through the page.
// Usage: node tools/shell-check.mjs [screenshot dir]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './drive.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || '';
const v1 = JSON.parse(fs.readFileSync(path.join(here, '../tests/fixtures/save-v1.0.0.json'), 'utf8'));
const results = [];
const fails = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  if (!ok) fails.push(name + (detail ? ' — ' + detail : ''));
};

const state = (g) => g.page.evaluate(() => {
  const game = window.__ww.game;
  return {
    screen: game.screen, loaded: game.loaded, mode: game.mode.id, census: game.renderer.census(),
    time: game.sim.time, enemies: game.sim.enemies.length, simMode: game.sim.mode.id, phase: game.sim.phase,
    audio: game.audio.nowPlaying, soundMode: !!game.sound.mode,
    hud: !document.getElementById('hud').classList.contains('hidden'),
    heading: document.querySelector('#overlay.open h2')?.textContent ?? '',
  };
});
// PART=fresh|switch|saves|phones runs one part, so the parts can run side by side; without it, all of them
const part = (name) => !process.env.PART || process.env.PART.split(',').includes(name);
const giveUp = (id) => (id === 'bossrush' ? 'Abandon the descent' : 'Give up');
const recordTiles = { bossrush: [/^Furthest ward=/, /^Fastest clear=/, /^Wards broken=/] };
const modesOnHub = (g) => g.page.evaluate(() => [...document.querySelectorAll('.mode-card')].map((c) => ({
  id: c.dataset.mode,
  title: c.querySelector('.mode-title')?.textContent ?? '',
  text: c.querySelector('.mode-text')?.textContent ?? '',
  diff: c.querySelector('.mode-diff-v')?.textContent ?? '',
  pips: c.querySelectorAll('.mode-pips i.on').length,
  stats: [...c.querySelectorAll('.mode-stats .stat')].map((s) => `${s.querySelector('.stat-l').textContent}=${s.querySelector('.stat-v').textContent}`),
  medals: c.querySelectorAll('.mode-medals i').length,
  earned: c.querySelectorAll('.mode-medals i.on').length,
  count: c.querySelector('.mode-ach-n')?.textContent ?? '',
  play: c.querySelector('.mode-play')?.textContent ?? '',
  art: !!c.querySelector('.mode-art canvas'),
  locked: /lock|soon|coming/i.test(c.textContent),
})));
const artHash = (g, id) => g.page.evaluate((id) => {
  const cv = document.querySelector(`.mode-card[data-mode="${id}"] .mode-art canvas`);
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  let h = 0, lit = 0;
  for (let i = 0; i < d.length; i += 16) { h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0; if (d[i] + d[i + 1] + d[i + 2] > 60) lit++; }
  return { h, lit, n: d.length / 16 };
}, id);
const heap = async (g) => {
  await g.page.evaluate(() => window.gc && window.gc());
  return g.page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1024) : 0));
};

// ------------------------------------------------------------ fresh install
if (part('fresh') || part('switch')) {
  const g = await launch({ width: 412, height: 915, dsf: 1 });
  const s0 = await state(g);
  const cards = await modesOnHub(g);
  check('fresh install opens on mode selection', s0.screen === 'hub');
  check('no mode content is loaded on the mode selection screen', s0.loaded === null && !s0.census.modeLoaded && s0.census.textures === 0, JSON.stringify(s0.census));
  check('there is a card for every mode and nothing else (no future or locked slots)', cards.length >= 1 && cards.every((c) => !c.locked) && (await g.page.locator('.hub-rail > *').count()) === cards.length, `${cards.length} cards`);
  for (const c of cards) {
    check(`${c.id}: card shows title, description, difficulty, records, boss status, achievements and a play button`,
      c.title && c.text.length > 30 && c.diff && c.pips >= 1 && c.stats.length === 3 && (recordTiles[c.id] ?? [/^Best time=/, /^Most kills=/]).every((re, i) => re.test(c.stats[i])) && c.medals >= 6 && /\d+ \/ \d+/.test(c.count) && c.play && c.art, JSON.stringify(c));
    check(`${c.id}: playable from the first launch`, await g.page.locator(`.mode-card[data-mode="${c.id}"] .mode-play`).isEnabled());
    await g.page.locator(`.mode-card[data-mode="${c.id}"]`).scrollIntoViewIfNeeded();
    await g.wait(400);
    const a = await artHash(g, c.id);
    await g.wait(700);
    const b = await artHash(g, c.id);
    check(`${c.id}: card illustration is painted and moves`, a.lit > a.n * 0.2 && a.h !== b.h, JSON.stringify({ a, b }));
  }
  check('Back on mode selection leaves the app (not handled by the game)', (await g.page.evaluate(() => window.__wwBack())) === false);
  if (out) await g.shot(path.join(out, 'hub-fresh.png'));
  const hubChildren = s0.census.children;
  const heap0 = await heap(g);

  // ---- every mode: enter, play, pause, background, leave; then again and again
  const cycles = [];
  if (part('fresh')) for (const c of cards) {
    await g.enter(c.id);
    let s = await state(g);
    check(`${c.id}: entering loads this mode only`, s.screen === 'starter' && s.loaded === c.id && s.simMode === c.id && s.census.modeLoaded && s.census.textures > 20, JSON.stringify(s.census));
    check(`${c.id}: nothing moves before a starter is chosen`, s.time === 0 && s.enemies === 0);
    await g.page.evaluate(() => window.__wwBack());
    await g.wait(250);
    if (c.id === 'bossrush') {
      check('bossrush: Back from the starter choice returns to the level select', (await g.page.locator('.br-tile').count()) === 10);
      await g.page.evaluate(() => window.__wwBack());
      await g.wait(250);
    }
    s = await state(g);
    check(`${c.id}: Back from the starter choice returns to mode selection and releases the mode`, s.screen === 'hub' && s.loaded === null && !s.census.modeLoaded && s.census.textures === 0 && s.census.children === hubChildren, JSON.stringify(s.census));

    await g.start(0, c.id);
    await g.until(25, 6);
    s = await state(g);
    check(`${c.id}: a run plays`, s.screen === 'run' && s.time >= 25 && s.hud, JSON.stringify({ t: s.time, screen: s.screen }));
    const busy = s.census;
    await g.hooks({ bot: false, speed: 1 });
    check(`${c.id}: Back pauses`, (await g.page.evaluate(() => window.__wwBack())) === true && (await state(g)).heading === 'Paused');
    const t0 = (await state(g)).time;
    await g.wait(500);
    check(`${c.id}: the clock is stopped while paused`, (await state(g)).time === t0);
    check(`${c.id}: Back resumes`, (await g.page.evaluate(() => window.__wwBack())) === true && (await state(g)).screen === 'run');
    await g.wait(400);
    await g.page.evaluate(() => window.__wwPause());
    await g.wait(200);
    s = await state(g);
    check(`${c.id}: going to the background pauses`, s.screen === 'paused');
    const t1 = s.time;
    await g.page.evaluate(() => window.__wwResume());
    await g.wait(600);
    s = await state(g);
    check(`${c.id}: coming back stays paused with the clock where it was`, s.screen === 'paused' && s.time === t1);
    // give up -> results -> mode selection
    await g.tapText(giveUp(c.id));
    await g.tapText('Tap again');
    await g.wait(300);
    s = await state(g);
    check(`${c.id}: giving up shows the results`, s.screen === 'results');
    if (out) await g.shot(path.join(out, `results-${c.id}.png`));
    await g.tapText('Modes');
    await g.wait(300);
    s = await state(g);
    check(`${c.id}: returning to mode selection releases the mode (sprites, scenery, pooled views, simulation, sound)`,
      s.screen === 'hub' && s.loaded === null && !s.census.modeLoaded && s.census.textures === 0 && s.census.children === hubChildren && s.time === 0 && s.enemies === 0 && !s.soundMode && s.audio.ambience === '' && s.audio.music === 'title' && !s.hud,
      JSON.stringify({ census: s.census, hubChildren, busy, audio: s.audio }));
    const saved = await g.page.evaluate(() => JSON.parse(localStorage.getItem('wickwarden.save.v2')));
    check(`${c.id}: the run was recorded under its own mode`, saved?.v === 2 && saved.modes[c.id]?.runs === 1 && saved.lastMode === c.id, JSON.stringify(saved?.modes?.[c.id] ?? null).slice(0, 160));
    // journal
    await g.page.locator(`.mode-card[data-mode="${c.id}"] .mode-ach`).tap();
    await g.wait(250);
    s = await state(g);
    check(`${c.id}: the achievements row opens this mode's journal`, s.screen === 'journal' && s.heading.length > 0);
    if (out) await g.shot(path.join(out, `journal-${c.id}.png`));
    await g.page.evaluate(() => window.__wwBack());
    await g.wait(250);
    check(`${c.id}: Back from the journal returns to mode selection`, (await state(g)).screen === 'hub');
  }

  // ---- repeated switching: enter each mode, play a little, leave; display objects and heap must not creep
  if (part('switch')) for (let round = 0; round < 6; round++) {
    for (const c of cards) {
      await g.start(round % 3, c.id);
      await g.until(8, 8);
      await g.hooks({ bot: false, speed: 1 });
      const mid = (await state(g)).census;
      await g.page.evaluate(() => window.__wwBack());
      await g.tapText(giveUp(c.id));
      await g.tapText('Tap again');
      await g.wait(150);
      await g.tapText('Modes');
      await g.wait(200);
      const s = await state(g);
      cycles.push({ round, mode: c.id, loadedTextures: mid.textures, afterChildren: s.census.children, afterTextures: s.census.textures, heapKb: await heap(g) });
    }
  }
  const leaked = cycles.filter((c) => c.afterChildren !== hubChildren || c.afterTextures !== 0);
  check('repeated switching: display objects and mode textures return to the idle count every time', leaked.length === 0, JSON.stringify(leaked.slice(0, 3)));
  const heaps = cycles.map((c) => c.heapKb);
  const half = Math.floor(heaps.length / 2);
  const early = Math.max(...heaps.slice(0, half));
  const late = Math.max(...heaps.slice(half));
  if (heaps.length && heaps[0] > 0) check('repeated switching: JS heap does not keep growing (later half no more than 15% above the first half)', late <= early * 1.15, `idle ${heap0} kB; after each cycle: ${heaps.join(', ')} kB`);
  check('no console errors (fresh install session)', g.errors.length === 0, g.errors.slice(0, 3).join(' | '));
  console.log('heap after each enter/leave cycle (kB, headless Chromium, cloud):', heaps.join(', '), '| idle', heap0);
  await g.browser.close();
}

// ----------------------------------------------- updating over a v1.0.0 save
if (part('saves')) {
  const g = await launch({ width: 412, height: 915, dsf: 1, save: v1 });
  const cards = await modesOnHub(g);
  const c = cards.find((x) => x.id === 'gloamfen');
  check('v1.0.0 save: its records appear on the Gloamfen card', c && c.stats[0] === 'Best time=13:15' && c.stats[1] === 'Most kills=5022' && /Felled ×3/.test(c.stats[2]) && c.earned === 6, JSON.stringify(c));
  for (const o of cards.filter((x) => x.id !== 'gloamfen')) check(`v1.0.0 save: ${o.id} starts untouched`, /=-$/.test(o.stats[0]) && o.earned === 0, JSON.stringify(o.stats));
  const st = await g.page.evaluate(() => ({ v1: localStorage.getItem('wickwarden.save.v1'), v2: JSON.parse(localStorage.getItem('wickwarden.save.v2')), s: window.__ww.game.save.settings }));
  check('v1.0.0 save: the old record is left in place and a v2 record is written', st.v1 === JSON.stringify(v1) && st.v2?.v === 2 && st.v2.modes.gloamfen.victories === 3);
  check('v1.0.0 save: settings carried over (music 30%, reduced flashes, FPS display)', st.s.music === 0.3 && st.s.reducedFlashes === true && st.s.showFps === true, JSON.stringify(st.s));
  await g.enter('gloamfen');
  await g.page.locator('.card').nth(0).tap();
  await g.wait(400);
  check('v1.0.0 save: the Second Thoughts redraw is still unlocked', (await g.sim('(sim) => sim.hero.rerolls')) === 1);
  check('v1.0.0 save: the coach is not shown again', (await g.page.evaluate(() => document.getElementById('coach').className)) === '');
  check('v1.0.0 save: the FPS display is on in play', await g.page.evaluate(() => getComputedStyle(document.getElementById('fps')).display !== 'none'));
  if (out) await g.shot(path.join(out, 'hub-v1-run.png'));
  await g.page.reload();
  await g.page.waitForSelector('.btn');
  await g.wait(300);
  const again = (await modesOnHub(g)).find((x) => x.id === 'gloamfen');
  check('v1.0.0 save: records are still there on the next launch', again && again.stats[0] === 'Best time=13:15' && again.earned === 6);
  if (out) await g.shot(path.join(out, 'hub-v1.png'));
  check('no console errors (v1.0.0 save session)', g.errors.length === 0, g.errors.slice(0, 3).join(' | '));
  await g.browser.close();
}

// ---------------------------------------------------- a corrupted save file
if (part('saves')) for (const [key, label] of [['wickwarden.save.v1', 'v1'], ['wickwarden.save.v2', 'v2']]) {
  const g = await launch({ width: 412, height: 915, dsf: 1 });
  await g.page.evaluate((k) => localStorage.setItem(k, '{"runs": 3, "settings": {"music"'), key);
  await g.page.reload();
  await g.page.waitForSelector('.btn');
  await g.wait(300);
  const s = await state(g);
  check(`corrupted ${label} save: the game still starts on mode selection`, s.screen === 'hub' && g.errors.length === 0, g.errors.slice(0, 2).join(' | '));
  await g.browser.close();
}

// ---------------------------------------------------------- small phones
if (part('phones')) for (const [w, h] of [[360, 640], [320, 568], [412, 915], [600, 960]]) {
  const g = await launch({ width: w, height: h, dsf: 1, save: v1 });
  const cards = await modesOnHub(g);
  for (const c of cards) {
    await g.page.locator(`.mode-card[data-mode="${c.id}"]`).scrollIntoViewIfNeeded();
    await g.wait(400);
    const fit = await g.page.evaluate((id) => {
      const card = document.querySelector(`.mode-card[data-mode="${id}"]`);
      const r = card.getBoundingClientRect();
      const inside = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.left >= -0.5 && b.right <= innerWidth + 0.5 && b.top >= -0.5 && b.bottom <= innerHeight + 0.5; };
      const parts = ['.mode-title', '.mode-text', '.mode-diff', '.mode-stats', '.mode-ach', '.mode-play', '.mode-art canvas'];
      const text = card.querySelector('.mode-text');
      return {
        card: inside(card), parts: parts.filter((p) => !inside(card.querySelector(p))), art: Math.round(card.querySelector('.mode-art').getBoundingClientRect().height),
        clipped: text.scrollHeight > text.clientHeight + 1, play: Math.round(card.querySelector('.mode-play').getBoundingClientRect().height),
        settings: inside(document.querySelector('.hub-foot .btn')), w: Math.round(r.width),
      };
    }, c.id);
    check(`${w}×${h}: the ${c.id} card fits the screen with nothing cut off`, fit.card && fit.parts.length === 0 && !fit.clipped && fit.art >= 90 && fit.play >= 44 && fit.settings, JSON.stringify(fit));
  }
  if (out) await g.shot(path.join(out, `hub-${w}x${h}.png`));
  await g.browser.close();
}

for (const r of results) console.log((r.ok ? 'ok   ' : 'FAIL ') + r.name + (r.ok ? '' : '  ' + r.detail));
console.log(`\n${results.length - fails.length} / ${results.length} checks passed (headless Chromium, cloud machine, dev bundle)`);
process.exit(fails.length ? 1 : 0);

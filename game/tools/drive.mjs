// Dev-build driver for screenshots and playtests in headless Chromium (cloud machine, not Android).
// Uses the test hooks that exist only in the dev bundle (dist-dev); the APK bundle has none.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));

export async function launch({ width = 412, height = 915, dsf = 1, save = null, video = null } = {}) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dsf, hasTouch: true, isMobile: true, ...(video ? { recordVideo: { dir: video, size: { width, height } } } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  // a save shaped like v1.0.0's goes under the v1 key (the game migrates it), a v2 one under the v2 key
  if (save) await page.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem(s.v === 2 ? 'wickwarden.save.v2' : 'wickwarden.save.v1', JSON.stringify(s)); } }, save);
  await page.goto('file://' + path.resolve(here, '../dist-dev/index.html'));
  await page.waitForSelector('.btn');
  await page.waitForTimeout(400);
  const api = {
    browser, page, errors, ctx,
    shot: (file) => page.screenshot({ path: file }),
    tapText: async (text) => { await page.locator('#overlay button', { hasText: text }).first().tap(); await page.waitForTimeout(250); },
    /** Mode selection → the mode's starter choice. */
    enter: async (mode = 'gloamfen') => {
      const card = page.locator(`.mode-card[data-mode="${mode}"]`);
      await card.scrollIntoViewIfNeeded();
      await page.waitForTimeout(350);
      await card.locator('.mode-play').tap();
      // a mode may ask something first (The Ten Wards: which ward to begin at)
      await page.waitForSelector('.card.starter, .br-go');
      if (await page.locator('.br-go').count()) await page.locator('.br-go').tap();
      await page.waitForSelector('.card.starter');
      await page.waitForTimeout(500);
    },
    /** Mode selection → starter choice → run with the given starter (0..2). */
    start: async (starter = 0, mode = 'gloamfen') => {
      await api.enter(mode);
      await page.locator('.card').nth(starter).tap();
      await page.waitForTimeout(450);
    },
    hooks: (o) => page.evaluate((o) => { Object.assign(window.__ww, o); }, o),
    sim: (fn, arg) => page.evaluate(new Function('arg', `const g = window.__ww.game, sim = g.sim; return (${fn})(sim, g, arg);`), arg),
    /** Runs the bot until the survival clock passes `t` seconds (or the run ends). */
    until: async (t, speed = 8) => {
      await api.hooks({ bot: true, autoCards: true, speed });
      for (;;) {
        const s = await page.evaluate(() => ({ t: window.__ww.game.sim.time, phase: window.__ww.game.sim.phase, screen: window.__ww.game.screen }));
        if (s.t >= t || s.screen !== 'run') { await api.hooks({ speed: 1 }); return s; }
        await page.waitForTimeout(100);
      }
    },
    wait: (ms) => page.waitForTimeout(ms),
    /** From a frozen frame: lets `seconds` of game time pass, freezes again and shoots (for frame sequences). */
    step: async (file, seconds = 0.03) => {
      await page.evaluate((s) => { window.__ww.freezeIn = s; window.__ww.freeze = false; }, seconds);
      await page.waitForFunction(() => window.__ww.freeze, null, { timeout: 10000 });
      await page.waitForTimeout(60);
      await page.screenshot({ path: file });
    },
    release: () => page.evaluate(() => { window.__ww.freeze = false; window.__ww.watch = null; window.__ww.freezeIn = -1; }),
    /** Runs until `delay` s after the count-th event of `type`, freezes that exact frame, shoots it, resumes. */
    catch: async (file, type, count = 1, delay = 0.05, big = false, timeout = 20000, hold = false) => {
      await page.evaluate((w) => { window.__ww.freeze = false; window.__ww.freezeIn = -1; window.__ww.watch = w; }, { type, count, delay, big });
      try { await page.waitForFunction(() => window.__ww.freeze, null, { timeout }); } catch { /* shoot whatever is there */ }
      await page.waitForTimeout(60);
      await page.screenshot({ path: file });
      if (!hold) await api.release();
    },
  };
  return api;
}

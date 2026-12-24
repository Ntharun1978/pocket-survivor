// Smoke test of the production bundle, loaded from file:// exactly like the APK does,
// driven only by real touch events (no test hooks exist in this build).
// Platform: headless Chromium on the cloud machine (not Android).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || path.join(here, '../../docs/screenshots/production-smoke/');
const wantCards = Number(process.argv[3] || 2);
const url = 'file://' + path.resolve(here, '../dist/index.html');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(url);
await page.waitForSelector('.btn');
await page.waitForTimeout(300);
await page.screenshot({ path: out + '1-modes.png' });
const leavesApp = (await page.evaluate(() => window.__wwBack())) === false; // Back on mode selection is left to Android
// MODE=rimepass plays the second mode's card instead of the first
const mode = process.env.MODE || '';
if (mode) {
  const card = page.locator(`.mode-card[data-mode="${mode}"]`);
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await card.locator('.mode-play').tap();
  if (mode === 'bossrush') await page.locator('.br-go').tap();
} else await page.tap('.mode-play');
await page.waitForSelector('.card.starter');
await page.waitForTimeout(500);
await page.screenshot({ path: out + '1b-starter.png' });
await page.tap('.card.starter');
await page.waitForTimeout(400);
const cdp = await ctx.newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const hudTime = () => page.evaluate(() => document.querySelector('.hud-time')?.textContent ?? '');
await touch('touchStart', 206, 720);
let cards = 0;
let firstCardAt = '';
let a = 0;
for (let i = 0; i < 4000; i++) {
  if (mode === 'rimepass') {
    // circle beside the walking hearth, drifting up the road at about its pace
    a += 0.16;
    await touch('touchMove', 206 + Math.cos(a) * 50, 720 + (Math.sin(a) - 0.13) * 50);
  } else {
    if (i % 40 === 0) a += 1.9; // wander: new heading every second or so
    await touch('touchMove', 206 + Math.cos(a) * 50, 720 + Math.sin(a) * 50);
  }
  await page.waitForTimeout(25);
  if (i === 400) await page.screenshot({ path: out + '2-combat.png' });
  if (await page.$('.card:not(.locked)')) {
    if (!firstCardAt) firstCardAt = await hudTime();
    await page.screenshot({ path: out + `3-cards${cards}.png` });
    await touch('touchEnd', 0, 0);
    await page.tap('.card:not(.locked)');
    await page.waitForTimeout(450);
    await page.screenshot({ path: out + `4-resumed${cards}.png` });
    await touch('touchStart', 206, 720);
    if (++cards >= wantCards) break;
  }
  if (await page.$('#overlay.results')) break; // defeated
}
await touch('touchEnd', 0, 0);
const endedAt = await hudTime();

// Android lifecycle, through the same bridge functions the Java shell calls.
const checks = {};
const heading = () => page.evaluate(() => document.querySelector('#overlay.open h2')?.textContent ?? '');
if (!(await page.$('#overlay.results'))) {
  await touch('touchStart', 206, 720);
  await touch('touchMove', 250, 720);
  await page.evaluate(() => window.__wwPause()); // app sent to the background mid-drag
  await page.waitForTimeout(300);
  const t0 = await hudTime();
  checks.pausedOnBackground = (await heading()) === 'Paused';
  checks.stickReleased = await page.evaluate(() => document.getElementById('joy').classList.contains('hidden'));
  await page.evaluate(() => window.__wwResume());
  await page.waitForTimeout(1300);
  checks.staysPausedAfterReturn = (await heading()) === 'Paused' && (await hudTime()) === t0;
  await page.screenshot({ path: out + '5-paused-after-background.png' });
  checks.backResumes = (await page.evaluate(() => window.__wwBack())) === true && (await heading()) === '';
  await page.waitForTimeout(1300);
  checks.clockRunsAgain = (await hudTime()) !== t0;
  checks.backPauses = (await page.evaluate(() => window.__wwBack())) === true && (await heading()) === 'Paused';
  await page.reload();
  await page.waitForSelector('.btn');
  checks.saveSurvivesRestart = await page.evaluate((id) => { try { const s = JSON.parse(localStorage.getItem('wickwarden.save.v2')); return s.modes[id].coachDone === true && s.lastMode === id; } catch { return false; } }, mode || 'gloamfen');
  checks.backOnModeSelectionLeavesApp = leavesApp;
  checks.noTestHooks = await page.evaluate(() => typeof window.__ww === 'undefined');
}
const failed = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
console.log(JSON.stringify({ cards, firstCardAt, endedAt, checks, errors }));
await browser.close();
// a run that ends before the checks proves nothing: ask for fewer cards (third argument)
if (!Object.keys(checks).length) console.log('NOT CHECKED: the run ended before the lifecycle checks');
process.exit(errors.length || cards === 0 || failed.length || !Object.keys(checks).length ? 1 : 0);

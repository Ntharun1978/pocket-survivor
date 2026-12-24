// An update as a player lives it: the page inside an older APK is played by touch and writes its own save,
// then the page inside the new APK opens on the same storage. Platform: headless Chromium, cloud machine.
//   node tools/migrate-check.mjs <old index.html> <new index.html>
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
let html = fs.readFileSync(process.argv[2]);
const next = fs.readFileSync(process.argv[3]);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
await ctx.route('http://game.test/**', (r) => r.fulfill({ contentType: 'text/html', body: html }));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const store = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
const tapText = (t) => page.locator('button', { hasText: t }).first().tap();
await page.goto('http://game.test/');
await page.waitForSelector('.btn');
// settings: move whatever switch comes first
await tapText('Settings'); await page.waitForTimeout(400);
const toggles = page.locator('.toggle, [role=switch], input[type=checkbox]');
if (await toggles.count()) await toggles.first().tap({ force: true });
await page.waitForTimeout(300); await page.evaluate(() => window.__wwBack()); await page.waitForTimeout(400);
// one run, standing still until Wick falls
await (await page.$('.mode-play') ? page.locator('.mode-play').first().tap() : page.locator('.btn').first().tap());
await page.waitForSelector('.card'); await page.waitForTimeout(500); await page.locator('.card').first().tap();
for (let i = 0; i < 300; i++) {
  await page.waitForTimeout(500);
  if (await page.locator('.card:not(.locked)').count()) await page.locator('.card:not(.locked)').first().tap().catch(() => {});
  const s = JSON.stringify(await store()); if (/"runs":1/.test(s)) break;
}
const before = await store();
html = next;
await page.goto('http://game.test/'); await page.waitForSelector('.mode-card'); await page.waitForTimeout(500);
const cards = await page.locator('.mode-card').count();
const first = (await page.locator('.mode-card').first().innerText()).replace(/\s+/g, ' ');
const third = page.locator('.mode-card[data-mode="bossrush"]'); await third.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
await third.locator('.mode-play').tap(); await page.waitForSelector('.br-go'); await page.locator('.br-go').tap(); await page.waitForSelector('.card.starter'); await page.waitForTimeout(500); await page.locator('.card.starter').first().tap(); await page.waitForTimeout(2500);
await page.evaluate(() => window.__wwBack()); await page.waitForTimeout(500);
await tapText('Abandon'); await page.waitForTimeout(400);
const again = page.locator('button', { hasText: 'Abandon' }); if (await again.count()) await again.first().tap().catch(() => {});
await page.waitForTimeout(800);
const after = await store();
const parse = (o) => { for (const k of Object.keys(o).filter((k) => /save\.v/.test(k)).sort().reverse()) return [k, JSON.parse(o[k])]; };
const [bk, b] = parse(before), [ak, a] = parse(after);
const diff = [];
const walk = (x, y, p) => { for (const k of Object.keys(x ?? {})) { if (x[k] && typeof x[k] === 'object') walk(x[k], y?.[k], p + k + '.'); else if (JSON.stringify(x[k]) !== JSON.stringify(y?.[k])) diff.push(`${p}${k}: ${JSON.stringify(x[k])} -> ${JSON.stringify(y?.[k])}`); } };
if (bk === ak) walk(b, a, ''); else { walk(b.settings, a.settings, 'settings.'); diff.push(`old key untouched: ${before[bk] === after[bk]}`, `runs in the Gloamfen record: ${a.modes.gloamfen.runs}`); }
console.log(JSON.stringify({ oldKey: bk, newKey: ak, cards, firstCard: first.slice(0, 260), changedOldValues: diff, modes: Object.keys(a.modes ?? {}), errors }, null, 1));
await browser.close();

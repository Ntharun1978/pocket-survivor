// Tiles PNGs into one contact sheet: node tools/bossrush/tile.mjs <out.png> <tile width> <columns> <png...>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out, w, cols, ...files] = process.argv.slice(2);
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: Number(cols) * (Number(w) + 6), height: 400 } });
await page.setContent(`<body style="margin:0;background:#111;color:#ddd;font:13px sans-serif;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:4px 6px">${files.map((f) => `<div><div style="height:18px;overflow:hidden">${path.basename(f, '.png')}</div><img width=${w} src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}"></div>`).join('')}</body>`);
await page.waitForTimeout(300);
await page.screenshot({ path: out, fullPage: true });
await b.close();

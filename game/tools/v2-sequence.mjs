// A frame sequence of one Thawburst release (Mode 2) from ordinary bot play: eight frozen frames
// about 45 ms of game time apart. Platform: headless Chromium on the cloud machine, dev bundle.
//   node tools/v2-sequence.mjs <outDir> [seed]
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './drive.mjs';
const out = path.resolve(process.argv[2] || '/tmp/v2-seq');
fs.mkdirSync(out, { recursive: true });
const f = (n) => path.join(out, n + '.png');
const g = await launch({ width: 412, height: 915, dsf: 1, save: { v: 2, lastMode: 'rimepass', modes: { gloamfen: { coachDone: true }, rimepass: { coachDone: true } } } });
await g.hooks({ seed: Number(process.argv[3] || 7) });
await g.start(2, 'rimepass');
const s = await g.until(40, 4);
await g.hooks({ bot: true, autoCards: true, speed: 1 });
await g.catch(f('seq-thawburst-0'), 'm:thaw', 1, 0.0, false, 60000, true);
for (let i = 1; i < 8; i++) await g.step(f('seq-thawburst-' + i), 0.045);
await g.release();
console.log(JSON.stringify({ platform: 'headless Chromium, cloud machine, dev bundle', at: s.t, errors: g.errors }));
await g.browser.close();

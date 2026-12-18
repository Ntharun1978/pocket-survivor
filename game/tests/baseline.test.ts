// Mode 1 must stay the game that shipped as v1.0.0. These traces were recorded from the
// untouched v1.0.0 source (commit 1fd9af5) and are replayed here bit for bit: level timings,
// kill counts, damage totals, Noctua's phase timings and a once-a-half-minute snapshot.
// Re-record only for a deliberate, logged Mode 1 change:  RECORD_BASELINE=1 npx vitest run tests/baseline.test.ts
// Platform: Node (vitest) on the cloud machine.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { runBaseline, type Trace } from './baseline/mode1';

const file = fileURLToPath(new URL('./fixtures/mode1-baseline.json', import.meta.url));

describe('Mode 1 matches its v1.0.0 baseline', () => {
  const now = runBaseline();
  if (process.env.RECORD_BASELINE) {
    fs.mkdirSync(fileURLToPath(new URL('./fixtures/', import.meta.url)), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ recordedFrom: 'v1.0.0', platform: 'Node, cloud machine', traces: now }, null, 1));
  }
  const want = (JSON.parse(fs.readFileSync(file, 'utf8')) as { traces: Trace[] }).traces;

  it('covers every recorded run', () => {
    expect(now.map((t) => t.name)).toEqual(want.map((t) => t.name));
  });

  for (let i = 0; i < want.length; i++) {
    const w = want[i];
    it(`${w.name}: ${w.phase} at ${w.time.toFixed(0)} s, level ${w.level}, ${w.kills} kills`, () => {
      const n = now[i];
      expect(n.levelTimes).toEqual(w.levelTimes);
      expect(n.marks).toEqual(w.marks);
      expect(n.boss).toEqual(w.boss);
      expect(n.damageBy).toEqual(w.damageBy);
      expect(n).toEqual(w);
    });
  }
}, 600_000);

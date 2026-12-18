// Mode 2 (the Rimepass) must stay the climb that shipped as v2.0.0. These traces were recorded
// from the untouched v2.0.0 source (branch release/v2.0.0) and are replayed here bit for bit:
// card timings, kills, damage per source and taken, the wain's progress, every gatekeeper's and
// the Coil's arrival, phases and fall, the stretches passed, and a snapshot every 30 s of climb.
// Re-record only for a deliberate, logged Mode 2 change:  RECORD_BASELINE=1 npx vitest run tests/baseline2.test.ts
// Platform: Node (vitest) on the cloud machine.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BASELINE2_RUNS, runOne, type Trace2 } from './baseline/mode2';

const file = fileURLToPath(new URL('./fixtures/mode2-baseline.json', import.meta.url));

describe('Mode 2 matches its v2.0.0 baseline', () => {
  if (process.env.RECORD_BASELINE) {
    const now = BASELINE2_RUNS.map(runOne);
    fs.mkdirSync(fileURLToPath(new URL('./fixtures/', import.meta.url)), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ recordedFrom: process.env.RECORD_BASELINE_FROM ?? 'v2.0.0', platform: 'Node, cloud machine', traces: now }, null, 1));
  }
  const want = (JSON.parse(fs.readFileSync(file, 'utf8')) as { traces: Trace2[] }).traces;

  it('covers every recorded run', () => {
    expect(BASELINE2_RUNS.map(([k, s, seed, sec]) => `${k}:${s}:${seed}:${sec}`)).toEqual(want.map((t) => t.name));
  });

  BASELINE2_RUNS.forEach((run, i) => {
    const w = want[i];
    it(`${w.name}: ${w.phase} at ${w.time.toFixed(0)} s, level ${w.level}, ${w.kills} kills, height ${w.extra.height}`, () => {
      const n = runOne(run);
      expect(n.levelTimes).toEqual(w.levelTimes);
      expect(n.marks).toEqual(w.marks);
      expect(n.bosses).toEqual(w.bosses);
      expect(n.legs).toEqual(w.legs);
      expect(n.damageBy).toEqual(w.damageBy);
      expect(n).toEqual(w);
    }, 120_000);
  });
});

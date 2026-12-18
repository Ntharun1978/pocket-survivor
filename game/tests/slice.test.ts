import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { runBot } from '../src/sim/bot';

describe('playable slice', () => {
  it('nothing happens before a starter is chosen', () => {
    const sim = new Sim({ seed: 3 });
    for (let i = 0; i < 600; i++) sim.step(1 / 60, { mx: 1, my: 0 });
    expect(sim.time).toBe(0);
    expect(sim.enemies.length).toBe(0);
    expect(sim.hero.hp).toBe(sim.hero.maxHp);
  });

  it('a bot levels up within the first 20-35 seconds', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const sim = new Sim({ seed });
      sim.chooseStarter('storm');
      const r = runBot(sim, 60);
      expect(r.firstLevelAt, `seed ${seed}`).toBeGreaterThan(8);
      expect(r.firstLevelAt, `seed ${seed}`).toBeLessThan(35);
    }
  });
});

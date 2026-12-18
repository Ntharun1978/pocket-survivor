// Platform: Node (vitest), cloud machine.
import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { lampLayout } from '../src/sim/world';
import { ARENA_R } from '../src/sim/data';

describe('lamps', () => {
  it('stand in the same reachable places every night', () => {
    const a = lampLayout();
    expect(a).toEqual(lampLayout());
    expect(a.length).toBe(22);
    for (const l of a) expect(Math.hypot(l.x, l.y)).toBeLessThan(ARENA_R - 60);
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) expect(Math.hypot(a[i].x - a[j].x, a[i].y - a[j].y)).toBeGreaterThan(200);
  });

  it('light when Wick walks up, mend a little, and are counted once', () => {
    const sim = new Sim({ seed: 2 });
    sim.chooseStarter('storm');
    sim.director.update = () => {};
    sim.hero.hp = 50;
    const l = sim.lamps[0];
    let events = 0;
    for (let i = 0; i < 600; i++) {
      const dx = l.x - sim.hero.x;
      const dy = l.y - sim.hero.y;
      const d = Math.hypot(dx, dy) || 1;
      sim.step(1 / 60, { mx: dx / d, my: dy / d });
      events += sim.events.filter((e) => e.t === 'lamp').length;
      sim.events.length = 0;
    }
    expect(l.lit).toBe(true);
    expect(events).toBe(1);
    expect(sim.stats.lamps).toBe(1);
    expect(sim.hero.hp).toBeGreaterThan(50);
    expect(sim.summary().lamps).toBe(1);
    expect(sim.summary().lampTotal).toBe(22);
  });
});

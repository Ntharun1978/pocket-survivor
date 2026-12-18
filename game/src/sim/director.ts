import type { Sim } from './sim';
import type { EnemyKind } from './types';

/**
 * Decides what spawns and when. Pressure follows the survival clock; the
 * player's level can only unlock a new enemy type early, never add density,
 * so a fast leveller is not buried.
 */
export class Director {
  private acc = 0;
  private gapAngle: number;

  constructor(private sim: Sim) {
    this.gapAngle = sim.rng.angle();
  }

  /** Enemy health multiplier at the current time. */
  hpMul(): number {
    const m = this.sim.time / 60;
    return 1 + 0.16 * m + 0.02 * m * m;
  }

  /** A point just beyond the visible screen in direction `a` from the hero. */
  edgePoint(a: number, extra = 0): { x: number; y: number } {
    const s = this.sim;
    const hw = s.viewHW + 34 + extra;
    const hh = s.viewHH + 34 + extra;
    const c = Math.abs(Math.cos(a));
    const sn = Math.abs(Math.sin(a));
    const d = Math.min(c > 1e-4 ? hw / c : Infinity, sn > 1e-4 ? hh / sn : Infinity);
    return { x: s.hero.x + Math.cos(a) * d, y: s.hero.y + Math.sin(a) * d };
  }

  /** Random spawn direction that leaves an escape gap open early in the run. */
  spawnAngle(): number {
    const s = this.sim;
    const gapWidth = s.time < 90 ? 2.2 : s.time < 240 ? 1.2 : 0;
    if (gapWidth <= 0) return s.rng.angle();
    const a = this.gapAngle + gapWidth / 2 + s.rng.next() * (Math.PI * 2 - gapWidth);
    return a;
  }

  spawn(kind: EnemyKind, a = this.spawnAngle(), extra = 0): void {
    const p = this.edgePoint(a, extra);
    this.sim.spawnEnemy(kind, p.x, p.y, this.hpMul());
  }

  update(dt: number): void {
    const s = this.sim;
    const t = s.time;
    this.gapAngle += dt * 0.05;
    const cap = Math.min(240, 26 + t * 0.55);
    if (s.enemies.length >= cap) return;
    const rate = (s.tutorial && t < 12 ? 0.35 : 0.75) + t * 0.016;
    this.acc += rate * dt;
    while (this.acc >= 1) {
      this.acc -= 1;
      const kind: EnemyKind = t > 45 && s.rng.chance(0.3) ? 'flit' : 'shade';
      if (kind === 'flit') {
        const a = this.spawnAngle();
        for (let i = 0; i < 3; i++) this.spawn('flit', a + (i - 1) * 0.08, i * 14);
      } else this.spawn(kind);
    }
    // recycle stragglers that were left far behind
    for (const e of s.enemies) {
      if (e.boss || e.elite || e.dead) continue;
      const dx = e.x - s.hero.x;
      const dy = e.y - s.hero.y;
      if (dx * dx + dy * dy > 900 * 900) {
        const p = this.edgePoint(this.spawnAngle());
        e.x = p.x;
        e.y = p.y;
      }
    }
  }
}

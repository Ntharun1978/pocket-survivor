import { scaled } from '../../sim/difficulty';
import { ARENA_R } from '../../sim/data';
import { hold, moveToward } from '../../sim/enemies';
import type { Sim } from '../../sim/sim';
import type { Enemy } from '../../sim/types';

/**
 * Noctua, the Hollow Moon.
 *   phase 1 (100-65%)  Waxing:  drifts after the hero; shard volleys, shot rings, flit broods
 *   phase 2 (65-30%)   Eclipse: marked dives across the field, bigger volleys, double rings
 *   phase 3 (<30%)     Hollow:  anchors and sweeps moonbeams, spiral shot stream
 * Enemy fields used: state (0 idle, 1 dive wind-up, 2 diving, 3 roar, 4 spiral),
 * t (attack timer), t2 (state timer), ax/ay (dive direction).
 */
export const BOSS_P2 = 0.65;
export const BOSS_P3 = 0.3;

function shards(sim: Sim, n: number, warn: number): void {
  const h = sim.hero;
  for (let i = 0; i < n; i++) {
    // first shard is aimed, the rest scatter around so standing still is never safe
    const a = sim.rng.angle();
    const r = i === 0 ? 0 : sim.rng.range(70, 190);
    sim.addHazard({
      shape: 'circle',
      x: h.x + h.vx * 0.35 * (i === 0 ? 1 : 0) + Math.cos(a) * r,
      y: h.y + h.vy * 0.35 * (i === 0 ? 1 : 0) + Math.sin(a) * r,
      r: 58,
      warn: warn + i * 0.14,
      dmg: 24,
      kind: 5,
    });
  }
}

function ring(sim: Sim, e: Enemy, n: number, speed: number, offset: number): void {
  // a gap of two missing shots always leaves a way through
  const gap = sim.rng.int(n);
  for (let i = 0; i < n; i++) {
    if (i === gap || i === (gap + 1) % n) continue;
    const a = offset + (i / n) * Math.PI * 2;
    sim.eshots.push({
      id: sim.id(),
      x: e.x + Math.cos(a) * e.r * 0.7,
      y: e.y + Math.sin(a) * e.r * 0.7,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      r: 9,
      dmg: 16,
      life: 5.5,
      kind: 1,
    });
  }
  sim.emit({ t: 'enemyShot', x: e.x, y: e.y });
}

function brood(sim: Sim, e: Enemy, n: number): void {
  n = scaled(n, sim.diff.spawn);
  for (let i = 0; i < n; i++) {
    const a = sim.rng.angle();
    const s = sim.spawnEnemy('flit', e.x + Math.cos(a) * 50, e.y + Math.sin(a) * 50, sim.director.hpMul() * 0.8);
    s.xp = 1;
    sim.emit({ t: 'spawn', kind: 'flit', x: s.x, y: s.y });
  }
}

export function updateBoss(sim: Sim, e: Enemy, dt: number): void {
  const h = sim.hero;
  const dx = h.x - e.x;
  const dy = h.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const frac = e.hp / e.maxHp;

  // phase changes
  const want = frac > BOSS_P2 ? 1 : frac > BOSS_P3 ? 2 : 3;
  if (want > sim.bossPhase) {
    sim.bossPhase = want;
    sim.emit({ t: 'bossPhase', phase: want });
    if (want > 1) {
      // a roar: clears its own marks and gives the player a breath
      e.state = 3;
      e.t2 = 1.5;
      e.t = 1.2;
      e.beat = 0;
      sim.hazards.length = 0;
      sim.eshots.length = 0;
      sim.emit({ t: 'ring', x: e.x, y: e.y, r: 260, kind: 'roar' });
      const list = sim.query(e.x, e.y, 260, []);
      for (const o of list) if (o !== e) sim.knock(o, e.x, e.y, 200);
    }
  }
  const phase = sim.bossPhase;

  if (e.state === 3) {
    hold(e, dt);
    e.t2 -= dt;
    if (e.t2 <= 0) e.state = 0;
    return;
  }

  if (e.state === 1) {
    // dive wind-up
    hold(e, dt);
    e.t2 -= dt;
    if (e.t2 <= 0) {
      e.state = 2;
      e.t2 = 0.95;
    }
    return;
  }
  if (e.state === 2) {
    e.x += e.ax * 640 * dt;
    e.y += e.ay * 640 * dt;
    e.t2 -= dt;
    if (e.t2 <= 0 || Math.hypot(e.x, e.y) > ARENA_R - 30) {
      e.state = 0;
      e.t = 1.3;
    }
    return;
  }
  if (e.state === 4) {
    // spiral stream
    hold(e, dt);
    e.t2 -= dt;
    e.ay += dt;
    while (e.ay >= 0.15) {
      e.ay -= 0.15;
      e.ax += 0.42;
      for (const off of [0, Math.PI]) {
        const a = e.ax + off;
        sim.eshots.push({
          id: sim.id(),
          x: e.x + Math.cos(a) * e.r * 0.6,
          y: e.y + Math.sin(a) * e.r * 0.6,
          vx: Math.cos(a) * 135,
          vy: Math.sin(a) * 135,
          r: 9,
          dmg: 16,
          life: 5,
          kind: 1,
        });
      }
    }
    if (e.t2 <= 0) {
      e.state = 0;
      e.t = 1.4;
    }
    return;
  }

  // movement
  if (Math.hypot(e.x, e.y) > ARENA_R - 150) moveToward(e, 0, 0, e.speed * 1.6, dt); // never camps beyond the clearing
  else if (phase === 3) {
    // anchored, but it will not let the lamplighter simply walk away
    if (d > 300) moveToward(e, h.x, h.y, e.speed * 0.9, dt);
    else hold(e, dt);
  } else if (d > 190) moveToward(e, h.x, h.y, e.speed * (phase === 2 ? 1.25 : 1), dt);
  else moveToward(e, e.x - dy, e.y + dx, e.speed * 0.6, dt); // circle at arm's length

  // a harder level shortens the pause between attacks; marks warn for as long as ever
  e.t -= dt * sim.diff.tempo;
  if (e.t > 0) return;
  const step = e.beat++;

  if (phase === 1) {
    e.t = 3.1;
    switch (step % 5) {
      case 0:
      case 2:
        shards(sim, 3, 1.0);
        break;
      case 1:
        ring(sim, e, 14, 112, sim.rng.angle());
        break;
      case 3:
        brood(sim, e, 4);
        e.t = 2.2;
        break;
      default:
        ring(sim, e, 16, 120, sim.rng.angle());
        break;
    }
  } else if (phase === 2) {
    e.t = 2.7;
    switch (step % 5) {
      case 0:
      case 3: {
        // dive: line shown first, then it crosses the field
        e.state = 1;
        e.t2 = 1.0;
        e.ax = dx / d;
        e.ay = dy / d;
        sim.addHazard({ shape: 'line', x: e.x, y: e.y, x2: e.x + e.ax * 620, y2: e.y + e.ay * 620, r: 46, warn: 1.0, dmg: 0, kind: 6 });
        break;
      }
      case 1:
        shards(sim, 5, 0.95);
        break;
      case 2: {
        const a = sim.rng.angle();
        ring(sim, e, 14, 105, a);
        ring(sim, e, 14, 150, a + Math.PI / 14);
        break;
      }
      default:
        brood(sim, e, 5);
        shards(sim, 2, 1.0);
        break;
    }
  } else {
    e.t = 3.0;
    switch (step % 3) {
      case 0: {
        // moonbeams: a cross, then the diagonals
        const a0 = sim.rng.angle();
        for (let wave = 0; wave < 2; wave++) {
          for (let k = 0; k < 4; k++) {
            const a = a0 + wave * (Math.PI / 4) + (k * Math.PI) / 2;
            sim.addHazard({
              shape: 'line',
              x: e.x,
              y: e.y,
              x2: e.x + Math.cos(a) * 760,
              y2: e.y + Math.sin(a) * 760,
              r: 26,
              warn: 1.15 + wave * 0.75,
              dmg: 26,
              kind: 7,
            });
          }
        }
        e.t = 3.4;
        break;
      }
      case 1:
        e.state = 4;
        e.t2 = 2.6;
        e.ax = sim.rng.angle();
        e.ay = 0;
        break;
      default:
        shards(sim, 5, 0.85);
        ring(sim, e, 16, 125, sim.rng.angle());
        break;
    }
  }
}

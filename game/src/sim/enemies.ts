import { HERO_R, type Sim } from './sim';
import type { Enemy } from './types';

const sep: Enemy[] = [];

/** Movement helper: walk toward a point with chill/freeze/knockback applied. */
export function moveToward(sim: Sim, e: Enemy, tx: number, ty: number, speed: number, dt: number): void {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy) || 1;
  let sp = speed;
  if (e.freezeT > 0) sp = 0;
  else if (e.chillT > 0) sp *= 0.5;
  e.x += ((dx / d) * sp + e.kx) * dt;
  e.y += ((dy / d) * sp + e.ky) * dt;
  if (Math.abs(dx) > 4) e.face = dx > 0 ? 1 : -1;
}

function drift(e: Enemy, dt: number): void {
  e.x += e.kx * dt;
  e.y += e.ky * dt;
}

export function updateEnemy(sim: Sim, e: Enemy, dt: number, index: number): void {
  const h = sim.hero;
  e.age += dt;
  if (e.flash > 0) e.flash -= dt;
  if (e.touchCd > 0) e.touchCd -= dt;
  if (e.chillT > 0) e.chillT -= dt;
  if (e.freezeT > 0) e.freezeT -= dt;
  if (e.mothCd > 0) e.mothCd -= dt;
  if (e.poolCd > 0) e.poolCd -= dt;
  if (e.glaiveCd > 0) e.glaiveCd -= dt;
  if (e.burnT > 0) {
    e.burnT -= dt;
    e.t2 += dt;
    if (e.t2 >= 0.5) {
      e.t2 = 0;
      sim.damage(e, e.burnDps * 0.5 * sim.hero.dmgMul, 'moths');
      if (e.dead) return;
    }
  }
  // knockback decays quickly
  const k = Math.max(0, 1 - 7 * dt);
  e.kx *= k;
  e.ky *= k;

  switch (e.kind) {
    case 'flit': {
      // fast weaver: closes on the hero along a wobbling line
      const dx = h.x - e.x;
      const dy = h.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const w = Math.sin(e.age * 5 + e.seed * 20) * 0.9;
      const tx = e.x + (dx / d) * 40 + (-dy / d) * 40 * w;
      const ty = e.y + (dy / d) * 40 + (dx / d) * 40 * w;
      moveToward(sim, e, tx, ty, e.speed, dt);
      break;
    }
    default:
      moveToward(sim, e, h.x, h.y, e.speed, dt);
      break;
  }

  // soft separation so crowds read as crowds, not a single stacked sprite
  if (((index + sim.tick) & 1) === 0) {
    const list = sim.query(e.x, e.y, e.r + 4, sep);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o === e) continue;
      const dx = e.x - o.x;
      const dy = e.y - o.y;
      const d2 = dx * dx + dy * dy;
      const min = (e.r + o.r) * 0.85;
      if (d2 < min * min && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const push = ((min - d) / d) * 0.5;
        const me = o.boss || o.elite ? 1 : 0.5;
        e.x += dx * push * me;
        e.y += dy * push * me;
      }
    }
  }

  // contact damage
  if (e.touchCd <= 0 && e.freezeT <= 0) {
    const dx = h.x - e.x;
    const dy = h.y - e.y;
    const rr = e.r + HERO_R - 3;
    if (dx * dx + dy * dy < rr * rr) {
      if (sim.hurtHero(e.dmg, e.x, e.y)) e.touchCd = 0.8;
    }
  }
}

export function onEnemyDeath(_sim: Sim, _e: Enemy): void {
  // per-kind death behaviour (splitting, blasts) is added with those enemies
}

void drift;

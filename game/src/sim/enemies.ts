import { HERO_R, type Sim } from './sim';
import type { Enemy } from './types';

const sep: Enemy[] = [];

/** Movement helper: walk toward a point with chill/freeze/slow/knockback applied. */
export function moveToward(e: Enemy, tx: number, ty: number, speed: number, dt: number): void {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy) || 1;
  let sp = e.pace === 1 ? speed : speed * e.pace;
  if (e.freezeT > 0 || e.stunT > 0) sp = 0;
  else {
    if (e.chillT > 0) sp *= 0.5;
    if (e.slowT > 0) sp *= 0.72;
  }
  e.x += ((dx / d) * sp + e.kx) * dt;
  e.y += ((dy / d) * sp + e.ky) * dt;
  if (Math.abs(dx) > 4) e.face = dx > 0 ? 1 : -1;
}

/** Stand still (knockback still applies). */
export function hold(e: Enemy, dt: number): void {
  e.x += e.kx * dt;
  e.y += e.ky * dt;
}

export function updateEnemy(sim: Sim, e: Enemy, dt: number, index: number): void {
  const h = sim.hero;
  e.age += dt;
  if (e.flash > -1) e.flash -= dt;
  if (e.touchCd > 0) e.touchCd -= dt;
  if (e.chillT > 0) e.chillT -= dt;
  if (e.freezeT > 0) e.freezeT -= dt;
  if (e.slowT > 0) e.slowT -= dt;
  if (e.mothCd > 0) e.mothCd -= dt;
  if (e.poolCd > 0) e.poolCd -= dt;
  if (e.glaiveCd > 0) e.glaiveCd -= dt;
  if (e.heatT > 0) e.heatT -= dt;
  if (e.stunT > 0) e.stunT -= dt;
  if (e.burnT > 0) {
    e.burnT -= dt;
    e.burnTick += dt;
    if (e.burnTick >= 0.5) {
      e.burnTick = 0;
      sim.damage(e, e.burnDps * 0.5 * sim.hero.dmgMul, e.burnSrc);
      if (e.dead) return;
    }
  }
  // knockback decays quickly
  const k = Math.max(0, 1 - 7 * dt);
  e.kx *= k;
  e.ky *= k;

  const dx = h.x - e.x;
  const dy = h.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const frozen = e.freezeT > 0 || e.stunT > 0;
  // what this kind of creature does is the mode's business
  const contactDmg = sim.rt.behave(sim, e, dt, dx, dy, d, frozen);
  if (e.dead) return;

  // soft separation so crowds read as crowds, not a single stacked sprite
  if (!e.boss && ((index + sim.tick) & 1) === 0 && !e.nosep) {
    const list = sim.query(e.x, e.y, e.r + 4, sep);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o === e) continue;
      const ox = e.x - o.x;
      const oy = e.y - o.y;
      const d2 = ox * ox + oy * oy;
      const min = (e.r + o.r) * 0.85;
      if (d2 < min * min && d2 > 0.0001) {
        const dd = Math.sqrt(d2);
        const heavy = o.boss || o.elite;
        if (e.elite && !heavy) continue; // the elite shoulders through its escort
        const push = ((min - dd) / dd) * (heavy ? 1 : 0.5);
        e.x += ox * push;
        e.y += oy * push;
      }
    }
  }

  // contact damage
  if (e.touchCd <= 0 && !frozen && contactDmg > 0) {
    const cx = h.x - e.x;
    const cy = h.y - e.y;
    const rr = e.r + HERO_R - 3;
    if (cx * cx + cy * cy < rr * rr) {
      if (sim.hurtHero(contactDmg, e.x, e.y, e.kind)) e.touchCd = 0.8;
    }
  }
}

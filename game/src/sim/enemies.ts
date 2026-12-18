import { updateBoss } from './boss';
import { HERO_R, type Sim } from './sim';
import type { Enemy } from './types';

const sep: Enemy[] = [];

/** Movement helper: walk toward a point with chill/freeze/slow/knockback applied. */
export function moveToward(e: Enemy, tx: number, ty: number, speed: number, dt: number): void {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy) || 1;
  let sp = speed;
  if (e.freezeT > 0) sp = 0;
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
  if (e.burnT > 0) {
    e.burnT -= dt;
    e.burnTick += dt;
    if (e.burnTick >= 0.5) {
      e.burnTick = 0;
      sim.damage(e, e.burnDps * 0.5 * sim.hero.dmgMul, 'moths');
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
  const frozen = e.freezeT > 0;
  let contactDmg = e.dmg;

  switch (e.kind) {
    case 'flit': {
      // fast weaver: closes on the hero along a wobbling line
      const w = Math.sin(e.age * 5 + e.seed * 20) * 0.9;
      const tx = e.x + (dx / d) * 40 + (-dy / d) * 40 * w;
      const ty = e.y + (dy / d) * 40 + (dx / d) * 40 * w;
      moveToward(e, tx, ty, e.speed, dt);
      break;
    }

    case 'spitter': {
      // keeps its distance and lobs a glob at a marked spot
      if (d > 250) moveToward(e, h.x, h.y, e.speed, dt);
      else if (d < 150) moveToward(e, e.x - dx, e.y - dy, e.speed * 0.8, dt);
      else {
        const side = e.seed > 0.5 ? 1 : -1;
        moveToward(e, e.x - dy * side, e.y + dx * side, e.speed * 0.45, dt);
      }
      if (dx !== 0) e.face = dx > 0 ? 1 : -1;
      if (!frozen) e.t -= dt;
      if (e.t <= 0 && d < 330 && !frozen) {
        e.t = 3.2 + sim.rng.next() * 1.4;
        e.state = 1;
        e.t2 = 0.35; // spit animation
        const lead = 0.45;
        sim.addHazard({
          shape: 'circle',
          x: h.x + h.vx * lead + sim.rng.range(-14, 14),
          y: h.y + h.vy * lead + sim.rng.range(-14, 14),
          r: 34,
          warn: 1.0,
          dmg: 12,
          kind: 1,
          x2: e.x,
          y2: e.y - 14,
        });
        sim.emit({ t: 'enemyShot', x: e.x, y: e.y });
      }
      if (e.state === 1) {
        e.t2 -= dt;
        if (e.t2 <= 0) e.state = 0;
      }
      break;
    }

    case 'boar': {
      // state 0 stalk, 1 wind-up (line shown), 2 charge, 3 winded
      if (e.state === 0) {
        moveToward(e, h.x, h.y, e.speed, dt);
        if (!frozen) e.t -= dt;
        if (d < 260 && e.t <= 0 && !frozen) {
          e.state = 1;
          e.t = 0.85;
          const lead = 0.25;
          const ax = h.x + h.vx * lead - e.x;
          const ay = h.y + h.vy * lead - e.y;
          const al = Math.hypot(ax, ay) || 1;
          e.ax = ax / al;
          e.ay = ay / al;
          e.face = e.ax >= 0 ? 1 : -1;
          sim.addHazard({ shape: 'line', x: e.x, y: e.y, x2: e.x + e.ax * 330, y2: e.y + e.ay * 330, r: 17, warn: 0.85, dmg: 0, kind: 2 });
        }
      } else if (e.state === 1) {
        hold(e, dt);
        if (!frozen) e.t -= dt;
        if (e.t <= 0) {
          e.state = 2;
          e.t = 0.76;
        }
      } else if (e.state === 2) {
        const sp = frozen ? 0 : e.chillT > 0 ? 300 : 430;
        e.x += e.ax * sp * dt;
        e.y += e.ay * sp * dt;
        e.t -= dt;
        contactDmg = e.dmg * 1.25;
        if (e.t <= 0) {
          e.state = 3;
          e.t = 1.3;
        }
      } else {
        hold(e, dt);
        e.t -= dt;
        contactDmg = 0;
        if (e.t <= 0) {
          e.state = 0;
          e.t = 1.6 + sim.rng.next();
        }
      }
      break;
    }

    case 'bloat': {
      // state 0 shamble, 1 swelling (blast marked), then it bursts
      if (e.state === 0) {
        moveToward(e, h.x, h.y, e.speed, dt);
        if (d < 62 && !frozen) {
          e.state = 1;
          e.t = 0.9;
          sim.addHazard({ shape: 'circle', x: e.x, y: e.y, r: 78, warn: 0.9, dmg: 22, kind: 3, hurtsEnemies: 45 });
        }
      } else {
        hold(e, dt);
        e.t -= dt;
        contactDmg = 0;
        if (e.t <= 0) {
          e.state = 2;
          sim.kill(e);
          return;
        }
      }
      break;
    }

    case 'snuffer': {
      // elite: stalks, slams a marked circle, calls shades
      if (e.state === 1) {
        hold(e, dt);
        e.t2 -= dt;
        if (e.t2 <= 0) e.state = 0;
      } else moveToward(e, h.x, h.y, e.speed, dt);
      if (!frozen) {
        e.t -= dt;
        e.ax -= dt;
      }
      if (e.t <= 0 && d < 360 && !frozen) {
        e.t = 3.8;
        e.state = 1;
        e.t2 = 1.1;
        sim.addHazard({ shape: 'circle', x: h.x, y: h.y, r: 92, warn: 1.1, dmg: 22, kind: 4 });
      }
      if (e.ax <= 0) {
        e.ax = 9;
        const n = 5;
        const a0 = sim.rng.angle();
        for (let i = 0; i < n; i++) {
          const a = a0 + (i / n) * Math.PI * 2;
          const s = sim.spawnEnemy('shade', e.x + Math.cos(a) * 64, e.y + Math.sin(a) * 64, sim.director.hpMul());
          sim.emit({ t: 'spawn', kind: 'shade', x: s.x, y: s.y });
        }
      }
      break;
    }

    case 'moon':
      updateBoss(sim, e, dt);
      contactDmg = e.dmg;
      break;

    default:
      moveToward(e, h.x, h.y, e.speed, dt);
      break;
  }
  if (e.dead) return;

  // soft separation so crowds read as crowds, not a single stacked sprite
  if (!e.boss && ((index + sim.tick) & 1) === 0 && !(e.kind === 'boar' && e.state === 2)) {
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

export function onEnemyDeath(sim: Sim, e: Enemy): void {
  switch (e.kind) {
    case 'bloat':
      // killed before it could swell: it still goes off, a little sooner
      if (e.state === 0) sim.addHazard({ shape: 'circle', x: e.x, y: e.y, r: 78, warn: 0.7, dmg: 22, kind: 3, hurtsEnemies: 45 });
      break;
    case 'tangle': {
      const a0 = sim.rng.angle();
      for (let i = 0; i < 3; i++) {
        const a = a0 + (i / 3) * Math.PI * 2;
        const t = sim.spawnEnemy('tanglet', e.x + Math.cos(a) * 10, e.y + Math.sin(a) * 10, sim.director.hpMul());
        t.kx = Math.cos(a) * 170;
        t.ky = Math.sin(a) * 170;
        t.age = 0.2;
      }
      break;
    }
    case 'snuffer':
      for (let i = 0; i < 3; i++) sim.dropGem(e.x + sim.rng.range(-20, 20), e.y + sim.rng.range(-20, 20), 25);
      sim.dropGem(e.x, e.y, 0, 1);
      sim.vacuum();
      sim.emit({ t: 'announce', text: 'The Snuffer falls', sub: 'Its hoard of crystals is yours', tone: 'good' });
      break;
    case 'moon':
      sim.onBossDown(e);
      break;
    default:
      // rare heart ember from ordinary foes
      if (sim.hero.hp < sim.hero.maxHp * 0.75 && sim.rng.chance(0.02)) sim.dropGem(e.x, e.y, 0, 1);
      break;
  }
}

// How the Rime behaves. Each kind has its own way of moving and its own target:
// nothing here simply walks at the hero.
import { hold, moveToward } from '../../sim/enemies';
import type { Sim } from '../../sim/sim';
import type { Enemy } from '../../sim/types';
import { CALLER, HZ, PICK_COAL, RIMELING, THIEF, WAIN } from './data';
import { rs, type RimeState } from './state';

const HOP = RIMELING.hopOn + RIMELING.hopRest;

/** 0..1 through the airborne part of a hop, or -1 while crouched between hops. */
export function hopPhase(e: Enemy): number {
  const t = (e.age + e.seed * HOP) % HOP;
  return t < RIMELING.hopOn ? t / RIMELING.hopOn : -1;
}

function hopToward(e: Enemy, tx: number, ty: number, dt: number, mul = 1): void {
  if (hopPhase(e) >= 0) moveToward(e, tx, ty, ((e.speed * HOP) / RIMELING.hopOn) * mul, dt);
  else hold(e, dt);
}

export function behave(sim: Sim, e: Enemy, dt: number, dx: number, dy: number, d: number, frozen: boolean): number {
  const h = sim.hero;
  const st = rs(sim);
  let contact = e.dmg;
  e.nosep = false;

  switch (e.kind) {
    case 'rimeling': {
      // state 0: hop to this one's place on a circle around the hero; state 1: the circle closes
      const pack = st.packs[e.u];
      if (e.state === 0) {
        const sx = h.x + Math.cos(e.v) * RIMELING.ringR;
        const sy = h.y + Math.sin(e.v) * RIMELING.ringR;
        hopToward(e, sx, sy, dt, RIMELING.flank);
        if (e.t2 === 0 && Math.hypot(sx - e.x, sy - e.y) < 30) {
          e.t2 = 1;
          if (pack) {
            pack.arrived++;
            // half the pack in place: the rest have a moment to catch up, then they all come in
            if (pack.closeAt === Infinity && pack.arrived * 2 >= pack.n) pack.closeAt = sim.time + 1.1;
          }
        }
        if (e.age > RIMELING.closeAfter || d < 46 || (pack && sim.time >= pack.closeAt) || !pack) e.state = 1;
      } else {
        hopToward(e, h.x, h.y, dt);
      }
      // it only bites when it lands
      if (hopPhase(e) < 0.55 && hopPhase(e) >= 0) contact = 0;
      break;
    }

    case 'thief': {
      // state 0: run for the wain; 1: latched, drinking the fire; 2: away with it
      const w = st.wain;
      if (e.state === 0) {
        const wd = Math.hypot(w.x - e.x, w.y - e.y);
        if (wd < WAIN.r + e.r + 8) {
          e.state = 1;
          e.t = THIEF.latch;
          sim.emit({ t: 'm', k: 'latch', x: e.x, y: e.y, a: e.id, b: 0, c: 0, s: '' });
        } else moveToward(e, w.x, w.y, e.speed, dt);
      } else if (e.state === 1) {
        hold(e, dt);
        // shoved off the firebox: it has to come back
        if (Math.hypot(w.x - e.x, w.y - e.y) > WAIN.r + e.r + 26) {
          e.state = 0;
          break;
        }
        contact = 0;
        if (!frozen) e.t -= dt;
        if (e.t <= 0) {
          const take = Math.min(THIEF.steal, w.heat);
          w.heat -= take;
          e.v = take;
          e.state = 2;
          // off to the side of the pass, away from Wick
          const sx = e.x - h.x !== 0 ? Math.sign(e.x - h.x) : sim.rng.chance(0.5) ? 1 : -1;
          const sy = sim.rng.range(-0.45, 0.45);
          const l = Math.hypot(sx, sy);
          e.ax = sx / l;
          e.ay = sy / l;
          sim.emit({ t: 'm', k: 'steal', x: e.x, y: e.y, a: take, b: 0, c: 0, s: '' });
        }
      } else {
        moveToward(e, e.x + e.ax * 80, e.y + e.ay * 80, e.speed * THIEF.flee, dt);
        contact = 0;
        if (Math.hypot(w.x - e.x, w.y - e.y) > THIEF.escape) {
          // gone into the trees with the fire
          st.stolen += e.v;
          e.xp = 0;
          e.dead = true;
          sim.emit({ t: 'm', k: 'thiefGone', x: e.x, y: e.y, a: e.v, b: 0, c: 0, s: '' });
          return 0;
        }
      }
      break;
    }

    case 'caller': {
      // keeps its distance and calls hail down where Wick stands: the cold stays on the ground
      if (e.state === 1) {
        hold(e, dt);
        e.t2 -= dt;
        if (e.t2 <= 0) e.state = 0;
      } else if (d > CALLER.far) moveToward(e, h.x, h.y, e.speed, dt);
      else if (d < CALLER.near) moveToward(e, e.x - dx, e.y - dy, e.speed * 0.85, dt);
      else {
        const side = e.seed > 0.5 ? 1 : -1;
        moveToward(e, e.x - dy * side, e.y + dx * side, e.speed * 0.4, dt);
      }
      if (dx !== 0) e.face = dx > 0 ? 1 : -1;
      if (!frozen) e.t -= dt;
      if (e.t <= 0 && d < CALLER.far + 90 && !frozen) {
        e.t = CALLER.every + sim.rng.range(-0.4, 0.6);
        e.state = 1;
        e.t2 = 0.7;
        callHail(sim, st, e, h.x + h.vx * 0.3, h.y + h.vy * 0.3);
      }
      break;
    }

    default:
      moveToward(e, h.x, h.y, e.speed, dt);
      break;
  }
  return contact;
}

function callHail(sim: Sim, st: RimeState, e: Enemy, x: number, y: number): void {
  sim.addHazard({ shape: 'circle', x, y, r: CALLER.r, warn: CALLER.warn, dmg: CALLER.dmg, kind: HZ.hail, x2: e.x, y2: e.y });
  st.patches.push({ id: sim.id(), x, y, r: CALLER.r, t: -CALLER.warn, dur: CALLER.patch });
  sim.emit({ t: 'm', k: 'hailCall', x: e.x, y: e.y, a: 0, b: 0, c: 0, s: '' });
}

export function onEnemyDeath(sim: Sim, e: Enemy): void {
  switch (e.kind) {
    case 'thief':
      if (e.state === 2 && e.v > 0) {
        // caught with the fire still on it: all of it comes back, and a lump besides
        sim.dropGem(e.x, e.y, e.v, PICK_COAL);
        for (let i = 0; i < THIEF.lump; i++) sim.dropGem(e.x, e.y, WAIN.coal, PICK_COAL);
        sim.emit({ t: 'm', k: 'thiefDrop', x: e.x, y: e.y, a: e.v, b: 0, c: 0, s: '' });
      }
      break;
    default:
      // a rare heart ember from ordinary foes
      if (!e.elite && !e.boss && sim.hero.hp < sim.hero.maxHp * 0.75 && sim.rng.chance(0.02)) sim.dropGem(e.x, e.y, 0, 1);
      break;
  }
}

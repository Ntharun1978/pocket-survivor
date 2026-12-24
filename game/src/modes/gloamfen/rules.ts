import { ACTIVE_POOL, ARENA_R, PASSIVE_IDS, STARTERS } from '../../sim/data';
import { hold, moveToward } from '../../sim/enemies';
import { registerRules, type ModeRuntime } from '../../sim/mode';
import type { Sim } from '../../sim/sim';
import type { Enemy, Gem } from '../../sim/types';
import { updateBoss } from './boss';
import { Director } from './director';
import { LAMP_HEAL, LAMP_REACH, lampLayout } from './world';

/**
 * Mode 1 - the Gloamfen: a round clearing held against timed waves until
 * Noctua comes down at ten minutes. This file is the v1.0.0 game, moved here
 * unchanged; tests/baseline.test.ts replays v1.0.0 traces against it.
 */
export const GLOAMFEN = 'gloamfen';

/** Crystals beyond this radius drift back inside the clearing. */
const GEM_SHORE = ARENA_R - 46;

function moveHero(sim: Sim, mx: number, my: number, ml: number, dt: number): void {
  const h = sim.hero;
  h.vx = mx * h.speed;
  h.vy = my * h.speed;
  h.x += h.vx * dt;
  h.y += h.vy * dt;
  const hd = Math.hypot(h.x, h.y);
  const lim = ARENA_R - 24;
  if (hd > lim) {
    h.x *= lim / hd;
    h.y *= lim / hd;
  }
  if (h.moving) {
    if (Math.abs(mx) > 0.15) h.face = mx > 0 ? 1 : -1;
    h.aimX = mx / (ml > 1 ? 1 : ml || 1);
    h.aimY = my / (ml > 1 ? 1 : ml || 1);
  }
  // old lamps catch from Wick's lantern as he passes
  for (const l of sim.lamps) {
    if (l.lit) continue;
    const lx = l.x - h.x;
    const ly = l.y - h.y;
    if (lx * lx + ly * ly < LAMP_REACH * LAMP_REACH) {
      l.lit = true;
      sim.stats.lamps++;
      sim.heal(LAMP_HEAL);
      sim.emit({ t: 'lamp', x: l.x, y: l.y, n: sim.stats.lamps, total: sim.lamps.length });
      if (sim.stats.lamps === sim.lamps.length) {
        sim.heal(h.maxHp);
        sim.emit({ t: 'announce', text: 'Every lamp burns', sub: 'The fen remembers its light', tone: 'good' });
      }
    }
  }
}

function behave(sim: Sim, e: Enemy, dt: number, dx: number, dy: number, d: number, frozen: boolean): number {
  const h = sim.hero;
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
          return 0;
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
        // a harder level shortens its rests, never the slam's warning
        e.t -= dt * sim.diff.tempo;
        e.ax -= dt * sim.diff.tempo;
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
  // a Thornback in mid-charge is not shouldered aside by the crowd
  e.nosep = e.kind === 'boar' && e.state === 2;
  return contactDmg;
}

function onEnemyDeath(sim: Sim, e: Enemy): void {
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

/** Crystals that fall in the black water wash back to where Wick can reach them. */
function gemDrift(_sim: Sim, g: Gem, dt: number): void {
  const gd2 = g.x * g.x + g.y * g.y;
  if (gd2 > GEM_SHORE * GEM_SHORE) {
    const gd = Math.sqrt(gd2);
    const wash = Math.min(160, 40 + (gd - GEM_SHORE) * 2.2) * dt;
    g.x -= (g.x / gd) * wash;
    g.y -= (g.y / gd) * wash;
  }
}

/** The automated player keeps off the rim of the clearing. */
function botScore(_sim: Sim, px: number, py: number): number {
  const rim = Math.hypot(px, py);
  return rim > ARENA_R - 200 ? -((rim - (ARENA_R - 200)) / 200) * 30 : 0;
}

registerRules({
  id: GLOAMFEN,
  actives: ACTIVE_POOL,
  starters: STARTERS,
  passives: PASSIVE_IDS,
  init(sim: Sim): ModeRuntime {
    const pacer = new Director(sim);
    sim.lamps = lampLayout();
    return {
      pacer,
      moveHero,
      behave,
      onEnemyDeath,
      gemDrift,
      botScore,
      summary: (s) => ({ lamps: s.stats.lamps, lampTotal: s.lamps.length }),
    };
  },
});

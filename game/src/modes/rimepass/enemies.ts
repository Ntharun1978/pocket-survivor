// How the Rime behaves. Each kind has its own way of moving and its own target:
// nothing here simply walks at the hero.
import { hold, moveToward } from '../../sim/enemies';
import { HERO_R, type Sim } from '../../sim/sim';
import type { Enemy } from '../../sim/types';
import { bossBehave, bossDeath } from './bosses';
import { BERG, CALLER, COIL, FLAKE, HZ, ICE, MAW, PICK_COAL, POT, QUENCH, RIMELING, ROAD, roadX, SKATER, SNOW, STAG, THIEF, WAIN, WING } from './data';
import { rs, type RimeState } from './state';
import { addBlock, mev, warmAt } from './terrain';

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
      const pack = e.u >= 0 ? st.packs[e.u] : undefined;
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
        let tx = h.x + h.vx * 0.3;
        let ty = h.y + h.vy * 0.3;
        const wx = h.x - st.wain.x;
        const wy = h.y - st.wain.y;
        const wd = Math.hypot(wx, wy);
        if (wd > st.wain.ring + 60) {
          // Wick is out in the cold: the hail falls on his way back to the fire
          const k = Math.max(0, st.wain.ring - CALLER.r * 0.5) / wd;
          tx = st.wain.x + wx * k;
          ty = st.wain.y + wy * k;
        }
        callHail(sim, st, e, tx, ty);
      }
      break;
    }

    case 'bergback': {
      // Rimeplate: it only comes off in the warmth, and grows back in the cold
      if (warmAt(st, e.x, e.y)) e.v = Math.min(BERG.melt, e.v + dt);
      else e.v = Math.max(0, e.v - (dt * BERG.melt) / BERG.regrow);
      if (e.u === 0 && e.v >= BERG.melt) {
        e.u = 1;
        mev(sim, 'plateMelt', e.x, e.y);
      } else if (e.u === 1 && e.v <= 0) {
        e.u = 0;
        mev(sim, 'plateGrow', e.x, e.y);
      }
      e.armor = e.u ? 1 : BERG.plate;
      if (e.state === 1) {
        hold(e, dt);
        if (!frozen) e.t2 -= dt;
        if (e.t2 <= 0) e.state = 0;
      } else {
        const snow = Math.abs(e.x - roadX(-e.y)) > ROAD.half ? SNOW.heavy : 1;
        moveToward(e, h.x, h.y, e.speed * snow, dt);
        if (!frozen) e.t -= dt;
        if (e.t <= 0 && d < BERG.near) {
          // the stomp: a band of broken ground around it. Stand close, or stand clear
          e.t = BERG.stompEvery;
          e.state = 1;
          e.t2 = BERG.stompWarn + 0.25;
          sim.addHazard({ shape: 'ring', x: e.x, y: e.y, r: BERG.stompR, ringW: BERG.stompW, warn: BERG.stompWarn, dmg: BERG.stompDmg, kind: HZ.stomp });
          mev(sim, 'bergStomp', e.x, e.y);
        }
      }
      break;
    }

    case 'skater': {
      // 0 closes in, 1 shows its line, 2 skates it (leaving black ice), 3 catches its breath
      if (e.state === 0) {
        if (d > 300) moveToward(e, h.x, h.y, e.speed, dt);
        else {
          const side = e.seed > 0.5 ? 1 : -1;
          moveToward(e, e.x - dy * side, e.y + dx * side, e.speed * 0.5, dt);
          if (!frozen) e.t -= dt;
          if (e.t <= 0) {
            const tx = h.x + h.vx * 0.4 - e.x;
            const ty = h.y + h.vy * 0.4 - e.y;
            const tl = Math.hypot(tx, ty) || 1;
            e.ax = tx / tl;
            e.ay = ty / tl;
            e.v = tl + SKATER.pass;
            e.state = 1;
            e.t2 = SKATER.line;
            mev(sim, 'skLine', e.x, e.y, e.x + e.ax * e.v, e.y + e.ay * e.v, SKATER.line);
          }
        }
      } else if (e.state === 1) {
        hold(e, dt);
        if (!frozen) e.t2 -= dt;
        if (e.t2 <= 0) {
          e.state = 2;
          e.u = 0;
          mev(sim, 'skPass', e.x, e.y);
        }
      } else if (e.state === 2) {
        e.nosep = true;
        const sp = frozen ? 0 : e.speed * SKATER.speedMul;
        moveToward(e, e.x + e.ax * 100, e.y + e.ay * 100, sp, dt);
        e.v -= sp * dt;
        e.u += sp * dt;
        if (e.u >= SKATER.dropEvery) {
          e.u = 0;
          if (st.ice.length < 90) st.ice.push({ id: sim.id(), x: e.x, y: e.y, r: ICE.trailR, t: 0, dur: ICE.trail, melt: 0 });
        }
        if (e.v <= 0) {
          e.state = 3;
          e.t2 = SKATER.rest;
        }
      } else {
        hold(e, dt);
        if (!frozen) e.t2 -= dt;
        if (e.t2 <= 0) {
          e.state = 0;
          e.t = 0.5 + sim.rng.next();
        }
      }
      break;
    }

    case 'maw': {
      // 2 groggy from the thaw, 0 gathering itself, 1 in the air toward a marked spot
      if (e.state === 2) {
        hold(e, dt);
        contact = 0;
        e.t -= dt;
        if (e.t <= 0) {
          e.state = 0;
          e.t = 0.5;
        }
      } else if (e.state === 0) {
        hold(e, dt);
        if (!frozen) e.t -= dt;
        if (e.t <= 0 && d < 700) {
          const hop = Math.min(d, MAW.hop);
          e.ax = e.x + (dx / d) * hop;
          e.ay = e.y + (dy / d) * hop;
          e.v = hop / MAW.hopWarn;
          e.state = 1;
          e.t2 = MAW.hopWarn;
          sim.addHazard({ shape: 'circle', x: e.ax, y: e.ay, r: MAW.hopR, warn: MAW.hopWarn, dmg: MAW.hopDmg, kind: HZ.bite });
          mev(sim, 'mawHop', e.x, e.y);
        }
      } else {
        e.nosep = true;
        contact = 0;
        if (Math.hypot(e.ax - e.x, e.ay - e.y) > 3) moveToward(e, e.ax, e.ay, e.v, dt);
        if (!frozen) e.t2 -= dt;
        if (e.t2 <= 0) {
          e.state = 0;
          e.t = MAW.hopEvery;
        }
      }
      break;
    }

    case 'flake': {
      // never fights: it hangs back and shields the others (the threads are spun in terrain.ts)
      contact = 0;
      if (d < FLAKE.near) moveToward(e, e.x - dx, e.y - dy, e.speed, dt);
      else if (d > FLAKE.far) moveToward(e, h.x, h.y, e.speed, dt);
      else {
        const side = e.seed > 0.5 ? 1 : -1;
        moveToward(e, e.x - dy * side, e.y + dx * side, e.speed * 0.5, dt);
      }
      break;
    }

    case 'wing': {
      // 0 circles, 1 marks its lane, 2 dives along it. The dive is the only thing that hurts
      contact = 0;
      if (e.state === 0) {
        const side = e.seed > 0.5 ? 1 : -1;
        // it comes in over the fire, so that its dive throws Wick out of the warmth
        const wx = st.wain.x - h.x;
        const wy = st.wain.y - h.y;
        const wd = Math.hypot(wx, wy);
        const a = (wd > 24 ? Math.atan2(wy, wx) : Math.atan2(-dy, -dx)) + side * 0.4;
        moveToward(e, h.x + Math.cos(a) * WING.orbit, h.y + Math.sin(a) * WING.orbit, e.speed, dt);
        if (!frozen) e.t -= dt;
        const placed = wd <= 24 || (-dx * wx - dy * wy) / (d * wd || 1) > 0.6;
        if (e.t <= 0 && d < 340 && (placed || e.t < -1.6)) {
          e.ax = dx / d;
          e.ay = dy / d;
          e.state = 1;
          e.t2 = WING.warn;
          sim.addHazard({ shape: 'line', x: e.x, y: e.y, x2: e.x + e.ax * WING.len, y2: e.y + e.ay * WING.len, r: WING.half, warn: WING.warn, dmg: 0, kind: HZ.swoop });
          mev(sim, 'wingMark', e.x, e.y);
        }
      } else if (e.state === 1) {
        hold(e, dt);
        if (!frozen) e.t2 -= dt;
        if (e.t2 <= 0) {
          e.state = 2;
          e.t2 = WING.dive;
          e.v = 0;
          mev(sim, 'wingDive', e.x, e.y);
        }
      } else {
        e.nosep = true;
        moveToward(e, e.x + e.ax * 100, e.y + e.ay * 100, WING.len / WING.dive, dt);
        if (e.v === 0 && !frozen && d < e.r + HERO_R + WING.half * 0.5) {
          e.v = 1;
          if (sim.hurtHero(WING.dmg, e.x, e.y, 'wing')) {
            // its wake throws Wick along the lane
            st.pushX += e.ax * WING.shove;
            st.pushY += e.ay * WING.shove;
            mev(sim, 'wingHit', h.x, h.y);
          }
        }
        if (!frozen) e.t2 -= dt;
        if (e.t2 <= 0) {
          e.state = 0;
          e.t = sim.rng.range(WING.circle[0], WING.circle[1]);
        }
      }
      break;
    }

    case 'quencher': {
      // 0 walks, 1 inhales (pulls Wick, drinks the fire, can be staggered), 2 breathes, 3 staggered
      const w = st.wain;
      if (e.state === 0) {
        moveToward(e, h.x, h.y, e.speed, dt);
        if (!frozen) e.t -= dt;
        if (e.t <= 0 && d < 360) {
          e.state = 1;
          e.t2 = QUENCH.inhale;
          e.u = e.hp;
          mev(sim, 'inhale', e.x, e.y, e.id);
        }
      } else if (e.state === 1) {
        hold(e, dt);
        if (!frozen) {
          st.dragX -= (dx / d) * QUENCH.pull;
          st.dragY -= (dy / d) * QUENCH.pull;
          if (Math.hypot(w.x - e.x, w.y - e.y) < QUENCH.drainR) w.heat = Math.max(0, w.heat - QUENCH.drain * dt);
          e.t2 -= dt;
        }
        if (e.u - e.hp >= QUENCH.stagger) {
          // enough hurt while its mouth is open and it chokes on the breath
          e.state = 3;
          e.t2 = QUENCH.staggerT;
          e.armor = QUENCH.staggerMul;
          sim.stats.extra.staggers = (sim.stats.extra.staggers ?? 0) + 1;
          mev(sim, 'stagger', e.x, e.y);
        } else if (e.t2 <= 0) {
          e.state = 2;
          e.t2 = QUENCH.warn + 0.4;
          e.ax = dx / d;
          e.ay = dy / d;
          sim.addHazard({
            shape: 'line',
            x: e.x + e.ax * e.r,
            y: e.y + e.ay * e.r,
            x2: e.x + e.ax * QUENCH.len,
            y2: e.y + e.ay * QUENCH.len,
            r: QUENCH.half,
            warn: QUENCH.warn,
            dmg: QUENCH.dmg,
            kind: HZ.breath,
          });
          mev(sim, 'breathWarn', e.x, e.y);
        }
      } else if (e.state === 2) {
        hold(e, dt);
        if (!frozen) e.t2 -= dt;
        if (e.t2 <= 0) {
          e.state = 0;
          e.t = QUENCH.rest / sim.diff.tempo;
        }
      } else {
        hold(e, dt);
        contact = 0;
        e.t2 -= dt;
        if (e.t2 <= 0) {
          e.armor = 1;
          e.state = 0;
          e.t = 1;
        }
      }
      break;
    }

    case 'stag': {
      // 0 stalks, 1 marks a charge, 2 charges (pillars of ice rise behind it), 3 rests
      if (e.state === 0) {
        if (d > 260) moveToward(e, h.x, h.y, e.speed, dt);
        else {
          const side = e.seed > 0.5 ? 1 : -1;
          moveToward(e, e.x - dy * side, e.y + dx * side, e.speed * 0.6, dt);
        }
        if (!frozen) e.t -= dt;
        if (e.t <= 0 && d < 430) {
          e.beat = 0;
          stagMark(sim, e);
        }
      } else if (e.state === 1) {
        hold(e, dt);
        if (!frozen) e.t2 -= dt;
        if (e.t2 <= 0) {
          e.state = 2;
          e.t2 = STAG.dash;
          e.u = 0;
          e.v = 0;
          mev(sim, 'stagCharge', e.x, e.y);
        }
      } else if (e.state === 2) {
        e.nosep = true;
        contact = 0;
        // the charge ends where its mark ends on every difficulty level
        const sp = frozen ? 0 : STAG.len / STAG.dash / e.pace;
        moveToward(e, e.x + e.ax * 100, e.y + e.ay * 100, sp, dt);
        const cx = roadX(-e.y);
        e.x = Math.max(cx - ROAD.corridor, Math.min(cx + ROAD.corridor, e.x));
        if (e.v === 0 && !frozen && d < e.r + HERO_R + 2) {
          e.v = 1;
          sim.hurtHero(STAG.dmg, e.x, e.y, 'stag');
        }
        e.u += sp * dt;
        if (e.u >= STAG.pillarEvery) {
          e.u = 0;
          addBlock(sim, st, e.x - e.ax * 34, e.y - e.ay * 34, STAG.pillarR, STAG.pillarT, 'pillar');
        }
        if (!frozen) e.t2 -= dt;
        if (e.t2 <= 0) {
          e.beat++;
          if (e.beat < STAG.charges) stagMark(sim, e);
          else {
            e.state = 3;
            e.t2 = STAG.rest / sim.diff.tempo;
          }
        }
      } else {
        hold(e, dt);
        if (!frozen) e.t2 -= dt;
        if (e.t2 <= 0) {
          e.state = 0;
          e.t = 1.5;
        }
      }
      break;
    }

    case 'coilseg':
      // a length of the Winter Coil: the head moves it
      e.nosep = true;
      if (!st.coil || st.coil.under || sim.time - st.coil.touchAt < COIL.touchEvery) return 0;
      // the wall bruises once, then Wick has time to step away from it
      if (d < e.r + HERO_R + 1) st.coil.touchAt = sim.time;
      return e.dmg;

    case 'coilegg': {
      hold(e, dt);
      contact = 0;
      e.nosep = true;
      if (warmAt(st, e.x, e.y)) {
        // warmth spoils it
        e.xp = 0;
        e.dead = true;
        mev(sim, 'eggThaw', e.x, e.y);
        return 0;
      }
      if (!frozen) e.t -= dt;
      if (e.t <= 0) {
        e.xp = 0;
        e.dead = true;
        mev(sim, 'eggHatch', e.x, e.y);
        for (let k = 0; k < COIL.eggBrood; k++) {
          const a = (k / COIL.eggBrood) * Math.PI * 2;
          const o = sim.spawnEnemy('rimeling', e.x + Math.cos(a) * 16, e.y + Math.sin(a) * 16, sim.director.hpMul());
          o.state = 1;
          o.u = -1;
        }
        return 0;
      }
      break;
    }

    case 'tarnmother':
    case 'auldcairn':
    case 'vhaldrim':
      return bossBehave(sim, st, e, dt);

    default:
      moveToward(e, h.x, h.y, e.speed, dt);
      break;
  }
  return contact;
}

function stagMark(sim: Sim, e: Enemy): void {
  const h = sim.hero;
  const tx = h.x + h.vx * 0.25 - e.x;
  const ty = h.y + h.vy * 0.25 - e.y;
  const tl = Math.hypot(tx, ty) || 1;
  e.ax = tx / tl;
  e.ay = ty / tl;
  e.state = 1;
  e.t2 = STAG.warn;
  sim.addHazard({ shape: 'line', x: e.x, y: e.y, x2: e.x + e.ax * STAG.len, y2: e.y + e.ay * STAG.len, r: STAG.half, warn: STAG.warn, dmg: 0, kind: HZ.charge });
  mev(sim, 'stagMark', e.x, e.y);
}

function pile(sim: Sim, x: number, y: number): void {
  for (let k = 0; k < 3; k++) sim.dropGem(x + (k - 1) * 14, y, WAIN.coal, PICK_COAL);
  sim.dropGem(x, y + 12, 0, 1);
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
    case 'quencher':
    case 'stag':
      pile(sim, e.x, e.y);
      break;
    case 'tarnmother':
    case 'auldcairn':
    case 'vhaldrim':
      bossDeath(sim, rs(sim), e);
      break;
    case 'coilegg':
    case 'coilseg':
      break;
    default: {
      // a kill beside a tier-five Coalpot may leave a coal
      const pot = sim.skill('coalpot');
      if (pot && POT.coal[pot.tier - 1] > 0) {
        for (const p of rs(sim).pots) {
          if (Math.hypot(e.x - p.x, e.y - p.y) < p.r + e.r && sim.rng.chance(POT.coal[pot.tier - 1])) {
            sim.dropGem(e.x, e.y, POT.coalHeat, PICK_COAL);
            break;
          }
        }
      }
      if (!e.elite && !e.boss && sim.hero.hp < sim.hero.maxHp * 0.75 && sim.rng.chance(0.03)) sim.dropGem(e.x, e.y, 0, 1);
      break;
    }
  }
}

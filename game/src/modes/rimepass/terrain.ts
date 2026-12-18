// What the pass itself does: warmth, black ice, wind, things that block the
// way, buried Driftmaws, Hushflake threads, open water, the sky-braziers, and
// the two events (Whiteout, Avalanche).
import { HERO_R, distToSegment, type Sim } from '../../sim/sim';
import type { Enemy, Hazard } from '../../sim/types';
import { COIL, EVENTS, FLAKE, HZ, ICE, MAW, QUENCH, RIME_ENEMIES, ROAD, roadX, STAG, WIND, CAIRN, TARN } from './data';
import type { Block, RimeState } from './state';

export function warmAt(st: RimeState, x: number, y: number): boolean {
  for (const z of st.zones) {
    const dx = x - z.x;
    const dy = y - z.y;
    if (dx * dx + dy * dy <= z.r * z.r) return true;
  }
  return false;
}

export function mev(sim: Sim, k: string, x: number, y: number, a = 0, b = 0, c = 0, s = ''): void {
  sim.emit({ t: 'm', k, x, y, a, b, c, s });
}

/** Will this danger mark land during the step being simulated? (Asked from `late`, which runs just before marks land.) */
function firing(z: Hazard, dt: number): boolean {
  return z.t + dt >= z.warn;
}

function inside(z: Hazard, x: number, y: number, pad: number): boolean {
  if (z.shape === 'circle') return Math.hypot(x - z.x, y - z.y) < z.r + pad;
  if (z.shape === 'ring') return Math.abs(Math.hypot(x - z.x, y - z.y) - z.r) < z.ringW * 0.5 + pad;
  return distToSegment(x, y, z.x, z.y, z.x2, z.y2) < z.r + pad;
}

export function onIce(st: RimeState, x: number, y: number): boolean {
  for (const i of st.ice) {
    if (i.y - y > 100 || y - i.y > 100) continue;
    const dx = x - i.x;
    const dy = y - i.y;
    if (dx * dx + dy * dy < i.r * i.r) return true;
  }
  return false;
}

export function inHole(st: RimeState, x: number, y: number): boolean {
  for (const o of st.holes) if (Math.hypot(x - o.x, y - o.y) < o.r - 6) return true;
  return false;
}

export function addBlock(sim: Sim, st: RimeState, x: number, y: number, r: number, dur: number, kind: string): Block | null {
  // never on top of Wick or the wain: a wall may close a path, not a trap
  if (Math.hypot(x - sim.hero.x, y - sim.hero.y) < r + HERO_R + 14) return null;
  if (Math.hypot(x - st.wain.x, y - st.wain.y) < r + 40) return null;
  const b: Block = { id: sim.id(), x, y, r, t: 0, dur, kind, melt: 0 };
  st.blocks.push(b);
  mev(sim, 'block', x, y, r, 0, 0, kind);
  return b;
}

/** Pushes Wick out of whatever stands in his way, and keeps him on the summit during the last fight. */
export function collide(sim: Sim, st: RimeState): void {
  const h = sim.hero;
  for (const b of st.blocks) {
    const dx = h.x - b.x;
    const dy = h.y - b.y;
    const min = b.r + HERO_R - 3;
    if (dx > min || dx < -min || dy > min || dy < -min) continue;
    const d = Math.hypot(dx, dy);
    if (d < min && d > 0.01) {
      h.x = b.x + (dx / d) * min;
      h.y = b.y + (dy / d) * min;
    }
  }
  const c = st.coil;
  if (c && st.fight === 'coil') {
    if (!c.under) {
      // the Coil's body is a wall that moves
      for (const e of sim.enemies) {
        if (e.dead || (e.kind !== 'coilseg' && e.kind !== 'vhaldrim')) continue;
        const dx = h.x - e.x;
        const dy = h.y - e.y;
        const min = e.r + HERO_R - 8;
        const d = Math.hypot(dx, dy);
        if (d < min && d > 0.01) {
          h.x = e.x + (dx / d) * min;
          h.y = e.y + (dy / d) * min;
        }
      }
    }
    const dx = h.x - c.cx;
    const dy = h.y - c.cy;
    const d = Math.hypot(dx, dy);
    const lim = COIL.r + 70;
    if (d > lim) {
      h.x = c.cx + (dx / d) * lim;
      h.y = c.cy + (dy / d) * lim;
    }
  }
}

export function rebuildZones(sim: Sim, st: RimeState): void {
  const w = st.wain;
  const z = st.zones;
  z.length = 0;
  st.ringX = w.x;
  st.ringY = w.y;
  if (st.stealT > 0) {
    const thief = sim.enemyById(st.stealId);
    if (thief) {
      st.ringX = thief.x;
      st.ringY = thief.y;
    } else st.stealT = 0;
  }
  z.push({ x: st.ringX, y: st.ringY, r: w.ring });
  for (const p of st.pots) z.push({ x: p.x, y: p.y, r: p.r });
  for (const b of st.braziers) if (b.lit > 0) z.push({ x: b.x, y: b.y, r: COIL.brazierWarm });
}

export function startWhiteout(sim: Sim, st: RimeState): void {
  st.whiteWarn = EVENTS.whiteout.warn;
  sim.emit({ t: 'announce', text: 'Whiteout', sub: 'The ring shrinks and the cold bites harder. Stay close to the fire', tone: 'elite' });
  mev(sim, 'whiteWarn', sim.hero.x, sim.hero.y);
}

export function startAvalanche(sim: Sim, st: RimeState): void {
  const A = EVENTS.avalanche;
  st.avalT = 0;
  st.avalN = 0;
  // five places across the pass; one stays clear, the others fall in a shuffled order
  const slots = [-2, -1, 0, 1, 2];
  sim.rng.shuffle(slots);
  st.avalLanes = slots.slice(0, A.lanes);
  sim.emit({ t: 'announce', text: 'Avalanche', sub: 'The slope is coming down. Stand clear of the marked lanes', tone: 'elite' });
  mev(sim, 'avalWarn', sim.hero.x, sim.hero.y);
}

export function addWind(sim: Sim, st: RimeState, y: number, dir: number, half: number = WIND.half): void {
  st.winds.push({ id: sim.id(), y, dir, t: 0, half });
  mev(sim, 'windWarn', sim.hero.x, y, dir, half);
}

function wakeMaw(sim: Sim, x: number, y: number, groggy: boolean): Enemy {
  const e = sim.spawnEnemy('maw', x, y, sim.director.hpMul());
  e.state = groggy ? 2 : 0;
  e.t = groggy ? 1.2 : 0.7;
  return e;
}

export function terrainLate(sim: Sim, st: RimeState, dt: number): void {
  const h = sim.hero;
  const w = st.wain;

  // ---- black ice: sheets melt in warmth, trails fade on their own
  for (let i = st.ice.length - 1; i >= 0; i--) {
    const c = st.ice[i];
    if (c.y - h.y > 900 || h.y - c.y > 900) continue;
    const warm = warmAt(st, c.x, c.y);
    c.t += dt * (warm ? 3 : 1);
    if (warm) c.melt += dt;
    if (c.t >= c.dur || c.melt >= ICE.melt) {
      mev(sim, 'iceMelt', c.x, c.y, c.r);
      st.ice[i] = st.ice[st.ice.length - 1];
      st.ice.pop();
    }
  }

  // ---- wind
  if (st.fight === '' && w.u >= WIND.from && w.u < WIND.to) {
    st.windT -= dt;
    if (st.windT <= 0) {
      st.windT = sim.rng.range(WIND.every[0], WIND.every[1]);
      addWind(sim, st, h.y + sim.rng.range(-150, 50), sim.rng.chance(0.5) ? 1 : -1);
    }
  }
  for (let i = st.winds.length - 1; i >= 0; i--) {
    const g = st.winds[i];
    const before = g.t;
    g.t += dt;
    if (before < WIND.warn && g.t >= WIND.warn) mev(sim, 'windBlow', h.x, g.y, g.dir, g.half);
    if (g.t >= WIND.warn) {
      if (Math.abs(h.y - g.y) < g.half) st.dragX += g.dir * WIND.push * st.mods.wind;
      for (const e of sim.enemies) {
        if (e.dead || Math.abs(e.y - g.y) > g.half) continue;
        const mass = RIME_ENEMIES[e.kind]?.mass ?? 9;
        if (mass < 2) e.x += g.dir * WIND.push * 0.55 * dt;
      }
    }
    if (g.t >= WIND.warn + WIND.blow) st.winds.splice(i, 1);
  }

  // ---- pillars, boulders
  for (let i = st.blocks.length - 1; i >= 0; i--) {
    const b = st.blocks[i];
    b.t += dt;
    if (b.kind === 'pillar' && warmAt(st, b.x, b.y)) b.melt += dt;
    if (b.t >= b.dur || b.melt >= STAG.melt) {
      mev(sim, 'blockEnd', b.x, b.y, b.r, b.melt >= STAG.melt ? 1 : 0, 0, b.kind);
      st.blocks.splice(i, 1);
    }
  }

  // ---- Driftmaws under the road
  while (st.mawNext < MAW.to && w.u + 700 > st.mawNext) {
    const u = st.mawNext;
    st.mawNext += MAW.every;
    if (u < MAW.from) {
      st.mawNext = MAW.from;
      continue;
    }
    const f = (((u * 0.618) % 1) + 1) % 1;
    st.maws.push({ id: sim.id(), x: roadX(u) + (f - 0.5) * 90, y: -u, wake: 0, bite: 0 });
  }
  for (let i = st.maws.length - 1; i >= 0; i--) {
    const m = st.maws[i];
    if (m.bite > 0) {
      m.bite -= dt;
      if (m.bite <= 0) {
        wakeMaw(sim, m.x, m.y, false);
        st.maws.splice(i, 1);
      }
    } else if (warmAt(st, m.x, m.y)) {
      if (m.wake === 0) mev(sim, 'mawSteam', m.x, m.y);
      m.wake += dt;
      if (m.wake >= MAW.wake) {
        wakeMaw(sim, m.x, m.y, true);
        mev(sim, 'mawWake', m.x, m.y);
        st.maws.splice(i, 1);
      }
    } else if (Math.hypot(h.x - m.x, h.y - m.y) < MAW.trigger) {
      m.bite = MAW.biteWarn;
      sim.addHazard({ shape: 'circle', x: m.x, y: m.y, r: MAW.biteR, warn: MAW.biteWarn, dmg: MAW.biteDmg, kind: HZ.bite });
      mev(sim, 'mawBite', m.x, m.y);
    }
  }

  // ---- Hushflake threads
  st.threadT -= dt;
  if (st.threadT <= 0) {
    st.threadT = FLAKE.every;
    st.threads.length = 0;
    st.shielded.clear();
    for (const f of sim.enemies) {
      if (f.dead || f.kind !== 'flake' || warmAt(st, f.x, f.y)) continue;
      const near = sim
        .query(f.x, f.y, FLAKE.reach, [])
        .filter((o) => o !== f && o.kind !== 'flake' && !o.boss && o.owner === 0 && o.kind !== 'coilegg')
        .sort((a, b) => (a.x - f.x) ** 2 + (a.y - f.y) ** 2 - ((b.x - f.x) ** 2 + (b.y - f.y) ** 2));
      let n = 0;
      for (const o of near) {
        if (n >= FLAKE.links) break;
        if (warmAt(st, o.x, o.y)) continue;
        n++;
        st.shielded.add(o.id);
        st.threads.push({ ax: f.x, ay: f.y - 8, bx: o.x, by: o.y - o.r });
      }
    }
  }

  // ---- open water refreezes
  for (let i = st.holes.length - 1; i >= 0; i--) {
    const o = st.holes[i];
    o.t += dt;
    if (o.t >= o.dur) {
      mev(sim, 'holeEnd', o.x, o.y, o.r);
      st.holes.splice(i, 1);
    }
  }

  // ---- sky-braziers
  if (st.summit) {
    for (const b of st.braziers) {
      if (b.lit > 0) {
        b.lit -= dt;
        if (b.lit <= 0) {
          b.lit = 0;
          mev(sim, 'brazierOut', b.x, b.y);
        }
      } else if (Math.hypot(h.x - b.x, h.y - b.y) < 50) {
        b.stand += dt;
        if (b.stand >= COIL.brazierLight) {
          b.stand = 0;
          b.lit = COIL.brazierT;
          w.heat = Math.max(0, w.heat - COIL.brazierCost);
          sim.stats.extra.braziers = (sim.stats.extra.braziers ?? 0) + 1;
          mev(sim, 'brazier', b.x, b.y);
        }
      } else b.stand = 0;
    }
  }

  // ---- damage on its way
  for (let i = st.delayed.length - 1; i >= 0; i--) {
    const d = st.delayed[i];
    d.t -= dt;
    if (d.t > 0) continue;
    st.delayed.splice(i, 1);
    mev(sim, d.k, d.x, d.y, d.r);
    for (const e of sim.query(d.x, d.y, d.r, []).slice()) sim.damage(e, d.dmg, d.src, true);
  }

  // ---- Whiteout
  if (st.whiteWarn > 0) {
    st.whiteWarn -= dt;
    if (st.whiteWarn <= 0) {
      st.white = EVENTS.whiteout.dur;
      mev(sim, 'whiteout', h.x, h.y, 1);
    }
  } else if (st.white > 0) {
    st.white -= dt;
    if (st.white <= 0) {
      st.white = 0;
      mev(sim, 'whiteout', h.x, h.y, 0);
      sim.emit({ t: 'announce', text: 'The storm passes', sub: '', tone: 'good' });
    }
  }
  if (st.chokeT > 0) st.chokeT -= dt;
  if (st.holdT > 0) st.holdT -= dt;
  if (st.stealT > 0) {
    st.stealT -= dt;
    if (st.stealT <= 0) mev(sim, 'fireBack', w.x, w.y);
  }

  // ---- Avalanche
  if (st.avalT >= 0) {
    const A = EVENTS.avalanche;
    st.avalT += dt;
    while (st.avalN < st.avalLanes.length && st.avalT >= A.rumble + st.avalN * A.gap) {
      const x = roadX(-h.y) + st.avalLanes[st.avalN] * ((ROAD.corridor * 2) / 5);
      sim.addHazard({ shape: 'line', x, y: h.y - 620, x2: x, y2: h.y + 460, r: A.half, warn: A.warn, dmg: A.dmg, hurtsEnemies: A.foes, kind: HZ.avalanche });
      mev(sim, 'avalLane', x, h.y);
      st.avalN++;
    }
    if (st.avalN >= st.avalLanes.length && st.avalT > A.rumble + st.avalLanes.length * A.gap + A.warn + 0.5) st.avalT = -1;
  }

  // ---- what a danger mark does besides hurting, in the step it lands
  for (const z of sim.hazards) {
    if (z.kind < HZ.hail || !firing(z, dt)) continue;
    const hit = inside(z, h.x, h.y, HERO_R * 0.6) && h.iframes <= 0;
    switch (z.kind) {
      case HZ.avalanche:
        if (hit) st.pushY += EVENTS.avalanche.shove;
        break;
      case HZ.breath:
        if (hit) st.rime = Math.min(100, st.rime + QUENCH.rime);
        if (inside(z, w.x, w.y, 20)) {
          st.chokeT = QUENCH.ringT;
          mev(sim, 'choke', w.x, w.y);
        }
        break;
      case HZ.boulder:
        addBlock(sim, st, z.x, z.y, CAIRN.blockR, CAIRN.blockT, 'boulder');
        break;
      case HZ.breach:
        st.holes.push({ id: sim.id(), x: z.x, y: z.y, r: TARN.holeR, t: 0, dur: TARN.holeT });
        mev(sim, 'hole', z.x, z.y, TARN.holeR);
        break;
      case HZ.quench:
        for (const b of st.braziers) {
          if (b.lit > 0 && Math.hypot(b.x - z.x, b.y - z.y) < 50) {
            b.lit = 0;
            mev(sim, 'brazierOut', b.x, b.y, 1);
          }
        }
        break;
    }
  }
}

// Mode 2 - the Rimepass: Wick walks the Emberwain up a frozen pass. The wain
// only moves while he stands in its ring of warmth; outside it the Rime takes
// him. Everything else in the mode leans on that one rule.
import { distToSegment, HERO_R, type Sim } from '../../sim/sim';
import { registerRules, type ModeRuntime } from '../../sim/mode';
import type { Card, Enemy, Gem } from '../../sim/types';
import { CACHE, COIL, EVENTS, FLAKE, GIFT, GIFTS, ICE, LEASH, PICK_COAL, QUENCH, RIME, RIME_ACTIVES, RIME_BOONS, RIME_DIFFICULTY, RIME_PASSIVE_POOL, RIME_STARTERS, RIMEPASS, ROAD, roadX, SNOW, STAG, TARN, WAIN } from './data';
import { behave, onEnemyDeath } from './enemies';
import { giftCards, Journey } from './journey';
import './skills';
import { heat } from './skills';
import { newState, rs, type RimeState } from './state';
import { collide, inHole, onIce, rebuildZones, terrainLate, warmAt } from './terrain';

/** Damage sources that count as fire: they leave a foe heated for Thermal Shock. */
const FIRE = new Set(['emberleash', 'flask', 'flashfire', 'coalpot', 'thawburst', 'wain', 'brazier']);

function moveHero(sim: Sim, mx: number, my: number, ml: number, dt: number): void {
  const st = rs(sim);
  const h = sim.hero;
  const w = st.wain;
  let sp = h.speed;
  st.onRoad = Math.abs(h.x - roadX(-h.y)) <= ROAD.half;
  if (!st.onRoad) sp *= 1 - (1 - SNOW.hero) * st.mods.snow;
  if (st.rime >= RIME.numb) sp *= 1 - RIME.slowNumb;
  else if (st.rime >= RIME.chilled) sp *= 1 - RIME.slowChilled;
  if (st.holes.length > 0 && inHole(st, h.x, h.y)) sp *= TARN.holeSlow;
  st.onIce = st.ice.length > 0 && onIce(st, h.x, h.y);
  if (st.onIce) {
    // black ice: his feet follow the stick slowly
    const k = Math.min(1, ICE.grip * st.mods.grip * dt);
    h.vx += (mx * sp - h.vx) * k;
    h.vy += (my * sp - h.vy) * k;
  } else {
    h.vx = mx * sp;
    h.vy = my * sp;
  }
  // shoves die away; pulls last only as long as whatever is pulling
  h.x += (h.vx + st.pushX + st.dragX) * dt;
  h.y += (h.vy + st.pushY + st.dragY) * dt;
  const decay = Math.max(0, 1 - 4.5 * dt);
  st.pushX *= decay;
  st.pushY *= decay;
  st.dragX = 0;
  st.dragY = 0;

  // the storm closes the pass behind and ahead of the fire
  const lo = -(w.u + ROAD.ahead);
  const hi = Math.min(260, -(w.u - ROAD.behind));
  if (h.y < lo) h.y = lo;
  else if (h.y > hi) h.y = hi;
  // rock and pines close the sides
  const cx = roadX(-h.y);
  const lim = ROAD.corridor - 26;
  if (h.x < cx - lim) h.x = cx - lim;
  else if (h.x > cx + lim) h.x = cx + lim;
  // the wain shoulders Wick aside
  const dx = h.x - w.x;
  const dy = h.y - w.y;
  const d = Math.hypot(dx, dy);
  const min = WAIN.r + HERO_R - 4;
  if (d < min) {
    const k = d > 0.01 ? min / d : 0;
    if (k === 0) h.y += min;
    else {
      h.x = w.x + dx * k;
      h.y = w.y + dy * k;
    }
  }
  collide(sim, st);
  if (h.moving) {
    if (Math.abs(mx) > 0.15) h.face = mx > 0 ? 1 : -1;
    h.aimX = mx / (ml > 1 ? 1 : ml || 1);
    h.aimY = my / (ml > 1 ? 1 : ml || 1);
  }
}

function feed(sim: Sim, st: RimeState, amount: number): void {
  const w = st.wain;
  w.heat = Math.min(100, w.heat + amount);
  w.fed = 0;
  st.coal += amount;
  st.lowWarned = w.heat < 20;
  sim.emit({ t: 'm', k: 'feed', x: w.x, y: w.y, a: amount, b: w.heat, c: 0, s: '' });
}

function late(sim: Sim, dt: number): void {
  const st = rs(sim);
  const h = sim.hero;
  const w = st.wain;
  const m = st.mods;

  // ---- the ring
  w.ringMul = (st.white > 0 ? EVENTS.whiteout.ring : 1) * (st.chokeT > 0 ? QUENCH.ringMul : 1);
  w.ring = (WAIN.ringBase + WAIN.ringPerHeat * w.heat) * m.ring * w.ringMul;
  rebuildZones(sim, st);
  const hd = Math.hypot(h.x - w.x, h.y - w.y);
  const inRing = hd <= w.ring;

  // ---- the wain walks while Wick is in the ring and the road is open
  const atLimit = w.u >= st.limit - 0.01;
  const top = w.u >= ROAD.total;
  const want = inRing && !atLimit && !top;
  w.halt = want ? '' : !inRing ? 'far' : top ? 'end' : st.stationOpen ? 'station' : 'gate';
  if (want !== w.moving) {
    // a moment's grace either way, so stepping over the edge does not make it stutter
    w.sw += dt;
    if (w.sw >= (want ? 0.25 : 0.12)) {
      w.moving = want;
      w.sw = 0;
      sim.emit({ t: 'm', k: want ? 'wainGo' : 'wainStop', x: w.x, y: w.y, a: 0, b: 0, c: 0, s: w.halt });
    }
  } else w.sw = 0;
  if (w.moving) {
    const speed = WAIN.speed * m.speed * (w.heat <= 0 ? WAIN.coldSpeed : 1);
    w.u = Math.min(w.u + speed * dt, st.limit, ROAD.total);
    w.x = roadX(w.u);
    w.y = -w.u;
    const before = Math.floor((w.walk * WAIN.stride) / Math.PI);
    w.walk += dt * m.speed * (w.heat <= 0 ? WAIN.coldSpeed : 1);
    // an iron foot comes down
    if (Math.floor((w.walk * WAIN.stride) / Math.PI) !== before) sim.emit({ t: 'm', k: 'wainStep', x: w.x, y: w.y, a: 0, b: 0, c: 0, s: '' });
    w.heat = Math.max(0, w.heat - WAIN.burn * m.burn * dt);
    if (w.heat < 20 && !st.lowWarned) {
      st.lowWarned = true;
      sim.emit({ t: 'announce', text: 'The fire is low', sub: 'Look for coal beside the road', tone: 'wave' });
      sim.emit({ t: 'm', k: 'fireLow', x: w.x, y: w.y, a: 0, b: 0, c: 0, s: '' });
    }
  }
  w.fed += dt;
  if (w.heat < st.heatMin) st.heatMin = w.heat;

  // ---- Rime: it builds outside the warmth and melts inside it
  // (on a first climb the cold is slower to bite, while the ring is being learned)
  const soft = sim.tutorial && sim.time < RIME.learn ? 0.5 : 1;
  let cold = 0;
  for (let i = st.patches.length - 1; i >= 0; i--) {
    const p = st.patches[i];
    p.t += dt;
    if (p.t >= p.dur) {
      st.patches[i] = st.patches[st.patches.length - 1];
      st.patches.pop();
      continue;
    }
    if (p.t >= 0 && Math.hypot(h.x - p.x, h.y - p.y) < p.r) cold += 15;
  }
  if (st.holes.length > 0 && inHole(st, h.x, h.y)) cold += TARN.holeRime;
  const gain = RIME.gain * m.rimeGain * (st.white > 0 ? EVENTS.whiteout.rime : 1);
  const warm = warmAt(st, h.x, h.y);
  if (warm !== st.warm) {
    st.warm = warm;
    if (warm) sim.emit({ t: 'm', k: 'warm', x: h.x, y: h.y, a: st.rime, b: 0, c: 0, s: '' });
  }
  if (warm) st.graceT = m.grace;
  else if (st.graceT > 0) st.graceT -= dt;
  if (st.holdT > 0) st.rime = 0;
  else if (cold > 0) st.rime += cold * m.rimeGain * dt + (warm ? 0 : gain * dt);
  else if (warm) st.rime -= RIME.thaw * m.thaw * dt;
  else if (st.graceT <= 0) st.rime += gain * soft * dt;
  st.rime = Math.max(0, Math.min(100, st.rime));
  const stage = st.rime >= 100 ? 3 : st.rime >= RIME.numb ? 2 : st.rime >= RIME.chilled ? 1 : 0;
  if (stage !== st.rimeStage) {
    if (stage > st.rimeStage) sim.emit({ t: 'm', k: 'rime', x: h.x, y: h.y, a: stage, b: 0, c: 0, s: '' });
    st.rimeStage = stage;
  }
  if (stage === 3 && sim.resumeGrace <= 0) {
    // frostbite: it does not wait for a blow to land
    const d = RIME.bite * soft * dt;
    h.hp -= d;
    sim.stats.damageTaken += d;
    sim.stats.takenBy.frostbite = (sim.stats.takenBy.frostbite ?? 0) + d;
    st.biteT -= dt;
    if (st.biteT <= 0) {
      st.biteT = 0.5;
      h.hurtT = 0.2;
      sim.emit({ t: 'm', k: 'bite', x: h.x, y: h.y, a: 0, b: 0, c: 0, s: '' });
    }
  }
  if (inRing && (w.heat > 0 || m.kettle > 0)) sim.heal(((w.heat > 0 ? WAIN.mend : 0) + m.kettle) * dt);

  // ---- coal on its way to the firebox
  for (let i = st.sparks.length - 1; i >= 0; i--) {
    const s = st.sparks[i];
    s.t += dt;
    if (s.t >= s.dur) {
      feed(sim, st, s.heat);
      st.sparks.splice(i, 1);
    }
  }

  // ---- caches beside the road
  for (const c of st.caches) {
    if (c.open || Math.abs(c.u - w.u) > 900) continue;
    if (!c.ice) {
      if (Math.hypot(h.x - c.x, h.y - c.y) < 34) {
        c.open = true;
        for (let k = 0; k < CACHE.lumps; k++) sim.dropGem(c.x, c.y - 6, WAIN.coal, PICK_COAL);
        sim.emit({ t: 'm', k: 'cache', x: c.x, y: c.y, a: 0, b: 0, c: 0, s: '' });
      }
    } else if (warmAt(st, c.x, c.y)) {
      c.thaw += dt;
      if (c.thaw >= CACHE.thaw) {
        c.open = true;
        st.thawed++;
        st.iceOpened++;
        for (let k = 0; k < CACHE.crystals; k++) sim.dropGem(c.x + sim.rng.range(-16, 16), c.y + sim.rng.range(-12, 12), 2 + st.leg);
        if (st.iceOpened % 2 === 0) sim.dropGem(c.x, c.y, 0, 1);
        sim.emit({ t: 'm', k: 'thawed', x: c.x, y: c.y, a: 0, b: 0, c: 0, s: '' });
      }
    }
  }

  terrainLate(sim, st, dt);

  // ---- gifts that act on their own
  if (m.trample > 0 && w.moving) {
    for (const e of sim.query(w.x, w.y, WAIN.r + 6, []).slice()) {
      if (e.poolCd > 0) continue;
      e.poolCd = 0.25;
      heat(e);
      sim.knock(e, w.x, w.y, 120);
      sim.damage(e, m.trample * 0.25 * h.dmgMul, 'wain');
    }
  }
  if (m.whistle) {
    st.whistleT -= dt;
    if (st.whistleT <= 0) {
      const list = sim.query(w.x, w.y, w.ring, []).slice();
      if (list.length === 0) st.whistleT = 0.5;
      else {
        st.whistleT = GIFT.whistleEvery;
        sim.emit({ t: 'm', k: 'whistle', x: w.x, y: w.y, a: w.ring, b: 0, c: 0, s: '' });
        for (const e of list) {
          sim.knock(e, w.x, w.y, GIFT.whistleKnock);
          e.stunT = Math.max(e.stunT, GIFT.whistleStun);
        }
      }
    }
  }
  if (m.lanterns) {
    st.lanternT -= dt;
    if (st.lanternT <= 0) {
      const list = sim.query(w.x, w.y, w.ring, []);
      if (list.length === 0) st.lanternT = 0.3;
      else {
        st.lanternT = GIFT.lanternEvery;
        for (let k = 0; k < 2 && list.length > 0; k++) {
          const e = list[sim.rng.int(list.length)];
          if (e.dead) continue;
          sim.emit({ t: 'm', k: 'ember', x: w.x + (k ? 16 : -16), y: w.y - 40, a: e.x, b: e.y - e.r, c: 0, s: '' });
          heat(e);
          sim.damage(e, GIFT.lanternDmg * h.dmgMul, 'wain');
        }
      }
    }
  }
}

function onPickup(sim: Sim, g: Gem): void {
  if (g.kind !== PICK_COAL) return;
  const st = rs(sim);
  const h = sim.hero;
  // Wick throws it to the fire
  const d = Math.hypot(st.wain.x - h.x, st.wain.y - h.y);
  st.sparks.push({ x: h.x, y: h.y - 20, t: 0, dur: Math.min(0.9, 0.3 + d / 900), heat: g.value + st.mods.coalBonus });
  sim.emit({ t: 'm', k: 'coal', x: h.x, y: h.y, a: g.value, b: 0, c: 0, s: '' });
}

function damageMod(sim: Sim, e: Enemy, amount: number, src: string): number {
  if (FIRE.has(src)) heat(e);
  // the pick goes through plate and cold stone as if they were not there
  if (src === 'rimepick' && e.armor >= 0.2 && e.armor < 1) amount /= e.armor;
  // fire softens plate, stone and lake ice: a heated foe has lost half its armour
  else if (e.heatT > 0 && e.armor > 0 && e.armor < 1) amount *= (1 + e.armor) / (2 * e.armor);
  if (rs(sim).shielded.has(e.id)) amount *= FLAKE.shield;
  return amount;
}

function recompute(sim: Sim): void {
  const st = rs(sim);
  const p = (id: string) => sim.passive(id);
  const has = (id: string) => st.gifts.includes(id);
  const m = st.mods;
  m.ring = (1 + 0.08 * p('banked')) * (has('gift_grate') ? GIFT.grate : 1);
  m.burn = Math.max(0.3, 1 - 0.06 * p('banked')) * (has('gift_scuttle') ? GIFT.scuttleBurn : 1);
  m.coalBonus = has('gift_scuttle') ? GIFT.scuttleCoal : 0;
  m.rimeGain = Math.max(0.25, 1 - 0.12 * p('wool'));
  m.snow = Math.max(0, 1 - 0.2 * p('hobnail'));
  m.grip = 1 + 0.25 * p('hobnail');
  m.wind = Math.max(0.2, 1 - 0.15 * p('hobnail'));
  m.speed = has('gift_runners') ? GIFT.runners : 1;
  m.trample = has('gift_runners') ? GIFT.trample : 0;
  m.whistle = has('gift_whistle');
  m.thaw = has('gift_stones') ? GIFT.stonesThaw : 1;
  m.grace = has('gift_stones') ? GIFT.stonesGrace : 0;
  m.lanterns = has('gift_lanterns');
  m.kettle = has('gift_kettle') ? GIFT.kettle : 0;
}

function applyCard(sim: Sim, card: Card): boolean {
  const st = rs(sim);
  if (card.kind === 'gift') {
    if (!st.gifts.includes(card.id)) st.gifts.push(card.id);
    st.stationOpen = false;
    // a rest by the fire
    sim.heal(GIFT.rest);
    recompute(sim);
    sim.emit({ t: 'm', k: 'gift', x: st.wain.x, y: st.wain.y, a: 0, b: 0, c: 0, s: card.id });
    return true;
  }
  if (card.kind === 'boon' && card.id === 'stoke') {
    feed(sim, st, 25);
    return true;
  }
  return false;
}

/** The automated player: stay in the ring, fetch coal when the fire wants it, keep off cold ground. */
function botScore(sim: Sim, px: number, py: number): number {
  const st = rs(sim);
  const h = sim.hero;
  const w = st.wain;
  let score = 0;
  const d = Math.hypot(px - w.x, py - w.y);
  // an errand outside the ring is worth it while Rime is low
  let errand = false;
  if (w.heat < 78 && st.rime < 45) {
    // with the fire nearly out, coal is worth a long walk
    const far = w.heat < 12 ? 700 : 380;
    let best = Infinity;
    let bx = 0;
    let by = 0;
    for (const c of st.caches) {
      if (c.open || c.ice) continue;
      const cd = Math.hypot(c.x - h.x, c.y - h.y);
      if (cd < far && cd < best && Math.abs(c.u - w.u) < far - 50) {
        best = cd;
        bx = c.x;
        by = c.y;
      }
    }
    for (const g of sim.gems) {
      if (g.kind !== PICK_COAL) continue;
      const gd = Math.hypot(g.x - h.x, g.y - h.y);
      if (gd < 420 && gd < best) {
        best = gd;
        bx = g.x;
        by = g.y;
      }
    }
    if (best < Infinity) {
      errand = true;
      score += (best - Math.hypot(bx - px, by - py)) * 0.55;
    }
  }
  const thaw = sim.skill('thawburst');
  const k = st.coil;
  // how far this spot is from the comfortable middle of the nearest warmth
  let out = Infinity;
  for (const z of st.zones) out = Math.min(out, Math.max(0, Math.hypot(px - z.x, py - z.y) - z.r * 0.72));
  if (k && k.still > 0) {
    // Stillwinter: nothing matters but shelter
    score -= out * 1.2;
    errand = true;
  } else if (st.fight === 'coil' && w.heat >= COIL.brazierCost && st.rime < 55) {
    // light the nearest dark brazier
    let best = Infinity;
    let cur = Infinity;
    for (const b of st.braziers) {
      if (b.lit > 0) continue;
      const bd = Math.hypot(b.x - px, b.y - py);
      if (bd < best) {
        best = bd;
        cur = Math.hypot(b.x - h.x, b.y - h.y);
      }
    }
    if (best < Infinity) {
      errand = true;
      score += (cur - best) * 0.5;
    }
  }
  for (const o of st.holes) if (Math.hypot(px - o.x, py - o.y) < o.r + 8) score -= 30;
  if (k && k.beam > 0 && sim.boss) {
    // the frost breath: be behind where it starts, or beyond its reach
    const bx = px - sim.boss.x;
    const by = py - sim.boss.y;
    const bd = Math.hypot(bx, by);
    let da = (Math.atan2(by, bx) - k.beamA) * k.beamDir;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    const margin = 46 / Math.max(60, bd);
    if (bd < COIL.breathLen + 30 && da > -margin && da < k.beamLeft + margin) score -= 70 + 60 * (1 - Math.max(0, da) / (k.beamLeft + margin));
  }
  // pillars and boulders are walls: do not plan a step into one
  for (const b of st.blocks) if (Math.hypot(px - b.x, py - b.y) < b.r + 16) score -= 45;
  // the Whitestag owns its lane from the mark until the charge is over
  for (const e of sim.enemies) {
    if (e.kind !== 'stag' || e.dead || (e.state !== 1 && e.state !== 2)) continue;
    const half = STAG.half + 30;
    const sd = distToSegment(px, py, e.x, e.y, e.x + e.ax * STAG.len, e.y + e.ay * STAG.len);
    if (sd < half) score -= 80 + 70 * (1 - sd / half);
  }
  if (!errand && thaw && thaw.t >= 40 && thaw.t < 85 && st.rime < 38 && h.hp > h.maxHp * 0.6 && (st.fight === 'tarn' || st.fight === 'cairn') && sim.nearest(h.x, h.y, 240)) {
    // Thawburst wants a moment in the cold: stand just outside the ring until it is charged
    const rd = Math.hypot(px - st.ringX, py - st.ringY);
    score -= Math.abs(rd - (w.ring + 26)) * 0.3;
  } else if (!errand) {
    if (out > 0) score -= out * (0.25 + st.rime * 0.012);
    // a pot is warm, but the road is only climbed from inside the wain's own ring
    if (!st.fight) score -= Math.max(0, d - w.ring * 0.9) * (w.heat < 12 ? 0.3 : 0.1);
    // a little ahead of the wain is the best place to meet what comes down the road
    score -= Math.abs(px - w.x) * 0.01 + Math.max(0, py - w.y - 20) * 0.03;
  } else if (st.rime > 30) score -= Math.max(0, d - w.ring) * 0.004 * st.rime;
  if (d < WAIN.r + 22) score -= 12;
  // never brush against an elite or a gatekeeper
  for (const e of sim.enemies) {
    if ((!e.elite && !e.boss) || e.dead) continue;
    const ed = Math.hypot(px - e.x, py - e.y);
    if (ed < e.r + 54) score -= 30 + (e.r + 54 - ed) * 1.2;
  }
  if (st.fight === 'tarn' && sim.boss && !errand) {
    // she comes up under whoever stands on the ice: meet her there, not from the shore
    const ld = Math.hypot(px - roadX(TARN.at + TARN.ahead), py + TARN.at + TARN.ahead);
    score -= Math.max(0, ld - (TARN.r - 80)) * 0.09;
  }
  // the pick has to be carried to a gatekeeper while it can be hurt
  const big = sim.boss;
  if (big && big.armor >= 1 && (sim.skill('rimepick')?.tier ?? 0) >= 3 && h.hp > h.maxHp * 0.45) {
    const bd = Math.hypot(px - big.x, py - big.y);
    score -= Math.max(0, bd - (big.r + 62)) * 0.12;
  }
  const leash = sim.skill('emberleash');
  if (leash && big && !errand && Math.hypot(big.x - w.x, big.y - w.y) < LEASH.len[leash.tier] + 40) {
    // the chain burns what stands between Wick and the fire: put the gatekeeper there
    score -= Math.min(140, distToSegment(big.x, big.y, px, py, w.x, w.y)) * 0.1;
  }
  if (!errand && sim.skill('emberleash') && d > 40) {
    // walk around the hearth so the chain sweeps the ring
    const ox = h.x - w.x;
    const oy = h.y - w.y;
    score += ((ox * (py - h.y) - oy * (px - h.x)) / (Math.hypot(ox, oy) || 1)) * 0.22;
  }
  const pick = sim.skill('rimepick');
  if (pick && pick.cd < 0.3) {
    // the pick is short: close the last few steps to the nearest foe
    let best: Enemy | null = null;
    let bd = 170;
    for (const e of sim.enemies) {
      if (e.dead) continue;
      const ed = Math.hypot(e.x - h.x, e.y - h.y) - e.r;
      if (ed < bd) {
        bd = ed;
        best = e;
      }
    }
    if (best) {
      const sl = Math.hypot(px - h.x, py - h.y);
      if (sl > 1 && bd > 56) score += (((px - h.x) * (best.x - h.x) + (py - h.y) * (best.y - h.y)) / (sl * (bd + best.r || 1))) * 10;
    }
  }
  for (const p of st.patches) {
    const pd = Math.hypot(px - p.x, py - p.y);
    if (pd < p.r + 10) score -= p.t < 0 ? 10 : 26;
  }
  return score;
}

registerRules({
  id: RIMEPASS,
  actives: RIME_ACTIVES,
  starters: RIME_STARTERS,
  passives: RIME_PASSIVE_POOL,
  boons: RIME_BOONS,
  difficulty: RIME_DIFFICULTY,
  init(sim: Sim): ModeRuntime {
    const st = newState(sim);
    sim.ms = st;
    sim.hero.x = st.wain.x + 6;
    sim.hero.y = st.wain.y + 62;
    sim.hero.aimX = 0;
    sim.hero.aimY = -1;
    sim.gridX = sim.hero.x;
    sim.gridY = sim.hero.y;
    if (sim.perks.includes('kindled_start')) {
      // the reward for lighting the Skyhearth: a hot firebox and one gift from the first step
      st.wain.heat = 90;
      const g = sim.rng.pick(GIFTS.filter((x) => x.id !== 'gift_whistle'));
      st.gifts.push(g.id);
    }
    const rt: ModeRuntime = {
      pacer: new Journey(sim),
      moveHero,
      behave,
      onEnemyDeath,
      late,
      recompute,
      damageMod,
      onPickup,
      applyCard,
      botScore,
      summary: (s) => {
        const x = rs(s);
        return {
          height: Math.round(x.wain.u),
          heatMin: Math.round(x.heatMin),
          coal: Math.round(x.coal),
          stolen: Math.round(x.stolen),
          thawed: x.thawed,
          gifts: x.gifts.length,
          stations: x.stationsDone,
          fights: x.fightDone,
        };
      },
    };
    return rt;
  },
});

export { giftCards };

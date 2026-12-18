// The Rimepass's own powers. They are registered with the shared skill loop
// by id; the Gloamfen never offers them.
import { distToSegment, type Sim } from '../../sim/sim';
import { registerSkill } from '../../sim/skills';
import type { Enemy, OwnedSkill } from '../../sim/types';
import { LEASH, PICK, POT, THAW } from './data';
import { rs, type Chain } from './state';
import { mev } from './terrain';

const tmp: Enemy[] = [];
const idx = (s: OwnedSkill) => (s.evolved ? 5 : s.tier - 1);

/** Marks a foe as heated by fire (Thermal Shock looks for this). */
export function heat(e: Enemy): void {
  e.heatT = 2;
}

function along(sim: Sim, c: Chain, halfW: number, out: Enemy[]): Enemy[] {
  const mx = (c.x1 + c.x2) / 2;
  const my = (c.y1 + c.y2) / 2;
  const list = sim.query(mx, my, Math.hypot(c.x2 - c.x1, c.y2 - c.y1) / 2 + halfW, tmp);
  out.length = 0;
  for (const e of list) if (distToSegment(e.x, e.y, c.x1, c.y1, c.x2, c.y2) < halfW + e.r) out.push(e);
  return out;
}

// ------------------------------------------------------------------ Emberleash

const hits: Enemy[] = [];

/**
 * A chain of fire between two anchors: Wick and the wain. It has no target of
 * its own. Where it burns is decided by where Wick stands, so the whole ring
 * can be swept by walking around the hearth.
 */
function updateLeash(sim: Sim, s: OwnedSkill, dt: number): void {
  const st = rs(sim);
  const h = sim.hero;
  const w = st.wain;
  const i = idx(s);
  const len = LEASH.len[i];
  const chains = st.chains;
  chains.length = 0;
  const d = Math.hypot(h.x - w.x, h.y - w.y);
  if (d <= len) chains.push({ x1: h.x, y1: h.y, x2: w.x, y2: w.y, main: true });
  // Web of Embers: a chain to every live Coalpot as well
  if (st.pots.length > 0 && sim.skill('coalpot')) {
    for (const p of st.pots) {
      if (Math.hypot(h.x - p.x, h.y - p.y) > len) continue;
      chains.push({ x1: h.x, y1: h.y, x2: p.x, y2: p.y, main: false });
      if (!st.webbed) {
        st.webbed = true;
        sim.stats.extra.web = 1;
        sim.emit({ t: 'announce', text: 'Web of Embers', sub: 'The Emberleash reaches your Coalpots too', tone: 'good' });
        mev(sim, 'web', p.x, p.y);
      }
    }
  }
  // the Sunwheel: spokes turning around the hearth
  const spokes = LEASH.spokes[i];
  if (spokes > 0) {
    s.a += LEASH.spin * dt;
    for (let k = 0; k < spokes; k++) {
      const a = s.a + (k / spokes) * Math.PI * 2;
      chains.push({ x1: w.x, y1: w.y, x2: w.x + Math.cos(a) * len * 0.78, y2: w.y + Math.sin(a) * len * 0.78, main: false });
    }
  }

  // whatever the chain touches is burned, and again if it stays on it
  const dmg = LEASH.hit[i] * h.dmgMul;
  for (const c of chains) {
    const clen = Math.hypot(c.x2 - c.x1, c.y2 - c.y1) || 1;
    const nx = -(c.y2 - c.y1) / clen;
    const ny = (c.x2 - c.x1) / clen;
    for (const e of along(sim, c, LEASH.halfW[i], hits).slice()) {
      if (e.mothCd > 0) continue;
      e.mothCd = LEASH.hitCd;
      if (LEASH.burn[i] > 0) {
        e.burnT = LEASH.burn[i];
        e.burnDps = LEASH.burnDps;
        e.burnSrc = 'emberleash';
      }
      const side = (e.x - c.x1) * nx + (e.y - c.y1) * ny >= 0 ? 1 : -1;
      sim.knock(e, e.x - nx * side, e.y - ny * side, LEASH.knock);
      sim.damage(e, dmg, 'emberleash');
    }
  }

  // flares
  const every = LEASH.flareEvery[i];
  if (every > 0) {
    s.cd -= dt;
    if (s.cd <= 0 && chains.length > 0 && st.flares.length === 0) {
      // hold the flare until something is close enough to be worth it
      if (sim.query(w.x, w.y, len + 40, tmp).length === 0) s.cd = 0.25;
      else {
        s.cd = every * h.cdMul;
        s.beat++;
        h.castT = 0.3;
        for (let k = 0; k < chains.length; k++) st.flares.push({ chain: k, p: 0, hit: [] });
        sim.emit({ t: 'm', k: 'flare', x: h.x, y: h.y, a: chains.length, b: 0, c: 0, s: '' });
      }
    }
  }
  const fl = st.flares;
  for (let k = fl.length - 1; k >= 0; k--) {
    const f = fl[k];
    const c = chains[f.chain];
    if (!c) {
      fl.splice(k, 1);
      continue;
    }
    const clen = Math.hypot(c.x2 - c.x1, c.y2 - c.y1) || 1;
    const p0 = f.p;
    f.p = Math.min(1, f.p + (LEASH.flareSpeed * dt) / clen);
    const seg: Chain = {
      x1: c.x1 + (c.x2 - c.x1) * p0,
      y1: c.y1 + (c.y2 - c.y1) * p0,
      x2: c.x1 + (c.x2 - c.x1) * f.p,
      y2: c.y1 + (c.y2 - c.y1) * f.p,
      main: c.main,
    };
    for (const e of along(sim, seg, LEASH.flareR, hits).slice()) {
      if (f.hit.indexOf(e.id) >= 0) continue;
      f.hit.push(e.id);
      // shoved away from the chain, to whichever side it stands on
      const nx = -(c.y2 - c.y1) / clen;
      const ny = (c.x2 - c.x1) / clen;
      const side = (e.x - c.x1) * nx + (e.y - c.y1) * ny >= 0 ? 1 : -1;
      sim.knock(e, e.x - nx * side, e.y - ny * side, LEASH.flareKnock);
      heat(e);
      sim.damage(e, LEASH.flareDmg[i] * h.dmgMul, 'emberleash', true);
    }
    if (f.p >= 1) {
      const wall = LEASH.wall[i];
      if (wall > 0) {
        const n = Math.max(1, Math.round(clen / 38));
        for (let j = 0; j < n; j++) {
          const q = (j + 0.5) / n;
          sim.pools.push({
            id: sim.id(),
            kind: 'firewall',
            x: c.x1 + (c.x2 - c.x1) * q,
            y: c.y1 + (c.y2 - c.y1) * q,
            r: 24,
            t: 0,
            dur: wall,
            dps: LEASH.wallDps * h.dmgMul,
            slow: 0,
            tick: 0.05 + 0.03 * (j % 4),
            src: 'emberleash',
          });
        }
        sim.emit({ t: 'm', k: 'wall', x: c.x1, y: c.y1, a: c.x2, b: c.y2, c: wall, s: '' });
      }
      fl.splice(k, 1);
    }
  }
}

// -------------------------------------------------------------------- Rimepick

/**
 * A melee swing at the nearest foe that leans the way Wick walks.
 * It ignores every kind of armour (the mode's damageMod lets 'rimepick' through).
 */
function updatePick(sim: Sim, s: OwnedSkill, dt: number): void {
  s.cd -= dt;
  if (s.cd > 0) return;
  const h = sim.hero;
  const i = s.tier - 1;
  const reach = PICK.reach[i] * h.areaMul;
  // nothing near: keep the pick on the shoulder
  if (sim.query(h.x, h.y, reach + 50, tmp).length === 0) {
    s.cd = 0.12;
    return;
  }
  // The swing goes for the nearest foe, and leans the way Wick is walking:
  // of two foes in reach, the one he walks at is the one that gets the pick.
  const al = Math.hypot(h.aimX, h.aimY) || 1;
  let ax = h.aimX / al;
  let ay = h.aimY / al;
  let bestScore = -Infinity;
  let tx = 0;
  let ty = 0;
  for (const e of sim.query(h.x, h.y, reach + 10, tmp)) {
    const ex = e.x - h.x;
    const ey = e.y - h.y;
    const ed = Math.hypot(ex, ey) || 1;
    const sc = -ed + ((ex * ax + ey * ay) / ed) * PICK.lean;
    if (sc > bestScore) {
      bestScore = sc;
      tx = ex / ed;
      ty = ey / ed;
    }
  }
  if (bestScore > -Infinity) {
    ax = tx;
    ay = ty;
  } else {
    // nothing in reach yet: wait for it rather than swing at air
    s.cd = 0.08;
    return;
  }
  s.cd = PICK.cd[i] * h.cdMul;
  s.beat++;
  h.castT = 0.25;
  const half = PICK.half[i];
  const cosHalf = Math.cos(half);
  const smash = PICK.smashEvery[i] > 0 && s.beat % PICK.smashEvery[i] === 0;
  const dmg = PICK.dmg[i] * h.dmgMul;
  const back = PICK.back[i] > 0;
  const struck: Enemy[] = [];
  for (const e of sim.query(h.x, h.y, reach, tmp)) {
    const ex = e.x - h.x;
    const ey = e.y - h.y;
    const ed = Math.hypot(ex, ey);
    // a foe standing on Wick is always in reach of the swing
    const dot = ed < 14 ? 1 : (ex * ax + ey * ay) / ed;
    if (dot >= cosHalf || (back && -dot >= cosHalf)) struck.push(e);
  }
  if (smash) {
    // the overhead blow sends a shock along the ground
    const seg: Chain = { x1: h.x, y1: h.y, x2: h.x + ax * PICK.smashLen, y2: h.y + ay * PICK.smashLen, main: false };
    for (const e of along(sim, seg, PICK.smashHalfW, hits)) if (struck.indexOf(e) < 0) struck.push(e);
  }
  sim.emit({ t: 'm', k: 'swing', x: h.x, y: h.y, a: Math.atan2(ay, ax), b: half, c: reach, s: (smash ? 'smash' : '') + (back ? 'back' : '') });
  for (const e of struck) {
    if (e.dead) continue;
    let d = smash ? dmg * PICK.smashMul : dmg;
    if (smash) e.stunT = Math.max(e.stunT, PICK.stun);
    if (e.heatT > 0) {
      // Thermal Shock: ice struck while it is still hot from the fire cracks apart
      d *= 1.6;
      e.heatT = 0;
      sim.stats.extra.shock = (sim.stats.extra.shock ?? 0) + 1;
      sim.emit({ t: 'm', k: 'shock', x: e.x, y: e.y, a: 50, b: 0, c: 0, s: '' });
      for (const o of sim.query(e.x, e.y, 50, []).slice()) if (o !== e) sim.damage(o, 20 * h.dmgMul, 'shock');
    }
    sim.knock(e, h.x, h.y, smash ? 200 : 90);
    const x = e.x;
    const y = e.y;
    sim.damage(e, d, 'rimepick', smash);
    if (e.dead && PICK.shards[i] > 0) shards(sim, x, y, PICK.shards[i], PICK.shardDmg * h.dmgMul);
  }
}

function shards(sim: Sim, x: number, y: number, n: number, dmg: number): void {
  const near = sim
    .query(x, y, PICK.shardRange, [])
    .slice()
    .sort((a, b) => (a.x - x) ** 2 + (a.y - y) ** 2 - ((b.x - x) ** 2 + (b.y - y) ** 2));
  for (let k = 0; k < n; k++) {
    const e = near[k];
    if (e) {
      sim.emit({ t: 'm', k: 'shard', x, y, a: e.x, b: e.y, c: 1, s: '' });
      sim.damage(e, dmg, 'rimepick');
    } else {
      // no one to hit: the shard still flies
      const a = sim.rng.angle();
      sim.emit({ t: 'm', k: 'shard', x, y, a: x + Math.cos(a) * 70, b: y + Math.sin(a) * 70, c: 0, s: '' });
    }
  }
}

// ------------------------------------------------------------------- Thawburst

/**
 * The cold is the fuel. Charge builds fast outside the warmth and slowly in
 * it; stepping back into warmth lets it all go as steam around Wick. Nothing
 * else in either mode pays the player for leaving safety.
 */
function updateThaw(sim: Sim, s: OwnedSkill, dt: number): void {
  const st = rs(sim);
  const h = sim.hero;
  const i = idx(s);
  const r = THAW.r[i] * h.areaMul;
  if (!st.warm) {
    s.t = Math.min(100, s.t + (THAW.cold / h.cdMul) * dt);
    s.a2 = 1;
    if (s.evolved) {
      // Geyser Heart: out in the cold, a scalding jet every second
      s.cd -= dt;
      if (s.cd <= 0) {
        const e = sim.nearest(h.x, h.y, THAW.jetRange);
        if (!e) s.cd = 0.2;
        else {
          s.cd = THAW.jetEvery * h.cdMul;
          mev(sim, 'jet', h.x, h.y - 18, e.x, e.y - e.r);
          heat(e);
          sim.damage(e, THAW.jetDmg * h.dmgMul, 'thawburst');
        }
      }
    }
    return;
  }
  s.t = Math.min(100, s.t + (THAW.warm[i] / h.cdMul) * dt);
  const back = s.a2 === 1 && s.t >= THAW.min;
  // by the fire it waits, full, until there is something to scald
  if (!back && (s.t < 100 || sim.query(h.x, h.y, r * 0.8, tmp).length === 0)) return;
  const charge = s.t / 100;
  const over = st.rime >= 40;
  const dmg = THAW.dmg[i] * charge * (over ? THAW.over : 1) * h.dmgMul;
  s.t = 0;
  s.a2 = 0;
  s.beat++;
  h.castT = 0.3;
  mev(sim, 'thaw', h.x, h.y, r, charge, i, over ? 'over' : '');
  for (const e of sim.query(h.x, h.y, r, []).slice()) {
    if (THAW.burn[i] > 0) {
      e.burnT = THAW.burn[i];
      e.burnDps = THAW.burnDps;
      e.burnSrc = 'thawburst';
    }
    sim.knock(e, h.x, h.y, 150 * charge);
    sim.damage(e, dmg, 'thawburst', charge > 0.7);
  }
  if (THAW.cloud[i] > 0) {
    sim.pools.push({ id: sim.id(), kind: 'steam', x: h.x, y: h.y, r: r * 0.85, t: 0, dur: THAW.cloud[i], dps: 3 * h.dmgMul, slow: 1, tick: 0, src: 'thawburst' });
  }
  if (THAW.hold[i] > 0) {
    st.rime = 0;
    st.holdT = THAW.hold[i];
  }
  if (s.evolved && back) {
    // three geysers along the way he came in
    const al = Math.hypot(h.aimX, h.aimY) || 1;
    for (let k = 1; k <= THAW.geysers; k++) {
      st.delayed.push({
        t: 0.12 * k,
        x: h.x - (h.aimX / al) * THAW.geyserGap * k,
        y: h.y - (h.aimY / al) * THAW.geyserGap * k,
        r: THAW.geyserR * h.areaMul,
        dmg: THAW.dmg[i] * THAW.geyserMul * (0.5 + 0.5 * charge) * h.dmgMul,
        src: 'thawburst',
        k: 'geyser',
      });
    }
  }
}

// --------------------------------------------------------------------- Coalpot

/** A pot of live coals set down where Wick stands: a second, small ring of warmth that he chooses the place of. */
function updatePot(sim: Sim, s: OwnedSkill, dt: number): void {
  const st = rs(sim);
  const h = sim.hero;
  const i = s.tier - 1;
  const burst = (x: number, y: number) => {
    if (POT.burst[i] <= 0) return;
    mev(sim, 'potBurst', x, y, POT.burstR);
    for (const e of sim.query(x, y, POT.burstR * h.areaMul, []).slice()) sim.damage(e, POT.burst[i] * h.dmgMul, 'coalpot', true);
  };
  for (let k = st.pots.length - 1; k >= 0; k--) {
    const p = st.pots[k];
    p.t += dt;
    p.tick -= dt;
    if (p.tick <= 0) {
      p.tick = 0.25;
      for (const e of sim.query(p.x, p.y, p.r, []).slice()) sim.damage(e, POT.dps[i] * 0.25 * h.dmgMul, 'coalpot');
    }
    if (p.t >= p.dur) {
      st.pots.splice(k, 1);
      mev(sim, 'potEnd', p.x, p.y, p.r);
      burst(p.x, p.y);
    }
  }
  s.cd -= dt;
  if (s.cd > 0) return;
  // not on top of another pot, and not in the middle of the Hearthring where it adds nothing
  if (st.pots.some((p) => Math.hypot(p.x - h.x, p.y - h.y) < p.r * 0.8) || Math.hypot(h.x - st.ringX, h.y - st.ringY) < st.wain.ring * 0.55) {
    s.cd = 0.2;
    return;
  }
  s.cd = POT.cd[i] * h.cdMul;
  s.beat++;
  if (st.pots.length >= POT.live[i]) {
    const old = st.pots.shift()!;
    mev(sim, 'potEnd', old.x, old.y, old.r);
    burst(old.x, old.y);
  }
  const r = POT.r[i] * h.areaMul;
  st.pots.push({ id: sim.id(), x: h.x, y: h.y, r, t: 0, dur: POT.dur[i], tick: 0.1 });
  h.castT = 0.25;
  mev(sim, 'pot', h.x, h.y, r, POT.dur[i]);
}

registerSkill('thawburst', updateThaw);
registerSkill('coalpot', updatePot);
registerSkill('emberleash', updateLeash);
registerSkill('rimepick', updatePick);

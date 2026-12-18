import { BELL, FLASK, GLAIVE, LANCE, MOTHS, STORM, WICK, WISPS } from './data';
import { distToSegment, type Sim } from './sim';
import type { Enemy, OwnedSkill, Pool, Shot } from './types';

const tmpA: Enemy[] = [];
const tmpB: Enemy[] = [];

const idx = (s: OwnedSkill) => (s.evolved ? 5 : s.tier - 1);

/** Skills a mode brings with it: how each one acts every tick. The shared library is the switch below. */
const MODE_SKILLS = new Map<string, (sim: Sim, s: OwnedSkill, dt: number) => void>();

export function registerSkill(id: string, update: (sim: Sim, s: OwnedSkill, dt: number) => void): void {
  MODE_SKILLS.set(id, update);
}

export function updateSkills(sim: Sim, dt: number): void {
  for (const s of sim.hero.skills) {
    switch (s.id) {
      case 'storm':
        s.cd -= dt;
        if (s.cd <= 0) castStorm(sim, s);
        break;
      case 'moths':
        updateMoths(sim, s, dt);
        break;
      case 'wick':
        s.cd -= dt;
        if (s.cd <= 0) castWick(sim, s);
        break;
      case 'bell':
        updateBell(sim, s, dt);
        break;
      case 'wisps':
        updateWisps(sim, s, dt);
        break;
      case 'lance':
        updateLance(sim, s, dt);
        break;
      case 'flask':
        s.cd -= dt;
        if (s.cd <= 0) castFlask(sim, s);
        break;
      case 'glaive':
        s.cd -= dt;
        if (s.cd <= 0) castGlaive(sim, s);
        break;
      default: {
        const update = MODE_SKILLS.get(s.id);
        if (update) update(sim, s, dt);
        break;
      }
    }
  }
}

// ------------------------------------------------------------------ Stormcall

function castStorm(sim: Sim, s: OwnedSkill): void {
  const h = sim.hero;
  const i = idx(s);
  const targets = sim.query(h.x, h.y, STORM.range, tmpA);
  if (targets.length === 0) {
    s.cd = 0.2; // nothing to strike: hold the cast instead of wasting it
    return;
  }
  sim.rng.shuffle(targets);
  s.beat++;
  s.cd = STORM.cd[i] * h.cdMul;
  h.castT = 0.3;
  const dmg = STORM.dmg[i] * h.dmgMul;
  const r = STORM.radius[i] * h.areaMul;
  const n = STORM.strikes[i];
  sim.emit({ t: 'cast', skill: 'storm', x: h.x, y: h.y, a: 0, n });
  for (let k = 0; k < n; k++) {
    // separate targets first; spare bolts stack on whoever is left (lone boss)
    const e = targets[k % targets.length];
    const repeat = Math.floor(k / targets.length);
    sim.strikes.push({
      delay: STORM.strikeDelay + k * 0.07 + repeat * 0.05,
      targetId: e.id,
      x: e.x,
      y: e.y,
      dmg,
      r,
      big: 0,
      chains: STORM.chains[i],
      chainMul: STORM.chainMul,
      field: false,
      charged: false,
    });
  }
  const every = STORM.clapEvery[i];
  if (every > 0 && s.beat % every === 0) {
    // Thunderclap: a quick drum-roll of bolts, a beat of silence, then the heavy one.
    sim.emit({ t: 'stormRoll' });
    const roll = STORM.clapRoll[i];
    const t0 = 0.3;
    for (let j = 0; j < roll; j++) {
      const e = targets[(n + j) % targets.length];
      sim.strikes.push({
        delay: t0 + j * 0.11,
        targetId: e.id,
        x: e.x,
        y: e.y,
        dmg: dmg * 0.7,
        r,
        big: 0,
        chains: 0,
        chainMul: 0,
        field: false,
        charged: false,
      });
    }
    // heavy bolts go for the toughest things on screen
    const byHp = targets.slice().sort((a, b) => b.hp - a.hp);
    for (let b = 0; b < STORM.clapBig[i]; b++) {
      const e = byHp[b % byHp.length];
      sim.strikes.push({
        delay: t0 + roll * 0.11 + 0.2 + b * 0.22,
        targetId: e.id,
        x: e.x,
        y: e.y,
        dmg: dmg * STORM.clapDmgMul,
        r: STORM.clapRadius * h.areaMul,
        big: 1,
        chains: STORM.chains[i],
        chainMul: STORM.chainMul,
        field: s.evolved,
        charged: false,
      });
    }
  }
}

export function updateStrikes(sim: Sim, dt: number): void {
  const ss = sim.strikes;
  if (ss.length === 0) return;
  const evolved = !!sim.skill('storm')?.evolved;
  for (let i = 0; i < ss.length; i++) {
    const st = ss[i];
    st.delay -= dt;
    const target = st.targetId ? sim.enemyById(st.targetId) : null;
    if (target) {
      st.x = target.x;
      st.y = target.y;
    }
    if (!st.charged && st.delay <= STORM.strikeDelay) {
      st.charged = true;
      sim.emit({ t: 'boltCharge', x: st.x, y: st.y, big: st.big });
    }
    if (st.delay > 0) continue;

    // --- the bolt lands: everything the player sees here is a damage event
    sim.stats.bolts++;
    sim.emit({ t: 'bolt', x: st.x, y: st.y, big: st.big, evolved, r: st.r });
    const hitList = sim.query(st.x, st.y, st.r, tmpA).slice();
    let shattered = false;
    for (const e of hitList) {
      let d = st.dmg;
      if (e.chillT > 0 || e.freezeT > 0) {
        // signature interaction: chilled foes shatter under lightning
        sim.damage(e, d * 0.5, 'shatter');
        if (!shattered) {
          shattered = true;
          sim.stats.shatters++;
          sim.emit({ t: 'shatter', x: e.x, y: e.y });
        }
      }
      if (!e.dead) sim.damage(e, d, 'storm', st.big > 0);
    }
    // arcs
    if (st.chains > 0) {
      const visited: number[] = hitList.map((e) => e.id);
      let fx = st.x;
      let fy = st.y;
      let jumped = 0;
      for (let c = 0; c < st.chains; c++) {
        const near = sim.query(fx, fy, STORM.chainRange, tmpB);
        let best: Enemy | null = null;
        let bd = Infinity;
        for (const e of near) {
          if (visited.indexOf(e.id) >= 0) continue;
          const d2 = (e.x - fx) * (e.x - fx) + (e.y - fy) * (e.y - fy);
          if (d2 < bd) {
            bd = d2;
            best = e;
          }
        }
        if (!best) break;
        visited.push(best.id);
        sim.emit({ t: 'arc', x1: fx, y1: fy, x2: best.x, y2: best.y, ground: false });
        fx = best.x;
        fy = best.y;
        sim.damage(best, st.dmg * st.chainMul, 'storm');
        jumped++;
      }
      if (jumped === 0 && target && !target.dead) {
        // nowhere to arc: the charge grounds back through the lone target
        sim.emit({ t: 'arc', x1: st.x, y1: st.y, x2: st.x, y2: st.y, ground: true });
        sim.damage(target, st.dmg * STORM.groundMul, 'storm');
      }
    }
    // signature interaction: lightning detonates burning oil
    for (const p of sim.pools) {
      if (p.kind !== 'cinder' || p.t >= p.dur) continue;
      if (Math.hypot(p.x - st.x, p.y - st.y) < st.r + p.r * 0.75) detonate(sim, p);
    }
    if (st.field) {
      sim.pools.push({
        id: sim.id(),
        kind: 'charged',
        x: st.x,
        y: st.y,
        r: 72 * sim.hero.areaMul,
        t: 0,
        dur: 2.6,
        dps: 34 * sim.hero.dmgMul,
        slow: 0,
        tick: 0,
        src: 'storm',
      });
    }
    ss[i] = ss[ss.length - 1];
    ss.pop();
    i--;
  }
}

function detonate(sim: Sim, p: Pool): void {
  const r = p.r * FLASK.flashMul;
  sim.stats.flashfires++;
  sim.emit({ t: 'flashfire', x: p.x, y: p.y, r });
  const list = sim.query(p.x, p.y, r, tmpB).slice();
  for (const e of list) {
    sim.damage(e, FLASK.flashDmg * sim.hero.dmgMul, 'flashfire', true);
    if (!e.dead) sim.knock(e, p.x, p.y, 160);
  }
  p.t = p.dur; // consumed
}

// ---------------------------------------------------------------- Ember Moths

function updateMoths(sim: Sim, s: OwnedSkill, dt: number): void {
  const h = sim.hero;
  const i = idx(s);
  const n = MOTHS.count[i];
  const outerR = MOTHS.outer[i];
  const inner = outerR > 0 ? n / 2 : n;
  s.a += MOTHS.spin[i] * dt;
  const ms = sim.moths;
  if (ms.length !== n) {
    ms.length = 0;
    for (let k = 0; k < n; k++) ms.push({ ring: k < inner ? 0 : 1, a: 0, x: h.x, y: h.y });
  }
  const dmg = MOTHS.dmg[i] * h.dmgMul;
  const hitR = MOTHS.hitR[i] * h.areaMul;
  const cd = Math.max(0.15, (MOTHS.hitCd * 2) / n);
  for (let k = 0; k < n; k++) {
    const m = ms[k];
    const ring = m.ring;
    const cnt = ring === 0 ? inner : n - inner;
    const kk = ring === 0 ? k : k - inner;
    const rad = (ring === 0 ? MOTHS.orbit[i] : outerR) * h.areaMul;
    const a = (ring === 0 ? s.a : -s.a * 0.8) + (kk / cnt) * Math.PI * 2;
    m.a = a;
    m.x = h.x + Math.cos(a) * rad;
    m.y = h.y + Math.sin(a) * rad * 0.92;
    const list = sim.query(m.x, m.y, hitR, tmpA);
    for (let j = 0; j < list.length; j++) {
      const e = list[j];
      if (e.mothCd > 0) continue;
      e.mothCd = cd;
      if (s.evolved) {
        e.burnT = MOTHS.burnT;
        e.burnDps = MOTHS.burnDps;
      }
      sim.knock(e, h.x, h.y, MOTHS.knock[i]);
      sim.damage(e, dmg, 'moths');
    }
  }
  if (s.evolved) {
    s.t += dt;
    if (s.t >= MOTHS.novaEvery * h.cdMul) {
      s.t = 0;
      const r = MOTHS.novaR * h.areaMul;
      sim.emit({ t: 'ring', x: h.x, y: h.y, r, kind: 'nova' });
      const list = sim.query(h.x, h.y, r, tmpA).slice();
      for (const e of list) {
        e.burnT = MOTHS.burnT;
        e.burnDps = MOTHS.burnDps;
        sim.knock(e, h.x, h.y, 220);
        sim.damage(e, MOTHS.novaDmg * h.dmgMul, 'moths', true);
      }
    }
  }
}

// ------------------------------------------------------------------- Wickshot

function castWick(sim: Sim, s: OwnedSkill): void {
  const h = sim.hero;
  const i = idx(s);
  const targets = sim.query(h.x, h.y, WICK.range, tmpA);
  if (targets.length === 0) {
    s.cd = 0.15;
    return;
  }
  targets.sort((a, b) => (a.x - h.x) ** 2 + (a.y - h.y) ** 2 - ((b.x - h.x) ** 2 + (b.y - h.y) ** 2));
  s.beat++;
  s.cd = WICK.cd[i] * h.cdMul;
  h.castT = 0.22;
  const first = targets[0];
  const baseA = Math.atan2(first.y - h.y, first.x - h.x);
  h.aimX = Math.cos(baseA);
  h.aimY = Math.sin(baseA);
  if (Math.abs(h.aimX) > 0.2 && !h.moving) h.face = h.aimX > 0 ? 1 : -1;
  const fan = s.evolved && s.beat % WICK.fanEvery === 0;
  const n = fan ? WICK.fan : WICK.bolts[i];
  sim.emit({ t: 'cast', skill: 'wick', x: h.x, y: h.y, a: baseA, n });
  for (let k = 0; k < n; k++) {
    let a: number;
    if (fan) a = baseA + (k - (n - 1) / 2) * 0.17;
    else if (k < targets.length && k > 0) a = Math.atan2(targets[k].y - h.y, targets[k].x - h.x);
    else a = baseA + (k === 0 ? 0 : (k % 2 ? 1 : -1) * 0.12 * Math.ceil(k / 2));
    const sp = WICK.speed[i];
    const shot: Shot = {
      id: sim.id(),
      kind: s.evolved ? 'lance' : 'wick',
      x: h.x + Math.cos(a) * 14,
      y: h.y + Math.sin(a) * 14 - 6,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: WICK.radius[i],
      dmg: WICK.dmg[i] * h.dmgMul,
      pierce: WICK.pierce[i] < 0 ? 9999 : WICK.pierce[i],
      life: WICK.life,
      src: 'wick',
      hit: [],
      burst: WICK.burst[i] * h.areaMul,
      state: 0,
      t: 0,
      ox: h.x,
      oy: h.y,
    };
    sim.shots.push(shot);
  }
}

export function updateShots(sim: Sim, dt: number): void {
  const ss = sim.shots;
  for (let i = ss.length - 1; i >= 0; i--) {
    const s = ss[i];
    if (s.kind === 'glaive') {
      if (updateGlaive(sim, s, dt)) {
        ss[i] = ss[ss.length - 1];
        ss.pop();
      }
      continue;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    s.t += dt;
    let done = s.life <= 0;
    if (!done) {
      const list = sim.query(s.x, s.y, s.r, tmpA);
      for (let j = 0; j < list.length; j++) {
        const e = list[j];
        if (s.hit.indexOf(e.id) >= 0) continue;
        s.hit.push(e.id);
        sim.knock(e, s.x - s.vx * 0.01, s.y - s.vy * 0.01, 50);
        sim.damage(e, s.dmg, s.src);
        if (s.pierce <= 0) {
          done = true;
          break;
        }
        s.pierce--;
      }
    }
    if (done) {
      if (s.burst > 0) {
        const list = sim.query(s.x, s.y, s.burst, tmpA).slice();
        for (const e of list) sim.damage(e, s.dmg * 0.5, s.src);
      }
      sim.emit({ t: 'shotEnd', x: s.x, y: s.y, kind: s.kind, r: s.burst });
      ss[i] = ss[ss.length - 1];
      ss.pop();
    }
  }
}

// ---------------------------------------------------------------------- pools

export function updatePools(sim: Sim, dt: number): void {
  const ps = sim.pools;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.t += dt;
    if (p.t >= p.dur) {
      ps[i] = ps[ps.length - 1];
      ps.pop();
      continue;
    }
    if (p.t < 0) continue; // flask still in the air
    p.tick -= dt;
    if (p.tick <= 0) {
      p.tick = 0.4;
      const list = sim.query(p.x, p.y, p.r * 0.92, tmpA).slice();
      for (const e of list) {
        if (p.slow > 0) e.slowT = 0.6;
        sim.damage(e, p.dps * 0.4, p.src);
      }
    }
  }
}

// ------------------------------------------------------------------ Hush Bell

function toll(sim: Sim, s: OwnedSkill): void {
  const h = sim.hero;
  const i = s.tier - 1;
  const r = BELL.radius[i] * h.areaMul;
  sim.emit({ t: 'ring', x: h.x, y: h.y, r, kind: 'bell' });
  const list = sim.query(h.x, h.y, r, tmpA).slice();
  for (const e of list) {
    e.chillT = Math.max(e.chillT, BELL.chill[i]);
    if (BELL.freeze[i] > 0 && !e.boss) e.freezeT = Math.max(e.freezeT, BELL.freeze[i] * (e.elite ? 0.5 : 1));
    sim.knock(e, h.x, h.y, BELL.knock[i]);
    sim.damage(e, BELL.dmg[i] * h.dmgMul, 'bell');
  }
}

function updateBell(sim: Sim, s: OwnedSkill, dt: number): void {
  const i = s.tier - 1;
  sim.brittle = BELL.brittle[i];
  if (s.beat > 0) {
    // second toll of a double ring
    s.t -= dt;
    if (s.t <= 0) {
      s.beat--;
      s.t = 0.5;
      toll(sim, s);
    }
  }
  s.cd -= dt;
  if (s.cd > 0) return;
  // ring only when something is close enough to hear it
  if (sim.query(sim.hero.x, sim.hero.y, BELL.radius[i] * sim.hero.areaMul * 0.85, tmpA).length === 0) {
    s.cd = 0.25;
    return;
  }
  s.cd = BELL.cd[i] * sim.hero.cdMul;
  sim.hero.castT = 0.3;
  sim.emit({ t: 'cast', skill: 'bell', x: sim.hero.x, y: sim.hero.y, a: 0, n: BELL.tolls[i] });
  toll(sim, s);
  s.beat = BELL.tolls[i] - 1;
  s.t = 0.5;
}

// -------------------------------------------------------------- Will-o'-Wisps

function updateWisps(sim: Sim, s: OwnedSkill, dt: number): void {
  const h = sim.hero;
  const i = s.tier - 1;
  const n = WISPS.count[i];
  const ws = sim.wisps;
  while (ws.length < n) ws.push({ x: h.x, y: h.y - 20, vx: 0, vy: 0, targetId: 0, cd: 0.3 * ws.length, a: ws.length * 2.1 });
  s.a += dt;
  for (let k = 0; k < n; k++) {
    const w = ws[k];
    w.a += dt * 2.4;
    if (w.cd > 0) w.cd -= dt;
    let target = w.targetId ? sim.enemyById(w.targetId) : null;
    if (target && Math.hypot(target.x - h.x, target.y - h.y) > WISPS.leash * 1.25) target = null;
    if (!target && w.cd <= 0) {
      const list = sim.query(h.x, h.y, WISPS.leash, tmpA);
      if (list.length) {
        // each wisp takes a different one of the nearest few
        list.sort((a, b) => (a.x - w.x) ** 2 + (a.y - w.y) ** 2 - ((b.x - w.x) ** 2 + (b.y - w.y) ** 2));
        target = list[Math.min(list.length - 1, k % 3)];
        w.targetId = target.id;
      }
    }
    let tx: number;
    let ty: number;
    let fetching = false;
    if (target && w.cd <= 0) {
      tx = target.x;
      ty = target.y - target.r * 0.5;
    } else {
      // idle: bob around the lantern
      tx = h.x + Math.cos(w.a + k * 2.1) * 44;
      ty = h.y - 26 + Math.sin(w.a * 1.3 + k) * 22;
      if (WISPS.collect[i] && !target) {
        // tier 5: between strikes a wisp goes out to fetch the nearest stray crystal
        let bd = WISPS.leash * WISPS.leash;
        for (const g of sim.gems) {
          if (g.pulled || g.kind !== 0) continue;
          const gd = (g.x - h.x) * (g.x - h.x) + (g.y - h.y) * (g.y - h.y);
          const wd = (g.x - w.x) * (g.x - w.x) + (g.y - w.y) * (g.y - w.y);
          if (gd < WISPS.leash * WISPS.leash && wd < bd) {
            bd = wd;
            tx = g.x;
            ty = g.y;
            fetching = true;
          }
        }
      }
    }
    const dx = tx - w.x;
    const dy = ty - w.y;
    const d = Math.hypot(dx, dy) || 1;
    const sp = (target && w.cd <= 0) || fetching ? WISPS.speed : Math.min(WISPS.speed, d * 5 + 40);
    const acc = Math.min(1, dt * 9);
    w.vx += ((dx / d) * sp - w.vx) * acc;
    w.vy += ((dy / d) * sp - w.vy) * acc;
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    if (target && w.cd <= 0 && d < target.r + 12) {
      w.cd = WISPS.cd[i] * h.cdMul;
      w.targetId = 0;
      sim.emit({ t: 'wispHit', x: target.x, y: target.y - target.r * 0.5 });
      const splash = WISPS.splash[i] * h.areaMul;
      if (splash > 0) {
        const near = sim.query(target.x, target.y, splash, tmpB).slice();
        for (const e of near) if (e !== target) sim.damage(e, WISPS.dmg[i] * 0.6 * h.dmgMul, 'wisps');
      }
      sim.damage(target, WISPS.dmg[i] * h.dmgMul, 'wisps');
      // rebound
      w.vx = -w.vx * 0.6 + (sim.rng.next() - 0.5) * 160;
      w.vy = -w.vy * 0.6 + (sim.rng.next() - 0.5) * 160;
    }
    if (WISPS.collect[i]) {
      for (const g of sim.gems) {
        if (!g.pulled && Math.abs(g.x - w.x) < 30 && Math.abs(g.y - w.y) < 30) g.pulled = true;
      }
    }
  }
}

// ------------------------------------------------------------------- Sunlance

function beamScore(sim: Sim, a: number, len: number, halfW: number): number {
  const h = sim.hero;
  const x2 = h.x + Math.cos(a) * len;
  const y2 = h.y + Math.sin(a) * len;
  let score = 0;
  for (const e of sim.enemies) {
    if (e.dead) continue;
    if (distToSegment(e.x, e.y, h.x, h.y, x2, y2) < halfW + e.r) score += e.boss ? 12 : e.elite ? 8 : 1 + e.hp / 200;
  }
  return score;
}

function updateLance(sim: Sim, s: OwnedSkill, dt: number): void {
  const h = sim.hero;
  const i = s.tier - 1;
  const len = LANCE.length;
  const w = LANCE.width[i] * h.areaMul;
  if (s.beat > 0) {
    // charging: the beam direction is locked and shown
    s.t -= dt;
    if (s.t > 0) return;
    s.beat = 0;
    const angles = [s.a];
    if (LANCE.beams[i] > 1) angles.push(s.a2 ?? s.a + Math.PI);
    for (const a of angles) {
      const x2 = h.x + Math.cos(a) * len;
      const y2 = h.y + Math.sin(a) * len;
      sim.emit({ t: 'beam', x1: h.x, y1: h.y - 8, x2, y2: y2 - 8, w, charge: 0 });
      const list: Enemy[] = [];
      for (const e of sim.enemies) if (!e.dead && distToSegment(e.x, e.y, h.x, h.y, x2, y2) < w / 2 + e.r) list.push(e);
      for (const e of list) {
        sim.knock(e, h.x, h.y, 90);
        sim.damage(e, LANCE.dmg[i] * h.dmgMul, 'lance', true);
      }
      if (LANCE.scorch[i]) {
        for (let k = 1; k <= 4; k++) {
          sim.pools.push({
            id: sim.id(),
            kind: 'scorch',
            x: h.x + Math.cos(a) * len * (k / 4.6),
            y: h.y + Math.sin(a) * len * (k / 4.6),
            r: w * 0.95,
            t: 0,
            dur: 2.4,
            dps: 18 * h.dmgMul,
            slow: 0,
            tick: 0.1 * k,
            src: 'lance',
          });
        }
      }
    }
    return;
  }
  s.cd -= dt;
  if (s.cd > 0) return;
  const near = sim.query(h.x, h.y, len * 0.9, tmpA);
  if (near.length === 0) {
    s.cd = 0.3;
    return;
  }
  // aim through the thickest crowd: try a line through several candidates
  let best = 0;
  let bestScore = -1;
  let second = 0;
  let secondScore = -1;
  const tries = Math.min(near.length, 10);
  const cands: number[] = [];
  for (let k = 0; k < tries; k++) {
    const e = near[sim.rng.int(near.length)];
    cands.push(Math.atan2(e.y - h.y, e.x - h.x));
  }
  for (const a of cands) {
    const sc = beamScore(sim, a, len, w / 2);
    if (sc > bestScore) {
      bestScore = sc;
      best = a;
    }
  }
  for (const a of cands) {
    let da = Math.abs(a - best) % (Math.PI * 2);
    if (da > Math.PI) da = Math.PI * 2 - da;
    if (da < 0.6) continue;
    const sc = beamScore(sim, a, len, w / 2);
    if (sc > secondScore) {
      secondScore = sc;
      second = a;
    }
  }
  s.a = best;
  s.a2 = secondScore > 0 ? second : best + Math.PI;
  s.beat = 1;
  s.t = LANCE.charge;
  s.cd = LANCE.cd[i] * h.cdMul;
  h.castT = LANCE.charge + 0.15;
  sim.emit({ t: 'cast', skill: 'lance', x: h.x, y: h.y, a: best, n: LANCE.beams[i] });
  sim.emit({ t: 'beam', x1: h.x, y1: h.y - 8, x2: h.x + Math.cos(best) * len, y2: h.y - 8 + Math.sin(best) * len, w, charge: LANCE.charge });
  if (LANCE.beams[i] > 1) {
    const a = s.a2;
    sim.emit({ t: 'beam', x1: h.x, y1: h.y - 8, x2: h.x + Math.cos(a) * len, y2: h.y - 8 + Math.sin(a) * len, w, charge: LANCE.charge });
  }
}

// --------------------------------------------------------------- Cinder Flask

function castFlask(sim: Sim, s: OwnedSkill): void {
  const h = sim.hero;
  const i = s.tier - 1;
  const targets = sim.query(h.x, h.y, FLASK.range, tmpA);
  if (targets.length === 0) {
    s.cd = 0.3;
    return;
  }
  sim.rng.shuffle(targets);
  s.cd = FLASK.cd[i] * h.cdMul;
  h.castT = 0.3;
  const n = FLASK.flasks[i];
  sim.emit({ t: 'cast', skill: 'flask', x: h.x, y: h.y, a: 0, n });
  for (let k = 0; k < n; k++) {
    const e = targets[k % targets.length];
    const spread = k >= targets.length ? 46 : 8;
    const x = e.x + sim.rng.range(-spread, spread);
    const y = e.y + sim.rng.range(-spread, spread);
    const delay = 0.42 + k * 0.08;
    const r = FLASK.radius[i] * h.areaMul;
    sim.emit({ t: 'flask', x1: h.x, y1: h.y - 20, x2: x, y2: y, r, delay });
    sim.pools.push({
      id: sim.id(),
      kind: 'cinder',
      x,
      y,
      r,
      t: -delay,
      dur: FLASK.dur[i],
      dps: FLASK.dps[i] * h.dmgMul,
      slow: FLASK.slow[i],
      tick: 0,
      src: 'flask',
    });
  }
}

// ------------------------------------------------------------------ Moonglaive

function castGlaive(sim: Sim, s: OwnedSkill): void {
  const h = sim.hero;
  const i = s.tier - 1;
  const near = sim.nearest(h.x, h.y, GLAIVE.reach[i] + 60);
  if (!near) {
    s.cd = 0.25;
    return;
  }
  s.cd = GLAIVE.cd[i] * h.cdMul;
  h.castT = 0.25;
  const n = GLAIVE.count[i];
  const base = Math.atan2(near.y - h.y, near.x - h.x);
  sim.emit({ t: 'cast', skill: 'glaive', x: h.x, y: h.y, a: base, n });
  for (let k = 0; k < n; k++) {
    const a = base + (k / n) * Math.PI * 2;
    const sp = GLAIVE.speed[i];
    const shot: Shot = {
      id: sim.id(),
      kind: 'glaive',
      x: h.x,
      y: h.y - 8,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: GLAIVE.radius[i] * h.areaMul,
      dmg: GLAIVE.dmg[i] * h.dmgMul,
      pierce: 9999,
      life: 6,
      src: 'glaive',
      hit: [],
      burst: GLAIVE.returnMul[i],
      state: 0,
      t: 0,
      ox: GLAIVE.reach[i],
      oy: sp,
    };
    sim.shots.push(shot);
  }
}

/** Returns true when the blade is back in hand. */
function updateGlaive(sim: Sim, s: Shot, dt: number): boolean {
  const h = sim.hero;
  s.t += dt;
  s.life -= dt;
  const reach = s.ox;
  const sp0 = s.oy;
  if (s.state === 0) {
    // slows as it nears full reach, hangs, then turns for home
    const travelled = Math.hypot(s.x - h.x, s.y - (h.y - 8));
    const k = Math.max(0.12, 1 - travelled / reach);
    const sp = Math.hypot(s.vx, s.vy) || 1;
    const want = sp0 * (0.25 + 0.75 * k);
    s.vx = (s.vx / sp) * want;
    s.vy = (s.vy / sp) * want;
    if (travelled >= reach * 0.97 || s.t > 1.4) {
      s.state = 1;
      s.t = 0;
      s.hit.length = 0;
    }
  } else {
    const dx = h.x - s.x;
    const dy = h.y - 8 - s.y;
    const d = Math.hypot(dx, dy) || 1;
    const want = Math.min(sp0 * 1.35, sp0 * (0.35 + s.t * 2.2));
    s.vx = (dx / d) * want;
    s.vy = (dy / d) * want;
    if (d < 20 || s.life <= 0) return true;
  }
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  const list = sim.query(s.x, s.y, s.r, tmpA);
  for (let j = 0; j < list.length; j++) {
    const e = list[j];
    if (s.hit.indexOf(e.id) >= 0) continue;
    s.hit.push(e.id);
    sim.knock(e, s.x - s.vx * 0.02, s.y - s.vy * 0.02, 70);
    sim.damage(e, s.dmg * (s.state === 1 ? s.burst : 1), 'glaive', s.state === 1 && s.burst > 1);
  }
  return false;
}

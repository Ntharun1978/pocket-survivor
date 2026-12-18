import { FLASK, MOTHS, STORM, WICK } from './data';
import type { Sim } from './sim';
import type { Enemy, OwnedSkill, Pool, Shot } from './types';

const tmpA: Enemy[] = [];
const tmpB: Enemy[] = [];

const idx = (s: OwnedSkill) => (s.evolved ? 5 : s.tier - 1);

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
      default:
        break;
    }
  }
  if (!sim.skill('moths') && sim.moths.length) sim.moths.length = 0;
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
        sim.damage(target, st.dmg * st.chainMul, 'storm');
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
    p.tick -= dt;
    if (p.tick <= 0) {
      p.tick = 0.4;
      const list = sim.query(p.x, p.y, p.r * 0.92, tmpA).slice();
      for (const e of list) sim.damage(e, p.dps * 0.4, p.src);
    }
  }
}

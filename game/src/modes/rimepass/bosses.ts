// The three fights of the Rimepass, written as data for the shared boss
// framework (sim/bossfw.ts): the Tarnmother under the lake, Auld Cairn among
// the stones, and Vhaldrim, the Winter Coil, on the summit.
import { BossBrain, type BossAttack, type BossCtx, type BossSpec } from '../../sim/bossfw';
import { hold, moveToward } from '../../sim/enemies';
import { HERO_R, distToSegment, type Sim } from '../../sim/sim';
import type { Enemy } from '../../sim/types';
import { CAIRN, COIL, HZ, PICK_COAL, ROAD, roadX, TARN, WAIN } from './data';
import { rs, type RimeState } from './state';
import { addWind, mev, warmAt } from './terrain';

/** Kind of enemy shot the view draws as an icicle. */
export const SHOT_ICICLE = 20;

function icicle(sim: Sim, x: number, y: number, a: number, speed: number, dmg: number): void {
  sim.eshots.push({ id: sim.id(), x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 7, dmg, life: 2.4, kind: SHOT_ICICLE });
}

function coalNear(sim: Sim, st: RimeState, n: number): void {
  const w = st.wain;
  for (let k = 0; k < n; k++) sim.dropGem(w.x + (k - (n - 1) / 2) * 26, w.y - 64, WAIN.coal, PICK_COAL);
}

// ------------------------------------------------------------------ Tarnmother

interface TarnS {
  cx: number;
  cy: number;
  contact: number;
  tx: number;
  ty: number;
  step: number;
  a: number;
}

type TC = BossCtx<TarnS>;

/** A point kept on the lake. */
function onLake(s: TarnS, x: number, y: number, margin = 50): [number, number] {
  const dx = x - s.cx;
  const dy = y - s.cy;
  const d = Math.hypot(dx, dy);
  const lim = TARN.r - margin;
  return d > lim ? [s.cx + (dx / d) * lim, s.cy + (dy / d) * lim] : [x, y];
}

/** Where she comes up: on the lake, under Wick if she can, and never under the wain. */
function breachSpot(c: TC, x: number, y: number): [number, number] {
  let [px, py] = onLake(c.s, x, y);
  const w = rs(c.sim).wain;
  const d = Math.hypot(px - w.x, py - w.y);
  if (d < 130) {
    const tx = c.s.cx - w.x;
    const ty = c.s.cy - w.y;
    const tl = Math.hypot(tx, ty) || 1;
    px = w.x + (tx / tl) * 130;
    py = w.y + (ty / tl) * 130;
  }
  return [px, py];
}

function tarnUnder(c: TC): void {
  c.e.u = 0;
  c.e.armor = TARN.under;
  c.s.contact = 0;
}

const TARN_ATTACKS: BossAttack<TarnS>[] = [
  {
    // She settles under Wick, the ice cracks, she bursts through and stays up: the time to hurt her
    id: 'breach',
    phases: [1],
    weight: 3,
    repeat: true,
    begin(c) {
      const h = c.sim.hero;
      [c.s.tx, c.s.ty] = breachSpot(c, h.x + h.vx * 0.3, h.y + h.vy * 0.3);
      c.s.step = 0;
    },
    tick(c, dt, t) {
      const { sim, e, s } = c;
      const h = sim.hero;
      if (s.step === 0) {
        if (Math.hypot(s.tx - e.x, s.ty - e.y) > 6) moveToward(e, s.tx, s.ty, 460, dt);
        if (t >= 0.6) {
          s.step = 1;
          sim.addHazard({ shape: 'circle', x: e.x, y: e.y, r: TARN.crackR, warn: TARN.crackWarn, dmg: TARN.crackDmg, kind: HZ.breach });
          mev(sim, 'tarnCrack', e.x, e.y);
        }
        return false;
      }
      const up = t - 0.6 - TARN.crackWarn;
      if (up < 0) return false;
      if (s.step === 1) {
        s.step = 2;
        e.u = 1;
        e.armor = 1;
        s.contact = e.dmg;
        mev(sim, 'tarnBreach', e.x, e.y);
      }
      if (s.step === 2 && up >= TARN.fanAt) {
        s.step = 3;
        const a0 = Math.atan2(h.y - e.y, h.x - e.x);
        for (let k = 0; k < TARN.fan; k++) icicle(sim, e.x, e.y - 10, a0 + (k / (TARN.fan - 1) - 0.5) * TARN.fanSpread, TARN.shotSpeed, TARN.shotDmg);
        mev(sim, 'tarnFan', e.x, e.y, a0);
      }
      if (s.step === 3 && up >= TARN.sweepAt) {
        s.step = 4;
        sim.addHazard({ shape: 'ring', x: e.x, y: e.y, r: TARN.sweepR, ringW: TARN.sweepW, warn: TARN.sweepWarn, dmg: TARN.sweepDmg, kind: HZ.sweep });
        mev(sim, 'tarnTail', e.x, e.y);
      }
      if (up >= TARN.up) {
        tarnUnder(c);
        mev(sim, 'tarnDive', e.x, e.y);
        return true;
      }
      return false;
    },
  },
  {
    // Three slabs of ice slide across the lake, one after another
    id: 'floes',
    phases: [1],
    weight: 2,
    cooldown: 5,
    begin(c) {
      const { sim, s } = c;
      const h = sim.hero;
      const a = sim.rng.angle();
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const [px, py] = onLake(s, h.x, h.y, 20);
      for (let k = 0; k < TARN.floes; k++) {
        const off = (k - 1) * 120;
        const x = px - dy * off;
        const y = py + dx * off;
        sim.addHazard({
          shape: 'line',
          x: x - dx * TARN.r,
          y: y - dy * TARN.r,
          x2: x + dx * TARN.r,
          y2: y + dy * TARN.r,
          r: TARN.floeHalf,
          warn: TARN.floeWarn + k * TARN.floeGap,
          dmg: TARN.floeDmg,
          kind: HZ.floe,
        });
      }
      mev(sim, 'floes', px, py, a);
    },
    tick(c, dt, t) {
      tarnIdle(c, dt);
      return t >= TARN.floeWarn + (TARN.floes - 1) * TARN.floeGap + 0.3;
    },
  },
  {
    // Special: she circles below and the water drags Wick to the middle while holes open in a spiral
    id: 'undertow',
    phases: [],
    begin(c) {
      c.s.step = 0;
      c.s.a = c.sim.rng.angle();
      c.sim.emit({ t: 'announce', text: 'Undertow', sub: 'The water pulls. Watch where the ice breaks', tone: 'boss' });
      mev(c.sim, 'undertow', c.s.cx, c.s.cy, TARN.undertow);
    },
    tick(c, dt, t) {
      const { sim, e, s } = c;
      const h = sim.hero;
      const st = rs(sim);
      // her shadow races round the lake
      const a = s.a + t * 3.2;
      moveToward(e, s.cx + Math.cos(a) * 210, s.cy + Math.sin(a) * 210, 520, dt);
      const dx = s.cx - h.x;
      const dy = s.cy - h.y;
      const d = Math.hypot(dx, dy);
      if (d > 30 && d < TARN.r + 160) {
        st.dragX += (dx / d) * TARN.undertowPull;
        st.dragY += (dy / d) * TARN.undertowPull;
      }
      while (s.step < TARN.spiral && t >= 0.3 + s.step * 0.45) {
        const ha = s.a + s.step * 1.15;
        const hr = 250 - s.step * 32;
        sim.addHazard({ shape: 'circle', x: s.cx + Math.cos(ha) * hr, y: s.cy + Math.sin(ha) * hr, r: TARN.holeR, warn: 0.9, dmg: TARN.crackDmg, kind: HZ.breach });
        s.step++;
      }
      return t >= TARN.undertow;
    },
  },
];

function tarnIdle(c: TC, dt: number): void {
  // a shadow under the ice that keeps near Wick
  const { sim, e, s } = c;
  const h = sim.hero;
  tarnUnder(c);
  const [tx, ty] = onLake(s, h.x + Math.cos(e.age * 0.9) * 120, h.y + Math.sin(e.age * 0.9) * 120);
  if (Math.hypot(tx - e.x, ty - e.y) > 8) moveToward(e, tx, ty, e.speed * 0.7, dt);
}

export const TARNMOTHER: BossSpec<TarnS> = {
  kind: 'tarnmother',
  intro: 2.6,
  phases: [],
  rest: [0.7, 1.3],
  attacks: TARN_ATTACKS,
  specials: [
    { at: 0.6, id: 'undertow' },
    { at: 0.3, id: 'undertow' },
  ],
  state: () => ({ cx: roadX(TARN.at + TARN.ahead), cy: -(TARN.at + TARN.ahead), contact: 0, tx: 0, ty: 0, step: 0, a: 0 }),
  idle: tarnIdle,
  onIntro(c, dt, t) {
    // a long shape turns once under the ice
    const a = -Math.PI / 2 + t * 2.4;
    const { e, s } = c;
    e.u = 0;
    moveToward(e, s.cx + Math.cos(a) * 150, s.cy + Math.sin(a) * 150, 500, dt);
  },
};

// ------------------------------------------------------------------ Auld Cairn

interface CairnS {
  contact: number;
  scatter: number;
  step: number;
  pt: number;
  dist: number;
  leg: number;
  hit: boolean;
}

type CC = BossCtx<CairnS>;

function rollMark(c: CC, warn: number): void {
  const { sim, e, s } = c;
  const h = sim.hero;
  const dx = h.x - e.x;
  const dy = h.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  e.ax = dx / d;
  e.ay = dy / d;
  e.state = 1;
  s.step = 0;
  s.pt = warn;
  sim.addHazard({ shape: 'line', x: e.x, y: e.y, x2: e.x + e.ax * CAIRN.rollLen, y2: e.y + e.ay * CAIRN.rollLen, r: CAIRN.rollHalf, warn, dmg: 0, kind: HZ.roll });
  mev(sim, 'cairnRollMark', e.x, e.y);
}

const CAIRN_ATTACKS: BossAttack<CairnS>[] = [
  {
    // Thrown stones stay where they land and close the ground
    id: 'boulders',
    phases: [1],
    weight: 3,
    begin(c) {
      const { sim, e } = c;
      const h = sim.hero;
      const a = sim.rng.angle();
      const spots = [
        [h.x, h.y],
        [h.x + h.vx * 0.8, h.y + h.vy * 0.8],
        [h.x + Math.cos(a) * 120, h.y + Math.sin(a) * 120],
      ];
      for (let k = 0; k < CAIRN.boulders; k++) {
        sim.addHazard({ shape: 'circle', x: spots[k][0], y: spots[k][1], r: CAIRN.boulderR, warn: CAIRN.boulderWarn + k * 0.3, dmg: CAIRN.boulderDmg, kind: HZ.boulder, x2: e.x, y2: e.y - 30 });
      }
      mev(sim, 'cairnThrow', e.x, e.y);
    },
    tick(c, dt, t) {
      hold(c.e, dt);
      return t >= CAIRN.boulderWarn + 0.8;
    },
  },
  {
    // Three bands of breaking ground, one after another: step across where one has already landed
    id: 'bands',
    phases: [1],
    weight: 2,
    begin(c) {
      const { sim, e } = c;
      for (let k = 0; k < CAIRN.bands.length; k++) {
        sim.addHazard({ shape: 'ring', x: e.x, y: e.y, r: CAIRN.bands[k], ringW: CAIRN.bandW, warn: CAIRN.bandWarn[k], dmg: CAIRN.bandDmg, kind: HZ.stomp });
      }
      mev(sim, 'cairnStomp', e.x, e.y);
    },
    tick(c, dt, t) {
      hold(c.e, dt);
      return t >= CAIRN.bandWarn[CAIRN.bandWarn.length - 1] + 0.2;
    },
  },
  {
    // Folds into a boulder and rolls a marked line, comes back twice, then lies scattered and open
    id: 'roll',
    phases: [1],
    weight: 2,
    cooldown: 6,
    begin(c) {
      c.s.leg = 0;
      // one roll, with its rebounds, can run Wick down once
      c.s.hit = false;
      rollMark(c, CAIRN.rollWarn);
    },
    tick(c, dt) {
      const { sim, e, s } = c;
      const st = rs(sim);
      const h = sim.hero;
      if (s.step === 0) {
        hold(e, dt);
        s.pt -= dt;
        if (s.pt <= 0) {
          s.step = 1;
          s.dist = CAIRN.rollLen;
          e.state = 2;
          e.u = 2;
          mev(sim, 'cairnRoll', e.x, e.y);
        }
      } else if (s.step === 1) {
        s.contact = 0;
        const step = CAIRN.rollSpeed * dt;
        e.x += e.ax * step;
        e.y += e.ay * step;
        s.dist -= step;
        const cx = roadX(-e.y);
        if (Math.abs(e.x - cx) > ROAD.corridor - 20) {
          e.x = Math.max(cx - ROAD.corridor + 20, Math.min(cx + ROAD.corridor - 20, e.x));
          s.dist = 0;
        }
        // its own boulders break under it
        for (let i = st.blocks.length - 1; i >= 0; i--) {
          const b = st.blocks[i];
          if (b.kind === 'boulder' && Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r) {
            mev(sim, 'blockEnd', b.x, b.y, b.r, 2, 0, b.kind);
            st.blocks.splice(i, 1);
          }
        }
        if (!s.hit && Math.hypot(h.x - e.x, h.y - e.y) < e.r + HERO_R - 2) {
          s.hit = true;
          sim.hurtHero(CAIRN.rollDmg, e.x, e.y, 'auldcairn');
        }
        if (s.dist <= 0) {
          s.leg++;
          if (s.leg <= CAIRN.rebounds) rollMark(c, CAIRN.reboundWarn);
          else {
            s.step = 2;
            s.scatter = CAIRN.scatter;
            e.state = 0;
            e.u = 3;
            mev(sim, 'cairnScatter', e.x, e.y);
          }
        }
      } else {
        hold(e, dt);
        s.contact = 0;
        if (s.scatter <= 0) {
          e.u = 0;
          mev(sim, 'cairnGather', e.x, e.y);
          return true;
        }
      }
      return false;
    },
  },
  {
    // Special: it takes the flame out of the wain. The Hearthring is now around Auld Cairn
    id: 'steal',
    phases: [],
    begin(c) {
      const st = rs(c.sim);
      st.stealT = CAIRN.steal;
      st.stealId = c.e.id;
      c.sim.emit({ t: 'announce', text: 'Auld Cairn takes the fire', sub: 'The only warmth is at its feet', tone: 'boss' });
      mev(c.sim, 'cairnSteal', c.e.x, c.e.y, st.wain.x, st.wain.y);
    },
    tick(c, dt, t) {
      hold(c.e, dt);
      return t >= 1.2;
    },
  },
];

export const AULDCAIRN: BossSpec<CairnS> = {
  kind: 'auldcairn',
  intro: 2.4,
  phases: [],
  rest: [0.9, 1.6],
  attacks: CAIRN_ATTACKS,
  specials: [
    { at: 0.7, id: 'steal' },
    { at: 0.35, id: 'steal' },
  ],
  state: () => ({ contact: 0, scatter: 0, step: 0, pt: 0, dist: 0, leg: 0, hit: false }),
  idle(c, dt) {
    const h = c.sim.hero;
    c.s.contact = c.e.dmg;
    moveToward(c.e, h.x, h.y, c.e.speed, dt);
  },
  onIntro(c, dt) {
    hold(c.e, dt);
  },
  always(c, dt) {
    const { e, s, brain } = c;
    if (brain.mode === 'intro') return;
    if (s.scatter > 0) s.scatter -= dt;
    // stone that is cold is hard; stone that stands in the warmth is not
    const warm = warmAt(rs(c.sim), e.x, e.y);
    e.v = warm ? 1 : 0;
    e.armor = s.scatter > 0 ? CAIRN.scatterMul : warm ? 1 : CAIRN.cold;
    if (brain.mode === 'idle') s.contact = e.dmg;
  },
};

// -------------------------------------------------------------------- Vhaldrim

interface CoilS {
  contact: number;
  ang: number;
  rad: number;
  radT: number;
  dir: number;
  trail: number[];
  segs: Enemy[];
  step: number;
  dist: number;
  hit: boolean;
  lx: number;
  ly: number;
  windT: number;
  hurtT: number;
}

type VC = BossCtx<CoilS>;

function orbit(c: VC, dt: number, mul = 1): void {
  const { e, s, sim } = c;
  const k = rs(sim).coil!;
  if (e.stunT > 0 || e.freezeT > 0) return;
  const dr = s.radT - s.rad;
  s.rad += Math.max(-60 * dt, Math.min(60 * dt, dr));
  s.ang += ((s.dir * COIL.speed * mul * e.pace) / Math.max(120, s.rad)) * dt;
  const tx = k.cx + Math.cos(s.ang) * s.rad;
  const ty = k.cy + Math.sin(s.ang) * s.rad;
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  const step = COIL.speed * 1.8 * e.pace * dt;
  if (d <= step) {
    e.x = tx;
    e.y = ty;
  } else {
    e.x += (dx / d) * step;
    e.y += (dy / d) * step;
  }
}

/** Puts the head back on its circle from wherever an attack left it. */
function rejoin(c: VC): void {
  const k = rs(c.sim).coil!;
  c.s.ang = Math.atan2(c.e.y - k.cy, c.e.x - k.cx);
  c.s.rad = Math.max(120, Math.hypot(c.e.x - k.cx, c.e.y - k.cy));
}

const COIL_ATTACKS: BossAttack<CoilS>[] = [
  {
    // The head stops and a beam of frost turns through a quarter circle: get behind where it starts
    id: 'breath',
    phases: [1, 2],
    weight: 2,
    cooldown: 6,
    begin(c) {
      const { sim, e } = c;
      const k = rs(sim).coil!;
      const h = sim.hero;
      const dir = sim.rng.chance(0.5) ? 1 : -1;
      k.beamDir = dir;
      k.beamA = Math.atan2(h.y - e.y, h.x - e.x) - dir * COIL.breathLead;
      k.beamLeft = COIL.breathArc;
      k.beam = 1;
      mev(sim, 'coilBreathWarn', e.x, e.y, k.beamA, dir);
    },
    tick(c, dt, t) {
      const { sim, e } = c;
      const st = rs(sim);
      const k = st.coil!;
      const h = sim.hero;
      e.ax = Math.cos(k.beamA);
      e.ay = Math.sin(k.beamA);
      if (t < COIL.breathWarn) return false;
      if (k.beam === 1) {
        k.beam = 2;
        mev(sim, 'coilBreath', e.x, e.y);
      }
      k.beamA += k.beamDir * (COIL.breathArc / COIL.breathSweep) * dt;
      k.beamLeft -= (COIL.breathArc / COIL.breathSweep) * dt;
      const x1 = e.x + e.ax * 40;
      const y1 = e.y + e.ay * 40;
      if (distToSegment(h.x, h.y, x1, y1, e.x + e.ax * COIL.breathLen, e.y + e.ay * COIL.breathLen) < COIL.breathHalf + HERO_R * 0.6) {
        if (sim.hurtHero(COIL.breathDmg, h.x, h.y, 'breath')) st.rime = Math.min(100, st.rime + COIL.breathRime);
      }
      if (t >= COIL.breathWarn + COIL.breathSweep) {
        k.beam = 0;
        return true;
      }
      return false;
    },
  },
  {
    // The tail comes down on a marked circle
    id: 'whip',
    phases: [1, 2, 3],
    weight: 2,
    ready(c) {
      const tail = c.s.segs[c.s.segs.length - 1];
      return Math.hypot(c.sim.hero.x - tail.x, c.sim.hero.y - tail.y) < 300;
    },
    begin(c) {
      const { sim, s } = c;
      const h = sim.hero;
      const tail = s.segs[s.segs.length - 1];
      const dx = h.x - tail.x;
      const dy = h.y - tail.y;
      const d = Math.hypot(dx, dy) || 1;
      const reach = Math.min(d, 150);
      const x = tail.x + (dx / d) * reach;
      const y = tail.y + (dy / d) * reach;
      sim.addHazard({ shape: 'circle', x, y, r: COIL.whipR, warn: COIL.whipWarn, dmg: COIL.whipDmg, kind: HZ.whip, x2: tail.x, y2: tail.y });
      mev(sim, 'coilWhip', tail.x, tail.y, x, y);
    },
    tick(c, dt, t) {
      orbit(c, dt, 0.5);
      return t >= COIL.whipWarn + 0.2;
    },
  },
  {
    // Every other length of the body throws icicles inward and outward; then the lengths between
    id: 'spines',
    phases: [1, 2, 3],
    weight: 2,
    begin(c) {
      c.s.step = 0;
      mev(c.sim, 'coilSpines', c.e.x, c.e.y);
    },
    tick(c, dt, t) {
      const { sim, s } = c;
      const k = rs(sim).coil!;
      orbit(c, dt, 0.35);
      k.glow = Math.min(1, t / COIL.spineWarn);
      const volley = (odd: number) => {
        for (let i = odd; i < s.segs.length - 1; i += 2) {
          const g = s.segs[i];
          const a = Math.atan2(k.cy - g.y, k.cx - g.x);
          icicle(sim, g.x, g.y, a, COIL.spineSpeed, COIL.spineDmg);
          icicle(sim, g.x, g.y, a + Math.PI, COIL.spineSpeed, COIL.spineDmg);
        }
        mev(sim, 'coilVolley', c.e.x, c.e.y);
      };
      if (s.step === 0 && t >= COIL.spineWarn) {
        s.step = 1;
        volley(0);
      }
      if (s.step === 1 && t >= COIL.spineWarn + 0.6) {
        s.step = 2;
        volley(1);
      }
      if (t >= COIL.spineWarn + 0.8) {
        k.glow = 0;
        return true;
      }
      return false;
    },
  },
  {
    // The head leaves its circle and dives straight across the summit; the body follows and cuts the ground in two
    id: 'lunge',
    phases: [2, 3],
    weight: 2,
    cooldown: 5,
    begin(c) {
      const { sim, e, s } = c;
      const k = rs(sim).coil!;
      const h = sim.hero;
      const dx = h.x - e.x;
      const dy = h.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.ax = dx / d;
      e.ay = dy / d;
      // how far to the far rim along that line
      const ox = e.x - k.cx;
      const oy = e.y - k.cy;
      const b = ox * e.ax + oy * e.ay;
      const R = COIL.r - 30;
      const disc = b * b - (ox * ox + oy * oy - R * R);
      s.dist = Math.max(200, disc > 0 ? -b + Math.sqrt(disc) : 300);
      s.hit = false;
      e.state = 1;
      sim.addHazard({ shape: 'line', x: e.x, y: e.y, x2: e.x + e.ax * s.dist, y2: e.y + e.ay * s.dist, r: COIL.lungeHalf, warn: COIL.lungeWarn, dmg: 0, kind: HZ.lunge });
      mev(sim, 'coilLungeMark', e.x, e.y);
    },
    tick(c, dt, t) {
      const { sim, e, s } = c;
      const h = sim.hero;
      if (t < COIL.lungeWarn) return false;
      if (e.state === 1) {
        e.state = 2;
        mev(sim, 'coilLunge', e.x, e.y);
      }
      const step = COIL.lungeSpeed * dt;
      e.x += e.ax * step;
      e.y += e.ay * step;
      s.dist -= step;
      if (!s.hit && Math.hypot(h.x - e.x, h.y - e.y) < e.r + HERO_R) {
        s.hit = true;
        sim.hurtHero(COIL.lungeDmg, e.x, e.y, 'vhaldrim');
      }
      if (s.dist <= 0) {
        e.state = 0;
        rejoin(c);
        return true;
      }
      return false;
    },
  },
  {
    // Three eggs of rime: break them or bring warmth to them before they hatch
    id: 'eggs',
    phases: [2, 3],
    cooldown: 16,
    begin(c) {
      const { sim } = c;
      const st = rs(sim);
      const k = st.coil!;
      let made = 0;
      for (let tries = 0; tries < 24 && made < COIL.eggs; tries++) {
        const a = sim.rng.angle();
        const r = sim.rng.range(60, 230);
        const x = k.cx + Math.cos(a) * r;
        const y = k.cy + Math.sin(a) * r;
        if (warmAt(st, x, y) || Math.hypot(x - sim.hero.x, y - sim.hero.y) < 90) continue;
        const egg = sim.spawnEnemy('coilegg', x, y, sim.director.hpMul());
        egg.t = COIL.eggHatch;
        mev(sim, 'coilEgg', x, y);
        made++;
      }
    },
    tick(c, dt, t) {
      orbit(c, dt);
      return t >= 0.8;
    },
  },
  {
    // It puts a lit brazier out
    id: 'quench',
    phases: [2, 3],
    cooldown: 9,
    ready: (c) => rs(c.sim).braziers.some((b) => b.lit > 2),
    begin(c) {
      const { sim } = c;
      const lit = rs(sim).braziers.filter((b) => b.lit > 2);
      const b = lit[sim.rng.int(lit.length)];
      sim.addHazard({ shape: 'circle', x: b.x, y: b.y, r: COIL.quenchR, warn: COIL.quenchWarn, dmg: COIL.quenchDmg, kind: HZ.quench });
      mev(sim, 'coilQuench', b.x, b.y);
    },
    tick(c, dt, t) {
      orbit(c, dt);
      return t >= COIL.quenchWarn + 0.2;
    },
  },
  {
    // It goes under the snow and comes up three times where Wick stands
    id: 'burrow',
    phases: [3],
    weight: 2,
    cooldown: 8,
    begin(c) {
      const { sim, e, s } = c;
      rs(sim).coil!.under = true;
      s.step = 0;
      s.contact = 0;
      mev(sim, 'coilBurrow', e.x, e.y);
    },
    tick(c, _dt, t) {
      const { sim, e, s } = c;
      const st = rs(sim);
      const k = st.coil!;
      const h = sim.hero;
      while (s.step < 3 && t >= 0.5 + s.step * COIL.eruptGap) {
        // inside the summit, never on the wain
        let x = h.x + h.vx * 0.25;
        let y = h.y + h.vy * 0.25;
        const d = Math.hypot(x - k.cx, y - k.cy);
        if (d > COIL.r - 40) {
          x = k.cx + ((x - k.cx) / d) * (COIL.r - 40);
          y = k.cy + ((y - k.cy) / d) * (COIL.r - 40);
        }
        s.lx = x;
        s.ly = y;
        sim.addHazard({ shape: 'circle', x, y, r: COIL.eruptR, warn: COIL.eruptWarn, dmg: COIL.eruptDmg, kind: HZ.erupt });
        mev(sim, 'coilEruptMark', x, y);
        s.step++;
      }
      if (t >= 0.5 + 2 * COIL.eruptGap + COIL.eruptWarn) {
        // up through the last hole; the body pours out after the head
        e.x = s.lx;
        e.y = s.ly;
        s.trail.length = 0;
        k.under = false;
        s.contact = e.dmg;
        rejoin(c);
        mev(sim, 'coilErupt', e.x, e.y);
        return true;
      }
      return false;
    },
  },
  {
    // Ultimate: the sky closes. Whatever is not in warmth when it lands is frozen through
    id: 'stillwinter',
    phases: [3],
    weight: 3,
    cooldown: COIL.stillEvery,
    begin(c) {
      const { sim, e, s } = c;
      rs(sim).coil!.still = 0.001;
      s.step = 0;
      sim.emit({ t: 'announce', text: 'Stillwinter', sub: 'Reach the Hearthring or a lit brazier before the sky closes', tone: 'boss' });
      mev(sim, 'stillWarn', e.x, e.y, COIL.stillWarn);
    },
    tick(c, dt, t) {
      const { sim, e, s } = c;
      const st = rs(sim);
      const k = st.coil!;
      const h = sim.hero;
      if (s.step === 0) {
        orbit(c, dt, 0.3);
        k.still = t;
        if (t >= COIL.stillWarn) {
          s.step = 1;
          k.still = 0;
          const safe = warmAt(st, h.x, h.y);
          if (!safe) {
            h.iframes = 0;
            sim.hurtHero(COIL.stillDmg, h.x, h.y, 'stillwinter');
            st.rime = 100;
          } else sim.stats.extra.sheltered = (sim.stats.extra.sheltered ?? 0) + 1;
          // the cold does not choose: its own brood freezes too
          for (const o of sim.enemies) if (!o.dead && !o.boss && o.owner === 0 && !warmAt(st, o.x, o.y)) o.freezeT = Math.max(o.freezeT, 3);
          k.spent = COIL.spent;
          mev(sim, 'stillwinter', h.x, h.y, safe ? 1 : 0);
        }
        return false;
      }
      // spent: it lies where it is and can be hurt twice as hard
      return k.spent <= 0;
    },
  },
];

export const VHALDRIM: BossSpec<CoilS> = {
  kind: 'vhaldrim',
  intro: COIL.intro,
  phases: [0.66, 0.33],
  rest: [1.0, 1.8],
  attacks: COIL_ATTACKS,
  state(sim, e) {
    const segs: Enemy[] = [];
    for (let i = 0; i < COIL.segs; i++) {
      const g = sim.spawnEnemy('coilseg', e.x, e.y, 1);
      g.owner = e.id;
      g.ownerMul = COIL.segMul;
      g.u = i;
      g.nosep = true;
      segs.push(g);
    }
    return { contact: 0, ang: -Math.PI / 2, rad: 20, radT: COIL.r1, dir: 1, trail: [], segs, step: 0, dist: 0, hit: false, lx: e.x, ly: e.y, windT: 5, hurtT: 0 };
  },
  idle(c, dt) {
    c.s.contact = c.e.dmg;
    orbit(c, dt);
  },
  onIntro(c, dt, t) {
    // it uncoils out of the snow around the dead hearth
    const { e, s, sim } = c;
    const k = rs(sim).coil!;
    s.rad = 30 + (COIL.r1 - 30) * Math.min(1, t / COIL.intro);
    s.ang += s.dir * 2.6 * dt;
    e.x = k.cx + Math.cos(s.ang) * s.rad;
    e.y = k.cy + Math.sin(s.ang) * s.rad;
  },
  onPhase(c, phase) {
    const { sim, s } = c;
    const st = rs(sim);
    coalNear(sim, st, 2);
    // a broken length of the Coil leaves an ember of the old hearth: the fight is long, and this is its rest
    sim.dropGem(st.wain.x, st.wain.y - 60, 0, 1);
    if (phase === 2) s.radT = COIL.r2;
    if (phase === 3) {
      s.radT = (COIL.r1 + COIL.r2) / 2;
      c.brain.force('stillwinter');
    }
  },
  always(c, dt) {
    const { sim, e, s, brain } = c;
    const st = rs(sim);
    const k = st.coil!;
    // the body follows the path the head has taken
    const tr = s.trail;
    const n = tr.length;
    if (n === 0 || Math.hypot(e.x - tr[n - 2], e.y - tr[n - 1]) >= 4) {
      tr.push(e.x, e.y);
      if (tr.length > 1400) tr.splice(0, 200);
    }
    const per = COIL.gap / 4;
    let px = e.x;
    let py = e.y;
    for (let i = 0; i < s.segs.length; i++) {
      const g = s.segs[i];
      const at = tr.length - 2 - Math.round((i + 1) * per) * 2;
      if (at >= 0) {
        g.x = tr[at];
        g.y = tr[at + 1];
      } else if (tr.length >= 2) {
        g.x = tr[0];
        g.y = tr[1];
      }
      // which way this length points (the view turns the sprite)
      g.ax = px - g.x;
      g.ay = py - g.y;
      px = g.x;
      py = g.y;
      g.kx = g.ky = 0;
    }
    if (brain.mode === 'intro') return;
    if (brain.mode !== 'attack' || !brain.current || (brain.current.id !== 'breath' && brain.current.id !== 'lunge')) {
      // facing: along its own motion
      const m = tr.length;
      if (m >= 4) {
        e.ax = e.x - tr[m - 4];
        e.ay = e.y - tr[m - 3];
        const l = Math.hypot(e.ax, e.ay) || 1;
        e.ax /= l;
        e.ay /= l;
      }
    }
    if (k.spent > 0) k.spent -= dt;
    e.armor = k.under ? 0 : k.spent > 0 ? COIL.spentMul : 1;
    if (k.under || k.spent > 0) s.contact = 0;
    // the last phase brings the wind onto the summit
    if (brain.phase >= 3 && k.spent <= 0) {
      s.windT -= dt;
      if (s.windT <= 0) {
        s.windT = sim.rng.range(7, 10);
        addWind(sim, st, k.cy + sim.rng.range(-240, 240), sim.rng.chance(0.5) ? 1 : -1, 70);
      }
    }
    // lit braziers burn whatever length of the Coil lies beside them
    s.hurtT -= dt;
    if (s.hurtT <= 0 && !k.under) {
      s.hurtT = 0.25;
      let burning = 0;
      for (const b of st.braziers) {
        if (b.lit <= 0) continue;
        let near = Math.hypot(e.x - b.x, e.y - b.y) < COIL.brazierBurnR;
        for (let i = 0; !near && i < s.segs.length; i++) near = Math.hypot(s.segs[i].x - b.x, s.segs[i].y - b.y) < COIL.brazierBurnR;
        if (near) {
          burning++;
          mev(sim, 'coilBurn', b.x, b.y);
        }
      }
      if (burning > 0) sim.damage(e, COIL.brazierBurn * 0.25 * burning, 'brazier');
    }
  },
};

// --------------------------------------------------------------------- plumbing

const SPECS: Record<string, BossSpec<any>> = { tarnmother: TARNMOTHER, auldcairn: AULDCAIRN, vhaldrim: VHALDRIM };
const FIGHT: Record<string, string> = { tarnmother: 'tarn', auldcairn: 'cairn', vhaldrim: 'coil' };

/** Brings a boss onto the road and starts its fight. */
export function spawnBoss(sim: Sim, kind: string): Enemy {
  const st = rs(sim);
  const w = st.wain;
  let x = roadX(w.u + 240);
  let y = -(w.u + 240);
  if (kind === 'tarnmother') {
    x = roadX(TARN.at + TARN.ahead);
    y = -(TARN.at + TARN.ahead) - 150;
  } else if (kind === 'auldcairn') {
    x = roadX(CAIRN.at + CAIRN.ahead);
    y = -(CAIRN.at + CAIRN.ahead);
  } else if (kind === 'vhaldrim') {
    x = roadX(ROAD.total);
    y = -(ROAD.total + COIL.ahead) - 30;
  }
  // a boss's health is its own: the fight is the same length whenever the wain arrives
  const e = sim.spawnEnemy(kind, x, y, 1);
  if (kind === 'vhaldrim') {
    st.coil = { cx: roadX(ROAD.total), cy: -(ROAD.total + COIL.ahead), head: e.id, beam: 0, beamA: 0, beamDir: 1, beamLeft: 0, touchAt: -9, glow: 0, under: false, still: 0, spent: 0 };
    st.summit = true;
    // the lesser Rime does not follow onto the summit: what is left on the road breaks as the Coil wakes
    for (const o of sim.enemies) if (o !== e && !o.dead) sim.damage(o, 1e9, 'other');
  }
  st.brains.set(e.id, new BossBrain(SPECS[kind], sim, e));
  st.fight = FIGHT[kind];
  sim.boss = e;
  sim.bossPhase = 1;
  sim.emit({ t: 'bossIntro', kind, x, y });
  return e;
}

export function brainOf(sim: Sim, e: Enemy): BossBrain<any> | undefined {
  return rs(sim).brains.get(e.id);
}

export function bossBehave(sim: Sim, st: RimeState, e: Enemy, dt: number): number {
  const b = st.brains.get(e.id);
  if (!b) return e.dmg;
  b.update(dt);
  return b.mode === 'intro' ? 0 : (b.s.contact as number);
}

export function bossDeath(sim: Sim, st: RimeState, e: Enemy): void {
  const b = st.brains.get(e.id);
  st.brains.delete(e.id);
  st.fight = '';
  st.fightDone++;
  if (e.kind === 'vhaldrim') {
    // it breaks from the tail to the head
    const segs = (b?.s as CoilS | undefined)?.segs ?? [];
    for (let i = 0; i < segs.length; i++) {
      const g = segs[i];
      g.xp = 0;
      g.dead = true;
      mev(sim, 'coilBreak', g.x, g.y, segs.length - 1 - i, i === segs.length - 1 ? 1 : 0);
    }
    if (st.coil) {
      st.coil.beam = 0;
      st.coil.still = 0;
      st.coil.under = false;
      st.coil.glow = 0;
    }
    st.winds.length = 0;
    for (const z of st.braziers) z.lit = 9999;
    mev(sim, 'coilDown', e.x, e.y, segs.length);
    sim.onBossDown(e);
    // long enough for the Skyhearth to catch before the results
    sim.winT = 6.5;
    return;
  }
  // a gatekeeper: the road opens, and it leaves something for the wain
  sim.boss = null;
  sim.bossPhase = 0;
  sim.stats.midBosses++;
  sim.hazards.length = 0;
  sim.eshots.length = 0;
  for (let k = 0; k < 3; k++) sim.dropGem(e.x + (k - 1) * 16, e.y, WAIN.coal, PICK_COAL);
  sim.dropGem(e.x, e.y + 14, 0, 1);
  for (let k = 0; k < 14; k++) sim.dropGem(e.x + sim.rng.range(-50, 50), e.y + sim.rng.range(-40, 40), 6);
  if (e.kind === 'tarnmother') {
    sim.stats.extra.tarn = 1;
    sim.hero.maxHp += TARN.maxHp;
    sim.heal(TARN.maxHp);
    mev(sim, 'tarnDown', e.x, e.y);
  } else {
    sim.stats.extra.cairn = 1;
    st.stealT = 0;
    mev(sim, 'cairnDown', e.x, e.y);
  }
}

/**
 * Mossjaw, the Lantern Toad: the fight as data for sim/bossfw.ts, plus the
 * Lily Cistern's rules. One lesson: every shape says where to stand.
 *   line   (tongue lash)  -> step aside
 *   circle (belly flop)   -> step out, then punish it while it is stuck
 *   cone   (croak)        -> get behind or beside it
 * It only ever moves by hopping from lily pad to lily pad, and the pad it
 * will land on glows first.
 */
import type { BossAttack, BossCtx, BossSpec } from '../../../../sim/bossfw';
import type { EnemyDef } from '../../../../sim/mode';
import { HERO_R, distToSegment, type Sim } from '../../../../sim/sim';
import type { Enemy } from '../../../../sim/types';
import type { BossLevel, LevelCtx } from '../../contract';
import { walkInArena } from '../../fight';
import { HZ, MJ, coneDepth, dryAt, inCone, makeState, mouth, stateOf, type MossState } from './data';

export const KIND = 'mossjaw';

export const MOSSJAW: EnemyDef = {
  kind: KIND,
  name: 'Mossjaw',
  hp: MJ.hp,
  speed: 0,
  dmg: 0,
  r: MJ.r,
  xp: 0,
  mass: 99,
  boss: true,
};

type C = BossCtx<MossState>;

function mev(sim: Sim, k: string, x: number, y: number, a = 0, b = 0, c = 0): void {
  sim.emit({ t: 'm', k, x, y, a, b, c, s: 'mossjaw' });
}

function angleTo(e: Enemy, x: number, y: number): number {
  return Math.atan2(y - e.y, x - e.x);
}

function turnToward(s: MossState, a: number, rate: number, dt: number): void {
  let d = a - s.face;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  const m = rate * dt;
  s.face += Math.max(-m, Math.min(m, d));
}

/** The pad nearest Wick (it may be the one it sits on: then it flops in place). */
function padNearHero(c: C): number {
  const h = c.sim.hero;
  let best = 0;
  let bd = Infinity;
  c.s.pads.forEach((p, i) => {
    const d = Math.hypot(h.x - p.x, h.y - p.y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}

const ATTACKS: BossAttack<MossState>[] = [
  {
    // A straight marked line from its mouth toward Wick; the tongue lashes along it.
    id: 'tongue',
    phases: [1],
    repeat: true,
    begin(c) {
      const { sim, e, s } = c;
      const h = sim.hero;
      s.aim = angleTo(e, h.x, h.y);
      s.face = s.aim;
      const [mx, my] = mouth(e.x, e.y, s.aim);
      s.tongueX = mx + Math.cos(s.aim) * MJ.tongueLen;
      s.tongueY = my + Math.sin(s.aim) * MJ.tongueLen;
      s.tongue = 0;
      sim.addHazard({ shape: 'line', x: mx, y: my, x2: s.tongueX, y2: s.tongueY, r: MJ.tongueHalf, warn: MJ.tongueWarn, dmg: MJ.tongueDmg, kind: HZ.tongue });
      mev(sim, 'tongueAim', mx, my, s.aim);
    },
    tick(c, _dt, t) {
      const { s } = c;
      if (t < MJ.tongueWarn) {
        s.tongue = 0;
        return false;
      }
      const u = (t - MJ.tongueWarn) / MJ.tongueOut;
      if (u >= 1) {
        s.tongue = 0;
        return true;
      }
      // snaps out in a tenth of a second, reels back in
      s.tongue = u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8;
      return false;
    },
  },
  {
    // Belly flop: the pad nearest Wick glows, it crouches, leaps and lands
    // with a splash (circle r 90), then sits stuck, its lamp bare, taking x1.5.
    id: 'hop',
    phases: [1],
    begin(c) {
      const { sim, e, s } = c;
      const k = padNearHero(c);
      const p = s.pads[k];
      s.target = k;
      s.fromX = e.x;
      s.fromY = e.y;
      s.toX = p.x;
      s.toY = p.y;
      s.air = 0;
      s.step = 0;
      sim.addHazard({ shape: 'circle', x: p.x, y: p.y, r: MJ.flopR, warn: MJ.flopWarn, dmg: MJ.flopDmg, kind: HZ.flop });
      mev(sim, 'padGlow', p.x, p.y, k);
    },
    tick(c, dt, t) {
      const { sim, e, s } = c;
      if (t < MJ.flopCrouch) {
        turnToward(s, angleTo(e, s.toX, s.toY), 4, dt);
        return false;
      }
      if (t < MJ.flopWarn) {
        if (s.step === 0) {
          s.step = 1;
          mev(sim, 'leap', e.x, e.y);
        }
        const u = (t - MJ.flopCrouch) / (MJ.flopWarn - MJ.flopCrouch);
        s.air = u;
        e.x = s.fromX + (s.toX - s.fromX) * u;
        e.y = s.fromY + (s.toY - s.fromY) * u;
        return false;
      }
      if (s.step === 1) {
        s.step = 2;
        s.air = 0;
        e.x = s.toX;
        e.y = s.toY;
        s.pad = s.target;
        s.target = -1;
        s.stuckT = MJ.stuck;
        mev(sim, 'land', e.x, e.y);
      }
      return t >= MJ.flopWarn + MJ.stuck;
    },
  },
  {
    // Croak: the throat sac swells and a 90-degree cone in front (300 long)
    // booms, hurting and shoving. Resolved by the arena at the moment it lands.
    id: 'croak',
    phases: [1],
    begin(c) {
      const { sim, e, s } = c;
      const h = sim.hero;
      s.aim = angleTo(e, h.x, h.y);
      s.face = s.aim;
      const z = sim.addHazard({
        shape: 'circle',
        x: e.x,
        y: e.y,
        r: 1,
        x2: e.x + Math.cos(s.aim) * MJ.croakLen,
        y2: e.y + Math.sin(s.aim) * MJ.croakLen,
        ringW: MJ.croakHalf,
        warn: MJ.croakWarn,
        dmg: 0,
        kind: HZ.croak,
      });
      s.cones.push({ id: z.id, x: e.x, y: e.y, a: s.aim });
      mev(sim, 'croakSwell', e.x, e.y, s.aim);
    },
    tick(_c, _dt, t) {
      return t >= MJ.croakWarn + 0.45;
    },
  },
];

export const SPEC: BossSpec<MossState> = {
  kind: KIND,
  intro: MJ.intro,
  phases: [],
  rest: MJ.rest,
  attacks: ATTACKS,
  rhythm: [['tongue', 'tongue', 'hop', 'croak']],
  vary: 0.2,
  state(sim, e) {
    const s = stateOf(sim) ?? makeState(sim);
    const p = s.pads[0];
    e.x = p.x;
    e.y = p.y;
    s.pad = 0;
    s.act = 'intro';
    s.face = Math.PI / 2;
    return s;
  },
  idle(c, dt) {
    const { sim, e, s } = c;
    // sits on its pad and turns its wide head after Wick
    turnToward(s, angleTo(e, sim.hero.x, sim.hero.y), 2.2, dt);
  },
  onIntro(c) {
    const p = c.s.pads[0];
    c.e.x = p.x;
    c.e.y = p.y;
  },
  always(c, dt) {
    const { s, brain } = c;
    const act = brain.mode === 'intro' ? 'intro' : brain.mode === 'attack' && brain.current ? (brain.current.id as MossState['act']) : 'idle';
    s.act = act;
    s.actT = brain.t;
    if (s.stuckT > 0) s.stuckT = Math.max(0, s.stuckT - dt);
  },
};

// ---------------------------------------------------------------- the arena

function init(sim: Sim): MossState {
  return makeState(sim);
}

/** Water slows, stone and pads do not; a croak throws Wick; the toad's body is solid. */
function moveHero(c: LevelCtx<MossState>, mx: number, my: number, _ml: number, dt: number): boolean {
  const { sim, a } = c;
  const h = sim.hero;
  walkInArena(sim, MJ.arenaR, mx, my, dt, dryAt(a, h.x, h.y) ? 1 : MJ.waterSlow);
  if (a.shX !== 0 || a.shY !== 0) {
    h.x += a.shX * dt;
    h.y += a.shY * dt;
    const k = Math.max(0, 1 - 7 * dt);
    a.shX *= k;
    a.shY *= k;
    if (Math.abs(a.shX) + Math.abs(a.shY) < 4) a.shX = a.shY = 0;
    const d = Math.hypot(h.x, h.y);
    const lim = MJ.arenaR - HERO_R;
    if (d > lim) {
      h.x *= lim / d;
      h.y *= lim / d;
    }
  }
  const e = c.boss;
  if (e && !e.dead && a.air === 0) {
    const dx = h.x - e.x;
    const dy = h.y - e.y;
    const d = Math.hypot(dx, dy);
    const min = e.r * 0.8 + HERO_R;
    if (d < min && d > 0.001) {
      h.x = e.x + (dx / d) * min;
      h.y = e.y + (dy / d) * min;
    }
  }
  return true;
}

/** Croaks land here, the step their mark runs out (just before the engine removes it). */
function late(c: LevelCtx<MossState>, dt: number): void {
  const { sim, a } = c;
  if (a.downT >= 0) a.downT += dt;
  if (!a.cones.length) return;
  const h = sim.hero;
  for (let i = a.cones.length - 1; i >= 0; i--) {
    const cone = a.cones[i];
    const z = sim.hazards.find((q) => q.id === cone.id);
    if (!z) {
      a.cones.splice(i, 1);
      continue;
    }
    if (z.t + dt < z.warn) continue;
    a.cones.splice(i, 1);
    mev(sim, 'croak', cone.x, cone.y, cone.a);
    if (inCone(cone.x, cone.y, cone.a, h.x, h.y, HERO_R * 0.6)) {
      if (sim.hurtHero(MJ.croakDmg, cone.x, cone.y, 'hz' + HZ.croak)) a.croakHits++;
      const dx = h.x - cone.x;
      const dy = h.y - cone.y;
      const d = Math.hypot(dx, dy) || 1;
      a.shX = (dx / d) * MJ.croakShove;
      a.shY = (dy / d) * MJ.croakShove;
    }
  }
}

function damageMod(c: LevelCtx<MossState>, e: Enemy, amount: number): number {
  return e === c.boss && c.a.stuckT > 0 ? amount * MJ.stuckMul : amount;
}

/** For the automated players: dry footing is good, a coming croak's cone is not, a glowing pad is not. */
function botScore(c: LevelCtx<MossState>, px: number, py: number): number {
  const { sim, a } = c;
  let sc = dryAt(a, px, py) ? 4 : 0;
  for (const z of sim.hazards) {
    if (z.kind !== HZ.croak) continue;
    const ang = Math.atan2(z.y2 - z.y, z.x2 - z.x);
    const depth = coneDepth(z.x, z.y, ang, px, py) + HERO_R + 16;
    if (depth > 0) sc -= (70 + depth * 1.6) * (0.35 + z.t / z.warn);
  }
  const e = c.boss;
  if (e && a.air === 0) {
    const d = Math.hypot(px - e.x, py - e.y);
    if (d < e.r + 26) sc -= 30;
    // stuck after a flop: the time to close in and punish
    if (a.stuckT > 0.35 && d > e.r + 14) sc += Math.max(0, 220 - d) * 0.5;
    // close-range builds (orbiting moths) must stand near it to hurt it at all
    else if (sim.skill('moths') && d > e.r + 22 && d < 130) sc += 26;
  }
  return sc;
}

function onDefeat(c: LevelCtx<MossState>): void {
  const { a } = c;
  const e = c.boss;
  a.downT = 0;
  a.downX = e ? e.x : 0;
  a.downY = e ? e.y : 0;
  a.act = 'dead';
  a.cones.length = 0;
  a.stuckT = 0;
  a.tongue = 0;
}

export const ARENA: BossLevel<MossState>['arena'] = { init, moveHero, late, damageMod, botScore, onDefeat };

/** Is (x, y) inside the marked area of hazard kind `kind` (test helper)? */
export function inMark(z: { shape: string; x: number; y: number; x2: number; y2: number; r: number; kind: number }, x: number, y: number, pad: number): boolean {
  if (z.kind === HZ.croak) return inCone(z.x, z.y, Math.atan2(z.y2 - z.y, z.x2 - z.x), x, y, pad);
  if (z.shape === 'line') return distToSegment(x, y, z.x, z.y, z.x2, z.y2) < z.r + pad;
  return Math.hypot(x - z.x, y - z.y) < z.r + pad;
}

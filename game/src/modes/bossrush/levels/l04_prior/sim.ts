/**
 * Sir Pellam, the Iron Prior: the fight as data (bossfw) plus the Prior's Yard.
 *
 * Facing is the whole fight. `a.face` is the angle he looks along; hits that
 * arrive from inside the armoured cone (where the hero stands, since skills
 * auto-target) deal 20%. In phase 1 the shield is in front; the Turnabout
 * (phase 2 opens with it, and every guard flip after that swaps it again)
 * hangs it on his back, so the bare side is the side that is swinging at you.
 */
import type { BossAttack, BossCtx, BossSpec } from '../../../../sim/bossfw';
import { HERO_R, distToSegment, type Sim } from '../../../../sim/sim';
import type { Enemy, Hazard } from '../../../../sim/types';
import { walkInArena } from '../../fight';
import type { LevelCtx } from '../../contract';
import { HZ, KIND, PR } from './data';

// ------------------------------------------------------------------ state

/** The halberd sweep's mark: an arc the engine has no shape for. */
export interface ArcHz {
  id: number;
  kind: number;
  x: number;
  y: number;
  /** Direction of the middle of the arc. */
  ang: number;
  half: number;
  r: number;
  warn: number;
  t: number;
  dmg: number;
}

export interface Wall {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  t: number;
  life: number;
}

export interface Pillar {
  x: number;
  y: number;
  r: number;
  /** Times a charge has struck it (cracks drawn). */
  hits: number;
  /** Seconds since the last crash (view shake). */
  crashT: number;
}

export interface PriorArena {
  pillars: Pillar[];
  arcs: ArcHz[];
  walls: Wall[];
  /** Javelins in flight: the hazard that marks them, and where the wall stands once it lands. */
  javs: { hz: Hazard; x1: number; y1: number; x2: number; y2: number }[];
  /** Angle he faces (radians, world space, +y is south). */
  face: number;
  /** The shield hangs on his back (phase 2 after a Turnabout). */
  shieldBack: boolean;
  /** 0..1 progress of a guard flip in hand (for the view), -1 when none. */
  flip: number;
  /** Seconds the hero has stayed behind him. */
  behindT: number;
  kickQueued: boolean;
  /** Plod cycle (radians; one footfall per half turn). */
  stepPh: number;
  moving: boolean;
  /** Stunned against a pillar: seconds left. */
  stun: number;
  /** A charge in progress: 0 none, 1 wind-up, 2 running. */
  charge: number;
  chargeAng: number;
  /** Hit statistics (tests, the view's sparks). */
  hitsArmoured: number;
  hitsBare: number;
  pingCd: number;
  /** Every mark ever made: kind and warning (tests read it). */
  marks: { kind: number; warn: number }[];
  /** The fallen knight, kept for the defeat scene. */
  fallen: { x: number; y: number; face: number; shieldBack: boolean; t: number } | null;
  /** The entrance: seconds since the gate opened (-1 after). */
  introT: number;
  /** What the brain is doing, for the view: 'intro', 'idle' or the attack's id, and for how long. */
  act: string;
  actT: number;
  /** Fight phase (1 or 2). */
  phase: number;
}

const ARENAS = new WeakMap<Sim, PriorArena>();
export function arenaOf(sim: Sim): PriorArena {
  return ARENAS.get(sim)!;
}

export function initArena(sim: Sim): PriorArena {
  const a: PriorArena = {
    pillars: PR.pillars.map(([x, y]) => ({ x, y, r: PR.pillarR, hits: 0, crashT: 99 })),
    arcs: [],
    walls: [],
    javs: [],
    face: Math.PI / 2,
    shieldBack: false,
    flip: -1,
    behindT: 0,
    kickQueued: false,
    stepPh: 0,
    moving: false,
    stun: 0,
    charge: 0,
    chargeAng: 0,
    hitsArmoured: 0,
    hitsBare: 0,
    pingCd: 0,
    marks: [],
    fallen: null,
    introT: 0,
    act: 'intro',
    actT: 0,
    phase: 1,
  };
  ARENAS.set(sim, a);
  return a;
}

// ---------------------------------------------------------------- helpers

export const angDiff = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function mev(sim: Sim, k: string, x: number, y: number, a = 0, b = 0, c = 0): void {
  sim.emit({ t: 'm', k, x, y, a, b, c, s: '' });
}

function turnToward(a: PriorArena, target: number, max: number): void {
  const d = angDiff(target, a.face);
  a.face += Math.max(-max, Math.min(max, d));
}

/** Is the hero (or a point) inside the armoured cone? */
export function armouredFrom(a: PriorArena, ex: number, ey: number, px: number, py: number): boolean {
  const to = Math.atan2(py - ey, px - ex);
  const centre = a.shieldBack ? a.face + Math.PI : a.face;
  return Math.abs(angDiff(to, centre)) <= PR.armourHalf;
}

/** Inside a sweep arc (hero radius included the way the engine pads its shapes). */
export function inArc(z: ArcHz, px: number, py: number, pad = HERO_R * 0.6): boolean {
  const dx = px - z.x;
  const dy = py - z.y;
  const d = Math.hypot(dx, dy);
  if (d > z.r + pad) return false;
  if (d < 1) return true;
  const off = Math.abs(angDiff(Math.atan2(dy, dx), z.ang));
  return off <= z.half + Math.asin(Math.min(1, pad / d));
}

/** Distance along a ray from (x, y) in direction u to the first pillar (radius + pad) or the arena edge. */
function castRay(a: PriorArena, x: number, y: number, ux: number, uy: number, max: number, pad: number, edge: number): { s: number; pillar: number } {
  let best = max;
  let pillar = -1;
  a.pillars.forEach((p, i) => {
    const fx = x - p.x;
    const fy = y - p.y;
    const R = p.r + pad;
    const b = fx * ux + fy * uy;
    const cc = fx * fx + fy * fy - R * R;
    const disc = b * b - cc;
    if (disc < 0) return;
    const s = -b - Math.sqrt(disc);
    if (s > 0 && s < best) {
      best = s;
      pillar = i;
    }
  });
  // the arena circle: |P + u s| = edge
  const b = x * ux + y * uy;
  const cc = x * x + y * y - edge * edge;
  const disc = b * b - cc;
  if (disc >= 0) {
    const s = -b + Math.sqrt(disc);
    if (s < best) {
      best = Math.max(0, s);
      pillar = -1;
    }
  }
  return { s: best, pillar };
}

function mark(sim: Sim, a: PriorArena, p: Parameters<Sim['addHazard']>[0]): Hazard {
  a.marks.push({ kind: p.kind ?? 0, warn: p.warn });
  return sim.addHazard(p);
}

function pushOutCircle(o: { x: number; y: number }, cx: number, cy: number, r: number): void {
  const dx = o.x - cx;
  const dy = o.y - cy;
  const d = Math.hypot(dx, dy);
  if (d < r) {
    if (d < 0.001) {
      o.y = cy + r;
      return;
    }
    o.x = cx + (dx / d) * r;
    o.y = cy + (dy / d) * r;
  }
}

function pushOutSegment(o: { x: number; y: number }, w: Wall, r: number): void {
  const dx = w.x2 - w.x1;
  const dy = w.y2 - w.y1;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((o.x - w.x1) * dx + (o.y - w.y1) * dy) / l2));
  const cx = w.x1 + dx * t;
  const cy = w.y1 + dy * t;
  pushOutCircle(o, cx, cy, r);
}

// ------------------------------------------------------------------ brain

interface PS {
  step: number;
  aim: number;
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  dur: number;
  pillar: number;
  side: number;
  arc: ArcHz | null;
}

type PC = BossCtx<PS>;

const phaseIx = (c: PC): number => Math.min(1, c.brain.phase - 1);

const SWEEP: BossAttack<PS> = {
  // A 140° arc in front: be behind him (phase 1) or step back out of reach
  id: 'sweep',
  phases: [1, 2],
  begin(c) {
    const { sim, e } = c;
    const a = arenaOf(sim);
    const p = phaseIx(c);
    const warn = PR.sweep.warn[p];
    const z: ArcHz = { id: sim.id(), kind: HZ.sweep, x: e.x, y: e.y, ang: a.face, half: PR.sweep.half, r: PR.sweep.r, warn, t: 0, dmg: PR.sweep.dmg };
    a.arcs.push(z);
    a.marks.push({ kind: HZ.sweep, warn });
    c.s.arc = z;
    c.s.step = 0;
    mev(sim, 'prior_sweepWarn', e.x, e.y, a.face, warn);
  },
  tick(c, _dt, t) {
    const p = phaseIx(c);
    const warn = PR.sweep.warn[p];
    if (c.s.step === 0 && t >= warn) c.s.step = 1;
    return t >= warn + PR.sweep.rec[p];
  },
};

const BASH: BossAttack<PS> = {
  // Shield charge down a marked lane; a pillar in the lane stuns him
  id: 'bash',
  phases: [1, 2],
  begin(c) {
    const { sim, e, s } = c;
    const a = arenaOf(sim);
    const h = sim.hero;
    const want = Math.atan2(h.y - e.y, h.x - e.x);
    s.aim = a.face + Math.max(-PR.bash.pivot, Math.min(PR.bash.pivot, angDiff(want, a.face)));
    const ux = Math.cos(s.aim);
    const uy = Math.sin(s.aim);
    const ray = castRay(a, e.x, e.y, ux, uy, PR.bash.len, e.r * 0.75, PR.arenaR - e.r * 0.5 - 4);
    s.sx = e.x;
    s.sy = e.y;
    s.ex = e.x + ux * ray.s;
    s.ey = e.y + uy * ray.s;
    s.pillar = ray.pillar;
    s.dur = ray.s / PR.bash.speed;
    s.step = 0;
    // the lane lands in pieces, in the order he runs it
    const n = PR.bash.segs;
    for (let k = 0; k < n; k++) {
      const q0 = k / n;
      const q1 = (k + 1) / n;
      mark(sim, a, {
        shape: 'line',
        x: s.sx + (s.ex - s.sx) * q0,
        y: s.sy + (s.ey - s.sy) * q0,
        x2: s.sx + (s.ex - s.sx) * q1,
        y2: s.sy + (s.ey - s.sy) * q1,
        r: PR.bash.half,
        warn: PR.bash.warn + s.dur * q0,
        dmg: PR.bash.dmg,
        kind: HZ.bash,
      });
    }
    a.charge = 1;
    a.chargeAng = s.aim;
    e.state = 1;
    e.ax = ux;
    e.ay = uy;
    mev(sim, 'prior_bashWarn', e.x, e.y, s.aim, ray.s, ray.pillar);
  },
  tick(c, dt, t) {
    const { sim, e, s } = c;
    const a = arenaOf(sim);
    // a quick pivot to the lane during the first moment of the wind-up
    turnToward(a, s.aim, 6 * dt);
    if (t < PR.bash.warn) return false;
    if (s.step === 0) {
      s.step = 1;
      a.charge = 2;
      e.state = 2;
      a.face = s.aim;
      mev(sim, 'prior_dash', e.x, e.y, s.aim);
    }
    if (s.step === 1) {
      const q = s.dur > 0 ? Math.min(1, (t - PR.bash.warn) / s.dur) : 1;
      e.x = s.sx + (s.ex - s.sx) * q;
      e.y = s.sy + (s.ey - s.sy) * q;
      e.nosep = true;
      if (q >= 1) {
        s.step = 2;
        a.charge = 0;
        e.state = 0;
        if (s.pillar >= 0) {
          const p = a.pillars[s.pillar];
          p.hits++;
          p.crashT = 0;
          e.stunT = PR.stun;
          a.stun = PR.stun;
          mev(sim, 'prior_crash', e.x, e.y, s.aim, p.x, p.y);
          return true;
        }
        mev(sim, 'prior_stop', e.x, e.y, s.aim);
      }
      return false;
    }
    return t >= PR.bash.warn + s.dur + PR.bash.rec;
  },
};

const KICK: BossAttack<PS> = {
  // Lingering behind him earns a heel kick
  id: 'heelkick',
  phases: [1, 2],
  ready: (c) => arenaOf(c.sim).behindT >= PR.kick.linger,
  begin(c) {
    const { sim, e } = c;
    const a = arenaOf(sim);
    const bx = e.x - Math.cos(a.face) * PR.kick.back;
    const by = e.y - Math.sin(a.face) * PR.kick.back;
    mark(sim, a, { shape: 'circle', x: bx, y: by, r: PR.kick.r, warn: PR.kick.warn, dmg: PR.kick.dmg, kind: HZ.kick });
    a.behindT = 0;
    a.kickQueued = false;
    mev(sim, 'prior_kickWarn', bx, by, a.face);
  },
  tick(_c, _dt, t) {
    return t >= PR.kick.warn + PR.kick.rec;
  },
};

const JAVELIN: BossAttack<PS> = {
  // Two javelins along marked lines; where they stick they stand as short walls
  id: 'javelin',
  phases: [2],
  begin(c) {
    const { sim, e, s } = c;
    const a = arenaOf(sim);
    const h = sim.hero;
    const want = Math.atan2(h.y - e.y, h.x - e.x);
    s.aim = a.face + Math.max(-PR.jav.pivot, Math.min(PR.jav.pivot, angDiff(want, a.face)));
    s.side = sim.rng.next() < 0.5 ? -1 : 1;
    for (let k = 0; k < 2; k++) {
      const ang = s.aim + (k === 0 ? 0 : s.side * PR.jav.spread);
      const ux = Math.cos(ang);
      const uy = Math.sin(ang);
      const x1 = e.x + ux * 30;
      const y1 = e.y + uy * 30;
      const ray = castRay(a, x1, y1, ux, uy, PR.jav.len, 0, PR.arenaR - 10);
      const x2 = x1 + ux * ray.s;
      const y2 = y1 + uy * ray.s;
      const hz = mark(sim, a, { shape: 'line', x: x1, y: y1, x2, y2, r: PR.jav.half, warn: PR.jav.warn + k * PR.jav.gap, dmg: PR.jav.dmg, kind: HZ.jav });
      const wl = Math.min(PR.jav.wallLen, ray.s);
      a.javs.push({ hz, x1: x2 - ux * wl, y1: y2 - uy * wl, x2, y2 });
    }
    s.step = 0;
    mev(sim, 'prior_javWarn', e.x, e.y, s.aim);
  },
  tick(c, dt, t) {
    const { sim, e, s } = c;
    const a = arenaOf(sim);
    turnToward(a, s.aim, 5 * dt);
    // the throws leave his hand a beat before each lands
    if (s.step === 0 && t >= PR.jav.warn - 0.25) {
      s.step = 1;
      mev(sim, 'prior_throw', e.x, e.y, s.aim);
    }
    if (s.step === 1 && t >= PR.jav.warn + PR.jav.gap - 0.25) {
      s.step = 2;
      mev(sim, 'prior_throw', e.x, e.y, s.aim + s.side * PR.jav.spread);
    }
    return t >= PR.jav.warn + PR.jav.gap + 0.45;
  },
};

const FLIP: BossAttack<PS> = {
  // Turnabout: the shield swings round him and hangs on the other side
  id: 'guardflip',
  phases: [2],
  begin(c) {
    const { sim, e, s } = c;
    const a = arenaOf(sim);
    mark(sim, a, { shape: 'circle', x: e.x, y: e.y, r: PR.flip.r, warn: PR.flip.warn, dmg: PR.flip.dmg, kind: HZ.flip });
    s.step = 0;
    a.flip = 0;
    mev(sim, 'prior_flipWarn', e.x, e.y, a.face, a.shieldBack ? 0 : 1);
  },
  tick(c, _dt, t) {
    const { sim, e, s } = c;
    const a = arenaOf(sim);
    a.flip = Math.min(1, t / PR.flip.dur);
    if (s.step === 0 && t >= PR.flip.swap) {
      s.step = 1;
      a.shieldBack = !a.shieldBack;
      mev(sim, 'prior_flip', e.x, e.y, a.face, a.shieldBack ? 1 : 0);
    }
    if (t >= PR.flip.dur) {
      a.flip = -1;
      return true;
    }
    return false;
  },
};

function plod(c: PC, dt: number): void {
  const { sim, e } = c;
  const a = arenaOf(sim);
  a.moving = false;
  if (e.stunT > 0 || e.freezeT > 0) return;
  const h = sim.hero;
  const dx = h.x - e.x;
  const dy = h.y - e.y;
  const d = Math.hypot(dx, dy);
  turnToward(a, Math.atan2(dy, dx), PR.turn * dt);
  if (d < PR.keep) return;
  // he only walks the way he looks: getting round him is getting away from him
  const off = Math.abs(angDiff(Math.atan2(dy, dx), a.face));
  if (off > 1.1) return;
  let sp = PR.speed[phaseIx(c)] * Math.cos(off);
  if (e.chillT > 0) sp *= 0.5;
  if (e.slowT > 0) sp *= 0.72;
  // a heavy, lurching gait: quick on the stride, slow on the plant
  const lurch = 0.55 + 0.9 * Math.pow(Math.sin(a.stepPh), 2);
  const v = sp * lurch;
  e.x += Math.cos(a.face) * v * dt;
  e.y += Math.sin(a.face) * v * dt;
  const before = Math.floor(a.stepPh / Math.PI);
  a.stepPh += (v * dt) / 30;
  if (Math.floor(a.stepPh / Math.PI) !== before) mev(sim, 'prior_step', e.x, e.y, a.face);
  a.moving = v > 1;
}

export const PRIOR_SPEC: BossSpec<PS> = {
  kind: KIND,
  intro: PR.intro,
  phases: [0.5],
  rest: PR.rest,
  attacks: [SWEEP, BASH, KICK, JAVELIN, FLIP],
  rhythm: [
    ['sweep', 'bash', 'sweep', 'heelkick'],
    ['sweep', 'javelin', 'bash', 'javelin', 'guardflip'],
  ],
  vary: 0.2,
  state: () => ({ step: 0, aim: 0, sx: 0, sy: 0, ex: 0, ey: 0, dur: 0, pillar: -1, side: 1, arc: null }),
  idle: plod,
  onIntro(c, dt, t) {
    const { sim, e } = c;
    const a = arenaOf(sim);
    const gateY = -PR.arenaR + 30;
    const stopY = -PR.arenaR * 0.35;
    if (a.introT === 0) {
      mev(sim, 'prior_gate', 0, -PR.arenaR, 0);
    }
    a.introT = t;
    a.face = Math.PI / 2;
    // the gate takes a moment, then he marches to his mark
    const q = Math.max(0, Math.min(1, (t - 0.7) / 2.1));
    const ny = gateY + (stopY - gateY) * q;
    if (q > 0 && q < 1) {
      a.moving = true;
      const before = Math.floor(a.stepPh / Math.PI);
      a.stepPh += (Math.abs(ny - e.y) || 0) / 30;
      if (Math.floor(a.stepPh / Math.PI) !== before) mev(sim, 'prior_step', e.x, ny, a.face);
    } else a.moving = false;
    e.x = 0;
    e.y = ny;
    void dt;
  },
  onPhase(c, phase) {
    if (phase === 2) {
      // Turnabout opens phase 2 (forced ahead of the rhythm)
      c.brain.force('guardflip');
      c.e.speed = PR.speed[1];
      mev(c.sim, 'prior_turnabout', c.e.x, c.e.y, arenaOf(c.sim).face);
    }
  },
  always(c, dt) {
    const { sim, e } = c;
    const a = arenaOf(sim);
    a.act = c.brain.mode === 'attack' && c.brain.current ? c.brain.current.id : c.brain.mode;
    a.actT = c.brain.t;
    a.phase = c.brain.phase;
    if (c.brain.mode === 'intro') return;
    a.introT = -1;
    if (a.stun > 0) a.stun = Math.max(0, a.stun - dt);
    // solid pillars (his charge lane already ends at them)
    for (const p of a.pillars) pushOutCircle(e, p.x, p.y, p.r + e.r * 0.75);
    e.face = Math.cos(a.face) >= 0 ? 1 : -1;
    // the hero lingering behind him (outside a wide front) earns a heel kick
    const h = sim.hero;
    const to = Math.atan2(h.y - e.y, h.x - e.x);
    const d = Math.hypot(h.x - e.x, h.y - e.y);
    const behind = Math.abs(angDiff(to, a.face)) > (110 * Math.PI) / 180 && d < 230;
    if (behind) a.behindT += dt;
    else a.behindT = Math.max(0, a.behindT - dt * 1.5);
    if (a.behindT >= PR.kick.linger && !a.kickQueued && c.brain.mode === 'idle' && e.stunT <= 0) {
      a.kickQueued = true;
      c.brain.force('heelkick');
    }
  },
};

// ------------------------------------------------------------------ arena

type C = LevelCtx<PriorArena>;

export function moveHero(c: C, mx: number, my: number, _ml: number, dt: number): boolean {
  const { sim, a } = c;
  const h = sim.hero;
  walkInArena(sim, PR.arenaR, mx, my, dt);
  for (let it = 0; it < 2; it++) {
    for (const p of a.pillars) pushOutCircle(h, p.x, p.y, p.r + HERO_R);
    for (const w of a.walls) pushOutSegment(h, w, PR.jav.wallHalf + HERO_R);
    const b = c.boss;
    if (b && !b.dead) pushOutCircle(h, b.x, b.y, b.r * 0.8 + HERO_R);
  }
  const d = Math.hypot(h.x, h.y);
  const lim = PR.arenaR - HERO_R;
  if (d > lim) {
    h.x *= lim / d;
    h.y *= lim / d;
  }
  return true;
}

export function late(c: C, dt: number): void {
  const { sim, a } = c;
  const h = sim.hero;
  if (a.pingCd > 0) a.pingCd -= dt;
  for (const p of a.pillars) p.crashT += dt;
  // sweeps: the level's own arc marks
  for (let i = a.arcs.length - 1; i >= 0; i--) {
    const z = a.arcs[i];
    z.t += dt;
    if (z.t < z.warn) continue;
    if (c.boss && inArc(z, h.x, h.y)) sim.hurtHero(z.dmg, z.x, z.y, 'hz' + z.kind);
    mev(sim, 'prior_sweep', z.x, z.y, z.ang, z.r, z.half);
    a.arcs.splice(i, 1);
  }
  // javelins that have landed become walls
  for (let i = a.javs.length - 1; i >= 0; i--) {
    const j = a.javs[i];
    if (sim.hazards.indexOf(j.hz) >= 0) continue;
    a.javs.splice(i, 1);
    if (!c.boss) continue;
    a.walls.push({ x1: j.x1, y1: j.y1, x2: j.x2, y2: j.y2, t: 0, life: PR.jav.wallLife });
    mev(sim, 'prior_javLand', j.x2, j.y2, Math.atan2(j.y2 - j.y1, j.x2 - j.x1));
  }
  // walls stand a while; he tramples any he walks into
  const b = c.boss;
  for (let i = a.walls.length - 1; i >= 0; i--) {
    const w = a.walls[i];
    w.t += dt;
    let gone = w.t >= w.life;
    if (!gone && b && distToSegment(b.x, b.y, w.x1, w.y1, w.x2, w.y2) < b.r * 0.8 + PR.jav.wallHalf) {
      gone = true;
      mev(sim, 'prior_wallBreak', (w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2, Math.atan2(w.y2 - w.y1, w.x2 - w.x1));
    }
    if (gone) a.walls.splice(i, 1);
  }
}

export function damageMod(c: C, e: Enemy, amount: number, _src: string): number {
  if (e.kind !== KIND) return amount;
  const { sim, a } = c;
  if (e.armor === 0) return amount;
  if (e.stunT > 0) {
    a.hitsBare++;
    ping(c, e, 2);
    return amount * PR.stunMul;
  }
  const h = sim.hero;
  if (armouredFrom(a, e.x, e.y, h.x, h.y)) {
    a.hitsArmoured++;
    ping(c, e, 1);
    return amount * PR.armourMul;
  }
  a.hitsBare++;
  ping(c, e, 0);
  return amount;
}

/** Tells the view and the sound which kind of hit it was (rate-limited). */
function ping(c: C, e: Enemy, kind: number): void {
  const a = c.a;
  if (a.pingCd > 0) return;
  a.pingCd = 0.09;
  const h = c.sim.hero;
  const to = Math.atan2(h.y - e.y, h.x - e.x);
  mev(c.sim, 'prior_hit', e.x + Math.cos(to) * e.r * 0.8, e.y + Math.sin(to) * e.r * 0.6 - 30, kind, to);
}

/** The automated players: get to his bare side, keep out of his reach, don't park behind him. */
export function botScore(c: C, px: number, py: number): number {
  const { sim, a } = c;
  const b = c.boss;
  let s = 0;
  for (const z of a.arcs) {
    if (inArc(z, px, py, 26)) s -= 140 * (0.4 + z.t / z.warn);
  }
  // his lanes: step out sideways, never back along them
  for (const z of sim.hazards) {
    if (z.kind < 400 || z.kind > 499) continue;
    const pad = HERO_R + 22;
    const d = z.shape === 'line' ? distToSegment(px, py, z.x, z.y, z.x2, z.y2) - z.r : Math.hypot(px - z.x, py - z.y) - z.r;
    if (d < pad) s -= 110 * (0.5 + z.t / z.warn) * (1 - d / pad);
  }
  for (const p of a.pillars) {
    const d = Math.hypot(px - p.x, py - p.y) - p.r - HERO_R;
    if (d < 20) s -= (20 - d) * 1.5;
  }
  for (const w of a.walls) {
    if (distToSegment(px, py, w.x1, w.y1, w.x2, w.y2) < PR.jav.wallHalf + HERO_R + 10) s -= 20;
  }
  // the yard wall: the generic bot does not know where the arena ends
  const rim = Math.hypot(px, py) - (PR.arenaR - HERO_R - 40);
  if (rim > 0) s -= rim * 2.5;
  if (!b || b.dead) return s;
  const d = Math.hypot(px - b.x, py - b.y);
  // the generic bot keeps ~180 away from a boss; offset that a little for a slow melee knight
  if (d < 175 && d > 90) s += 30;
  const to = Math.atan2(py - b.y, px - b.x);
  const bareCentre = a.shieldBack ? a.face : a.face + Math.PI;
  const off = Math.abs(angDiff(to, bareCentre));
  s += 26 * Math.cos(off);
  if (!a.shieldBack && a.behindT > 1.2 && off < 1.2 && d < 200) s -= 40 * (a.behindT - 1.2);
  // in front of him inside the halberd's reach is where the sweep lands
  if (Math.abs(angDiff(to, a.face)) < 1.4 && d < PR.sweep.r + 40) s -= 45;
  return s;
}

export function onDefeat(c: C): void {
  const b = c.boss;
  const a = c.a;
  a.arcs.length = 0;
  a.javs.length = 0;
  if (b) {
    a.fallen = { x: b.x, y: b.y, face: a.face, shieldBack: a.shieldBack, t: 0 };
    mev(c.sim, 'prior_kneel', b.x, b.y, a.face);
  }
}

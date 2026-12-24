/**
 * Level 4 view: the Prior's Yard and Sir Pellam.
 *
 * What the fight asks the player to read, and what carries it here:
 *  - which side is armoured: the silver tower shield on his body (red cloth is
 *    the side that bleeds) and a row of cold steel plates on the flagstones
 *    under that side. The plates swing round with the shield in a Turnabout
 *    and scatter while he is stunned. They are never red, never a full ring.
 *  - how a hit went: off the steel it glints, skids away and rings a plate;
 *    into the cloth it leaves a gash and red scraps, and he blinks white.
 *  - a stun: shield arm down, halberd on the floor, helm lolling, stars, a
 *    split pillar.
 *  - a stuck javelin: a row of heaved-up flagstones, standing off the floor.
 */
import { Container, Graphics, Sprite } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, ViewCtx } from '../../../types';
import { arcPath } from '../../arc';
import type { LevelView, LevelViewDef } from '../../contract';
import { drawYardTile, drawYardVignette, priorSprites } from './art';
import { HZ, KIND, PR } from './data';
import { rig, shieldAngle, type Act, type RigIn } from './rig';
import type { ArcHz, PriorArena, Wall } from './sim';

/** Size of the knight on the field. */
const S = 1.14;
const C_DANGER = 0xff3d38;
const C_HOT = 0xffd9c4;
const C_STEEL = 0xa9c8ea;
const C_STEEL_HI = 0xf2f9ff;
const C_EDGE = 0x0d1118;
const C_GOLD = 0xf4dc93;
const C_FIRE = 0xff9a3c;
const C_DUST = 0x656d7a;
/** The floor plates: radius, and how many of them cover the armoured cone. */
const ARC_R = 80;
const PLATES = 5;
/** How long the blade takes to cross the sweep, and how long before the landing it starts. */
const SWING = 0.17;
const SWING_LEAD = 0.07;
const THROW = 0.25;
const SLABS = 8;
const GATE_Y = -PR.arenaR + 8;
const GATE_S = 1.5;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

interface WallView {
  slabs: Sprite[];
  jav: Sprite;
  seen: boolean;
}

interface PillarView {
  s: Sprite;
  state: number;
}

class PriorView implements LevelView<PriorArena> {
  enemyArt = {};
  private a: PriorArena | null = null;
  private time = 0;
  private built = false;
  private low = false;
  private floor = new Graphics();
  private inlay = new Graphics();
  /** The trenches of the javelin walls: under the slabs, over the flagstones. */
  private inlayWalls = new Graphics();
  private marks = new Graphics();
  private trail = new Graphics();
  private knight = new Container();
  private parts: Sprite[] = [];
  private shadow = new Sprite();
  private stars: Sprite[] = [];
  private pillars: PillarView[] = [];
  private flat: Sprite[] = [];
  private fires: { s: Sprite; glow: Sprite; n: number }[] = [];
  private gate: { dark: Sprite; port: Sprite; arch: Sprite; glow: Sprite } | null = null;
  /** 0 shut .. 1 open. */
  private gateK = 0;
  private walls = new Map<Wall, WallView>();
  private flying: Sprite[] = [];
  private rigIn: RigIn = { face: Math.PI / 2, shieldBack: false, act: 'walk', p: 0, stepPh: 0, moving: false, half: PR.sweep.half, time: 0 };
  /** What the last blow met: 0 cloth, 1 armour, 2 a stunned knight. */
  private lastHit = 0;
  /** Heat of each floor plate (a glancing blow rings one). */
  private heat = new Float32Array(PLATES);
  private jolt = 0;
  private joltA = 0;
  /** Plates flung wide by a crash: 0 in place .. 1 gone. */
  private scatter = 0;
  private flipTo = false;
  private flipping = false;
  /** Seconds since the blade last came round. */
  private swingT = 9;
  private swing = { x: 0, y: 0, ang: 0, half: PR.sweep.half };
  private aimPillar = -1;
  private crash = { i: -1, x: 0, y: 0 };
  /** Lane of the charge being warned: first and last piece still to land. */
  private lane: { id: number; x1: number; y1: number; x2: number; y2: number; p: number } | null = null;
  private deadT = -1;
  private deadBeat = 0;
  private drawn = false;

  constructor(private ctx: ViewCtx) {
    const L = ctx.layers;
    L.decals.addChild(this.inlay, this.inlayWalls);
    L.groundFx.addChild(this.floor);
    this.shadow.visible = false;
    L.groundFx.addChild(this.shadow);
    this.knight.visible = false;
    L.ents.addChild(this.knight);
    for (let i = 0; i < 5; i++) {
      const s = new Sprite();
      this.parts.push(s);
      this.knight.addChild(s);
    }
    L.add.addChild(this.trail);
    // the sweep's mark is the level's own (no engine hazard): over every effect, under Wick himself
    L.top.addChildAt(this.marks, 0);
  }

  private tex(name: string) {
    return this.ctx.atlas.get(name);
  }

  private stand(tex: string, x: number, y: number, z = y): Sprite {
    const s = new Sprite(this.tex(tex));
    s.position.set(x, y);
    s.zIndex = z;
    this.ctx.layers.ents.addChild(s);
    return s;
  }

  private build(a: PriorArena): void {
    this.built = true;
    const L = this.ctx.layers;
    const R = PR.arenaR;
    // beyond the wall: night
    const rim = L.rim;
    rim.clear();
    rim.circle(0, 0, R + 460).stroke({ width: 840, color: 0x0b0e14 });
    // the wall's shade on the yard, then the wall-walk and its merlons
    rim.circle(0, 0, R - 8).stroke({ width: 26, color: 0x07090d, alpha: 0.28 });
    rim.circle(0, 0, R + 22).stroke({ width: 46, color: C_EDGE });
    rim.circle(0, 0, R + 21).stroke({ width: 38, color: 0x4a505b });
    rim.circle(0, 0, R + 7).stroke({ width: 6, color: 0x8f97a3, alpha: 0.75 });
    const n = 96;
    for (let k = 0; k < n; k++) {
      const an = ((k + 0.5) / n) * Math.PI * 2;
      const c = Math.cos(an);
      const s = Math.sin(an);
      rim.moveTo(c * (R + 4), s * (R + 4)).lineTo(c * (R + 38), s * (R + 38)).stroke({ width: 2, color: 0x1d2026, alpha: 0.9 });
      if (k % 2 === 0) {
        const w = 13;
        const q = (r: number, o: number): [number, number] => [c * r - s * o, s * r + c * o];
        rim.poly([...q(R + 22, -w), ...q(R + 22, w), ...q(R + 46, w), ...q(R + 46, -w)]).fill({ color: 0x6b727e }).stroke({ width: 3, color: C_EDGE });
      }
    }
    // the Prior's cross, worn into the middle of the yard (pale and still: nothing to dodge)
    const g = this.inlay;
    const pale = { color: 0xb7bec8, alpha: 0.085 };
    g.circle(0, 0, 150).stroke({ width: 13, ...pale });
    g.circle(0, 0, 126).stroke({ width: 3, ...pale });
    for (const [x, y, w, h] of [[-15, -112, 30, 224], [-112, -15, 97, 30], [15, -15, 97, 30]]) g.rect(x, y, w, h).fill(pale);
    for (const p of a.pillars) {
      // where the pillar stands: its true footing
      g.ellipse(p.x + 10, p.y + 6, p.r + 22, p.r * 0.7 + 14).fill({ color: 0x07090d, alpha: 0.42 });
      const s = this.stand('prior_pillar_0', p.x, p.y + p.r * 0.45, p.y);
      this.pillars.push({ s, state: 0 });
    }
    for (let k = 0; k < 9; k++) {
      // banners along the north wall, clear of the gate
      if (k === 4) continue;
      const an = -Math.PI / 2 + (k - 4) * 0.27;
      this.flat.push(this.stand('prior_banner', Math.cos(an) * (R + 26), Math.sin(an) * (R + 26), Math.sin(an) * R - 40));
    }
    for (const an of [-2.16, -0.98, 0.35, 1.2, 1.94, 2.79]) {
      const x = Math.cos(an) * (R + 24);
      const y = Math.sin(an) * (R + 24);
      this.flat.push(this.stand('prior_brazier', x, y));
      const s = this.stand('prior_fire_0', x, y - 47, y + 1);
      const glow = new Sprite(this.tex('glow'));
      glow.anchor.set(0.5);
      glow.position.set(x, y - 50);
      glow.tint = C_FIRE;
      glow.blendMode = 'add';
      L.add.addChild(glow);
      this.fires.push({ s, glow, n: this.fires.length });
    }
    const gy = GATE_Y;
    const dark = this.stand('prior_gate_dark', 0, gy, gy - 60);
    const port = this.stand('prior_portcullis', 0, gy, gy - 58);
    const arch = this.stand('prior_gate', 0, gy, gy - 56);
    for (const s of [dark, port, arch]) s.scale.set(GATE_S);
    const glow = new Sprite(this.tex('glow'));
    glow.anchor.set(0.5);
    glow.position.set(0, gy - 50);
    glow.tint = 0xffe2a8;
    glow.blendMode = 'add';
    glow.alpha = 0;
    L.add.addChild(glow);
    this.gate = { dark, port, arch, glow };
    this.shadow.texture = this.tex('prior_shadow');
    this.shadow.anchor.set(0.5);
    for (let i = 0; i < 4; i++) {
      const s = this.stand('prior_star', 0, 0);
      s.visible = false;
      this.stars.push(s);
    }
    for (let i = 0; i < 2; i++) {
      const s = this.stand('prior_javelin', 0, 0);
      s.visible = false;
      this.flying.push(s);
    }
  }

  reset(_sim: Sim): void {
    this.deadT = -1;
    this.deadBeat = 0;
    this.scatter = 0;
    this.jolt = 0;
    this.swingT = 9;
    this.gateK = 0;
    this.flipping = false;
    this.heat.fill(0);
    this.dropWalls();
  }

  // ---------------------------------------------------------------- the yard

  update(sim: Sim, a: PriorArena, dt: number, _cull: Cull, low: boolean, time: number): void {
    // a rematch hands over a fresh arena
    if (this.a !== a) {
      if (this.a) this.reset(sim);
      this.a = a;
    }
    this.time = time;
    this.low = low;
    if (!this.built) this.build(a);
    this.swingT += dt;
    this.jolt = Math.max(0, this.jolt - dt * 5);
    for (let i = 0; i < PLATES; i++) this.heat[i] = Math.max(0, this.heat[i] - dt * 5);
    this.scatter = a.stun > 0 ? Math.min(1, this.scatter + dt * 3.4) : Math.max(0, this.scatter - dt * 3);
    this.drawGate(a, dt);
    for (const f of this.fires) {
      f.s.texture = this.tex('prior_fire_' + (Math.floor(time * 9 + f.n * 1.7) % 3));
      f.s.scale.set(1, 1 + Math.sin(time * 11 + f.n * 2) * 0.1);
      f.glow.alpha = 0.34 + Math.sin(time * 7 + f.n * 3) * 0.05;
      f.glow.scale.set(3.4);
    }
    this.drawPillars(sim, a, time);
    this.drawWalls(a, time);
    this.drawJavelins(a);
    this.readLane(sim);
    const g = this.marks;
    g.clear();
    for (const z of a.arcs) this.drawSweepMark(g, z, time);
    this.drawSwing();
    this.floor.clear();
    if (a.fallen) this.defeat(a, dt, low);
  }

  private drawGate(a: PriorArena, dt: number): void {
    const gt = this.gate;
    if (!gt) return;
    const up = (a.introT >= 0 && a.introT < 1.75) || this.deadT > 0.9;
    const before = this.gateK;
    // hauled up on its chain, dropped like the weight it is
    this.gateK = up ? Math.min(1, before + dt * (this.deadT > 0 ? 0.9 : 1.6)) : Math.max(0, before - dt * 5);
    if (!up && before > 0 && this.gateK === 0) {
      this.ctx.renderer.shake(3, 0.15);
      this.dust(-30, GATE_Y, 4);
      this.dust(30, GATE_Y, 4);
    }
    const q = this.gateK;
    gt.port.position.set(up && q < 1 && q > 0 ? Math.sin(this.time * 60) : 0, GATE_Y - ease(q) * 118);
    gt.port.visible = q < 0.97;
    gt.glow.alpha = this.deadT > 0.9 ? q * 0.55 : 0;
    gt.glow.scale.set(5);
  }

  private drawPillars(sim: Sim, a: PriorArena, time: number): void {
    const e = sim.boss;
    a.pillars.forEach((p, i) => {
      const v = this.pillars[i];
      const st = Math.min(2, p.hits);
      if (st !== v.state) {
        v.state = st;
        v.s.texture = this.tex('prior_pillar_' + st);
      }
      const j = p.crashT < 0.6 ? Math.exp(-p.crashT * 6) : 0;
      v.s.position.set(p.x + Math.sin(time * 70) * 7 * j, p.y + p.r * 0.45);
      v.s.rotation = Math.sin(time * 40) * 0.05 * j;
      // never a hiding place: it thins while he (or Wick) is behind it
      const hides = (x: number, y: number) => y < p.y && y > p.y - 125 && Math.abs(x - p.x) < 82;
      const want = (e && hides(e.x, e.y)) || (a.fallen && hides(a.fallen.x, a.fallen.y)) || hides(sim.hero.x, sim.hero.y) ? 0.42 : 1;
      v.s.alpha += (want - v.s.alpha) * 0.2;
    });
  }

  private makeWall(w: Wall): WallView {
    const v: WallView = { slabs: [], jav: this.stand('prior_javelin', w.x2, w.y2), seen: true };
    for (let i = 0; i < SLABS; i++) {
      const q = (i + 0.35) / (SLABS - 0.3);
      const x = w.x1 + (w.x2 - w.x1) * q;
      const y = w.y1 + (w.y2 - w.y1) * q;
      const s = this.stand('prior_slab_' + ((i * 3 + (w.x1 > 0 ? 1 : 0)) % 4), x, y + 4, y);
      v.slabs.push(s);
    }
    return v;
  }

  private freeWall(v: WallView): void {
    for (const s of v.slabs) s.destroy();
    v.jav.destroy();
  }

  private dropWalls(): void {
    for (const v of this.walls.values()) this.freeWall(v);
    this.walls.clear();
  }

  private drawWalls(a: PriorArena, time: number): void {
    for (const v of this.walls.values()) v.seen = false;
    const g = this.inlayWalls;
    g.clear();
    for (const w of a.walls) {
      let v = this.walls.get(w);
      if (!v) this.walls.set(w, (v = this.makeWall(w)));
      v.seen = true;
      const left = w.life - w.t;
      const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
      // the trench they stand in is exactly what blocks Wick's feet
      g.moveTo(w.x1, w.y1).lineTo(w.x2, w.y2).stroke({ width: PR.jav.wallHalf * 2 + 8, color: 0x07090d, alpha: 0.6 * Math.min(1, left * 2), cap: 'round' });
      const shiver = left < 1 ? Math.sin(time * 55) * 1.6 : 0;
      v.slabs.forEach((s, i) => {
        // they heave up from the point of the javelin outward, and sink back at the end
        const up = clamp01((w.t - (SLABS - 1 - i) * 0.018) / 0.12);
        const pop = up < 1 ? up * 1.25 : 1 + 0.25 * Math.exp(-(w.t - 0.12) * 16);
        const sink = clamp01(left / 0.4);
        s.scale.set(1.12, Math.max(0.01, 1.18 * pop * sink));
        s.position.x = w.x1 + (w.x2 - w.x1) * ((i + 0.35) / (SLABS - 0.3)) + shiver * (i % 2 ? 1 : -1);
        s.alpha = Math.min(1, left * 4);
      });
      // the javelin itself, buried to half its length and still humming
      const ux = (w.x2 - w.x1) / (len || 1);
      const hum = Math.exp(-w.t * 5) * Math.sin(w.t * 60) * 0.16;
      v.jav.position.set(w.x2 - ux * 26, w.y2 - 30);
      v.jav.rotation = Math.PI + ux * 0.62 + hum;
      v.jav.zIndex = w.y2 + 2;
      v.jav.alpha = Math.min(1, left * 4);
    }
    for (const [w, v] of this.walls) {
      if (v.seen) continue;
      this.freeWall(v);
      this.walls.delete(w);
    }
  }

  /** Javelins in the air: each leaves his hand a beat before its line lands. */
  private drawJavelins(a: PriorArena): void {
    for (let k = 0; k < this.flying.length; k++) {
      const s = this.flying[k];
      const j = a.javs[k];
      const rem = j ? j.hz.warn - j.hz.t : 9;
      s.visible = rem < THROW;
      if (!j || rem >= THROW) continue;
      const q = 1 - Math.max(0, rem) / THROW;
      const dx = j.x2 - j.hz.x;
      const dy = j.y2 - j.hz.y;
      const h = 74 * (1 - q * q);
      s.position.set(j.hz.x + dx * q, j.hz.y + dy * q - h - 10);
      s.rotation = Math.atan2(dy + 74 * q, dx) + Math.PI / 2;
      s.scale.set(1.25);
      s.zIndex = 5000;
    }
  }

  // ------------------------------------------------------------- the marks

  /** The charge lands in pieces; it is drawn as the one lane it is. */
  private readLane(sim: Sim): void {
    this.lane = null;
    for (const z of sim.hazards) {
      if (z.kind !== HZ.bash) continue;
      if (!this.lane) this.lane = { id: z.id, x1: z.x, y1: z.y, x2: z.x2, y2: z.y2, p: Math.min(1, z.t / z.warn) };
      else if (z.id < this.lane.id) {
        this.lane.id = z.id;
        this.lane.x1 = z.x;
        this.lane.y1 = z.y;
        this.lane.p = Math.min(1, z.t / z.warn);
      } else {
        const d0 = Math.hypot(this.lane.x2 - this.lane.x1, this.lane.y2 - this.lane.y1);
        if (Math.hypot(z.x2 - this.lane.x1, z.y2 - this.lane.y1) > d0) {
          this.lane.x2 = z.x2;
          this.lane.y2 = z.y2;
        }
      }
    }
  }

  private drawSweepMark(g: Graphics, z: ArcHz, time: number): void {
    const p = clamp01(z.t / z.warn);
    const late = p > 0.7;
    const pulse = 0.75 + Math.sin(time * 16) * 0.25;
    const a0 = z.ang - z.half;
    const a1 = z.ang + z.half;
    const wedge = (from: number, to: number) => {
      g.moveTo(z.x, z.y).lineTo(z.x + Math.cos(from) * z.r, z.y + Math.sin(from) * z.r);
      g.arc(z.x, z.y, z.r, from, to).lineTo(z.x, z.y).closePath();
    };
    wedge(a0, a1);
    g.fill({ color: C_DANGER, alpha: 0.12 + p * 0.05 });
    // it fills the way the blade will travel: from his weapon side round to his shield side
    if (p > 0.02) {
      wedge(a1 - (a1 - a0) * p, a1);
      g.fill({ color: C_DANGER, alpha: 0.15 + (late ? 0.08 * pulse : 0) });
      const lead = a1 - (a1 - a0) * p;
      g.moveTo(z.x + Math.cos(lead) * 40, z.y + Math.sin(lead) * 40).lineTo(z.x + Math.cos(lead) * z.r, z.y + Math.sin(lead) * z.r).stroke({ width: 2, color: C_HOT, alpha: 0.7 });
    }
    wedge(a0, a1);
    g.stroke({ width: late ? 3.6 : 2.8, color: late ? C_HOT : C_DANGER, alpha: 0.75 + 0.25 * pulse, join: 'round' });
  }

  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    const late = p > 0.7;
    const pulse = 0.75 + Math.sin(time * 16) * 0.25;
    if (z.kind === HZ.bash) {
      const L = this.lane;
      if (!L || L.id !== z.id) return true;
      const dx = L.x2 - L.x1;
      const dy = L.y2 - L.y1;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy * z.r;
      const ny = ux * z.r;
      const quad = (d: number) => [L.x1 + nx, L.y1 + ny, L.x1 + ux * d + nx, L.y1 + uy * d + ny, L.x1 + ux * d - nx, L.y1 + uy * d - ny, L.x1 - nx, L.y1 - ny];
      g.poly(quad(len)).fill({ color: C_DANGER, alpha: 0.13 + L.p * 0.05 });
      g.poly(quad(len * L.p)).fill({ color: C_DANGER, alpha: 0.14 + (late ? 0.08 * pulse : 0) });
      for (let d = 26 + ((time * 190) % 52); d < len - 8; d += 52) {
        const cx = L.x1 + ux * d;
        const cy = L.y1 + uy * d;
        g.moveTo(cx - ux * 13 + nx * 0.7, cy - uy * 13 + ny * 0.7).lineTo(cx + ux * 5, cy + uy * 5).lineTo(cx - ux * 13 - nx * 0.7, cy - uy * 13 - ny * 0.7);
        g.stroke({ width: 4, color: C_HOT, alpha: 0.5, join: 'round' });
      }
      g.poly(quad(len)).stroke({ width: late ? 3.6 : 2.8, color: late ? C_HOT : C_DANGER, alpha: 0.75 + 0.25 * pulse, join: 'round' });
      const pl = this.aimPillar >= 0 ? this.a?.pillars[this.aimPillar] : null;
      if (pl) {
        // stone in the way: gold ticks where he is about to break himself on it
        const back = Math.atan2(L.y1 - pl.y, L.x1 - pl.x);
        for (let k = -2; k <= 2; k++) {
          const an = back + k * 0.4;
          const r0 = pl.r + 5;
          const r1 = r0 + 11 + 5 * pulse;
          g.moveTo(pl.x + Math.cos(an) * r0, pl.y + Math.sin(an) * r0).lineTo(pl.x + Math.cos(an) * r1, pl.y + Math.sin(an) * r1).stroke({ width: 4, color: C_GOLD, alpha: 0.9, cap: 'round' });
        }
      }
      return true;
    }
    if (z.kind === HZ.flip) {
      // the shield is coming round: two hooks chase each other inside the circle
      const sp = p * p * 7;
      for (let k = 0; k < 2; k++) {
        const a0 = sp + k * Math.PI;
        const r = z.r * 0.8;
        arcPath(g, z.x, z.y, r, a0, a0 + 1.5).stroke({ width: 5, color: C_HOT, alpha: 0.55 });
        const tx = z.x + Math.cos(a0 + 1.5) * r;
        const ty = z.y + Math.sin(a0 + 1.5) * r;
        const t = a0 + 1.5 + Math.PI / 2;
        g.poly([tx + Math.cos(t) * 14, ty + Math.sin(t) * 14, tx + Math.cos(t + 2.2) * 10, ty + Math.sin(t + 2.2) * 10, tx + Math.cos(t - 2.2) * 10, ty + Math.sin(t - 2.2) * 10]).fill({ color: C_HOT, alpha: 0.55 });
      }
    }
    return false;
  }

  /** The halberd's pass, as a crescent of light behind the blade. */
  private drawSwing(): void {
    const g = this.trail;
    g.clear();
    const t = this.swingT;
    const DUR = 0.34;
    if (t > DUR) return;
    const s = this.swing;
    const head = ease(clamp01((t + SWING_LEAD) / SWING));
    const tail = ease(clamp01((t - 0.06) / 0.24));
    const a1 = s.ang + s.half - 2 * s.half * tail;
    const a0 = s.ang + s.half - 2 * s.half * head;
    if (a1 - a0 < 0.02) return;
    const fade = 1 - clamp01((t - 0.1) / (DUR - 0.1));
    const N = 14;
    const R = PR.sweep.r;
    for (const [w, col, al] of [[58, C_STEEL, 0.45], [26, 0xffffff, 0.75]]) {
      const pts: number[] = [];
      for (let i = 0; i <= N; i++) {
        const an = a1 + ((a0 - a1) * i) / N;
        pts.push(s.x + Math.cos(an) * R, s.y + Math.sin(an) * R);
      }
      for (let i = N; i >= 0; i--) {
        const an = a1 + ((a0 - a1) * i) / N;
        const r = R - w * (i / N) - 1;
        pts.push(s.x + Math.cos(an) * r, s.y + Math.sin(an) * r);
      }
      g.poly(pts).fill({ color: col, alpha: al * fade });
    }
  }

  /** Cold steel plates on the floor under his armoured side. */
  private drawPlates(x: number, y: number, centre: number, k: number, hot: number): void {
    if (k <= 0.01) return;
    const g = this.floor;
    const sc = ease(this.scatter);
    const step = (PR.armourHalf * 2) / PLATES;
    const gap = 0.055;
    for (let i = 0; i < PLATES; i++) {
      const mid = centre - PR.armourHalf + step * (i + 0.5);
      const h = step / 2 - gap;
      const heat = Math.max(this.heat[i], hot);
      const r = ARC_R + heat * 5 + sc * (46 + i * 9);
      const tw = sc * (i % 2 ? 1 : -1) * 0.5;
      const al = k * (1 - sc) * (1 - 0.12 * Math.abs(i - 2));
      if (al < 0.02) continue;
      const w = 6;
      const pts: number[] = [];
      for (let q = 0; q <= 4; q++) {
        const an = mid - h + (h * 2 * q) / 4;
        pts.push(x + Math.cos(an) * (r + w + tw * 12), y + Math.sin(an) * (r + w));
      }
      for (let q = 4; q >= 0; q--) {
        const an = mid - h + (h * 2 * q) / 4;
        pts.push(x + Math.cos(an) * (r - w), y + Math.sin(an) * (r - w - tw * 12));
      }
      g.poly(pts).fill({ color: heat > 0.35 ? C_STEEL_HI : C_STEEL, alpha: al * (0.62 + 0.38 * heat) }).stroke({ width: 2.4, color: C_EDGE, alpha: al * 0.85, join: 'round' });
      const cx = x + Math.cos(mid) * r;
      const cy = y + Math.sin(mid) * r;
      g.circle(cx, cy, 1.9).fill({ color: C_EDGE, alpha: al * 0.8 });
    }
  }

  // ------------------------------------------------------------ the knight

  private pose(a: PriorArena, e: Enemy): { ox: number; oy: number; sx: number; sy: number } {
    const r = this.rigIn;
    const t = a.actT;
    const fx = Math.cos(a.face);
    const fy = Math.sin(a.face);
    let push = 0;
    let sx = 1;
    let sy = 1;
    let shake = 0;
    r.face = a.face;
    r.shieldBack = a.shieldBack;
    r.stepPh = a.stepPh;
    r.moving = a.moving;
    r.time = this.time;
    r.act = 'walk';
    r.p = 0;
    if (a.flip >= 0) {
      if (!this.flipping) {
        this.flipping = true;
        this.flipTo = !a.shieldBack;
      }
      r.act = 'flip';
      r.p = a.flip;
      r.shieldBack = this.flipTo;
      // he coils, then the weight of the thing swings him round
      const c = a.flip;
      sy = 1 - 0.07 * Math.sin(clamp01(c / 0.2) * Math.PI) + 0.05 * Math.sin(clamp01((c - 0.2) / 0.4) * Math.PI);
      sx = 2 - sy;
    } else this.flipping = false;
    if (a.stun > 0 || e.stunT > 0) {
      r.act = 'stun';
      r.moving = false;
      // thrown back off the stone, then swaying
      const s = PR.stun - a.stun;
      if (a.stun > 0 && s < 0.35) push = -16 * Math.sin(clamp01(s / 0.35) * Math.PI);
      // the last moments: he is coming to
      if (e.stunT < 0.45 && Math.sin(this.time * 50) > 0) shake = 2;
    } else if (a.act === 'sweep') {
      const warn = PR.sweep.warn[Math.min(1, a.phase - 1)];
      r.moving = false;
      if (t < warn - SWING_LEAD) {
        r.act = 'sweepWind';
        r.p = t / warn;
        const q = ease(t / warn / 0.45);
        push = -5 * q;
        if (t > warn * 0.7) shake = 0.9;
      } else if (t < warn - SWING_LEAD + SWING) {
        r.act = 'sweepStrike';
        r.p = (t - warn + SWING_LEAD) / SWING;
        push = 9;
        sx = 1.05;
        sy = 0.96;
      } else {
        const rec = PR.sweep.rec[Math.min(1, a.phase - 1)];
        r.act = 'sweepRec';
        r.p = clamp01((t - warn - SWING + SWING_LEAD) / (rec - SWING + SWING_LEAD));
        push = 9 * (1 - ease(r.p));
      }
    } else if (a.act === 'bash') {
      r.moving = false;
      if (a.charge === 1) {
        r.act = 'bash';
        r.p = t / PR.bash.warn;
        // sinks behind the shield, draws back, trembles; three scrapes of the boot
        push = -13 * ease(r.p / 0.8);
        sy = 1 - 0.06 * ease(r.p);
        if (r.p > 0.55) shake = 1.4;
      } else if (a.charge === 2) {
        r.act = 'dash';
        r.p = 0.5;
        r.moving = true;
        sx = 1 + 0.09 * Math.abs(fx);
        sy = 1 - 0.05 * Math.abs(fx) + 0.04 * Math.abs(fy);
      } else {
        // skids to a stop, still braced
        const q = clamp01((t - PR.bash.warn) / PR.bash.rec);
        r.act = q < 0.6 ? 'bash' : 'walk';
        push = 7 * (1 - ease(q));
      }
    } else if (a.act === 'heelkick') {
      r.moving = false;
      const w = PR.kick.warn;
      if (t < w - 0.1) {
        // shifts his weight forward and coils
        const q = ease(t / (w - 0.1));
        push = 9 * q;
        sy = 1 - 0.07 * q;
        if (t > w * 0.6) shake = 0.9;
      } else if (t < w + 0.22) {
        r.act = 'kick';
        push = -12 * Math.sin(clamp01((t - w + 0.1) / 0.32) * Math.PI);
        sy = 1.05;
      }
    } else if (a.act === 'javelin') {
      r.moving = false;
      r.act = 'throw';
      const t1 = PR.jav.warn - THROW;
      const t2 = t1 + PR.jav.gap;
      if (t < t1) r.p = 0.74 * clamp01(t / t1);
      else if (t < t1 + 0.12) r.p = 0.9;
      else if (t < t2) r.p = 0.74 * clamp01((t - t1 - 0.12) / (t2 - t1 - 0.12));
      else r.p = 0.9;
      push = r.p < 0.75 ? -7 * ease(r.p / 0.6) : 9;
    }
    // standing: the slow breath of a man in sixty pounds of iron
    if (r.act === 'walk' && !r.moving) sy *= 1 + Math.sin(this.time * 2.1) * 0.012;
    // a glancing blow rocks him a hair, away from where it came
    const j = this.jolt * (this.lastHit === 1 ? 2 : 3.5);
    return {
      ox: fx * push + Math.sin(this.time * 63) * shake - Math.cos(this.joltA) * j,
      oy: (fy * push - Math.sin(this.joltA) * j) * 0.6,
      sx,
      sy,
    };
  }

  private show(x: number, y: number, sx: number, sy: number, z: number, flash: number, tint: number): void {
    const list = rig(this.rigIn);
    const k = this.knight;
    k.visible = true;
    k.position.set(x, y);
    k.scale.set(S * sx, S * sy);
    k.zIndex = z;
    for (let i = 0; i < this.parts.length; i++) {
      const s = this.parts[i];
      const p = list[i];
      s.visible = !!p;
      if (!p) continue;
      // the white blink falls on whatever was struck: the steel, or the man
      const steel = p.tex.startsWith('prior_shield');
      const lit = flash > 0 && (flash === 2 ? steel : !steel) && this.ctx.atlas.has(p.tex + '_f');
      const t = this.tex(lit ? p.tex + '_f' : p.tex);
      s.texture = t;
      if (t.defaultAnchor) s.anchor.copyFrom(t.defaultAnchor);
      s.position.set(p.x, p.y);
      s.rotation = p.rot;
      s.scale.set(p.sx, p.sy);
      s.alpha = p.alpha ?? 1;
      s.tint = tint;
    }
  }

  drawSpecial(e: Enemy, _sim: Sim, a: PriorArena, dt: number, time: number): boolean {
    if (e.kind !== KIND) return false;
    this.drawn = true;
    const q = this.pose(a, e);
    const r = this.rigIn;
    const intro = a.act === 'intro';
    // until he steps out he stands behind the bars, in the dark of the gate
    const inside = intro && e.y < GATE_Y + 28;
    const cold = e.freezeT > 0 ? 0x9fd8ff : e.chillT > 0 ? 0xcfe8ff : 0xffffff;
    const tint = inside ? 0x5f6a7a : cold;
    const flash = e.flash > 0 ? (this.lastHit === 1 ? 2 : 1) : 0;
    this.show(e.x + q.ox, e.y + q.oy, q.sx, q.sy, inside ? GATE_Y - 59 : e.y, flash, tint);
    this.shadow.visible = true;
    this.shadow.position.set(e.x, e.y + 2);
    this.shadow.scale.set(S * 1.25);
    // the plates turn with the shield itself
    const settle = intro ? clamp01((a.introT - 2.5) / 0.5) : 1;
    const ringing = r.act === 'flip' ? 0.45 + 0.55 * Math.sin(clamp01((r.p - 0.15) / 0.5) * Math.PI) : 0;
    this.drawPlates(e.x, e.y, shieldAngle(r.face, r.shieldBack, r.act, r.p), settle, ringing);
    this.drawStun(e, a, time);
    this.acting(e, a, dt);
    return true;
  }

  private drawStun(e: Enemy, a: PriorArena, time: number): void {
    const on = a.stun > 0 || e.stunT > 0;
    const hx = e.x + 6 * S;
    const hy = e.y - 122 * S;
    const left = clamp01(Math.max(a.stun, e.stunT) / PR.stun);
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      s.visible = on;
      if (!on) continue;
      const an = time * 4.2 + (i / this.stars.length) * Math.PI * 2;
      s.position.set(hx + Math.cos(an) * 40, hy + Math.sin(an) * 13);
      s.zIndex = e.y + (Math.sin(an) > 0 ? 3 : -1);
      s.rotation = Math.sin(time * 5 + i) * 0.4;
      s.scale.set((1.5 + 0.35 * Math.sin(an)) * Math.min(1, left * 8));
    }
    if (!on) return;
    // the halo the stars ride on shortens as he comes round
    const g = this.trail;
    const a0 = -Math.PI / 2;
    const N = 22;
    const m = Math.max(1, Math.round(N * left));
    for (let i = 0; i <= m; i++) {
      const an = a0 + (Math.PI * 2 * i) / N;
      const px = hx + Math.cos(an) * 40;
      const py = hy + Math.sin(an) * 13;
      if (i) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.stroke({ width: 3, color: C_GOLD, alpha: 0.6 });
  }

  /** Dust and sparks that belong to what he is doing right now. */
  private acting(e: Enemy, a: PriorArena, dt: number): void {
    if (this.low) return;
    const fx = this.ctx.fx;
    if (a.charge === 1 && Math.sin(a.actT * 21) > 0.4 && Math.random() < dt * 26) {
      const an = a.chargeAng + Math.PI + (Math.random() - 0.5) * 0.9;
      fx.part(this.tex('dot'), e.x + Math.cos(an) * 22, e.y + Math.sin(an) * 12, Math.cos(an) * 80, Math.sin(an) * 50 - 16, 0.45, C_DUST, 1.6, 3.4, 2, 0, false, false);
    }
    if (a.charge === 2 && Math.random() < dt * 60) {
      fx.part(this.tex('dot'), e.x + (Math.random() - 0.5) * 40, e.y + (Math.random() - 0.5) * 16, 0, -14, 0.5, C_DUST, 2, 4.4, 1, 0, false, false);
      fx.part(this.tex('spark'), e.x, e.y - 4, -Math.cos(a.chargeAng) * 160 + (Math.random() - 0.5) * 90, -Math.sin(a.chargeAng) * 160 - 40, 0.3, C_GOLD, 1.1, 0.2, 2, 200, true);
    }
  }

  endSpecial(): void {
    if (!this.drawn && this.deadT < 0) {
      this.knight.visible = false;
      this.shadow.visible = false;
      for (const s of this.stars) s.visible = false;
    }
    this.drawn = false;
  }

  // ---------------------------------------------------------------- defeat

  /** The shield goes first, then the knee, then the halberd; the gate he guarded opens behind him. */
  private defeat(a: PriorArena, dt: number, low: boolean): void {
    const f = a.fallen!;
    const fx = this.ctx.fx;
    if (this.deadT < 0) {
      this.deadT = 0;
      this.deadBeat = 0;
      for (const s of this.stars) s.visible = false;
      for (const s of this.flying) s.visible = false;
    }
    this.deadT += dt;
    const t = this.deadT;
    const side = Math.cos(f.face) >= 0 ? 1 : -1;
    const r = this.rigIn;
    r.face = f.face;
    r.shieldBack = false;
    r.act = 'kneel';
    r.p = clamp01(t / 1.75);
    r.moving = false;
    r.time = this.time;
    const beats: [number, () => void][] = [
      [0.735, () => {
        this.dust(f.x + side * 54, f.y + 8, low ? 3 : 8);
        fx.tween(this.tex('ring'), f.x + side * 54, f.y + 8, 0.5, C_STEEL, 0.2, 1.1, 0.8, 0, 0.55);
        this.ctx.renderer.shake(4, 0.2);
      }],
      [0.56, () => {
        this.dust(f.x, f.y, low ? 3 : 8);
        this.ctx.renderer.shake(5, 0.2);
      }],
      [1.47, () => {
        this.dust(f.x - side * 60, f.y, low ? 2 : 6);
        this.ctx.renderer.shake(3, 0.15);
      }],
    ];
    beats.sort((p, q) => p[0] - q[0]);
    while (this.deadBeat < beats.length && t >= beats[this.deadBeat][0]) beats[this.deadBeat++][1]();
    // the iron cools to grey; what was inside it goes up in pale motes
    const cool = ease((t - 1.1) / 1.1);
    const ch = (c0: number, c1: number) => Math.round(c0 + (c1 - c0) * cool);
    const tint = (ch(255, 0x8c) << 16) | (ch(255, 0x98) << 8) | ch(255, 0xa8);
    const jolt = t < 0.4 ? Math.sin(this.time * 60) * 3 * (1 - t / 0.4) : 0;
    this.show(f.x + jolt, f.y, 1, 1 - 0.04 * Math.exp(-Math.max(0, t - 0.56) * 8) * (t > 0.56 ? 1 : 0), f.y, t < 0.08 ? 1 : 0, tint);
    this.shadow.visible = true;
    this.shadow.position.set(f.x, f.y + 2);
    if (t > 0.9 && t < 2.6 && Math.random() < dt * (low ? 8 : 26)) {
      fx.part(this.tex('dot'), f.x + (Math.random() - 0.5) * 56, f.y - 20 - Math.random() * 70, (Math.random() - 0.5) * 14, -46 - Math.random() * 40, 1.1, C_GOLD, 0.7, 0.25, 0.4, -14, false, true);
    }
  }

  focus(_sim: Sim): [number, number] | null {
    // the entrance: up to the gate while the bars rise, back to Wick as he marches (nothing can hurt yet)
    const it = this.a?.introT ?? -1;
    if (it >= 0 && it < 1.8) return [0, GATE_Y + 70];
    const f = this.a?.fallen;
    return f && this.deadT >= 0 && this.deadT < 2.3 ? [f.x, f.y - 50] : null;
  }

  subjects(sim: Sim): [number, number][] {
    const b = sim.boss;
    // his helm and his feet: he is tall, and the plates under him matter
    if (!b) return [];
    // by the side walls the camera stops short of him: draw back instead
    const wide = Math.max(0, Math.min(350, (Math.abs(b.x) - 260) * 1.6));
    return [[b.x, b.y - 120], [b.x, b.y + 30], [b.x - Math.sign(b.x) * wide, b.y]];
  }

  // ---------------------------------------------------------------- events

  private dust(x: number, y: number, n: number): void {
    for (let k = 0; k < n; k++) {
      const an = (k / n) * Math.PI * 2 + Math.random();
      this.ctx.fx.part(this.tex('dot'), x + Math.cos(an) * 8, y + Math.sin(an) * 4, Math.cos(an) * 90, Math.sin(an) * 45 - 12, 0.5, C_DUST, 2, 4, 3, 0, false, false);
    }
  }

  private chips(x: number, y: number, n: number, away: number): void {
    for (let k = 0; k < n; k++) {
      const an = away + (Math.random() - 0.5) * 2.6;
      const sp = 90 + Math.random() * 190;
      this.ctx.fx.part(this.tex('prior_chip'), x + (Math.random() - 0.5) * 40, y - 20 - Math.random() * 60, Math.cos(an) * sp, Math.sin(an) * sp * 0.6 - 130, 0.75, 0xffffff, 0.7 + Math.random() * 0.7, 0.5, 1, 560, false, false, 8);
    }
  }

  private hit(x: number, y: number, kind: number, to: number, low: boolean): void {
    const fx = this.ctx.fx;
    this.lastHit = kind;
    this.jolt = 1;
    this.joltA = to;
    if (kind === 1) {
      // turned: a cold glint, sparks that skid off sideways, a floor plate ringing
      const a = this.a;
      if (a) {
        const c = a.shieldBack ? a.face + Math.PI : a.face;
        const off = Math.atan2(Math.sin(to - c), Math.cos(to - c));
        const i = Math.max(0, Math.min(PLATES - 1, Math.floor(((off + PR.armourHalf) / (PR.armourHalf * 2)) * PLATES)));
        this.heat[i] = 1;
      }
      const s = fx.tween(this.tex('prior_glint'), x, y, 0.2, 0xffffff, 0.8, 1.4, 1, 0.2, 1, false);
      s.rotation = Math.random() * 0.8 - 0.4;
      const way = Math.random() < 0.5 ? 1 : -1;
      const n = low ? 2 : 4;
      for (let k = 0; k < n; k++) {
        const an = to + way * (0.95 + Math.random() * 0.55);
        const sp = 260 + Math.random() * 180;
        fx.part(this.tex('spark'), x, y, Math.cos(an) * sp, Math.sin(an) * sp * 0.8 - 30, 0.24, C_STEEL_HI, 1.2, 0.3, 2, 120, true);
      }
      return;
    }
    // bitten: a gash across him and scraps of red cloth
    const big = kind === 2 ? 1.45 : 1;
    const gy = y;
    const s = fx.tween(this.tex('prior_gash'), x, gy, 0.2, 0xffffff, 0.65 * big, 1.1 * big, 1, 0.15, 1, false);
    s.rotation = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.5);
    const n = low ? 1 : kind === 2 ? 4 : 2;
    for (let k = 0; k < n; k++) {
      const an = to + (Math.random() - 0.5) * 1.6;
      const sp = 70 + Math.random() * 120;
      fx.part(this.tex('prior_scrap'), x, gy, Math.cos(an) * sp, Math.sin(an) * sp * 0.6 - 110, 0.55, 0xffffff, 0.9 * big, 0.6, 1.2, 420, false, false, 7);
    }
  }

  event(ev: SimEvent, _sim: Sim, low: boolean, calm: boolean): boolean {
    const fx = this.ctx.fx;
    const R = this.ctx.renderer;
    if (ev.t === 'bossDown') return true;
    if (ev.t === 'death') return ev.kind === KIND;
    if (ev.t === 'hazardHit') {
      if (ev.kind < 400 || ev.kind > 499) return false;
      if (ev.kind === HZ.kick) {
        fx.tween(this.tex('ring'), ev.x, ev.y, 0.35, C_HOT, 0.3, ev.r / 57, 0.9, 0, 1);
        this.dust(ev.x, ev.y, low ? 5 : 12);
        this.chips(ev.x, ev.y + 20, low ? 2 : 6, -Math.PI / 2);
        R.shake(4, 0.18);
      } else if (ev.kind === HZ.flip) {
        fx.tween(this.tex('ring'), ev.x, ev.y, 0.4, C_STEEL_HI, 0.5, ev.r / 55, 1, 0, 1);
        this.dust(ev.x, ev.y, low ? 5 : 12);
        R.shake(5, 0.25);
      } else if (ev.kind === HZ.jav) {
        this.dust(ev.x2, ev.y2, low ? 4 : 8);
        this.chips(ev.x2, ev.y2 + 24, low ? 3 : 7, -Math.PI / 2);
        R.shake(3, 0.12);
      }
      return true;
    }
    if (ev.t !== 'm' || !ev.k.startsWith('prior_')) return false;
    switch (ev.k) {
      case 'prior_hit':
        // back to his feet, then to the side of him the blow came from: a hit from the far side shows over his
        // shoulder, never on the shield he wears toward the camera
        this.hit(ev.x + Math.cos(ev.b) * 8, ev.y + 30 - Math.sin(ev.b) * PR.r * 0.6 - 66 * S + Math.min(0, Math.sin(ev.b)) * 64 * S, ev.a, ev.b, low);
        break;
      case 'prior_step':
        if (!low) this.dust(ev.x, ev.y + 2, 3);
        R.shake(1.2, 0.08);
        break;
      case 'prior_sweepWarn':
        fx.tween(this.tex('prior_glint'), ev.x + Math.cos(ev.a + 1.6) * 90, ev.y + Math.sin(ev.a + 1.6) * 55 - 45, 0.4, 0xffffff, 0.2, 1.2, 1, 0, 1, false);
        break;
      case 'prior_sweep':
        this.swingT = 0;
        this.swing.x = ev.x;
        this.swing.y = ev.y;
        this.swing.ang = ev.a;
        this.swing.half = ev.c;
        R.shake(3, 0.12);
        break;
      case 'prior_bashWarn':
        this.aimPillar = ev.c;
        break;
      case 'prior_dash':
        this.dust(ev.x, ev.y, low ? 4 : 10);
        R.shake(3, 0.2);
        break;
      case 'prior_stop':
        this.dust(ev.x + Math.cos(ev.a) * 26, ev.y + Math.sin(ev.a) * 16, low ? 4 : 9);
        R.shake(3, 0.15);
        break;
      case 'prior_crash': {
        const mx = (ev.x + ev.b) / 2;
        const my = (ev.y + ev.c) / 2;
        this.chips(ev.b, ev.c, low ? 8 : 24, ev.a + Math.PI);
        this.dust(mx, my, low ? 6 : 16);
        fx.tween(this.tex('prior_glint'), mx, my - 46, 0.3, 0xffffff, 1.6, 3.2, 1, 0, 1, false);
        fx.tween(this.tex('ring'), mx, my, 0.5, C_GOLD, 0.3, 2.6, 1, 0, 0.7);
        if (!low) fx.burst(mx, my - 46, 18, C_GOLD, 420, 0.45, 1.5, 300);
        if (!calm) fx.screenFlash(0.14, C_GOLD, mx, my);
        R.shake(10, 0.45);
        break;
      }
      case 'prior_throw':
        fx.tween(this.tex('prior_glint'), ev.x + Math.cos(ev.a) * 26, ev.y + Math.sin(ev.a) * 16 - 92, 0.16, 0xffffff, 0.6, 1, 0.9, 0, 1, false);
        break;
      case 'prior_wallBreak':
        this.chips(ev.x, ev.y + 20, low ? 4 : 12, -Math.PI / 2);
        this.dust(ev.x, ev.y, low ? 4 : 8);
        break;
      case 'prior_flip': {
        // the shield seats itself on the other side
        const c = ev.a + (ev.b ? Math.PI : 0);
        this.heat.fill(1);
        fx.tween(this.tex('prior_glint'), ev.x + Math.cos(c) * 40, ev.y + Math.sin(c) * 26 - 70, 0.35, 0xffffff, 1, 2, 1, 0, 1, false);
        break;
      }
      case 'prior_turnabout':
        fx.tween(this.tex('ring'), ev.x, ev.y, 0.7, C_STEEL_HI, 0.4, 5, 0.9, 0, 1);
        if (!calm) fx.screenFlash(0.12, C_STEEL, ev.x, ev.y);
        break;
      default:
        break;
    }
    return true;
  }

  destroy(): void {
    this.dropWalls();
    for (const p of this.pillars) p.s.destroy();
    for (const s of [...this.flat, ...this.stars, ...this.flying]) s.destroy();
    for (const f of this.fires) {
      f.s.destroy();
      f.glow.destroy();
    }
    if (this.gate) for (const s of [this.gate.dark, this.gate.port, this.gate.arch, this.gate.glow]) s.destroy();
    this.knight.destroy({ children: true, context: true });
    this.shadow.destroy();
    for (const g of [this.floor, this.inlay, this.inlayWalls, this.marks, this.trail]) g.destroy();
    this.ctx.layers.rim.clear();
    this.pillars.length = this.flat.length = this.stars.length = this.flying.length = this.fires.length = this.parts.length = 0;
    this.gate = null;
  }
}

function canvas(size: number, paint: (c: CanvasRenderingContext2D, size: number) => void): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  paint(cv.getContext('2d')!, size);
  return cv;
}

export const PRIOR_VIEW: LevelViewDef<PriorArena> = {
  background: 0x0b0e14,
  sprites: priorSprites,
  groundTile: () => canvas(512, (c) => (c.scale(2, 2), drawYardTile(c, 256))),
  vignette: () => canvas(512, drawYardVignette),
  danger: { fill: C_DANGER, hot: C_HOT },
  heroLight: { tint: 0xffc46a, scale: 1.7, alpha: 0.2 },
  create: (ctx) => new PriorView(ctx),
};

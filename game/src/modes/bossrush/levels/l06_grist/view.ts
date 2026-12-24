// How the Millstone looks: the stone itself turns under everything (two
// canvases, the outer ring and the inner disc, rotated every frame by the
// simulation's angles), the hopper and its chute on the north rim, the mill's
// timber walls and gears, drifting ash, and Grist as a rig of animated parts.
import { arcPath } from '../../arc';
import { CanvasSource, Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, ViewCtx } from '../../../types';
import type { LevelView, LevelViewDef } from '../../contract';
import { FURROWS, gristSprites, paintFloorTile, paintStone, paintVignette } from './art';
import { order, rig, type Rig } from './rig';
import { G, HZ, type GristArena, type Pose } from './sim';

const TAU = Math.PI * 2;
const C = {
  danger: 0xff5a1f,
  hot: 0xffc46b,
  ember1: 0xc8461a,
  ember2: 0xff7a2a,
  ember3: 0xffb35c,
  ember4: 0xffe2a8,
  ash1: 0x6b625a,
  ash2: 0x8e857b,
  ash3: 0xb4aa9e,
  ash4: 0xd9d1c4,
  flour: 0xefe6d6,
  char0: 0x140f0d,
  char1: 0x211915,
  chalk: 0xece4d2,
};
/** Pixels per world unit of the stone canvases. */
const STONE_SCALE = 1.25;
const HOPPER_Y = -G.R + 4;
const PARTS = ['legB', 'legF', 'body', 'armB', 'armF', 'lever', 'sack'] as const;
type Part = (typeof PARTS)[number];
const TEX: Record<Part, string> = {
  legB: 'grist_leg',
  legF: 'grist_leg',
  body: 'grist_body',
  armB: 'grist_arm',
  armF: 'grist_arm',
  lever: 'grist_lever',
  sack: 'grist_sack',
};

const ease = (t: number): number => {
  const u = t < 0 ? 0 : t > 1 ? 1 : t;
  return u * u * (3 - 2 * u);
};

interface CloudV {
  c: Container;
  puffs: Sprite[];
  seen: boolean;
}

interface Streak {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  t: number;
  life: number;
  w: number;
  color: number;
}

class GristView implements LevelView<GristArena> {
  enemyArt = {};
  private stoneOut: Sprite;
  private stoneIn: Sprite;
  private stoneTex: Texture[] = [];
  private wall = new Graphics();
  private props = new Container();
  private gears: Sprite[] = [];
  private lamps: Sprite[] = [];
  private hopper: Sprite;
  private glowG = new Graphics();
  private floorG = new Graphics();
  private markG = new Graphics();
  private figure = new Container();
  private parts = {} as Record<Part, Sprite>;
  private eyes: Sprite;
  private shadow: Sprite;
  private clouds = new Map<number, CloudV>();
  private streaks: Streak[] = [];
  private walk = 0;
  private lastX = 0;
  private lastY = 0;
  private landed = false;
  private lastRig: Rig | null = null;
  private lastFace = 1;
  /** Crumbling remains after the defeat. */
  private corpse: { c: Container; x: number; y: number; t: number } | null = null;
  private reverseT = 0;
  private lastDir = 1;
  private ashT = 0;
  private chuteShake = 0;

  constructor(private ctx: ViewCtx) {
    const L = ctx.layers;
    const at = ctx.atlas;
    // the stone: two pieces turning under everything
    const mk = (inner: boolean): Sprite => {
      const t = new Texture({ source: new CanvasSource({ resource: paintStone(inner, STONE_SCALE), resolution: STONE_SCALE }) });
      this.stoneTex.push(t);
      const s = new Sprite(t);
      s.anchor.set(0.5);
      return s;
    };
    this.stoneOut = mk(false);
    this.stoneIn = mk(true);
    L.decals.addChild(this.stoneOut, this.stoneIn, this.floorG);
    // the mill around it
    this.drawWall();
    L.rimDecor.addChild(this.wall, this.props);
    this.buildProps();
    this.hopper = new Sprite(at.get('grist_hopper'));
    this.hopper.position.set(0, HOPPER_Y);
    this.hopper.zIndex = HOPPER_Y;
    L.ents.addChild(this.hopper);
    // glows on the floor and the marks of lingering danger
    this.glowG.blendMode = 'add';
    L.groundFx.addChild(this.glowG);
    L.top.addChildAt(this.markG, 0);
    // Grist
    this.shadow = new Sprite(at.get('grist_shadow'));
    this.shadow.anchor.set(0.5);
    this.figure.addChild(this.shadow);
    for (const p of PARTS) {
      const s = new Sprite(at.get(TEX[p]));
      this.parts[p] = s;
      this.figure.addChild(s);
    }
    this.eyes = new Sprite(at.get('grist_eye'));
    this.eyes.blendMode = 'add';
    this.figure.addChild(this.eyes);
    this.figure.visible = false;
    L.ents.addChild(this.figure);
  }

  private drawWall(): void {
    const g = this.wall;
    // the dark beyond the stone, and the stone kerb around it
    g.circle(0, 0, G.R + 420).stroke({ width: 820, color: C.char0, alpha: 0.55 });
    g.circle(0, 0, G.R + 16).stroke({ width: 34, color: 0x3a2f28 });
    g.circle(0, 0, G.R + 1).stroke({ width: 4, color: C.char0 });
    g.circle(0, 0, G.R + 32).stroke({ width: 3, color: 0x55473c, alpha: 0.8 });
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * TAU;
      g.moveTo(Math.cos(a) * (G.R + 2), Math.sin(a) * (G.R + 2))
        .lineTo(Math.cos(a) * (G.R + 32), Math.sin(a) * (G.R + 32))
        .stroke({ width: 2, color: C.char0, alpha: 0.7 });
    }
    // the timber wall: a ring of planks behind the kerb
    g.circle(0, 0, G.R + 120).stroke({ width: 150, color: 0x2a1d14, alpha: 0.9 });
    for (let k = 0; k < 120; k++) {
      const a = (k / 120) * TAU;
      g.moveTo(Math.cos(a) * (G.R + 46), Math.sin(a) * (G.R + 46))
        .lineTo(Math.cos(a) * (G.R + 195), Math.sin(a) * (G.R + 195))
        .stroke({ width: 1.5, color: 0x150e0a, alpha: 0.8 });
    }
  }

  private buildProps(): void {
    const at = this.ctx.atlas;
    const add = (tex: string, x: number, y: number, s = 1, rot = 0): Sprite => {
      const sp = new Sprite(at.get(tex));
      sp.position.set(x, y);
      sp.scale.set(s);
      sp.rotation = rot;
      this.props.addChild(sp);
      return sp;
    };
    // posts around the north half (the south wall is below the camera's eye)
    for (let k = 0; k < 9; k++) {
      const a = Math.PI + (k + 0.5) * (Math.PI / 9);
      if (Math.abs(a - Math.PI * 1.5) < 0.25) continue; // the hopper stands there
      const r = G.R + 52;
      add('grist_post', Math.cos(a) * r, Math.sin(a) * r, 0.9);
      if (k % 2 === 0) {
        const l = add('grist_lantern', Math.cos(a) * r + 14, Math.sin(a) * r - 118, 1);
        const glow = new Sprite(at.get('glow'));
        glow.anchor.set(0.5);
        glow.blendMode = 'add';
        glow.tint = C.ember2;
        glow.position.set(l.x, l.y + 26);
        glow.scale.set(1.8);
        this.ctx.layers.add.addChild(glow);
        this.lamps.push(glow);
      }
    }
    // the great gears that the stone drives, east and west
    for (const sx of [-1, 1]) {
      const gear = add('grist_gear', sx * (G.R + 110), -60, 1.3);
      this.gears.push(gear);
    }
    add('grist_sacks', -250, -G.R - 64, 1.1);
    add('grist_sacks', 260, -G.R - 60, 1, 0.05);
    add('grist_sacks', -G.R - 90, 200, 1, 0.4);
    add('grist_sacks', G.R + 96, 220, 1, -0.3);
  }

  reset(_sim: Sim): void {
    for (const cv of this.clouds.values()) cv.c.destroy({ children: true });
    this.clouds.clear();
    this.streaks.length = 0;
    this.corpse?.c.destroy({ children: true });
    this.corpse = null;
    this.landed = false;
    this.walk = 0;
    this.figure.visible = false;
  }

  update(sim: Sim, a: GristArena, dt: number, cull: Cull, low: boolean, time: number): void {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    // the stone turns
    this.stoneOut.rotation = a.angOut;
    this.stoneIn.rotation = a.angIn;
    for (let i = 0; i < this.gears.length; i++) this.gears[i].rotation = -a.angOut * 4.6 * (i === 0 ? 1 : -1);
    for (let i = 0; i < this.lamps.length; i++) this.lamps[i].alpha = 0.32 + Math.sin(time * 7 + i * 2.3) * 0.05 + Math.sin(time * 17 + i) * 0.04;
    if (a.dir !== this.lastDir) {
      this.lastDir = a.dir;
      this.reverseT = 1.2;
    }
    if (this.reverseT > 0) this.reverseT -= dt;

    const fg = this.floorG;
    const gg = this.glowG;
    const mg = this.markG;
    fg.clear();
    gg.clear();
    mg.clear();
    const pulse = 0.75 + Math.sin(time * 14) * 0.25;

    // flaring furrows: the carved groove itself catches fire under the mark
    for (const z of sim.hazards) {
      if (z.kind !== HZ.groove) continue;
      const p = Math.min(1, z.t / z.warn);
      gg.moveTo(z.x, z.y).lineTo(z.x2, z.y2).stroke({ width: 26, color: C.ember1, alpha: 0.12 + 0.3 * p });
      gg.moveTo(z.x, z.y).lineTo(z.x2, z.y2).stroke({ width: 8, color: C.ember3, alpha: (0.25 + 0.55 * p) * pulse });
      if (!low && Math.random() < dt * 30 * p) {
        const u = Math.random();
        fx.part(at.get('dot'), z.x + (z.x2 - z.x) * u, z.y + (z.y2 - z.y) * u, (Math.random() - 0.5) * 30, -30 - Math.random() * 40, 0.5, C.ember3, 1.3, 0, 1, -20);
      }
    }
    // the chute: a mark first (the engine draws it), the hopper rattles; then a river of burning ash
    let chuteMark: Hazard | null = null;
    for (const z of sim.hazards) if (z.kind === HZ.chute) chuteMark = z;
    this.chuteShake = chuteMark ? Math.min(1, chuteMark.t / chuteMark.warn) : Math.max(0, this.chuteShake - dt * 3);
    this.hopper.x = this.chuteShake > 0 ? Math.sin(time * 70) * 2.2 * this.chuteShake : 0;
    if (chuteMark && !low && Math.random() < dt * 20) fx.part(at.get('grist_flake'), (Math.random() - 0.5) * 50, HOPPER_Y - 6, (Math.random() - 0.5) * 30, 40 + Math.random() * 60, 0.6, C.ash3, 1.4, 0.6, 1, 0, false, false, 1);
    if (a.burnT > 0) {
      const k = Math.min(1, a.burnT / 0.4) * Math.min(1, (G.BURN - a.burnT) / 0.2 + 0.3);
      const y0 = -G.CHUTE_R0;
      const y1 = -G.CHUTE_R1;
      const w = G.CHUTE_W;
      fg.poly([-w, y0, w, y0, w, y1, 0, y1 + w * 0.8, -w, y1]).fill({ color: C.char1, alpha: 0.78 * k });
      fg.poly([-w * 0.6, y0, w * 0.6, y0, w * 0.55, y1, -w * 0.55, y1]).fill({ color: 0x3a2a22, alpha: 0.7 * k });
      // embers flowing down the lane
      for (let i = 0; i < 9; i++) {
        const u = (time * 0.9 + i / 9) % 1;
        const y = y0 + (y1 - y0) * u;
        const x = Math.sin(i * 7.1 + time * 2) * w * 0.55;
        gg.circle(x, y, 9 + (i % 3) * 4).fill({ color: C.ember2, alpha: 0.35 * k });
      }
      gg.moveTo(0, y0).lineTo(0, y1).stroke({ width: w * 1.6, color: C.ember1, alpha: 0.16 * k * pulse });
      // the edges of the lane stay marked while it burns
      mg.moveTo(-w, y0).lineTo(-w, y1).stroke({ width: 3, color: C.danger, alpha: 0.75 * k });
      mg.moveTo(w, y0).lineTo(w, y1).stroke({ width: 3, color: C.danger, alpha: 0.75 * k });
      if (!low) {
        for (let n = 0; n < 2; n++) {
          if (Math.random() < dt * 40) {
            fx.part(at.get('grist_flake'), (Math.random() - 0.5) * w * 1.4, y0 + 10, (Math.random() - 0.5) * 30, 260 + Math.random() * 120, 1.6, Math.random() < 0.3 ? C.ember3 : C.ash3, 1.8, 1, 0.4, 0, false, false, 1);
          }
        }
        if (Math.random() < dt * 25) fx.part(at.get('dot'), (Math.random() - 0.5) * w * 1.6, y0 + Math.random() * (y1 - y0), (Math.random() - 0.5) * 20, -40 - Math.random() * 40, 0.7, C.ember2, 1.6, 0, 1);
      }
    }

    // the lever: arrows on the floor show the way the stone is about to run
    if (a.leverT > 0 || this.reverseT > 0) {
      const dirNew = a.leverT > 0 ? -a.dir : a.dir;
      const al = a.leverT > 0 ? 0.55 + 0.45 * Math.sin(time * 12) : this.reverseT / 1.2;
      this.arrows(mg, 420, dirNew, 6, time, al, C.hot);
      this.arrows(mg, 150, dirNew, 3, time, al, C.hot);
    }
    // the split: the seam is marked, then the two halves grind against each other
    if (a.splitWarn > 0 || a.splitT > 0) {
      const warn = a.splitWarn > 0;
      const k = warn ? 1 - a.splitWarn / G.SPLIT_WARN : Math.min(1, a.splitT / 0.5);
      const segs = 40;
      for (let i = 0; i < segs; i++) {
        if (warn && i % 2) continue;
        const a0 = (i / segs) * TAU + (warn ? time * 0.4 : 0);
        const a1 = a0 + TAU / segs;
        arcPath(mg, 0, 0, G.SEAM, a0, a1).stroke({ width: warn ? 4 : 5, color: warn ? C.hot : C.danger, alpha: warn ? 0.5 + 0.5 * pulse : 0.85 * k });
      }
      gg.circle(0, 0, G.SEAM).stroke({ width: 22, color: C.ember2, alpha: (warn ? 0.15 * k : 0.3 * k) * pulse });
      const dOut = warn ? a.dir : Math.sign(a.wOut) || a.dir;
      const dIn = warn ? -a.dir : Math.sign(a.wIn) || -a.dir;
      const al = warn ? 0.5 + 0.5 * Math.sin(time * 12) : 0.35;
      this.arrows(mg, 300, dOut, 5, time, al, C.hot);
      this.arrows(mg, 130, dIn, 3, time, al, C.hot);
      if (!warn && !low) {
        for (let n = 0; n < 3; n++) {
          if (Math.random() < dt * 50) {
            const ang = Math.random() * TAU;
            const x = Math.cos(ang) * G.SEAM;
            const y = Math.sin(ang) * G.SEAM;
            const tv = (Math.random() < 0.5 ? 1 : -1) * 160;
            fx.part(at.get('spark'), x, y, -Math.sin(ang) * tv, Math.cos(ang) * tv, 0.35, Math.random() < 0.5 ? C.ember3 : C.ember4, 1.2, 0.3, 3, 0, true);
          }
        }
      }
    }

    // choking clouds riding the floor
    for (const cv of this.clouds.values()) cv.seen = false;
    for (const cl of a.clouds) {
      let cv = this.clouds.get(cl.id);
      if (!cv) {
        const c = new Container();
        const puffs: Sprite[] = [];
        for (let i = 0; i < 4; i++) {
          const s = new Sprite(at.get('grist_puff'));
          s.anchor.set(0.5);
          s.rotation = i * 1.7;
          s.position.set(Math.cos(i * 1.9) * 18, Math.sin(i * 1.9) * 14);
          puffs.push(s);
          c.addChild(s);
        }
        this.ctx.layers.shots.addChild(c);
        cv = { c, puffs, seen: true };
        this.clouds.set(cl.id, cv);
      }
      cv.seen = true;
      const life = cl.t / cl.dur;
      const grow = Math.min(1, cl.t * 5);
      cv.c.position.set(cl.x, cl.y);
      cv.c.alpha = (life > 0.8 ? (1 - life) / 0.2 : 1) * 0.9;
      for (let i = 0; i < cv.puffs.length; i++) {
        const s = cv.puffs[i];
        s.rotation += dt * (0.4 + i * 0.15) * (i % 2 ? 1 : -1);
        s.scale.set(((cl.r / 50) * (0.75 + grow * 0.35) + Math.sin(time * 3 + i) * 0.04) * 0.9);
      }
      // the cloud's edge is marked while it can hurt
      const fade = life > 0.85 ? (1 - life) / 0.15 : 1;
      mg.circle(cl.x, cl.y, cl.r).fill({ color: C.danger, alpha: 0.07 * fade });
      const n = 18;
      for (let i = 0; i < n; i += 1) {
        const a0 = (i / n) * TAU + time * 0.8;
        arcPath(mg, cl.x, cl.y, cl.r, a0, a0 + TAU / n / 1.8).stroke({ width: 3, color: C.danger, alpha: 0.8 * fade });
      }
    }
    for (const [id, cv] of this.clouds) {
      if (!cv.seen) {
        // the cloud thins out into drifting flour
        if (!low) for (let i = 0; i < 6; i++) fx.part(at.get('grist_flake'), cv.c.x + (Math.random() - 0.5) * 80, cv.c.y + (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 40, -20 - Math.random() * 20, 0.9, C.flour, 1.4, 0.4, 1, 0, false, false, 1);
        cv.c.destroy({ children: true });
        this.clouds.delete(id);
      }
    }

    // streaks (groove eruptions, the chute's first burst)
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.t += dt;
      if (s.t >= s.life) {
        this.streaks.splice(i, 1);
        continue;
      }
      const k = 1 - s.t / s.life;
      gg.moveTo(s.x1, s.y1).lineTo(s.x2, s.y2).stroke({ width: s.w * (1 + (1 - k) * 0.6), color: s.color, alpha: 0.7 * k });
      gg.moveTo(s.x1, s.y1).lineTo(s.x2, s.y2).stroke({ width: s.w * 0.35, color: C.ember4, alpha: 0.9 * k });
    }

    // drifting ash over the whole mill
    if (!low) {
      this.ashT += dt;
      while (this.ashT > 0.05) {
        this.ashT -= 0.05;
        const x = cull.camX + (Math.random() * 2 - 1) * cull.hw;
        const y = cull.camY - cull.top + Math.random() * (cull.top + cull.bot);
        const ember = Math.random() < 0.18;
        fx.part(at.get(ember ? 'dot' : 'grist_flake'), x, y, 8 + Math.random() * 14, 14 + Math.random() * 18, 2.4 + Math.random() * 1.6, ember ? C.ember2 : Math.random() < 0.5 ? C.ash3 : C.ash4, ember ? 0.9 : 1.2, ember ? 0 : 0.8, 0.1, ember ? -6 : 0, false, ember, 1);
      }
    }

    // the defeat: the stone grinds to a halt while he crumbles to ash
    if (this.corpse) this.crumble(dt, low);
  }

  /** Curved arrows around a ring, sliding the way the floor will run. */
  private arrows(g: Graphics, r: number, dir: number, n: number, time: number, alpha: number, color: number): void {
    const span = 0.32 * (300 / r) ** 0.35;
    for (let i = 0; i < n; i++) {
      const base = (i / n) * TAU + dir * ((time * 0.5) % (TAU / n));
      const a0 = base;
      const a1 = base + dir * span;
      arcPath(g, 0, 0, r, Math.min(a0, a1), Math.max(a0, a1)).stroke({ width: 7, color: C.char0, alpha: alpha * 0.5 });
      arcPath(g, 0, 0, r, Math.min(a0, a1), Math.max(a0, a1)).stroke({ width: 4, color, alpha });
      // the head
      const hx = Math.cos(a1) * r;
      const hy = Math.sin(a1) * r;
      const tx = -Math.sin(a1) * dir;
      const ty = Math.cos(a1) * dir;
      const nx = Math.cos(a1);
      const ny = Math.sin(a1);
      g.poly([hx + tx * 16, hy + ty * 16, hx + nx * 11, hy + ny * 11, hx - nx * 11, hy - ny * 11]).fill({ color, alpha });
    }
  }

  drawSpecial(e: Enemy, sim: Sim, a: GristArena, dt: number, time: number): boolean {
    if (e.kind !== 'grist') return false;
    const gs = a.gs;
    if (!gs) return false;
    const f = this.figure;
    f.visible = true;
    let pose: Pose = gs.pose;
    let t = gs.poseT;
    let x = e.x;
    let y = e.y;
    let z = e.y;
    let alpha = 1;
    if (gs.mode === 'intro') {
      // climbs out of the hopper in a cloud of ash, leaps down and roars
      const bt = gs.bt;
      const up = ease(bt / 1.5);
      const jump = ease((bt - 1.6) / 0.65);
      pose = bt < 2.3 ? 'idle' : 'roar';
      t = bt - 2.3;
      const topY = HOPPER_Y - 150;
      if (bt < 1.6) {
        x = 0;
        y = HOPPER_Y - 40 + (topY - (HOPPER_Y - 40)) * up;
        z = HOPPER_Y - 1;
        alpha = Math.min(1, bt * 3);
      } else if (bt < 2.3) {
        x = 0;
        y = topY + (e.y - topY) * jump - Math.sin(jump * Math.PI) * 90;
        z = jump > 0.25 ? e.y : HOPPER_Y - 1;
      }
      if (bt >= 2.3 && !this.landed) {
        this.landed = true;
        this.land(e.x, e.y);
      }
      if (bt < 1.6 && Math.random() < dt * 14) {
        this.ctx.fx.part(this.ctx.atlas.get('grist_puff'), (Math.random() - 0.5) * 160, HOPPER_Y - 190 + (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 50, -30 - Math.random() * 30, 1.2, Math.random() < 0.3 ? C.ash2 : C.ash3, 0.5, 1.1, 1, 0, false, false, 1);
      }
    } else {
      this.landed = true;
    }
    if (pose === 'walk') this.walk += Math.hypot(e.x - this.lastX, e.y - this.lastY);
    this.lastX = e.x;
    this.lastY = e.y;
    const R = rig(pose, t, time, this.walk);
    this.lastRig = R;
    this.lastFace = e.face;
    this.apply(R, e.flash > 0);
    f.position.set(x, y);
    f.zIndex = z;
    f.scale.set(e.face, 1);
    f.alpha = alpha;
    this.shadow.visible = gs.mode !== 'intro' || gs.bt > 2.1;
    return true;
  }

  /** Places the parts of a rig on the figure. */
  private apply(R: Rig, flash: boolean): void {
    const at = this.ctx.atlas;
    const f = this.figure;
    this.shadow.position.set(0, 2);
    this.shadow.scale.set(1.25 + R.lift * 0.004, 1.1);
    for (const p of PARTS) {
      const s = this.parts[p];
      const xf = R[p];
      s.visible = xf.show;
      const name = TEX[p];
      s.texture = at.get(flash && at.has(name + '_f') ? name + '_f' : name);
      s.position.set(xf.x, xf.y);
      s.rotation = xf.rot;
      s.scale.set(xf.sx, xf.sy);
      // the back limbs sit in shade
      s.tint = flash ? 0xffffff : p === 'legB' || p === 'armB' ? 0xb8aca2 : 0xffffff;
    }
    // draw order: back to front
    const ord = order(R);
    let i = 1;
    for (const p of ord) f.setChildIndex(this.parts[p], i++);
    f.setChildIndex(this.eyes, f.children.length - 1);
    this.eyes.position.set(R.eyeX, R.eyeY);
    this.eyes.alpha = R.eye;
    this.eyes.scale.set(1 + R.eye * 0.2);
  }

  endSpecial(): void {
    // nothing pooled: the one figure hides itself when the boss is gone
  }

  private land(x: number, y: number): void {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    this.ctx.renderer.shake(8, 0.35);
    fx.tween(at.get('ring'), x, y, 0.5, C.ash3, 0.3, 2.6, 0.9, 0, 0.45);
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * TAU;
      fx.part(at.get('grist_puff'), x + Math.cos(ang) * 30, y + Math.sin(ang) * 12, Math.cos(ang) * 160, Math.sin(ang) * 60, 0.9, C.ash3, 0.4, 0.9, 3, 0, false, false, 1);
    }
  }

  hazardObject(z: Hazard, p: number, time: number): { tex: string; x: number; y: number; scale: number; rot: number; alpha: number } | null {
    if (z.kind !== HZ.sack) return null;
    // the sack flies from his hand and lands on the mark, then sits there until it bursts
    const u = Math.min(1, p / 0.7);
    const x = z.x2 + (z.x - z.x2) * u;
    const y = z.y2 + (z.y - z.y2) * u - Math.sin(u * Math.PI) * 170;
    const wob = u >= 1 ? Math.sin(time * 30) * 0.08 * (p - 0.7) / 0.3 : time * 9;
    return { tex: 'grist_sack', x, y, scale: 1.2 + (u >= 1 ? (p - 0.7) * 0.6 : 0), rot: wob, alpha: 1 };
  }

  event(ev: SimEvent, sim: Sim, low: boolean, calm: boolean): boolean {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const R = this.ctx.renderer;
    switch (ev.t) {
      case 'm': {
        if (!ev.k.startsWith('grist_')) return false;
        switch (ev.k) {
          case 'grist_burn':
            // the gate gives: ash bursts down the lane
            this.streaks.push({ x1: 0, y1: -G.CHUTE_R0, x2: 0, y2: -G.CHUTE_R1, t: 0, life: 0.4, w: G.CHUTE_W * 2, color: C.ember2 });
            R.shake(5, 0.25);
            if (!low) fx.burst(0, HOPPER_Y, 16, C.ember3, 260, 0.5, 1.6, 300);
            break;
          case 'grist_cloud':
            fx.tween(at.get('ring'), ev.x, ev.y, 0.4, C.flour, 0.3, ev.a / 56, 0.9, 0, 1, false);
            if (!low) for (let i = 0; i < 10; i++) fx.part(at.get('grist_flake'), ev.x, ev.y, (Math.random() - 0.5) * 300, (Math.random() - 0.5) * 300, 0.6, C.flour, 1.6, 0.5, 3, 0, false, false, 1);
            R.shake(3, 0.15);
            break;
          case 'grist_reverse':
            R.shake(6, 0.3);
            break;
          case 'grist_split':
            R.shake(7, 0.4);
            if (!calm) fx.screenFlash(0.18, C.ember2, 0, 0);
            break;
          case 'grist_throw':
            fx.tween(at.get('ring'), ev.x, ev.y, 0.3, C.ash4, 0.2, 1.2, 0.9, 0, 0.6, false);
            if (!low) for (let i = 0; i < 8; i++) fx.part(at.get('grist_puff'), ev.x, ev.y, Math.cos(ev.a + Math.PI + (Math.random() - 0.5)) * 120, Math.sin(ev.a + Math.PI + (Math.random() - 0.5)) * 120, 0.5, C.ash3, 0.2, 0.5, 3, 0, false, false, 1);
            R.shake(4, 0.15);
            break;
          case 'grist_phase':
            R.shake(8, 0.5);
            break;
          default:
            break;
        }
        return true;
      }
      case 'hazardHit': {
        if (ev.kind < 600 || ev.kind >= 700) return false;
        if (ev.kind === HZ.groove) {
          this.streaks.push({ x1: ev.x, y1: ev.y, x2: ev.x2, y2: ev.y2, t: 0, life: 0.45, w: 30, color: C.ember2 });
          if (!low) {
            for (let i = 0; i < 8; i++) {
              const u = Math.random();
              fx.part(at.get('spark'), ev.x + (ev.x2 - ev.x) * u, ev.y + (ev.y2 - ev.y) * u, (Math.random() - 0.5) * 200, -80 - Math.random() * 120, 0.5, C.ember3, 1.3, 0.3, 2, 300, true);
            }
          }
          R.shake(2.5, 0.12);
        } else if (ev.kind === HZ.sack) {
          fx.tween(at.get('glow'), ev.x, ev.y, 0.3, C.flour, ev.r / 24, ev.r / 12, 0.5, 0, 1, 'ground');
          if (!low) for (let i = 0; i < 6; i++) fx.part(at.get('grist_puff'), ev.x, ev.y, (Math.random() - 0.5) * 160, (Math.random() - 0.5) * 120, 0.6, C.flour, 0.4, 0.9, 3, 0, false, false, 1);
        } else if (ev.kind === HZ.chute) {
          if (!low) fx.burst(0, -G.CHUTE_R0 * 0.6, 12, C.ember2, 300, 0.4, 1.5, 0);
        }
        return true;
      }
      case 'death': {
        if (ev.kind !== 'grist') return false;
        this.startCrumble(ev.x, ev.y);
        return true;
      }
      case 'bossDown':
        return sim.boss === null && this.corpse !== null;
      default:
        return false;
    }
  }

  /** Copies his last pose into a statue of ash that cracks and falls apart. */
  private startCrumble(x: number, y: number): void {
    const at = this.ctx.atlas;
    const R = this.lastRig ?? rig('idle', 0, 0);
    const c = new Container();
    for (const p of order(R)) {
      const xf = R[p];
      if (!xf.show) continue;
      const s = new Sprite(at.get(TEX[p]));
      s.position.set(xf.x, xf.y);
      s.rotation = xf.rot;
      s.scale.set(xf.sx, xf.sy);
      (s as Sprite & { _p?: string })._p = p;
      c.addChild(s);
    }
    c.position.set(x, y);
    c.scale.set(this.lastFace, 1);
    c.zIndex = y;
    this.ctx.layers.ents.addChild(c);
    this.figure.visible = false;
    this.corpse = { c, x, y, t: 0 };
    this.ctx.renderer.shake(10, 0.6);
  }

  private crumble(dt: number, low: boolean): void {
    const k = this.corpse!;
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    k.t += dt;
    const t = k.t;
    // 0-0.9: he shudders and greys; 0.9-2.6: he falls to ash from the top down
    const grey = Math.min(1, t / 0.9);
    const shade = Math.round(255 - grey * 120);
    const tint = (shade << 16) | (Math.round(shade * 0.96) << 8) | Math.round(shade * 0.92);
    k.c.x = k.x + (t < 0.9 ? Math.sin(t * 80) * 2.5 : 0);
    const fall = Math.max(0, (t - 0.9) / 1.7);
    for (const s of k.c.children as (Sprite & { _p?: string })[]) {
      s.tint = tint;
      const top = s._p === 'body' || s._p === 'lever' || s._p === 'armF' || s._p === 'armB';
      const f = top ? fall * 1.15 : Math.max(0, fall - 0.25) * 1.3;
      s.alpha = Math.max(0, 1 - f);
      s.y += f > 0 ? dt * 40 * f : 0;
    }
    if (!low && t > 0.6 && t < 2.8 && Math.random() < dt * 40) {
      fx.part(at.get('grist_flake'), k.x + (Math.random() - 0.5) * 110, k.y - Math.random() * 150 * Math.max(0.1, 1 - fall), (Math.random() - 0.5) * 40, 30 + Math.random() * 50, 1.2, Math.random() < 0.15 ? C.ember3 : C.ash3, 2, 1, 1, 60, false, false, 1);
      if (Math.random() < 0.3) fx.part(at.get('grist_puff'), k.x + (Math.random() - 0.5) * 90, k.y - Math.random() * 60, (Math.random() - 0.5) * 60, -10, 1.0, C.ash2, 0.3, 0.8, 1, 0, false, false, 1);
    }
    if (t > 3.2) {
      k.c.destroy({ children: true });
      this.corpse = null;
    }
  }

  focus(sim: Sim): [number, number] | null {
    if (this.corpse) return [this.corpse.x, this.corpse.y - 60];
    const b = sim.boss;
    if (b && b.kind === 'grist' && b.age < 2.8) return [0, HOPPER_Y + 120];
    return null;
  }

  destroy(): void {
    for (const cv of this.clouds.values()) cv.c.destroy({ children: true });
    this.clouds.clear();
    this.corpse?.c.destroy({ children: true });
    this.corpse = null;
    for (const s of this.lamps) s.destroy();
    this.lamps.length = 0;
    this.stoneOut.destroy();
    this.stoneIn.destroy();
    for (const t of this.stoneTex) t.destroy(true);
    this.stoneTex.length = 0;
    this.floorG.destroy();
    this.glowG.destroy();
    this.markG.destroy();
    this.wall.destroy();
    this.props.destroy({ children: true });
    this.hopper.destroy();
    this.figure.destroy({ children: true });
  }
}

export const GRIST_VIEW: LevelViewDef<GristArena> = {
  background: 0x140d0a,
  sprites: gristSprites,
  groundTile: paintFloorTile,
  vignette: paintVignette,
  danger: { fill: C.danger, hot: C.hot },
  heroLight: { tint: 0xffc98a, scale: 1.15, alpha: 0.45 },
  create: (ctx: ViewCtx) => new GristView(ctx),
};

/** The furrow angles the stone is carved with (art and sim agree). */
export const GRIST_FURROWS = FURROWS;

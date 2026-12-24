// How the Millstone looks: the stone itself turns under everything (two
// canvases, the outer ring and the inner disc, rotated every frame by the
// simulation's angles), the hopper and its chute on the north rim, the mill's
// timber walls and gears, drifting ash, and Grist as a rig of animated parts.
//
// Two colours carry the fight. Chalk is the way the stone runs: streaks that
// chase each other round it all the time, chevrons at Wick's feet, and great
// arrows under him when that way is about to change. Ember is what burns.
import { arcPath } from '../../arc';
import { CanvasSource, Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, ViewCtx } from '../../../types';
import type { LevelView, LevelViewDef } from '../../contract';
import { FURROWS, gristSprites, paintFloorTile, paintStone, paintVignette } from './art';
import { order, rig, type Rig } from './rig';
import { G, HZ, floorVel, ringOf, type GristArena, type Pose } from './sim';

const TAU = Math.PI * 2;
const C = {
  danger: 0xff5a1f,
  hot: 0xffc46b,
  ember0: 0x7a2410,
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
/** The chalk streaks: [radius, how many, ring (0 inner disc, 1 outer ring)]. */
const FLOW: readonly (readonly [number, number, number])[] = [
  [92, 3, 0],
  [172, 4, 0],
  [262, 5, 1],
  [352, 7, 1],
  [450, 8, 1],
  [560, 14, 1],
];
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
  // he stands on the north rim: Wick in the far south and his head both have to fit
  readonly zoomFar = 0.63;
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
  private flowG = new Graphics();
  /** How far the chalk streaks have run (they outpace the stone, so the eye catches them). */
  private runIn = 0;
  private runOut = 0;
  /** 1 while the mill works; runs down to 0 once he has fallen (the simulation stops there, the stone should not). */
  private run = 1;
  private coastIn = 0;
  private coastOut = 0;
  private clank = 0;
  private arrowR = 300;
  private markG = new Graphics();
  private figure = new Container();
  /** Everything above the hopper's lip: what shows of him while he is still inside it. */
  private lip = new Graphics();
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
  private corpse: { c: Container; heap: Sprite; eyes: Sprite; x: number; y: number; t: number } | null = null;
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
    L.decals.addChild(this.stoneOut, this.stoneIn, this.flowG, this.floorG);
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
    this.lip.rect(-400, HOPPER_Y - 800, 800, 612).fill(0xffffff);
    this.lip.visible = false;
    L.ents.addChild(this.lip);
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
    for (const cv of this.clouds.values()) cv.c.destroy({ children: true, context: true });
    this.clouds.clear();
    this.streaks.length = 0;
    this.dropCorpse();
    this.runIn = this.runOut = 0;
    this.run = 1;
    this.coastIn = this.coastOut = 0;
    this.clank = 0;
    this.lastDir = 1;
    this.reverseT = 0;
    this.landed = false;
    this.walk = 0;
    this.figure.visible = false;
  }

  update(sim: Sim, a: GristArena, dt: number, cull: Cull, low: boolean, time: number): void {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    // the stone turns
    if (this.corpse) {
      // it drags to a halt, catching on itself as it goes
      const t = this.corpse.t;
      this.run = Math.max(0, 1 - t / 1.7) * (0.72 + 0.28 * Math.cos(t * 17));
      this.coastIn += a.wIn * this.run * dt;
      this.coastOut += a.wOut * this.run * dt;
    }
    const angOut = a.angOut + this.coastOut;
    this.stoneOut.rotation = angOut;
    this.stoneIn.rotation = a.angIn + this.coastIn;
    for (let i = 0; i < this.gears.length; i++) this.gears[i].rotation = -angOut * 4.6 * (i === 0 ? 1 : -1);
    for (let i = 0; i < this.lamps.length; i++) this.lamps[i].alpha = 0.32 + Math.sin(time * 7 + i * 2.3) * 0.05 + Math.sin(time * 17 + i) * 0.04;
    if (a.dir !== this.lastDir) {
      this.lastDir = a.dir;
      this.reverseT = 1.4;
      this.jolt(sim, low);
    }
    if (this.reverseT > 0) this.reverseT -= dt;

    const fg = this.floorG;
    const gg = this.glowG;
    const mg = this.markG;
    fg.clear();
    gg.clear();
    mg.clear();
    const pulse = 0.75 + Math.sin(time * 14) * 0.25;

    this.drawFlow(sim, a, dt, low, time);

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
      // It burns until it is gone: a bed of coals, brightest down the middle, with
      // licks of flame running along it. Never darker than the stone around it.
      const bed = [-w, y0, w, y0, w, y1, 0, y1 + w * 0.8, -w, y1];
      fg.poly(bed).fill({ color: C.ember1, alpha: 0.92 * k });
      fg.poly([-w * 0.74, y0, w * 0.74, y0, w * 0.74, y1, 0, y1 + w * 0.5, -w * 0.74, y1]).fill({ color: C.ember2, alpha: 0.9 * k });
      fg.poly([-w * 0.36, y0, w * 0.36, y0, w * 0.36, y1, 0, y1 + w * 0.25, -w * 0.36, y1]).fill({ color: C.ember3, alpha: (0.75 + 0.2 * pulse) * k });
      // dark clinker riding down it shows the flow without cooling it
      for (let i = 0; i < 12; i++) {
        const u = (time * 0.7 + i / 12) % 1;
        const x = Math.sin(i * 7.1) * w * 0.66;
        fg.ellipse(x, y0 + (y1 - y0) * u, 6 + (i % 3) * 3, 9 + (i % 3) * 4).fill({ color: C.ember0, alpha: 0.6 * k });
      }
      // tongues of flame along both edges and up the middle
      const tongues = low ? 9 : 18;
      for (let i = 0; i < tongues; i++) {
        const u = (i + 0.5) / tongues;
        const y = y0 + (y1 - y0) * u;
        const x = (i % 3 === 0 ? 0 : i % 3 === 1 ? -0.72 : 0.72) * w + Math.sin(time * 5 + i * 2.4) * 5;
        const h = 24 + 13 * Math.sin(time * 13 + i * 1.9);
        const tip = x + Math.sin(time * 11 + i) * 7;
        gg.moveTo(tip, y - h)
          .quadraticCurveTo(x - 1, y - h * 0.55, x - 9, y - 4)
          .quadraticCurveTo(x, y + 10, x + 9, y - 4)
          .quadraticCurveTo(x + 7, y - h * 0.45, tip, y - h)
          .fill({ color: i % 3 === 0 ? C.ember4 : C.ember3, alpha: 0.6 * k });
      }
      gg.moveTo(0, y0).lineTo(0, y1).stroke({ width: w * 2.5, color: C.ember2, alpha: 0.2 * k * pulse });
      // the edge of the lane is the edge of the harm
      mg.poly(bed).stroke({ width: 7, color: C.char0, alpha: 0.55 * k });
      mg.poly(bed).stroke({ width: 3.5, color: C.ember4, alpha: 0.95 * k });
      if (!low) {
        for (let n = 0; n < 2; n++) {
          if (Math.random() < dt * 40) {
            fx.part(at.get('grist_flake'), (Math.random() - 0.5) * w * 1.4, y0 + 10, (Math.random() - 0.5) * 30, 260 + Math.random() * 120, 1.6, Math.random() < 0.7 ? C.ember4 : C.ember0, 1.8, 1, 0.4, 0, false, false, 1);
          }
        }
        if (Math.random() < dt * 25) fx.part(at.get('dot'), (Math.random() - 0.5) * w * 1.6, y0 + Math.random() * (y1 - y0), (Math.random() - 0.5) * 20, -40 - Math.random() * 40, 0.7, C.ember2, 1.6, 0, 1);
      }
    }

    // the lever: great arrows sweep out under Wick, the way he is about to be carried
    const hr = Math.hypot(sim.hero.x, sim.hero.y);
    const ha = Math.atan2(sim.hero.y, sim.hero.x);
    this.arrowR += (Math.max(130, Math.min(530, hr)) - this.arrowR) * Math.min(1, dt * 6);
    if (a.leverT > 0) {
      const u = 1 - a.leverT / G.LEVER_WARN;
      const blink = u > 0.66 ? 0.84 + 0.16 * Math.sin(time * 26) : 1;
      this.greatArrows(mg, this.arrowR, ha, -a.dir, ease(u * 1.25), blink);
      // the ratchet: a tooth at each third, with a jolt through the stone
      const tooth = Math.floor(u * 3);
      if (tooth > this.clank) {
        this.clank = tooth;
        this.ctx.renderer.shake(4, 0.12);
        const b = sim.boss;
        if (b && !low) fx.burst(b.x + b.face * 84, b.y - 12, 10, C.ember3, 220, 0.4, 1.3, 400);
      }
    } else {
      this.clank = 0;
      if (this.reverseT > 0) {
        const k = this.reverseT / 1.4;
        this.greatArrows(mg, this.arrowR, ha + a.dir * (1 - k) * 0.7, a.dir, 1, ease(k * 1.6));
      }
    }
    // the split: the seam is marked, then the two halves grind against each other.
    // Crossing it throws but does not hurt, so it is chalk and iron, with ember only as sparks.
    if (a.splitWarn > 0 || a.splitT > 0) {
      const warn = a.splitWarn > 0;
      const k = warn ? 1 - a.splitWarn / G.SPLIT_WARN : Math.min(1, a.splitT / 0.5);
      gg.circle(0, 0, G.SEAM).stroke({ width: 26, color: C.ember2, alpha: (warn ? 0.22 * k : 0.3 * k) * pulse });
      mg.circle(0, 0, G.SEAM).stroke({ width: 9, color: C.char0, alpha: 0.7 * k });
      // two saws, tooth against tooth, each running with its own half
      for (const [r, tip, run, dir] of [
        [G.SEAM + 4, 13, a.angOut * 1.6, warn ? a.dir : Math.sign(a.wOut) || a.dir],
        [G.SEAM - 4, -13, a.angIn * 1.6, warn ? -a.dir : Math.sign(a.wIn) || -a.dir],
      ] as const) {
        const n = 34;
        for (let i = 0; i < n; i++) {
          if (warn && i / n > k) break;
          const a0 = (i / n) * TAU + run;
          const a1 = a0 + (TAU / n) * 0.8 * dir;
          mg.moveTo(Math.cos(a0) * r, Math.sin(a0) * r)
            .lineTo(Math.cos(a1) * (r + tip), Math.sin(a1) * (r + tip))
            .lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
        }
        mg.stroke({ width: 3, color: C.chalk, alpha: warn ? 0.6 + 0.4 * pulse : 0.85 * k, join: 'round' });
      }
      if (warn) {
        const inner = ringOf(sim.hero.x, sim.hero.y) === 0;
        this.greatArrows(mg, inner ? 330 : Math.max(280, this.arrowR), ha, a.dir, ease(k * 1.2), 0.95);
        this.greatArrows(mg, 132, ha, -a.dir, ease(k * 1.2), 0.95);
      }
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
        cv.c.destroy({ children: true, context: true });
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

  /**
   * The turning of the stone, drawn so that one look is enough: chalk streaks
   * with a head and a thinning tail run round every ring the way it goes. They
   * are as long as the stone is quick, so they shrink to nothing as it stops
   * and stretch the other way once it reverses. Three chevrons at Wick's feet
   * show where it is taking him.
   */
  private drawFlow(sim: Sim, a: GristArena, dt: number, low: boolean, time: number): void {
    const g = this.flowG;
    g.clear();
    const wIn = a.wIn * this.run;
    const wOut = a.wOut * this.run;
    this.runIn += wIn * dt * 2.4;
    this.runOut += wOut * dt * 2.4;
    const quiet = a.leverT > 0 ? 0.4 : 1;
    // three passes, tail to head, each one stroke call for all streaks
    for (let pass = 0; pass < 3; pass++) {
      for (const [r, n0, ring] of FLOW) {
        const w = ring === 0 ? wIn : wOut;
        const k = Math.max(-1.2, Math.min(1.2, w / G.W));
        if (Math.abs(k) < 0.06) continue;
        const n = low ? Math.ceil(n0 / 2) : n0;
        const span = (Math.min(96, r * 0.62) / r) * k;
        const run = ring === 0 ? this.runIn : this.runOut;
        for (let i = 0; i < n; i++) {
          const head = (i / n) * TAU + r * 0.013 + run;
          const p0 = head - span * (1 - pass / 3);
          const p1 = head - span * (1 - (pass + 1) / 3);
          arcPath(g, 0, 0, r, p0, p1, p1 < p0);
        }
      }
      g.stroke({ width: 2 + pass * 1.6, color: C.chalk, alpha: (0.2 + pass * 0.2) * quiet });
    }
    for (const [r, n0, ring] of FLOW) {
      const w = ring === 0 ? wIn : wOut;
      const k = Math.max(-1.2, Math.min(1.2, w / G.W));
      if (Math.abs(k) < 0.2) continue;
      const n = low ? Math.ceil(n0 / 2) : n0;
      const run = ring === 0 ? this.runIn : this.runOut;
      for (let i = 0; i < n; i++) this.head(g, r, (i / n) * TAU + r * 0.013 + run, Math.sign(k), 17 * Math.abs(k), 10 * Math.abs(k));
    }
    g.fill({ color: C.chalk, alpha: 0.78 * quiet });
    // where it is taking him
    const h = sim.hero;
    if (sim.phase === 'defeat' || this.corpse) return;
    const [vx, vy] = floorVel(a, h.x, h.y);
    const v = Math.hypot(vx, vy);
    if (v < 14) return;
    const ux = vx / v;
    const uy = vy / v;
    for (let i = 0; i < 3; i++) {
      const u = (time * 1.5 + i / 3) % 1;
      const d = 24 + u * 40;
      const cx = h.x + ux * d;
      const cy = h.y + 4 + uy * d;
      const al = Math.sin(u * Math.PI) * Math.min(1, v / 50);
      const s = 8;
      g.moveTo(cx - ux * s - uy * s, cy - uy * s + ux * s)
        .lineTo(cx, cy)
        .lineTo(cx - ux * s + uy * s, cy - uy * s - ux * s);
      g.stroke({ width: 7, color: C.char0, alpha: 0.5 * al, cap: 'round', join: 'round' });
      g.moveTo(cx - ux * s - uy * s, cy - uy * s + ux * s)
        .lineTo(cx, cy)
        .lineTo(cx - ux * s + uy * s, cy - uy * s - ux * s);
      g.stroke({ width: 3.6, color: C.chalk, alpha: 0.95 * al, cap: 'round', join: 'round' });
    }
  }

  /** An arrowhead lying on a ring (path only: the caller fills it). */
  private head(g: Graphics, r: number, an: number, dir: number, len: number, half: number): void {
    const cx = Math.cos(an);
    const cy = Math.sin(an);
    const tx = -cy * dir * len;
    const ty = cx * dir * len;
    g.poly([cx * r + tx, cy * r + ty, cx * (r + half), cy * (r + half), cx * (r - half), cy * (r - half)]);
  }

  /** Three broad chalk arrows round a ring, one of them right under Wick. `grow` 0..1 sweeps them out. */
  private greatArrows(g: Graphics, r: number, mid: number, dir: number, grow: number, alpha: number): void {
    if (grow <= 0.02 || alpha <= 0.01) return;
    const span = Math.min(1.35, 215 / r) * grow;
    const full = Math.min(1.35, 215 / r);
    for (const [w, col, al, pad] of [
      [24, C.char0, 0.75, 7],
      [13, C.chalk, 1, 0],
    ] as const) {
      for (let i = 0; i < 3; i++) {
        const a0 = mid + (i / 3) * TAU - (dir * full) / 2;
        arcPath(g, 0, 0, r, a0, a0 + dir * span, dir < 0);
      }
      g.stroke({ width: w, color: col, alpha: al * alpha });
      for (let i = 0; i < 3; i++) {
        const a0 = mid + (i / 3) * TAU - (dir * full) / 2;
        this.head(g, r, a0 + dir * (span - pad / r), dir, 34 + pad * 2.4, 26 + pad * 1.4);
      }
      g.fill({ color: col, alpha: al * alpha });
    }
  }

  /** The stone is wrenched round the other way: everything lying on it jumps. */
  private jolt(sim: Sim, low: boolean): void {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    this.ctx.renderer.shake(9, 0.45);
    fx.tween(at.get('ring'), 0, 0, 0.7, C.chalk, 0.4, G.R / 57, 0.7, 0, 1, 'ground');
    for (let i = 0; i < (low ? 10 : 34); i++) {
      const an = Math.random() * TAU;
      const r = 80 + Math.random() * (G.R - 100);
      fx.part(at.get('grist_puff'), Math.cos(an) * r, Math.sin(an) * r, 0, -50 - Math.random() * 40, 0.7, C.ash4, 0.12, 0.42, 2, 60, false, false, 1);
    }
    if (!low) {
      // sparks off the iron hoop, on the side he can see
      const ha = Math.atan2(sim.hero.y, sim.hero.x);
      for (let i = 0; i < 26; i++) {
        const an = ha + (Math.random() - 0.5) * 2.4;
        const x = Math.cos(an) * (G.R - 6);
        const y = Math.sin(an) * (G.R - 6);
        fx.part(at.get('spark'), x, y, -y * 0.5 * sim.hero.face, x * 0.5 * sim.hero.face - 60, 0.5, C.ember3, 1.5, 0.3, 2, 200, true);
      }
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
    let inside = false;
    if (gs.mode === 'intro') {
      // climbs out of the hopper in a cloud of ash, leaps down and roars
      const bt = gs.bt;
      // (two shoves to free his shoulders, arms up as he jumps, both fists into the stone)
      const up = 0.55 * ease((bt - 0.35) / 0.4) + 0.45 * ease((bt - 0.95) / 0.45);
      const jump = Math.max(0, Math.min(1, (bt - 1.55) / 0.6));
      pose = bt < 1.5 ? 'idle' : bt < 2.45 ? 'pour' : 'roar';
      t = bt < 1.5 ? 0 : bt < 2.45 ? (bt < 2.15 ? 0.95 * ease((bt - 1.5) / 0.5) : 0.95 + (bt - 2.15)) : bt - 2.45;
      const topY = HOPPER_Y - 132;
      this.chuteShake = bt < 1.5 ? 1 : 0;
      if (bt < 1.55) {
        x = 0;
        y = HOPPER_Y - 40 + (topY - (HOPPER_Y - 40)) * up;
        z = HOPPER_Y - 1;
        alpha = bt < 0.3 ? 0 : 1;
        inside = true;
      } else if (bt < 2.15) {
        x = 0;
        y = topY + (e.y - topY) * jump - Math.sin(jump * Math.PI) * 110;
        inside = jump < 0.2;
        z = inside ? HOPPER_Y - 1 : e.y;
      }
      if (bt >= 2.15 && !this.landed) {
        this.landed = true;
        this.land(e.x, e.y);
      }
      if (bt < 1.5 && Math.random() < dt * 26) {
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
    if (this.lip.visible !== inside) {
      this.lip.visible = inside;
      f.mask = inside ? this.lip : null;
    }
    f.position.set(x, y);
    f.zIndex = z;
    f.scale.set(e.face, 1);
    f.alpha = alpha;
    this.shadow.visible = gs.mode !== 'intro' || gs.bt > 1.9;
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
            if (!calm) fx.screenFlash(0.14, C.chalk, sim.hero.x, sim.hero.y);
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
    const eyes = new Sprite(at.get('grist_eye'));
    eyes.blendMode = 'add';
    eyes.position.set(R.eyeX, R.eyeY);
    c.addChild(eyes);
    const heap = new Sprite(at.get('grist_heap'));
    heap.position.set(x, y + 4);
    heap.zIndex = y + 1;
    heap.scale.set(this.lastFace, 0.01);
    heap.visible = false;
    this.ctx.layers.ents.addChild(heap);
    this.figure.visible = false;
    this.corpse = { c, heap, eyes, x, y, t: 0 };
    this.ctx.renderer.shake(12, 0.7);
  }

  private dropCorpse(): void {
    const k = this.corpse;
    if (!k) return;
    if (!k.c.destroyed) k.c.destroy({ children: true, context: true });
    k.heap.destroy();
    this.corpse = null;
  }

  /**
   * 2.3 s. The stone drags to a halt under him. He goes grey and shakes, the
   * fire behind the sacking flares and dies, he falls to ash from the top down,
   * his lever keels over and rings on the stone, and the empty hood settles on
   * the heap he leaves.
   */
  private crumble(dt: number, low: boolean): void {
    const k = this.corpse!;
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const t0 = k.t;
    k.t += dt;
    const t = k.t;
    if (k.c.destroyed) return;
    const hit = (m: number): boolean => t >= m && t0 < m;
    const grey = Math.min(1, t / 0.55);
    const shade = Math.round(255 - grey * 105);
    const tint = (shade << 16) | (Math.round(shade * 0.96) << 8) | Math.round(shade * 0.91);
    k.c.x = k.x + (t < 0.7 ? Math.sin(t * 85) * (1.5 + t * 4) : 0);
    // his eyes: one flare, then out
    k.eyes.alpha = t < 0.45 ? 0.7 + t * 0.6 : Math.max(0, 1 - (t - 0.45) / 0.2);
    k.eyes.scale.set(t < 0.45 ? 1 + t * 3 : 2.3 - (t - 0.45) * 6);
    const fall = Math.max(0, (t - 0.65) / 1.05);
    for (const s of k.c.children as (Sprite & { _p?: string })[]) {
      if (s === k.eyes) continue;
      if (s._p === 'lever') {
        // iron does not turn to ash: it stands a moment, then goes over
        const u = Math.max(0, Math.min(1, (t - 0.85) / 0.5));
        s.rotation = 0.05 - 1.62 * u * u;
        s.y = (s.y * 6 + (t > 0.85 ? -8 : s.y)) / 7;
        continue;
      }
      s.tint = tint;
      const top = s._p === 'body' || s._p === 'armF' || s._p === 'armB';
      const f = Math.min(1, top ? fall : Math.max(0, fall - 0.4) * 1.7);
      s.alpha = 1 - ease(f);
      if (f > 0) {
        s.y += dt * 96 * f;
        s.scale.y = Math.max(0.25, s.scale.y - dt * 0.5);
        if (s._p === 'armB' || s._p === 'armF') s.rotation *= 1 - dt * 2.4;
      }
    }
    if (hit(1.35)) {
      this.ctx.renderer.shake(5, 0.2);
      if (!low) fx.burst(k.x - this.lastFace * 90, k.y - 6, 14, C.ember3, 240, 0.4, 1.4, 400);
    }
    if (hit(0.65)) {
      this.ctx.renderer.shake(7, 0.5);
      fx.tween(at.get('ring'), k.x, k.y, 0.7, C.ash3, 0.4, 3, 0.8, 0, 0.45);
    }
    // the heap grows as he comes down
    k.heap.visible = t > 0.8;
    const h = ease((t - 0.8) / 0.95);
    k.heap.scale.set(this.lastFace * (0.7 + 0.45 * h), Math.max(0.01, 1.15 * h));
    if (t > 0.5 && t < 1.9) {
      const n = low ? 14 : 75;
      const high = 175 * Math.max(0.12, 1 - fall);
      if (Math.random() < dt * n) fx.part(at.get('grist_flake'), k.x + (Math.random() - 0.5) * 120, k.y - Math.random() * high, (Math.random() - 0.5) * 60, 40 + Math.random() * 70, 1, Math.random() < 0.2 ? C.ember3 : C.ash4, 2.4, 1, 1, 80, false, false, 2);
      if (Math.random() < dt * n * 0.4) fx.part(at.get('grist_puff'), k.x + (Math.random() - 0.5) * 100, k.y - Math.random() * high * 0.8, (Math.random() - 0.5) * 90, 10, 0.9, Math.random() < 0.5 ? C.ash2 : C.ash3, 0.35, 0.95, 1, 0, false, false, 1);
    }
  }

  focus(sim: Sim): [number, number] | null {
    if (this.corpse) return [this.corpse.x, this.corpse.y - 50];
    const b = sim.boss;
    // the hopper first, then down with him as he jumps
    if (b && b.kind === 'grist' && b.age < G.INTRO) return b.age < 1.55 ? [0, HOPPER_Y - 175] : [b.x, b.y + 36];
    return null;
  }

  /** His boots and the crown of his hood, with room over it for his fists. */
  subjects(sim: Sim): [number, number][] {
    const b = sim.boss;
    if (!b) return [];
    return [
      [b.x, b.y + 10],
      [b.x, b.y - 195],
    ];
  }

  destroy(): void {
    for (const cv of this.clouds.values()) cv.c.destroy({ children: true, context: true });
    this.clouds.clear();
    this.dropCorpse();
    for (const s of this.lamps) s.destroy();
    this.lamps.length = 0;
    this.stoneOut.destroy();
    this.stoneIn.destroy();
    for (const t of this.stoneTex) t.destroy(true);
    this.stoneTex.length = 0;
    this.flowG.destroy();
    this.floorG.destroy();
    this.glowG.destroy();
    this.markG.destroy();
    this.wall.destroy();
    this.props.destroy({ children: true, context: true });
    this.hopper.destroy();
    this.figure.mask = null;
    this.lip.destroy();
    this.figure.destroy({ children: true, context: true });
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

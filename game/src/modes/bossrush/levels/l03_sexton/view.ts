// Level 3 view: the Belled Yard and Sexton Marrowbell.
//
// The one thing a player must read here is which bell rings next. So every
// bell in the ground carries the same clock (the whole edge of its circle is
// the fuse, drawn to one common scale: a shorter arc always rings sooner) and
// a gravedigger's tally in the soil: one stroke for the bells that ring next,
// two for the ones after them, three for the last. The tallies lie over
// everything else, and strokes fly off them when he tolls.
import { arcPath } from '../../arc';
import { Container, Graphics, Sprite } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, ViewCtx } from '../../../types';
import type { LevelView, LevelViewDef } from '../../contract';
import { headSpots, SCN, sextonGround, sextonSprites, sextonVignette } from './art';
import { HZ, ST, SX, isBell, type SextonArena } from './sim';

const TAU = Math.PI * 2;
const TOP = -Math.PI / 2;
const BOSS_SCALE = 1.2;
/** Seconds a thrown bell is in the air. */
const FLY = 0.45;
/** One lap of a bell's edge = the longest fuse, for every bell alike. */
const LAP = SX.fuses[2];
/** Bells whose time left differs by less than this ring "together". */
const TOGETHER = 0.4;

const bellTex = (k: number, hush: boolean): string => (hush ? 'sexton_hush_' : 'sexton_bell_') + (k === HZ.bellS ? 's' : k === HZ.bellM ? 'm' : 'l');
const bellSize = (k: number): number => (k === HZ.bellS ? 0.8 : k === HZ.bellM ? 1 : 1.28);
const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const seg = (t: number, a: number, b: number): number => ease((t - a) / (b - a));
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

interface Timer {
  t: number;
  fn: () => void;
}

/** What the marks remember about a bell between frames. */
interface Fuse {
  /** The burning edge as drawn (it snaps, visibly, when he tolls). */
  shown: number;
  /** 1 = rings next, 2 = after that, 3 = later still. */
  rank: number;
  rem: number;
  seen: boolean;
  x: number;
  y: number;
  /** Seconds since it was sown. */
  age: number;
  /** Strokes just struck off, and how fresh that is (1 fades to 0). */
  lost: number;
  pop: number;
}

/** Wick's flame on its way to a post. */
interface Leap {
  x0: number;
  y0: number;
  x: number;
  y: number;
  t: number;
}

interface Fall {
  hole: Sprite;
  body: Sprite;
  mask: Graphics;
  soul: Sprite;
  mound: Sprite;
  stone: Sprite;
  x: number;
  y: number;
  face: number;
  t: number;
  shut: boolean;
}

class SextonView implements LevelView<SextonArena> {
  enemyArt = {};
  private a: SextonArena | null = null;
  private time = 0;
  private decor = new Container();
  private decals = new Container();
  private floor = new Graphics();
  private marks = new Graphics();
  private air = new Graphics();
  /** The tallies: a layer of their own over every mark, so no ring ever crosses one. */
  private tallies = new Graphics();
  private leaps: Leap[] = [];
  private tollSeen = -99;
  private railS = new Graphics();
  private stones: { s: Sprite; x: number; y: number }[] = [];
  private posts: { s: Sprite; glow: Sprite; pool: Sprite; lit: boolean }[] = [];
  private mist: { s: Sprite; x: number; y: number; vx: number; ph: number; a: number }[] = [];
  /** Sprites placed straight into shared layers (destroyed one by one). */
  private loose: Sprite[] = [];
  private bells = new Map<number, Sprite>();
  private fuses = new Map<number, Fuse>();
  private order: Fuse[] = [];
  private seen = new Set<number>();
  private boss: Sprite;
  private bossGlow: Sprite;
  private bossPool: Sprite;
  private bossMask = new Graphics();
  private grave: Sprite | null = null;
  private heads = headSpots();
  private lastX = 0;
  private lastY = 0;
  private walkD = 0;
  private step = 0;
  private beat = 0;
  private slam = 9;
  private introT = 0;
  private leafT = 0;
  private fall: Fall | null = null;
  private timers: Timer[] = [];
  private built = false;

  constructor(private ctx: ViewCtx) {
    const L = ctx.layers;
    L.decals.addChild(this.decals);
    this.decals.addChild(this.floor);
    L.ents.addChild(this.decor);
    this.decor.sortableChildren = true;
    this.decor.zIndex = -9999;
    L.groundFx.addChild(this.marks);
    L.shots.addChild(this.air);
    // (the marks are drawn by the engine, above every layer a level is given: go over them)
    (L.top.parent ?? L.top).addChild(this.tallies);
    this.railS.zIndex = 5000;
    L.ents.addChild(this.railS);
    this.bossPool = this.mk('glow', L.groundFx, true);
    this.bossPool.tint = SCN.cold;
    this.boss = this.mk('sexton_stand', L.ents);
    L.ents.addChild(this.bossMask);
    this.bossGlow = this.mk('glow', L.ents, true);
    this.bossGlow.tint = SCN.cold;
    this.showBoss(false);
  }

  private tex(name: string) {
    return this.ctx.atlas.get(name);
  }

  /** Pixi keeps a sprite's old anchor when its texture changes: every frame here has its own. */
  private setTex(s: Sprite, name: string): void {
    const t = this.tex(name);
    if (s.texture === t) return;
    s.texture = t;
    s.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
  }

  private mk(name: string, parent: Container, add = false): Sprite {
    const t = this.tex(name);
    const s = new Sprite(t);
    s.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
    if (add) s.blendMode = 'add';
    parent.addChild(s);
    return s;
  }

  private showBoss(on: boolean): void {
    this.boss.visible = on;
    this.bossGlow.visible = on;
    this.bossPool.visible = on;
    if (!on) {
      this.boss.mask = null;
      this.bossMask.visible = false;
    }
  }

  // ------------------------------------------------------------- the yard

  private build(a: SextonArena): void {
    this.built = true;
    const L = this.ctx.layers;
    const R = SX.arenaR;
    const g = this.floor;
    // the moon lies across the yard from the north-west
    for (const [x, y, s, al] of [[-150, -190, 17, 0.3], [-90, -120, 9, 0.16], [210, 260, 9, 0.1]] as const) {
      const m = this.mk('glow', this.decals, true);
      m.tint = 0x7f92e6;
      m.position.set(x, y);
      m.scale.set(s, s * 0.8);
      m.alpha = al;
    }
    // worn paths: a round one past the lamps, and one down from the open grave
    const path = new Graphics();
    this.decals.addChild(path);
    path.circle(0, 0, SX.postRing).stroke({ width: 78, color: 0x3a2f33, alpha: 0.3 });
    path.circle(0, 0, SX.postRing).stroke({ width: 52, color: 0x51433f, alpha: 0.36 });
    path.moveTo(0, -200).quadraticCurveTo(34, -20, 0, SX.postRing).stroke({ width: 66, color: 0x3a2f33, alpha: 0.3 });
    path.moveTo(0, -200).quadraticCurveTo(34, -20, 0, SX.postRing).stroke({ width: 42, color: 0x51433f, alpha: 0.36 });
    // flagstones sunk in them
    for (let k = 0; k < 92; k++) {
      const an = (k / 92) * TAU;
      const r = SX.postRing + (((k * 53) % 40) - 20);
      this.flag(path, Math.cos(an) * r, Math.sin(an) * r, k);
    }
    for (let k = 0; k < 22; k++) {
      const u = k / 22;
      const x = 2 * u * (1 - u) * 34 + (((k * 29) % 30) - 15);
      this.flag(path, x, (1 - u) * (1 - u) * -200 + 2 * u * (1 - u) * -20 + u * u * SX.postRing, k + 7);
    }
    // two puddles, each with the moon in it
    for (const [x, y, s] of [[-128, 62, 1.15], [236, -118, 0.85]] as const) {
      const p = this.mk('sexton_puddle', this.decals);
      p.position.set(x, y);
      p.scale.set(s);
    }
    // the open grave he climbs from: its near lip just behind where he will stand
    this.grave = this.mk('sexton_grave', this.decals);
    this.grave.position.set(a.openGrave[0], a.openGrave[1] - 8);
    // graves: a low plot and a headstone at the head of each
    a.graves.forEach((gv, i) => {
      const plot = this.mk('sexton_mound', this.decals);
      plot.position.set(gv[0], gv[1] + 30);
      plot.scale.set(0.78, 0.55);
      this.addStone('sexton_stone_' + (i % 4), gv[0], gv[1], 1.25, 0xffffff);
    });
    // more old stones near the railing, for the look of a crowded yard
    for (let k = 0; k < 14; k++) {
      const an = (k / 14) * TAU + 0.21;
      const r = 520 + ((k * 37) % 50);
      const x = Math.cos(an) * r;
      const y = Math.sin(an) * r;
      if (a.posts.some((p) => Math.hypot(p.x - x, p.y - y) < 70)) continue;
      this.addStone('sexton_stone_' + ((k + 2) % 4), x, y, 1.1, 0xb4bce0);
    }
    this.railings(g, L.rim);
    // bare trees beyond the railings
    for (let k = 0; k < 13; k++) {
      const an = Math.PI * 0.94 + (k / 12) * Math.PI * 1.12;
      const r = R + 58 + ((k * 47) % 60);
      const t = this.mk('sexton_tree_' + (k % 2), L.rimDecor);
      t.position.set(Math.cos(an) * r, Math.sin(an) * r);
      t.scale.set((k % 3 === 0 ? -1 : 1) * (0.9 + ((k * 31) % 40) / 100), 0.95 + ((k * 17) % 30) / 100);
      this.loose.push(t);
    }
    // lamp-posts
    for (const p of a.posts) {
      const s = this.mk('sexton_post_off', this.decor);
      s.position.set(p.x, p.y);
      s.zIndex = p.y;
      const pool = this.mk('glow', L.groundFx, true);
      pool.position.set(p.x, p.y);
      pool.tint = SCN.warm;
      const glow = this.mk('glow', L.add, true);
      glow.position.set(p.x, p.y - 80);
      glow.tint = SCN.warm;
      this.loose.push(pool, glow);
      this.posts.push({ s, glow, pool, lit: false });
    }
    // moon-mist: thin over the middle of the yard, thick along the railings
    for (let k = 0; k < 16; k++) {
      const s = this.mk('sexton_mist', L.add, true);
      s.tint = SCN.mist;
      const edge = k >= 6;
      const an = ((k - 6) / 10) * TAU;
      const x = edge ? Math.cos(an) * (R - 20) : ((k * 211) % 1000) - 500;
      const y = edge ? Math.sin(an) * (R - 30) : ((k * 137) % 900) - 450;
      s.scale.set(edge ? 3.4 : 2.4 + (k % 3) * 0.6, edge ? 1.9 : 1.6);
      this.loose.push(s);
      this.mist.push({ s, x, y, vx: edge ? 0 : 6 + (k % 4) * 3, ph: k * 1.3, a: edge ? 0.2 : 0.09 });
    }
  }

  private flag(g: Graphics, x: number, y: number, k: number): void {
    const w = 8 + ((k * 13) % 7);
    g.ellipse(x + 1, y + 2, w, w * 0.62).fill({ color: 0x10131c, alpha: 0.5 });
    g.ellipse(x, y, w, w * 0.62).fill({ color: k % 3 ? 0x4d5268 : 0x626a86, alpha: 0.6 });
    g.ellipse(x - w * 0.2, y - w * 0.18, w * 0.5, w * 0.24).fill({ color: 0x99a3cc, alpha: 0.28 });
  }

  private addStone(tex: string, x: number, y: number, s: number, tint: number): void {
    const st = this.mk(tex, this.decor);
    st.position.set(x, y);
    st.scale.set(s);
    st.tint = tint;
    st.zIndex = y;
    this.stones.push({ s: st, x, y });
  }

  /** An iron railing that stands up: behind everyone to the north, in front of them to the south. */
  private railings(floor: Graphics, rim: Graphics): void {
    const R = SX.arenaR + 6;
    rim.clear();
    // the ground falls into shadow toward the railing, and is lost beyond it
    for (let k = 0; k < 5; k++) floor.circle(0, 0, R - 8 - k * 12).stroke({ width: 14, color: 0x0a1020, alpha: 0.13 });
    rim.circle(0, 0, R + 226).stroke({ width: 440, color: 0x0a0f1c, alpha: 0.72 });
    rim.circle(0, 0, R).stroke({ width: 12, color: 0x070a12, alpha: 0.9 });
    rim.circle(0, 0, R - 3).stroke({ width: 3, color: 0x4b5270, alpha: 0.9 });
    const n = 132;
    for (let k = 0; k < n; k++) {
      const an = (k / n) * TAU;
      const bn = ((k + 1) / n) * TAU;
      const x = Math.cos(an) * R;
      const y = Math.sin(an) * R;
      const x2 = Math.cos(bn) * R;
      const y2 = Math.sin(bn) * R;
      const south = Math.sin(an) > 0.02;
      const g = south ? this.railS : rim;
      const al = south ? 0.8 : 1;
      const big = k % 11 === 0;
      const h = big ? 62 : 48;
      for (const hh of [12, 38]) g.moveTo(x, y - hh).lineTo(x2, y2 - hh).stroke({ width: 4, color: 0x0c101a, alpha: al });
      g.moveTo(x, y).lineTo(x, y - h).stroke({ width: big ? 8 : 4, color: 0x0c101a, alpha: al });
      g.moveTo(x - 1, y - 2).lineTo(x - 1, y - h + 2).stroke({ width: big ? 2.4 : 1.4, color: 0x6e7bb0, alpha: al * 0.8 });
      g.poly([x - (big ? 6 : 4), y - h, x, y - h - (big ? 14 : 10), x + (big ? 6 : 4), y - h]).fill({ color: 0x0c101a, alpha: al });
      if (big) g.circle(x, y - h - 3, 2.6).fill({ color: 0xa9b4e8, alpha: al });
    }
  }

  reset(_sim: Sim): void {
    this.time = 0;
    this.timers.length = 0;
    this.fuses.clear();
    this.tallies.clear();
    this.leaps.length = 0;
    this.tollSeen = -99;
    this.beat = 0;
    this.slam = 9;
    this.introT = 0;
    this.showBoss(false);
    this.dropFall();
  }

  private after(t: number, fn: () => void): void {
    this.timers.push({ t, fn });
  }

  /** Clods of earth thrown up from a spot. */
  private clods(x: number, y: number, n: number, up: number, side: number, low: boolean, size = 0.9): void {
    const t = this.tex('sexton_clod');
    for (let k = 0; k < (low ? Math.ceil(n / 3) : n); k++) {
      this.ctx.fx.part(t, x + (Math.random() - 0.5) * 30, y - 4, (Math.random() - 0.5) * side, -up * (0.5 + Math.random() * 0.5), 0.5 + Math.random() * 0.35, 0xffffff, size * (0.6 + Math.random() * 0.6), 0.35, 1.1, 620, false, false, 6);
    }
  }

  // ------------------------------------------------------------ each frame

  update(sim: Sim, a: SextonArena, dt: number, cull: Cull, low: boolean, time: number): void {
    this.a = a;
    this.time = time;
    if (!this.built) this.build(a);
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      tm.t -= dt;
      if (tm.t <= 0) {
        this.timers.splice(i, 1);
        tm.fn();
      }
    }
    // headstones shiver when the yard wakes, and once more when he falls
    const wake = a.t - a.wakeT;
    for (const st of this.stones) {
      const j = wake >= 0 && wake < 1.4 ? Math.sin(time * 50 + st.x) * 2.4 * (1 - wake / 1.4) : 0;
      st.s.x = st.x + j;
    }
    this.drawPosts(a, dt, low, time);
    for (const m of this.mist) {
      m.x += m.vx * dt;
      if (m.x > 650) m.x -= 1300;
      m.s.position.set(m.x + (m.vx ? 0 : Math.sin(time * 0.17 + m.ph) * 40), m.y + Math.sin(time * 0.3 + m.ph) * 16);
      m.s.alpha = (low ? 0.5 : 1) * m.a * (1 + Math.sin(time * 0.4 + m.ph) * 0.3);
    }
    // a leaf or two always coming down
    if (!low && dt > 0) {
      this.leafT -= dt;
      if (this.leafT <= 0) {
        this.leafT = 0.16;
        const c = [0x6d4520, 0xa06d2a, 0xc9a04c][Math.floor(Math.random() * 3)];
        this.ctx.fx.part(this.tex('sexton_leaf'), cull.camX + (Math.random() * 2 - 1.2) * cull.hw, cull.camY - cull.top + Math.random() * (cull.top + cull.bot), 26 + Math.random() * 26, 26 + Math.random() * 20, 2.6, c, 0.9, 0.8, 0.1, 6, false, false, (Math.random() - 0.5) * 5);
      }
    }
    this.readFuses(sim, a, dt);
    this.drawBells(sim, a);
    this.drawLeaps(dt);
    this.drawTallies(dt, time);
    if (a.defeat && !this.fall) this.startFall(a);
    if (this.fall) this.runFall(this.fall, dt, low);
  }

  private drawPosts(a: SextonArena, dt: number, low: boolean, time: number): void {
    const g = this.marks;
    g.clear();
    a.posts.forEach((p, i) => {
      const v = this.posts[i];
      const lit = p.lit > 0;
      if (lit !== v.lit) {
        v.lit = lit;
        this.setTex(v.s, lit ? 'sexton_post_on' : 'sexton_post_off');
      }
      const left = p.lit / SX.postLit;
      const gutter = lit && p.lit < 1.5 ? 0.6 + Math.sin(time * 31) * 0.25 : 1;
      if (lit) {
        // the flame burns down: big when it catches, a bead when it goes
        v.glow.tint = SCN.warm;
        v.glow.alpha = (0.62 + Math.sin(time * 7 + i) * 0.06) * gutter;
        v.glow.scale.set(1 + 2.4 * left);
        v.pool.alpha = (0.2 + 0.28 * left) * gutter;
        v.pool.scale.set(5.4, 4.6);
        // the hush it casts, and its edge burning away with the time left
        g.circle(p.x, p.y, SX.hushR).fill({ color: SCN.warm, alpha: 0.06 });
        g.circle(p.x, p.y, SX.hushR).stroke({ width: 2, color: SCN.warm, alpha: 0.28 });
        const end = TOP + TAU * left;
        arcPath(g, p.x, p.y, SX.hushR, TOP, end).stroke({ width: 5, color: SCN.warm, alpha: 0.85 * gutter });
        g.circle(p.x + Math.cos(end) * SX.hushR, p.y + Math.sin(end) * SX.hushR, 5.5).fill({ color: 0xfff1cf, alpha: gutter });
      } else if (p.cool > 0) {
        // spent: a red bead in the glass and a thread of smoke, nothing that invites
        const u = p.cool / SX.postSmoulder;
        v.glow.tint = 0x9c5a4a;
        v.glow.alpha = 0.16 + 0.3 * u;
        v.glow.scale.set(0.45);
        v.pool.alpha = 0;
        arcPath(g, p.x, p.y + 2, 20, TOP, TOP + TAU * (1 - u)).stroke({ width: 3, color: 0x8b93b4, alpha: 0.5 });
        if (!low && Math.random() < dt * 7) this.ctx.fx.part(this.tex('glow'), p.x, p.y - 92, 6 + Math.random() * 8, -34, 1.3, 0x7e869c, 0.12, 0.5, 0.6, 0, false, false);
      } else {
        // ready: turning dashes mark how near he has to run
        v.glow.tint = SCN.warm;
        v.glow.alpha = 0.3 + Math.sin(time * 3 + i) * 0.1;
        v.glow.scale.set(0.8);
        v.pool.alpha = 0;
        for (let k = 0; k < 8; k++) arcPath(g, p.x, p.y + 2, SX.postReach, (k / 8) * TAU + time * 0.5, (k / 8 + 0.075) * TAU + time * 0.5).stroke({ width: 3, color: SCN.warm, alpha: 0.5 + Math.sin(time * 3 + i) * 0.14 });
      }
    });
    // silenced bells: a muffled grey mark, plainly not a danger
    for (const d of a.duds) {
      for (let k = 0; k < 14; k++) arcPath(g, d.x, d.y, SX.bellR, (k / 14) * TAU, ((k + 0.45) / 14) * TAU).stroke({ width: 1.6, color: 0x9aa2c8, alpha: 0.38 });
    }
  }

  /** Wick's flame jumping to a post: a bright bead on a short arc, with a tail. */
  private drawLeaps(dt: number): void {
    const g = this.air;
    for (let i = this.leaps.length - 1; i >= 0; i--) {
      const l = this.leaps[i];
      l.t += dt;
      const q = l.t / 0.24;
      if (q > 1.35) {
        this.leaps.splice(i, 1);
        continue;
      }
      for (let k = 6; k >= 0; k--) {
        const u = q - k * 0.07;
        if (u < 0 || u > 1) continue;
        const r = 11 - k * 1.3;
        const x = lerp(l.x0, l.x, u);
        const y = lerp(l.y0, l.y, u) - Math.sin(u * Math.PI) * 34;
        g.circle(x, y, r).fill({ color: k === 0 ? 0xfff1cf : SCN.warm, alpha: k === 0 ? 1 : 0.6 - k * 0.07 });
      }
    }
  }

  /** Works out which bells ring next, and lets the burning edges run (and snap, when he tolls). */
  private readFuses(sim: Sim, a: SextonArena, dt: number): void {
    for (const f of this.fuses.values()) f.seen = false;
    this.order.length = 0;
    for (const z of sim.hazards) {
      if (!isBell(z.kind)) continue;
      let f = this.fuses.get(z.id);
      const rem = Math.max(0, z.warn - z.t);
      if (!f) {
        f = { shown: Math.min(1, rem / LAP), rank: 0, rem, seen: true, x: z.x, y: z.y, age: 0, lost: 0, pop: 0 };
        this.fuses.set(z.id, f);
      }
      f.seen = true;
      f.rem = rem;
      f.age = z.t;
      const want = Math.min(1, rem / LAP);
      f.shown += (want - f.shown) * Math.min(1, dt * 16);
      this.order.push(f);
    }
    for (const [id, f] of this.fuses) if (!f.seen) this.fuses.delete(id);
    this.order.sort((p, q) => p.rem - q.rem);
    const tolled = a.tollT !== this.tollSeen && a.tollT > 0;
    let rank = 1;
    let first = this.order.length ? this.order[0].rem : 0;
    for (let i = 0; i < this.order.length; i++) {
      if (this.order[i].rem - first > TOGETHER) {
        rank++;
        first = this.order[i].rem;
      }
      const f = this.order[i];
      if (tolled && f.rank > 0) {
        // the count jumps with the sound of his bell
        f.lost = Math.max(0, f.rank - rank);
        f.pop = 1;
      }
      f.rank = rank;
    }
    if (a.tollT !== this.tollSeen) this.tollSeen = a.tollT;
  }

  // ----------------------------------------------------------------- bells

  private drawBells(sim: Sim, a: SextonArena): void {
    this.air.clear();
    this.seen.clear();
    for (const z of sim.hazards) if (isBell(z.kind)) this.bellSprite(z.id, z.kind, z.x, z.y, z.x2, z.y2, z.t, z.warn, false);
    for (const d of a.duds) this.bellSprite(d.id, d.kind, d.x, d.y, d.x, d.y, Math.max(FLY, d.t), d.warn, true);
    for (const [id, s] of this.bells) {
      if (!this.seen.has(id)) {
        s.destroy();
        this.bells.delete(id);
      }
    }
  }

  private bellSprite(id: number, kind: number, x: number, y: number, x0: number, y0: number, t: number, warn: number, hush: boolean): void {
    this.seen.add(id);
    let s = this.bells.get(id);
    if (!s) {
      s = this.mk('sexton_flybell', this.ctx.layers.ents);
      this.bells.set(id, s);
    }
    const sz = bellSize(kind);
    if (t < FLY) {
      // tossed underarm: a high arc, turning over, with a short bronze tail that dies behind it
      const q = t / FLY;
      const hy = y0 - 22;
      const high = 90 + Math.hypot(x - x0, y - y0) * 0.22;
      const at = (u: number): [number, number] => [lerp(x0, x, u), lerp(hy, y, u) - Math.sin(u * Math.PI) * high];
      this.setTex(s, 'sexton_flybell');
      const [px, py] = at(q);
      s.position.set(px, py);
      s.rotation = q * 11 * (x >= x0 ? 1 : -1);
      s.scale.set(sz * 1.05);
      s.zIndex = y + 400;
      s.alpha = 1;
      for (let k = 0; k < 6; k++) {
        const u0 = q - k * 0.05;
        const u1 = u0 - 0.05;
        if (u1 < 0) break;
        const [ax, ay] = at(u0);
        const [bx, by] = at(u1);
        this.air.moveTo(ax, ay).lineTo(bx, by).stroke({ width: (7 - k) * sz, color: k < 2 ? 0xffe9b0 : SCN.bell, alpha: 0.6 * (1 - k / 6), cap: 'round' });
      }
      return;
    }
    this.setTex(s, bellTex(kind, hush));
    const rem = warn - t;
    const land = Math.max(0, 1 - (t - FLY) / 0.25);
    const shake = !hush && rem < 1 ? Math.sin(this.time * 46 + id) * 0.2 * (1 - rem) : 0;
    s.rotation = shake;
    s.position.set(x, y);
    s.scale.set(1.15 * (1 + land * 0.25), 1.15 * (1 - land * 0.35));
    s.zIndex = y;
    s.alpha = hush ? 0.85 : 1;
  }

  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    // a dark bed under every mark, so its edge holds on moonlit grass, puddles and stone alike
    if (!isBell(z.kind)) g.circle(z.x, z.y, z.r).stroke({ width: 7, color: 0x0b0a14, alpha: 0.5 });
    if (z.kind === HZ.mound) {
      // a crack runs through the soil from his spade to each grave
      const u = Math.min(1, p * 2.4);
      g.moveTo(z.x2, z.y2);
      for (let k = 1; k <= 6; k++) {
        const q = (k / 6) * u;
        const off = k === 6 ? 0 : Math.sin(k * 5.1 + z.x2) * 7;
        g.lineTo(lerp(z.x2, z.x, q) + off, lerp(z.y2, z.y, q) + off * 0.6);
      }
      g.stroke({ width: 4, color: 0x0a0a12, alpha: 0.55 * (1 - p * 0.5) });
      return false;
    }
    if (!isBell(z.kind)) return false;
    const a = this.a;
    const f = this.fuses.get(z.id);
    const rem = Math.max(0, z.warn - z.t);
    const rank = f?.rank ?? 1;
    const lap = f?.shown ?? Math.min(1, rem / LAP);
    const next = rank === 1;
    const hot = rem < 1;
    const pulse = 0.5 + Math.sin(time * 18) * 0.5;
    const col = rank >= 3 ? SCN.dangerLow : SCN.danger;
    // the ground it will ring over: the next ones are filled, the later ones only outlined
    g.circle(z.x, z.y, z.r).fill({ color: col, alpha: next ? 0.2 : rank === 2 ? 0.08 : 0.05 });
    if (hot) g.circle(z.x, z.y, Math.max(1, z.r * (1 - rem))).fill({ color: SCN.danger, alpha: 0.16 + 0.08 * pulse });
    g.circle(z.x, z.y, z.r).stroke({ width: next ? 3 : 2, color: hot ? SCN.dangerHot : col, alpha: next ? 0.95 : 0.7 });
    // its edge is the fuse: burnt part dark, the rest alight, a spark where it burns
    const rr = z.r - 6;
    g.circle(z.x, z.y, rr).stroke({ width: 8, color: 0x0b0a14, alpha: next ? 0.62 : 0.4 });
    const end = TOP + TAU * lap;
    if (lap > 0.004) arcPath(g, z.x, z.y, rr, TOP, end).stroke({ width: next ? 6.5 : 4.5, color: next ? (hot ? SCN.dangerHot : 0xff6a5c) : col, alpha: 1 });
    const sx = z.x + Math.cos(end) * rr;
    const sy = z.y + Math.sin(end) * rr;
    g.circle(sx, sy, next ? 7 + pulse * 2 : 4.5).fill({ color: SCN.danger, alpha: 0.55 });
    g.circle(sx, sy, next ? 4 : 2.6).fill({ color: 0xffffff, alpha: 0.95 });
    // the toll snaps every fuse: a flash round each edge
    if (a && a.t - a.tollT < 0.4 && a.t >= a.tollT) {
      const q = (a.t - a.tollT) / 0.4;
      g.circle(z.x, z.y, rr + q * 14).stroke({ width: 7 * (1 - q), color: 0xffffff, alpha: 1 - q });
    }
    return true;
  }

  /** Gravedigger's count under each bell: one stroke rings next. The latest are drawn first, the next on top. */
  private drawTallies(dt: number, time: number): void {
    const g = this.tallies;
    g.clear();
    for (let i = this.order.length - 1; i >= 0; i--) {
      const f = this.order[i];
      if (f.pop > 0) f.pop = Math.max(0, f.pop - dt / 0.6);
      if (f.age < FLY * 0.6) continue;
      const next = f.rank === 1;
      const n = Math.min(4, f.rank);
      const x = f.x;
      const y = f.y + 30;
      const beat = next && f.rem < 1 ? 0.5 + Math.sin(time * 18) * 0.5 : 0;
      const k = 1 + f.pop * f.pop * 0.5 + beat * 0.12;
      const h = (next ? 15 : 13.5) * k;
      const gap = 12 * k;
      const w = ((n - 1) * gap) / 2;
      // a dark slab under the strokes, so the count reads over bell, ring or puddle
      g.roundRect(x - w - 11 * k, y - h - 7, w * 2 + 22 * k, h * 2 + 14, 9).fill({ color: 0x0b0a14, alpha: next ? 0.82 : 0.68 });
      for (let j = 0; j < n; j++) g.moveTo(x - w + j * gap - 1.5, y - h).lineTo(x - w + j * gap + 1.5, y + h);
      g.stroke({ width: (next ? 6.5 : 5.5) * k, color: next || f.pop > 0.4 ? 0xffffff : 0xffc2c0, alpha: 1, cap: 'round' });
      // strokes struck off by the toll fly up and out
      if (f.pop > 0 && f.lost > 0) {
        const u = 1 - f.pop;
        for (let j = 0; j < f.lost; j++) {
          const lx = x + w + (j + 1) * 12 + u * 26;
          const ly = y - u * 46;
          g.moveTo(lx - 6 * u, ly - 12).lineTo(lx + 6 * u, ly + 12);
        }
        g.stroke({ width: 5.5, color: SCN.danger, alpha: f.pop, cap: 'round' });
      }
    }
  }

  hazardObject(z: Hazard, p: number, time: number): { tex: string; x: number; y: number; scale: number; rot: number; alpha: number } | null {
    if (z.kind === HZ.shovel) {
      // a spadeful lobbed in a high arc, landing as the mark goes off
      const q = Math.min(1, p * 1.04);
      return { tex: 'sexton_clod', x: lerp(z.x2, z.x, q), y: lerp(z.y2, z.y, q) - Math.sin(q * Math.PI) * 170, scale: 1.7 + Math.sin(q * Math.PI) * 0.9, rot: time * 8, alpha: 1 };
    }
    if (z.kind === HZ.mound) {
      return { tex: 'sexton_mound', x: z.x + Math.sin(time * 45 + z.id) * p * 2.6, y: z.y + 10, scale: 0.35 + p * 0.85, rot: 0, alpha: 0.35 + p * 0.65 };
    }
    return null;
  }

  // ------------------------------------------------------------- the Sexton

  drawSpecial(e: Enemy, _sim: Sim, a: SextonArena, dt: number, time: number): boolean {
    if (e.kind !== 'sexton') return false;
    const low = this.ctx.renderer.settings.reducedEffects;
    this.showBoss(true);
    const s = this.boss;
    const bt = a.bt;
    const moved = Math.hypot(e.x - this.lastX, e.y - this.lastY);
    this.lastX = e.x;
    this.lastY = e.y;
    this.slam += dt;
    let frame = 'stand';
    let lift = 0;
    let shake = 0;
    let rot = Math.sin(time * 1.15) * 0.018;
    let sx = 1;
    let sy = 1 + Math.sin(time * 2.2) * 0.014;
    let glowA = 0.5;
    let masked = false;
    const st = e.state;
    if (a.bmode === 'intro') {
      const r = this.entrance(e, bt, low);
      frame = r.frame;
      lift = r.lift;
      rot = r.rot;
      sy = r.sy;
      sx = 2 - sy;
      masked = r.masked;
      glowA = r.glow;
      s.visible = r.show;
    } else if (st === ST.sow) {
      if (bt < SX.sowWind) {
        // a hand into the coat, weight back
        const u = ease(bt / SX.sowWind);
        frame = 'sow_a';
        rot = -0.13 * u;
        sy = 1 - 0.05 * u;
      } else {
        const k = (bt - SX.sowWind) / SX.sowGap;
        const f = k % 1;
        const on = k < 5;
        frame = on && f < 0.62 ? 'sow_b' : 'sow_a';
        rot = on ? (f < 0.62 ? 0.1 * (1 - f) : -0.06) : lerp(0.05, 0, seg(bt, 1.15, 1.2));
        sy = on ? 1.05 - 0.08 * f : 1;
        glowA = 0.7;
      }
      sx = 2 - sy;
    } else if (st === ST.shovel) {
      frame = 'dig_a';
      sy = 0.97;
      for (const T of SX.shovelAt) {
        if (bt >= T - 0.34 && bt < T - 0.1) {
          // the load comes up slowly...
          frame = 'dig_b';
          rot = -0.12 * seg(bt, T - 0.34, T - 0.12);
          sy = 0.95;
        } else if (bt >= T - 0.1 && bt < T + 0.24) {
          // ...and goes over his shoulder in one swing
          const u = (bt - T + 0.1) / 0.34;
          frame = 'dig_c';
          rot = 0.16 * (1 - u);
          sy = 1 + 0.09 * Math.sin(u * Math.PI);
          lift = -8 * Math.sin(u * Math.PI);
        }
      }
      sx = 2 - sy;
    } else if (st === ST.toll) {
      if (bt < SX.tollWind) {
        // up on his toes, the bell held at the top of its reach
        const u = ease(bt / SX.tollWind);
        frame = 'toll_a';
        sy = 1 + 0.09 * u;
        rot = -0.08 * u;
        shake = u * 1.6;
        glowA = 0.5 + 0.6 * u;
      } else {
        const u = bt - SX.tollWind;
        const swing = u < 0.72 && Math.floor(u / 0.12) % 2 === 1;
        frame = swing ? 'toll_a' : 'toll_b';
        rot = (swing ? -0.05 : 0.1) * Math.max(0, 1 - u / 0.8);
        sy = u < 0.12 ? 0.93 : 1;
        glowA = 1.1 - Math.min(0.5, u * 0.5);
      }
      sx = 2 - sy;
    } else if (st === ST.rise) {
      if (bt < SX.riseWind) {
        const u = ease(bt / SX.riseWind);
        frame = 'rise_a';
        sy = 1 + 0.1 * u;
        lift = -14 * u;
        rot = -0.1 * u;
        this.slam = -1;
      } else {
        if (this.slam < 0) {
          this.slam = 0;
          this.clods(e.x + (e.face >= 0 ? 34 : -34), e.y, 10, 260, 240, low);
          this.ctx.renderer.shake(5, 0.2);
        }
        frame = bt < SX.riseWind + 0.75 ? 'rise_b' : 'stand_b';
        sy = 1 - 0.13 * Math.max(0, 1 - this.slam / 0.22);
        rot = 0.05 * Math.max(0, 1 - this.slam / 0.5);
      }
      sx = 2 - sy;
      glowA = 0.8;
    } else if (moved > 0.05 * Math.max(dt * 60, 0.5)) {
      // a dragging, uneven gait: long step, short step
      this.walkD += moved;
      const f = Math.floor(this.walkD / 13);
      frame = 'walk_' + 'abcd'[f % 4];
      const w = (this.walkD / 26) * Math.PI;
      rot = Math.sin(w) * 0.055;
      lift = -Math.abs(Math.sin(w)) * 4;
      if (f !== this.step && f % 2 === 0) {
        this.step = f;
        if (!low) this.ctx.fx.dust(e.x, e.y);
      }
    } else frame = Math.floor(time * 0.8) % 2 ? 'stand_b' : 'stand';

    const name = 'sexton_' + frame;
    this.setTex(s, e.flash > 0 && this.ctx.atlas.has(name + '_f') ? name + '_f' : name);
    const face = e.face >= 0 ? 1 : -1;
    s.scale.set(BOSS_SCALE * face * sx, BOSS_SCALE * sy);
    s.rotation = rot * face;
    const x = e.x + (shake ? Math.sin(time * 60) * shake : 0);
    s.position.set(x, e.y + lift);
    s.zIndex = e.y;
    if (masked !== (s.mask !== null && s.mask !== undefined)) {
      this.bossMask.visible = masked;
      if (masked) this.bossMask.clear().rect(e.x - 160, e.y - 420, 320, 410).fill({ color: 0xffffff });
      s.mask = masked ? this.bossMask : null;
    }
    // the light in his skull, and what it throws on the grass round his feet
    const [hx, hy] = this.heads[frame] ?? [14, -120];
    const g = this.bossGlow;
    g.position.set(x + (hx + rot * -hy) * BOSS_SCALE * face, e.y + lift + hy * BOSS_SCALE * sy);
    g.alpha = Math.min(1, glowA) * (0.55 + Math.sin(time * 5) * 0.07);
    if (!s.visible) g.position.set(e.x, e.y - 34); // still under the earth: the light in the pit
    g.scale.set(2 + glowA);
    g.zIndex = e.y - 1;
    this.bossPool.position.set(e.x, e.y + 4);
    this.bossPool.scale.set(4.4, 2.6);
    this.bossPool.alpha = 0.34 * Math.min(1, glowA + 0.3);
    return true;
  }

  /**
   * Three seconds: the soil jumps, a light grows in the grave, he heaves
   * himself up over the lip in two pulls, vaults out, stands to his full
   * height and rings the bell once.
   */
  private entrance(e: Enemy, t: number, low: boolean): { frame: string; lift: number; rot: number; sy: number; masked: boolean; glow: number; show: boolean } {
    const fx = this.ctx.fx;
    const t0 = this.introT;
    this.introT = t;
    const at = (mark: number): boolean => t >= mark && t0 < mark;
    const gx = e.x;
    const gy = e.y - 14;
    if (this.grave) this.grave.x = gx + (t < 0.6 ? Math.sin(t * 90) * 1.6 : 0);
    if (at(0.1) || at(0.34)) this.clods(gx, gy - 14, 9, 280, 200, low);
    if (at(0.55)) {
      this.clods(gx, gy, 16, 340, 300, low, 1.1);
      this.ctx.renderer.shake(5, 0.25);
    }
    if (at(1.2)) {
      this.clods(gx + 30, gy, 8, 200, 240, low);
      this.ctx.renderer.shake(3, 0.15);
    }
    if (at(1.98)) {
      fx.tween(this.tex('ring'), e.x, e.y, 0.5, SCN.dirt, 0.4, 2, 0.8, 0, 0.42, false);
      this.clods(e.x, e.y, 14, 200, 380, low);
      this.ctx.renderer.shake(8, 0.3);
    }
    if (at(2.56)) {
      for (let k = 0; k < 3; k++) this.after(k * 0.11, () => fx.tween(this.tex('ring'), e.x + 26, e.y - 150, 0.75, SCN.cold, 0.3, 4.6 - k, 0.7, 0, 0.8));
      if (!low) fx.burst(e.x + 26, e.y - 150, 12, SCN.coldHot, 190, 0.5, 1.1);
    }
    if (t < 0.55) {
      const u = ease(t / 0.55);
      return { frame: 'climb', lift: 150, rot: 0, sy: 1, masked: true, glow: u, show: false };
    }
    if (t < 1.62) {
      // heave, slip, heave
      const lift = 168 - 78 * seg(t, 0.55, 0.88) + 9 * seg(t, 0.92, 1.12) - 66 * seg(t, 1.18, 1.52);
      const strain = Math.sin(t * 44) * 0.012;
      return { frame: 'climb', lift, rot: -0.06 + 0.12 * seg(t, 1.18, 1.52) + strain, sy: 1 + 0.05 * Math.sin(seg(t, 0.55, 0.9) * Math.PI), masked: true, glow: 1, show: true };
    }
    if (t < 1.98) {
      const u = (t - 1.62) / 0.36;
      return { frame: 'rise_a', lift: 33 * (1 - u) - Math.sin(u * Math.PI) * 58, rot: 0.1 - 0.2 * u, sy: 1.08, masked: false, glow: 1, show: true };
    }
    if (t < 2.3) return { frame: 'rise_b', lift: 0, rot: 0.02, sy: 1 - 0.18 * Math.max(0, 1 - (t - 1.98) / 0.24), masked: false, glow: 0.7, show: true };
    if (t < 2.56) return { frame: 'toll_a', lift: 0, rot: -0.07 * seg(t, 2.3, 2.5), sy: 1 + 0.08 * seg(t, 2.3, 2.5), masked: false, glow: 1, show: true };
    const swing = Math.floor((t - 2.56) / 0.12) % 2 === 1;
    return { frame: swing ? 'toll_a' : 'toll_b', lift: 0, rot: swing ? -0.04 : 0.08, sy: 1, masked: false, glow: 1.2, show: true };
  }

  endSpecial(): void {
    if (this.a?.defeat) this.showBoss(false);
  }

  // ------------------------------------------------------------- his defeat

  private startFall(a: SextonArena): void {
    const d = a.defeat!;
    const L = this.ctx.layers;
    const fx = this.ctx.fx;
    const face = this.boss.scale.x < 0 ? -1 : 1;
    this.showBoss(false);
    const hole = this.mk('sexton_grave', this.decals);
    hole.position.set(d.x, d.y + 10);
    hole.scale.set(0.01);
    const body = this.mk('sexton_fall', L.ents);
    body.position.set(d.x, d.y);
    body.zIndex = d.y;
    const mask = new Graphics();
    mask.rect(d.x - 170, d.y - 420, 340, 427).fill({ color: 0xffffff });
    mask.visible = false;
    L.ents.addChild(mask);
    const soul = this.mk('glow', L.add, true);
    soul.tint = SCN.cold;
    const mound = this.mk('sexton_mound', L.ents);
    mound.position.set(d.x, d.y + 10);
    mound.zIndex = d.y + 1;
    mound.visible = false;
    const stone = this.mk('sexton_stone_0', L.ents);
    stone.position.set(d.x, d.y - 14);
    stone.zIndex = d.y;
    stone.visible = false;
    this.fall = { hole, body, mask, soul, mound, stone, x: d.x, y: d.y, face, t: 0, shut: false };
    // every bell in the yard rings once for him (the sown ones, else one at each grave)
    const spots: [number, number][] = d.bells.length >= 4 ? d.bells.map((b) => [b[0], b[1]]) : a.graves.slice(0, 8).map((g) => [g[0], g[1] + 26]);
    spots.forEach(([x, y], i) => {
      this.after(0.25 + i * 0.14, () => {
        fx.tween(this.tex('sexton_bell_m'), x, y, 0.9, 0xffffff, 1.2, 1.4, 1, 0, 1, false);
        fx.tween(this.tex('ring'), x, y, 0.8, SCN.bell, 0.2, 1.5, 0.9, 0, 0.7);
      });
    });
    this.ctx.renderer.shake(8, 0.6);
  }

  /** 2.3 s: he staggers, the yard opens under him and pulls him down, the light leaves his skull, and a stone comes up. */
  private runFall(k: Fall, dt: number, low: boolean): void {
    const t0 = k.t;
    k.t += dt;
    const t = k.t;
    const at = (m: number): boolean => t >= m && t0 < m;
    const fx = this.ctx.fx;
    // the grave opens
    const open = seg(t, 0.12, 0.55);
    k.hole.scale.set(Math.max(0.01, open), Math.max(0.01, open));
    if (at(0.14) || at(0.5)) this.clods(k.x, k.y, 14, 300, 360, low, 1.1);
    // three hard pulls, down to the crown of his head
    const down = 46 * seg(t, 0.5, 0.72) + 52 * seg(t, 0.95, 1.18) + 92 * seg(t, 1.42, 1.78);
    if (at(0.95) || at(1.42)) {
      this.clods(k.x, k.y, 9, 220, 260, low);
      this.ctx.renderer.shake(5, 0.2);
    }
    const drown = t > 0.72;
    this.setTex(k.body, drown ? 'sexton_drown' : t < 0.1 ? 'sexton_fall_f' : 'sexton_fall');
    if (t > 0.45 && !k.mask.visible) {
      k.mask.visible = true;
      k.body.mask = k.mask;
    }
    k.body.scale.set(BOSS_SCALE * k.face, BOSS_SCALE);
    k.body.rotation = k.face * (drown ? Math.sin(t * 13) * 0.07 : 0.12 * seg(t, 0, 0.4) + Math.sin(t * 40) * 0.02);
    k.body.position.set(k.x + Math.sin(t * 60) * (t < 0.5 ? 2.4 : 1), k.y + down);
    k.body.visible = t < 1.8;
    // the light goes up out of the skull as the rest goes down
    const up = seg(t, 0.95, 2.3);
    const [hx, hy] = this.heads[drown ? 'drown' : 'fall'];
    k.soul.position.set(k.x + hx * BOSS_SCALE * k.face * (1 - up) + Math.sin(t * 4) * 9 * up, k.y + hy * BOSS_SCALE + down * (1 - up) - up * 96);
    k.soul.scale.set(1.7 - up * 0.9 + Math.sin(t * 17) * 0.08);
    k.soul.alpha = 0.9 * (1 - seg(t, 1.95, 2.4));
    if (!low && up > 0 && t < 2.3 && Math.random() < dt * 40) fx.trail(k.soul.x, k.soul.y, SCN.cold);
    // the soil closes and his own stone stands up out of it
    if (at(1.8)) {
      k.shut = true;
      k.mound.visible = true;
      k.stone.visible = true;
      this.clods(k.x, k.y, 14, 240, 320, low);
      fx.tween(this.tex('ring'), k.x, k.y, 0.5, SCN.dirt, 0.4, 2, 0.7, 0, 0.42, false);
      this.ctx.renderer.shake(7, 0.3);
    }
    if (k.shut) {
      const u = (t - 1.8) / 0.4;
      const pop = u >= 1 ? 1 : 1 + 0.35 * Math.exp(-u * 4) * Math.cos(u * 11) - Math.exp(-u * 9);
      k.hole.visible = false;
      k.mound.scale.set(1.25, 0.95 * pop);
      k.stone.scale.set(1.7, 1.7 * pop);
    }
  }

  private dropFall(): void {
    const k = this.fall;
    if (!k) return;
    for (const s of [k.hole, k.body, k.soul, k.mound, k.stone]) s.destroy();
    k.mask.destroy();
    this.fall = null;
  }

  // ---------------------------------------------------------------- events

  event(ev: SimEvent, _sim: Sim, low: boolean, calm: boolean): boolean {
    const fx = this.ctx.fx;
    const R = this.ctx.renderer;
    if (ev.t === 'hazardHit') {
      if (ev.kind < 300 || ev.kind >= 400) return false;
      if (isBell(ev.kind)) {
        // it rings: a hard scarlet edge, bronze sound rolling after it, the bell thrown clear of the soil
        fx.tween(this.tex('glow'), ev.x, ev.y, 0.3, SCN.danger, ev.r / 40, ev.r / 24, 0.75, 0, 1, 'ground');
        fx.tween(this.tex('ring'), ev.x, ev.y, 0.28, SCN.danger, (ev.r * 0.8) / 57, ev.r / 57, 1, 0, 1);
        fx.tween(this.tex('ring'), ev.x, ev.y, 0.55, SCN.bell, 0.2, (ev.r * 1.05) / 57, 0.9, 0, 1);
        const up = this.tex(bellTex(ev.kind, false));
        fx.part(up, ev.x, ev.y, (Math.random() - 0.5) * 60, -210, 0.55, 0xffffff, 1.15, 1, 0, 620, false, false, 5);
        if (!low) fx.burst(ev.x, ev.y - 10, 10, SCN.bell, ev.r * 2.4, 0.4, 1.1);
        R.shake(3, 0.15);
      } else if (ev.kind === HZ.shovel) {
        this.clods(ev.x, ev.y, 14, 260, 300, low, 1.1);
        fx.tween(this.tex('glow'), ev.x, ev.y, 0.5, SCN.dirt, ev.r / 40, ev.r / 22, 0.6, 0, 1, false);
        R.shake(3, 0.15);
      } else if (ev.kind === HZ.mound) {
        fx.tween(this.tex('sexton_mound_b'), ev.x, ev.y + 8, 0.9, 0xffffff, 1.35, 1.45, 1, 0, 1, false);
        fx.tween(this.tex('ring'), ev.x, ev.y, 0.3, SCN.danger, (ev.r * 0.7) / 57, ev.r / 57, 1, 0, 1);
        this.clods(ev.x, ev.y, 12, 320, 260, low, 1.1);
        R.shake(4, 0.18);
      }
      return true;
    }
    if (ev.t === 'bossDown') return true;
    if (ev.t !== 'm' || ev.s !== 'sexton') return false;
    switch (ev.k) {
      case 'sx_sow': {
        const { x, y } = ev;
        this.after(FLY, () => {
          fx.tween(this.tex('ring'), x, y, 0.3, SCN.dirt, 0.15, 0.6, 0.8, 0, 0.6, false);
          this.clods(x, y, 5, 130, 150, low, 0.6);
        });
        break;
      }
      case 'sx_toll': {
        // the sound of it runs across the yard; thin and moon-pale, so it is never taken for a mark
        for (let k = 0; k < 3; k++) this.after(k * 0.1, () => fx.tween(this.tex('ring'), ev.x, ev.y - 150, 0.7, SCN.cold, 0.3, 5.6 - k, 0.5, 0, 0.8));
        if (!calm) fx.screenFlash(0.14, SCN.cold, ev.x, ev.y);
        R.shake(4, 0.3);
        break;
      }
      case 'sx_tollwind':
        fx.tween(this.tex('glow'), ev.x + 20, ev.y - 150, SX.tollWind, SCN.bell, 0.4, 1.6, 0.2, 0.8, 1);
        break;
      case 'sx_dud':
        fx.tween(this.tex('glow'), ev.x, ev.y - 6, 0.5, 0x838b99, 0.6, 1.4, 0.5, 0, 0.6, false);
        break;
      case 'sx_hush':
        fx.tween(this.tex('glow'), ev.x, ev.y - 10, 0.4, SCN.warm, 0.4, 1, 0.8, 0, 1);
        break;
      case 'sx_postlit':
        // from the lantern in his hand to the lamp's head, and then it takes
        this.leaps.push({ x0: ev.b + 14, y0: ev.c - 22, x: ev.x, y: ev.y - 80, t: 0 });
        this.after(0.22, () => {
          fx.tween(this.tex('ring'), ev.x, ev.y, 0.5, SCN.warm, 0.3, SX.hushR / 57, 1, 0, 1);
          fx.tween(this.tex('glow'), ev.x, ev.y - 80, 0.5, SCN.warm, 1, 4, 1, 0, 1);
          if (!low) fx.burst(ev.x, ev.y - 80, 14, SCN.warm, 160, 0.6, 1.2);
        });
        break;
      case 'sx_postready':
        fx.tween(this.tex('ring'), ev.x, ev.y, 0.5, SCN.warm, 1.4, SX.postReach / 57, 0, 0.7, 0.8);
        break;
      case 'sx_postout':
        fx.tween(this.tex('glow'), ev.x, ev.y - 90, 1.2, 0x5e6677, 0.6, 1.6, 0.5, 0, 1.6, false);
        break;
      case 'sx_wake':
        for (const st of this.stones) if (!low) this.clods(st.x, st.y + 8, 3, 160, 90, low, 0.6);
        if (!calm) fx.screenFlash(0.12, SCN.cold, ev.x, ev.y);
        R.shake(6, 0.7);
        break;
      default:
        break;
    }
    return true;
  }

  focus(_sim: Sim): [number, number] | null {
    if (this.fall && this.fall.t < 2.3) return [this.fall.x, this.fall.y - 30];
    const a = this.a;
    if (a && !a.defeat && a.bmode === 'intro') return [a.openGrave[0], a.openGrave[1] + 22];
    return null;
  }

  /** His feet and the ring on top of his lantern: he is a tall man. */
  subjects(sim: Sim): [number, number][] {
    const b = sim.boss;
    if (!b) return [];
    return [
      [b.x, b.y + 10],
      [b.x, b.y - 180],
    ];
  }

  destroy(): void {
    for (const s of this.bells.values()) s.destroy();
    this.bells.clear();
    this.dropFall();
    this.boss.destroy();
    this.bossGlow.destroy();
    this.bossPool.destroy();
    this.bossMask.destroy();
    for (const s of this.loose) s.destroy();
    this.loose.length = 0;
    this.posts.length = 0;
    this.mist.length = 0;
    this.stones.length = 0;
    this.decor.destroy({ children: true, context: true });
    this.decals.destroy({ children: true, context: true });
    this.marks.destroy();
    this.air.destroy();
    this.tallies.destroy();
    this.leaps.length = 0;
    this.railS.destroy();
    this.ctx.layers.rim.clear();
    this.timers.length = 0;
  }
}

export const SEXTON_VIEW: LevelViewDef<SextonArena> = {
  background: 0x0b0f1a,
  sprites: sextonSprites,
  groundTile: sextonGround,
  vignette: sextonVignette,
  danger: { fill: SCN.danger, hot: SCN.dangerHot },
  heroLight: { tint: 0xffc46a, scale: 1.7, alpha: 0.26 },
  create(ctx: ViewCtx): LevelView<SextonArena> {
    return new SextonView(ctx);
  },
};

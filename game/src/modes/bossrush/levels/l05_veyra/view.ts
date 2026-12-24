/**
 * Level 5 view: the Mirror Hall and Veyra. The level animates every image
 * itself (drawSpecial): all of them share one picture and one pose, but only
 * the real Veyra gets a floor shadow and the amber glint of Wick's lantern in
 * her hand-mirror. Everything else: rim panes that light and crack, the bent
 * path of the prism beam, blink streaks, shards in flight, falling panes, the
 * entrance from the north pane and the defeat (every pane cracks, she
 * shatters into light).
 */
import { Graphics, Sprite, type Texture } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, ViewCtx } from '../../../types';
import type { LevelView, LevelViewDef } from '../../contract';
import { VC, veyraGround, veyraSprites, veyraVignette } from './art';
import { BOSS_KIND, HZ, MIRROR_KIND, TAU, V, arenaOf, images, slotAngle, type VeyraArena } from './logic';

const SCALE = 1.25;
/** Hand-mirror position per frame (sprite units, from the feet), for the glint. */
const MIRROR_AT: Record<string, [number, number]> = {
  veyra_a: [17, -62],
  veyra_b: [17, -64],
  veyra_c: [18, -63],
  veyra_throw: [26, -54],
  veyra_prism: [15, -94],
  veyra_raise: [20, -92],
};
const C_SILVER = 0xe4def4;
const C_VIOLET = 0x8a63e6;
const C_LILAC = 0xb79cff;
const C_CYAN = 0xb8ecff;
const C_AMBER = 0xffc768;
const C_INK = 0x0c0720;
const C_DANGER = VC.danger;
const C_HOT = VC.dangerHot;

/** The farthest this fight's camera draws back, as a share of the ordinary scale. */
const FAR = 0.66;

/** Her shadow under an edge pointer, in screen pixels from its middle (x, y pairs): a gown and a small fan, down-right. */
const SHADE = [-8, 6, 7, 0, 20, 10, 27, 8, 34, 14, 35, 21, 28, 25, 19, 23, 14, 17];

const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

interface Img {
  body: Sprite;
  pool: Sprite;
  shadow: Sprite | null;
  glint: Sprite | null;
  /** What is left of her where she stood, while she glides to another point. */
  after: Sprite;
  /** Where it was drawn last, and how far behind its true place it still is (a jump becomes a quick glide). */
  x: number;
  y: number;
  ox: number;
  oy: number;
}

interface Slider {
  s: Sprite;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  t: number;
  life: number;
}

interface Beam {
  pts: number[];
  t: number;
  life: number;
  /** A prism beam, or the flash down a shard's lane. */
  prism: boolean;
  /** Only a thread of light (an image lighting a pane): it harms nothing. */
  thread?: boolean;
}

/** Is this line the leg of a path that begins at index `i`? */
const onLeg = (p: number[], i: number, z: { x: number; y: number; x2: number; y2: number }): boolean => p[i] === z.x && p[i + 1] === z.y && p[i + 2] === z.x2 && p[i + 3] === z.y2;

/** Length of a path given as x, y pairs. */
const pathLen = (p: number[]): number => {
  let l = 0;
  for (let i = 0; i + 3 < p.length; i += 2) l += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
  return l;
};

class VeyraView implements LevelView<VeyraArena> {
  // her images stand on a ring 660 wide
  readonly zoomFar = FAR;
  enemyArt = {};
  private floor = new Graphics();
  private points: Sprite[] = [];
  private lights: Sprite[] = [];
  private panes: { s: Sprite; lit: Sprite; crack: Sprite }[] = [];
  private imgs = new Map<number, Img>();
  private seen = new Set<number>();
  /** Guides that must read over effects: the bent prism path, blink streaks. */
  private topG = new Graphics();
  /** Light: beams as they fire. */
  private addG = new Graphics();
  private beams: Beam[] = [];
  private sliders: Slider[] = [];
  private ghost: Sprite | null = null;
  private ghostT = 0;
  /** Panes that have burst since she fell. */
  private burst = 0;
  private time = 0;
  private sim: Sim | null = null;
  private calm = false;

  constructor(private ctx: ViewCtx) {
    const L = ctx.layers;
    const at = ctx.atlas;
    this.drawRim();
    this.drawFloor();
    L.decals.addChild(this.floor);
    for (let i = 0; i < V.points; i++) {
      const a = -Math.PI / 2 + (i / V.points) * TAU;
      const s = new Sprite(at.get('veyra_point'));
      s.anchor.set(0.5);
      s.position.set(Math.cos(a) * V.ringR, Math.sin(a) * V.ringR);
      s.alpha = 0.85;
      L.decals.addChild(s);
      this.points.push(s);
    }
    for (const [x, y] of [[0, 0], [310, -300], [-310, -300], [310, 300], [-310, 300], [0, -440], [0, 440]] as const) {
      const s = new Sprite(at.get('veyra_light'));
      s.anchor.set(0.5);
      s.blendMode = 'add';
      s.position.set(x, y);
      s.scale.set(1.8);
      s.alpha = 0.4;
      L.add.addChild(s);
      this.lights.push(s);
    }
    for (let k = 0; k < V.panes; k++) {
      const a = -Math.PI / 2 + (k / V.panes) * TAU;
      const x = Math.cos(a) * (V.paneR + 8);
      const y = Math.sin(a) * (V.paneR + 8);
      const mk = (name: string, add = false) => {
        const s = new Sprite(at.get(name));
        s.anchor.copyFrom(at.get(name).defaultAnchor ?? { x: 0.5, y: 0.95 });
        s.position.set(x, y);
        s.scale.set(1.4);
        s.zIndex = y;
        if (add) s.blendMode = 'add';
        L.ents.addChild(s);
        return s;
      };
      const s = mk('veyra_pane');
      const lit = mk('veyra_pane_lit');
      lit.alpha = 0;
      const crack = mk('veyra_pane_crack');
      crack.alpha = 0;
      lit.zIndex = y + 0.1;
      crack.zIndex = y + 0.2;
      this.panes.push({ s, lit, crack });
    }
    L.top.addChild(this.topG);
    L.add.addChild(this.addG);
  }

  /** Where the hall ends: dark beyond a silver-edged wall. */
  private drawRim(): void {
    const g = this.ctx.layers.rim;
    g.clear();
    const R = V.arenaR;
    g.circle(0, 0, R + 700).stroke({ width: 1400, color: 0x07040f, alpha: 1 });
    g.circle(0, 0, R + 16).stroke({ width: 30, color: 0x221a44, alpha: 1 });
    g.circle(0, 0, R + 31).stroke({ width: 3, color: 0x8279ad, alpha: 0.9 });
    g.circle(0, 0, R + 1).stroke({ width: 3, color: 0xb8afd8, alpha: 0.95 });
    g.circle(0, 0, R - 5).stroke({ width: 2, color: 0x564d80, alpha: 0.8 });
    // a frieze of diamonds along the wall
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * TAU;
      const x = Math.cos(a) * (R + 16);
      const y = Math.sin(a) * (R + 16);
      g.poly([x, y - 4, x + 4, y, x, y + 4, x - 4, y]).fill({ color: i % 2 ? 0x8a63e6 : 0xb8afd8, alpha: 0.8 });
    }
  }

  /** Inlays in the marble: the mirror ring and a compass rose of silver. */
  private drawFloor(): void {
    const g = this.floor;
    g.circle(0, 0, V.ringR).stroke({ width: 4, color: 0xb8afd8, alpha: 0.32 });
    g.circle(0, 0, V.ringR + 13).stroke({ width: 1.5, color: 0xb8afd8, alpha: 0.25 });
    g.circle(0, 0, V.ringR - 13).stroke({ width: 1.5, color: 0xb8afd8, alpha: 0.25 });
    g.circle(0, 0, 120).stroke({ width: 2, color: 0xb8afd8, alpha: 0.28 });
    // eight-pointed rose, one point to each pane
    const pts: number[] = [];
    for (let i = 0; i < 16; i++) {
      const a = -Math.PI / 2 + (i / 16) * TAU;
      const r = i % 2 === 0 ? 112 : 38;
      pts.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.poly(pts).fill({ color: 0x35206e, alpha: 0.45 }).stroke({ width: 1.5, color: 0xe4def4, alpha: 0.4 });
    g.circle(0, 0, 14).fill({ color: 0xb79cff, alpha: 0.35 });
    // faint lines from the rose to each pane: where the light runs
    for (let k = 0; k < V.panes; k++) {
      const a = -Math.PI / 2 + (k / V.panes) * TAU;
      g.moveTo(Math.cos(a) * 125, Math.sin(a) * 125)
        .lineTo(Math.cos(a) * (V.arenaR - 10), Math.sin(a) * (V.arenaR - 10))
        .stroke({ width: 1.5, color: 0xb8afd8, alpha: 0.13 });
    }
  }

  reset(sim: Sim): void {
    this.sim = sim;
    for (const s of this.sliders) s.s.destroy();
    this.sliders.length = 0;
    this.beams.length = 0;
    this.ghost?.destroy();
    this.ghost = null;
    this.burst = 0;
  }

  private tex(s: Sprite, name: string): void {
    const t: Texture = this.ctx.atlas.get(name);
    if (s.texture !== t) {
      s.texture = t;
      s.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
    }
  }

  /** The pose every image shares right now. */
  private frame(a: VeyraArena, time: number): string {
    switch (a.act) {
      case 'throw':
        return a.actT < 0.15 ? 'veyra_b' : 'veyra_throw';
      case 'prism':
        return 'veyra_prism';
      case 'kaleido':
      case 'shuffle':
        return 'veyra_raise';
      case 'rain':
        return a.actT < 0.7 ? 'veyra_raise' : 'veyra_a';
      default:
        return 'veyra_' + 'abcb'[Math.floor(time * 3) % 4];
    }
  }

  update(sim: Sim, a: VeyraArena, dt: number, cull: Cull, low: boolean, time: number): void {
    this.sim = sim;
    this.time = time;
    // chandeliers sway a little
    this.lights.forEach((s, i) => {
      s.alpha = 0.34 + Math.sin(time * 0.9 + i * 1.7) * 0.05;
      s.rotation = Math.sin(time * 0.3 + i) * 0.05;
    });
    // panes glow when struck, crack as the fight wears on
    a.panes.forEach((p, k) => {
      const v = this.panes[k];
      v.lit.alpha = Math.max(0, Math.min(1, p.glow * 1.4));
      v.crack.alpha = Math.min(1, p.crack * 1.6);
      v.s.tint = p.glow > 0 ? 0xffffff : 0xdcd4f2;
    });
    // mirror points under the constellation brighten
    for (let i = 0; i < this.points.length; i++) this.points[i].alpha = 0.6;
    for (let s = 0; s < a.n && a.introT < 0; s++) {
      const ang = slotAngle(a, s);
      const idx = Math.round((((ang + Math.PI / 2) / TAU) * V.points + V.points * 4) % V.points) % V.points;
      this.points[idx].alpha = 1;
    }

    const g = this.topG;
    g.clear();
    // a prism beam gathers: light runs from her raised mirror down to the marked lane, and each pane it
    // will strike lights up as the lane's fill reaches it
    for (const pr of a.prisms) {
      if (pr.t >= pr.warn) continue;
      const p = pr.t / pr.warn;
      const pulse = 0.6 + Math.sin(time * 18) * 0.4;
      g.moveTo(pr.pts[0], pr.pts[1] - 110).lineTo(pr.pts[0], pr.pts[1]).stroke({ width: 2 + p * 3, color: C_CYAN, alpha: 0.35 + 0.5 * p });
      const total = pathLen(pr.pts);
      let at = 0;
      for (let j = 0; j < pr.panes.length; j++) {
        at += Math.hypot(pr.pts[j * 2 + 2] - pr.pts[j * 2], pr.pts[j * 2 + 3] - pr.pts[j * 2 + 1]);
        const near = Math.max(0, Math.min(1, 1 - (at - p * total) / 260));
        const v = this.panes[pr.panes[j]];
        v.lit.alpha = Math.max(v.lit.alpha, 0.25 + 0.75 * near);
        const x = pr.pts[j * 2 + 2];
        const y = pr.pts[j * 2 + 3];
        g.circle(x, y, 16 + near * 10).stroke({ width: 3, color: C_CYAN, alpha: 0.4 + 0.6 * near * pulse });
        g.star(x, y, 4, 12 + near * 12, 3.5, time * 0.8).fill({ color: 0xffffff, alpha: 0.5 + 0.5 * near });
      }
    }
    // the kaleidoscope: the pane a lane comes in from is lit, and the pane that turns it lights as the light arrives
    for (const ln of a.lanes) {
      if (ln.t >= ln.warn) continue;
      const p = ln.t / ln.warn;
      const [ax, ay, bx, by] = ln.pts;
      const near = Math.max(0, Math.min(1, 1 - (Math.hypot(bx - ax, by - ay) - p * pathLen(ln.pts)) / 300));
      const va = this.panes[ln.panes[0]];
      const vb = this.panes[ln.panes[1]];
      va.lit.alpha = Math.max(va.lit.alpha, 0.85);
      vb.lit.alpha = Math.max(vb.lit.alpha, 0.35 + 0.65 * near);
      g.star(bx, by, 4, 13 + near * 13, 4, time * 0.8).fill({ color: 0xffffff, alpha: 0.6 + 0.4 * near });
      g.circle(bx, by, 17 + near * 10).stroke({ width: 3, color: C_LILAC, alpha: 0.5 + 0.5 * near });
    }
    // blinks: a ribbon of light behind every image, all alike
    const b = a.blink;
    if (b) {
      const p = b.t / b.dur;
      for (const [, m] of b.moves) {
        const k0 = ease(p - 0.3);
        const k1 = ease(p);
        const at = (k: number): [number, number] => [m[0] + (m[2] - m[0]) * k, m[1] + (m[3] - m[1]) * k - 46];
        const [x0, y0] = at(k0);
        const [x1, y1] = at(k1);
        g.moveTo(x0, y0).lineTo(x1, y1).stroke({ width: b.shuffle ? 9 : 5, color: C_LILAC, alpha: 0.35, cap: 'round' });
        g.moveTo((x0 + x1) / 2, (y0 + y1) / 2).lineTo(x1, y1).stroke({ width: b.shuffle ? 4 : 2.5, color: 0xffffff, alpha: 0.6, cap: 'round' });
        // where each will stand
        g.ellipse(m[2], m[3] + 4, 34 - 8 * p, 14 - 3 * p).stroke({ width: 2, color: C_SILVER, alpha: 0.25 + 0.5 * p });
      }
    }
    if (a.introT < 0 && a.defeatT < 0) for (const e of images(sim, a)) this.pointer(g, cull, e);
    // the kaleidoscope ring
    if (a.kal.on) {
      g.circle(0, 0, a.kal.r).stroke({ width: 3, color: C_LILAC, alpha: 0.35 + Math.sin(time * 6) * 0.1 });
    }

    // beams as they fire
    const ag = this.addG;
    ag.clear();
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const bm = this.beams[i];
      bm.t += dt;
      if (bm.t >= bm.life) {
        this.beams.splice(i, 1);
        continue;
      }
      const f = 1 - bm.t / bm.life;
      const path = () => {
        ag.moveTo(bm.pts[0], bm.pts[1]);
        for (let j = 2; j < bm.pts.length; j += 2) ag.lineTo(bm.pts[j], bm.pts[j + 1]);
      };
      if (bm.thread) {
        path();
        ag.stroke({ width: 7 * f, color: C_LILAC, alpha: 0.5 * f });
        path();
        ag.stroke({ width: 2.5 * f, color: 0xffffff, alpha: 0.9 * f });
      } else if (bm.prism) {
        ag.moveTo(bm.pts[0], bm.pts[1] - 110).lineTo(bm.pts[0], bm.pts[1]).stroke({ width: 14 * f, color: C_CYAN, alpha: 0.8 * f });
        path();
        ag.stroke({ width: V.prismHalf * 2 + 10 * f, color: C_VIOLET, alpha: 0.45 * f, join: 'round' });
        path();
        ag.stroke({ width: 28 * f, color: C_CYAN, alpha: 0.8 * f, join: 'round' });
        path();
        ag.stroke({ width: 9 * f + 2, color: 0xffffff, alpha: f, join: 'round' });
      } else {
        path();
        ag.stroke({ width: V.shardHalf * 2 * (0.5 + 0.5 * f), color: C_DANGER, alpha: 0.4 * f, join: 'round' });
        path();
        ag.stroke({ width: 7 * f, color: C_SILVER, alpha: 0.9 * f, join: 'round' });
      }
    }

    // shards in flight
    for (let i = this.sliders.length - 1; i >= 0; i--) {
      const sl = this.sliders[i];
      sl.t += dt;
      const k = sl.t / sl.life;
      sl.s.visible = k >= 0;
      if (k < 0) continue;
      if (k >= 1) {
        sl.s.destroy();
        this.sliders.splice(i, 1);
        if (!low) this.ctx.fx.burst(sl.x2, sl.y2, 4, C_SILVER, 120, 0.3, 0.9);
        continue;
      }
      sl.s.position.set(sl.x1 + (sl.x2 - sl.x1) * k, sl.y1 + (sl.y2 - sl.y1) * k);
      sl.s.alpha = k < 0.85 ? 1 : (1 - k) / 0.15;
    }

    // round the hall, one after another, every pane bursts with her
    if (a.defeatT >= 0) {
      while (this.burst < a.panes.length && a.defeatT > 0.35 + this.burst * 0.17) {
        const pn = a.panes[this.burst++];
        this.shatter(pn.x, pn.y, 10, low, 0.7);
        this.ctx.fx.tween(this.ctx.atlas.get('glow'), pn.x, pn.y - 60, 0.5, C_LILAC, 3, 1, 0.9, 0, 1);
      }
    }

    // she shatters into light
    if (this.ghost) {
      this.ghostT += dt;
      const t = this.ghostT;
      const gs = this.ghost;
      gs.alpha = Math.max(0, 1 - Math.max(0, t - 1.1) / 0.9);
      gs.scale.set(SCALE * (1 + t * 0.08) * (t > 1.1 ? Math.max(0.1, 1 - (t - 1.1) * 0.7) : 1), SCALE * (1 + t * 0.12));
      this.tex(gs, t > 1.1 || (!this.calm && Math.floor(t * 7) % 2 === 0) ? 'veyra_raise_f' : 'veyra_raise');
      if (!low && Math.random() < dt * 40) this.shatter(gs.x + (Math.random() - 0.5) * 40, gs.y - 20 - Math.random() * 60, 1, low, 0.4);
      if (t > 2) {
        gs.destroy();
        this.ghost = null;
      }
    }
  }

  private img(e: Enemy): Img {
    let m = this.imgs.get(e.id);
    if (!m) {
      const L = this.ctx.layers;
      const at = this.ctx.atlas;
      const pool = new Sprite(at.get('veyra_pool'));
      pool.anchor.set(0.5);
      pool.blendMode = 'add';
      L.decals.addChild(pool);
      const body = new Sprite();
      L.ents.addChild(body);
      const after = new Sprite();
      after.visible = false;
      L.ents.addChild(after);
      let shadow: Sprite | null = null;
      let glint: Sprite | null = null;
      if (e.kind === BOSS_KIND) {
        // the two tells only the real one has
        shadow = new Sprite(at.get('veyra_shadow'));
        shadow.anchor.copyFrom(at.get('veyra_shadow').defaultAnchor ?? { x: 0.35, y: 0.5 });
        L.groundFx.addChild(shadow);
        glint = new Sprite(at.get('veyra_glint'));
        glint.anchor.set(0.5);
        glint.blendMode = 'add';
        L.add.addChild(glint);
      }
      m = { body, pool, shadow, glint, after, x: e.x, y: e.y, ox: 0, oy: 0 };
      this.imgs.set(e.id, m);
    }
    this.seen.add(e.id);
    return m;
  }

  drawSpecial(e: Enemy, sim: Sim, a: VeyraArena, dt: number, time: number): boolean {
    if (e.kind !== BOSS_KIND && e.kind !== MIRROR_KIND) return false;
    const m = this.img(e);
    const name = this.frame(a, time);
    let alpha = Math.min(1, e.age * 3);
    let sx = 1;
    let white = e.flash > 0;
    // entrance: she steps out of the north pane
    if (e.kind === BOSS_KIND && a.introT >= 0) {
      alpha = Math.min(1, a.introT / 0.7);
      white = white || a.introT < 0.35;
    }
    // blinks: she thins to a sliver of glass and glides to her new point, slow enough for the eye to keep hold of
    const b = a.blink;
    const mv = b?.moves.get(e.id);
    let x = e.x;
    let y = e.y;
    if (b && mv) {
      const p = b.t / b.dur;
      const q = ease(p);
      const mid = Math.sin(Math.PI * p);
      x = mv[0] + (mv[2] - mv[0]) * q;
      y = mv[1] + (mv[3] - mv[1]) * q;
      sx = 1 - (b.shuffle ? 0.4 : 0.65) * mid;
      alpha *= 1 - 0.3 * mid;
      white = p < 0.12;
      m.ox = m.oy = 0;
      // the glass she leaves behind
      m.after.visible = true;
      this.tex(m.after, name + '_f');
      m.after.position.set(mv[0], mv[1] + 4);
      m.after.scale.set(SCALE * (1 - p * 0.7), SCALE);
      m.after.alpha = 0.55 * (1 - p) * (1 - p);
      m.after.zIndex = mv[1] + 3;
    } else {
      m.after.visible = false;
      // the wheel re-forms in one step: draw that as a quick glide too
      if (Math.hypot(e.x - m.x, e.y - m.y) > 40 && e.age > 0.1) {
        m.ox += m.x - e.x;
        m.oy += m.y - e.y;
      }
      const k = Math.exp(-dt * 9);
      m.ox *= k;
      m.oy *= k;
      x += m.ox;
      y += m.oy;
    }
    m.x = b && mv ? mv[2] : e.x;
    m.y = b && mv ? mv[3] : e.y;
    const face = sim.hero.x >= x ? 1 : -1;
    const bob = Math.sin(time * 2.2) * 1.5;
    this.tex(m.body, white && this.ctx.atlas.has(name + '_f') ? name + '_f' : name);
    m.body.position.set(x, y + 4 + bob);
    m.body.scale.set(SCALE * face * sx, SCALE);
    m.body.alpha = alpha;
    m.body.zIndex = y + 4;
    // a crack runs across a reflection that has been hurt
    m.body.tint = e.kind === MIRROR_KIND && e.hp < e.maxHp * 0.5 ? 0xd8d0ee : 0xffffff;
    m.pool.position.set(x, y + 4);
    m.pool.scale.set(SCALE * 1.15);
    m.pool.alpha = alpha * 0.9;
    if (m.shadow) {
      m.shadow.position.set(x, y + 4);
      m.shadow.scale.set(SCALE * sx, SCALE);
      m.shadow.alpha = alpha;
    }
    if (m.glint) {
      const [gx, gy] = MIRROR_AT[name] ?? MIRROR_AT.veyra_a;
      m.glint.position.set(x + gx * SCALE * face * sx, y + 4 + bob + gy * SCALE);
      const pulse = 0.85 + Math.sin(time * 5.5) * 0.15;
      m.glint.scale.set(pulse);
      m.glint.rotation = Math.sin(time * 1.3) * 0.3;
      m.glint.alpha = alpha * (mv ? 0.55 : 1);
    }
    return true;
  }

  endSpecial(): void {
    for (const [id, m] of this.imgs) {
      if (this.seen.has(id)) continue;
      m.body.destroy();
      m.after.destroy();
      m.pool.destroy();
      m.shadow?.destroy();
      m.glint?.destroy();
      this.imgs.delete(id);
    }
    this.seen.clear();
  }

  /**
   * One marked lane: the whole of it outlined at once on a dark seam, a
   * brighter fill running down it (`p` 0..1), arrows the way it goes. `d0` is
   * how far along a bent path it begins, so the arrows run on round a bounce; arrows are
   * drawn from `arrowsFrom` (0..1) on.
   */
  private lane(g: Graphics, x1: number, y1: number, x2: number, y2: number, r: number, p: number, late: boolean, time: number, d0 = 0, arrowsFrom = 0): void {
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const ux = (x2 - x1) / len;
    const uy = (y2 - y1) / len;
    const nx = -uy * r;
    const ny = ux * r;
    const pulse = 0.75 + Math.sin(time * 16) * 0.25;
    const quad = (f: number): number[] => [x1 + nx, y1 + ny, x1 + ux * len * f + nx, y1 + uy * len * f + ny, x1 + ux * len * f - nx, y1 + uy * len * f - ny, x1 - nx, y1 - ny];
    g.poly(quad(1)).fill({ color: C_DANGER, alpha: 0.13 });
    if (p > 0) {
      g.poly(quad(p)).fill({ color: C_DANGER, alpha: 0.2 + (late ? 0.12 * pulse : 0) });
      if (p < 1) g.moveTo(x1 + ux * len * p + nx, y1 + uy * len * p + ny).lineTo(x1 + ux * len * p - nx, y1 + uy * len * p - ny).stroke({ width: 3, color: C_HOT, alpha: 0.8 });
    }
    for (let d = 46 - ((((d0 - time * 150) % 46) + 46) % 46); d < len - 8; d += 46) {
      if (d < arrowsFrom * len) continue;
      const cx = x1 + ux * d;
      const cy = y1 + uy * d;
      g.moveTo(cx - ux * 8 + nx * 0.55, cy - uy * 8 + ny * 0.55)
        .lineTo(cx + ux * 5, cy + uy * 5)
        .lineTo(cx - ux * 8 - nx * 0.55, cy - uy * 8 - ny * 0.55);
    }
    g.stroke({ width: 2.5, color: C_HOT, alpha: 0.55 });
    g.poly(quad(1)).stroke({ width: late ? 7 : 6, color: C_INK, alpha: 0.6, join: 'round' });
    g.poly(quad(1)).stroke({ width: late ? 4 : 2.5, color: late ? C_HOT : C_DANGER, alpha: 0.8 + 0.2 * pulse, join: 'round' });
  }

  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    const late = p > 0.7;
    if (z.kind === HZ.kaleido) {
      // one lane with a bend in it: the fill comes in from the first pane, turns at the second and runs on
      const ln = this.sim ? arenaOf(this.sim)?.lanes.find((v) => onLeg(v.pts, 0, z) || onLeg(v.pts, 2, z)) : undefined;
      let q = p;
      let from = 0;
      if (ln) {
        const l0 = Math.hypot(ln.pts[2] - ln.pts[0], ln.pts[3] - ln.pts[1]);
        const all = pathLen(ln.pts);
        const second = !onLeg(ln.pts, 0, z);
        from = second ? l0 : 0;
        q = Math.max(0, Math.min(1, (p * all - from) / (second ? all - l0 : l0)));
      }
      this.lane(g, z.x, z.y, z.x2, z.y2, z.r, q, late, time, from);
      return true;
    }
    if (z.kind === HZ.shard) {
      this.lane(g, z.x, z.y, z.x2, z.y2, z.r, p, late, time);
      // the shard, hovering where it will be thrown from, pointing down its line
      const dx = z.x2 - z.x;
      const dy = z.y2 - z.y;
      const l = Math.hypot(dx, dy) || 1;
      const ux = dx / l;
      const uy = dy / l;
      const shake = late ? Math.sin(time * 60 + z.id) * 1.5 : 0;
      const x = z.x + ux * (10 - p * 8) - uy * shake;
      const y = z.y + uy * (10 - p * 8) + ux * shake;
      const s = 1.15 + p * 0.55;
      g.poly([x + ux * 18 * s, y + uy * 18 * s, x - uy * 6 * s, y + ux * 6 * s, x - ux * 13 * s, y - uy * 13 * s, x + uy * 6 * s, y - ux * 6 * s])
        .fill({ color: 0xd9ccff, alpha: 1 })
        .stroke({ width: 2, color: 0xffffff, alpha: 1 });
      return true;
    }
    if (z.kind === HZ.prism || z.kind === HZ.prismBounce) {
      // one beam, however often it bends: the fill runs from her mirror to the pane, turns and runs on
      const a = this.sim ? arenaOf(this.sim) : undefined;
      let q = p;
      let from = 0;
      for (const pr of a?.prisms ?? []) {
        let d = 0;
        for (let i = 0; i + 3 < pr.pts.length; i += 2) {
          const l = Math.hypot(pr.pts[i + 2] - pr.pts[i], pr.pts[i + 3] - pr.pts[i + 1]);
          if (Math.abs(pr.pts[i + 2] - z.x2) + Math.abs(pr.pts[i + 3] - z.y2) < 1) {
            q = Math.max(0, Math.min(1, (p * pathLen(pr.pts) - d) / l));
            from = d;
          }
          d += l;
        }
      }
      // (a beam that comes back the way it went would cross its own arrows: the first leg's give way to
      // the fill, a bounced leg's appear when the fill has turned)
      this.lane(g, z.x, z.y, z.x2, z.y2, z.r, q, late, time, from, z.kind === HZ.prism ? q : q > 0 ? 0 : 1);
      if (q > 0) g.moveTo(z.x, z.y).lineTo(z.x + (z.x2 - z.x) * q, z.y + (z.y2 - z.y) * q).stroke({ width: 3 + 2 * p, color: C_CYAN, alpha: 0.9 });
      return true;
    }
    if (z.kind === HZ.rain) {
      g.circle(z.x, z.y, z.r).fill({ color: C_DANGER, alpha: 0.12 });
      g.circle(z.x, z.y, z.r).stroke({ width: 7, color: C_INK, alpha: 0.6 });
    }
    return false;
  }

  /**
   * An image out of the frame: a little silver pane at the frame's edge, the
   * same for every image, except that hers casts her shadow, down and to the
   * right as it falls from her on the floor.
   */
  private pointer(g: Graphics, cull: Cull, e: Enemy): void {
    const o = this.ctx.renderer.toScreen(0, 0);
    const k = 1 / (this.ctx.renderer.toScreen(1, 0).x - o.x); // world units in one screen pixel
    const x0 = cull.camX - (cull.hw - 70);
    const x1 = cull.camX + (cull.hw - 70);
    const y0 = cull.camY - (cull.top - 110);
    const y1 = cull.camY + (cull.bot - 70);
    const ty = e.y - 50;
    if (e.x > x0 - 16 && e.x < x1 + 16 && ty > y0 + 90 * k && ty < y1 + 20) return;
    // (a little farther in on the right, for every image alike: there is room there for a shadow to fall)
    const x = Math.max(x0 + 20 * k, Math.min(x1 - 36 * k, e.x));
    const y = Math.max(y0 + 185 * k, Math.min(y1 - 60 * k, ty));
    const d = Math.hypot(e.x - x, ty - y) || 1;
    const ux = (e.x - x) / d;
    const uy = (ty - y) / d;
    if (e.kind === BOSS_KIND) {
      const s = SHADE.map((v, i) => (i % 2 ? y : x) + v * k);
      g.poly(s).stroke({ width: 2 * k, color: C_LILAC, alpha: 0.3, join: 'round' }).fill({ color: 0x030109, alpha: 0.85 });
    }
    g.poly([x + ux * 17 * k, y + uy * 17 * k, x - uy * 10 * k, y + ux * 10 * k, x - ux * 10 * k, y - uy * 10 * k, x + uy * 10 * k, y - ux * 10 * k])
      .fill({ color: 0x35206e, alpha: 0.95 })
      .stroke({ width: 2.5 * k, color: C_SILVER, alpha: 0.95, join: 'round' });
    g.poly([x + ux * 10 * k, y + uy * 10 * k, x - uy * 4 * k, y + ux * 4 * k, x - ux * 4 * k, y - uy * 4 * k, x + uy * 4 * k, y - ux * 4 * k]).fill({ color: C_LILAC, alpha: 1 });
  }

  /**
   * Every image, all weighed alike, so the frame never says which is real.
   * The mirror ring is wider than the farthest view: when both sides cannot
   * fit, the frame leans toward the side Wick is on.
   */
  subjects(sim: Sim): [number, number][] {
    const a = arenaOf(sim);
    if (!a) return [];
    const out: [number, number][] = [];
    let x0 = sim.hero.x;
    let x1 = sim.hero.x;
    for (const e of images(sim, a)) {
      // (while they blink, look where they are going)
      const m = a.blink?.moves.get(e.id);
      const x = m ? m[2] : e.x;
      const y = m ? m[3] : e.y;
      out.push([x, y - 90], [x, y + 10]);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
    }
    const R = this.ctx.renderer;
    const room = R.width / 2 / R.scale / FAR - 46;
    const spare = (x1 - x0) / 2 - room;
    if (spare > 0) {
      // the frame's middle is the middle of these points: one more point past an edge moves it
      const mid = (x0 + x1) / 2;
      const lean = Math.max(-spare, Math.min(spare, (sim.hero.x - mid) * 0.8));
      if (lean > 0) out.push([x1 + 2 * lean, sim.hero.y]);
      else if (lean < 0) out.push([x0 + 2 * lean, sim.hero.y]);
    }
    return out;
  }

  hazardObject(z: Hazard, p: number) {
    if (z.kind !== HZ.rain) return null;
    return { tex: 'veyra_fallpane', x: z.x, y: z.y - (1 - p) * 280, scale: (z.r / 60) * (0.45 + 0.55 * p), rot: (z.id % 7) * 0.5 + p * 0.8, alpha: 0.35 + 0.65 * p };
  }

  private shatter(x: number, y: number, n: number, low: boolean, spread = 1): void {
    const fx = this.ctx.fx;
    const tex = this.ctx.atlas.get('veyra_frag');
    const count = low ? Math.ceil(n / 3) : n;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const sp = (80 + Math.random() * 220) * spread;
      fx.part(tex, x, y - 30, Math.cos(a) * sp, Math.sin(a) * sp - 120, 0.6 + Math.random() * 0.5, i % 3 === 0 ? C_CYAN : C_SILVER, 1.4, 0.6, 2.2, 420, false, false, 8);
    }
    fx.burst(x, y - 30, low ? 4 : 12, 0xffffff, 200 * spread, 0.35, 1.2);
  }

  private slide(x1: number, y1: number, x2: number, y2: number, life: number, delay = 0): void {
    const s = new Sprite(this.ctx.atlas.get('veyra_shard'));
    s.anchor.set(0.5);
    s.rotation = Math.atan2(y2 - y1, x2 - x1);
    s.scale.set(1.3);
    this.ctx.layers.shots.addChild(s);
    this.sliders.push({ s, x1, y1, x2, y2, t: -delay, life });
  }

  event(ev: SimEvent, sim: Sim, low: boolean, calm: boolean): boolean {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const R = this.ctx.renderer;
    const a = arenaOf(sim);
    this.calm = calm;
    if (ev.t === 'm') {
      if (!ev.k.startsWith('v5_')) return false;
      switch (ev.k) {
        case 'v5_entrance':
          fx.tween(at.get('glow'), ev.x, ev.y - 60, 1.2, C_LILAC, 2, 6, 0.9, 0, 1);
          this.shatter(ev.x, ev.y + 20, 10, low, 0.5);
          if (!calm) fx.screenFlash(0.25, C_SILVER, ev.x, ev.y);
          break;
        case 'v5_emerge':
          fx.tween(at.get('glow'), ev.x, ev.y - 40, 0.6, C_LILAC, 1, 3, 0.8, 0, 1);
          break;
        case 'v5_land':
          if (a) for (const e of images(sim, a)) {
            fx.tween(at.get('ring'), e.x, e.y, 0.3, C_SILVER, 0.2, 0.9, 0.8, 0, 0.45);
            if (!low) fx.burst(e.x, e.y - 40, 5, C_SILVER, 90, 0.3, 0.8);
          }
          break;
        case 'v5_shuffle':
          if (!calm) fx.screenFlash(0.18, C_SILVER, 0, 0);
          break;
        case 'v5_prismCharge':
          fx.tween(at.get('glow'), ev.x, ev.y - 70, V.prismWarn, C_CYAN, 0.3, 1.6, 0.4, 1, 1);
          break;
        case 'v5_prismFire': {
          const pr = a?.prisms[a.prisms.length - 1];
          if (pr) {
            this.beams.push({ pts: pr.pts.slice(), t: 0, life: 0.42, prism: true });
            for (const k of pr.panes) this.shatter(a!.panes[k].x, a!.panes[k].y, 6, low, 0.5);
          }
          R.shake(5, 0.2);
          if (!calm) fx.screenFlash(0.2, C_CYAN, ev.x, ev.y);
          break;
        }
        case 'v5_kaleido':
          fx.tween(at.get('ring'), 0, 0, 0.6, C_LILAC, 1, V.kalR / 57, 0.9, 0, 0.5);
          break;
        case 'v5_kalShot': {
          // the image throws its light on the pane behind it
          const pn = a?.panes[ev.a];
          if (pn) this.beams.push({ pts: [ev.x, ev.y - 60, pn.x, pn.y - 40], t: 0, life: 0.35, prism: false, thread: true });
          break;
        }
        case 'v5_crack':
          // a reflection cracks and falls apart: damage spent on nothing
          this.shatter(ev.x, ev.y, 16, low);
          fx.tween(at.get('ring'), ev.x, ev.y - 30, 0.35, C_SILVER, 0.2, 1.1, 1, 0, 1);
          break;
        case 'v5_phase':
          if (!calm) fx.screenFlash(0.3, C_LILAC, ev.x, ev.y);
          for (const p of a?.panes ?? []) fx.tween(at.get('glow'), p.x, p.y - 60, 0.8, C_LILAC, 1, 3, 0.8, 0, 1);
          break;
        case 'v5_defeat': {
          // every pane cracks; she shatters into light
          const gs = new Sprite(at.get('veyra_raise'));
          gs.anchor.copyFrom(at.get('veyra_raise').defaultAnchor ?? { x: 0.5, y: 0.86 });
          gs.position.set(ev.x, ev.y + 4);
          gs.scale.set(SCALE);
          gs.zIndex = ev.y + 4;
          this.ctx.layers.ents.addChild(gs);
          this.ghost?.destroy();
          this.ghost = gs;
          this.ghostT = 0;
          this.shatter(ev.x, ev.y, 40, low, 1.4);
          fx.tween(at.get('glow'), ev.x, ev.y - 50, 1.6, 0xffffff, 2, 9, 1, 0, 1);
          fx.tween(at.get('ring'), ev.x, ev.y - 40, 0.9, C_LILAC, 0.3, 6, 1, 0, 1);
          if (!calm) fx.screenFlash(0.6, 0xffffff, ev.x, ev.y);
          R.shake(10, 0.6);
          break;
        }
        default:
          break;
      }
      return true;
    }
    if (ev.t === 'hazardHit') {
      switch (ev.kind) {
        case HZ.kaleido: {
          // one shard of light runs in to the pane, off it, and on to the rim
          const ln = a?.lanes.find((v) => onLeg(v.pts, 0, ev));
          if (ln) {
            const q = ln.pts;
            this.slide(q[0], q[1], q[2], q[3], 0.1);
            this.slide(q[2], q[3], q[4], q[5], 0.12, 0.1);
            this.beams.push({ pts: q.slice(), t: 0, life: 0.3, prism: false });
            this.shatter(q[2], q[3], 4, low, 0.35);
          }
          return true;
        }
        case HZ.shard:
          this.slide(ev.x, ev.y, ev.x2, ev.y2, 0.16);
          this.beams.push({ pts: [ev.x, ev.y, ev.x2, ev.y2], t: 0, life: 0.26, prism: false });
          return true;
        case HZ.prism:
        case HZ.prismBounce:
          return true;
        case HZ.rain:
          this.shatter(ev.x, ev.y + 30, 14, low, 0.9);
          fx.tween(at.get('ring'), ev.x, ev.y, 0.3, C_SILVER, 0.3, ev.r / 50, 1, 0, 0.5);
          R.shake(4, 0.15);
          return true;
        default:
          return false;
      }
    }
    if (ev.t === 'death' && (ev.kind === MIRROR_KIND || ev.kind === BOSS_KIND)) return true;
    return false;
  }

  focus(sim: Sim): [number, number] | null {
    const a = arenaOf(sim);
    if (a && a.defeatT >= 0 && a.defeatT < 2) return [a.deadX, a.deadY - 30];
    return null;
  }

  destroy(): void {
    for (const m of this.imgs.values()) {
      m.body.destroy();
      m.after.destroy();
      m.pool.destroy();
      m.shadow?.destroy();
      m.glint?.destroy();
    }
    this.imgs.clear();
    for (const s of this.sliders) s.s.destroy();
    this.sliders.length = 0;
    this.ghost?.destroy();
    this.ghost = null;
    for (const s of [...this.points, ...this.lights]) s.destroy();
    for (const p of this.panes) {
      p.s.destroy();
      p.lit.destroy();
      p.crack.destroy();
    }
    this.points.length = 0;
    this.lights.length = 0;
    this.panes.length = 0;
    this.floor.destroy();
    this.topG.destroy();
    this.addG.destroy();
    this.ctx.layers.rim.clear();
  }
}

export const VEYRA_VIEW: LevelViewDef<VeyraArena> = {
  background: 0x07040f,
  sprites: veyraSprites,
  groundTile: veyraGround,
  vignette: veyraVignette,
  danger: { fill: VC.danger, hot: VC.dangerHot },
  heroLight: { tint: C_AMBER, scale: 1.1, alpha: 0.5 },
  create: (ctx) => new VeyraView(ctx),
};

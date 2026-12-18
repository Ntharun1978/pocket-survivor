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

interface Img {
  body: Sprite;
  pool: Sprite;
  shadow: Sprite | null;
  glint: Sprite | null;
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
}

class VeyraView implements LevelView<VeyraArena> {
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
  private time = 0;
  private sim: Sim | null = null;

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

  update(sim: Sim, a: VeyraArena, dt: number, _cull: Cull, low: boolean, time: number): void {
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
    // the whole bent path of a prism beam that is about to fire
    for (const pr of a.prisms) {
      if (pr.t >= pr.warn) continue;
      const p = pr.t / pr.warn;
      const pulse = 0.6 + Math.sin(time * 18) * 0.4;
      g.moveTo(pr.pts[0], pr.pts[1] - 40);
      for (let i = 2; i < pr.pts.length; i += 2) g.lineTo(pr.pts[i], pr.pts[i + 1]);
      g.stroke({ width: 2 + p * 3, color: C_CYAN, alpha: 0.5 + 0.4 * p * pulse });
      for (const k of pr.panes) {
        const pn = a.panes[k];
        g.circle(pn.x, pn.y, 10 + p * 14).stroke({ width: 3, color: C_SILVER, alpha: 0.5 + 0.5 * pulse });
        g.circle(pn.x, pn.y, 5).fill({ color: 0xffffff, alpha: 0.8 });
      }
    }
    // blink streaks: where each image is going
    const b = a.blink;
    if (b) {
      const p = b.t / b.dur;
      for (const [, m] of b.moves) {
        const k = Math.min(1, p * 1.6);
        const x = m[0] + (m[2] - m[0]) * k;
        const y = m[1] + (m[3] - m[1]) * k - 46;
        g.moveTo(m[0], m[1] - 46).lineTo(x, y).stroke({ width: b.shuffle ? 5 : 3, color: b.shuffle ? 0xffffff : C_LILAC, alpha: 0.55 * (1 - p * 0.5) });
        g.circle(x, y, b.shuffle ? 8 : 5).fill({ color: 0xffffff, alpha: 0.8 });
      }
    }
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
        ag.moveTo(bm.pts[0], bm.pts[1] - 40);
        for (let j = 2; j < bm.pts.length; j += 2) ag.lineTo(bm.pts[j], bm.pts[j + 1]);
      };
      path();
      ag.stroke({ width: 54 * f, color: C_VIOLET, alpha: 0.35 * f });
      path();
      ag.stroke({ width: 26 * f, color: C_CYAN, alpha: 0.7 * f });
      path();
      ag.stroke({ width: 8 * f + 2, color: 0xffffff, alpha: f });
    }

    // shards in flight
    for (let i = this.sliders.length - 1; i >= 0; i--) {
      const sl = this.sliders[i];
      sl.t += dt;
      const k = sl.t / sl.life;
      if (k >= 1) {
        sl.s.destroy();
        this.sliders.splice(i, 1);
        if (!low) this.ctx.fx.burst(sl.x2, sl.y2, 4, C_SILVER, 120, 0.3, 0.9);
        continue;
      }
      sl.s.position.set(sl.x1 + (sl.x2 - sl.x1) * k, sl.y1 + (sl.y2 - sl.y1) * k - 30);
      sl.s.alpha = k < 0.85 ? 1 : (1 - k) / 0.15;
    }

    // she shatters into light
    if (this.ghost) {
      this.ghostT += dt;
      const t = this.ghostT;
      const gs = this.ghost;
      gs.alpha = Math.max(0, 1 - Math.max(0, t - 0.7) / 0.6);
      gs.scale.set(SCALE * (1 + t * 0.12), SCALE * (1 + t * 0.12));
      gs.tint = t < 0.7 ? 0xffffff : 0xffffff;
      this.tex(gs, Math.floor(t * 14) % 2 === 0 && t < 0.7 ? 'veyra_raise_f' : 'veyra_raise');
      if (t > 1.4) {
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
      m = { body, pool, shadow, glint };
      this.imgs.set(e.id, m);
    }
    this.seen.add(e.id);
    return m;
  }

  drawSpecial(e: Enemy, sim: Sim, a: VeyraArena, _dt: number, time: number): boolean {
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
    // blinks: squeeze to a sliver of light, then appear at the new point
    const b = a.blink;
    if (b && b.moves.has(e.id)) {
      const p = b.t / b.dur;
      if (b.shuffle) {
        white = Math.floor(p * 10) % 2 === 0;
        alpha = 1 - p * 0.6;
        sx = 1 - p * 0.7;
      } else {
        sx = Math.max(0.08, 1 - p * 1.2);
        alpha = 1 - p * 0.5;
        white = p > 0.4;
      }
    }
    const face = sim.hero.x >= e.x ? 1 : -1;
    const bob = Math.sin(time * 2.2 + (e.kind === BOSS_KIND ? 0 : 0)) * 1.5;
    this.tex(m.body, white && this.ctx.atlas.has(name + '_f') ? name + '_f' : name);
    m.body.position.set(e.x, e.y + 4 + bob);
    m.body.scale.set(SCALE * face * sx, SCALE);
    m.body.alpha = alpha;
    m.body.zIndex = e.y + 4;
    // a crack runs across a reflection that has been hurt
    m.body.tint = e.kind === MIRROR_KIND && e.hp < e.maxHp * 0.5 ? 0xd8d0ee : 0xffffff;
    m.pool.position.set(e.x, e.y + 4);
    m.pool.scale.set(SCALE * 1.15);
    m.pool.alpha = alpha * 0.9;
    if (m.shadow) {
      m.shadow.position.set(e.x, e.y + 4);
      m.shadow.scale.set(SCALE * sx, SCALE);
      m.shadow.alpha = alpha;
    }
    if (m.glint) {
      const [gx, gy] = MIRROR_AT[name] ?? MIRROR_AT.veyra_a;
      m.glint.position.set(e.x + gx * SCALE * face * sx, e.y + 4 + bob + gy * SCALE);
      const pulse = 0.85 + Math.sin(time * 5.5) * 0.15;
      m.glint.scale.set(pulse);
      m.glint.rotation = Math.sin(time * 1.3) * 0.3;
      m.glint.alpha = alpha * (b && b.moves.has(e.id) ? 1 - b.t / b.dur : 1);
    }
    return true;
  }

  endSpecial(): void {
    for (const [id, m] of this.imgs) {
      if (this.seen.has(id)) continue;
      m.body.destroy();
      m.pool.destroy();
      m.shadow?.destroy();
      m.glint?.destroy();
      this.imgs.delete(id);
    }
    this.seen.clear();
  }

  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    if (z.kind === HZ.shard || z.kind === HZ.kaleido) {
      // the shard, hovering where it will be thrown from, pointing down its line
      const dx = z.x2 - z.x;
      const dy = z.y2 - z.y;
      const l = Math.hypot(dx, dy) || 1;
      const ux = dx / l;
      const uy = dy / l;
      const x = z.x + ux * 6;
      const y = z.y + uy * 6 - 30 - Math.sin(time * 10 + z.id) * 2;
      const s = 1 + p * 0.4;
      g.poly([x + ux * 16 * s, y + uy * 16 * s, x - uy * 5 * s, y + ux * 5 * s, x - ux * 12 * s, y - uy * 12 * s, x + uy * 5 * s, y - ux * 5 * s])
        .fill({ color: 0xd9ccff, alpha: 0.95 })
        .stroke({ width: 1.5, color: 0xffffff, alpha: 1 });
    }
    return false;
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

  private slide(x1: number, y1: number, x2: number, y2: number, life: number): void {
    const s = new Sprite(this.ctx.atlas.get('veyra_shard'));
    s.anchor.set(0.5);
    s.rotation = Math.atan2(y2 - y1, x2 - x1);
    s.scale.set(1.3);
    this.ctx.layers.shots.addChild(s);
    this.sliders.push({ s, x1, y1, x2, y2, t: 0, life });
  }

  event(ev: SimEvent, sim: Sim, low: boolean, calm: boolean): boolean {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const R = this.ctx.renderer;
    const a = arenaOf(sim);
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
          if (!calm) fx.screenFlash(0.18, C_SILVER, ev.x, ev.y);
          break;
        case 'v5_prismCharge':
          fx.tween(at.get('glow'), ev.x, ev.y - 70, V.prismWarn, C_CYAN, 0.3, 1.6, 0.4, 1, 1);
          break;
        case 'v5_prismFire': {
          const pr = a?.prisms[a.prisms.length - 1];
          if (pr) {
            this.beams.push({ pts: pr.pts.slice(), t: 0, life: 0.4 });
            for (const k of pr.panes) this.shatter(a!.panes[k].x, a!.panes[k].y, 6, low, 0.5);
          }
          R.shake(5, 0.2);
          if (!calm) fx.screenFlash(0.2, C_CYAN, ev.x, ev.y);
          break;
        }
        case 'v5_kaleido':
          fx.tween(at.get('ring'), 0, 0, 0.6, C_LILAC, 1, V.kalR / 57, 0.9, 0, 0.5);
          break;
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
          for (const p of a?.panes ?? []) this.shatter(p.x, p.y, 8, low, 0.6);
          break;
        }
        default:
          break;
      }
      return true;
    }
    if (ev.t === 'hazardHit') {
      switch (ev.kind) {
        case HZ.shard:
        case HZ.kaleido:
          this.slide(ev.x, ev.y, ev.x2, ev.y2, 0.22);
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

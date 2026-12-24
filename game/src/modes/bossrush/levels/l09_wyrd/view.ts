// How the Loom Room looks and moves: the three sisters as puppets (rig.ts),
// the crown of whoever's turn it is, their marks, the strung threads, and how
// they come out of the loom and go back to being thread.
//
// The rule of the picture: red is Brannoch's, green is Síle's, violet is Old
// Murrin's, on the floor as on their heads. Each hand also has its own mark
// (planks, stitches, plaited strands), so colour is never the only sign.
//
// The shared life itself is an enemy parked far outside the arena (sim.ts):
// it is never drawn, and everything that would happen at its place is shown
// on the sisters instead.
import { Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, EnemyArt, ViewCtx } from '../../../types';
import type { LevelView, LevelViewDef } from '../../contract';
import { arcPath } from '../../arc';
import { DYES, wyrdGround, wyrdSprites, wyrdVignette } from './art';
import { Rig, clamp01, lerp, near, type Drive } from './rig';
import { HZ, LOOM, R, SIS_B, SIS_KINDS, SIS_M, SIS_S, W, isActing, weaveCorners, wyrdState, type Thread, type WyrdState } from './sim';

const hexOf = (s: string): number => parseInt(s.slice(1), 16);
const DYE = DYES.map((d) => ({ thread: hexOf(d.thread), hot: hexOf(d.hot), cloth: hexOf(d.cloth), clothHi: hexOf(d.clothHi) }));
const RED = DYE[0];
const GREEN = DYE[1];
const VIOLET = DYE[2];
const INK = 0x07070d;
const LINT = 0xb9b4a8;
const WHITE = 0xffffff;
/** Sisters who wait their turn stand back in the shade a little. */
const SHADE = 0xbcb8c8;
const LETTER = 'bsm';
/** Parts that never blink white. */
const KEEP = /head|hammer|needle|distaff|spindle|hair/;
/** How far the weight of a crown sits above the feet when a sister leaves the frame. */
const CHEST = [90, 75, 60];
const TOP_OF = [200, 170, 150];

const mix = (a: number, b: number, t: number): number => {
  const f = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
/** A cheap stable random number for decoration number `i`. */
const hash = (i: number): number => {
  const s = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/** One sister on screen. */
class Doll {
  root = new Container();
  shadow = new Graphics();
  yarn: Graphics | null = null;
  sprites: Sprite[] = [];
  rig: Rig;
  /** Drawn position (a dash is one step in the rules, a streak here). */
  x = 0;
  y = 0;
  fx = 0;
  fy = 0;
  slide = 1;
  face = 1;
  speed = 0;
  px = 0;
  py = 0;
  /** 0..1 how lit her crown is, and seconds since it caught. */
  crown = 0;
  crownT = 9;
  /** Health lost already shown. */
  lost = 0;
  puffT = 0;
  act = 0;
  seen = false;
  /** 0..1 how much of her is out of the loom (entrance). */
  out = 1;
  land = 9;

  constructor(readonly who: number) {
    this.rig = new Rig(who);
    this.shadow.ellipse(0, 0, [54, 30, 50][who], [17, 10, 15][who]).fill({ color: 0x020207, alpha: 0.5 });
    this.root.addChild(this.shadow);
    for (let i = 0; i < this.rig.parts.length; i++) {
      if (who === SIS_M && this.rig.parts[i].tex === 'wyrd_m_spindle') {
        this.yarn = new Graphics();
        this.root.addChild(this.yarn);
      }
      const s = new Sprite();
      this.sprites.push(s);
      this.root.addChild(s);
    }
    this.root.visible = false;
  }
}

interface Scar {
  pts: number[];
  w: number;
  t: number;
  life: number;
}
interface Streak {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  t: number;
}
interface Whip {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  t: number;
  dur: number;
  /** Which way its halves recoil. */
  k: number;
}
interface Slice {
  s: Sprite;
  tex: Texture;
  who: number;
  /** Where it sits on her, and when it comes loose. */
  dy: number;
  at: number;
  side: number;
}
interface Fall {
  t: number;
  last: number;
  cx: number;
  cy: number;
  from: [number, number][];
  to: [number, number][];
  face: number[];
  bodies: Sprite[];
  slices: Slice[];
  ball: Sprite;
  snapped: boolean;
  dropped: boolean;
  low: boolean;
}

class WyrdView implements LevelView<WyrdState> {
  // three bodies and Wick: whoever acts has to be in the frame
  readonly zoomFar = 0.6;
  enemyArt: Record<string, EnemyArt> = {};
  private decor: Sprite[] = [];
  private floor = new Graphics();
  private ground = new Graphics();
  /** Threads stand on the floor among the bodies; their hot cores are repeated on top. */
  private lines: Graphics[] = [];
  private top = new Graphics();
  private pegs: Sprite[] = [];
  private pins: Sprite[] = [];
  private shears: Sprite[] = [];
  private dolls = [new Doll(0), new Doll(1), new Doll(2)];
  private crowns: Sprite[] = [];
  private glows: Sprite[] = [];
  private loomGlow: Sprite;
  private weight = [0, 0, 0];
  private pts: [number, number][] = [
    [0, 0],
    [0, 0],
    [0, 0],
  ];
  private scars: Scar[] = [];
  private streaks: Streak[] = [];
  private whips: Whip[] = [];
  private threadCut = new Map<number, { cut: number; pulse: number }>();
  /** Threads drawn lately: a cut one is gone from the rules by the time its event arrives. */
  private lastThreads: Thread[] = [];
  private fall: Fall | null = null;
  private weaveIn = 0;
  private low = false;
  private drive: Drive = { act: 0, speed: 0, aim: 0, left: 99, time: 0 };
  private slamLeft = 99;
  private dartLeft = 99;

  constructor(private ctx: ViewCtx) {
    const L = ctx.layers;
    const at = ctx.atlas;
    this.paintRim(L.rim);
    this.paintFloor(this.floor);
    L.decals.addChild(this.floor);
    const put = (tex: string, x: number, y: number, s = 1) => {
      const t = at.get(tex);
      const sp = new Sprite(t);
      sp.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
      sp.position.set(x, y);
      sp.scale.set(s);
      sp.zIndex = y;
      L.ents.addChild(sp);
      this.decor.push(sp);
      return sp;
    };
    put('wyrd_loom', 0, -R - 8, 1.15);
    // spindles tall as pillars along the north and the flanks (the south stays open)
    for (let i = 0; i < 11; i++) {
      const a = Math.PI + ((i + 0.5) / 11) * Math.PI;
      const x = Math.cos(a) * (R + 26);
      const y = Math.sin(a) * (R + 26);
      if (Math.abs(x) < 240) continue;
      put('wyrd_post_' + 'abc'[i % 3], x, y);
      const b = a + 0.14;
      const bx = Math.cos(b) * (R + 34);
      if (Math.abs(bx) > 250) put('wyrd_basket', bx, Math.sin(b) * (R + 34));
    }
    put('wyrd_basket', -232, -R + 20, 1.05);
    put('wyrd_basket', 236, -R + 22, 1.05);
    this.loomGlow = new Sprite(at.get('glow'));
    this.loomGlow.anchor.set(0.5);
    this.loomGlow.blendMode = 'add';
    this.loomGlow.tint = 0xcbbf9e;
    this.loomGlow.position.set(0, -R - 150);
    this.loomGlow.scale.set(11, 7);
    this.loomGlow.alpha = 0.16;
    L.add.addChild(this.loomGlow);
    L.groundFx.addChild(this.ground);
    for (let i = 0; i < 6; i++) {
      const g = new Graphics();
      L.ents.addChild(g);
      this.lines.push(g);
    }
    const sprite = (layer: Container, tex: string): Sprite => {
      const t = at.get(tex);
      const s = new Sprite(t);
      s.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
      s.visible = false;
      layer.addChild(s);
      return s;
    };
    for (let i = 0; i < 6; i++) this.pegs.push(sprite(L.ents, 'wyrd_peg_m'));
    for (let i = 0; i < 6; i++) this.pins.push(sprite(L.ents, 'wyrd_pin'));
    for (const d of this.dolls) L.ents.addChild(d.root);
    for (let i = 0; i < 3; i++) {
      const g = sprite(L.add, 'glow');
      g.anchor.set(0.5);
      g.blendMode = 'add';
      g.tint = DYE[i].thread;
      this.glows.push(g);
    }
    L.top.addChild(this.top);
    for (let i = 0; i < 3; i++) this.crowns.push(sprite(L.top, 'wyrd_crown_' + LETTER[i]));
    for (let i = 0; i < 2; i++) this.shears.push(sprite(L.top, 'wyrd_shears'));
  }

  // ------------------------------------------------------------- the room

  private paintRim(g: Graphics): void {
    g.circle(0, 0, R + 230).stroke({ width: 460, color: 0x08090e, alpha: 1 });
    // boards beyond the cloth
    g.circle(0, 0, R + 44).stroke({ width: 86, color: 0x1a1512, alpha: 1 });
    for (const r of [R + 24, R + 46, R + 68]) g.circle(0, 0, r).stroke({ width: 2, color: 0x0c0a09, alpha: 0.9 });
    // the floor is one round cloth: a bound edge and a fringe
    const n = 150;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const w = hash(i) * 0.012 - 0.006;
      const l = 20 + hash(i + 400) * 9;
      g.moveTo(Math.cos(a) * R, Math.sin(a) * R).lineTo(Math.cos(a + w) * (R + l), Math.sin(a + w) * (R + l));
    }
    g.stroke({ width: 5, color: 0x8b8068, alpha: 1, cap: 'round' });
    g.circle(0, 0, R - 2).stroke({ width: 13, color: 0x14171c, alpha: 1 });
    g.circle(0, 0, R + 3).stroke({ width: 3, color: 0x8b8068, alpha: 0.95 });
    g.circle(0, 0, R - 9).stroke({ width: 2, color: 0x8b8068, alpha: 0.55 });
  }

  /** The pattern woven into the middle of the cloth: dull, so nothing in it is ever mistaken for a mark. */
  private paintFloor(g: Graphics): void {
    const wool = 0x8f876f;
    const ring = (r: number, w: number, a: number, col = wool) => g.circle(0, 0, r).stroke({ width: w, color: col, alpha: a });
    g.circle(0, 0, R - 34).stroke({ width: 40, color: 0x15181d, alpha: 0.55 });
    ring(R - 14, 2, 0.35);
    ring(R - 55, 2, 0.35);
    const m = 72;
    for (let i = 0; i < m; i++) {
      const a = (i / m) * Math.PI * 2;
      const r = R - 34;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      g.poly([x + ux * 13, y + uy * 13, x - uy * 12, y + ux * 12, x - ux * 13, y - uy * 13, x + uy * 12, y - ux * 12]).fill({ color: [0x5e3431, 0x4a5530, 0x453a60][i % 3], alpha: 0.75 });
    }
    // a great three-loop knot, for three who are one
    g.circle(0, 0, 262).fill({ color: 0x14171c, alpha: 0.42 });
    ring(262, 5, 0.3);
    ring(250, 1.5, 0.3);
    ring(276, 1.5, 0.22);
    for (const [w, col, al] of [
      [30, 0x0f1115, 0.75],
      [22, 0x4c4a47, 0.62],
      [3, 0x8f876f, 0.3],
    ]) {
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i / 3) * Math.PI * 2;
        const n = 40;
        for (let k = 0; k <= n; k++) {
          const t = (k / n) * Math.PI * 2;
          const ex = Math.cos(t) * 128 + 108;
          const ey = Math.sin(t) * 66;
          const x = Math.cos(a) * ex - Math.sin(a) * ey;
          const y = Math.sin(a) * ex + Math.cos(a) * ey;
          if (k === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke({ width: w, color: col, alpha: al });
      }
    }
  }

  // ------------------------------------------------------------- lifetime

  private clearFall(): void {
    const f = this.fall;
    if (!f) return;
    for (const b of f.bodies) b.destroy();
    for (const s of f.slices) {
      s.s.destroy();
      s.tex.destroy(false);
    }
    f.ball.destroy();
    this.fall = null;
  }

  reset(_sim: Sim): void {
    this.clearFall();
    this.scars.length = this.streaks.length = this.whips.length = 0;
    this.threadCut.clear();
    this.lastThreads.length = 0;
    this.weaveIn = 0;
    for (let i = 0; i < 3; i++) {
      const d = this.dolls[i];
      d.root.visible = false;
      d.rig.reset();
      d.seen = false;
      d.lost = 0;
      d.crown = 0;
      this.weight[i] = 0;
      this.crowns[i].visible = this.glows[i].visible = false;
    }
    for (const s of this.pegs) s.visible = false;
    for (const s of this.pins) s.visible = false;
    for (const s of this.shears) s.visible = false;
    for (const g of this.lines) g.clear();
    this.ground.clear();
    this.top.clear();
  }

  // ------------------------------------------------------------- threads

  /**
   * A strung thread: three strands plaited hard round a white core. As its
   * anchor is hurt the strands part one by one, their ends curling off the
   * line, and the core thins: at a glance you see how much is left to cut.
   */
  private cord(g: Graphics, x1: number, y1: number, x2: number, y2: number, frac: number, vib: number, time: number, alpha: number, seed: number, col = VIOLET): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l = Math.hypot(dx, dy);
    if (l < 4) return;
    const ux = dx / l;
    const uy = dy / l;
    const nx = -uy;
    const ny = ux;
    const wave = (t: number) => (vib > 0.05 ? Math.sin(t * Math.PI) * Math.sin(time * 90 + t * 9) * vib : 0);
    const curve = (off: number) => {
      if (vib <= 0.05) {
        g.moveTo(x1 + nx * off, y1 + ny * off).lineTo(x2 + nx * off, y2 + ny * off);
        return;
      }
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const w = wave(t) + off;
        if (i === 0) g.moveTo(x1 + nx * w, y1 + ny * w);
        else g.lineTo(x1 + dx * t + nx * w, y1 + dy * t + ny * w);
      }
    };
    const whole = 3 - Math.min(2, Math.floor(frac * 3));
    curve(0);
    g.stroke({ width: 21, color: INK, alpha: 0.85 * alpha, cap: 'round' });
    curve(0);
    g.stroke({ width: 15 - frac * 4, color: col.thread, alpha, cap: 'round' });
    // the lay of the plait: dark slants between the strands that still hold
    const step = whole === 3 ? 11 : whole === 2 ? 17 : 30;
    const half = 7 - frac * 2;
    for (let d = step * 0.5; d < l - 3; d += step) {
      const w = wave(d / l);
      const x = x1 + ux * d + nx * w;
      const y = y1 + uy * d + ny * w;
      g.moveTo(x - ux * 4 - nx * half, y - uy * 4 - ny * half).lineTo(x + ux * 4 + nx * half, y + uy * 4 + ny * half);
    }
    g.stroke({ width: 2.4, color: col.cloth, alpha: 0.95 * alpha });
    curve(0);
    g.stroke({ width: 5.5 - frac * 3.2, color: frac > 0.66 && Math.sin(time * 16) > 0 ? col.cloth : WHITE, alpha, cap: 'round' });
    // frayed ends standing off the line, more of them and longer the nearer it is to parting
    const tufts = Math.round((l / 30) * Math.min(1, frac * 1.5));
    if (tufts > 0) {
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < tufts; i++) {
          const t = (i + 0.2 + hash(seed * 31 + i) * 0.6) / tufts;
          const side = i % 2 ? 1 : -1;
          const len = (13 + hash(seed + i * 7) * 17) * (0.5 + frac * 0.8);
          const lean = (hash(seed + i * 13) - 0.5) * 22 + Math.sin(time * 5 + i) * 3;
          const x = x1 + dx * t + nx * side * 5;
          const y = y1 + dy * t + ny * side * 5;
          g.moveTo(x, y).quadraticCurveTo(x + nx * side * len * 0.8 + ux * lean * 0.2, y + ny * side * len * 0.8 + uy * lean * 0.2, x + nx * side * len + ux * lean, y + ny * side * len + uy * lean);
        }
        g.stroke(pass === 0 ? { width: 5.6, color: INK, alpha: 0.75 * alpha, cap: 'round' } : { width: 2.8, color: col.hot, alpha, cap: 'round' });
      }
    }
  }

  private drawThreads(a: WyrdState, sim: Sim, cull: Cull, dt: number, time: number): void {
    const top = this.top;
    let line = 0;
    let peg = 0;
    let cutTags = 0;
    for (const s of this.shears) s.visible = false;
    const setPeg = (x: number, y: number, who: number, k: number) => {
      const s = this.pegs[peg++];
      if (!s) return;
      s.visible = true;
      s.texture = this.ctx.atlas.get('wyrd_peg_' + LETTER[who]);
      s.position.set(x, y);
      s.zIndex = y + 1;
      s.scale.set(1.15, 1.15 * k);
    };
    const rings = [0, 0, 0];
    for (const th of a.threads) {
      const g = this.lines[line++];
      let m = this.threadCut.get(th.id);
      if (!m) {
        m = { cut: 0, pulse: 1 };
        this.threadCut.set(th.id, m);
        this.lastThreads.push(th);
        if (this.lastThreads.length > 6) this.lastThreads.shift();
      }
      if (th.cut > m.cut + 0.5) m.pulse = Math.max(m.pulse, 0.45);
      m.cut = th.cut;
      m.pulse = Math.max(0, m.pulse - dt * 2.4);
      const frac = clamp01(th.cut / W.threadCut);
      const old = th.t > W.threadLife - 2 ? 0.55 + 0.35 * Math.sin(time * 14) : 1;
      if (g) {
        this.cord(g, th.x1, th.y1 - 6, th.x2, th.y2 - 6, frac, m.pulse * 9, time, old, th.id);
        g.zIndex = Math.min(th.y1, th.y2) + 2;
      }
      // glow on the cloth under it, and its core again above every effect
      this.ground.moveTo(th.x1, th.y1).lineTo(th.x2, th.y2).stroke({ width: 40, color: VIOLET.thread, alpha: (0.12 + m.pulse * 0.12) * old, cap: 'round' });
      top.moveTo(th.x1, th.y1 - 6).lineTo(th.x2, th.y2 - 6).stroke({ width: 3, color: VIOLET.hot, alpha: 0.4 * old });
      setPeg(th.x1, th.y1, th.a, 1);
      setPeg(th.x2, th.y2, th.b, 1);
      // who to hit: a slack line from the knot to the sister it hangs from, shears over her, a ring that empties
      const an = this.dolls[th.anchor];
      const [kx, ky] = th.anchor === th.a ? [th.x1, th.y1] : [th.x2, th.y2];
      const waist = an.y - CHEST[th.anchor] * 0.55;
      const far = Math.hypot(an.x - kx, waist - ky);
      if (far > 40) {
        const k = Math.max(4, Math.round(far / 16));
        for (let i = 0; i < k; i += 1) {
          const t0 = (i + ((time * 1.6) % 1)) / k;
          const t1 = Math.min(1, t0 + 0.45 / k);
          const sag = (t: number) => Math.sin(t * Math.PI) * Math.min(26, far * 0.12);
          top.moveTo(lerp(an.x, kx, t0), lerp(waist, ky - 8, t0) + sag(t0)).lineTo(lerp(an.x, kx, t1), lerp(waist, ky - 8, t1) + sag(t1));
        }
        top.stroke({ width: 2, color: VIOLET.hot, alpha: 0.5, cap: 'round' });
      }
      const r = [66, 46, 56][th.anchor] + rings[th.anchor]++ * 11;
      this.ground.circle(an.x, an.y, r).stroke({ width: 8, color: INK, alpha: 0.6 });
      const open = Math.PI * Math.max(0.02, 1 - frac);
      // it shortens from behind her, so what is left is always the part in front
      arcPath(this.ground, an.x, an.y, r, Math.PI / 2 - open, Math.PI / 2 + open).stroke({ width: 4.5, color: mix(VIOLET.thread, VIOLET.hot, m.pulse), alpha: 0.95 });
      const tag = this.shears[cutTags++];
      if (tag) {
        tag.visible = true;
        tag.position.set(an.x + (an.x > cull.camX ? -1 : 1) * [66, 44, 58][th.anchor], an.y - [112, 104, 96][th.anchor] - rings[th.anchor] * 4 + Math.sin(time * 4) * 3);
        tag.rotation = Math.sin(time * 7) * 0.12 * (1 + m.pulse * 3);
        tag.scale.set(1.45 + m.pulse * 0.5);
      }
    }
    // one being strung: its pegs come up out of the cloth while the mark warns
    const pd = a.pend;
    if (pd) {
      const z = sim.hazards.find((q) => q.kind === HZ.thread);
      const p = z ? clamp01(z.t / z.warn) : 1;
      setPeg(pd.x1, pd.y1, pd.i, clamp01(p * 3));
      setPeg(pd.x2, pd.y2, pd.j, clamp01(p * 3));
    }
    // the weave: the same cord on three sides, closing
    const w = a.weave;
    this.weaveIn += ((w ? 1 : 0) - this.weaveIn) * near(dt, 8);
    if (w && w.step < 3) {
      const cs = weaveCorners(w);
      if (w.step === 2) {
        const settle = Math.max(0, 1 - w.t * 2.5) * 10 + 0.8;
        for (let i = 0; i < 3; i++) {
          const [x1, y1] = cs[i];
          const [x2, y2] = cs[(i + 1) % 3];
          const g = this.lines[line++];
          if (g) {
            this.cord(g, x1, y1 - 6, x2, y2 - 6, 0, settle, time, 1, i + 1);
            g.zIndex = Math.min(y1, y2) + 2;
          }
          top.moveTo(x1, y1 - 6).lineTo(x2, y2 - 6).stroke({ width: 3, color: VIOLET.hot, alpha: 0.5 });
        }
      }
      const tri = [cs[0][0], cs[0][1], cs[1][0], cs[1][1], cs[2][0], cs[2][1]];
      const pulse = 0.5 + 0.5 * Math.sin(time * 7);
      this.ground.poly(tri).fill({ color: VIOLET.thread, alpha: (w.step === 0 ? 0.05 : 0.09 + pulse * 0.04) * this.weaveIn });
      // "get out": chevrons marching through each side
      if (w.k > 0.35) {
        for (let i = 0; i < 3; i++) {
          const mx = (cs[i][0] + cs[(i + 1) % 3][0]) / 2;
          const my = (cs[i][1] + cs[(i + 1) % 3][1]) / 2;
          const l = Math.hypot(mx - w.cx, my - w.cy) || 1;
          const ux = (mx - w.cx) / l;
          const uy = (my - w.cy) / l;
          for (let k = 0; k < 3; k++) {
            const q = (time * 0.9 + k / 3) % 1;
            const d = l * (0.35 + q * 0.6);
            const x = w.cx + ux * d;
            const y = w.cy + uy * d;
            top.moveTo(x - ux * 9 - uy * 15, y - uy * 9 + ux * 15).lineTo(x + ux * 6, y + uy * 6).lineTo(x - ux * 9 + uy * 15, y - uy * 9 - ux * 15).stroke({ width: 6, color: VIOLET.hot, alpha: Math.min(1, Math.sin(q * Math.PI) * 1.5) * this.weaveIn, cap: 'round', join: 'round' });
          }
        }
      }
      if (w.step === 0) {
        // the sides they are about to take, before there is any mark to dodge
        for (let i = 0; i < 3; i++) {
          const p = this.dolls[i];
          const q = this.dolls[(i + 1) % 3];
          top.moveTo(p.x, p.y - 6).lineTo(q.x, q.y - 6);
        }
        top.stroke({ width: 1.5, color: VIOLET.hot, alpha: 0.45 * this.weaveIn });
      }
    }
    for (let i = line; i < this.lines.length; i++) this.lines[i].visible = false;
    for (let i = 0; i < line && i < this.lines.length; i++) this.lines[i].visible = true;
    for (let i = peg; i < this.pegs.length; i++) this.pegs[i].visible = false;
    if (this.threadCut.size > 6) for (const id of this.threadCut.keys()) if (!a.threads.some((t) => t.id === id)) this.threadCut.delete(id);
  }

  /** Síle's needle lines: bright stitches run through the cloth, pinned at the far end. */
  private drawNeedles(a: WyrdState, time: number): void {
    const g = this.top;
    const gr = this.ground;
    let pin = 0;
    for (const nd of a.needles) {
      const left = W.needleLife - nd.t;
      const al = left < 0.5 ? 0.35 + 0.65 * (left / 0.5) : 1;
      const grow = clamp01(nd.t / 0.09);
      const x2 = lerp(nd.x1, nd.x2, grow);
      const y2 = lerp(nd.y1, nd.y2, grow);
      gr.moveTo(nd.x1, nd.y1).lineTo(x2, y2).stroke({ width: 26, color: GREEN.thread, alpha: 0.13 * al, cap: 'round' });
      gr.moveTo(nd.x1, nd.y1).lineTo(x2, y2).stroke({ width: 13, color: INK, alpha: 0.75 * al, cap: 'round' });
      gr.moveTo(nd.x1, nd.y1).lineTo(x2, y2).stroke({ width: 8, color: GREEN.thread, alpha: al, cap: 'round' });
      const l = Math.hypot(x2 - nd.x1, y2 - nd.y1);
      if (l > 6) {
        const ux = (x2 - nd.x1) / l;
        const uy = (y2 - nd.y1) / l;
        for (let d = 6; d < l - 4; d += 20) gr.moveTo(nd.x1 + ux * d, nd.y1 + uy * d).lineTo(nd.x1 + ux * Math.min(l, d + 11), nd.y1 + uy * Math.min(l, d + 11));
        gr.stroke({ width: 3, color: WHITE, alpha: 0.95 * al, cap: 'round' });
        // barbs: it still pricks
        for (let d = 16; d < l - 6; d += 40) gr.moveTo(nd.x1 + ux * d - uy * 9, nd.y1 + uy * d + ux * 9).lineTo(nd.x1 + ux * d + uy * 9, nd.y1 + uy * d - ux * 9);
        gr.stroke({ width: 2.2, color: GREEN.hot, alpha: 0.8 * al });
        g.moveTo(nd.x1, nd.y1).lineTo(x2, y2).stroke({ width: 2, color: GREEN.hot, alpha: (0.35 + 0.15 * Math.sin(time * 12)) * al });
      }
      const s = this.pins[pin++];
      if (s && grow >= 1) {
        s.visible = true;
        s.position.set(nd.x2, nd.y2 + 1);
        s.zIndex = nd.y2;
        s.alpha = al;
        s.rotation = 0.16 + Math.max(0, 0.4 - nd.t) * Math.sin(time * 70) * 0.7;
      } else if (s) s.visible = false;
    }
    for (let i = pin; i < this.pins.length; i++) this.pins[i].visible = false;
  }

  // -------------------------------------------------------------- per frame

  update(sim: Sim, a: WyrdState, dt: number, cull: Cull, low: boolean, time: number): void {
    this.low = low;
    const g = this.ground;
    const top = this.top;
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    g.clear();
    top.clear();
    for (const l of this.lines) l.clear();
    this.loomGlow.alpha = 0.15 + Math.sin(time * 0.9) * 0.03;
    this.slamLeft = this.dartLeft = 99;
    for (const z of sim.hazards) {
      if (z.kind === HZ.slam) this.slamLeft = Math.min(this.slamLeft, z.warn - z.t);
      else if (z.kind === HZ.dart) this.dartLeft = Math.min(this.dartLeft, z.warn - z.t);
    }

    // cracks left by the hammer
    for (let i = this.scars.length - 1; i >= 0; i--) {
      const s = this.scars[i];
      s.t += dt;
      const q = s.t / s.life;
      if (q >= 1) {
        this.scars.splice(i, 1);
        continue;
      }
      const path = () => {
        g.moveTo(s.pts[0], s.pts[1]);
        for (let k = 2; k < s.pts.length; k += 2) g.lineTo(s.pts[k], s.pts[k + 1]);
      };
      path();
      g.stroke({ width: s.w, color: INK, alpha: 0.75 * (1 - q), join: 'round', cap: 'round' });
      if (q < 0.45) {
        path();
        g.stroke({ width: s.w * 0.4, color: q < 0.12 ? RED.hot : RED.thread, alpha: 1 - q / 0.45, join: 'round', cap: 'round' });
      }
    }

    this.drawNeedles(a, time);
    if (!a.defeated) this.drawThreads(a, sim, cull, dt, time);
    else {
      for (const l of this.lines) l.visible = false;
      for (const s of this.pegs) s.visible = false;
      for (const s of this.shears) s.visible = false;
    }

    // darts: a flash of green where she went
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.t += dt;
      const q = s.t / 0.26;
      if (q >= 1) {
        this.streaks.splice(i, 1);
        continue;
      }
      const l = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) || 1;
      const w = 17 * (1 - q);
      const nx = (-(s.y2 - s.y1) / l) * w;
      const ny = ((s.x2 - s.x1) / l) * w;
      const bx = lerp(s.x1, s.x2, q * 0.8);
      const by = lerp(s.y1, s.y2, q * 0.8) - 34;
      top.poly([bx, by, s.x2 + nx, s.y2 - 34 + ny, s.x2 - nx, s.y2 - 34 - ny]).fill({ color: GREEN.thread, alpha: 0.55 * (1 - q) });
      top.moveTo(bx, by).lineTo(s.x2, s.y2 - 34).stroke({ width: 4 * (1 - q) + 1, color: WHITE, alpha: 1 - q });
    }
    // cut threads whip back to their pegs
    for (let i = this.whips.length - 1; i >= 0; i--) {
      const w = this.whips[i];
      w.t += dt;
      const q = w.t / w.dur;
      if (q >= 1) {
        this.whips.splice(i, 1);
        continue;
      }
      const mx = (w.x1 + w.x2) / 2;
      const my = (w.y1 + w.y2) / 2;
      const l = Math.hypot(w.x2 - w.x1, w.y2 - w.y1) || 1;
      const nx = -(w.y2 - w.y1) / l;
      const ny = (w.x2 - w.x1) / l;
      for (const [ex, ey, s] of [
        [w.x1, w.y1, 1],
        [w.x2, w.y2, -1],
      ]) {
        const reach = 1 - q * q;
        const tx = lerp(ex, mx, reach);
        const ty = lerp(ey, my, reach);
        const curl = Math.sin(q * Math.PI * 2.4) * 70 * (1 - q * 0.4) * s * w.k;
        top.moveTo(ex, ey - 6).bezierCurveTo(lerp(ex, tx, 0.4) + nx * curl, lerp(ey, ty, 0.4) + ny * curl - 14, lerp(ex, tx, 0.8) - nx * curl, lerp(ey, ty, 0.8) - ny * curl - 20, tx + nx * curl * 0.7, ty + ny * curl * 0.7 - 16 * q);
      }
      top.stroke({ width: 6 * (1 - q * 0.6), color: VIOLET.thread, alpha: 1 - q, cap: 'round' });
    }

    this.updateSubjects(sim, a, dt);
    if (!a.defeated) {
      this.edgePointers(a, cull, time);
      this.countPips(sim, a, time);
      this.drawPlaces(a, time);
    }
    if (this.fall) this.updateFall(dt, time);
    if (!low && Math.random() < dt * 5) fx.part(at.get('dot'), cull.camX + (Math.random() - 0.5) * cull.hw * 2, cull.camY + (Math.random() - 0.7) * 500, 8 - Math.random() * 16, 6 + Math.random() * 10, 4, LINT, 0.35, 0.2, 0.2, 0, false, false);
  }

  /** Where each of the three is walking before the count: her colour in loose dots to a small knot. Harmless, so thin and broken. */
  private drawPlaces(a: WyrdState, time: number): void {
    const sp = a.spread;
    if (!sp) return;
    const g = this.ground;
    const al = clamp01(sp.t * 6);
    for (let i = 0; i < 3; i++) {
      const [x, y] = sp.at[i];
      const d = this.dolls[i];
      const col = DYE[i];
      const l = Math.hypot(x - d.x, y - d.y);
      for (let q = 14 + ((time * 60) % 18); q < l - 20; q += 18) g.circle(d.x + ((x - d.x) * q) / l, d.y + ((y - d.y) * q) / l, 2.6).fill({ color: col.thread, alpha: 0.8 * al });
      const r = 11 + Math.sin(time * 9 + i) * 1.5;
      for (let k = 0; k < 3; k++) {
        const t = -Math.PI / 2 + (k / 3) * Math.PI * 2;
        g.circle(x + Math.cos(t) * r * 0.8, y + Math.sin(t) * r * 0.55, r).stroke({ width: 2.4, color: col.thread, alpha: 0.9 * al });
      }
    }
  }

  /** The shared count of phase three, over Wick's head where the eyes are: one bead per sister. */
  private countPips(sim: Sim, a: WyrdState, time: number): void {
    if (a.crown !== 3 || a.count <= 0 || a.step > 1) return;
    const z = sim.hazards.length ? sim.hazards[0] : null;
    if (a.step === 1 && z && z.t > 0.35) return;
    const h = sim.hero;
    const y = h.y - 122;
    this.top.roundRect(h.x - 42, y - 15, 84, 30, 15).fill({ color: INK, alpha: 0.72 });
    for (let i = 0; i < 3; i++) {
      const on = a.count > i;
      const x = h.x + (i - 1) * 25;
      const r = on ? 9.5 + (a.count === i + 1 ? 2 + Math.sin(time * 22) * 1.2 : 0) : 5.5;
      this.top.poly([x, y - r, x + r * 0.85, y, x, y + r, x - r * 0.85, y]).fill({ color: on ? DYE[i].thread : 0x3a3846, alpha: 1 });
      if (on) this.top.poly([x, y - r, x + r * 0.85, y, x, y + r, x - r * 0.85, y]).stroke({ width: 1.8, color: DYE[i].hot });
    }
  }

  /** A sister out of the frame is still in the fight: her colour and her tool, at the edge she left by. */
  private edgePointers(a: WyrdState, cull: Cull, time: number): void {
    const hw = cull.hw - 70 - 24;
    const up = cull.top - 110 - 170;
    const dn = cull.bot - 70 - 60;
    for (let i = 0; i < 3; i++) {
      const d = this.dolls[i];
      if (!d.seen || !d.root.visible || d.out < 1) continue;
      const dx = d.x - cull.camX;
      const dy = d.y - CHEST[i] - cull.camY;
      if (Math.abs(dx) < hw + 26 && dy > -up - 90 && dy < dn + 60) continue;
      const x = cull.camX + Math.max(-hw, Math.min(hw, dx));
      const y = cull.camY + Math.max(-up, Math.min(dn, dy));
      const an = Math.atan2(cull.camY + dy - y, cull.camX + dx - x);
      const on = isActing(a, i);
      const r = on ? 17 + Math.sin(time * 10) * 1.5 : 13;
      const al = on ? 1 : 0.75;
      const c = Math.cos(an);
      const s = Math.sin(an);
      const t = this.top;
      t.poly([x + c * (r + 11), y + s * (r + 11), x - s * r * 0.75 + c * r * 0.5, y + c * r * 0.75 + s * r * 0.5, x + s * r * 0.75 + c * r * 0.5, y - c * r * 0.75 + s * r * 0.5]).fill({ color: DYE[i].thread, alpha: al });
      t.circle(x, y, r).fill({ color: INK, alpha: 0.88 }).stroke({ width: on ? 3.5 : 2, color: DYE[i].thread, alpha: al });
      if (i === SIS_B) {
        t.rect(x - 7, y - 7, 14, 7).fill({ color: DYE[i].hot, alpha: al });
        t.rect(x - 1.5, y, 3, 8).fill({ color: DYE[i].hot, alpha: al });
      } else if (i === SIS_S) t.moveTo(x - 7, y + 7).lineTo(x + 8, y - 8).stroke({ width: 2.6, color: DYE[i].hot, alpha: al, cap: 'round' });
      else {
        t.moveTo(x, y - 9).lineTo(x, y + 9).stroke({ width: 2, color: DYE[i].hot, alpha: al, cap: 'round' });
        t.ellipse(x, y - 1, 5, 6).fill({ color: DYE[i].hot, alpha: al });
      }
    }
  }

  // ------------------------------------------------------------- the camera

  /**
   * Which of the three the camera tries to hold with Wick. All of them when
   * they fit in the widest frame; otherwise whoever's turn it is first, then
   * the nearest. Each one's pull fades in and out, so the frame never jumps.
   */
  private updateSubjects(sim: Sim, a: WyrdState, dt: number): void {
    const h = sim.hero;
    let x0 = h.x;
    let x1 = h.x;
    let y0 = h.y;
    let y1 = h.y;
    const want = [0, 0, 0];
    const taken = [false, false, false];
    for (let n = 0; n < 3; n++) {
      let best = -1;
      let bs = Infinity;
      for (let i = 0; i < 3; i++) {
        const d = this.dolls[i];
        if (taken[i] || !a.sis[i]) continue;
        const s = Math.hypot(d.x - h.x, d.y - h.y) - (a.crown === i ? (a.sis[i].busy ? 1000 : 250) : 0) - (a.threads.some((t) => t.anchor === i) ? 600 : 0) - (this.weight[i] > 0.5 ? 40 : 0);
        if (s < bs) {
          bs = s;
          best = i;
        }
      }
      if (best < 0) break;
      taken[best] = true;
      const d = this.dolls[best];
      const nx0 = Math.min(x0, d.x);
      const nx1 = Math.max(x1, d.x);
      const ny0 = Math.min(y0, d.y - TOP_OF[best]);
      const ny1 = Math.max(y1, d.y);
      if (nx1 - nx0 <= 440 && ny1 - ny0 <= 820) {
        want[best] = 1;
        x0 = nx0;
        x1 = nx1;
        y0 = ny0;
        y1 = ny1;
      } else if (n === 0) {
        want[best] = 0.7;
      }
    }
    for (let i = 0; i < 3; i++) {
      this.weight[i] += (want[i] - this.weight[i]) * near(dt, 3);
      const d = this.dolls[i];
      const p = this.pts[i];
      p[0] = lerp(h.x, d.x, this.weight[i]);
      p[1] = lerp(h.y, d.y - TOP_OF[i] * 0.75, this.weight[i]);
    }
  }

  subjects(sim: Sim): [number, number][] {
    const a = wyrdState(sim);
    // the entrance: the foot of the loom and the floor they land on
    if (!a || !a.sis.length || a.sis[SIS_M].e.age < W.intro) return [[0, -R + 60]];
    return this.pts;
  }

  focus(_sim: Sim): [number, number] | null {
    const f = this.fall;
    return f && f.t < 3 ? [f.cx, f.cy - 40] : null;
  }

  // ------------------------------------------------------------- the sisters

  drawSpecial(e: Enemy, sim: Sim, a: WyrdState, dt: number, time: number): boolean {
    // the life they share has no body
    if (e.kind === 'wyrd') return true;
    const who = SIS_KINDS.indexOf(e.kind);
    if (who < 0) return false;
    const si = a.sis[who];
    if (!si || si.e !== e) return true;
    const d = this.dolls[who];
    const at = this.ctx.atlas;
    const fx = this.ctx.fx;
    if (!d.seen) {
      d.seen = true;
      d.x = d.px = e.x;
      d.y = d.py = e.y;
      d.lost = si.lost;
      d.slide = 1;
      d.land = 9;
      this.weight[who] = 1;
    }
    // where she is drawn: a dash slides there in a blink instead of jumping
    const hop = Math.hypot(e.x - d.px, e.y - d.py);
    if (hop > 60 && a.crown >= 0) {
      d.fx = d.x;
      d.fy = d.y;
      d.slide = 0;
    }
    const sp = dt > 0 && hop < 60 ? hop / dt : 0;
    d.speed += (sp - d.speed) * near(dt, 9);
    d.px = e.x;
    d.py = e.y;
    d.slide = Math.min(1, d.slide + dt / 0.085);
    d.x = lerp(d.fx, e.x, d.slide);
    d.y = lerp(d.fy, e.y, d.slide);
    if (d.slide >= 1) {
      d.x = e.x;
      d.y = e.y;
    }

    // the entrance: spun out of the loom one after another
    const t0 = 0.45 + who * 0.55;
    const intro = e.age < W.intro;
    d.out = intro ? clamp01((e.age - t0) / 1.1) : 1;
    d.root.visible = d.out > 0;
    if (intro && d.out > 0 && d.out < 1) this.spinOut(d, time);
    if (d.out >= 1) {
      if (d.land > 5 && intro && e.age < t0 + 1.25) {
        d.land = 0;
        fx.ring(d.x, d.y, 70, DYE[who].thread, 0.4);
        for (let i = 0; i < (this.low ? 4 : 10); i++) this.puff(d.x, d.y - 6, DYE[who].clothHi, 150);
        if (who === SIS_B) this.ctx.renderer.shake(7, 0.3);
      }
      d.land += dt;
    }

    // facing: toward what her weapon points at
    const c = Math.cos(si.ang);
    if (Math.abs(c) > 0.12 || si.act > 0) d.face += ((c >= 0 ? 1 : -1) - d.face) * near(dt, 20);
    const f = d.face >= 0 ? 1 : -1;
    const k = this.drive;
    k.act = si.act;
    if (d.out < 1) k.act = 4;
    else if (d.land < 0.55) k.act = who === SIS_B ? 2 : who === SIS_S ? 1 : 4; // a flourish as she lands
    k.speed = a.weave ? 0 : d.speed;
    k.aim = Math.atan2(Math.sin(si.ang), Math.cos(si.ang) * f);
    k.left = who === SIS_B ? this.slamLeft : who === SIS_S ? this.dartLeft : 99;
    k.time = time + who * 1.7;
    if (a.weave && a.weave.step >= 1) {
      const m = Math.atan2(a.weave.cy - e.y, a.weave.cx - e.x);
      d.face = Math.cos(m) >= 0 ? 1 : -1;
    }

    // a struck sister: a jolt, tufts of her own wool, and brighter when the blow counts for more
    d.puffT -= dt;
    if (si.lost > d.lost + 0.5) {
      if (d.puffT <= 0) {
        d.puffT = 0.14;
        d.rig.jolt = 1;
        const on = isActing(a, who);
        const n = this.low ? 1 : on ? 4 : 2;
        for (let i = 0; i < n; i++) this.puff(d.x + (Math.random() - 0.5) * 40, d.y - CHEST[who] + (Math.random() - 0.5) * 40, on ? DYE[who].thread : DYE[who].clothHi, on ? 170 : 110);
        if (on && !this.low) fx.burst(d.x, d.y - CHEST[who], 4, DYE[who].hot, 200, 0.28, 1);
      }
      d.lost = si.lost;
    }

    d.rig.update(k, dt);
    if (d.rig.stomp && !this.low) for (let i = 0; i < 3; i++) this.puff(d.x + (Math.random() - 0.5) * 50, d.y + 2, 0x4a463e, 50);

    // whose turn it is
    const lit = a.crown === who || (a.crown === 3 && (a.step > 0 || a.count > who));
    const was = d.crown;
    d.crown += ((lit && d.out >= 1 ? 1 : 0) - d.crown) * near(dt, lit ? 14 : 8);
    if (lit && was < 0.15 && d.crown >= 0.15) d.crownT = 0;
    d.crownT += dt;

    // in the shade while she waits; full light when it is her turn, or when she is the one to hit
    const lift = Math.max(d.crown, intro ? 1 : 0, a.weave ? 0.7 : 0, a.threads.some((t) => t.anchor === who) ? 0.55 : 0);
    const spin = d.out < 1 ? Math.cos(e.age * 17 + who) : 1;
    // a blow blinks white on her body only when it counts in full; head and weapon stay, so you always know who it is
    // one body blinks at a time, the one struck last: three white shapes at once would hide the marks
    const flash = e.flash > 0 && lift > 0.5 && a.lastHit === who;
    const root = d.root;
    root.position.set(d.x, d.y);
    root.zIndex = d.y;
    root.scale.set((Math.abs(d.face) < 0.15 ? 0.15 * f : d.face) * spin * (0.55 + 0.45 * d.out), 0.55 + 0.45 * d.out);
    root.alpha = clamp01(d.out * 5);
    const cold = e.freezeT > 0 ? 0x8fd0ff : e.chillT > 0 ? 0xc4e4ff : 0xffffff;
    root.tint = cold !== 0xffffff ? cold : mix(SHADE, 0xffffff, lift);
    const parts = d.rig.parts;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const s = d.sprites[i];
      s.visible = p.on;
      if (!p.on) continue;
      const tx = at.get(flash && !KEEP.test(p.tex) ? p.tex + '_f' : p.tex);
      if (s.texture !== tx) {
        s.texture = tx;
        s.anchor.copyFrom(tx.defaultAnchor ?? { x: 0.5, y: 0.5 });
      }
      s.position.set(p.x, p.y);
      s.rotation = p.rot;
      s.scale.set(p.sx, p.sy);
    }
    if (d.yarn) {
      const y = d.rig.yarn;
      const g = d.yarn;
      g.clear();
      g.moveTo(y[0], y[1]).quadraticCurveTo((y[0] + y[2]) / 2 + 4, (y[1] + y[3]) / 2 + 12, y[2], y[3]).lineTo(y[4], y[5]).stroke({ width: 2, color: VIOLET.hot, alpha: 0.95 });
    }
    this.drawCrown(d, si.act, time);
    void sim;
    return true;
  }

  /** The crown, its light, and a ring of her colour on the cloth at her feet. */
  private drawCrown(d: Doll, act: number, time: number): void {
    const who = d.who;
    const s = this.crowns[who];
    const g = this.glows[who];
    const v = d.crown;
    s.visible = g.visible = v > 0.03;
    if (!s.visible) return;
    const f = d.face >= 0 ? 1 : -1;
    const pop = d.crownT < 0.35 ? Math.sin((d.crownT / 0.35) * Math.PI) * 0.55 : 0;
    const x = d.x + d.rig.crownX * f;
    const y = d.y + d.rig.crownY - 8 + Math.sin(time * 3.2 + who) * 3 - (1 - v) * 26;
    s.position.set(x, y);
    s.scale.set((1.12 + pop) * (0.5 + v * 0.5));
    s.alpha = v;
    s.rotation = Math.sin(time * 2.3 + who) * 0.05;
    g.position.set(x, y - 6);
    g.scale.set((3 + pop * 4 + Math.sin(time * 8) * 0.12) * v);
    g.alpha = 0.5 * v;
    // woven ring: her colour, in dashes that turn faster while she winds up
    const r = [64, 46, 56][who];
    const n = 14;
    const turn = time * (act === 1 || act === 4 ? 2.4 : 0.8);
    const gr = this.ground;
    for (let i = 0; i < n; i++) {
      const a0 = turn + (i / n) * Math.PI * 2;
      const a1 = a0 + 0.25;
      gr.moveTo(d.x + Math.cos(a0) * r, d.y + Math.sin(a0) * r * 0.42).lineTo(d.x + Math.cos(a1) * r, d.y + Math.sin(a1) * r * 0.42);
    }
    gr.stroke({ width: 4.5, color: DYE[who].thread, alpha: 0.85 * v, cap: 'round' });
    if (d.crownT < 0.5) {
      const q = d.crownT / 0.5;
      gr.ellipse(d.x, d.y, r + q * 70, (r + q * 70) * 0.42).stroke({ width: 5 * (1 - q) + 1, color: DYE[who].hot, alpha: 1 - q });
    }
  }

  /** Wound in her own thread, whirling, still tied to the loom. */
  private spinOut(d: Doll, time: number): void {
    const c = DYE[d.who];
    const t = this.top;
    const fade = 1 - d.out;
    const by = -R - 40;
    const sway = Math.sin(time * 20 + d.who) * 16 * fade;
    t.moveTo(LOOM[0] + (d.who - 1) * 60, by).quadraticCurveTo((d.x + LOOM[0]) / 2 + sway, (d.y + by) / 2, d.x, d.y - 70).stroke({ width: 5, color: INK, alpha: 0.5 * Math.min(1, fade * 4) });
    t.moveTo(LOOM[0] + (d.who - 1) * 60, by).quadraticCurveTo((d.x + LOOM[0]) / 2 + sway, (d.y + by) / 2, d.x, d.y - 70).stroke({ width: 3, color: c.thread, alpha: Math.min(1, fade * 4) });
    const tall = [150, 140, 100][d.who] * (0.55 + 0.45 * d.out);
    const wide = [58, 28, 50][d.who];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const q = i / (n - 1);
      if (q < d.out * 1.15 - 0.15) continue;
      const yy = d.y - q * tall;
      const w = wide * (1.1 - q * 0.35);
      const o = Math.sin(time * 26 + i) * 5;
      t.moveTo(d.x - w, yy + o).quadraticCurveTo(d.x, yy + 13 - o, d.x + w, yy - o);
    }
    t.stroke({ width: 4, color: c.thread, alpha: 0.95, cap: 'round' });
    if (!this.low && Math.random() < 0.6) this.puff(d.x + (Math.random() - 0.5) * 50, d.y - Math.random() * tall, c.clothHi, 90);
  }

  private puff(x: number, y: number, tint: number, sp: number): void {
    const a = Math.random() * Math.PI * 2;
    this.ctx.fx.part(this.ctx.atlas.get('wyrd_puff'), x, y, Math.cos(a) * sp, Math.sin(a) * sp * 0.6 - sp * 0.4, 0.5 + Math.random() * 0.35, tint, 0.55 + Math.random() * 0.4, 0.15, 3, 130, false, false, 1);
  }

  endSpecial(): void {
    if (!this.fall) return;
    for (let i = 0; i < 3; i++) {
      this.dolls[i].root.visible = false;
      this.crowns[i].visible = this.glows[i].visible = false;
    }
  }

  // -------------------------------------------------------------- the marks

  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    if (z.shape !== 'line') return false;
    const dx = z.x2 - z.x;
    const dy = z.y2 - z.y;
    const l = Math.hypot(dx, dy) || 1;
    const ux = dx / l;
    const uy = dy / l;
    const late = p > 0.7;
    const pulse = 0.75 + Math.sin(time * 16) * 0.25;
    switch (z.kind) {
      case HZ.slam:
        this.markPlanks(g, z, p, l, ux, uy, late, pulse);
        return true;
      case HZ.dart:
        this.markStitch(g, z, p, l, ux, uy, late, pulse, time);
        return true;
      case HZ.thread:
      case HZ.weave:
        this.markStrands(g, z, p, l, ux, uy, late, pulse, time);
        return true;
      case HZ.quake:
        this.markCrack(g, z, p, l, ux, uy, late, pulse);
        return true;
      default:
        return false;
    }
  }

  private lane(g: Graphics, z: Hazard, l: number, ux: number, uy: number, r: number, to = l): Graphics {
    const nx = -uy * r;
    const ny = ux * r;
    return g.poly([z.x + nx, z.y + ny, z.x + ux * to + nx, z.y + uy * to + ny, z.x + ux * to - nx, z.y + uy * to - ny, z.x - nx, z.y - ny]);
  }

  /** Brannoch's slam: a wide red lane of blocks that light up one by one away from her. */
  private markPlanks(g: Graphics, z: Hazard, p: number, l: number, ux: number, uy: number, late: boolean, pulse: number): void {
    this.lane(g, z, l, ux, uy, z.r).stroke({ width: 7, color: INK, alpha: 0.55, join: 'round' });
    this.lane(g, z, l, ux, uy, z.r).fill({ color: RED.thread, alpha: 0.13 + (late ? 0.08 * pulse : 0) });
    const n = 8;
    const s = l / n;
    for (let i = 0; i < n; i++) {
      const q = clamp01(p * (n + 1.5) - i);
      if (q <= 0) continue;
      const a0 = i * s + 5;
      const a1 = (i + 1) * s - 5;
      const r = (z.r - 7) * (0.4 + 0.6 * q);
      const nx = -uy * r;
      const ny = ux * r;
      const x0 = z.x + ux * a0;
      const y0 = z.y + uy * a0;
      const x1 = z.x + ux * a1;
      const y1 = z.y + uy * a1;
      g.poly([x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny]);
    }
    g.fill({ color: RED.thread, alpha: 0.2 + (late ? 0.12 * pulse : 0) });
    this.lane(g, z, l, ux, uy, z.r).stroke({ width: late ? 4.5 : 3, color: late ? mix(RED.thread, RED.hot, pulse) : RED.thread, alpha: 0.95, join: 'round' });
  }

  /** Síle's dart: a narrow green seam, stitches running along it to a needle's point where she will stop. */
  private markStitch(g: Graphics, z: Hazard, p: number, l: number, ux: number, uy: number, late: boolean, pulse: number, time: number): void {
    this.lane(g, z, l, ux, uy, z.r).stroke({ width: 6, color: INK, alpha: 0.55, join: 'round' });
    this.lane(g, z, l, ux, uy, z.r).fill({ color: GREEN.thread, alpha: 0.12 + (late ? 0.1 * pulse : 0) });
    this.lane(g, z, l, ux, uy, z.r, l * p).fill({ color: GREEN.thread, alpha: 0.14 });
    for (let d = (time * 190) % 30; d < l - 24; d += 30) g.moveTo(z.x + ux * d, z.y + uy * d).lineTo(z.x + ux * (d + 16), z.y + uy * (d + 16));
    g.stroke({ width: 5, color: GREEN.hot, alpha: 0.9, cap: 'round' });
    const w = z.r * 0.95;
    const bx = z.x + ux * (l - 26);
    const by = z.y + uy * (l - 26);
    g.poly([z.x2 + ux * 5, z.y2 + uy * 5, bx - uy * w, by + ux * w, bx + ux * 8, by + uy * 8, bx + uy * w, by - ux * w]).fill({ color: late ? GREEN.hot : GREEN.thread, alpha: 0.9 });
    this.lane(g, z, l, ux, uy, z.r).stroke({ width: late ? 4 : 2.5, color: late ? mix(GREEN.thread, GREEN.hot, pulse) : GREEN.thread, alpha: 0.95, join: 'round' });
  }

  /** Murrin's thread: slack strands across the floor that draw straight as it pulls taut. */
  private markStrands(g: Graphics, z: Hazard, p: number, l: number, ux: number, uy: number, late: boolean, pulse: number, time: number): void {
    this.lane(g, z, l, ux, uy, z.r).stroke({ width: 6, color: INK, alpha: 0.5, join: 'round' });
    this.lane(g, z, l, ux, uy, z.r).fill({ color: VIOLET.thread, alpha: 0.18 + p * 0.1 + (late ? 0.12 * pulse : 0) });
    const amp = (z.r + 2) * (1 - p * p) + 2.5;
    const n = Math.max(6, Math.min(60, Math.round(l / 11)));
    for (let s = 0; s < 3; s++) {
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const w = Math.sin(t * l * 0.03 + s * 2.09 + time * 3) * amp * Math.min(1, t * 6, (1 - t) * 6);
        const x = z.x + ux * l * t - uy * w;
        const y = z.y + uy * l * t + ux * w;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
    }
    g.stroke({ width: 2.4, color: VIOLET.hot, alpha: 0.85 });
    this.lane(g, z, l, ux, uy, z.r).stroke({ width: late ? 3.5 : 2.5, color: late ? mix(VIOLET.thread, VIOLET.hot, pulse) : VIOLET.thread, alpha: 0.95, join: 'round' });
  }

  private jag(z: Hazard, l: number, ux: number, uy: number, to: number, r: number): number[] {
    const out: number[] = [z.x, z.y];
    const n = 6;
    for (let i = 1; i <= n; i++) {
      const t = (i / n) * to;
      const w = i === n && to >= 1 ? 0 : (hash(Math.round(z.x) + i * 17 + Math.round(z.y)) - 0.5) * 2 * r;
      out.push(z.x + ux * l * t - uy * w, z.y + uy * l * t + ux * w);
    }
    return out;
  }

  /** Brannoch's quake: a crack splitting its way along the lane inside a red border. */
  private markCrack(g: Graphics, z: Hazard, p: number, l: number, ux: number, uy: number, late: boolean, pulse: number): void {
    this.lane(g, z, l, ux, uy, z.r).stroke({ width: 6, color: INK, alpha: 0.5, join: 'round' });
    this.lane(g, z, l, ux, uy, z.r).fill({ color: RED.thread, alpha: 0.16 + p * 0.08 + (late ? 0.1 * pulse : 0) });
    const pts = this.jag(z, l, ux, uy, 1, z.r * 0.6);
    const upto = Math.max(1, Math.ceil(clamp01(p * 1.4) * (pts.length / 2 - 1)));
    for (const [w, col] of [
      [11, INK],
      [4.5, RED.hot],
    ]) {
      g.moveTo(pts[0], pts[1]);
      for (let i = 1; i <= upto; i++) g.lineTo(pts[i * 2], pts[i * 2 + 1]);
      g.stroke({ width: w, color: col, alpha: 0.9, join: 'round', cap: 'round' });
    }
    this.lane(g, z, l, ux, uy, z.r).stroke({ width: late ? 4 : 2.5, color: late ? mix(RED.thread, RED.hot, pulse) : RED.thread, alpha: 0.95, join: 'round' });
  }

  // -------------------------------------------------------------- the defeat

  /** The life gives out: the one thread draws them together, and they come undone into a single ball of yarn. */
  private startFall(a: WyrdState, low: boolean): void {
    this.clearFall();
    const pos = a.fall ?? a.sis.map((s) => [s.e.x, s.e.y] as [number, number]);
    let cx = 0;
    let cy = 0;
    for (const [x, y] of pos) {
      cx += x / 3;
      cy += y / 3;
    }
    const cl = Math.hypot(cx, cy);
    if (cl > R - 190) {
      cx *= (R - 190) / cl;
      cy *= (R - 190) / cl;
    }
    // fixed places round the middle, whoever is highest goes to the top
    const spots: [number, number][] = [
      [cx - 116, cy + 26],
      [cx + 112, cy + 40],
      [cx - 4, cy - 118],
    ];
    const L = this.ctx.layers.ents;
    const at = this.ctx.atlas;
    const ball = new Sprite(at.get('wyrd_ball'));
    ball.anchor.copyFrom(at.get('wyrd_ball').defaultAnchor ?? { x: 0.5, y: 0.5 });
    ball.scale.set(0);
    const f: Fall = { t: 0, last: a.lastHit, cx, cy, from: pos.map(([x, y]) => [x, y]), to: spots, face: this.dolls.map((d) => (d.face >= 0 ? 1 : -1)), bodies: [], slices: [], ball, snapped: false, dropped: false, low };
    const n = low ? 10 : 18;
    for (let i = 0; i < 3; i++) {
      const t = at.get('wyrd_fall_' + LETTER[i]);
      const b = new Sprite(t);
      b.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
      L.addChild(b);
      f.bodies.push(b);
      const an = t.defaultAnchor ?? { x: 0.5, y: 0.5 };
      const h = t.frame.height / n;
      for (let k = 0; k < n; k++) {
        const tex = new Texture({ source: t.source, frame: new Rectangle(t.frame.x, t.frame.y + k * h, t.frame.width, h) });
        const s = new Sprite(tex);
        s.anchor.set(an.x, 0.5);
        s.visible = false;
        L.addChild(s);
        f.slices.push({ s, tex, who: i, dy: (k + 0.5) * h - an.y * t.frame.height, at: (k / n) * 0.75, side: k % 2 ? 1 : -1 });
      }
    }
    L.addChild(ball);
    this.fall = f;
  }

  private updateFall(dt: number, time: number): void {
    const f = this.fall!;
    f.t += dt;
    const t = f.t;
    const top = this.top;
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const pull = clamp01(t / 0.6);
    const e = pull * pull * (3 - 2 * pull);
    const now: [number, number][] = [];
    for (let i = 0; i < 3; i++) now.push([lerp(f.from[i][0], f.to[i][0], e), lerp(f.from[i][1], f.to[i][1], e)]);
    const ballY = f.cy - 44 + (t > 2.05 ? Math.min(44, (t - 2.05) ** 2 * 900) : 0);
    // the thread between them, pulled so tight it sings, then gone
    if (t < 0.85) {
      for (let i = 0; i < 3; i++) {
        const p = now[i];
        const q = now[(i + 1) % 3];
        const j = Math.sin(time * 95 + i) * 5 * pull;
        top.moveTo(p[0], p[1] - 50).quadraticCurveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 50 + j + (1 - pull) * 60, q[0], q[1] - 50).stroke({ width: 4 + pull * 3, color: DYE[i].thread, alpha: 0.95, cap: 'round' });
        top.moveTo(p[0], p[1] - 50).quadraticCurveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 50 + j + (1 - pull) * 60, q[0], q[1] - 50).stroke({ width: 1.5 + pull * 2, color: WHITE, alpha: pull });
      }
    } else if (!f.snapped) {
      f.snapped = true;
      fx.ring(f.cx, f.cy - 40, 130, 0xffffff, 0.45);
      for (let i = 0; i < 3; i++) fx.burst(now[i][0], now[i][1] - 60, f.low ? 6 : 14, DYE[i].thread, 300, 0.5, 1.3);
      this.ctx.renderer.shake(7, 0.35);
    }
    // each comes undone from the crown down, the one struck last first
    for (let i = 0; i < 3; i++) {
      const order = i === f.last ? 0 : i === (f.last + 1) % 3 ? 1 : 2;
      const ut = t - 0.85 - order * 0.14;
      const b = f.bodies[i];
      const shiver = t < 0.85 ? Math.sin(time * 70 + i) * 2.2 * pull : 0;
      b.visible = ut < 0;
      b.position.set(now[i][0] + shiver, now[i][1]);
      b.zIndex = now[i][1];
      b.scale.set(f.face[i], 1);
      b.tint = 0xffffff;
      let head: Slice | null = null;
      for (const s of f.slices) {
        if (s.who !== i) continue;
        const q = (ut - s.at) / 0.3;
        s.s.visible = ut >= 0 && q < 1;
        if (!s.s.visible) continue;
        if (q >= 0 && !head) head = s;
        const u = clamp01(q);
        s.s.position.set(now[i][0] + s.side * u * u * 46 + Math.sin(time * 24 + s.dy) * u * 6, now[i][1] + s.dy - u * 10);
        s.s.zIndex = now[i][1];
        s.s.scale.set(f.face[i] * (1 - u * 0.75), 1.03 - u * 0.75);
        s.s.alpha = 1 - u;
      }
      // the yarn running off her into the ball
      if (ut >= 0 && ut < 1.05) {
        const hy = head ? now[i][1] + head.dy : now[i][1] - 6;
        const wob = Math.sin(time * 18 + i * 2) * 26;
        const mx = (now[i][0] + f.cx) / 2 + (i === SIS_M ? 70 : 0);
        const my = Math.min(hy, ballY) - (i === SIS_M ? 6 : 50) + wob;
        for (const [w, col] of [
          [6, INK],
          [3.4, DYE[i].thread],
        ])
          top.moveTo(now[i][0] + Math.sin(time * 30) * 18, hy).quadraticCurveTo(mx, my, f.cx, ballY).stroke({ width: w, color: col, alpha: ut > 0.85 ? (1.05 - ut) * 5 : 1, cap: 'round' });
        if (!f.low && Math.random() < 0.5) this.puff(now[i][0] + (Math.random() - 0.5) * 40, hy, DYE[i].clothHi, 80);
      }
    }
    // the ball winds up in the air, drops, rolls to rest
    const g = clamp01((t - 0.9) / 1.1);
    const s = f.ball;
    s.visible = g > 0;
    const land = t - 2.3;
    let y = ballY;
    if (land > 0) y = f.cy - Math.abs(Math.sin(Math.min(1, land / 0.5) * Math.PI)) * 16 * (land < 0.5 ? 1 : 0);
    if (land > 0 && !f.dropped) {
      f.dropped = true;
      for (let i = 0; i < 3; i++) {
        fx.tween(at.get('ring'), f.cx, f.cy, 0.5 + i * 0.16, DYE[i].thread, 0.2, 1.6 + i * 0.7, 0.9, 0, 0.5);
        for (let k = 0; k < (f.low ? 2 : 6); k++) this.puff(f.cx, f.cy, DYE[i].thread, 220);
      }
      this.ctx.renderer.shake(4, 0.2);
    }
    const roll = land > 0.5 ? Math.min(1, (land - 0.5) / 0.7) : 0;
    s.position.set(f.cx + (1 - (1 - roll) ** 2) * 26, y - 14);
    s.zIndex = f.cy + 1;
    s.rotation = t < 2.3 ? time * 14 : (1 - (1 - roll) ** 2) * 1.6;
    s.scale.set(1.5 * (0.2 + 0.8 * g) * (g > 0 ? 1 : 0));
    s.alpha = t > 5 ? Math.max(0, 1 - (t - 5)) : 1;
    if (t > 6) this.clearFall();
  }

  // ---------------------------------------------------------------- events

  event(ev: SimEvent, sim: Sim, low: boolean, calm: boolean): boolean {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const R3 = this.ctx.renderer;
    if (ev.t === 'spawn') return false;
    // they do not burst like ordinary foes: the fall is drawn by updateFall
    if (ev.t === 'death' && (ev.kind === 'wyrd' || SIS_KINDS.includes(ev.kind))) return true;
    if (ev.t === 'bossDown') {
      R3.shake(10, 0.6);
      return true;
    }
    if (ev.t === 'bossPhase') {
      // the moment belongs to the three of them, not to the empty place where their life is kept
      R3.shake(9, 0.6);
      if (!calm) for (const d of this.dolls) fx.tween(at.get('glow'), d.x, d.y - 60, 0.6, DYE[d.who].thread, 3, 9, 0.6, 0, 1);
      return true;
    }
    if (ev.t === 'hazardHit') {
      const dx = ev.x2 - ev.x;
      const dy = ev.y2 - ev.y;
      const l = Math.hypot(dx, dy) || 1;
      if (ev.kind === HZ.slam || ev.kind === HZ.quake) {
        const big = ev.kind === HZ.slam;
        const n = big ? 11 : 5;
        const w = big ? 30 : 16;
        const pts = [ev.x, ev.y];
        for (let i = 1; i <= n; i++) {
          const t = i / n;
          const o = i === n ? 0 : (Math.random() - 0.5) * w;
          pts.push(ev.x + dx * t - (dy / l) * o, ev.y + dy * t + (dx / l) * o);
        }
        if (this.scars.length > 24) this.scars.shift();
        this.scars.push({ pts, w: big ? 13 : 9, t: 0, life: big ? 2.2 : 1.5 });
        const m = low ? (big ? 6 : 1) : big ? 22 : 5;
        for (let i = 0; i < m; i++) {
          const t = Math.random();
          const o = (Math.random() - 0.5) * 2 * ev.r;
          const x = ev.x + dx * t - (dy / l) * o;
          const y = ev.y + dy * t + (dx / l) * o;
          this.puff(x, y, Math.random() < 0.6 ? 0x6c675d : 0xa39b88, big ? 170 : 110);
        }
        if (!low) for (let i = 0; i < (big ? 6 : 2); i++) fx.burst(ev.x + dx * Math.random(), ev.y + dy * Math.random(), 3, RED.hot, 240, 0.35, 1.2, 300);
        if (big) {
          const hx = ev.x + (dx / l) * 90;
          const hy = ev.y + (dy / l) * 90;
          fx.tween(at.get('ring'), hx, hy, 0.4, RED.hot, 0.3, 2.4, 1, 0, 0.6);
          R3.shake(9, 0.32);
        } else R3.shake(3, 0.15);
        return true;
      }
      if (ev.kind === HZ.thread || ev.kind === HZ.weave) {
        for (let i = 0; i < (low ? 4 : 12); i++) {
          const t = Math.random();
          fx.burst(ev.x + dx * t, ev.y + dy * t, 1, VIOLET.hot, 180, 0.3, 1.1);
        }
        R3.shake(3, 0.15);
        return true;
      }
      return ev.kind === HZ.dart;
    }
    if (ev.t !== 'm') return false;
    switch (ev.k) {
      case 'wyrd_spinout':
        fx.tween(at.get('glow'), LOOM[0], LOOM[1] - 60, 0.7, DYE[ev.a].thread, 2, 7, 0.7, 0);
        return true;
      case 'wyrd_dash': {
        this.streaks.push({ x1: ev.b, y1: ev.c, x2: ev.x, y2: ev.y, t: 0 });
        const n = low ? 3 : 9;
        for (let i = 0; i < n; i++) this.puff(lerp(ev.b, ev.x, i / n), lerp(ev.c, ev.y, i / n) - 10, GREEN.clothHi, 90);
        fx.burst(ev.x, ev.y - 30, low ? 4 : 10, GREEN.hot, 240, 0.3, 1.2);
        R3.shake(2, 0.1);
        return true;
      }
      case 'wyrd_lift':
        fx.burst(ev.x, ev.y - 170, low ? 3 : 8, RED.thread, 150, 0.4, 1.1);
        return true;
      case 'wyrd_quake':
        fx.tween(at.get('ring'), ev.x, ev.y, 0.5, RED.thread, 0.3, 2.8, 1, 0, 0.6);
        for (let i = 0; i < (low ? 4 : 12); i++) this.puff(ev.x + (Math.random() - 0.5) * 70, ev.y, 0x6c675d, 170);
        R3.shake(10, 0.7);
        return true;
      case 'wyrd_spin':
        // a loop of thread thrown to each of the two it will join
        for (const j of [ev.a, ev.b]) {
          const s = this.dolls[j];
          if (s) fx.tween(at.get('ring'), s.x, s.y - CHEST[j] * 0.6, 0.45, VIOLET.thread, 1.1, 0.25, 1, 0.2);
        }
        return true;
      case 'wyrd_cut':
      case 'wyrd_fray': {
        const m = ev.k === 'wyrd_cut';
        const th = this.lastThreads.find((q) => q.id === ev.a);
        if (th && this.whips.length < 6) this.whips.push({ x1: th.x1, y1: th.y1, x2: th.x2, y2: th.y2, t: 0, dur: m ? 0.55 : 0.8, k: Math.random() < 0.5 ? 1 : -1 });
        if (m && ev.b >= 0) {
          fx.ring(ev.x, ev.y, 80, VIOLET.hot, 0.35);
          for (let i = 0; i < (low ? 5 : 14); i++) this.puff(ev.x, ev.y, VIOLET.thread, 260);
          R3.shake(4, 0.2);
        } else for (let i = 0; i < (low ? 2 : 6); i++) this.puff(ev.x, ev.y, VIOLET.clothHi, 120);
        return true;
      }
      case 'wyrd_snap':
        fx.ring(ev.x, ev.y, 110, VIOLET.thread, 0.4);
        for (let i = 0; i < (low ? 4 : 12); i++) this.puff(ev.x, ev.y, VIOLET.thread, 280);
        R3.shake(5, 0.25);
        return true;
      case 'wyrd_burn':
      case 'wyrd_prick':
        fx.burst(ev.x, ev.y - 14, low ? 5 : 12, ev.k === 'wyrd_burn' ? VIOLET.hot : GREEN.hot, 260, 0.3, 1.3);
        return true;
      case 'wyrd_unravel': {
        const a = wyrdState(sim);
        if (a) this.startFall(a, low);
        if (!calm) fx.screenFlash(0.3, 0xe9e0ff, ev.x, ev.y - 60);
        return true;
      }
      default:
        return ev.k.startsWith('wyrd_');
    }
  }

  destroy(): void {
    this.clearFall();
    for (const s of [...this.decor, ...this.pegs, ...this.pins, ...this.shears, ...this.crowns, ...this.glows]) s.destroy();
    for (const d of this.dolls) d.root.destroy({ children: true, context: true });
    for (const g of this.lines) g.destroy();
    this.decor.length = this.pegs.length = this.pins.length = this.shears.length = this.crowns.length = this.glows.length = this.lines.length = 0;
    this.loomGlow.destroy();
    this.floor.destroy();
    this.ground.destroy();
    this.top.destroy();
    this.ctx.layers.rim.clear();
  }
}

export const WYRD_VIEW: LevelViewDef<WyrdState> = {
  background: 0x08090e,
  sprites: wyrdSprites,
  groundTile: () => wyrdGround(512),
  vignette: () => wyrdVignette(256),
  danger: { fill: RED.thread, hot: RED.hot },
  heroLight: { tint: 0xffd9a0, scale: 1.1, alpha: 0.42 },
  create: (ctx) => new WyrdView(ctx),
};

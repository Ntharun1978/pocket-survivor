// How the Wax Chapel looks: the Abbess as a puppet, candles with their hymn
// clocks, pews, sconces, stained light, molten wax, and her rise and melt.
import { Container, Graphics, Sprite } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, EnemyArt, ViewCtx } from '../../../types';
import { arcPath } from '../../arc';
import type { LevelView, LevelViewDef } from '../../contract';
import { abbessGround, abbessSprites, abbessVignette } from './art';
import { AB, ALTAR, BOSS_KIND, CANDLE_KIND, HZ, PEWS, pewCut, SCONCES, type Rect } from './data';
import { POSE, type AbbessArena } from './sim';

const DANGER = 0xa184ff;
const DANGER_HOT = 0xf3ecff;
const GOLD = 0xffc35a;
const FLAME = 0xffa23a;
const WAX = 0xf4e3bd;
const WAX_EDGE = 0xa8702f;
const WAX_BODY = 0xeab974;
const WAX_HOT = 0xffe2a4;
const SMOKE = 0x6d5d55;
const INK = 0x140a08;
// Every mark keeps the violet edge that means harm; what fills it says which one it is.
/** Falling wax: deep tallow amber. */
const DROP = 0xf0a52c;
/** Vesper ray: a core of flame orange. */
const RAY = 0xff6d1c;
const RAY_HOT = 0xffb27a;
/** Hot trail: scorched brown under a creeping tongue of pale wax. */
const SCORCH = 0x5a2c12;
/** Snuff: candle smoke, grey with violet in it. */
const FUME = 0x6b6079;
const FUME_HI = 0xc3b8cf;
/** Lamp gold: everything that shelters Wick is drawn in it (never a danger). */
const SHELTER = 0xffd98a;

/** The last seconds of a hymn, when a candle can no longer be mistaken for a quiet one. */
const LATE = 2;
/** Where the frame ends for a pointer, in screen pixels: clear of the boss bar above and the thumb below. */
const EDGE = { side: 30, top: 192, bottom: 70 };

/** A Vesper ray that has just been loosed. */
interface Beam {
  x: number;
  y: number;
  x2: number;
  y2: number;
  t: number;
}

/** The pew a ray ends on, if it ends on one. */
const pewAt = (x: number, y: number): Rect | null => {
  for (const p of PEWS) if (x > p.x0 - 2 && x < p.x1 + 2 && y > p.y0 - 2 && y < p.y1 + 2) return p;
  return null;
};

/** A candle flame as an outline, its tip pointing along (ux, uy). */
const flamePath = (x: number, y: number, s: number, ux: number, uy: number): number[] => {
  const out: number[] = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const c = Math.cos(a);
    // round at the foot, drawn out to a point at the tip
    const along = c > 0 ? Math.pow(c, 1.6) * 1.9 : c * 0.75;
    const side = Math.sin(a) * (c > 0 ? 1 - 0.45 * c : 1) * 0.72;
    out.push(x + (ux * along - uy * side) * s, y + (uy * along + ux * side) * s);
  }
  return out;
};

interface Mover {
  s: Sprite;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  life: number;
  arc: number;
  s0: number;
  s1: number;
}

const lerpColor = (a: number, b: number, t: number): number => {
  const r = ((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = ((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = (a & 255) + (((b & 255) - (a & 255)) * t);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
};

class AbbessView implements LevelView<AbbessArena> {
  enemyArt: Record<string, EnemyArt> = {
    [CANDLE_KIND]: { frames: ['abbess_candle_a', 'abbess_candle_b', 'abbess_candle_c'], fps: 9, bob: 0 },
  };
  private decor: Sprite[] = [];
  private stands: Sprite[] = [];
  private stains: Sprite[] = [];
  private waxG = new Graphics();
  private hymnG = new Graphics();
  private beamG = new Graphics();
  private beams: Beam[] = [];
  /** Pointers already placed this frame (x, y pairs), so two never sit on each other. */
  private spots: number[] = [];
  private boss: Sprite;
  private puddle: Sprite;
  private crownGlow: Sprite;
  private handGlow: Sprite;
  private candleGlows = new Map<number, Sprite>();
  private candleSeen = new Set<number>();
  private noteT = new Map<number, number>();
  private movers: Mover[] = [];
  private drawn = false;
  private melt: { x: number; y: number; t: number; face: number } | null = null;
  private introAt = -1;
  private time = 0;
  private lastHp = -1;

  constructor(private ctx: ViewCtx) {
    const L = ctx.layers;
    const at = ctx.atlas;
    const put = (layer: Container, tex: string, x: number, y: number, z = y) => {
      const s = new Sprite(at.get(tex));
      s.anchor.copyFrom(at.get(tex).defaultAnchor ?? { x: 0.5, y: 0.5 });
      s.position.set(x, y);
      s.zIndex = z;
      layer.addChild(s);
      this.decor.push(s);
      return s;
    };
    // the chapel wall
    const R = AB.arenaR;
    L.rim.circle(0, 0, R + 60).stroke({ width: 120, color: 0x120906, alpha: 1 });
    L.rim.circle(0, 0, R + 14).stroke({ width: 28, color: 0x2a1a12, alpha: 1 });
    L.rim.circle(0, 0, R + 1).stroke({ width: 3, color: 0x6a4a34, alpha: 0.9 });
    L.rim.circle(0, 0, R - 6).stroke({ width: 10, color: 0x000000, alpha: 0.25 });
    // stone columns along the north and the flanks (the south stays open so Wick is never hidden)
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const y = Math.sin(a) * (R + 10);
      if (y > R * 0.25) continue;
      put(L.ents, 'abbess_pillar', Math.cos(a) * (R + 10), y);
    }
    put(L.ents, 'abbess_altar', ALTAR[0], ALTAR[1] - 60);
    for (const p of PEWS) put(L.ents, 'abbess_pew_' + Math.round(p.x1 - p.x0), (p.x0 + p.x1) / 2, p.y1);
    for (const [x, y] of SCONCES) {
      // old wax pooled under every sconce
      const sp = put(L.decals, 'abbess_splat', x, y + 2, 0);
      sp.scale.set(0.8);
      sp.alpha = 0.6;
      this.stands.push(put(L.ents, 'abbess_stand', x, y));
    }
    // light through the north windows
    for (const [x, y, r] of [
      [-170, -430, -0.25],
      [0, -460, 0],
      [170, -430, 0.25],
    ]) {
      const s = put(L.add, 'abbess_stain', x, y, 0);
      s.rotation = r;
      s.scale.set(1.5, 1.9);
      s.alpha = 0.3;
      this.stains.push(s);
    }
    L.groundFx.addChild(this.waxG);
    L.top.addChild(this.hymnG);
    L.add.addChild(this.beamG);
    this.puddle = new Sprite(at.get('abbess_puddle'));
    this.puddle.anchor.set(0.5);
    L.groundFx.addChild(this.puddle);
    this.boss = new Sprite(at.get('abbess_glide_a'));
    L.ents.addChild(this.boss);
    this.crownGlow = new Sprite(at.get('glow'));
    this.crownGlow.anchor.set(0.5);
    this.crownGlow.blendMode = 'add';
    this.crownGlow.tint = FLAME;
    L.add.addChild(this.crownGlow);
    this.handGlow = new Sprite(at.get('glow'));
    this.handGlow.anchor.set(0.5);
    this.handGlow.blendMode = 'add';
    this.handGlow.tint = GOLD;
    L.add.addChild(this.handGlow);
    this.hideBoss();
  }

  private tex(s: Sprite, name: string): void {
    const t = this.ctx.atlas.get(name);
    if (s.texture !== t) {
      s.texture = t;
      s.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
    }
  }

  private hideBoss(): void {
    this.boss.visible = false;
    this.crownGlow.visible = false;
    this.handGlow.visible = false;
    this.puddle.visible = false;
  }

  reset(_sim: Sim): void {
    this.melt = null;
    this.introAt = -1;
    for (const m of this.movers) m.s.destroy();
    this.movers.length = 0;
    this.beams.length = 0;
    this.hideBoss();
  }

  private mover(tex: string, x0: number, y0: number, x1: number, y1: number, life: number, tint: number, arc: number, s0 = 0.6, s1 = 0.3): void {
    const s = new Sprite(this.ctx.atlas.get(tex));
    s.anchor.set(0.5);
    s.tint = tint;
    s.blendMode = 'add';
    this.ctx.layers.add.addChild(s);
    this.movers.push({ s, x0, y0, x1, y1, t: 0, life, arc, s0, s1 });
  }

  update(sim: Sim, a: AbbessArena, dt: number, cull: Cull, low: boolean, time: number): void {
    this.time = time;
    const at = this.ctx.atlas;
    const fx = this.ctx.fx;
    // stained light breathes a little
    for (let i = 0; i < this.stains.length; i++) this.stains[i].alpha = 0.26 + Math.sin(time * 0.7 + i * 2) * 0.05;

    // molten wax: an amber channel with a hot glossy core
    const g = this.waxG;
    g.clear();
    for (const w of a.wax) {
      const q = Math.min(1, w.t / AB.trailGlide);
      const x2 = w.x1 + (w.x2 - w.x1) * q;
      const y2 = w.y1 + (w.y2 - w.y1) * q;
      const fade = Math.min(1, (w.life - w.t) / 1.2);
      const pulse = 0.85 + Math.sin(time * 6 + w.x1) * 0.15;
      g.moveTo(w.x1, w.y1).lineTo(x2, y2).stroke({ width: w.r * 2 + 8, color: WAX_EDGE, alpha: 0.85 * fade, cap: 'round' });
      g.moveTo(w.x1, w.y1).lineTo(x2, y2).stroke({ width: w.r * 2, color: WAX_BODY, alpha: 0.95 * fade, cap: 'round' });
      g.moveTo(w.x1, w.y1).lineTo(x2, y2).stroke({ width: w.r * 0.9, color: WAX_HOT, alpha: 0.75 * fade * pulse, cap: 'round' });
      // glints sliding along it
      const len = Math.hypot(x2 - w.x1, y2 - w.y1);
      if (len > 1) {
        const ux = (x2 - w.x1) / len;
        const uy = (y2 - w.y1) / len;
        for (let d = (time * 30 + w.x1) % 60; d < len; d += 60) g.circle(w.x1 + ux * d - uy * 8, w.y1 + uy * d + ux * 8, 3).fill({ color: 0xffffff, alpha: 0.6 * fade });
      }
      if (!low && Math.random() < dt * 3 * fade) {
        const t = Math.random();
        fx.part(at.get('dot'), w.x1 + (x2 - w.x1) * t, w.y1 + (y2 - w.y1) * t, 0, -30, 0.8, SMOKE, 1.4, 2.6, 1, 0, false, false);
      }
    }

    // the seam a run of drops will follow, with a bead where each drop is still to be marked
    if (a.run) {
      const { pts, n, t } = a.run;
      const total = pts.length / 2;
      const fade = Math.min(1, t * 5) * Math.min(1, Math.max(0, ((total - 1) * AB.dripBeat + AB.dripWarn - t) * 3));
      for (const [w, col, al] of [
        [11, INK, 0.4],
        [6, WAX_EDGE, 0.8],
        [2.5, WAX_HOT, 0.9],
      ]) {
        for (let k = 0; k < total; k++) {
          if (k === 0) g.moveTo(pts[0], pts[1]);
          else g.lineTo(pts[k * 2], pts[k * 2 + 1]);
        }
        g.stroke({ width: w, color: col, alpha: al * fade, cap: 'round', join: 'round' });
      }
      for (let k = n; k < total; k++) {
        g.circle(pts[k * 2], pts[k * 2 + 1], 11).fill({ color: INK, alpha: 0.5 * fade });
        g.circle(pts[k * 2], pts[k * 2 + 1], 8).fill({ color: DROP, alpha: fade });
      }
    }

    // empty stands where no candle burns
    const lit = new Set<number>();
    for (const e of sim.enemies) if (!e.dead && e.kind === CANDLE_KIND) lit.add(e.u);
    for (let i = 0; i < this.stands.length; i++) this.stands[i].visible = !lit.has(i);

    // each candle's hymn: a clock that fills, gold to violet as the ray nears
    const h = this.hymnG;
    h.clear();
    this.spots.length = 0;
    this.candleSeen.clear();
    for (const e of sim.enemies) {
      if (e.dead || e.kind !== CANDLE_KIND) continue;
      this.candleSeen.add(e.id);
      // its ray is already marked: the clock stays full until it is loosed
      let ray = -1;
      for (const z of sim.hazards) if (z.kind === HZ.ray && z.x === e.x && z.y === e.y) ray = z.t / z.warn;
      const p = ray >= 0 ? 1 : Math.min(1, e.t / AB.hymn);
      /** 0 while it sings, 0..1 through its last seconds, 1 while its ray is marked. */
      const w = ray >= 0 ? 1 : Math.max(0, 1 - (AB.hymn - e.t) / LATE);
      const late = w > 0;
      const pulse = 0.7 + Math.sin(time * (late ? 18 : 6)) * 0.3;
      const col = late ? lerpColor(GOLD, DANGER, Math.min(1, w * 2.5)) : GOLD;
      const cx = e.x;
      const cy = e.y - 98;
      if (late) this.warnCandle(h, sim, e, w, ray, pulse);
      const R = 13 + w * 7;
      h.circle(cx, cy, R + 3).fill({ color: INK, alpha: 0.85 });
      if (p > 0.01) h.moveTo(cx, cy).arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2).lineTo(cx, cy).fill({ color: col, alpha: 0.95 });
      h.circle(cx, cy, R + 1).stroke({ width: late ? 3.5 : 2, color: late ? DANGER_HOT : 0xffe7b0, alpha: late ? pulse : 0.65 });
      // ground ring around the candle's foot follows the same clock
      h.ellipse(e.x, e.y, 30, 12).stroke({ width: late ? 3 : 2, color: col, alpha: 0.3 + (late ? 0.5 * pulse : 0) });
      this.pointer(h, cull, e.x, e.y - 60, p, w, pulse, col);
      // the glow of the flame swells through the hymn, and turns cold at its end
      let gl = this.candleGlows.get(e.id);
      if (!gl) {
        gl = new Sprite(at.get('glow'));
        gl.anchor.set(0.5);
        gl.blendMode = 'add';
        this.ctx.layers.add.addChild(gl);
        this.candleGlows.set(e.id, gl);
      }
      gl.tint = late ? lerpColor(FLAME, DANGER, Math.min(1, w * 2)) : FLAME;
      gl.position.set(e.x, e.y - 66);
      gl.scale.set((1.4 + p * 1.6 + w * 1.6) * (0.95 + Math.sin(time * 13 + e.id) * 0.05));
      gl.alpha = 0.35 + p * 0.35;
      // notes of the hymn rising
      const nt = (this.noteT.get(e.id) ?? 0) - dt;
      if (nt <= 0) {
        if (!low || Math.random() < 0.5) fx.part(at.get('abbess_note'), e.x + (Math.random() - 0.5) * 14, e.y - 74, (Math.random() - 0.5) * 30, -46, 1.2, late ? DANGER_HOT : GOLD, 0.9, 0.6, 0.5, 0, false, true);
        this.noteT.set(e.id, 0.55 - p * 0.3);
      } else this.noteT.set(e.id, nt);
    }
    for (const [id, s] of this.candleGlows) {
      if (!this.candleSeen.has(id)) {
        s.destroy();
        this.candleGlows.delete(id);
        this.noteT.delete(id);
      }
    }

    this.drawBeams(dt);

    // flying flames and streams of light
    for (let i = this.movers.length - 1; i >= 0; i--) {
      const m = this.movers[i];
      m.t += dt;
      const q = Math.min(1, m.t / m.life);
      const e = q * q * (3 - 2 * q);
      m.s.position.set(m.x0 + (m.x1 - m.x0) * e, m.y0 + (m.y1 - m.y0) * e - Math.sin(q * Math.PI) * m.arc);
      m.s.scale.set(m.s0 + (m.s1 - m.s0) * q);
      if (!low && Math.random() < 0.6) fx.part(at.get('spark'), m.s.x, m.s.y, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40, 0.3, m.s.tint as number, 0.8, 0.2, 2, 0, false);
      if (q >= 1) {
        m.s.destroy();
        this.movers.splice(i, 1);
      }
    }

    // her defeat: she slumps into her puddle while her crown gutters out
    if (this.melt) {
      const m = this.melt;
      m.t += dt;
      const s = this.boss;
      s.visible = true;
      const frame = m.t < 0.8 ? 'abbess_melt_a' : m.t < 1.7 ? 'abbess_melt_b' : 'abbess_melt_c';
      this.tex(s, frame);
      s.position.set(m.x + (m.t < 1 ? Math.sin(m.t * 60) * 2 : 0), m.y);
      s.zIndex = m.y;
      s.scale.set(m.face, 1);
      s.alpha = m.t < 2.6 ? 1 : Math.max(0, 1 - (m.t - 2.6) / 1.2);
      this.puddle.visible = true;
      this.puddle.position.set(m.x, m.y);
      this.puddle.scale.set(1 + Math.min(1.6, m.t * 0.6), 1 + Math.min(1.2, m.t * 0.45));
      this.puddle.alpha = m.t < 3.4 ? 1 : Math.max(0, 1 - (m.t - 3.4) / 1.5);
      this.crownGlow.visible = m.t < 1.8;
      this.crownGlow.position.set(m.x - m.face * 10, m.y - 140 + m.t * 50);
      this.crownGlow.scale.set(2.4 * Math.max(0, 1 - m.t / 1.8));
      if (m.t < 2.4 && Math.random() < dt * (low ? 8 : 20)) fx.part(at.get('dot'), m.x + (Math.random() - 0.6) * 70, m.y - 130 + m.t * 50, (Math.random() - 0.5) * 20, -50 - Math.random() * 40, 1.6, SMOKE, 1.6, 4, 0.6, 0, false, false);
      if (m.t > 5) {
        this.melt = null;
        this.hideBoss();
      }
    }
  }

  /**
   * A candle in the last seconds of its hymn: its flame stands up tall and
   * violet, a ring closes on it, and its gaze falls on Wick (a dotted line
   * that already stops at any pew between them).
   */
  private warnCandle(g: Graphics, sim: Sim, e: Enemy, w: number, ray: number, pulse: number): void {
    const x = e.x;
    const y = e.y - 64;
    const big = 9 + w * 11 + pulse * 2;
    g.poly(flamePath(x, y, big + 3, 0, -1)).fill({ color: INK, alpha: 0.6 });
    g.poly(flamePath(x, y, big, 0, -1)).fill({ color: DANGER, alpha: 0.95 });
    g.poly(flamePath(x, y + 1, big * 0.55, 0, -1)).fill({ color: DANGER_HOT, alpha: 0.95 });
    if (ray >= 0) return;
    const ring = 26 + (1 - w) * 74;
    g.circle(x, y, ring).stroke({ width: 6, color: INK, alpha: 0.4 * w + 0.15 });
    g.circle(x, y, ring).stroke({ width: 3, color: DANGER_HOT, alpha: 0.35 + 0.6 * w });
    // the gaze
    const h = sim.hero;
    const cut = pewCut(e.x, e.y, h.x, h.y);
    const dx = (h.x - e.x) * cut;
    const dy = (h.y - e.y) * cut;
    const len = Math.hypot(dx, dy);
    if (len < 60) return;
    const G = this.waxG;
    for (let d = 34; d < len - 16; d += 20) G.circle(e.x + (dx / len) * d, e.y + (dy / len) * d, 3.6).fill({ color: RAY_HOT, alpha: 0.45 + 0.5 * w });
  }

  /** A lit candle out of the frame: a small flame at the frame's edge, leaning toward it, inside its clock. */
  private pointer(g: Graphics, cull: Cull, x: number, y: number, p: number, w: number, pulse: number, col: number): void {
    const o = this.ctx.renderer.toScreen(0, 0);
    const k = 1 / (this.ctx.renderer.toScreen(1, 0).x - o.x); // world units in one screen pixel
    const x0 = cull.camX - (cull.hw - 70);
    const x1 = cull.camX + (cull.hw - 70);
    const y0 = cull.camY - (cull.top - 110);
    const y1 = cull.camY + (cull.bot - 70);
    if (x > x0 + 6 * k && x < x1 - 6 * k && y > y0 + (EDGE.top - 60) * k && y < y1 + 22 * k) return;
    let px = Math.max(x0 + EDGE.side * k, Math.min(x1 - EDGE.side * k, x));
    let py = Math.max(y0 + EDGE.top * k, Math.min(y1 - EDGE.bottom * k, y));
    for (let i = 0; i < this.spots.length; i += 2) {
      if (Math.hypot(this.spots[i] - px, this.spots[i + 1] - py) > 50 * k) continue;
      // slide along the edge it is on
      if (px > x0 + (EDGE.side + 1) * k && px < x1 - (EDGE.side + 1) * k) px = this.spots[i] + (px >= this.spots[i] ? 50 : -50) * k;
      else py = this.spots[i + 1] + (py >= this.spots[i + 1] ? 50 : -50) * k;
    }
    this.spots.push(px, py);
    const d = Math.hypot(x - px, y - py) || 1;
    const ux = (x - px) / d;
    const uy = (y - py) / d;
    const R = (17 + w * 5 * (0.6 + 0.4 * pulse)) * k;
    if (w > 0) g.circle(px, py, R + (3 + (1 - w) * 26) * k).stroke({ width: 2.5 * k, color: DANGER_HOT, alpha: 0.3 + 0.6 * w });
    g.circle(px, py, R + 3 * k).fill({ color: INK, alpha: 0.9 });
    // a small beak, so the direction reads at a glance
    const b = R + 3 * k;
    g.poly([px + ux * (b + 9 * k), py + uy * (b + 9 * k), px + ux * b * 0.8 - uy * b * 0.55, py + uy * b * 0.8 + ux * b * 0.55, px + ux * b * 0.8 + uy * b * 0.55, py + uy * b * 0.8 - ux * b * 0.55]).fill({ color: w > 0 ? DANGER_HOT : col, alpha: 0.95 });
    g.circle(px, py, R).stroke({ width: 3.5 * k, color: 0x4a3526, alpha: 1 });
    if (p > 0.01) g.moveTo(px, py - R).arc(px, py, R, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2).stroke({ width: 4 * k, color: col, alpha: 1 });
    const s = (7.5 + w * 2.5 * pulse) * k;
    g.poly(flamePath(px, py + 4 * k, s, 0, -1)).fill({ color: w > 0 ? DANGER : FLAME, alpha: 1 });
    g.poly(flamePath(px, py + 5 * k, s * 0.5, 0, -1)).fill({ color: w > 0 ? DANGER_HOT : 0xfff1b8, alpha: 1 });
  }

  /** The Vesper ray itself: cold light down the marked line, breaking on whatever stopped it. */
  private drawBeams(dt: number): void {
    const g = this.beamG;
    g.clear();
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.t += dt;
      const u = b.t / 0.38;
      if (u >= 1) {
        this.beams.splice(i, 1);
        continue;
      }
      const f = 1 - u;
      const w = AB.rayHalf * 2;
      g.moveTo(b.x, b.y).lineTo(b.x2, b.y2).stroke({ width: w * (0.7 + 0.3 * f), color: DANGER, alpha: 0.55 * f });
      g.moveTo(b.x, b.y).lineTo(b.x2, b.y2).stroke({ width: w * 0.55 * f, color: RAY, alpha: 0.95 * f });
      g.moveTo(b.x, b.y).lineTo(b.x2, b.y2).stroke({ width: w * 0.22 * f, color: 0xffffff, alpha: f });
      g.moveTo(b.x, b.y - 64).lineTo(b.x, b.y).stroke({ width: 14 * f, color: DANGER_HOT, alpha: 0.7 * f, cap: 'round' });
      g.circle(b.x2, b.y2, 14 + u * 30).stroke({ width: 5 * f, color: DANGER_HOT, alpha: f });
    }
  }

  drawSpecial(e: Enemy, sim: Sim, _a: AbbessArena, _dt: number, time: number): boolean {
    if (e.kind !== BOSS_KIND) return false;
    this.drawn = true;
    const s = this.boss;
    const at = this.ctx.atlas;
    const fx = this.ctx.fx;
    s.visible = true;
    const t = e.t;
    let frame = 'abbess_glide_' + 'abc'[Math.floor(time * 5) % 3];
    let sy = 1;
    let alpha = 1;
    let lift = Math.sin(time * 2.2) * 2.5;
    let hand = 0;
    let crown = 1;
    let face = s.scale.x < 0 ? -1 : 1;
    let pud = 1;
    switch (e.state) {
      case POSE.intro: {
        // she rises lit from her own puddle
        const q = t / AB.intro;
        pud = Math.min(1, q * 3.5);
        sy = Math.max(0.02, Math.min(1, (q - 0.22) / 0.62));
        sy = 1 - Math.pow(1 - sy, 2.2);
        alpha = Math.min(1, (q - 0.18) * 4);
        lift = 0;
        crown = q > 0.86 ? 1 : 0.3;
        frame = q > 0.8 ? 'abbess_kindle' : 'abbess_glide_a';
        if (Math.random() < 0.5) fx.part(at.get('spark'), e.x + (Math.random() - 0.5) * 90, e.y - 6, 0, -60 - Math.random() * 60, 0.7, GOLD, 1, 0.2, 1, 0, true);
        break;
      }
      case POSE.kindle:
        frame = Math.floor(time * 8) % 2 ? 'abbess_kindle' : 'abbess_kindle2';
        hand = Math.min(1, t * 3);
        face = sim.hero.x >= e.x ? 1 : -1;
        break;
      case POSE.drip:
        frame = Math.floor(time * 6) % 2 ? 'abbess_drip' : 'abbess_drip2';
        lift += Math.min(1, t * 4) * 4;
        face = sim.hero.x >= e.x ? 1 : -1;
        break;
      case POSE.trail:
        frame = 'abbess_trail';
        face = e.ax >= 0 ? 1 : -1;
        if (t < AB.trailWarn) {
          // she gathers herself, shivering
          lift = Math.sin(time * 40) * 1.2;
          sy = 1 - Math.min(1, t / AB.trailWarn) * 0.06;
        } else lift = 4;
        break;
      case POSE.snuff:
        frame = Math.floor(time * 10) % 2 ? 'abbess_snuff' : 'abbess_snuff2';
        crown = 1 + Math.min(1, t / AB.snuffWarn) * 0.8;
        lift += Math.min(1, t) * 4;
        break;
      default:
        if (Math.abs(e.x - s.x) > 0.05) face = e.x > s.x ? 1 : -1;
    }
    this.tex(s, e.flash > 0 ? frame + '_f' : frame);
    s.position.set(e.x, e.y - lift);
    s.zIndex = e.y;
    s.scale.set(face, sy);
    s.alpha = alpha;
    // the wax puddle she glides on
    this.puddle.visible = true;
    this.puddle.position.set(e.x - face * 34, e.y + 3);
    this.puddle.scale.set(1.25 * pud, 0.8 * pud);
    this.puddle.alpha = 0.95;
    // crown light
    this.crownGlow.visible = alpha > 0.2;
    this.crownGlow.position.set(e.x - face * 12, e.y - lift - 146 * sy);
    this.crownGlow.scale.set((1.9 + Math.sin(time * 11) * 0.08) * crown);
    this.crownGlow.alpha = 0.55 * alpha;
    this.handGlow.visible = hand > 0;
    if (hand > 0) {
      this.handGlow.position.set(e.x + face * 90, e.y - lift - 146);
      this.handGlow.scale.set(2.6 * hand * (0.9 + Math.sin(time * 17) * 0.1));
      this.handGlow.alpha = 0.6;
    }
    // a struck abbess spits hot wax
    if (e.flash > 0 && this.lastHp !== e.hp) fx.part(at.get('spark'), e.x + (Math.random() - 0.5) * 70, e.y - 60 - Math.random() * 60, (Math.random() - 0.5) * 120, -80, 0.4, WAX, 1.2, 0.3, 2, 300, true);
    this.lastHp = e.hp;
    return true;
  }

  endSpecial(): void {
    if (!this.drawn && !this.melt) this.hideBoss();
    this.drawn = false;
  }

  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    const pulse = 0.75 + Math.sin(time * 16) * 0.25;
    const late = p > 0.7;
    if (z.kind === HZ.ray) {
      this.drawRay(g, z, p, time, pulse);
      return true;
    }
    if (z.kind === HZ.drip) {
      this.drawDrop(g, z, p, pulse);
      return true;
    }
    if (z.kind === HZ.trail) {
      this.drawTrail(g, z, p, time, pulse);
      return true;
    }
    if (z.kind !== HZ.snuff) return false;
    // the snuff closes in like a breath drawn: a bank of smoke, its wisps wheeling in toward her
    g.circle(z.x, z.y, z.r).fill({ color: FUME, alpha: 0.26 + p * 0.12 });
    g.circle(z.x, z.y, Math.max(1, z.r * p)).fill({ color: INK, alpha: 0.08 + p * 0.08 });
    for (let k = 0; k < 4; k++) {
      const q = 1 - ((time * 0.8 + k / 4) % 1);
      const r = Math.max(3, z.r * q);
      for (let j = 0; j < 3; j++) {
        const a0 = k * 1.3 + (j / 3) * Math.PI * 2 + (1 - q) * 2.6;
        arcPath(g, z.x, z.y, r, a0, a0 + 1.25);
      }
      g.stroke({ width: 3 + 6 * q, color: FUME_HI, alpha: 0.42 * Math.min(1, (1 - q) * 4) * Math.min(1, q * 2.5), cap: 'round' });
    }
    this.edge(g, z.x, z.y, z.r, late, pulse);
    return true;
  }

  /** The violet rim every round mark of hers keeps. */
  private edge(g: Graphics, x: number, y: number, r: number, late: boolean, pulse: number): void {
    g.circle(x, y, r).stroke({ width: 7, color: INK, alpha: 0.55 });
    g.circle(x, y, r).stroke({ width: late ? 4.5 : 3.5, color: late ? DANGER_HOT : DANGER, alpha: 0.8 + 0.2 * pulse });
  }

  /** One drop of the run: amber wax spreading to its rim, and the drop itself coming down on it. */
  private drawDrop(g: Graphics, z: Hazard, p: number, pulse: number): void {
    const late = p > 0.7;
    g.circle(z.x, z.y, z.r).fill({ color: INK, alpha: 0.3 });
    const r = z.r * (0.3 + 0.64 * p);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const w = r * (1 + Math.sin(i * 2.7 + z.x) * 0.06 * (1 - p));
      if (i === 0) g.moveTo(z.x + w, z.y);
      else g.lineTo(z.x + Math.cos(a) * w, z.y + Math.sin(a) * w);
    }
    g.closePath().fill({ color: DROP, alpha: 0.42 + 0.3 * p });
    this.edge(g, z.x, z.y, z.r, late, pulse);
    const s = 9 + p * 7;
    const y = z.y - (1 - p) * 300;
    g.poly(flamePath(z.x, y - s * 0.4, s + 3, 0, -1)).fill({ color: INK, alpha: 0.8 * Math.min(1, p * 3) });
    g.poly(flamePath(z.x, y - s * 0.4, s, 0, -1)).fill({ color: WAX_HOT, alpha: Math.min(1, p * 3) });
    g.circle(z.x - s * 0.22, y - s * 0.2, s * 0.24).fill({ color: 0xffffff, alpha: 0.9 * Math.min(1, p * 3) });
  }

  /** Where she is about to drag herself: scorched floor, and a tongue of pale wax creeping down it. No pew stops it. */
  private drawTrail(g: Graphics, z: Hazard, p: number, time: number, pulse: number): void {
    const late = p > 0.7;
    const d = Math.hypot(z.x2 - z.x, z.y2 - z.y) || 1;
    const ux = (z.x2 - z.x) / d;
    const uy = (z.y2 - z.y) / d;
    const nx = -uy * z.r;
    const ny = ux * z.r;
    const lane = [z.x + nx, z.y + ny, z.x2 + nx, z.y2 + ny, z.x2 - nx, z.y2 - ny, z.x - nx, z.y - ny];
    g.poly(lane).fill({ color: SCORCH, alpha: 0.62 });
    // the tongue: three runs side by side, the middle one ahead
    for (const [o, lead, w] of [
      [-0.55, 0.86, 0.62],
      [0.55, 0.8, 0.62],
      [0, 1, 0.8],
    ]) {
      const l = d * p * lead;
      const x = z.x + nx * o;
      const y = z.y + ny * o;
      g.moveTo(x, y).lineTo(x + ux * l, y + uy * l).stroke({ width: z.r * w, color: WAX_BODY, alpha: 0.5, cap: 'round' });
      g.circle(x + ux * l, y + uy * l, z.r * w * 0.36).fill({ color: WAX_HOT, alpha: 0.9 });
    }
    // seething all along it
    for (let j = 0; j * 26 + 13 < d; j++) {
      const q = j * 26 + 13;
      const o = Math.sin(j * 12.9) * 0.72;
      const b = (time * 1.6 + j * 0.37) % 1;
      g.circle(z.x + ux * q + nx * o, z.y + uy * q + ny * o, 2.5 + b * 6).stroke({ width: 2, color: WAX, alpha: 0.8 * (1 - b) });
    }
    g.poly(lane).stroke({ width: 7, color: INK, alpha: 0.55, join: 'round' });
    g.poly(lane).stroke({ width: late ? 4 : 3, color: late ? DANGER_HOT : DANGER, alpha: 0.8 + 0.2 * pulse, join: 'round' });
  }

  /**
   * A Vesper ray on its way: a violet-edged lane whose core of flame runs out from the candle. Where a
   * pew stops it, the lane breaks on the wood, the pew lights up in lamp gold
   * and the floor behind it stays warm: that is where to stand.
   */
  private drawRay(g: Graphics, z: Hazard, p: number, time: number, pulse: number): void {
    const late = p > 0.7;
    const dx = z.x2 - z.x;
    const dy = z.y2 - z.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy * z.r;
    const ny = ux * z.r;
    const quad = (f: number): number[] => [z.x + nx, z.y + ny, z.x + dx * f + nx, z.y + dy * f + ny, z.x + dx * f - nx, z.y + dy * f - ny, z.x - nx, z.y - ny];
    const pew = pewAt(z.x2, z.y2);
    if (pew) {
      // shelter: the strip of floor the pew keeps the ray from
      const depth = Math.min(150, Math.max(0, -(z.x2 * ux + z.y2 * uy) + Math.sqrt(Math.max(0, (z.x2 * ux + z.y2 * uy) ** 2 - (z.x2 * z.x2 + z.y2 * z.y2 - AB.arenaR * AB.arenaR)))));
      for (let k = 0; k < 3; k++) {
        const d = (depth * (k + 1)) / 3;
        g.poly([z.x2 + nx, z.y2 + ny, z.x2 + ux * d + nx, z.y2 + uy * d + ny, z.x2 + ux * d - nx, z.y2 + uy * d - ny, z.x2 - nx, z.y2 - ny]).fill({ color: SHELTER, alpha: 0.07 });
      }
    }
    g.poly(quad(1)).fill({ color: DANGER, alpha: 0.2 });
    const core = (f: number, w: number, color: number, alpha: number) => g.moveTo(z.x, z.y).lineTo(z.x + dx * f, z.y + dy * f).stroke({ width: w, color, alpha });
    core(1, z.r * 0.5, RAY, 0.35);
    core(p, z.r * (0.7 + 0.5 * p), RAY, 0.62 + (late ? 0.2 * pulse : 0));
    core(p, z.r * 0.22, 0xffe0b0, 0.9);
    for (let d = 30 + ((time * 220) % 46); d < len - 10; d += 46) {
      const cx = z.x + ux * d;
      const cy = z.y + uy * d;
      g.moveTo(cx - ux * 9 + nx * 0.55, cy - uy * 9 + ny * 0.55)
        .lineTo(cx + ux * 5, cy + uy * 5)
        .lineTo(cx - ux * 9 - nx * 0.55, cy - uy * 9 - ny * 0.55);
    }
    g.stroke({ width: 3, color: RAY_HOT, alpha: 0.75 });
    g.poly(quad(1)).stroke({ width: 7, color: INK, alpha: 0.55, join: 'round' });
    g.poly(quad(1)).stroke({ width: late ? 4 : 3, color: late ? DANGER_HOT : DANGER, alpha: 0.8 + 0.2 * pulse, join: 'round' });
    if (!pew) return;
    // the pew holds: its outline in gold, a bright lip and sparks where the lane breaks on it
    g.roundRect(pew.x0 - 4, pew.y1 - 44, pew.x1 - pew.x0 + 8, 48, 5).stroke({ width: 7, color: INK, alpha: 0.5 });
    g.roundRect(pew.x0 - 4, pew.y1 - 44, pew.x1 - pew.x0 + 8, 48, 5).stroke({ width: 3, color: SHELTER, alpha: 0.6 + 0.4 * pulse });
    g.moveTo(z.x2 + nx * 1.25, z.y2 + ny * 1.25).lineTo(z.x2 - nx * 1.25, z.y2 - ny * 1.25).stroke({ width: 6, color: SHELTER, alpha: 1, cap: 'round' });
    for (let k = -2; k <= 2; k++) {
      const a = Math.atan2(-uy, -ux) + k * 0.5;
      const r0 = 10 + pulse * 3;
      const r1 = r0 + 9 + p * 9;
      g.moveTo(z.x2 + Math.cos(a) * r0, z.y2 + Math.sin(a) * r0).lineTo(z.x2 + Math.cos(a) * r1, z.y2 + Math.sin(a) * r1);
    }
    g.stroke({ width: 3, color: SHELTER, alpha: 0.9, cap: 'round' });
  }

  event(ev: SimEvent, sim: Sim, low: boolean, calm: boolean): boolean {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const R = this.ctx.renderer;
    if (ev.t === 'bossIntro' && ev.kind === BOSS_KIND) {
      this.introAt = this.time;
      this.melt = null;
      fx.tween(at.get('glow'), ev.x, ev.y, 1.2, GOLD, 1, 4, 0.5, 0, 0.4, 'ground');
      return false;
    }
    if (ev.t === 'death' && ev.kind === BOSS_KIND) {
      this.melt = { x: ev.x, y: ev.y, t: 0, face: this.boss.scale.x < 0 ? -1 : 1 };
      if (!calm) fx.screenFlash(0.25, GOLD, ev.x, ev.y - 100);
      R.shake(6, 0.4);
      return true;
    }
    if (ev.t === 'death' && ev.kind === CANDLE_KIND) {
      // a candle put out: a puff of smoke, a curl of grey
      for (let j = 0; j < (low ? 4 : 10); j++) fx.part(at.get('dot'), ev.x + (Math.random() - 0.5) * 10, ev.y - 66, (Math.random() - 0.5) * 50, -40 - Math.random() * 60, 1.2, SMOKE, 1.4, 3.5, 1.2, 0, false, false);
      fx.burst(ev.x, ev.y - 60, low ? 5 : 10, GOLD, 160, 0.35, 1);
      return false;
    }
    if (ev.t === 'hazardHit') {
      switch (ev.kind) {
        case HZ.ray:
          this.beams.push({ x: ev.x, y: ev.y, x2: ev.x2, y2: ev.y2, t: 0 });
          fx.burst(ev.x2, ev.y2, low ? 5 : 14, RAY_HOT, 220, 0.35, 1.2);
          // stopped by a pew: gold splinters fly from the wood
          if (pewAt(ev.x2, ev.y2)) fx.burst(ev.x2, ev.y2 - 10, low ? 4 : 10, SHELTER, 170, 0.5, 1.1, 320);
          R.shake(3, 0.15);
          return true;
        case HZ.drip:
          fx.tween(at.get('abbess_splat'), ev.x, ev.y, 0.9, 0xffffff, 1.1, 1.5, 1, 0, 1, false);
          fx.burst(ev.x, ev.y, low ? 4 : 9, DROP, 160, 0.35, 1.1, 300);
          return true;
        case HZ.trail: {
          const n = low ? 6 : 14;
          for (let j = 0; j < n; j++) {
            const q = Math.random();
            fx.burst(ev.x + (ev.x2 - ev.x) * q, ev.y + (ev.y2 - ev.y) * q, 2, WAX_HOT, 180, 0.4, 1.1, 260);
          }
          R.shake(4, 0.2);
          return true;
        }
        case HZ.snuff:
          fx.tween(at.get('ring'), ev.x, ev.y, 0.4, FUME, ev.r / 57, 0.2, 0.9, 0, 1);
          fx.ring(ev.x, ev.y, ev.r, DANGER, 0.35);
          R.shake(6, 0.25);
          return true;
        default:
          return false;
      }
    }
    if (ev.t !== 'm') return false;
    switch (ev.k) {
      case 'abKindle':
        // a flame leaps from her raised hand to the sconce
        this.mover('glow', ev.x + (this.boss.scale.x < 0 ? -90 : 90), ev.y - 146, ev.a, ev.b - 66, ev.c, FLAME, 120, 0.7, 0.45);
        return true;
      case 'abLast':
        // the last seconds of the hymn: a cold flash at the wick
        fx.tween(at.get('ring'), ev.x, ev.y - 66, 0.45, DANGER_HOT, 0.2, 1.4, 1, 0, 1);
        return true;
      case 'abLit':
        fx.ring(ev.x, ev.y - 40, 46, GOLD, 0.4);
        fx.burst(ev.x, ev.y - 66, low ? 6 : 14, FLAME, 180, 0.45, 1.2);
        return true;
      case 'abHymn':
        // the hymn ends: the candle flares and its ray is drawn
        fx.tween(at.get('glow'), ev.x, ev.y - 66, 0.6, DANGER_HOT, 1, 4.5, 0.9, 0, 1);
        fx.tween(at.get('ring'), ev.x, ev.y - 66, 0.5, DANGER, 0.2, 1.1, 1, 0, 1);
        return true;
      case 'abDrip':
        fx.burst(ev.x + (sim.hero.x >= ev.x ? 80 : -80), ev.y - 60, low ? 4 : 10, DROP, 200, 0.4, 1, 400);
        return true;
      case 'abTrail':
        fx.tween(at.get('glow'), ev.x, ev.y, 0.9, WAX_HOT, 1.5, 3, 0.6, 0, 0.45, 'ground');
        return true;
      case 'abGlide':
        R.shake(2, 0.2);
        return true;
      case 'abSnuff':
        fx.tween(at.get('glow'), ev.x, ev.y - 95, AB.snuffWarn, 0x2a1830, 5, 1, 0, 0.6, 1, false);
        return true;
      case 'abDrink':
        // the candle's light streams into her open mouth
        for (let j = 0; j < (low ? 2 : 4); j++) this.mover('glow', ev.x, ev.y - 66, ev.a + (this.boss.scale.x < 0 ? -50 : 50), ev.b - 92, AB.snuffWarn * (0.7 + j * 0.1), j % 2 ? GOLD : FLAME, 40 + j * 25, 0.55, 0.2);
        return true;
      case 'abSnuffed':
        for (let j = 0; j < (low ? 3 : 8); j++) fx.part(at.get('dot'), ev.x, ev.y - 66, (Math.random() - 0.5) * 40, -30 - Math.random() * 50, 1.4, SMOKE, 1.4, 3.2, 1, 0, false, false);
        return true;
      case 'abHeal':
        fx.tween(at.get('glow'), ev.x, ev.y - 100, 0.8, GOLD, 2, 6, 0.8, 0, 1);
        fx.burst(ev.x, ev.y - 120, low ? 8 : 20, GOLD, 220, 0.6, 1.3);
        return true;
      default:
        return false;
    }
  }

  /** She is tall: keep the candle crown in the frame, not only her hem. */
  subjects(sim: Sim): [number, number][] {
    const b = sim.boss;
    return b ? [[b.x, b.y - 150], [b.x, b.y]] : [];
  }

  focus(_sim: Sim): [number, number] | null {
    if (this.melt && this.melt.t < 2.5) return [this.melt.x, this.melt.y - 60];
    return null;
  }

  destroy(): void {
    for (const s of this.decor) s.destroy();
    for (const s of this.candleGlows.values()) s.destroy();
    for (const m of this.movers) m.s.destroy();
    this.decor.length = 0;
    this.stands.length = 0;
    this.candleGlows.clear();
    this.movers.length = 0;
    this.waxG.destroy();
    this.hymnG.destroy();
    this.beamG.destroy();
    this.beams.length = 0;
    this.boss.destroy();
    this.puddle.destroy();
    this.crownGlow.destroy();
    this.handGlow.destroy();
    this.ctx.layers.rim.clear();
  }
}

export const VIEW: LevelViewDef<AbbessArena> = {
  background: 0x140b08,
  sprites: abbessSprites,
  groundTile: () => abbessGround(256),
  vignette: () => abbessVignette(256),
  danger: { fill: DANGER, hot: DANGER_HOT },
  heroLight: { tint: 0xffd29a, scale: 1.05, alpha: 0.5 },
  create: (ctx) => new AbbessView(ctx),
};

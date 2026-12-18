// Everything the upper pass adds to the picture: black ice, wind, pillars and
// boulders, buried Driftmaws, Coalpots, open water, the frozen lake, the
// summit with its braziers and the Skyhearth, and the three bosses, which
// this view animates itself.
import { Graphics, Sprite, type Container } from 'pixi.js';
import { hex } from '../../art/palette';
import type { BossBrain } from '../../sim/bossfw';
import type { Sim } from '../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../sim/types';
import type { Cull, ViewCtx } from '../types';
import { RP } from './art/palette';
import { CAIRN, COIL, HZ, QUENCH, ROAD, roadX, TARN, WIND } from './data';
import { rs, type RimeState } from './state';

const C_FIRE1 = hex(RP.fire1);
const C_FIRE2 = hex(RP.fire2);
const C_FIRE3 = hex(RP.fire3);
const C_ICE1 = hex(RP.ice1);
const C_ICE2 = hex(RP.ice2);
const C_ICE3 = hex(RP.ice3);
const C_SNOW = 0xffffff;
const C_ROCK = 0x4a5670;
const C_DEEP = 0x172a52;

type MEv = Extract<SimEvent, { t: 'm' }>;

interface Keyed {
  id: number;
}

interface Mark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  t: number;
  life: number;
}

interface Slider {
  s: Sprite;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  t: number;
  life: number;
  spin: number;
}

export class RimeExtras {
  /** Flat on the ground, drawn once: the lake and the summit. */
  private land = new Graphics();
  /** Rings of the small warm zones, threads, breath: redrawn every frame. */
  private g = new Graphics();
  /** Wind and other things that must stay readable over effects. */
  private topG = new Graphics();
  /** Whiteout and Stillwinter, over the whole screen. */
  private veil = new Graphics();
  private ice = new Map<number, Sprite>();
  private holes = new Map<number, Sprite>();
  private blocks = new Map<number, Sprite>();
  private maws = new Map<number, Sprite>();
  private pots = new Map<number, Sprite>();
  private potGlow = new Map<number, Sprite>();
  private braziers: Sprite[] = [];
  private brazierGlow: Sprite[] = [];
  private hearth: Sprite;
  private hearthFire: Sprite;
  private special = new Map<number, Sprite>();
  private seen = new Set<number>();
  private shadow: Sprite;
  private marks: Mark[] = [];
  private sliders: Slider[] = [];
  private timers: { t: number; fn: () => void }[] = [];
  private gen = 0;
  private veilA = 0;
  /** Seconds since the Coil fell (-1 = not yet). */
  winT = -1;
  /** 0..1: how far the snowfall has died away after the victory. */
  calm = 0;

  constructor(private ctx: ViewCtx) {
    const L = ctx.layers;
    const at = ctx.atlas;
    L.decals.addChild(this.land);
    L.groundFx.addChild(this.g);
    L.top.addChild(this.topG);
    L.screen.addChild(this.veil);
    this.shadow = new Sprite(at.get('tarn_shadow'));
    this.shadow.anchor.set(0.5);
    this.shadow.visible = false;
    L.groundFx.addChild(this.shadow);
    const hx = roadX(ROAD.total);
    const hy = -(ROAD.total + COIL.ahead);
    this.hearth = new Sprite(at.get('skyhearth_off'));
    this.hearth.anchor.set(0.5, 0.86);
    this.hearth.position.set(hx, hy + 24);
    this.hearth.zIndex = hy + 24;
    this.hearthFire = new Sprite(at.get('skyhearth_fire_a'));
    this.hearthFire.anchor.set(0.5, 1);
    this.hearthFire.position.set(hx, hy + 24 - 78);
    this.hearthFire.zIndex = hy + 25;
    this.hearthFire.visible = false;
    L.ents.addChild(this.hearth, this.hearthFire);
    this.drawLand();
  }

  private drawLand(): void {
    const g = this.land;
    g.clear();
    // the frozen tarn above the first gate
    const lx = roadX(TARN.at + TARN.ahead);
    const ly = -(TARN.at + TARN.ahead);
    g.circle(lx, ly, TARN.r + 14).fill({ color: 0xf4fbff, alpha: 0.5 });
    g.circle(lx, ly, TARN.r).fill({ color: 0x6fb4e6, alpha: 0.6 });
    g.circle(lx - 40, ly - 30, TARN.r * 0.72).fill({ color: 0xb9e4fb, alpha: 0.28 });
    g.circle(lx, ly, TARN.r).stroke({ width: 6, color: 0x2f6fa8, alpha: 0.6 });
    let s = 977;
    const rnd = () => ((s = (s * 16807) % 2147483647) & 0xffff) / 0xffff;
    for (let k = 0; k < 16; k++) {
      // old cracks in the ice
      let a = rnd() * 6.283;
      let x = lx + Math.cos(a) * rnd() * TARN.r * 0.8;
      let y = ly + Math.sin(a) * rnd() * TARN.r * 0.8;
      g.moveTo(x, y);
      for (let j = 0; j < 4; j++) {
        a += (rnd() - 0.5) * 1.4;
        x += Math.cos(a) * 34;
        y += Math.sin(a) * 34;
        if (Math.hypot(x - lx, y - ly) < TARN.r - 8) g.lineTo(x, y);
      }
      g.stroke({ width: 1.6, color: 0xeaffff, alpha: 0.55 });
    }
    // the summit: a round of old paving around the dead hearth
    const cx = roadX(ROAD.total);
    const cy = -(ROAD.total + COIL.ahead);
    g.circle(cx, cy, COIL.rim).fill({ color: 0xf2f0ff, alpha: 0.32 });
    g.circle(cx, cy, COIL.rim).stroke({ width: 6, color: 0x7f88b8, alpha: 0.45 });
    g.circle(cx, cy, COIL.brazierR).stroke({ width: 3, color: 0x7f88b8, alpha: 0.3 });
    g.circle(cx, cy, 96).fill({ color: 0x7f88b8, alpha: 0.22 });
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * 6.283;
      g.moveTo(cx + Math.cos(a) * 100, cy + Math.sin(a) * 100)
        .lineTo(cx + Math.cos(a) * (COIL.rim - 10), cy + Math.sin(a) * (COIL.rim - 10))
        .stroke({ width: 1.5, color: 0x7f88b8, alpha: 0.16 });
    }
  }

  reset(): void {
    for (const m of [this.ice, this.holes, this.blocks, this.maws, this.pots, this.potGlow, this.special]) {
      for (const s of m.values()) s.destroy();
      m.clear();
    }
    for (const s of this.sliders) s.s.destroy();
    this.sliders.length = 0;
    this.marks.length = 0;
    this.timers.length = 0;
    this.winT = -1;
    this.calm = 0;
    this.veilA = 0;
    this.hearthFire.visible = false;
    this.hearth.texture = this.ctx.atlas.get('skyhearth_off');
    this.shadow.visible = false;
  }

  private after(t: number, fn: () => void): void {
    this.timers.push({ t, fn });
  }

  /** Keeps one sprite per item, in the given layer; drops the ones whose item is gone. */
  private sync<T extends Keyed>(map: Map<number, Sprite>, items: T[], layer: Container, near: (it: T) => boolean, each: (s: Sprite, it: T, fresh: boolean) => void): void {
    const gen = ++this.gen;
    for (const it of items) {
      if (!near(it)) continue;
      let s = map.get(it.id);
      const fresh = !s;
      if (!s) {
        s = new Sprite();
        layer.addChild(s);
        map.set(it.id, s);
      }
      (s as unknown as { _g: number })._g = gen;
      each(s, it, fresh);
    }
    for (const [id, s] of map) {
      if ((s as unknown as { _g: number })._g !== gen) {
        s.destroy();
        map.delete(id);
      }
    }
  }

  private tex(s: Sprite, name: string): void {
    const t = this.ctx.atlas.get(name);
    if (s.texture !== t) {
      s.texture = t;
      s.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
    }
  }

  update(sim: Sim, st: RimeState, dt: number, c: Cull, low: boolean, time: number): void {
    const L = this.ctx.layers;
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const R = this.ctx.renderer;
    const h = sim.hero;
    const live = sim.phase === 'playing';
    const span = c.top + c.bot + 120;
    const near = (o: { y: number }) => Math.abs(o.y - c.camY) < span;

    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i];
      t.t -= dt;
      if (t.t <= 0) {
        this.timers.splice(i, 1);
        t.fn();
      }
    }

    // ---- black ice and open water
    this.sync(this.ice, st.ice, L.decals, near, (s, it, fresh) => {
      if (fresh) {
        this.tex(s, 'ice_patch');
        s.position.set(it.x, it.y);
        s.rotation = ((it.id * 2.399) % 0.9) - 0.45;
      }
      const grow = Math.min(1, it.dur === Infinity ? 1 : it.t * 6 + 0.3);
      // a skater's trail is laid in overlapping rounds so it reads as one streak, not as stepping stones
      if (it.dur === Infinity) s.scale.set((it.r * 2.1) / 128 * grow, (it.r * 2.1) / 96 * 0.8 * grow);
      else s.scale.set((it.r * 2.7) / 128 * grow, (it.r * 2.7) / 96 * 0.86 * grow);
      const left = it.dur === Infinity ? 1 - it.melt / 10 : 1 - it.t / it.dur;
      s.alpha = Math.max(0.15, Math.min(1, left * 2.2)) * 0.95;
    });
    this.sync(this.holes, st.holes, L.decals, near, (s, it, fresh) => {
      if (fresh) {
        this.tex(s, 'tarn_hole');
        s.position.set(it.x, it.y);
      }
      const k = Math.min(1, it.t * 5) * Math.min(1, (it.dur - it.t) * 1.5);
      s.scale.set(((it.r * 2.5) / 170) * (0.4 + 0.6 * k));
      s.alpha = Math.min(1, k * 1.4);
    });

    // ---- things that stand in the way
    this.sync(
      this.blocks,
      st.blocks.filter((b) => b.kind !== 'skyhearth'),
      L.ents,
      near,
      (s, it, fresh) => {
        if (fresh) {
          this.tex(s, it.kind === 'pillar' ? 'ice_pillar' : 'boulder');
          s.position.set(it.x, it.y + it.r * 0.5);
          s.zIndex = it.y + it.r * 0.5;
        }
        const up = Math.min(1, it.t * 5);
        const sc = it.kind === 'pillar' ? 1.25 : 1.05;
        s.scale.set(sc * (0.7 + 0.3 * up), sc * up * (1 - (it.melt > 0 ? Math.min(0.6, it.melt * 0.6) : 0)));
        s.alpha = Math.min(1, (it.dur - it.t) * 2);
      },
    );

    // ---- Driftmaws under the snow
    this.sync(this.maws, st.maws, L.ents, near, (s, it) => {
      this.tex(s, it.wake > 0 ? 'maw_steam' : 'maw_mound');
      s.position.set(it.x + (it.bite > 0 || it.wake > 0 ? Math.sin(time * 46) * 1.6 : 0), it.y);
      s.zIndex = it.y - 4;
      s.scale.set(1.15);
      if (it.wake > 0 && live && !low && Math.random() < dt * 10) fx.part(at.get('steam'), it.x + (Math.random() - 0.5) * 24, it.y - 12, 0, -34, 0.8, C_SNOW, 0.35, 1.1, 0.5, 0, false, false, 1);
    });

    // ---- Coalpots
    this.sync(this.potGlow, st.pots, L.groundFx, near, (s, it, fresh) => {
      if (fresh) {
        this.tex(s, 'warm_glow');
        s.anchor.set(0.5);
        s.position.set(it.x, it.y);
      }
      const k = Math.min(1, it.t * 4) * Math.min(1, (it.dur - it.t) * 1.2);
      s.scale.set((it.r / 128) * 1.28 * k * (1 + Math.sin(time * 9 + it.id) * 0.02));
      s.alpha = 0.75 * k;
    });
    this.sync(this.pots, st.pots, L.ents, near, (s, it, fresh) => {
      this.tex(s, Math.floor(time * 7 + it.id) % 2 ? 'pot_a' : 'pot_b');
      if (fresh) {
        s.position.set(it.x, it.y + 4);
        s.zIndex = it.y + 4;
      }
      s.scale.set(1.5 * Math.min(1, it.t * 6 + 0.3));
      if (live && !low && Math.random() < dt * 6) fx.part(at.get('spark'), it.x + (Math.random() - 0.5) * 10, it.y - 22, (Math.random() - 0.5) * 20, -40, 0.5, C_FIRE2, 0.7, 0.2, 2, 0);
    });

    const g = this.g;
    g.clear();
    for (const p of st.pots) {
      const k = Math.min(1, p.t * 4);
      g.circle(p.x, p.y, p.r * k).stroke({ width: 2, color: C_FIRE1, alpha: 0.55 });
    }

    // ---- the summit
    const k = st.coil;
    const sx = roadX(ROAD.total);
    const sy = -(ROAD.total + COIL.ahead);
    if (Math.abs(sy - c.camY) < span + 500) {
      while (this.braziers.length < st.braziers.length) {
        const gl = new Sprite(at.get('warm_glow'));
        gl.anchor.set(0.5);
        L.groundFx.addChild(gl);
        this.brazierGlow.push(gl);
        const b = new Sprite(at.get('brazier_off'));
        b.anchor.set(0.5, 0.92);
        L.ents.addChild(b);
        this.braziers.push(b);
      }
      for (let i = 0; i < st.braziers.length; i++) {
        const b = st.braziers[i];
        const v = this.braziers[i];
        const lit = b.lit > 0;
        this.tex(v, lit ? 'brazier_lit' : 'brazier_off');
        v.position.set(b.x, b.y + 10);
        v.zIndex = b.y + 10;
        const gl = this.brazierGlow[i];
        gl.visible = lit;
        gl.position.set(b.x, b.y);
        gl.scale.set((COIL.brazierWarm / 128) * 1.28 * (1 + Math.sin(time * 8 + i) * 0.02));
        gl.alpha = lit ? Math.min(0.8, b.lit * 0.5) : 0;
        if (lit) {
          g.circle(b.x, b.y, COIL.brazierWarm).stroke({ width: 2.5, color: C_FIRE1, alpha: b.lit < 4 ? 0.3 + Math.abs(Math.sin(time * 8)) * 0.5 : 0.6 });
          if (live && !low && Math.random() < dt * 7) fx.flame(b.x + (Math.random() - 0.5) * 12, b.y - 78, 14);
        } else if (st.summit && this.winT < 0) {
          // a dark brazier asks to be lit
          g.circle(b.x, b.y, 50).stroke({ width: 2, color: C_FIRE2, alpha: 0.25 + Math.abs(Math.sin(time * 3 + i)) * 0.3 });
          if (b.stand > 0) g.arc(b.x, b.y, 50, -Math.PI / 2, -Math.PI / 2 + (b.stand / COIL.brazierLight) * Math.PI * 2).stroke({ width: 5, color: C_FIRE3, alpha: 0.95 });
        }
      }
    }

    // ---- Hushflake threads
    for (const t of st.threads) {
      g.moveTo(t.ax, t.ay).lineTo(t.bx, t.by).stroke({ width: 3.5, color: C_ICE2, alpha: 0.25 });
      g.moveTo(t.ax, t.ay).lineTo(t.bx, t.by).stroke({ width: 1.4, color: 0xeaffff, alpha: 0.85 });
      const q = (time * 1.4 + t.ax * 0.01) % 1;
      g.circle(t.ax + (t.bx - t.ax) * q, t.ay + (t.by - t.ay) * q, 2.4).fill({ color: 0xeaffff, alpha: 0.95 });
      g.circle(t.bx, t.by, 9 + Math.sin(time * 7) * 1.5).stroke({ width: 1.5, color: C_ICE3, alpha: 0.7 });
    }

    // ---- lines a foe has shown before it moves
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i];
      m.t += dt;
      if (m.t >= m.life) {
        this.marks.splice(i, 1);
        continue;
      }
      const p = m.t / m.life;
      const dx = m.x2 - m.x1;
      const dy = m.y2 - m.y1;
      const len = Math.hypot(dx, dy) || 1;
      for (let d = 0; d < len * Math.min(1, p * 2.5); d += 18) {
        g.moveTo(m.x1 + (dx / len) * d, m.y1 + (dy / len) * d)
          .lineTo(m.x1 + (dx / len) * (d + 10), m.y1 + (dy / len) * (d + 10))
          .stroke({ width: 3, color: C_ICE3, alpha: 0.5 + p * 0.4 });
      }
    }

    // ---- elites and thieves of fire
    const w = st.wain;
    for (const e of sim.enemies) {
      if (e.dead) continue;
      if (e.kind === 'quencher' && e.state === 1) {
        // the inhale: the air itself runs into its mouth
        const mx = e.x + e.face * 14;
        const my = e.y - 34;
        for (let j = 0; j < (low ? 5 : 10); j++) {
          const a = j * 0.63 + time * 0.4;
          const q = 1 - ((time * 1.5 + j * 0.37) % 1);
          const r0 = 60 + q * 190;
          g.moveTo(mx + Math.cos(a) * r0, my + Math.sin(a) * r0 * 0.8)
            .lineTo(mx + Math.cos(a) * (r0 - 26), my + Math.sin(a) * (r0 - 26) * 0.8)
            .stroke({ width: 2.2, color: C_SNOW, alpha: 0.75 * (1 - q) + 0.1 });
        }
        if (Math.hypot(w.x - e.x, w.y - e.y) < QUENCH.drainR) {
          const x1 = w.x;
          const y1 = w.y - 40;
          g.moveTo(x1, y1);
          for (let j = 1; j <= 8; j++) {
            const q = j / 8;
            g.lineTo(x1 + (mx - x1) * q + Math.sin(time * 20 + j) * 4 * Math.sin(q * Math.PI), y1 + (my - y1) * q + Math.cos(time * 17 + j) * 4 * Math.sin(q * Math.PI));
          }
          g.stroke({ width: 3, color: C_FIRE1, alpha: 0.85 });
        }
      }
    }
    if (st.stealT > 0) {
      // the stolen flame: a line of embers from the cold firebox to the thief
      for (let j = 0; j < 9; j++) {
        const q = (j / 9 + time * 0.5) % 1;
        g.circle(w.x + (st.ringX - w.x) * q, w.y - 36 + (st.ringY - 60 - (w.y - 36)) * q - Math.sin(q * Math.PI) * 30, 2.6).fill({ color: C_FIRE2, alpha: 0.9 });
      }
    }

    // ---- Thawburst's charge, at Wick's feet
    const thaw = sim.skill('thawburst');
    if (thaw && thaw.t > 2 && live) {
      const q = thaw.t / 100;
      const full = q >= 0.999;
      g.arc(h.x, h.y + 2, 20, -Math.PI / 2, -Math.PI / 2 + q * Math.PI * 2).stroke({ width: full ? 4 : 3, color: st.warm ? C_FIRE2 : C_ICE3, alpha: full ? 0.7 + Math.sin(time * 12) * 0.3 : 0.75 });
    }

    // ---- the Winter Coil's breath
    if (k && k.beam > 0) {
      const e = sim.enemyById(k.head);
      if (e) {
        const ox = e.x + Math.cos(k.beamA) * 46;
        const oy = e.y + Math.sin(k.beamA) * 46;
        if (k.beam === 1) {
          // where it will start, and the quarter it will sweep
          const a1 = k.beamA + k.beamDir * COIL.breathArc;
          g.moveTo(e.x, e.y)
            .arc(e.x, e.y, COIL.breathLen, Math.min(k.beamA, a1), Math.max(k.beamA, a1))
            .lineTo(e.x, e.y)
            .fill({ color: hex(RP.danger), alpha: 0.1 });
          g.moveTo(ox, oy)
            .lineTo(e.x + Math.cos(k.beamA) * COIL.breathLen, e.y + Math.sin(k.beamA) * COIL.breathLen)
            .stroke({ width: 5, color: hex(RP.dangerHot), alpha: 0.5 + Math.sin(time * 18) * 0.3 });
        } else {
          const ex = e.x + Math.cos(k.beamA) * COIL.breathLen;
          const ey = e.y + Math.sin(k.beamA) * COIL.breathLen;
          g.moveTo(ox, oy).lineTo(ex, ey).stroke({ width: COIL.breathHalf * 2.6, color: C_ICE2, alpha: 0.3, cap: 'round' });
          g.moveTo(ox, oy).lineTo(ex, ey).stroke({ width: COIL.breathHalf * 1.5, color: C_ICE3, alpha: 0.75, cap: 'round' });
          g.moveTo(ox, oy).lineTo(ex, ey).stroke({ width: COIL.breathHalf * 0.6, color: C_SNOW, alpha: 1, cap: 'round' });
          if (live && !low) {
            const q = Math.random();
            fx.part(at.get('snow_puff'), ox + (ex - ox) * q, oy + (ey - oy) * q, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.4, C_SNOW, 0.8, 1.6, 1, 0, false, false, 0);
          }
        }
      }
    }

    // ---- wind
    const tg = this.topG;
    tg.clear();
    for (const wd of st.winds) {
      if (Math.abs(wd.y - c.camY) > span) continue;
      const blowing = wd.t >= WIND.warn;
      const n = low ? 10 : blowing ? 26 : 14;
      const width = c.hw * 2 + 240;
      const speed = blowing ? 620 : 160;
      for (let j = 0; j < n; j++) {
        const yy = wd.y - wd.half + ((j * 37.7) % (wd.half * 2));
        const xx = c.camX - c.hw - 120 + (((time * speed * wd.dir + j * 97.3) % width) + width) % width;
        const len = blowing ? 70 + (j % 4) * 14 : 26;
        tg.moveTo(xx, yy)
          .lineTo(xx + len * wd.dir, yy)
          .stroke({ width: blowing ? 2.4 : 1.6, color: C_SNOW, alpha: blowing ? 0.75 : 0.25 + (wd.t / WIND.warn) * 0.3, cap: 'round' });
      }
      if (!blowing) {
        // the edges of the lane, so there is time to step out of it
        const a = 0.3 + (wd.t / WIND.warn) * 0.4;
        tg.moveTo(c.camX - c.hw, wd.y - wd.half).lineTo(c.camX + c.hw, wd.y - wd.half).stroke({ width: 1.5, color: C_ICE3, alpha: a });
        tg.moveTo(c.camX - c.hw, wd.y + wd.half).lineTo(c.camX + c.hw, wd.y + wd.half).stroke({ width: 1.5, color: C_ICE3, alpha: a });
      }
    }
    // Stillwinter: the shelters are marked while the sky closes
    if (k && k.still > 0) {
      const p = Math.min(1, k.still / COIL.stillWarn);
      for (const z of st.zones) {
        tg.circle(z.x, z.y, z.r).stroke({ width: 5, color: C_FIRE3, alpha: 0.55 + Math.sin(time * 10) * 0.35 });
        tg.circle(z.x, z.y, z.r * (1 - p * 0.15)).stroke({ width: 2, color: C_FIRE2, alpha: 0.6 });
      }
      tg.circle(k.cx, k.cy, (COIL.r + 120) * (1 - p) + 20).stroke({ width: 14, color: C_SNOW, alpha: 0.5 + p * 0.4 });
    }

    // ---- sliding things (floes, thrown stones' debris)
    for (let i = this.sliders.length - 1; i >= 0; i--) {
      const s = this.sliders[i];
      s.t += dt;
      const p = s.t / s.life;
      if (p >= 1) {
        s.s.destroy();
        this.sliders.splice(i, 1);
        continue;
      }
      s.s.position.set(s.x1 + (s.x2 - s.x1) * p, s.y1 + (s.y2 - s.y1) * p);
      s.s.rotation += s.spin * dt;
      s.s.alpha = Math.min(1, (1 - p) * 4);
    }

    // ---- the veil over the screen: whiteout fog, the closing sky
    let want = 0;
    if (st.whiteWarn > 0) want = 0.12;
    if (st.white > 0) want = 0.34 + Math.sin(time * 0.9) * 0.05;
    if (k && k.still > 0) want = Math.max(want, 0.12 + 0.5 * Math.min(1, k.still / COIL.stillWarn));
    this.veilA += (want - this.veilA) * Math.min(1, dt * 2.5);
    this.veil.clear();
    if (this.veilA > 0.01) this.veil.rect(0, 0, R.width, R.height).fill({ color: 0xf2f8ff, alpha: this.veilA });

    // ---- victory: the fire goes home
    if (this.winT >= 0) {
      this.winT += dt;
      const t = this.winT;
      this.calm = Math.min(1, t / 3);
      const fxp = this.hearthFire.x;
      const fyp = this.hearthFire.y;
      if (t < 2.6) {
        // embers leave the wain for the hearth
        if (!low || Math.random() < 0.4) {
          for (let j = 0; j < 2; j++) {
            const q = Math.random();
            const x = w.x + (fxp - w.x) * q + (Math.random() - 0.5) * 30;
            const y = w.y - 40 + (fyp - (w.y - 40)) * q - Math.sin(q * Math.PI) * 120;
            fx.part(at.get('spark'), x, y, (fxp - w.x) * 0.3, (fyp - w.y) * 0.3 - 30, 0.6, Math.random() < 0.5 ? C_FIRE2 : C_FIRE3, 1.3, 0.3, 1, 0);
          }
        }
      } else {
        if (!this.hearthFire.visible) {
          this.hearthFire.visible = true;
          this.hearth.texture = at.get('skyhearth_lit');
          fx.ring(fxp, fyp, 260, C_FIRE2, 0.9);
          fx.ring(fxp, fyp, 420, C_FIRE3, 1.3);
          fx.screenFlash(0.35, C_FIRE3, fxp, fyp);
          R.shake(6, 0.4);
          for (let j = 0; j < 30; j++) fx.part(at.get('spark'), fxp, fyp - 30, (Math.random() - 0.5) * 420, -Math.random() * 420, 1.2, C_FIRE2, 1.6, 0.3, 1.2, 300);
        }
        this.tex(this.hearthFire, 'skyhearth_fire_' + 'abc'[Math.floor(time * 9) % 3]);
        this.hearthFire.anchor.set(0.5, 1);
        const grow = Math.min(1, (t - 2.6) * 1.5);
        this.hearthFire.scale.set(1.3 * grow, 1.5 * grow * (1 + Math.sin(time * 11) * 0.04));
        if (Math.random() < dt * 20) fx.part(at.get('spark'), fxp + (Math.random() - 0.5) * 50, fyp - 60, (Math.random() - 0.5) * 60, -120 - Math.random() * 120, 1.4, C_FIRE2, 1.2, 0.2, 0.6, 0);
      }
    }
  }

  // ------------------------------------------------------------ the bosses

  private own(e: Enemy, layer: Container): Sprite {
    let s = this.special.get(e.id);
    if (!s) {
      s = new Sprite();
      layer.addChild(s);
      this.special.set(e.id, s);
    }
    this.seen.add(e.id);
    return s;
  }

  private flashTex(s: Sprite, e: Enemy, name: string): void {
    const at = this.ctx.atlas;
    this.tex(s, e.flash > 0 && at.has(name + '_f') ? name + '_f' : name);
  }

  drawSpecial(e: Enemy, sim: Sim, _dt: number, time: number): boolean {
    const st = rs(sim);
    const L = this.ctx.layers;
    const brain = st.brains.get(e.id) as BossBrain<any> | undefined;
    switch (e.kind) {
      case 'tarnmother': {
        const s = this.own(e, L.ents);
        const up = e.u === 1;
        this.shadow.visible = !up;
        s.visible = up;
        if (!up) {
          // a long shape under the ice
          const sh = this.shadow;
          const ang = Math.atan2(e.y - sh.y, e.x - sh.x);
          if (Math.hypot(e.x - sh.x, e.y - sh.y) > 0.5) sh.rotation = ang;
          sh.position.set(e.x, e.y);
          sh.alpha = brain && brain.mode === 'intro' ? Math.min(0.8, brain.t * 0.6) : 0.78;
          sh.scale.set(1.15);
          return true;
        }
        let frame = Math.floor(time * 3) % 2 ? 'tarn_a' : 'tarn_b';
        if (brain && brain.current?.id === 'breach') {
          const t = brain.t - 0.6 - TARN.crackWarn;
          const step = brain.s.step as number;
          if (t < 0.4) frame = 'tarn_e';
          else if (step === 3 && t < TARN.fanAt + 0.5) frame = 'tarn_c';
          else if (step === 4 && t < TARN.sweepAt + TARN.sweepWarn) frame = 'tarn_d';
        }
        this.flashTex(s, e, frame);
        s.position.set(e.x, e.y + 10);
        s.zIndex = e.y + 10;
        const face = sim.hero.x >= e.x ? 1 : -1;
        s.scale.set(1.25 * face, 1.25);
        return true;
      }
      case 'auldcairn': {
        const s = this.own(e, L.ents);
        s.rotation = 0;
        let frame = 'auld_' + 'abcb'[Math.floor(e.age * 3.2) % 4];
        if (e.v === 1) frame = 'auld_warm_' + 'abcb'[Math.floor(e.age * 3.2) % 4];
        let sy = 1;
        let lift = 0;
        if (brain) {
          if (brain.mode === 'intro') {
            // it stands up out of the stones
            sy = 0.25 + 0.75 * Math.min(1, brain.t / 2);
            frame = 'auld_e';
          } else if (brain.current) {
            const id = brain.current.id;
            if (id === 'boulders') frame = 'auld_d';
            else if (id === 'bands') {
              frame = 'auld_e';
              lift = Math.abs(Math.sin(brain.t * 5)) * 6;
            } else if (id === 'steal') frame = 'auld_d';
            else if (id === 'roll') {
              if (e.u === 2) frame = 'auld_ball';
              else if (e.u === 3) frame = 'auld_scatter';
              else frame = 'auld_e';
            }
          }
        }
        this.flashTex(s, e, frame);
        const face = sim.hero.x >= e.x ? 1 : -1;
        if (frame === 'auld_ball') {
          s.position.set(e.x, e.y - 40);
          s.rotation = e.age * 14 * (e.ax >= 0 ? 1 : -1);
          s.scale.set(1.2);
        } else {
          s.position.set(e.x + (e.state === 1 ? Math.sin(time * 50) * 1.5 : 0), e.y + 8 - lift);
          s.scale.set(1.2 * face, 1.2 * sy);
        }
        s.zIndex = e.y + 8;
        s.tint = e.u === 3 ? 0xffffff : e.v === 1 ? 0xfff0e2 : 0xffffff;
        return true;
      }
      case 'vhaldrim':
      case 'coilseg': {
        const k = st.coil;
        const s = this.own(e, L.ents);
        const head = e.kind === 'vhaldrim';
        const hb = head ? brain : (st.brains.get(e.owner) as BossBrain<any> | undefined);
        if (!k || k.under) {
          s.visible = false;
          return true;
        }
        s.visible = true;
        let frame: string;
        if (head) {
          const id = hb?.current?.id;
          frame = k.spent > 0 ? 'coil_head_c' : k.beam > 0 || id === 'lunge' ? 'coil_head_b' : 'coil_head_a';
        } else {
          const last = e.u === COIL.segs - 1;
          const burning = st.braziers.some((b) => b.lit > 0 && Math.hypot(e.x - b.x, e.y - b.y) < COIL.brazierBurnR);
          frame = last ? 'coil_tail' : burning ? 'coil_seg_burn' : k.glow > 0.25 ? 'coil_seg_glow' : e.u % 2 ? 'coil_seg_a' : 'coil_seg_b';
        }
        this.flashTex(s, e, frame);
        s.position.set(e.x, e.y);
        s.rotation = Math.atan2(e.ay, e.ax);
        const intro = hb && hb.mode === 'intro' ? Math.min(1, hb.t / 1.2) : 1;
        const sc = head ? 1.3 : 1.12 - (e.u / COIL.segs) * 0.22;
        s.scale.set(sc);
        s.alpha = intro;
        // the head rides over its own body
        s.zIndex = e.y + (head ? 40 : 0);
        s.tint = k.spent > 0 ? 0xb9c6e6 : 0xffffff;
        return true;
      }
      default:
        return false;
    }
  }

  endSpecial(): void {
    let tarn = false;
    for (const [id, s] of this.special) {
      if (!this.seen.has(id)) {
        s.destroy();
        this.special.delete(id);
      }
    }
    for (const id of this.seen) if (this.special.has(id)) tarn = tarn || this.special.get(id)!.texture === this.ctx.atlas.get('tarn_a');
    void tarn;
    if (this.seen.size === 0) this.shadow.visible = false;
    this.seen.clear();
  }

  // ----------------------------------------------------------- danger marks

  hazardObject(z: Hazard, p: number, time: number): { tex: string; x: number; y: number; scale: number; rot: number; alpha: number } | null {
    switch (z.kind) {
      case HZ.boulder:
        return { tex: 'boulder', x: z.x2 + (z.x - z.x2) * p, y: z.y2 + (z.y - z.y2) * p - Math.sin(p * Math.PI) * 150, scale: 1, rot: time * 6, alpha: 1 };
      case HZ.breach:
        return { tex: 'tarn_crack', x: z.x, y: z.y, scale: (z.r / 70) * (0.5 + p * 0.6), rot: (z.id * 1.7) % 6.283, alpha: 0.5 + p * 0.5 };
      case HZ.erupt:
        return { tex: 'coil_mound', x: z.x + Math.sin(time * 40) * p * 2, y: z.y, scale: (z.r / 70) * (0.4 + p * 0.7), rot: 0, alpha: 0.4 + p * 0.6 };
      default:
        return null;
    }
  }

  /** Bands (a stomp, a tail sweep): the engine's ring mark is too faint on snow. */
  drawHazard(gr: Graphics, z: Hazard, p: number, time: number, fill: number, hot: number): boolean {
    if (z.shape !== 'ring') return false;
    const late = p > 0.7;
    const pulse = 0.75 + Math.sin(time * 16) * 0.25;
    gr.circle(z.x, z.y, z.r).stroke({ width: z.ringW, color: fill, alpha: 0.1 + p * 0.14 + (late ? 0.06 * pulse : 0) });
    gr.circle(z.x, z.y, z.r - z.ringW / 2).stroke({ width: late ? 3 : 2, color: late ? hot : fill, alpha: 0.7 + 0.3 * pulse });
    gr.circle(z.x, z.y, z.r + z.ringW / 2).stroke({ width: late ? 3 : 2, color: late ? hot : fill, alpha: 0.7 + 0.3 * pulse });
    return true;
  }

  hazardHit(ev: Extract<SimEvent, { t: 'hazardHit' }>, low: boolean): void {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const R = this.ctx.renderer;
    const along = (n: number, fn: (x: number, y: number) => void) => {
      for (let j = 0; j < n; j++) {
        const q = (j + Math.random()) / n;
        fn(ev.x + (ev.x2 - ev.x) * q + (Math.random() - 0.5) * ev.r, ev.y + (ev.y2 - ev.y) * q + (Math.random() - 0.5) * ev.r);
      }
    };
    switch (ev.kind) {
      case HZ.stomp:
      case HZ.sweep: {
        const n = low ? 10 : 22;
        for (let j = 0; j < n; j++) {
          const a = (j / n) * 6.283;
          fx.tween(at.get('snow_puff'), ev.x + Math.cos(a) * ev.r, ev.y + Math.sin(a) * ev.r, 0.4, C_SNOW, 1.2, 2.6, 0.9, 0, 1, false);
        }
        fx.tween(at.get('ring'), ev.x, ev.y, 0.35, ev.kind === HZ.sweep ? C_ICE3 : C_SNOW, ev.r / 70, ev.r / 50, 0.9, 0, 1);
        R.shake(5, 0.2);
        break;
      }
      case HZ.bite:
        fx.burst(ev.x, ev.y, low ? 6 : 14, C_SNOW, ev.r * 3, 0.35, 1.3, 200);
        fx.tween(at.get('ring'), ev.x, ev.y, 0.25, C_ICE3, 0.2, ev.r / 56, 1, 0, 1);
        R.shake(3, 0.12);
        break;
      case HZ.breath:
        along(low ? 6 : 14, (x, y) => fx.tween(at.get('snow_puff'), x, y, 0.5, C_ICE3, 1.4, 3.2, 0.9, 0, 1, false));
        along(low ? 6 : 12, (x, y) => fx.burst(x, y, 2, C_SNOW, 120, 0.4, 1.2, 0));
        R.shake(4, 0.2);
        break;
      case HZ.avalanche:
        along(low ? 10 : 24, (x, y) => fx.tween(at.get('snow_puff'), x, y, 0.7, C_SNOW, 2.2, 5.5, 1, 0, 1, false));
        along(low ? 6 : 14, (x, y) => fx.part(at.get('snow_puff'), x, y, (Math.random() - 0.5) * 80, 260 + Math.random() * 160, 0.6, C_SNOW, 1.6, 0.6, 0.5, 0, false, false, 0));
        R.shake(9, 0.4);
        break;
      case HZ.breach:
        for (let j = 0; j < (low ? 4 : 9); j++) {
          const a = (j / 9) * 6.283;
          fx.tween(at.get('tarn_splash'), ev.x + Math.cos(a) * ev.r * 0.7, ev.y + Math.sin(a) * ev.r * 0.5, 0.45, C_SNOW, 0.8, 1.6, 1, 0, 1, false);
        }
        fx.burst(ev.x, ev.y, low ? 8 : 18, C_ICE3, 260, 0.5, 1.5, 320);
        R.shake(6, 0.25);
        break;
      case HZ.floe: {
        const s = new Sprite(at.get('tarn_floe'));
        s.anchor.set(0.5);
        s.scale.set(ev.r / 40);
        this.ctx.layers.groundFx.addChild(s);
        this.sliders.push({ s, x1: ev.x, y1: ev.y, x2: ev.x2, y2: ev.y2, t: 0, life: 0.45, spin: 0.6 });
        along(low ? 5 : 10, (x, y) => fx.burst(x, y, 2, C_ICE3, 140, 0.35, 1.2, 0));
        R.shake(4, 0.2);
        break;
      }
      case HZ.boulder:
        fx.burst(ev.x, ev.y, low ? 6 : 14, C_ROCK, 200, 0.4, 1.5, 300);
        fx.tween(at.get('snow_puff'), ev.x, ev.y, 0.4, C_SNOW, 1.5, 4, 0.9, 0, 1, false);
        R.shake(5, 0.2);
        break;
      case HZ.whip:
      case HZ.erupt:
      case HZ.quench:
        fx.burst(ev.x, ev.y, low ? 10 : 22, ev.kind === HZ.quench ? C_ICE2 : C_SNOW, ev.r * 3, 0.45, 1.6, 240);
        fx.tween(at.get('ring'), ev.x, ev.y, 0.35, C_ICE3, ev.r / 110, ev.r / 52, 1, 0, 1);
        for (let j = 0; j < (low ? 3 : 7); j++) fx.tween(at.get('snow_puff'), ev.x + (Math.random() - 0.5) * ev.r * 1.4, ev.y + (Math.random() - 0.5) * ev.r * 1.4, 0.5, C_SNOW, 1.5, 3.6, 0.9, 0, 1, false);
        R.shake(7, 0.3);
        break;
      default:
        break;
    }
  }

  // ---------------------------------------------------------------- events

  event(ev: MEv, sim: Sim, low: boolean, calm: boolean): boolean {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const R = this.ctx.renderer;
    const st = rs(sim);
    const puff = (x: number, y: number, s = 1) => fx.tween(at.get('snow_puff'), x, y, 0.4, C_SNOW, s, s * 2.6, 0.9, 0, 1, false);
    const steam = (x: number, y: number, n: number) => {
      for (let j = 0; j < (low ? Math.ceil(n / 2) : n); j++) fx.part(at.get('steam'), x + (Math.random() - 0.5) * 30, y - 10, (Math.random() - 0.5) * 30, -40 - Math.random() * 30, 0.9, C_SNOW, 0.5, 1.6, 0.6, 0, false, false, 1);
    };
    switch (ev.k) {
      // ---- terrain
      case 'block':
        puff(ev.x, ev.y, 1.2);
        fx.burst(ev.x, ev.y - 10, low ? 3 : 7, ev.s === 'pillar' ? C_ICE3 : C_ROCK, 120, 0.35, 1.1, 260);
        return true;
      case 'blockEnd':
        if (ev.b === 1) steam(ev.x, ev.y - 20, 4);
        else fx.burst(ev.x, ev.y - 16, low ? 5 : 12, ev.s === 'pillar' ? C_ICE3 : C_ROCK, ev.b === 2 ? 260 : 150, 0.45, 1.4, 300);
        return true;
      case 'iceMelt':
        steam(ev.x, ev.y, 2);
        return true;
      case 'hole':
      case 'holeEnd':
      case 'windWarn':
      case 'windBlow':
      case 'avalLane':
      case 'summit':
      case 'floes':
      case 'coilBreathWarn':
      case 'coilBreath':
      case 'coilVolley':
      case 'coilLungeMark':
      case 'coilEruptMark':
      case 'breathWarn':
      case 'inhale':
      case 'skPass':
      case 'cairnRollMark':
      case 'tarnCrack':
        return true;
      case 'mawSteam':
        steam(ev.x, ev.y, 3);
        return true;
      case 'mawWake':
      case 'mawHop':
        puff(ev.x, ev.y - 4, 1.4);
        fx.burst(ev.x, ev.y - 8, low ? 4 : 8, C_SNOW, 130, 0.35, 1.1, 260);
        return true;
      case 'mawBite':
        fx.burst(ev.x, ev.y - 6, low ? 4 : 9, C_ICE3, 160, 0.3, 1.2, 200);
        return true;
      // ---- enemies
      case 'plateMelt':
        fx.burst(ev.x, ev.y - 24, low ? 6 : 14, C_ICE3, 190, 0.45, 1.4, 320);
        steam(ev.x, ev.y - 20, 4);
        return true;
      case 'plateGrow':
        fx.tween(at.get('ring'), ev.x, ev.y - 20, 0.35, C_ICE3, 0.9, 0.3, 0.9, 0, 1);
        return true;
      case 'bergStomp':
        R.shake(2, 0.1);
        return true;
      case 'skLine':
        this.marks.push({ x1: ev.x, y1: ev.y, x2: ev.a, y2: ev.b, t: 0, life: ev.c + 0.25 });
        return true;
      case 'wingMark':
        fx.burst(ev.x, ev.y - 30, 4, C_SNOW, 90, 0.3, 1, 0);
        return true;
      case 'wingDive':
        fx.tween(at.get('ring'), ev.x, ev.y - 20, 0.25, C_SNOW, 0.6, 0.2, 0.8, 0, 1);
        return true;
      case 'wingHit':
        fx.burst(ev.x, ev.y - 14, low ? 5 : 10, C_SNOW, 220, 0.3, 1.2, 0);
        R.shake(4, 0.15);
        return true;
      case 'stagger':
        fx.ring(ev.x, ev.y - 30, 90, C_FIRE2, 0.45);
        fx.burst(ev.x, ev.y - 40, low ? 8 : 16, C_ICE3, 240, 0.5, 1.5, 300);
        steam(ev.x, ev.y - 40, 5);
        R.shake(5, 0.2);
        return true;
      case 'choke':
        fx.tween(at.get('ring'), ev.x, ev.y, 0.5, C_ICE2, st.wain.ring / 40, st.wain.ring / 90, 0.8, 0, 1);
        steam(ev.x, ev.y - 30, 6);
        return true;
      case 'stagMark':
        puff(ev.x, ev.y, 1.2);
        return true;
      case 'stagCharge':
        fx.burst(ev.x, ev.y - 10, low ? 5 : 10, C_SNOW, 200, 0.35, 1.3, 200);
        return true;
      case 'elite':
        fx.ring(ev.x, ev.y - 30, 120, C_ICE3, 0.6);
        return true;
      // ---- Tarnmother
      case 'tarnBreach':
      case 'tarnDive':
        for (let j = 0; j < (low ? 5 : 12); j++) {
          const a = (j / 12) * 6.283;
          fx.tween(at.get('tarn_splash'), ev.x + Math.cos(a) * 60, ev.y + Math.sin(a) * 40, 0.5, C_SNOW, 0.9, 2, 1, 0, 1, false);
        }
        fx.burst(ev.x, ev.y - 20, low ? 10 : 22, C_ICE3, 300, 0.55, 1.6, 360);
        R.shake(ev.k === 'tarnBreach' ? 8 : 4, 0.3);
        return true;
      case 'tarnFan':
        fx.tween(at.get('glow'), ev.x + Math.cos(ev.a) * 50, ev.y - 60, 0.25, C_ICE3, 0.6, 1.6, 0.9, 0);
        return true;
      case 'tarnTail':
        fx.tween(at.get('ring'), ev.x, ev.y, TARN.sweepWarn, C_ICE3, 0.3, TARN.sweepR / 56, 0.5, 0.1, 1);
        return true;
      case 'undertow':
        for (let j = 0; j < 3; j++) this.after(j * 0.5, () => fx.tween(at.get('ring'), ev.x, ev.y, 1.1, C_ICE2, TARN.r / 56, 0.4, 0.6, 0, 1, 'ground'));
        return true;
      case 'tarnDown': {
        // she freezes where she is, then breaks
        const s = fx.tween(at.get('tarn_frozen'), ev.x, ev.y + 10, 1.5, 0xffffff, 1.25, 1.25, 1, 1, 1, false);
        s.anchor.set(0.5, 116 / 136);
        fx.tween(at.get('ring'), ev.x, ev.y, 0.6, C_ICE3, 0.3, 3, 1, 0, 1);
        if (!calm) fx.screenFlash(0.2, C_ICE3, ev.x, ev.y);
        this.after(1.45, () => {
          fx.burst(ev.x, ev.y - 50, low ? 20 : 46, C_ICE3, 420, 0.8, 2, 420);
          fx.burst(ev.x, ev.y - 50, low ? 10 : 24, C_SNOW, 300, 0.7, 1.6, 300);
          fx.ring(ev.x, ev.y - 30, 200, C_SNOW, 0.6);
          R.shake(10, 0.45);
        });
        return true;
      }
      // ---- Auld Cairn
      case 'cairnThrow':
        fx.burst(ev.x, ev.y - 110, 5, C_ROCK, 120, 0.3, 1.2, 200);
        return true;
      case 'cairnStomp':
        R.shake(4, 0.2);
        puff(ev.x - 30, ev.y, 1.6);
        puff(ev.x + 30, ev.y, 1.6);
        return true;
      case 'cairnRoll':
        fx.burst(ev.x, ev.y - 20, low ? 6 : 12, C_ROCK, 200, 0.4, 1.3, 260);
        R.shake(3, 0.15);
        return true;
      case 'cairnScatter':
      case 'cairnGather':
        for (let j = 0; j < (low ? 6 : 14); j++) fx.part(at.get(j % 2 ? 'auld_rubble_a' : 'auld_rubble_b'), ev.x, ev.y - 30, (Math.random() - 0.5) * 320, -80 - Math.random() * 200, 0.7, 0xffffff, 1.3, 1, 1, 620, false, false, 6);
        if (ev.k === 'cairnScatter') R.shake(7, 0.3);
        return true;
      case 'cairnSteal':
        fx.screenFlash(0.18, C_FIRE1, ev.x, ev.y);
        fx.ring(ev.a, ev.b - 30, st.wain.ring, C_ICE2, 0.6);
        fx.ring(ev.x, ev.y - 60, 140, C_FIRE2, 0.6);
        return true;
      case 'fireBack':
        fx.ring(ev.x, ev.y - 30, st.wain.ring, C_FIRE2, 0.6);
        return true;
      case 'cairnDown':
        for (let j = 0; j < (low ? 14 : 34); j++) fx.part(at.get(j % 2 ? 'auld_rubble_a' : 'auld_rubble_b'), ev.x + (Math.random() - 0.5) * 50, ev.y - 30 - Math.random() * 80, (Math.random() - 0.5) * 460, -120 - Math.random() * 320, 1.1, 0xffffff, 1.6, 1.2, 0.8, 700, false, false, 8);
        fx.burst(ev.x, ev.y - 66, low ? 10 : 24, C_ICE3, 360, 0.7, 1.8, 0);
        fx.ring(ev.x, ev.y - 40, 220, C_SNOW, 0.6);
        if (!calm) fx.screenFlash(0.2, C_SNOW, ev.x, ev.y);
        R.shake(10, 0.5);
        return true;
      // ---- the Winter Coil
      case 'coilWhip':
        this.marks.push({ x1: ev.x, y1: ev.y, x2: ev.a, y2: ev.b, t: 0, life: COIL.whipWarn });
        return true;
      case 'coilSpines':
        fx.tween(at.get('glow'), ev.x, ev.y, 0.5, C_ICE3, 0.6, 2.4, 0.8, 0);
        return true;
      case 'coilLunge':
        fx.burst(ev.x, ev.y, low ? 8 : 16, C_SNOW, 300, 0.4, 1.5, 0);
        R.shake(5, 0.25);
        return true;
      case 'coilEgg':
        puff(ev.x, ev.y, 1.3);
        fx.tween(at.get('ring'), ev.x, ev.y, 0.4, C_ICE3, 1.2, 0.3, 0.9, 0, 1);
        return true;
      case 'eliteFlee':
        // it goes back into the snow it came from
        steam(ev.x, ev.y, 9);
        fx.burst(ev.x, ev.y - 14, low ? 8 : 18, C_SNOW, 240, 0.5, 1.5, 160);
        fx.ring(ev.x, ev.y, ev.a * 3.2, C_ICE3, 0.5);
        return true;
      case 'eggThaw':
        steam(ev.x, ev.y, 5);
        fx.burst(ev.x, ev.y - 10, 5, C_ICE3, 110, 0.35, 1, 200);
        return true;
      case 'eggHatch':
        fx.burst(ev.x, ev.y - 10, low ? 6 : 12, C_ICE3, 190, 0.4, 1.2, 260);
        return true;
      case 'coilQuench':
        fx.tween(at.get('ring'), ev.x, ev.y, COIL.quenchWarn, C_ICE2, 2.4, 0.5, 0.2, 0.8, 1);
        return true;
      case 'coilBurrow':
        for (let j = 0; j < (low ? 4 : 9); j++) puff(ev.x + (Math.random() - 0.5) * 80, ev.y + (Math.random() - 0.5) * 60, 2);
        fx.burst(ev.x, ev.y, low ? 10 : 20, C_SNOW, 260, 0.5, 1.6, 300);
        R.shake(6, 0.3);
        return true;
      case 'coilErupt':
        fx.burst(ev.x, ev.y, low ? 12 : 26, C_ICE3, 360, 0.55, 1.8, 360);
        R.shake(9, 0.35);
        return true;
      case 'stillWarn':
        if (!calm) fx.screenFlash(0.18, C_SNOW, ev.x, ev.y);
        return true;
      case 'stillwinter':
        fx.screenFlash(calm ? 0.25 : 0.6, C_SNOW, ev.x, ev.y);
        R.shake(ev.a ? 6 : 12, 0.5);
        if (ev.a) fx.ring(ev.x, ev.y - 14, 90, C_FIRE2, 0.5);
        return true;
      case 'coilBurn':
        if (!low) fx.flame(ev.x + (Math.random() - 0.5) * 90, ev.y + (Math.random() - 0.5) * 90, 22);
        return true;
      case 'coilBreak':
        this.after(ev.a * 0.14, () => {
          for (let j = 0; j < (low ? 3 : 6); j++) fx.part(at.get('coil_shard_' + 'abc'[j % 3]), ev.x, ev.y, (Math.random() - 0.5) * 360, (Math.random() - 0.5) * 360 - 80, 0.9, 0xffffff, 1.3, 0.8, 1, 420, false, false, 7);
          fx.burst(ev.x, ev.y, low ? 4 : 9, C_ICE3, 240, 0.5, 1.4, 200);
          fx.tween(at.get('glow'), ev.x, ev.y, 0.3, C_ICE3, 0.8, 2.2, 0.9, 0);
          R.shake(ev.b ? 10 : 3, ev.b ? 0.5 : 0.12);
        });
        return true;
      case 'coilDown':
        this.after(ev.a * 0.14 + 0.1, () => {
          fx.screenFlash(calm ? 0.25 : 0.5, C_SNOW, ev.x, ev.y);
          fx.burst(ev.x, ev.y, low ? 20 : 50, C_ICE3, 480, 0.9, 2.2, 300);
          for (let j = 0; j < (low ? 6 : 14); j++) fx.part(at.get('coil_shard_' + 'abc'[j % 3]), ev.x, ev.y, (Math.random() - 0.5) * 520, (Math.random() - 0.5) * 520 - 120, 1.2, 0xffffff, 1.8, 1, 1, 420, false, false, 7);
          fx.ring(ev.x, ev.y, 300, C_SNOW, 0.8);
        });
        this.after(ev.a * 0.14 + 0.6, () => (this.winT = 0));
        return true;
      case 'brazier':
        fx.ring(ev.x, ev.y, COIL.brazierWarm, C_FIRE2, 0.5);
        for (let j = 0; j < (low ? 4 : 10); j++) fx.flame(ev.x + (Math.random() - 0.5) * 16, ev.y - 70 - Math.random() * 20, 20);
        fx.tween(at.get('glow'), ev.x, ev.y - 70, 0.4, C_FIRE3, 0.8, 3, 0.9, 0);
        return true;
      case 'brazierOut':
        steam(ev.x, ev.y - 70, ev.a ? 8 : 4);
        fx.tween(at.get('ring'), ev.x, ev.y, 0.4, C_ICE2, COIL.brazierWarm / 56, 0.4, 0.7, 0, 1);
        return true;
      // ---- the new powers
      case 'thaw': {
        const r = ev.a;
        const over = ev.s === 'over';
        fx.tween(at.get('ring'), ev.x, ev.y - 6, 0.38, C_SNOW, 0.3, r / 52, 1, 0, 1, false);
        fx.tween(at.get('ring'), ev.x, ev.y - 6, 0.3, over ? C_FIRE3 : C_FIRE2, 0.2, r / 64, 0.9, 0, 1);
        const n = Math.round((low ? 8 : 20) * (0.5 + ev.b * 0.5) * (r > 200 ? 1.5 : 1));
        for (let j = 0; j < n; j++) {
          const a = (j / n) * 6.283;
          fx.part(at.get('steam'), ev.x + Math.cos(a) * 14, ev.y - 10 + Math.sin(a) * 10, Math.cos(a) * r * 2.3, Math.sin(a) * r * 2.3 - 20, 0.55, C_SNOW, 0.7, 2.2 + (over ? 0.6 : 0), 3, 0, false, false, 1);
        }
        if (ev.c >= 1) fx.burst(ev.x, ev.y - 10, low ? 5 : 10, C_FIRE2, r * 2, 0.4, 1.1, 0);
        if (ev.c >= 4) {
          fx.tween(at.get('glow'), ev.x, ev.y - 14, 0.5, C_FIRE3, 1, r / 30, 0.8, 0);
          if (!calm) fx.screenFlash(0.14, C_FIRE3, ev.x, ev.y);
        }
        R.shake(2 + ev.b * 4, 0.18);
        return true;
      }
      case 'geyser': {
        const s = fx.tween(at.get('geyser_a'), ev.x, ev.y, 0.55, 0xffffff, 1.5, 1.9, 1, 0, 1, false);
        s.anchor.set(0.5, 1);
        const s2 = fx.tween(at.get('geyser_b'), ev.x, ev.y, 0.7, 0xffffff, 1.2, 2.2, 0.8, 0, 1, false);
        s2.anchor.set(0.5, 1);
        fx.tween(at.get('ring'), ev.x, ev.y, 0.3, C_SNOW, 0.3, ev.a / 56, 0.9, 0, 1);
        steam(ev.x, ev.y - 60, 5);
        R.shake(3, 0.12);
        return true;
      }
      case 'jet': {
        this.marks.push({ x1: ev.x, y1: ev.y, x2: ev.a, y2: ev.b, t: 0.1, life: 0.22 });
        fx.tween(at.get('glow'), ev.a, ev.b, 0.25, C_SNOW, 0.5, 1.4, 0.9, 0);
        steam(ev.a, ev.b, 2);
        return true;
      }
      case 'pot':
        puff(ev.x, ev.y, 1);
        fx.ring(ev.x, ev.y, ev.a, C_FIRE2, 0.4);
        return true;
      case 'potEnd':
        steam(ev.x, ev.y - 10, 2);
        return true;
      case 'potBurst':
        fx.ring(ev.x, ev.y, ev.a, C_FIRE3, 0.35);
        fx.burst(ev.x, ev.y - 10, low ? 8 : 18, C_FIRE2, ev.a * 2.6, 0.4, 1.4, 0);
        for (let j = 0; j < (low ? 3 : 7); j++) fx.flame(ev.x + (Math.random() - 0.5) * ev.a, ev.y + (Math.random() - 0.5) * ev.a, 24);
        R.shake(3, 0.15);
        return true;
      case 'web':
        fx.ring(ev.x, ev.y, 120, C_FIRE3, 0.6);
        return true;
      // ---- events
      case 'whiteWarn':
        if (!calm) fx.screenFlash(0.15, C_SNOW, ev.x, ev.y);
        return true;
      case 'whiteout':
        return true;
      case 'avalWarn':
        R.shake(4, 1.8);
        return true;
      default:
        return false;
    }
  }

  destroy(): void {
    for (const m of [this.ice, this.holes, this.blocks, this.maws, this.pots, this.potGlow, this.special]) for (const s of m.values()) s.destroy();
    for (const s of [...this.braziers, ...this.brazierGlow]) s.destroy();
    for (const s of this.sliders) s.s.destroy();
    this.land.destroy();
    this.g.destroy();
    this.topG.destroy();
    this.veil.destroy();
    this.shadow.destroy();
    this.hearth.destroy();
    this.hearthFire.destroy();
  }
}

export { C_DEEP, C_ICE1, CAIRN };

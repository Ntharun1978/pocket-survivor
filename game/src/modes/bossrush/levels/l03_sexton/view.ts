// Level 3 view: the Belled Yard and Sexton Marrowbell.
import { arcPath } from '../../arc';
import { Container, Graphics, Sprite } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, ViewCtx } from '../../../types';
import type { LevelView, LevelViewDef } from '../../contract';
import { SCN, sextonGround, sextonSprites, sextonVignette } from './art';
import { HZ, ST, SX, isBell, type SextonArena } from './sim';

const BOSS_SCALE = 1;
const FLY = 0.32;

const bellTex = (k: number, hush: boolean): string => (hush ? 'sexton_hush_' : 'sexton_bell_') + (k === HZ.bellS ? 's' : k === HZ.bellM ? 'm' : 'l');
const bellSize = (k: number): number => (k === HZ.bellS ? 0.8 : k === HZ.bellM ? 1 : 1.28);

interface Timer {
  t: number;
  fn: () => void;
}

class SextonView implements LevelView<SextonArena> {
  enemyArt = {};
  private a: SextonArena | null = null;
  private time = 0;
  private decor = new Container();
  private decals = new Container();
  private marks = new Graphics();
  private stones: { s: Sprite; x: number; y: number }[] = [];
  private posts: { s: Sprite; glow: Sprite; lit: boolean }[] = [];
  private mist: { s: Sprite; x: number; y: number; vx: number; ph: number }[] = [];
  private bells = new Map<number, Sprite>();
  private seen = new Set<number>();
  private boss: Sprite | null = null;
  private bossGlow: Sprite | null = null;
  private bossMask: Graphics | null = null;
  private lastX = 0;
  private lastY = 0;
  private walkD = 0;
  private sink: { s: Sprite; m: Graphics; g: Sprite; x: number; y: number; t: number } | null = null;
  private timers: Timer[] = [];
  private built = false;

  constructor(private ctx: ViewCtx) {
    ctx.layers.decals.addChild(this.decals);
    ctx.layers.ents.addChild(this.decor);
    this.decor.sortableChildren = true;
    ctx.layers.groundFx.addChild(this.marks);
  }

  private tex(name: string) {
    return this.ctx.atlas.get(name);
  }

  private build(a: SextonArena): void {
    this.built = true;
    const L = this.ctx.layers;
    // rim: an iron railing round the yard
    const rim = L.rim;
    rim.clear();
    const R = SX.arenaR;
    rim.circle(0, 0, R + 10).stroke({ width: 18, color: 0x07080c, alpha: 0.9 });
    rim.circle(0, 0, R + 2).stroke({ width: 3, color: 0x363b48, alpha: 1 });
    rim.circle(0, 0, R + 14).stroke({ width: 2, color: 0x363b48, alpha: 0.8 });
    for (let k = 0; k < 120; k++) {
      const an = (k / 120) * Math.PI * 2;
      const c = Math.cos(an);
      const s = Math.sin(an);
      rim.moveTo(c * (R - 2), s * (R - 2)).lineTo(c * (R + 22), s * (R + 22)).stroke({ width: 2.2, color: 0x1c1f27 });
      rim.circle(c * (R - 4), s * (R - 4), 2).fill({ color: 0x5e6677 });
    }
    // the open grave he climbs from
    const og = new Sprite(this.tex('sexton_grave'));
    og.position.set(a.openGrave[0], a.openGrave[1] + 10);
    this.decals.addChild(og);
    // graves: a low plot and a headstone at the head of each
    a.graves.forEach((g, i) => {
      const plot = new Sprite(this.tex('sexton_mound'));
      plot.position.set(g[0], g[1] + 30);
      plot.scale.set(0.75, 0.5);
      plot.alpha = 0.85;
      this.decals.addChild(plot);
      const st = new Sprite(this.tex('sexton_stone_' + (i % 4)));
      st.position.set(g[0], g[1]);
      st.zIndex = g[1];
      this.decor.addChild(st);
      this.stones.push({ s: st, x: g[0], y: g[1] });
    });
    // more old stones near the railing, for the look of a crowded yard
    for (let k = 0; k < 14; k++) {
      const an = (k / 14) * Math.PI * 2 + 0.21;
      const r = 520 + ((k * 37) % 50);
      const x = Math.cos(an) * r;
      const y = Math.sin(an) * r;
      if (a.posts.some((p) => Math.hypot(p.x - x, p.y - y) < 70)) continue;
      const st = new Sprite(this.tex('sexton_stone_' + ((k + 2) % 4)));
      st.position.set(x, y);
      st.zIndex = y;
      st.tint = 0xb8bfcc;
      st.scale.set(0.9);
      this.decor.addChild(st);
      this.stones.push({ s: st, x, y });
    }
    // lamp-posts
    for (const p of a.posts) {
      const s = new Sprite(this.tex('sexton_post_off'));
      s.position.set(p.x, p.y);
      s.zIndex = p.y;
      this.decor.addChild(s);
      const glow = new Sprite(this.tex('glow'));
      glow.anchor.set(0.5);
      glow.position.set(p.x, p.y - 80);
      glow.tint = SCN.warm;
      glow.alpha = 0;
      glow.blendMode = 'add';
      L.add.addChild(glow);
      this.posts.push({ s, glow, lit: false });
    }
    // cold mist drifting low over the soil
    for (let k = 0; k < 10; k++) {
      const s = new Sprite(this.tex('sexton_mist'));
      s.tint = SCN.mist;
      s.blendMode = 'add';
      const x = ((k * 211) % 1000) - 500;
      const y = ((k * 137) % 900) - 450;
      s.scale.set(2.4 + (k % 3) * 0.6, 1.6);
      L.add.addChild(s);
      this.mist.push({ s, x, y, vx: 6 + (k % 4) * 3, ph: k * 1.3 });
    }
  }

  reset(_sim: Sim): void {
    this.time = 0;
    this.timers.length = 0;
  }

  private after(t: number, fn: () => void): void {
    this.timers.push({ t, fn });
  }

  update(sim: Sim, a: SextonArena, dt: number, _cull: Cull, low: boolean, time: number): void {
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
    // headstones shiver when the yard wakes
    const wake = a.t - a.wakeT;
    for (const st of this.stones) {
      const j = wake >= 0 && wake < 1.4 ? Math.sin(time * 50 + st.x) * 2 * (1 - wake / 1.4) : 0;
      st.s.position.set(st.x + j, st.y);
    }
    // posts
    const g = this.marks;
    g.clear();
    a.posts.forEach((p, i) => {
      const v = this.posts[i];
      const lit = p.lit > 0;
      if (lit !== v.lit) {
        v.lit = lit;
        v.s.texture = this.tex(lit ? 'sexton_post_on' : 'sexton_post_off');
      }
      v.glow.alpha = lit ? 0.55 + Math.sin(time * 7 + i) * 0.06 : 0;
      v.glow.scale.set(lit ? 2.6 : 1);
      if (lit) {
        // the hush it casts, and how long it has left
        const left = p.lit / SX.postLit;
        g.circle(p.x, p.y, SX.hushR).fill({ color: SCN.warm, alpha: 0.06 });
        g.circle(p.x, p.y, SX.hushR).stroke({ width: 2, color: SCN.warm, alpha: 0.35 });
        arcPath(g, p.x, p.y, SX.hushR - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left).stroke({ width: 3, color: SCN.warm, alpha: left < 0.2 ? 0.4 + Math.sin(time * 14) * 0.3 : 0.6 });
      } else {
        // a dark post invites: a faint ring at its foot, filling while Wick stands there
        g.circle(p.x, p.y + 2, SX.postReach).stroke({ width: 1.5, color: SCN.warm, alpha: 0.18 + Math.sin(time * 3 + i) * 0.06 });
        if (p.charge > 0) arcPath(g, p.x, p.y + 2, SX.postReach, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, p.charge / SX.postCharge)).stroke({ width: 4, color: SCN.warm, alpha: 0.85 });
      }
    });
    // silenced bells: a muffled grey mark
    for (const d of a.duds) {
      g.circle(d.x, d.y, SX.bellR).stroke({ width: 1.5, color: 0x838b99, alpha: 0.3 });
    }
    // mist
    for (const m of this.mist) {
      m.x += m.vx * dt;
      if (m.x > 650) m.x -= 1300;
      m.s.position.set(m.x, m.y + Math.sin(time * 0.3 + m.ph) * 20);
      m.s.alpha = low ? 0 : 0.07 + Math.sin(time * 0.4 + m.ph) * 0.025;
    }
    // bells in the soil (and flying to it)
    this.seen.clear();
    for (const z of sim.hazards) if (isBell(z.kind)) this.bellSprite(z.id, z.kind, z.x, z.y, z.x2, z.y2, z.t, z.warn, false);
    for (const d of a.duds) this.bellSprite(d.id, d.kind, d.x, d.y, d.x, d.y, Math.max(FLY, d.t), d.warn, true);
    for (const [id, s] of this.bells) {
      if (!this.seen.has(id)) {
        s.destroy();
        this.bells.delete(id);
      }
    }
    // the defeat: he sinks into his own grave
    if (a.defeat && !this.sink) this.startSink(a, low);
    if (this.sink) {
      const k = this.sink;
      k.t += dt;
      const q = Math.min(1, k.t / 2.4);
      const e = q * q;
      k.s.position.set(k.x + Math.sin(k.t * 30) * (1 - q) * 1.5, k.y + e * 150);
      k.g.alpha = 0.6 * (1 - q);
      k.g.position.set(k.x + 8, k.y - 75 + e * 150);
      if (q >= 1 && k.s.visible) {
        k.s.visible = false;
        k.g.visible = false;
      }
    }
  }

  private bellSprite(id: number, kind: number, x: number, y: number, x0: number, y0: number, t: number, warn: number, hush: boolean): void {
    this.seen.add(id);
    let s = this.bells.get(id);
    if (!s) {
      s = new Sprite();
      this.ctx.layers.ents.addChild(s);
      this.bells.set(id, s);
    }
    if (t < FLY) {
      const q = t / FLY;
      s.texture = this.tex('sexton_flybell');
      s.position.set(x0 + (x - x0) * q, y0 + (y - y0) * q - Math.sin(q * Math.PI) * 70);
      s.rotation = q * 9;
      s.scale.set(bellSize(kind) * 0.9);
      s.zIndex = y + 200;
      s.alpha = 1;
      return;
    }
    s.texture = this.tex(bellTex(kind, hush));
    const rem = warn - t;
    const shake = !hush && rem < 0.7 ? Math.sin(this.time * 46 + id) * 0.16 * (1 - rem / 0.7) : 0;
    s.rotation = shake;
    s.position.set(x, y);
    s.scale.set(1);
    s.zIndex = y;
    s.alpha = hush ? 0.85 : 1;
  }

  private startSink(a: SextonArena, low: boolean): void {
    const d = a.defeat!;
    const L = this.ctx.layers;
    const s = new Sprite(this.tex('sexton_fall'));
    s.position.set(d.x, d.y);
    s.scale.set(BOSS_SCALE * (this.boss?.scale.x ?? 1) < 0 ? -BOSS_SCALE : BOSS_SCALE, BOSS_SCALE);
    s.zIndex = d.y;
    const m = new Graphics();
    m.rect(d.x - 120, d.y - 260, 240, 262).fill({ color: 0xffffff });
    L.ents.addChild(m);
    s.mask = m;
    L.ents.addChild(s);
    const g = new Sprite(this.tex('glow'));
    g.anchor.set(0.5);
    g.tint = SCN.cold;
    g.blendMode = 'add';
    g.scale.set(1.6);
    L.add.addChild(g);
    this.sink = { s, m, g, x: d.x, y: d.y, t: 0 };
    // the soil opens under him
    const fx = this.ctx.fx;
    const hole = fx.tween(this.tex('sexton_grave'), d.x, d.y + 6, 3.2, 0xffffff, 1, 1, 1, 0, 1, 'ground');
    void hole;
    // every bell in the yard rings once for him (the sown ones, else one at each grave)
    const spots: [number, number][] = d.bells.length ? d.bells.map((b) => [b[0], b[1]]) : a.graves.slice(0, 8).map((g2) => [g2[0], g2[1] + 26]);
    spots.forEach(([x, y], i) => {
      this.after(0.25 + i * 0.12, () => {
        fx.tween(this.tex('sexton_bell_m'), x, y, 0.9, 0xffffff, 1, 1.15, 1, 0, 1, false);
        fx.tween(this.tex('ring'), x, y, 0.8, SCN.bell, 0.2, 1.3, 0.9, 0, 1);
        if (!low) fx.burst(x, y - 10, 8, SCN.coldHot, 120, 0.5, 1);
      });
    });
    this.ctx.renderer.shake(6, 0.8);
  }

  drawSpecial(e: Enemy, sim: Sim, a: SextonArena, dt: number, time: number): boolean {
    if (e.kind !== 'sexton') return false;
    const L = this.ctx.layers;
    if (!this.boss) {
      this.boss = new Sprite();
      L.ents.addChild(this.boss);
      this.bossGlow = new Sprite(this.tex('glow'));
      this.bossGlow.anchor.set(0.5);
      this.bossGlow.tint = SCN.cold;
      this.bossGlow.blendMode = 'add';
      L.add.addChild(this.bossGlow);
      this.lastX = e.x;
      this.lastY = e.y;
    }
    const s = this.boss;
    s.visible = true;
    const bt = a.bt;
    const moved = Math.hypot(e.x - this.lastX, e.y - this.lastY);
    this.lastX = e.x;
    this.lastY = e.y;
    let frame = 'stand';
    let lift = 0;
    let shake = 0;
    let glowA = 0.35;
    const st = e.state;
    if (a.bmode === 'intro') {
      // climbs out of the open grave: hands first, then the lantern, then the rest
      const q = Math.min(1, bt / (SX.intro * 0.8));
      frame = q < 0.55 ? 'dig_c' : q < 0.85 ? 'rise_a' : 'stand_b';
      lift = (1 - q) * 120;
      shake = (1 - q) * 1.5;
      glowA = 0.2 + q * 0.5;
      if (!this.bossMask) {
        this.bossMask = new Graphics();
        this.bossMask.rect(e.x - 120, e.y - 300, 240, 308).fill({ color: 0xffffff });
        L.ents.addChild(this.bossMask);
        s.mask = this.bossMask;
      }
    } else {
      if (this.bossMask) {
        s.mask = null;
        this.bossMask.destroy();
        this.bossMask = null;
      }
      if (st === ST.sow) {
        if (bt < SX.sowWind) frame = 'sow_a';
        else {
          const k = (bt - SX.sowWind) / SX.sowGap;
          frame = k < 5 && k % 1 < 0.55 ? 'sow_b' : 'sow_a';
        }
      } else if (st === ST.shovel) {
        frame = 'dig_a';
        for (const T of SX.shovelAt) {
          if (bt >= T - 0.32 && bt < T - 0.1) frame = 'dig_b';
          else if (bt >= T - 0.1 && bt < T + 0.22) frame = 'dig_c';
        }
      } else if (st === ST.toll) {
        frame = bt < SX.tollWind ? 'toll_a' : 'toll_b';
        if (bt < SX.tollWind) shake = (bt / SX.tollWind) * 1.2;
        glowA = bt < SX.tollWind ? 0.4 + bt : 1;
      } else if (st === ST.rise) {
        frame = bt < SX.riseWind ? 'rise_a' : 'rise_b';
        glowA = 0.7;
      } else if (moved > 0.05 * Math.max(dt * 60, 0.5)) {
        this.walkD += moved;
        frame = 'walk_' + 'abcd'[Math.floor(this.walkD / 14) % 4];
      } else frame = Math.floor(time * 0.8) % 2 ? 'stand_b' : 'stand';
    }
    const name = 'sexton_' + frame;
    s.texture = this.tex(e.flash > 0 && this.ctx.atlas.has(name + '_f') ? name + '_f' : name);
    const face = e.face >= 0 ? 1 : -1;
    s.scale.set(BOSS_SCALE * face, BOSS_SCALE);
    s.position.set(e.x + (shake ? Math.sin(time * 60) * shake : 0), e.y + lift);
    s.zIndex = e.y;
    const g = this.bossGlow!;
    g.position.set(e.x + face * 9, e.y + lift - 78);
    g.alpha = glowA * (0.85 + Math.sin(time * 5) * 0.15);
    g.scale.set(0.9 + glowA * 0.5);
    void a;
    return true;
  }

  endSpecial(): void {
    if (this.boss && this.a?.defeat) {
      this.boss.visible = false;
      if (this.bossGlow) this.bossGlow.visible = false;
    }
  }

  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    if (!isBell(z.kind)) return false;
    const a = this.a;
    const rem = Math.max(0, z.warn - z.t);
    const fuse0 = a?.fuse0.get(z.id) ?? z.warn;
    const f = Math.max(0, Math.min(1, rem / fuse0));
    const hot = rem < 1;
    const pulse = 0.75 + Math.sin(time * 18) * 0.25;
    // the bell's circle: faint until its last second
    g.circle(z.x, z.y, z.r).fill({ color: SCN.danger, alpha: hot ? 0.1 + 0.06 * pulse : 0.045 });
    g.circle(z.x, z.y, z.r).stroke({ width: hot ? 3.2 : 2, color: hot ? SCN.dangerHot : SCN.danger, alpha: hot ? 0.75 + 0.25 * pulse : 0.6 });
    if (hot) g.circle(z.x, z.y, Math.max(1, z.r * (1 - rem))).stroke({ width: 1.5, color: SCN.dangerHot, alpha: 0.5 });
    // the fuse ring round the bell itself: how much time is left
    const sz = bellSize(z.kind);
    const rr = 13 + sz * 8;
    const cy = z.y - 9 * sz;
    g.circle(z.x, cy, rr).stroke({ width: 6, color: 0x0a0c12, alpha: 0.65 });
    if (f > 0.002) arcPath(g, z.x, cy, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f).stroke({ width: 3.6, color: hot ? SCN.dangerHot : SCN.cold, alpha: 0.95 });
    // the spark at the burning end of the fuse
    const ea = -Math.PI / 2 + Math.PI * 2 * f;
    g.circle(z.x + Math.cos(ea) * rr, cy + Math.sin(ea) * rr, hot ? 3.4 : 2.4).fill({ color: 0xffffff, alpha: 0.9 });
    // the toll snaps every fuse: a white flash on each ring
    if (a && a.t - a.tollT < 0.4 && a.t >= a.tollT) {
      const q = (a.t - a.tollT) / 0.4;
      g.circle(z.x, cy, rr + q * 16).stroke({ width: 3 * (1 - q), color: 0xffffff, alpha: 1 - q });
    }
    void p;
    return true;
  }

  hazardObject(z: Hazard, p: number, time: number): { tex: string; x: number; y: number; scale: number; rot: number; alpha: number } | null {
    if (z.kind === HZ.shovel) {
      // a clod lobbed in a high arc
      const q = Math.min(1, p * 1.15);
      return { tex: 'sexton_clod', x: z.x2 + (z.x - z.x2) * q, y: z.y2 + (z.y - z.y2) * q - Math.sin(q * Math.PI) * 130, scale: 1.1 + Math.sin(q * Math.PI) * 0.4, rot: time * 8, alpha: q >= 1 ? 0 : 1 };
    }
    if (z.kind === HZ.mound) {
      return { tex: 'sexton_mound', x: z.x + Math.sin(time * 45 + z.id) * p * 2.2, y: z.y + 8, scale: 0.35 + p * 0.65, rot: 0, alpha: 0.35 + p * 0.65 };
    }
    return null;
  }

  event(ev: SimEvent, _sim: Sim, low: boolean, calm: boolean): boolean {
    const fx = this.ctx.fx;
    const R = this.ctx.renderer;
    if (ev.t === 'hazardHit') {
      if (ev.kind < 300 || ev.kind >= 400) return false;
      if (isBell(ev.kind)) {
        fx.tween(this.tex('ring'), ev.x, ev.y, 0.45, SCN.bell, 0.2, ev.r / 57, 1, 0, 1);
        fx.tween(this.tex('ring'), ev.x, ev.y, 0.6, SCN.coldHot, 0.1, (ev.r * 1.1) / 57, 0.8, 0, 1);
        fx.tween(this.tex('glow'), ev.x, ev.y, 0.35, SCN.cold, ev.r / 50, ev.r / 25, 0.45, 0, 1, 'ground');
        fx.tween(this.tex(bellTex(ev.kind, false)), ev.x, ev.y, 0.5, 0xffffff, 1, 1.2, 1, 0, 1, false);
        if (!low) fx.burst(ev.x, ev.y - 10, 10, SCN.coldHot, ev.r * 2, 0.4, 1.1);
        R.shake(3, 0.15);
      } else if (ev.kind === HZ.shovel) {
        for (let k = 0; k < (low ? 6 : 14); k++) {
          const an = Math.random() * Math.PI * 2;
          const sp = 60 + Math.random() * 120;
          fx.part(this.tex('sexton_clod'), ev.x, ev.y - 6, Math.cos(an) * sp, Math.sin(an) * sp * 0.5 - 140, 0.6, 0xffffff, 0.5 + Math.random() * 0.4, 0.3, 1.5, 420, false, false, 6);
        }
        fx.tween(this.tex('glow'), ev.x, ev.y, 0.5, SCN.dirt, ev.r / 40, ev.r / 22, 0.6, 0, 1, false);
        R.shake(3, 0.15);
      } else if (ev.kind === HZ.mound) {
        fx.tween(this.tex('sexton_mound_b'), ev.x, ev.y + 8, 0.9, 0xffffff, 0.95, 1.05, 1, 0, 1, false);
        for (let k = 0; k < (low ? 5 : 12); k++) {
          const an = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
          const sp = 120 + Math.random() * 140;
          fx.part(this.tex('sexton_clod'), ev.x, ev.y - 8, Math.cos(an) * sp, Math.sin(an) * sp, 0.7, 0xffffff, 0.6, 0.3, 1.2, 500, false, false, 6);
        }
        R.shake(4, 0.18);
      }
      return true;
    }
    if (ev.t === 'bossDown') return true;
    if (ev.t !== 'm' || ev.s !== 'sexton') return false;
    switch (ev.k) {
      case 'sx_sow': {
        const x = ev.x;
        const y = ev.y;
        this.after(FLY, () => {
          fx.tween(this.tex('glow'), x, y, 0.35, SCN.dirt, 0.5, 1.2, 0.7, 0, 0.5, false);
          if (!low) for (let k = 0; k < 5; k++) fx.part(this.tex('sexton_clod'), x, y, (Math.random() - 0.5) * 120, -60 - Math.random() * 60, 0.4, 0xffffff, 0.4, 0.2, 1, 380, false, false, 5);
        });
        break;
      }
      case 'sx_toll': {
        for (let k = 0; k < 3; k++) {
          this.after(k * 0.12, () => fx.tween(this.tex('ring'), ev.x, ev.y - 80, 0.7, SCN.coldHot, 0.3, 6 - k, 0.9, 0, 0.75));
        }
        if (!calm) fx.screenFlash(0.18, SCN.cold, ev.x, ev.y);
        R.shake(4, 0.3);
        break;
      }
      case 'sx_tollwind':
        fx.tween(this.tex('glow'), ev.x + 16, ev.y - 84, SX.tollWind, SCN.cold, 0.4, 1.4, 0.2, 0.8, 1);
        break;
      case 'sx_dud':
        fx.tween(this.tex('glow'), ev.x, ev.y - 6, 0.5, 0x838b99, 0.6, 1.4, 0.5, 0, 0.6, false);
        break;
      case 'sx_hush':
        fx.tween(this.tex('glow'), ev.x, ev.y - 10, 0.4, SCN.warm, 0.4, 1, 0.8, 0, 1);
        break;
      case 'sx_postlit':
        fx.tween(this.tex('ring'), ev.x, ev.y, 0.6, SCN.warm, 0.3, SX.hushR / 57, 1, 0, 0.6);
        fx.tween(this.tex('glow'), ev.x, ev.y - 80, 0.6, SCN.warm, 1, 3.5, 1, 0, 1);
        if (!low) fx.burst(ev.x, ev.y - 80, 14, SCN.warm, 160, 0.6, 1.2);
        break;
      case 'sx_postout':
        fx.tween(this.tex('glow'), ev.x, ev.y - 90, 1.2, 0x5e6677, 0.6, 1.6, 0.5, 0, 1.6, false);
        break;
      case 'sx_risewind':
        fx.tween(this.tex('glow'), ev.x, ev.y, 0.5, SCN.dirt, 0.8, 2, 0.6, 0, 0.5, false);
        break;
      case 'sx_wake':
        for (const st of this.stones) if (!low) fx.burst(st.x, st.y, 4, SCN.dirt, 80, 0.5, 1.2, 300);
        if (!calm) fx.screenFlash(0.12, SCN.cold, ev.x, ev.y);
        R.shake(5, 0.6);
        break;
      case 'sx_enter':
        fx.tween(this.tex('glow'), ev.x, ev.y, 1.2, SCN.cold, 1, 3, 0.6, 0, 0.6);
        for (let k = 0; k < (low ? 6 : 16); k++) {
          const an = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
          fx.part(this.tex('sexton_clod'), ev.x, ev.y, Math.cos(an) * 140, Math.sin(an) * 160, 0.8, 0xffffff, 0.6, 0.3, 1, 420, false, false, 5);
        }
        R.shake(5, 0.5);
        break;
      default:
        break;
    }
    return true;
  }

  focus(_sim: Sim): [number, number] | null {
    const d = this.a?.defeat;
    if (d && this.sink && this.sink.t < 2.2) return [d.x, d.y - 40];
    return null;
  }

  destroy(): void {
    for (const s of this.bells.values()) s.destroy();
    this.bells.clear();
    this.boss?.destroy();
    this.bossGlow?.destroy();
    this.bossMask?.destroy();
    if (this.sink) {
      this.sink.s.destroy();
      this.sink.m.destroy();
      this.sink.g.destroy();
    }
    for (const p of this.posts) p.glow.destroy();
    for (const m of this.mist) m.s.destroy();
    this.decor.destroy({ children: true });
    this.decals.destroy({ children: true });
    this.marks.destroy();
    this.ctx.layers.rim.clear();
    this.timers.length = 0;
  }
}

export const SEXTON_VIEW: LevelViewDef<SextonArena> = {
  background: 0x0c0e13,
  sprites: sextonSprites,
  groundTile: sextonGround,
  vignette: sextonVignette,
  danger: { fill: SCN.danger, hot: SCN.dangerHot },
  heroLight: { tint: 0xffc46a, scale: 1.4, alpha: 0.16 },
  create(ctx: ViewCtx): LevelView<SextonArena> {
    return new SextonView(ctx);
  },
};

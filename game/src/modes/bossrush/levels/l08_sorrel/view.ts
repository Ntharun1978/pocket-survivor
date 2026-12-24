/**
 * The Overgrown Conservatory as it is drawn.
 *
 * What the player must read at a glance, and how it is kept apart:
 *   safe floor    pale moonlit tile, nothing on it
 *   about to grow crimson ground with shoots pushing up through split tiles
 *   standing      a black thicket with a red edge (the edge is the true one)
 *   a bloom       an ivory rose, the only pale thing on the thorn
 *   what it wins  an amber ring of the burn's true size; the thorn inside it
 *                 glows like coals
 */
import { Graphics, Sprite } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, EnemyArt, ViewCtx } from '../../../types';
import { arcPath } from '../../arc';
import type { LevelView, LevelViewDef } from '../../contract';
import { sorrelGround, sorrelSprites, sorrelVignette } from './art';
import { HZ, SR } from './data';
import { House } from './house';
import { FEET, SorrelRig } from './rig';
import { BLOOM_KIND, BOSS_KIND, type SorrelArena } from './sim';
import { C_DANGER, C_EMBER, C_HOT, ThornField } from './thorn';

const C_DARK = 0x2a0713;
const C_POLLEN = 0xe9ff6a;
const C_POLLEN_HOT = 0xffffff;
const C_LIME = 0xd9ff7a;
const TAU = Math.PI * 2;

interface Streak {
  x: number;
  y: number;
  x2: number;
  y2: number;
  w: number;
  t: number;
  dur: number;
  kind: number;
}

interface Lob {
  s: Sprite;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
}

const clamp01 = (u: number): number => (u < 0 ? 0 : u > 1 ? 1 : u);

class SorrelView implements LevelView<SorrelArena> {
  enemyArt: Record<string, EnemyArt> = {
    [BOSS_KIND]: { frames: ['sorrel_head_calm'], fps: 1, bob: 0 },
    [BLOOM_KIND]: { frames: ['sorrel_bloom_0', 'sorrel_bloom_1', 'sorrel_bloom_2'], fps: 5, bob: 0.03 },
  };
  private house: House;
  private thorn: ThornField;
  private rig: SorrelRig;
  private bed: Sprite;
  private bedLip: Sprite;
  private cage: Sprite;
  private spokes: Sprite[] = [];
  private ringG = new Graphics();
  private fxG = new Graphics();
  private pointG = new Graphics();
  private blooms: Enemy[] = [];
  private bloomViews = new Map<number, Sprite>();
  private freeBlooms: Sprite[] = [];
  private streaks: Streak[] = [];
  private lobs: Lob[] = [];
  private relic: Sprite;
  private relicGlow: Sprite;
  private bedX = 0;
  private bedY = 0;
  private bedSet = false;
  private torn = false;
  /** Seconds since she fell (-1 = she stands). */
  private deadT = -1;
  private deadX = 0;
  private deadY = 0;
  private drawn = false;
  private moteT = 0;
  private low = false;
  private arena: SorrelArena | null = null;

  constructor(private ctx: ViewCtx) {
    const L = ctx.layers;
    const at = ctx.atlas;
    const mk = (tex: string): Sprite => {
      const s = new Sprite(at.get(tex));
      s.anchor.copyFrom(at.get(tex).defaultAnchor ?? { x: 0.5, y: 0.5 });
      s.visible = false;
      return s;
    };
    this.house = new House(ctx);
    this.bed = L.decals.addChild(mk('sorrel_bed'));
    this.thorn = new ThornField(ctx);
    L.groundFx.addChild(this.ringG);
    for (let i = 0; i < 4; i++) this.spokes.push(L.ents.addChild(mk('sorrel_spoke')));
    this.rig = new SorrelRig(ctx);
    this.bedLip = L.ents.addChild(mk('sorrel_bed_front'));
    this.relicGlow = L.groundFx.addChild(mk('glow'));
    this.relicGlow.blendMode = 'add';
    this.relicGlow.tint = 0xdff6ff;
    this.relic = L.ents.addChild(mk('sorrel_bloom_bud'));
    L.add.addChild(this.fxG);
    this.cage = L.top.addChild(mk('sorrel_cage'));
    L.top.addChild(this.pointG);
  }

  reset(_sim: Sim): void {
    this.thorn.reset();
    this.rig.clean();
    this.rig.reset();
    for (const s of this.bloomViews.values()) this.dropBloom(s);
    this.bloomViews.clear();
    this.blooms.length = 0;
    this.streaks.length = 0;
    for (const l of this.lobs) l.s.destroy();
    this.lobs.length = 0;
    this.deadT = -1;
    this.torn = this.bedSet = false;
    this.cage.visible = this.relic.visible = this.relicGlow.visible = this.bed.visible = this.bedLip.visible = false;
    for (const s of this.spokes) s.visible = false;
    for (const g of [this.ringG, this.fxG, this.pointG]) g.clear();
  }

  private dropBloom(s: Sprite): void {
    s.visible = false;
    this.freeBlooms.push(s);
  }

  // --------------------------------------------------------------- frame

  update(sim: Sim, a: SorrelArena, dt: number, cull: Cull, low: boolean, time: number): void {
    this.low = low;
    this.arena = a;
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    this.house.update(time);
    const bs = this.blooms;
    bs.length = 0;
    for (const e of sim.enemies) if (!e.dead && e.kind === BLOOM_KIND) bs.push(e);

    // the bed stays where the fight began
    const boss = sim.boss;
    if (!this.bedSet && boss && boss.kind === BOSS_KIND) {
      this.bedSet = true;
      this.bedX = boss.x;
      this.bedY = boss.y + FEET;
      this.bed.position.set(this.bedX, this.bedY);
      this.bedLip.position.set(this.bedX, this.bedY);
      this.bedLip.zIndex = this.bedY + 1;
      this.bed.texture = at.get('sorrel_bed');
      this.bed.anchor.copyFrom(at.get('sorrel_bed').defaultAnchor!);
      this.bed.visible = true;
      this.bedLip.visible = !this.torn;
    }

    // after her fall the engine no longer runs the arena: the garden withers here, rim first
    let wither = Infinity;
    if (this.deadT >= 0) {
      this.deadT += dt;
      wither = SR.arenaR * clamp01(1 - (this.deadT - 0.35) / 1.5);
      this.rig.die(this.deadX, this.deadY, this.deadT, dt, time, low);
      this.epilogue(dt, time);
    }
    this.thorn.update(a, bs, dt, time, low, wither);
    this.drawRings(bs, time);
    this.drawPointers(bs, sim, cull, time);
    this.drawWheel(a, time);
    this.drawStreaks(dt);
    this.drawLobs(dt);

    // roots round his feet for as long as they hold him
    const held = a.rootT > 0 && this.deadT < 0;
    this.cage.visible = held;
    if (held) {
      const u = 1 - a.rootT / SR.rootT;
      const k = Math.min(1, u * 9);
      this.cage.position.set(sim.hero.x + Math.sin(time * 40) * 0.8, sim.hero.y + 8);
      this.cage.scale.set(1.5 - 0.5 * k, (0.3 + 0.7 * k) * (u > 0.85 ? 1 - (u - 0.85) * 4 : 1));
      this.cage.alpha = u > 0.85 ? 1 - (u - 0.85) / 0.15 : 1;
    }

    // motes in the moonlight
    this.moteT -= dt;
    if (this.moteT <= 0) {
      this.moteT = low ? 0.5 : 0.16;
      fx.part(at.get('dot'), cull.camX + (Math.random() - 0.5) * cull.hw * 1.8, cull.camY + (Math.random() - 0.6) * 760, 8 + Math.random() * 10, 10 + Math.random() * 12, 3, 0xdff6e8, 0.35, 0.2, 0, 0, false);
    }
  }

  /** The size of the burn each bloom would give, and how much of it is left to cut. */
  private drawRings(bs: Enemy[], time: number): void {
    const g = this.ringG;
    g.clear();
    if (this.deadT >= 0) return;
    for (const b of bs) {
      const open = clamp01(b.age / 0.7);
      const r = SR.burnR * (0.3 + 0.7 * open * (2 - open));
      const n = 24;
      const hp = Math.max(0, b.hp / b.maxHp);
      const spin = time * 0.12;
      for (const [w, col, al] of [
        [7, 0x3a1606, 0.5],
        [3.6, C_EMBER, 1],
      ]) {
        for (let i = 0; i < n; i++) {
          if (i / n >= hp) continue;
          const a0 = spin + (i / n) * TAU;
          g.moveTo(b.x + Math.cos(a0) * r, b.y + Math.sin(a0) * r).arc(b.x, b.y, r, a0, a0 + (TAU / n) * 0.6);
        }
        g.stroke({ width: w, color: col, alpha: al * open });
      }
      // light under the flower, so it lifts off the black
      g.circle(b.x, b.y, 30 + Math.sin(time * 5 + b.id) * 3).fill({ color: C_EMBER, alpha: 0.3 * open });
    }
  }

  /** A small ivory pointer at the screen's edge for a bloom out of sight. */
  private drawPointers(bs: Enemy[], sim: Sim, cull: Cull, time: number): void {
    const g = this.pointG;
    g.clear();
    if (this.deadT >= 0) return;
    const x0 = cull.camX - cull.hw + 70 + 20;
    const x1 = cull.camX + cull.hw - 70 - 20;
    const y0 = cull.camY - cull.top + 110 + 130;
    const y1 = cull.camY + cull.bot - 70 - 28;
    for (const b of bs) {
      // (the cull box is 70 wider than the screen) nothing over a flower he can see
      if (Math.abs(b.x - cull.camX) < cull.hw - 78 && b.y > y0 - 60 && b.y < y1 + 20) continue;
      const x = Math.max(x0, Math.min(x1, b.x));
      const y = Math.max(y0, Math.min(y1, b.y));
      const a = Math.atan2(b.y - sim.hero.y, b.x - sim.hero.x);
      const p = 1 + Math.sin(time * 6) * 0.1;
      const T = (d: number, q: number): [number, number] => [x + Math.cos(a + q) * d * p, y + Math.sin(a + q) * d * p];
      g.poly([...T(17, 0), ...T(11, 0.9), ...T(11, -0.9)]).fill({ color: C_EMBER }).stroke({ width: 2, color: C_DARK });
      g.circle(x, y, 9 * p).fill({ color: 0xfff6e6 }).stroke({ width: 2, color: C_DARK });
      g.circle(x, y, 3.4).fill({ color: C_EMBER });
    }
  }

  /** The wheel's four canes lie where the marks have just landed. */
  private drawWheel(a: SorrelArena, time: number): void {
    const w = a.wheel;
    const on = w.on && a.att === 'wheel' && this.deadT < 0; // (a phase change can cut the wheel short)
    for (let k = 0; k < 4; k++) {
      const s = this.spokes[k];
      s.visible = on && w.t > SR.wheelWarn - 0.06;
      if (!s.visible) continue;
      const turn = Math.max(0, Math.min(SR.wheelDur, w.t) - SR.wheelWarn);
      const grow = clamp01((w.t - SR.wheelWarn + 0.06) / 0.16);
      const fold = clamp01((w.t - SR.wheelDur + 0.05) / 0.25);
      s.position.set(w.cx, w.cy);
      s.rotation = w.a0 + w.dir * SR.wheelW * turn + (k * Math.PI) / 2;
      s.scale.set((SR.wheelLen / 300) * grow * (1 - fold), 1 + Math.sin(time * 9 + k) * 0.05);
      // canes toward the camera pass in front of her gown, the others behind
      s.zIndex = w.cy + (Math.sin(s.rotation) > 0 ? FEET + 2 : -60);
    }
  }

  private drawStreaks(dt: number): void {
    const g = this.fxG;
    g.clear();
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.t += dt;
      const u = s.t / s.dur;
      if (u >= 1) {
        this.streaks.splice(i, 1);
        continue;
      }
      const f = 1 - u;
      if (s.kind === HZ.pollen) {
        // the gust: soft bars of light tearing down the lane
        const dx = s.x2 - s.x;
        const dy = s.y2 - s.y;
        const l = Math.hypot(dx, dy) || 1;
        const nx = -dy / l;
        const ny = dx / l;
        for (let k = 0; k < 7; k++) {
          const off = ((k - 3) / 3) * s.w * 0.85;
          const h = Math.min(1, u * 1.8 + ((k * 5) % 7) * 0.04);
          const q = Math.max(0, h - 0.32);
          g.moveTo(s.x + dx * q + nx * off, s.y + dy * q + ny * off).lineTo(s.x + dx * h + nx * off, s.y + dy * h + ny * off);
        }
        g.stroke({ width: 9, color: C_POLLEN, alpha: 0.5 * f, cap: 'round' });
      } else {
        const q = Math.min(1, u * 1.6);
        g.moveTo(s.x + (s.x2 - s.x) * q * 0.7, s.y + (s.y2 - s.y) * q * 0.7).lineTo(s.x + (s.x2 - s.x) * Math.min(1, q + 0.35), s.y + (s.y2 - s.y) * Math.min(1, q + 0.35));
        g.stroke({ width: s.w * 1.5 * f, color: 0xff5a78, alpha: 0.8 * f, cap: 'round' });
      }
    }
  }

  private drawLobs(dt: number): void {
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const l = this.lobs[i];
      l.t += dt / 0.5;
      const u = Math.min(1, l.t);
      l.s.position.set(l.x0 + (l.x1 - l.x0) * u, l.y0 + (l.y1 - l.y0) * u - Math.sin(u * Math.PI) * 130);
      l.s.rotation += dt * 12;
      if (!this.low && Math.random() < 0.5) this.ctx.fx.part(this.ctx.atlas.get('dot'), l.s.x, l.s.y, 0, 10, 0.35, C_LIME, 1, 0.2, 0, 0);
      if (u >= 1) {
        l.s.destroy();
        this.lobs.splice(i, 1);
      }
    }
  }

  /** One bud of hers is left on the bare floor, in the moonlight. */
  private epilogue(dt: number, time: number): void {
    const t = this.deadT;
    const on = t > 1.5;
    this.relic.visible = this.relicGlow.visible = on;
    if (!on) return;
    const u = clamp01((t - 1.5) / 0.7);
    const k = u * u * (3 - 2 * u);
    const y = this.deadY + FEET;
    this.relic.position.set(this.deadX, y);
    this.relic.zIndex = y;
    this.relic.scale.set(1.6 * k, 1.6 * k * (1 + Math.sin(time * 2) * 0.02));
    this.relicGlow.position.set(this.deadX, y);
    this.relicGlow.scale.set(5 * k, 2.6 * k);
    this.relicGlow.alpha = 0.55 * k;
    if (Math.random() < dt * (this.low ? 2 : 7)) this.ctx.fx.part(this.ctx.atlas.get('sorrel_ivory'), this.deadX + (Math.random() - 0.5) * 120, y - 120 - Math.random() * 60, 10, 30, 2.2, 0xffffff, 0.9, 0.7, 0.4, 8, false, false, 2);
  }

  // ---------------------------------------------------------- characters

  drawSpecial(e: Enemy, sim: Sim, a: SorrelArena, dt: number, time: number): boolean {
    if (e.kind === BLOOM_KIND) {
      this.drawBloom(e, time);
      return true;
    }
    if (e.kind !== BOSS_KIND) return false;
    if (this.deadT >= 0) return true;
    this.drawn = true;
    this.rig.draw(e, a, sim.hero.x, sim.hero.y, dt, time, this.low);
    // the entrance: the soil glows, then heaves
    if (a.intro < SR.intro && !this.low && Math.random() < dt * (a.intro < 0.9 ? 16 : a.intro < 1.9 ? 40 : 0)) {
      const an = Math.random() * TAU;
      this.ctx.fx.part(this.ctx.atlas.get('dot'), e.x + Math.cos(an) * 46, e.y + FEET + Math.sin(an) * 18, Math.cos(an) * 60, -70 - Math.random() * 70, 0.6, a.intro < 0.9 ? C_LIME : 0x3d2c2a, 1.4, 0.6, 1, a.intro < 0.9 ? 0 : 420, false, a.intro < 0.9);
    }
    return true;
  }

  private drawBloom(e: Enemy, time: number): void {
    let s = this.bloomViews.get(e.id);
    if (!s) {
      s = this.freeBlooms.pop() ?? this.ctx.layers.ents.addChild(new Sprite());
      s.visible = true;
      this.bloomViews.set(e.id, s);
    }
    const bud = e.state === 0;
    const tex = (bud ? 'sorrel_bloom_bud' : e.u > 0 ? 'sorrel_bloom_spit' : 'sorrel_bloom_' + (Math.floor(time * 4 + e.id) % 3)) + (e.flash > 0 ? '_f' : '');
    const t = this.ctx.atlas.get(tex);
    if (s.texture !== t) {
      s.texture = t;
      s.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
    }
    let k = 1.12 + Math.sin(time * 3 + e.id) * 0.03;
    let sy = 1;
    if (bud) k = 0.25 + 0.87 * clamp01(e.t / SR.bloomOpen);
    else if (e.t < SR.bloomOpen + 0.3) k *= 1 + 0.3 * Math.sin(((e.t - SR.bloomOpen) / 0.3) * Math.PI);
    // it draws in before it spits, and holds its breath while it waits for a fair moment (state 2)
    else if (e.state === 2) sy = 0.82;
    else if (e.t2 < 0.35) sy = 1 - 0.18 * (1 - e.t2 / 0.35);
    else if (e.u > 0) sy = 1 + 0.2 * Math.sin((e.u / 0.5) * Math.PI);
    s.position.set(e.x, e.y + 14);
    s.zIndex = e.y + 14;
    s.scale.set(k * (2 - sy), k * sy);
    s.tint = e.freezeT > 0 ? 0xa8dcff : 0xffffff;
  }

  endSpecial(): void {
    if (!this.drawn && this.deadT < 0) this.rig.hide();
    this.drawn = false;
    for (const [id, s] of this.bloomViews) {
      let on = false;
      for (const b of this.blooms) if (b.id === id) on = true;
      if (!on) {
        this.dropBloom(s);
        this.bloomViews.delete(id);
      }
    }
  }

  // --------------------------------------------------------------- marks

  /** A lane: dark backing so the rim holds on pale tile and black thorn alike. */
  private lane(g: Graphics, z: Hazard, p: number, time: number, fill: number, hot: number, body: number): [number, number, number] {
    const dx = z.x2 - z.x;
    const dy = z.y2 - z.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy * z.r;
    const ny = ux * z.r;
    const late = p > 0.7;
    const pulse = 0.75 + Math.sin(time * 16) * 0.25;
    const quad = (f: number): number[] => [z.x + nx, z.y + ny, z.x + dx * f + nx, z.y + dy * f + ny, z.x + dx * f - nx, z.y + dy * f - ny, z.x - nx, z.y - ny];
    g.poly(quad(1)).fill({ color: fill, alpha: body });
    g.poly(quad(p)).fill({ color: fill, alpha: body * 0.8 + (late ? 0.12 * pulse : 0) });
    g.poly(quad(1)).stroke({ width: late ? 6.5 : 5.5, color: C_DARK, alpha: 0.55 });
    g.poly(quad(1)).stroke({ width: late ? 3.4 : 2.4, color: late ? hot : fill, alpha: 0.8 + 0.2 * pulse });
    return [ux, uy, len];
  }

  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    const late = p > 0.7;
    const pulse = 0.75 + Math.sin(time * 16) * 0.25;
    switch (z.kind) {
      case HZ.creep: {
        // two runners race in from the rim, plaiting as they come
        const [ux, uy, len] = this.lane(g, z, p, time, C_DANGER, C_HOT, 0.16);
        const head = len * Math.min(1, p * 1.05);
        for (const s of [-1, 1]) {
          for (const [w, col] of [
            [8, 0x170c16],
            [4.4, 0x8a2140],
          ]) {
            g.moveTo(z.x, z.y);
            for (let d = 8; d <= head; d += 8) {
              const o = Math.sin(d * 0.055 + time * 2) * 15 * s;
              g.lineTo(z.x + ux * d - uy * o, z.y + uy * d + ux * o);
            }
            g.stroke({ width: w, color: col, alpha: 1, cap: 'round', join: 'round' });
          }
          for (let d = 20; d < head; d += 26) {
            const o = Math.sin(d * 0.055 + time * 2) * 15 * s;
            const x = z.x + ux * d - uy * o;
            const y = z.y + uy * d + ux * o;
            g.moveTo(x, y).lineTo(x + (ux * 5 - uy * 11 * s), y + (uy * 5 + ux * 11 * s));
          }
          g.stroke({ width: 3, color: 0xf0c3b0, alpha: 0.95, cap: 'round' });
        }
        g.circle(z.x + ux * head, z.y + uy * head, 8 + pulse * 3).fill({ color: C_HOT, alpha: 0.85 });
        return true;
      }
      case HZ.drag: {
        // her road, as wide as she is: each length stays until she has passed it, and burns white just before
        const D = this.arena?.drag;
        const dx = z.x2 - z.x;
        const dy = z.y2 - z.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const nx = -uy * z.r;
        const ny = ux * z.r;
        const at0 = Math.atan2(ny, nx);
        const first = !!D && Math.hypot(D.x0 - z.x, D.y0 - z.y) < 1;
        const last = !!D && Math.hypot(D.x1 - z.x2, D.y1 - z.y2) < 1;
        const fill = 0.32 + (late ? 0.16 * pulse : 0.1 * p);
        g.poly([z.x + nx, z.y + ny, z.x2 + nx, z.y2 + ny, z.x2 - nx, z.y2 - ny, z.x - nx, z.y - ny]).fill({ color: C_DANGER, alpha: fill });
        if (first) arcPath(g, z.x, z.y, z.r, at0, at0 + Math.PI).fill({ color: C_DANGER, alpha: fill });
        if (last) arcPath(g, z.x2, z.y2, z.r, at0 - Math.PI, at0).fill({ color: C_DANGER, alpha: fill });
        for (const [w, col, al] of [
          [late ? 6.5 : 5.5, C_DARK, 0.55],
          [late ? 3.6 : 2.6, late ? C_HOT : C_DANGER, 1],
        ]) {
          g.moveTo(z.x + nx, z.y + ny).lineTo(z.x2 + nx, z.y2 + ny);
          g.moveTo(z.x - nx, z.y - ny).lineTo(z.x2 - nx, z.y2 - ny);
          if (first) arcPath(g, z.x, z.y, z.r, at0, at0 + Math.PI);
          if (last) arcPath(g, z.x2, z.y2, z.r, at0 - Math.PI, at0);
          g.stroke({ width: w, color: col, alpha: al });
        }
        const x = z.x + dx * 0.5;
        const y = z.y + dy * 0.5;
        const w = z.r * 0.55;
        g.moveTo(x - ux * 10 - uy * w, y - uy * 10 + ux * w)
          .lineTo(x + ux * 9, y + uy * 9)
          .lineTo(x - ux * 10 + uy * w, y - uy * 10 - ux * w)
          .stroke({ width: 5, color: C_HOT, alpha: 0.85, cap: 'round', join: 'round' });
        return true;
      }
      case HZ.seed: {
        const [ux, uy, len] = this.lane(g, z, p, time, C_DANGER, C_HOT, 0.26);
        for (let d = 34 + ((time * 210) % 44); d < len - 8; d += 44) {
          const x = z.x + ux * d;
          const y = z.y + uy * d;
          g.moveTo(x - ux * 7 - uy * 4, y - uy * 7 + ux * 4)
            .lineTo(x + ux * 8, y + uy * 8)
            .lineTo(x - ux * 7 + uy * 4, y - uy * 7 - ux * 4)
            .closePath();
        }
        g.fill({ color: C_HOT, alpha: 0.95 });
        return true;
      }
      case HZ.pollen: {
        // yellow-green and streaming: it does not hurt, it carries you
        const [ux, uy, len] = this.lane(g, z, p, time, C_POLLEN, C_POLLEN_HOT, 0.15);
        for (let k = 0; k < 3; k++) {
          const o = (k - 1) * z.r * 0.58;
          for (let d = 40 + ((time * (150 + 260 * p) + k * 37) % 92); d < len - 8; d += 92) {
            const x = z.x + ux * d - uy * o;
            const y = z.y + uy * d + ux * o;
            g.moveTo(x - ux * 26, y - uy * 26).lineTo(x + ux * 8, y + uy * 8);
            g.moveTo(x - ux * 3 - uy * 10, y - uy * 3 + ux * 10)
              .lineTo(x + ux * 9, y + uy * 9)
              .lineTo(x - ux * 3 + uy * 10, y - uy * 3 - ux * 10);
          }
        }
        g.stroke({ width: 4.4, color: 0x4c5a12, alpha: 0.85, cap: 'round', join: 'round' });
        return true;
      }
      case HZ.snare: {
        // roots close from the rim of the circle to its heart
        g.circle(z.x, z.y, z.r).fill({ color: C_DANGER, alpha: 0.18 + (late ? 0.12 * pulse : 0) });
        g.circle(z.x, z.y, z.r).stroke({ width: 7, color: C_DARK, alpha: 0.6 });
        g.circle(z.x, z.y, z.r).stroke({ width: late ? 4 : 3, color: late ? C_HOT : C_DANGER, alpha: 1 });
        const n = 9;
        for (const [w, col] of [
          [8, 0x170c16],
          [4, 0x9a2446],
        ]) {
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + z.id;
            const reach = z.r * (1 - 0.72 * p);
            const b = a + 0.75 * p;
            const c = a + 0.25;
            g.moveTo(z.x + Math.cos(a) * z.r, z.y + Math.sin(a) * z.r).quadraticCurveTo(
              z.x + Math.cos(c) * (z.r + reach) * 0.55,
              z.y + Math.sin(c) * (z.r + reach) * 0.55,
              z.x + Math.cos(b) * reach,
              z.y + Math.sin(b) * reach,
            );
          }
          g.stroke({ width: w, color: col, alpha: 1, cap: 'round' });
        }
        return true;
      }
      case HZ.wheel: {
        // three or four of these lie side by side ahead of every cane; each darkens as the cane nears,
        // so together they are one wedge that says which way it turns
        const dx = z.x2 - z.x;
        const dy = z.y2 - z.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * z.r;
        const ny = (dx / len) * z.r;
        // (her own body hides the first stretch; drawing over it would only hide her)
        const x = z.x + (dx / len) * 34;
        const y = z.y + (dy / len) * 34;
        const q = [x + nx, y + ny, z.x2 + nx, z.y2 + ny, z.x2 - nx, z.y2 - ny, x - nx, y - ny];
        g.poly(q).fill({ color: C_DANGER, alpha: 0.1 + 0.34 * p * p });
        g.moveTo(z.x2 + nx, z.y2 + ny).lineTo(z.x2 - nx, z.y2 - ny).stroke({ width: 4, color: late ? C_HOT : C_DANGER, alpha: 0.9 });
        if (late) g.poly(q).stroke({ width: 2, color: C_HOT, alpha: 0.6 * pulse });
        else g.moveTo(x, y).lineTo(z.x2, z.y2).stroke({ width: 2, color: C_DANGER, alpha: 0.75 });
        return true;
      }
      case HZ.overgrow: {
        const r0 = z.r - z.ringW / 2;
        const r1 = z.r + z.ringW / 2;
        g.circle(z.x, z.y, z.r).stroke({ width: z.ringW, color: C_DANGER, alpha: 0.05 + 0.03 * pulse });
        // it comes in from the glass
        const w = z.ringW * p;
        if (w > 2) g.circle(z.x, z.y, r1 - w / 2).stroke({ width: w, color: C_DANGER, alpha: 0.16 });
        g.circle(z.x, z.y, r0).stroke({ width: 8, color: C_DARK, alpha: 0.6 });
        g.circle(z.x, z.y, r0).stroke({ width: late ? 5 : 3.6, color: late ? C_HOT : C_DANGER, alpha: 1 });
        // a row of thorns grows along its inner edge, on the side that will be lost
        const n = 60;
        for (let i = 0; i < n; i++) {
          const a = ((i + 0.5) / n) * TAU;
          const h = 7 + 17 * p + Math.sin(time * 12 + i) * 1.5;
          const da = 0.026;
          g.poly([
            z.x + Math.cos(a - da) * (r0 + 3), z.y + Math.sin(a - da) * (r0 + 3),
            z.x + Math.cos(a + 0.012) * (r0 + 3 + h), z.y + Math.sin(a + 0.012) * (r0 + 3 + h),
            z.x + Math.cos(a + da) * (r0 + 3), z.y + Math.sin(a + da) * (r0 + 3),
          ]);
        }
        g.fill({ color: late ? C_HOT : 0xff7c95, alpha: 0.9 });
        return true;
      }
      default:
        return false;
    }
  }

  // -------------------------------------------------------------- events

  event(ev: SimEvent, sim: Sim, low: boolean, calm: boolean): boolean {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const R = this.ctx.renderer;
    if (ev.t === 'bossPhase') {
      R.shake(9, 0.5);
      if (!calm) fx.screenFlash(0.22, 0xff7c95, sim.boss?.x ?? 0, sim.boss?.y ?? 0);
      return true;
    }
    if (ev.t === 'bossDown') {
      // her own end instead of the shared one: a bloom of petals, no white-out
      R.shake(12, 0.7);
      if (!calm) fx.screenFlash(0.35, 0xffd0c0, ev.x, ev.y - 90);
      fx.tween(at.get('ring'), ev.x, ev.y - 60, 0.7, 0xff7c95, 0.3, 5, 0.9, 0, 1);
      for (let i = 0; i < (low ? 14 : 46); i++) {
        const a = Math.random() * TAU;
        const sp = 90 + Math.random() * 330;
        fx.part(at.get(i % 5 ? 'sorrel_petal' : 'sorrel_leaf'), ev.x, ev.y - 110, Math.cos(a) * sp, Math.sin(a) * sp - 60, 1.3 + Math.random() * 1.1, 0xffffff, 1.6, 0.9, 2.2, 120, false, false, 5);
      }
      return true;
    }
    if (ev.t === 'death') {
      if (ev.kind === BOSS_KIND) return true;
      if (ev.kind === BLOOM_KIND) {
        for (let i = 0; i < (low ? 6 : 16); i++) {
          const a = Math.random() * TAU;
          const sp = 60 + Math.random() * 190;
          fx.part(at.get('sorrel_ivory'), ev.x, ev.y - 26, Math.cos(a) * sp, Math.sin(a) * sp - 50, 0.8 + Math.random() * 0.6, 0xffffff, 1.4, 0.8, 2, 160, false, false, 6);
        }
        return true;
      }
      return false;
    }
    if (ev.t === 'spawn' && ev.kind === BLOOM_KIND) return true;
    if (ev.t === 'hazardHit') return this.landed(ev, low);
    if (ev.t !== 'm') return false;
    switch (ev.k) {
      case 'sr_burn': {
        this.thorn.burnFrom(ev.x, ev.y);
        fx.tween(at.get('ring'), ev.x, ev.y, 0.42, C_EMBER, 0.3, ev.a / 57, 1, 0.1, 1);
        fx.tween(at.get('ring'), ev.x, ev.y, 0.5, 0xfff0c0, 0.15, (ev.a * 0.86) / 57, 0.8, 0, 1);
        fx.tween(at.get('glow'), ev.x, ev.y, 0.5, C_EMBER, 2, ev.a / 22, calm ? 0.35 : 0.7, 0, 1, 'ground');
        R.shake(4, 0.2);
        return true;
      }
      case 'sr_bloom': {
        // a seed thrown from her hands to where it takes root
        const b = sim.boss;
        if (b) {
          const s = new Sprite(at.get('sorrel_seed'));
          s.anchor.set(0.5);
          s.scale.set(1.6);
          this.ctx.layers.shots.addChild(s);
          this.lobs.push({ s, x0: b.x, y0: b.y - 150, x1: ev.x, y1: ev.y, t: 0 });
        }
        return true;
      }
      case 'sr_seed':
        fx.burst(ev.x, ev.y - 24, low ? 3 : 8, 0xff7c95, 150, 0.3, 1);
        return true;
      case 'sr_grow':
        R.shake(2.5, 0.15);
        return true;
      case 'sr_creep':
        R.shake(2, 0.2);
        return true;
      case 'sr_gust': {
        const n = low ? 14 : 44;
        for (let i = 0; i < n; i++) {
          const a = ev.a + (Math.random() - 0.5) * 0.3;
          const sp = 420 + Math.random() * 620;
          fx.part(at.get('dot'), ev.x + (Math.random() - 0.5) * 60, ev.y - 40 + (Math.random() - 0.5) * 60, Math.cos(a) * sp, Math.sin(a) * sp, 0.7 + Math.random() * 0.5, C_POLLEN, 1.8, 0.5, 1.4, 0, false);
        }
        fx.tween(at.get('glow'), ev.x, ev.y - 110, 0.4, C_POLLEN, 2, 5, 0.7, 0, 1);
        R.shake(3, 0.25);
        return true;
      }
      case 'sr_rooted':
        R.shake(5, 0.2);
        for (let i = 0; i < (low ? 4 : 10); i++) fx.part(at.get('dot'), ev.x + (Math.random() - 0.5) * 50, ev.y + 8, (Math.random() - 0.5) * 120, -80, 0.4, 0x33242a, 1.6, 0.6, 1, 400, false, false);
        return true;
      case 'sr_prick':
        fx.burst(ev.x, ev.y - 8, low ? 3 : 7, 0xff5a78, 130, 0.3, 1);
        return true;
      case 'sr_uproot': {
        // the bed gives way a moment later, when she heaves
        this.torn = true;
        this.bedLip.visible = false;
        this.bed.texture = at.get('sorrel_bed_broken');
        this.bed.anchor.copyFrom(at.get('sorrel_bed_broken').defaultAnchor!);
        for (let i = 0; i < (low ? 12 : 40); i++) {
          const a = Math.random() * TAU;
          const sp = 80 + Math.random() * 240;
          fx.part(at.get('dot'), this.bedX + Math.cos(a) * 60, this.bedY + Math.sin(a) * 24, Math.cos(a) * sp, Math.sin(a) * sp * 0.5 - 130, 0.7 + Math.random() * 0.4, i % 3 ? 0x33242a : 0xa9c0c0, 2.2, 1, 1, 520, false, false);
        }
        R.shake(9, 0.8);
        return true;
      }
      case 'sr_overgrow':
        R.shake(6, 1.4);
        return true;
      case 'sr_defeat':
        this.deadT = 0;
        this.deadX = ev.x;
        this.deadY = ev.y;
        return true;
      default:
        return ev.k.startsWith('sr_');
    }
  }

  private landed(ev: Extract<SimEvent, { t: 'hazardHit' }>, low: boolean): boolean {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const R = this.ctx.renderer;
    switch (ev.kind) {
      case HZ.creep:
      case HZ.drag: {
        // (a drag lands length by length, a creep all at once)
        const n = ev.kind === HZ.drag ? (low ? 2 : 5) : low ? 5 : 14;
        for (let i = 0; i < n; i++) {
          const q = Math.random();
          const o = (Math.random() - 0.5) * 50;
          fx.part(at.get(i % 4 ? 'dot' : 'sorrel_leaf'), ev.x + (ev.x2 - ev.x) * q + o, ev.y + (ev.y2 - ev.y) * q + o * 0.5, (Math.random() - 0.5) * 130, -90 - Math.random() * 120, 0.55, i % 4 ? 0x33242a : 0xffffff, 1.7, 0.8, 1, 460, false, false, i % 4 ? 0 : 5);
        }
        R.shake(3, 0.2);
        return true;
      }
      case HZ.seed:
        this.streaks.push({ x: ev.x, y: ev.y, x2: ev.x2, y2: ev.y2, w: SR.seedHalf * 2, t: 0, dur: 0.28, kind: ev.kind });
        return true;
      case HZ.pollen:
        this.streaks.push({ x: ev.x, y: ev.y, x2: ev.x2, y2: ev.y2, w: SR.pollenHalf, t: 0, dur: 0.6, kind: ev.kind });
        return true;
      case HZ.snare: {
        fx.tween(at.get('sorrel_cage'), ev.x, ev.y + 10, 0.5, 0xffffff, 1.9, 1.2, 1, 0, 1, false);
        for (let i = 0; i < (low ? 4 : 10); i++) {
          const a = Math.random() * TAU;
          fx.part(at.get('dot'), ev.x + Math.cos(a) * 30, ev.y + Math.sin(a) * 20, Math.cos(a) * 60, -110, 0.45, 0x33242a, 1.6, 0.7, 1, 460, false, false);
        }
        R.shake(3, 0.15);
        return true;
      }
      case HZ.wheel:
        if (!low && Math.random() < 0.5) {
          const q = 0.4 + Math.random() * 0.6;
          fx.part(at.get('sorrel_petal'), ev.x + (ev.x2 - ev.x) * q, ev.y + (ev.y2 - ev.y) * q, (Math.random() - 0.5) * 60, -40, 0.9, 0xffffff, 1.1, 0.7, 1, 90, false, false, 4);
        }
        return true;
      case HZ.overgrow: {
        for (let i = 0; i < (low ? 14 : 44); i++) {
          const a = Math.random() * TAU;
          const d = SR.overgrowIn + Math.random() * 60;
          fx.part(at.get('dot'), Math.cos(a) * d, Math.sin(a) * d, -Math.cos(a) * 70, -Math.sin(a) * 70 - 90, 0.6, 0x33242a, 2, 0.8, 1, 420, false, false);
        }
        R.shake(9, 0.4);
        return true;
      }
      default:
        return false;
    }
  }

  // -------------------------------------------------------------- camera

  /** She is tall: her rose and her roots both belong in the frame. */
  subjects(sim: Sim): [number, number][] {
    const b = sim.boss;
    return b ? [[b.x, b.y - 150], [b.x, b.y + FEET]] : [];
  }

  focus(_sim: Sim): [number, number] | null {
    return this.deadT >= 0 && this.deadT < 2.4 ? [this.deadX, this.deadY - 50] : null;
  }

  destroy(): void {
    this.house.destroy();
    this.thorn.destroy();
    this.rig.destroy();
    for (const s of [this.bed, this.bedLip, this.cage, this.relic, this.relicGlow, ...this.spokes, ...this.bloomViews.values(), ...this.freeBlooms]) s.destroy();
    for (const l of this.lobs) l.s.destroy();
    for (const g of [this.ringG, this.fxG, this.pointG]) g.destroy();
    this.bloomViews.clear();
    this.freeBlooms.length = this.lobs.length = this.streaks.length = this.spokes.length = 0;
    this.ctx.layers.rim.clear();
  }
}

export const SORREL_VIEW: LevelViewDef<SorrelArena> = {
  background: 0x0a1a26,
  sprites: sorrelSprites,
  groundTile: () => sorrelGround(512),
  vignette: () => sorrelVignette(256),
  danger: { fill: C_DANGER, hot: C_HOT },
  heroLight: { tint: 0xffc878, scale: 1.5, alpha: 0.26 },
  create: (ctx) => new SorrelView(ctx),
};

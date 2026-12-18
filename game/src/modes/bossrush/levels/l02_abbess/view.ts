// How the Wax Chapel looks: the Abbess as a puppet, candles with their hymn
// clocks, pews, sconces, stained light, molten wax, and her rise and melt.
import { Container, Graphics, Sprite } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, EnemyArt, ViewCtx } from '../../../types';
import type { LevelView, LevelViewDef } from '../../contract';
import { abbessGround, abbessSprites, abbessVignette } from './art';
import { AB, ALTAR, BOSS_KIND, CANDLE_KIND, HZ, PEWS, SCONCES } from './data';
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

  update(sim: Sim, a: AbbessArena, dt: number, _cull: Cull, low: boolean, time: number): void {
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

    // empty stands where no candle burns
    const lit = new Set<number>();
    for (const e of sim.enemies) if (!e.dead && e.kind === CANDLE_KIND) lit.add(e.u);
    for (let i = 0; i < this.stands.length; i++) this.stands[i].visible = !lit.has(i);

    // each candle's hymn: a clock that fills, gold to violet as the ray nears
    const h = this.hymnG;
    h.clear();
    this.candleSeen.clear();
    for (const e of sim.enemies) {
      if (e.dead || e.kind !== CANDLE_KIND) continue;
      this.candleSeen.add(e.id);
      const p = Math.min(1, e.t / AB.hymn);
      const late = p > 0.78;
      const pulse = 0.7 + Math.sin(time * (late ? 18 : 6)) * 0.3;
      const col = late ? lerpColor(GOLD, DANGER, Math.min(1, (p - 0.78) / 0.15)) : GOLD;
      const cx = e.x;
      const cy = e.y - 92;
      h.circle(cx, cy, 12).fill({ color: 0x140a08, alpha: 0.75 });
      h.circle(cx, cy, 12).stroke({ width: 2, color: 0x3a2618, alpha: 0.9 });
      if (p > 0.01) {
        h.moveTo(cx, cy).arc(cx, cy, 10, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2).lineTo(cx, cy).fill({ color: col, alpha: 0.9 });
      }
      h.circle(cx, cy, 12).stroke({ width: late ? 3 : 2, color: late ? DANGER_HOT : 0xffe7b0, alpha: late ? pulse : 0.5 });
      // ground ring around the candle's foot follows the same clock
      h.ellipse(e.x, e.y, 30, 12).stroke({ width: 2, color: col, alpha: 0.25 + (late ? 0.35 * pulse : 0) });
      // the glow of the flame swells through the hymn
      let gl = this.candleGlows.get(e.id);
      if (!gl) {
        gl = new Sprite(at.get('glow'));
        gl.anchor.set(0.5);
        gl.blendMode = 'add';
        gl.tint = FLAME;
        this.ctx.layers.add.addChild(gl);
        this.candleGlows.set(e.id, gl);
      }
      gl.position.set(e.x, e.y - 66);
      gl.scale.set((1.4 + p * 1.6) * (0.95 + Math.sin(time * 13 + e.id) * 0.05));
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
      this.crownGlow.position.set(m.x, m.y - 160 + m.t * 50);
      this.crownGlow.scale.set(2.4 * Math.max(0, 1 - m.t / 1.8));
      if (m.t < 2.4 && Math.random() < dt * (low ? 8 : 20)) fx.part(at.get('dot'), m.x + (Math.random() - 0.5) * 40, m.y - 150 + m.t * 50, (Math.random() - 0.5) * 20, -50 - Math.random() * 40, 1.6, SMOKE, 1.6, 4, 0.6, 0, false, false);
      if (m.t > 5) {
        this.melt = null;
        this.hideBoss();
      }
    }
  }

  drawSpecial(e: Enemy, _sim: Sim, _a: AbbessArena, _dt: number, time: number): boolean {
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
        break;
      case POSE.drip:
        frame = Math.floor(time * 6) % 2 ? 'abbess_drip' : 'abbess_drip2';
        lift += Math.min(1, t * 4) * 8;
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
        lift += Math.min(1, t) * 10;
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
    this.puddle.position.set(e.x, e.y + 2);
    this.puddle.scale.set(0.95 * pud, 0.95 * pud);
    this.puddle.alpha = 0.95;
    // crown light
    this.crownGlow.visible = alpha > 0.2;
    this.crownGlow.position.set(e.x, e.y - lift - 168 * sy);
    this.crownGlow.scale.set((1.9 + Math.sin(time * 11) * 0.08) * crown);
    this.crownGlow.alpha = 0.55 * alpha;
    this.handGlow.visible = hand > 0;
    if (hand > 0) {
      this.handGlow.position.set(e.x, e.y - lift - 172);
      this.handGlow.scale.set(3.2 * hand * (0.9 + Math.sin(time * 17) * 0.1));
      this.handGlow.alpha = 0.6;
    }
    // a struck abbess spits hot wax
    if (e.flash > 0 && this.lastHp !== e.hp) fx.part(at.get('spark'), e.x + (Math.random() - 0.5) * 40, e.y - 80 - Math.random() * 60, (Math.random() - 0.5) * 120, -80, 0.4, WAX, 1.2, 0.3, 2, 300, true);
    this.lastHp = e.hp;
    return true;
  }

  endSpecial(): void {
    if (!this.drawn && !this.melt) this.hideBoss();
    this.drawn = false;
  }

  hazardObject(z: Hazard, p: number) {
    if (z.kind !== HZ.drip) return null;
    // a drop of wax falling on the mark
    return { tex: 'abbess_drop', x: z.x, y: z.y - (1 - p) * 320, scale: 0.9 + p * 0.8, rot: 0, alpha: Math.min(1, p * 2.5) };
  }

  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    if (z.kind !== HZ.snuff) return false;
    // the snuff circle closes in like a breath drawn: rings collapse toward her
    const pulse = 0.75 + Math.sin(time * 16) * 0.25;
    const late = p > 0.7;
    g.circle(z.x, z.y, z.r).fill({ color: DANGER, alpha: 0.1 + p * 0.08 });
    for (let k = 0; k < 3; k++) {
      const q = 1 - (((time * 0.9 + k / 3) % 1));
      g.circle(z.x, z.y, Math.max(2, z.r * q)).stroke({ width: 2, color: DANGER_HOT, alpha: 0.35 * q });
    }
    g.circle(z.x, z.y, Math.max(1, z.r * p)).stroke({ width: 1.5, color: DANGER_HOT, alpha: 0.5 });
    g.circle(z.x, z.y, z.r).stroke({ width: late ? 3.5 : 2.5, color: late ? DANGER_HOT : DANGER, alpha: 0.75 + 0.25 * pulse });
    return true;
  }

  event(ev: SimEvent, _sim: Sim, low: boolean): boolean {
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
      fx.screenFlash(0.25, GOLD, ev.x, ev.y - 100);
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
          fx.beamFire(ev.x, ev.y - 60, ev.x2, ev.y2, AB.rayHalf * 2, low);
          R.shake(3, 0.15);
          return true;
        case HZ.drip:
          fx.tween(at.get('abbess_splat'), ev.x, ev.y, 0.9, 0xffffff, 1.1, 1.5, 1, 0, 1, false);
          fx.burst(ev.x, ev.y, low ? 4 : 9, WAX, 160, 0.35, 1.1, 300);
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
          fx.tween(at.get('ring'), ev.x, ev.y, 0.4, 0x3a2a40, ev.r / 57, 0.2, 0.9, 0, 1);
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
        // a flame leaps from her raised hands to the sconce
        this.mover('glow', ev.x, ev.y - 170, ev.a, ev.b - 66, ev.c, FLAME, 120, 0.7, 0.45);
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
        fx.burst(ev.x, ev.y - 90, low ? 4 : 10, WAX, 200, 0.4, 1, 400);
        return true;
      case 'abTrail':
        fx.tween(at.get('glow'), ev.x, ev.y, 0.9, WAX_HOT, 1.5, 3, 0.6, 0, 0.45, 'ground');
        return true;
      case 'abGlide':
        R.shake(2, 0.2);
        return true;
      case 'abSnuff':
        fx.tween(at.get('glow'), ev.x, ev.y - 120, AB.snuffWarn, 0x2a1830, 5, 1, 0, 0.6, 1, false);
        return true;
      case 'abDrink':
        // the candle's light streams into her open mouth
        for (let j = 0; j < (low ? 2 : 4); j++) this.mover('glow', ev.x, ev.y - 66, ev.a, ev.b - 130, AB.snuffWarn * (0.7 + j * 0.1), j % 2 ? GOLD : FLAME, 40 + j * 25, 0.55, 0.2);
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

  focus(sim: Sim): [number, number] | null {
    // the entrance: frame Wick and the rising Abbess together
    const b = sim.boss;
    if (b && b.kind === BOSS_KIND && b.state === POSE.intro && b.t < AB.intro - 0.4) return [(b.x + sim.hero.x) / 2, (b.y - 80 + sim.hero.y) / 2];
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

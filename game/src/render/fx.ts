import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import type { Atlas } from '../art/atlas';
import { hex, P } from '../art/palette';

interface Part {
  s: Sprite;
  vx: number;
  vy: number;
  life: number;
  max: number;
  drag: number;
  grav: number;
  s0: number;
  s1: number;
  a0: number;
  stretch: boolean;
}

interface Tween {
  s: Sprite;
  life: number;
  max: number;
  s0: number;
  s1: number;
  a0: number;
  a1: number;
}

interface BoltG {
  g: Graphics;
  life: number;
  max: number;
}

const C_STORM1 = hex(P.storm1);
const C_STORM2 = hex(P.storm2);
const C_STORM3 = hex(P.storm3);
const C_VIOLET = hex(P.violet);
const C_GOLD = hex(P.amber3);

/** Particles, lightning and short-lived flashes. Everything here is cosmetic. */
export class Fx {
  private parts: Part[] = [];
  private freeSprites: Sprite[] = [];
  private tweens: Tween[] = [];
  private bolts: BoltG[] = [];
  private freeBolts: Graphics[] = [];
  private boltLayer = new Container();
  private partLayer = new Container();
  private flash: Sprite;
  private flashA = 0;
  maxParts = 520;
  private tGlow: Texture;
  private tSpark: Texture;
  private tRing: Texture;
  private tDot: Texture;
  private tStar: Texture;

  constructor(atlas: Atlas, _ground: Container, private add: Container) {
    this.tGlow = atlas.get('glow');
    this.tSpark = atlas.get('spark');
    this.tRing = atlas.get('ring');
    this.tDot = atlas.get('dot');
    this.tStar = atlas.get('star');
    add.addChild(this.partLayer, this.boltLayer);
    this.flash = new Sprite(this.tGlow);
    this.flash.anchor.set(0.5);
    this.flash.blendMode = 'add';
    this.flash.visible = false;
    add.addChild(this.flash);
  }

  clear(): void {
    for (const p of this.parts) this.release(p.s);
    this.parts.length = 0;
    for (const t of this.tweens) this.release(t.s);
    this.tweens.length = 0;
    for (const b of this.bolts) {
      b.g.visible = false;
      this.freeBolts.push(b.g);
    }
    this.bolts.length = 0;
    this.flashA = 0;
    this.flash.visible = false;
  }

  private sprite(tex: Texture, tint: number): Sprite {
    const s = this.freeSprites.pop() ?? this.partLayer.addChild(new Sprite());
    s.texture = tex;
    s.anchor.set(0.5);
    s.blendMode = 'add';
    s.tint = tint;
    s.visible = true;
    s.rotation = 0;
    return s;
  }

  private release(s: Sprite): void {
    s.visible = false;
    this.freeSprites.push(s);
  }

  part(
    tex: Texture,
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    tint: number,
    s0: number,
    s1: number,
    drag = 2,
    grav = 0,
    stretch = false,
  ): void {
    if (this.parts.length >= this.maxParts) return;
    const s = this.sprite(tex, tint);
    s.position.set(x, y);
    s.scale.set(s0);
    s.alpha = 1;
    this.parts.push({ s, vx, vy, life, max: life, drag, grav, s0, s1, a0: 1, stretch });
  }

  tween(tex: Texture, x: number, y: number, life: number, tint: number, s0: number, s1: number, a0: number, a1: number): Sprite {
    const s = this.sprite(tex, tint);
    s.position.set(x, y);
    s.scale.set(s0);
    s.alpha = a0;
    this.tweens.push({ s, life, max: life, s0, s1, a0, a1 });
    return s;
  }

  burst(x: number, y: number, n: number, tint: number, speed: number, life: number, size = 1): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.65);
      this.part(this.tSpark, x, y, Math.cos(a) * sp, Math.sin(a) * sp, life * (0.6 + Math.random() * 0.5), tint, size, size * 0.3, 3.2, 0, true);
    }
  }

  // ------------------------------------------------------------- lightning

  boltCharge(x: number, y: number, big: boolean): void {
    // a brief gathering of light where the bolt will land
    this.tween(this.tGlow, x, y - 8, 0.16, C_STORM2, big ? 2.2 : 1.1, 0.25, 0.0, 0.9);
    this.tween(this.tRing, x, y, 0.16, C_STORM1, big ? 1.1 : 0.55, 0.12, 0.7, 0.2).scale.y *= 0.5;
  }

  private jagged(g: Graphics, x1: number, y1: number, x2: number, y2: number, segs: number, sway: number, pts?: number[]): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    g.moveTo(x1, y1);
    if (pts) pts.push(x1, y1);
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const off = (Math.random() * 2 - 1) * sway * (1 - Math.abs(t - 0.45) * 0.9);
      const px = x1 + dx * t + nx * off;
      const py = y1 + dy * t + ny * off;
      g.lineTo(px, py);
      if (pts) pts.push(px, py);
    }
    g.lineTo(x2, y2);
    if (pts) pts.push(x2, y2);
  }

  private boltG(life: number): Graphics {
    const g = this.freeBolts.pop() ?? this.boltLayer.addChild(new Graphics());
    g.clear();
    g.visible = true;
    g.alpha = 1;
    g.blendMode = 'add';
    this.bolts.push({ g, life, max: life });
    return g;
  }

  bolt(x: number, y: number, big: boolean, evolved: boolean, r: number, low: boolean): void {
    const top = y - 620;
    const sx = x + (Math.random() * 2 - 1) * (big ? 120 : 80);
    const core = evolved ? C_GOLD : C_STORM3;
    const mid = evolved ? C_VIOLET : C_STORM1;
    const w = big ? 2.4 : 1;
    const g = this.boltG(big ? 0.42 : 0.26);
    // main channel, drawn three times: wide haze, coloured body, white-hot core
    const pts: number[] = [];
    this.jagged(g, sx, top, x, y, big ? 16 : 12, big ? 46 : 30, pts);
    g.stroke({ width: 13 * w, color: mid, alpha: 0.16, cap: 'round', join: 'round' });
    const redraw = () => {
      g.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    };
    redraw();
    g.stroke({ width: 5.5 * w, color: mid, alpha: 0.6, cap: 'round', join: 'round' });
    redraw();
    g.stroke({ width: 2 * w, color: core, alpha: 1, cap: 'round', join: 'round' });
    // branches fork off and die in the air
    const forks = low ? 1 : big ? 5 : 2 + (Math.random() < 0.5 ? 1 : 0);
    for (let f = 0; f < forks; f++) {
      const i = 2 * (2 + Math.floor(Math.random() * (pts.length / 2 - 4)));
      const bx = pts[i];
      const by = pts[i + 1];
      const dir = Math.random() < 0.5 ? -1 : 1;
      const len = (big ? 110 : 60) * (0.5 + Math.random() * 0.7);
      const ex = bx + dir * len * (0.5 + Math.random() * 0.5);
      const ey = by + len * (0.5 + Math.random() * 0.6);
      this.jagged(g, bx, by, ex, ey, 5, 12);
      g.stroke({ width: 3.2 * w, color: mid, alpha: 0.35, cap: 'round', join: 'round' });
      this.jagged(g, bx, by, ex, ey, 5, 9);
      g.stroke({ width: 1.1 * w, color: core, alpha: 0.9, cap: 'round', join: 'round' });
    }
    // impact: flash, ground ring, sparks
    const sc = r / 26;
    this.tween(this.tGlow, x, y - 4, big ? 0.34 : 0.2, core, sc * 1.9, sc * 0.5, 1, 0);
    this.tween(this.tGlow, x, y - 4, big ? 0.5 : 0.3, mid, sc * 2.6, sc * 3.4, 0.55, 0);
    this.tween(this.tRing, x, y, big ? 0.45 : 0.28, mid, 0.15, r / 52, 1, 0).scale.y *= 0.55;
    const n = low ? (big ? 8 : 3) : big ? 26 : 9;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (big ? 330 : 190) * (0.3 + Math.random() * 0.7);
      this.part(
        this.tSpark,
        x,
        y - 3,
        Math.cos(a) * sp,
        Math.sin(a) * sp * 0.7 - 40,
        0.25 + Math.random() * (big ? 0.5 : 0.3),
        Math.random() < 0.5 ? core : mid,
        big ? 1.5 : 1,
        0.2,
        3.5,
        260,
        true,
      );
    }
    if (big && !low) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.random();
        this.part(this.tStar, x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.3, Math.cos(a) * 30, -30, 0.5 + Math.random() * 0.3, core, 1.1, 0, 1, 0);
      }
    }
  }

  arc(x1: number, y1: number, x2: number, y2: number, ground: boolean): void {
    const g = this.boltG(0.2);
    if (ground) {
      // the charge crawls around a lone target instead of jumping
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2;
        const ex = x1 + Math.cos(a) * 30;
        const ey = y1 + Math.sin(a) * 16;
        this.jagged(g, x1, y1 - 12, ex, ey, 4, 7);
      }
      g.stroke({ width: 4, color: C_VIOLET, alpha: 0.4, cap: 'round', join: 'round' });
      this.tween(this.tGlow, x1, y1 - 6, 0.2, C_VIOLET, 1.2, 0.4, 0.8, 0);
      return;
    }
    const pts: number[] = [];
    this.jagged(g, x1, y1 - 10, x2, y2 - 10, 6, 13, pts);
    g.stroke({ width: 6, color: C_VIOLET, alpha: 0.3, cap: 'round', join: 'round' });
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.stroke({ width: 1.8, color: C_STORM3, alpha: 1, cap: 'round', join: 'round' });
    this.tween(this.tGlow, x2, y2 - 8, 0.18, C_STORM2, 0.9, 0.3, 0.9, 0);
    this.burst(x2, y2 - 8, 3, C_STORM2, 120, 0.2, 0.8);
  }

  screenFlash(alpha: number): void {
    this.flashA = Math.max(this.flashA, alpha);
  }

  // ---------------------------------------------------------------- generic

  death(x: number, y: number, r: number, low: boolean): void {
    this.tween(this.tGlow, x, y - r, 0.22, hex(P.rim), r / 16, r / 9, 0.7, 0);
    const n = low ? 3 : 7;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 90;
      this.part(this.tDot, x, y - r, Math.cos(a) * sp, Math.sin(a) * sp - 30, 0.35 + Math.random() * 0.3, i % 2 ? hex(P.gloam3) : hex(P.rim), r / 9, 0, 2.5, 60);
    }
  }

  pickup(x: number, y: number, value: number): void {
    const col = value >= 20 ? 0xff8fd0 : value >= 4 ? hex(P.gold) : hex(P.mint);
    this.tween(this.tGlow, x, y, 0.2, col, 0.5, 1.1, 0.8, 0);
    this.part(this.tStar, x, y, 0, -50, 0.3, col, 0.7, 0.1, 1, 0);
  }

  hurt(x: number, y: number): void {
    this.tween(this.tGlow, x, y - 18, 0.25, hex(P.danger), 2.6, 1.2, 0.8, 0);
    this.burst(x, y - 18, 8, hex(P.dangerHot), 170, 0.3, 1);
  }

  levelUp(x: number, y: number): void {
    this.tween(this.tRing, x, y, 0.6, hex(P.amber3), 0.2, 3.2, 1, 0).scale.y *= 0.6;
    this.tween(this.tGlow, x, y - 20, 0.5, hex(P.amber3), 2.5, 6, 0.9, 0);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.part(this.tStar, x + Math.cos(a) * 14, y - 20 + Math.sin(a) * 8, Math.cos(a) * 60, -90 - Math.random() * 60, 0.7 + Math.random() * 0.4, hex(P.amber4), 1, 0, 1.2, 60);
    }
  }

  shotEnd(x: number, y: number, r: number): void {
    this.tween(this.tGlow, x, y, 0.16, hex(P.amber3), 0.5, r > 0 ? r / 16 : 0.9, 0.9, 0);
    this.burst(x, y, r > 0 ? 7 : 3, hex(P.amber3), r > 0 ? 190 : 110, 0.22, 0.9);
    if (r > 0) this.tween(this.tRing, x, y, 0.22, hex(P.amber2), 0.1, r / 55, 0.9, 0);
  }

  ring(x: number, y: number, r: number, tint: number): void {
    this.tween(this.tRing, x, y, 0.4, tint, 0.15, r / 56, 1, 0).scale.y *= 0.92;
    this.tween(this.tGlow, x, y, 0.3, tint, r / 40, r / 18, 0.6, 0);
    this.burst(x, y, 14, tint, 320, 0.4, 1.2);
  }

  trail(x: number, y: number, tint: number): void {
    this.part(this.tDot, x + (Math.random() - 0.5) * 4, y + (Math.random() - 0.5) * 4, 0, -8, 0.3, tint, 0.8, 0, 0, 0);
  }

  update(dt: number, _w: number, _h: number): void {
    const ps = this.parts;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.release(p.s);
        ps[i] = ps[ps.length - 1];
        ps.pop();
        continue;
      }
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d;
      p.vy = p.vy * d + p.grav * dt;
      p.s.x += p.vx * dt;
      p.s.y += p.vy * dt;
      const t = 1 - p.life / p.max;
      const sc = p.s0 + (p.s1 - p.s0) * t;
      if (p.stretch) {
        p.s.rotation = Math.atan2(p.vy, p.vx);
        p.s.scale.set(sc * (1 + Math.hypot(p.vx, p.vy) * 0.006), sc);
      } else p.s.scale.set(sc);
      p.s.alpha = t < 0.7 ? 1 : (1 - t) / 0.3;
    }
    const ts = this.tweens;
    for (let i = ts.length - 1; i >= 0; i--) {
      const t = ts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.release(t.s);
        ts[i] = ts[ts.length - 1];
        ts.pop();
        continue;
      }
      const k = 1 - t.life / t.max;
      const e = 1 - (1 - k) * (1 - k);
      const ratio = t.s.scale.y / (t.s.scale.x || 1);
      const sc = t.s0 + (t.s1 - t.s0) * e;
      t.s.scale.set(sc, sc * (Number.isFinite(ratio) && ratio > 0 ? ratio : 1));
      t.s.alpha = t.a0 + (t.a1 - t.a0) * k;
    }
    const bs = this.bolts;
    for (let i = bs.length - 1; i >= 0; i--) {
      const b = bs[i];
      b.life -= dt;
      if (b.life <= 0) {
        b.g.visible = false;
        b.g.clear();
        this.freeBolts.push(b.g);
        bs[i] = bs[bs.length - 1];
        bs.pop();
        continue;
      }
      // hold bright for a moment, flicker, then fade
      const k = b.life / b.max;
      b.g.alpha = k > 0.6 ? 1 : k > 0.45 ? 0.45 : k > 0.3 ? 0.85 : k / 0.3;
    }
    if (this.flashA > 0.01) {
      this.flash.visible = true;
      this.flash.alpha = this.flashA * 0.5;
      this.flash.scale.set(40);
      this.flash.tint = C_STORM3;
      this.flashA *= Math.max(0, 1 - dt * 9);
    } else this.flash.visible = false;
  }

  setFlashAnchor(x: number, y: number): void {
    this.flash.position.set(x, y);
  }
}

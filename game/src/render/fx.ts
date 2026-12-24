import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import type { Atlas } from '../art/atlas';
import { hex, P } from '../art/palette';
import type { SkillId } from '../sim/types';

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
  stretch: boolean;
  spin: number;
}

interface Tween {
  s: Sprite;
  life: number;
  max: number;
  s0: number;
  s1: number;
  a0: number;
  a1: number;
  ry: number; // y scale ratio (for squashed ground rings)
}

interface BoltG {
  g: Graphics;
  life: number;
  max: number;
  flicker: boolean;
  grow: boolean;
}

interface Lob {
  s: Sprite;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  t: number;
  dur: number;
  r: number;
}

interface Timed {
  t: number;
  fn: () => void;
}

const C_STORM1 = hex(P.storm1);
const C_STORM2 = hex(P.storm2);
const C_STORM3 = hex(P.storm3);
const C_VIOLET = hex(P.violet);
const C_GOLD = hex(P.amber3);
const C_AMBER = hex(P.amber2);
const C_EMBER = hex(P.amber1);
const C_HOT = hex(P.amber4);
const C_FROST = hex(P.frost);
const C_MINT = hex(P.mint);
const C_RIM = hex(P.rim);
const C_DANGER = hex(P.danger);
const C_DANGER_HOT = hex(P.dangerHot);

const SKILL_TINT: Record<SkillId, number> = {
  storm: C_STORM2,
  moths: C_EMBER,
  wick: C_AMBER,
  bell: C_FROST,
  wisps: C_MINT,
  lance: C_HOT,
  flask: C_EMBER,
  glaive: C_FROST,
};

/** Particles, lightning and short-lived flashes. Everything here is cosmetic. */
export class Fx {
  private parts: Part[] = [];
  private freeAdd: Sprite[] = [];
  private freeMid: Sprite[] = [];
  private freeGround: Sprite[] = [];
  private tweens: Tween[] = [];
  private bolts: BoltG[] = [];
  private freeBolts: Graphics[] = [];
  private lobs: Lob[] = [];
  private timed: Timed[] = [];
  private boltLayer = new Container();
  private partLayer = new Container();
  private midLayer = new Container();
  private groundLayer = new Container();
  private flashS: Sprite;
  private flashA = 0;
  maxParts = 560;
  private tGlow: Texture;
  private tSpark: Texture;
  private tRing: Texture;
  private tDot: Texture;
  private tStar: Texture;
  private flames: Texture[];

  constructor(
    private atlas: Atlas,
    ground: Container,
    add: Container,
    mid: Container,
  ) {
    this.tGlow = atlas.get('glow');
    this.tSpark = atlas.get('spark');
    this.tRing = atlas.get('ring');
    this.tDot = atlas.get('dot');
    this.tStar = atlas.get('star');
    this.flames = ['flame_a', 'flame_b', 'flame_c'].map((n) => atlas.get(n));
    mid.addChild(this.midLayer);
    ground.addChild(this.groundLayer);
    add.addChild(this.partLayer, this.boltLayer);
    this.flashS = new Sprite(this.tGlow);
    this.flashS.anchor.set(0.5);
    this.flashS.blendMode = 'add';
    this.flashS.visible = false;
    add.addChild(this.flashS);
  }

  /** How solid the player's lightning is drawn (1 everywhere but in fights against one large boss it must not hide). */
  set boltAlpha(a: number) {
    this.boltLayer.alpha = a;
    this.impact = a;
  }
  /** Strength of the glow where the player's lightning lands (follows `boltAlpha`). */
  private impact = 1;

  clear(): void {
    for (const p of this.parts) this.release(p.s);
    this.parts.length = 0;
    for (const t of this.tweens) this.release(t.s);
    this.tweens.length = 0;
    for (const l of this.lobs) this.release(l.s);
    this.lobs.length = 0;
    for (const b of this.bolts) {
      b.g.visible = false;
      b.g.clear();
      this.freeBolts.push(b.g);
    }
    this.bolts.length = 0;
    this.timed.length = 0;
    this.flashA = 0;
    this.flashS.visible = false;
  }

  /** Clears everything and destroys the pooled sprites too (a mode is being unloaded). */
  purge(): void {
    this.clear();
    for (const list of [this.freeAdd, this.freeMid, this.freeGround, this.freeBolts]) {
      for (const d of list) d.destroy();
      list.length = 0;
    }
  }

  /**
   * `where`: true = additive, above everything; false = normal blend among the shots;
   * 'ground' = additive bloom underneath the characters, so silhouettes stay readable.
   */
  private sprite(tex: Texture, tint: number, where: boolean | 'ground' = true): Sprite {
    const free = where === 'ground' ? this.freeGround : where ? this.freeAdd : this.freeMid;
    const s = free.pop() ?? (where === 'ground' ? this.groundLayer : where ? this.partLayer : this.midLayer).addChild(new Sprite());
    s.texture = tex;
    s.anchor.copyFrom(tex.defaultAnchor ?? { x: 0.5, y: 0.5 });
    s.blendMode = where ? 'add' : 'normal';
    (s as Sprite & { _w?: boolean | 'ground' })._w = where;
    s.tint = tint;
    s.visible = true;
    s.rotation = 0;
    s.alpha = 1;
    return s;
  }

  private release(s: Sprite): void {
    s.visible = false;
    const w = (s as Sprite & { _w?: boolean | 'ground' })._w;
    (w === 'ground' ? this.freeGround : w ? this.freeAdd : this.freeMid).push(s);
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
    additive = true,
    spin = 0,
  ): void {
    if (this.parts.length >= this.maxParts) return;
    const s = this.sprite(tex, tint, additive);
    s.position.set(x, y);
    s.scale.set(s0);
    if (spin) s.rotation = Math.random() * 6.283;
    this.parts.push({ s, vx, vy, life, max: life, drag, grav, s0, s1, stretch, spin });
  }

  tween(tex: Texture, x: number, y: number, life: number, tint: number, s0: number, s1: number, a0: number, a1: number, ry = 1, additive: boolean | 'ground' = true): Sprite {
    const s = this.sprite(tex, tint, additive);
    s.position.set(x, y);
    s.scale.set(s0, s0 * ry);
    s.alpha = a0;
    this.tweens.push({ s, life, max: life, s0, s1, a0, a1, ry });
    return s;
  }

  burst(x: number, y: number, n: number, tint: number, speed: number, life: number, size = 1, grav = 0): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.65);
      this.part(this.tSpark, x, y, Math.cos(a) * sp, Math.sin(a) * sp, life * (0.6 + Math.random() * 0.5), tint, size, size * 0.3, 3.2, grav, true);
    }
  }

  private after(t: number, fn: () => void): void {
    this.timed.push({ t, fn });
  }

  // ------------------------------------------------------------- lightning

  boltCharge(x: number, y: number, big: boolean): void {
    // a brief gathering of light where the bolt will land
    this.tween(this.tGlow, x, y - 8, 0.16, C_STORM2, big ? 2.2 : 1.1, 0.25, 0.0, 0.9);
    this.tween(this.tRing, x, y, 0.16, C_STORM1, big ? 1.1 : 0.55, 0.12, 0.7, 0.2, 0.5);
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

  private boltG(life: number, flicker = true, grow = false): Graphics {
    const g = this.freeBolts.pop() ?? this.boltLayer.addChild(new Graphics());
    g.clear();
    g.visible = true;
    g.alpha = grow ? 0 : 1;
    g.blendMode = 'add';
    this.bolts.push({ g, life, max: life, flicker, grow });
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
    // big bolts get a wider bloom, but never one that hides who is standing in it
    const gs = big ? 2.3 : sc;
    this.tween(this.tGlow, x, y, big ? 0.34 : 0.22, core, gs * 1.7, gs * 0.5, this.impact, 0, 1, 'ground');
    this.tween(this.tGlow, x, y, big ? 0.5 : 0.3, mid, gs * 2.4, gs * 3.2, 0.5 * this.impact, 0, 1, 'ground');
    this.tween(this.tGlow, x, y - 6, 0.12, 0xffffff, big ? 1.1 : 0.7, 0.2, 0.9 * this.impact, 0); // the point of contact itself
    this.tween(this.tRing, x, y, big ? 0.45 : 0.28, mid, 0.15, r / 52, 1, 0, 0.55);
    const n = low ? (big ? 8 : 3) : big ? 26 : 9;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (big ? 330 : 190) * (0.3 + Math.random() * 0.7);
      this.part(this.tSpark, x, y - 3, Math.cos(a) * sp, Math.sin(a) * sp * 0.7 - 40, 0.25 + Math.random() * (big ? 0.5 : 0.3), Math.random() < 0.5 ? core : mid, big ? 1.5 : 1, 0.2, 3.5, 260, true);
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
        this.jagged(g, x1, y1 - 12, x1 + Math.cos(a) * 30, y1 + Math.sin(a) * 16, 4, 7);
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

  screenFlash(alpha: number, tint: number, x: number, y: number): void {
    if (alpha > this.flashA) {
      this.flashA = alpha;
      this.flashS.tint = tint;
      this.flashS.position.set(x, y);
    }
  }

  // ------------------------------------------------------------ other skills

  cast(skill: SkillId, lx: number, ly: number, _a: number): void {
    // the lantern flares in the colour of the power being used
    this.tween(this.tGlow, lx, ly + 8, 0.22, SKILL_TINT[skill], 1.5, 0.5, 0.85, 0);
  }

  bellRing(x: number, y: number, r: number): void {
    this.tween(this.tRing, x, y, 0.5, C_FROST, 0.2, r / 57, 1, 0, 1);
    this.tween(this.tRing, x, y, 0.62, C_STORM2, 0.1, (r * 0.82) / 57, 0.7, 0, 1);
    this.tween(this.tGlow, x, y, 0.4, C_FROST, r / 60, r / 26, 0.4, 0, 1, 'ground');
    if (this.atlas.has('bell')) this.tween(this.atlas.get('bell'), x, y - 62, 0.6, 0xffffff, 0.7, 1.15, 1, 0, 1, false);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.part(this.tStar, x + Math.cos(a) * 20, y + Math.sin(a) * 20, Math.cos(a) * r * 1.8, Math.sin(a) * r * 1.8, 0.5, C_FROST, 0.8, 0.1, 2.4, 0);
    }
  }

  ring(x: number, y: number, r: number, tint: number, life = 0.4): void {
    this.tween(this.tRing, x, y, life, tint, 0.15, r / 57, 1, 0, 1);
    this.tween(this.tGlow, x, y, life * 0.75, tint, r / 40, r / 18, 0.65, 0, 1, 'ground');
    this.burst(x, y, 16, tint, r * 2.2, life, 1.3);
  }

  beamCharge(x1: number, y1: number, x2: number, y2: number, w: number, dur: number): void {
    // a thin friendly guide line that brightens until the beam fires
    const g = this.boltG(dur, false, true);
    g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: Math.max(2, w * 0.12), color: C_HOT, alpha: 0.9, cap: 'round' });
    g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: w * 0.5, color: C_AMBER, alpha: 0.16, cap: 'round' });
    this.tween(this.tGlow, x1, y1, dur, C_HOT, 0.4, 1.8, 0.2, 1);
  }

  beamFire(x1: number, y1: number, x2: number, y2: number, w: number, low: boolean): void {
    const g = this.boltG(0.34, false);
    g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: w * 1.7, color: C_EMBER, alpha: 0.22, cap: 'round' });
    g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: w * 0.85, color: C_AMBER, alpha: 0.6, cap: 'round' });
    g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: w * 0.3, color: 0xffffff, alpha: 0.95, cap: 'round' });
    this.tween(this.tGlow, x1, y1, 0.26, C_HOT, w / 12, w / 26, 0.9, 0, 1, 'ground');
    const n = low ? 6 : 18;
    const dx = x2 - x1;
    const dy = y2 - y1;
    for (let i = 0; i < n; i++) {
      const t = Math.random();
      const a = Math.random() * Math.PI * 2;
      this.part(this.tSpark, x1 + dx * t, y1 + dy * t, Math.cos(a) * 160, Math.sin(a) * 160, 0.3 + Math.random() * 0.3, Math.random() < 0.5 ? C_HOT : C_AMBER, 1.2, 0.2, 3, 0, true);
    }
  }

  flask(x1: number, y1: number, x2: number, y2: number, r: number, delay: number): void {
    const s = this.sprite(this.atlas.get('flask'), 0xffffff, false);
    s.position.set(x1, y1);
    this.lobs.push({ s, x1, y1, x2, y2, t: 0, dur: delay, r });
  }

  private flaskBreak(x: number, y: number, r: number): void {
    this.tween(this.tGlow, x, y, 0.3, C_AMBER, r / 28, r / 12, 0.9, 0, 1, 'ground');
    this.tween(this.tRing, x, y, 0.3, C_EMBER, 0.1, r / 57, 1, 0, 1);
    for (let i = 0; i < 8; i++) this.flame(x, y, r * 0.8);
    this.burst(x, y, 8, C_HOT, 200, 0.35, 1, 200);
  }

  flame(x: number, y: number, r: number): void {
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * r * 0.85;
    const tex = this.flames[(Math.random() * this.flames.length) | 0];
    this.part(tex, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, 0, -26 - Math.random() * 20, 0.45 + Math.random() * 0.35, 0xffffff, 0.75 + Math.random() * 0.5, 0.15, 0, 0);
  }

  wispHit(x: number, y: number): void {
    this.tween(this.tGlow, x, y, 0.18, C_MINT, 0.5, 1.3, 0.9, 0);
    this.burst(x, y, 5, C_MINT, 150, 0.25, 0.9);
  }

  flashfire(x: number, y: number, r: number, low: boolean): void {
    this.tween(this.tGlow, x, y, 0.35, 0xffffff, r / 22, r / 10, 1, 0, 1, 'ground');
    this.tween(this.tGlow, x, y, 0.55, C_STORM1, r / 16, r / 9, 0.8, 0, 1, 'ground');
    this.tween(this.tRing, x, y, 0.45, C_STORM2, 0.2, r / 54, 1, 0, 1);
    this.tween(this.tRing, x, y, 0.6, C_STORM1, 0.1, (r * 1.15) / 54, 0.6, 0, 1);
    const n = low ? 10 : 30;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = r * (2 + Math.random() * 3);
      this.part(this.tSpark, x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.3 + Math.random() * 0.4, i % 3 ? C_STORM2 : 0xffffff, 1.5, 0.2, 3.2, 0, true);
    }
    if (!low) for (let i = 0; i < 10; i++) this.part(this.flames[i % 3], x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r, 0, -50, 0.5 + Math.random() * 0.3, C_STORM2, 1.3, 0.2, 0, 0);
  }

  shatter(x: number, y: number): void {
    this.tween(this.tGlow, x, y - 10, 0.25, 0xffffff, 0.8, 2, 0.9, 0);
    const tex = this.atlas.get('frost');
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 140;
      this.part(tex, x, y - 10, Math.cos(a) * sp, Math.sin(a) * sp - 60, 0.45 + Math.random() * 0.25, 0xffffff, 1, 0.3, 2.2, 420, false, false, 9);
    }
    this.burst(x, y - 10, 6, C_FROST, 200, 0.3, 1);
  }

  hitSpark(x: number, y: number): void {
    this.part(this.tStar, x, y, 0, -20, 0.22, 0xffffff, 1.2, 0.2, 0, 0);
  }

  // ---------------------------------------------------------------- generic

  death(x: number, y: number, r: number, low: boolean): void {
    this.tween(this.tGlow, x, y - r, 0.22, C_RIM, r / 16, r / 9, 0.7, 0);
    const n = low ? 3 : 7;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 90;
      this.part(this.tDot, x, y - r, Math.cos(a) * sp, Math.sin(a) * sp - 30, 0.35 + Math.random() * 0.3, i % 2 ? hex(P.gloam3) : C_RIM, r / 9, 0, 2.5, 60);
    }
  }

  poof(x: number, y: number): void {
    this.tween(this.tGlow, x, y - 10, 0.3, hex(P.gloam3), 0.6, 1.8, 0.9, 0);
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      this.part(this.tDot, x, y - 10, Math.cos(a) * 60, Math.sin(a) * 60, 0.35, C_RIM, 1.2, 0, 2, 0);
    }
  }

  pickup(x: number, y: number, value: number): void {
    const col = value < 0 ? C_AMBER : value >= 20 ? 0xff8fd0 : value >= 4 ? hex(P.gold) : C_MINT;
    this.tween(this.tGlow, x, y, 0.2, col, 0.5, value < 0 ? 2.4 : 1.1, 0.8, 0);
    this.part(this.tStar, x, y, 0, -50, 0.3, col, 0.7, 0.1, 1, 0);
    if (value < 0) for (let i = 0; i < 8; i++) this.part(this.tStar, x + (Math.random() - 0.5) * 20, y, (Math.random() - 0.5) * 40, -60 - Math.random() * 60, 0.6, C_HOT, 0.8, 0, 1, 0);
  }

  hurt(x: number, y: number): void {
    this.tween(this.tGlow, x, y - 18, 0.25, C_DANGER, 2.6, 1.2, 0.8, 0);
    this.burst(x, y - 18, 8, C_DANGER_HOT, 170, 0.3, 1);
  }

  levelUp(x: number, y: number): void {
    this.tween(this.tRing, x, y, 0.6, C_GOLD, 0.2, 3.2, 1, 0, 0.6);
    this.tween(this.tGlow, x, y - 6, 0.5, C_GOLD, 2.5, 6, 0.9, 0, 1, 'ground');
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.part(this.tStar, x + Math.cos(a) * 14, y - 20 + Math.sin(a) * 8, Math.cos(a) * 60, -90 - Math.random() * 60, 0.7 + Math.random() * 0.4, C_HOT, 1, 0, 1.2, 60);
    }
  }

  lampLit(x: number, y: number): void {
    this.tween(this.tRing, x, y, 0.7, C_GOLD, 0.2, 2.6, 0.9, 0, 0.55);
    this.tween(this.tGlow, x, y - 56, 0.5, C_HOT, 0.6, 3.2, 1, 0);
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      this.part(this.tStar, x + Math.cos(a) * 6, y - 56 + Math.sin(a) * 6, Math.cos(a) * 50, Math.sin(a) * 50 - 50, 0.6 + Math.random() * 0.4, i % 2 ? C_HOT : C_GOLD, 0.9, 0, 1.4, 40);
    }
  }

  evolve(x: number, y: number): void {
    for (let k = 0; k < 3; k++) {
      this.after(k * 0.14, () => {
        this.tween(this.tRing, x, y, 0.7, k === 1 ? 0xffffff : C_GOLD, 0.2, 4.2 + k, 1, 0, 0.6);
      });
    }
    this.tween(this.tGlow, x, y - 6, 0.9, C_HOT, 3, 11, 1, 0, 1, 'ground');
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 80 + Math.random() * 220;
      this.part(this.tStar, x, y - 20, Math.cos(a) * sp, Math.sin(a) * sp - 60, 0.8 + Math.random() * 0.6, i % 2 ? C_HOT : C_GOLD, 1.3, 0, 1.6, 80);
    }
  }

  shotEnd(x: number, y: number, r: number): void {
    this.tween(this.tGlow, x, y, 0.16, C_GOLD, 0.5, r > 0 ? r / 16 : 0.9, 0.9, 0);
    this.burst(x, y, r > 0 ? 7 : 3, C_GOLD, r > 0 ? 190 : 110, 0.22, 0.9);
    if (r > 0) this.tween(this.tRing, x, y, 0.22, C_AMBER, 0.1, r / 55, 0.9, 0, 1);
  }

  hazardHit(x: number, y: number, r: number, shape: string, x2: number, y2: number, kind: number, low: boolean): void {
    if (shape === 'line') {
      if (kind !== 7) return; // charges are their own spectacle
      // moonbeam
      const g = this.boltG(0.4, false);
      g.moveTo(x, y).lineTo(x2, y2).stroke({ width: r * 3.2, color: C_RIM, alpha: 0.25, cap: 'round' });
      g.moveTo(x, y).lineTo(x2, y2).stroke({ width: r * 2, color: C_DANGER, alpha: 0.7, cap: 'round' });
      g.moveTo(x, y).lineTo(x2, y2).stroke({ width: r * 0.9, color: 0xffffff, alpha: 1, cap: 'round' });
      return;
    }
    const tint = kind === 3 ? hex(P.violet) : C_RIM;
    this.tween(this.tGlow, x, y, 0.3, kind === 1 ? C_RIM : C_DANGER_HOT, r / 24, r / 12, 0.9, 0, 1, 'ground');
    this.tween(this.tRing, x, y, 0.35, tint, 0.2, r / 56, 1, 0, 1);
    const n = low ? 6 : kind >= 3 ? 20 : 10;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = r * (1.2 + Math.random() * 2.2);
      this.part(this.tDot, x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.35 + Math.random() * 0.3, i % 2 ? tint : hex(P.gloam3), 1.6, 0, 3, 0);
    }
    if (kind === 5 && this.atlas.has('moon_shard')) {
      // the shard stays planted for a moment
      this.tween(this.atlas.get('moon_shard'), x, y, 0.45, 0xffffff, 1.5, 1.5, 1, 0, 1, false);
    }
  }

  bossDown(x: number, y: number): void {
    for (let k = 0; k < 14; k++) {
      this.after(k * 0.2, () => {
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * 70;
        const px = x + Math.cos(a) * d;
        const py = y + Math.sin(a) * d;
        this.tween(this.tGlow, px, py, 0.4, k % 2 ? 0xffffff : C_RIM, 1.5, 4.5, 1, 0);
        this.tween(this.tRing, px, py, 0.5, C_STORM2, 0.2, 2.2, 1, 0, 1);
        this.burst(px, py, 12, k % 2 ? C_STORM2 : C_RIM, 420, 0.6, 1.6);
      });
    }
    this.after(2.8, () => {
      this.tween(this.tGlow, x, y, 1.2, 0xffffff, 4, 26, 1, 0);
      this.tween(this.tRing, x, y, 1.0, C_GOLD, 0.3, 9, 1, 0, 1);
      for (let i = 0; i < 50; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 120 + Math.random() * 520;
        this.part(this.tStar, x, y, Math.cos(a) * sp, Math.sin(a) * sp, 1 + Math.random() * 0.8, i % 2 ? C_HOT : C_STORM2, 1.6, 0, 1.4, 0);
      }
    });
  }

  trail(x: number, y: number, tint: number): void {
    this.part(this.tDot, x + (Math.random() - 0.5) * 4, y + (Math.random() - 0.5) * 4, 0, -8, 0.3, tint, 0.8, 0, 0, 0);
  }

  dust(x: number, y: number): void {
    this.part(this.tDot, x, y - 1, (Math.random() - 0.5) * 14, -10, 0.32, 0x4a6a80, 0.9, 1.7, 1, 0, false, false);
  }

  update(dt: number): void {
    for (let i = this.timed.length - 1; i >= 0; i--) {
      const t = this.timed[i];
      t.t -= dt;
      if (t.t <= 0) {
        this.timed[i] = this.timed[this.timed.length - 1];
        this.timed.pop();
        t.fn();
      }
    }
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
      } else {
        p.s.scale.set(sc);
        if (p.spin) p.s.rotation += p.spin * dt;
      }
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
      const sc = t.s0 + (t.s1 - t.s0) * e;
      t.s.scale.set(sc, sc * t.ry);
      t.s.alpha = t.a0 + (t.a1 - t.a0) * k;
    }
    const ls = this.lobs;
    for (let i = ls.length - 1; i >= 0; i--) {
      const l = ls[i];
      l.t += dt;
      const k = Math.min(1, l.t / l.dur);
      l.s.position.set(l.x1 + (l.x2 - l.x1) * k, l.y1 + (l.y2 - l.y1) * k - Math.sin(k * Math.PI) * 70);
      l.s.rotation += dt * 14;
      if (k >= 1) {
        this.release(l.s);
        ls[i] = ls[ls.length - 1];
        ls.pop();
        this.flaskBreak(l.x2, l.y2, l.r);
      }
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
      const k = b.life / b.max;
      if (b.grow) b.g.alpha = 0.25 + (1 - k) * 0.75;
      else if (b.flicker) b.g.alpha = k > 0.6 ? 1 : k > 0.45 ? 0.45 : k > 0.3 ? 0.85 : k / 0.3;
      else b.g.alpha = k > 0.5 ? 1 : k * 2;
    }
    if (this.flashA > 0.01) {
      this.flashS.visible = true;
      this.flashS.alpha = this.flashA * 0.5;
      this.flashS.scale.set(42);
      this.flashA *= Math.max(0, 1 - dt * 9);
    } else this.flashS.visible = false;
  }
}

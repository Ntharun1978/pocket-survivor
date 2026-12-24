/**
 * The briar on the floor: standing thorn, thorn about to grow, and thorn that
 * a bloom would burn back.
 *
 * Cheap by design. The thicket is one pooled sprite per cell (all from one
 * atlas page, so one draw call) over three cached Graphics (dark ground with
 * its red edge, marked ground, ground a bloom would win back) that are rebuilt
 * only when the layout changes. Per frame only the cells that are growing or
 * burning are touched.
 */
import { Container, Graphics, Sprite } from 'pixi.js';
import type { Enemy } from '../../../../sim/types';
import type { ViewCtx } from '../../../types';
import { SPROUTS, TANGLES } from './art';
import { SR } from './data';
import type { SorrelArena } from './sim';

export const C_DANGER = 0xe0143f;
export const C_HOT = 0xfff0ee;
export const C_EMBER = 0xffa62e;
const C_BASE = 0x170c16;

interface Burn {
  s: Sprite;
  k: number;
  t: number;
  wait: number;
}

const GROW = 0.4;
const BURN = 0.55;

export class ThornField {
  private root = new Container();
  private pendG = new Graphics();
  private baseG = new Graphics();
  private winG = new Graphics();
  private wonG = new Graphics();
  private tangles = new Container();
  private sprouts = new Container();
  private free: Sprite[] = [];
  private freeSprout: Sprite[] = [];
  private cell: (Sprite | null)[] = [];
  private sprout: (Sprite | null)[] = [];
  private pendMax: Float32Array = new Float32Array(0);
  private grow: { k: number; t: number }[] = [];
  private burns: Burn[] = [];
  private has: Uint8Array = new Uint8Array(0);
  private pendOn: Uint8Array = new Uint8Array(0);
  private win: Uint8Array = new Uint8Array(0);
  private won: Uint8Array = new Uint8Array(0);
  private wonT = 0;
  private ver = -1;
  private bloomKey = -1;
  private burnAt: [number, number] | null = null;
  private n = 0;

  constructor(private ctx: ViewCtx) {
    this.tangles.sortableChildren = true;
    this.root.addChild(this.wonG, this.pendG, this.sprouts, this.baseG, this.tangles, this.winG);
    // the overgrowth marks and then plants some 350 cells at once: have the sprites ready before the fight
    for (let i = 0; i < 380; i++) {
      this.drop(this.tangles.addChild(new Sprite()));
      this.dropSprout(this.sprouts.addChild(new Sprite()));
    }
    this.winG.blendMode = 'add';
    this.wonG.blendMode = 'add';
    ctx.layers.decals.addChild(this.root);
  }

  /** The next cells to go are burning outward from here. */
  burnFrom(x: number, y: number): void {
    this.burnAt = [x, y];
  }

  reset(): void {
    for (let k = 0; k < this.cell.length; k++) {
      if (this.cell[k]) this.drop(this.cell[k]!);
      if (this.sprout[k]) this.dropSprout(this.sprout[k]!);
      this.cell[k] = this.sprout[k] = null;
    }
    for (const b of this.burns) this.drop(b.s);
    this.burns.length = this.grow.length = 0;
    this.has.fill(0);
    this.pendOn.fill(0);
    this.ver = this.bloomKey = -1;
    this.wonT = 0;
    for (const g of [this.pendG, this.baseG, this.winG, this.wonG]) g.clear();
  }

  private drop(s: Sprite): void {
    s.visible = false;
    this.free.push(s);
  }
  private dropSprout(s: Sprite): void {
    s.visible = false;
    this.freeSprout.push(s);
  }

  private take(pool: Sprite[], into: Container, tex: string): Sprite {
    const s = pool.pop() ?? into.addChild(new Sprite());
    const t = this.ctx.atlas.get(tex);
    s.texture = t;
    s.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
    s.visible = true;
    s.alpha = 1;
    s.tint = 0xffffff;
    return s;
  }

  /** `wither`: after her fall, thorn farther from the middle than this radius is gone (Infinity = all stands). */
  update(a: SorrelArena, blooms: Enemy[], dt: number, time: number, low: boolean, wither = Infinity): void {
    const n = a.n;
    if (this.n !== n) {
      this.n = n;
      this.cell = new Array(n * n).fill(null);
      this.sprout = new Array(n * n).fill(null);
      this.pendMax = new Float32Array(n * n);
      this.has = new Uint8Array(n * n);
      this.pendOn = new Uint8Array(n * n);
      this.win = new Uint8Array(n * n);
      this.won = new Uint8Array(n * n);
    }
    let key = blooms.length;
    for (const b of blooms) key = (key * 31 + b.id) | 0;
    const changed = a.ver !== this.ver || wither !== Infinity;
    if (changed) this.sync(a, low, wither);
    if (changed || key !== this.bloomKey) this.reward(a, blooms);
    this.ver = a.ver;
    this.bloomKey = key;

    // marked ground breathes; its shoots push up as the moment nears
    this.pendG.alpha = 0.78 + Math.sin(time * 14) * 0.22;
    for (let k = 0; k < n * n; k++) {
      const s = this.sprout[k];
      if (!s) continue;
      const p = 1 - Math.max(0, a.pend[k]) / this.pendMax[k];
      s.scale.set(this.flip(k) * (0.35 + p * 0.85), 0.2 + p * (0.9 + ((k * 11) % 7) * 0.06));
      s.rotation = Math.sin(time * 26 + k) * 0.07 * p;
      s.alpha = Math.min(1, 0.35 + p);
    }
    // new thorn bursts up and settles
    for (let i = this.grow.length - 1; i >= 0; i--) {
      const g = this.grow[i];
      const s = this.cell[g.k];
      g.t += dt;
      const u = g.t / GROW;
      if (!s || u >= 1) {
        if (s) s.scale.set(this.flip(g.k), 1);
        this.grow.splice(i, 1);
        continue;
      }
      const e = 1 - Math.pow(1 - u, 3) * Math.cos(u * 9);
      s.scale.set(this.flip(g.k) * (0.55 + 0.45 * e), 0.15 + 0.85 * e);
    }
    // burning thorn: white-orange, then char, then gone
    for (let i = this.burns.length - 1; i >= 0; i--) {
      const b = this.burns[i];
      b.t += dt;
      const u = (b.t - b.wait) / BURN;
      if (u < 0) continue;
      if (u >= 1) {
        this.drop(b.s);
        this.burns.splice(i, 1);
        continue;
      }
      if (b.t - dt < b.wait && (!low || b.k % 5 === 0) && b.k % 2 === 0) {
        const fx = this.ctx.fx;
        const at = this.ctx.atlas;
        fx.part(at.get('flame_a'), b.s.x + (Math.random() - 0.5) * 16, b.s.y - 6, 0, -46 - Math.random() * 40, 0.4 + Math.random() * 0.3, C_EMBER, 1.5, 0.3, 0.5, 0);
        if (!low) fx.part(at.get('dot'), b.s.x + (Math.random() - 0.5) * 26, b.s.y, (Math.random() - 0.5) * 40, -40 - Math.random() * 60, 0.9, 0x2a2026, 1.2, 0.5, 1, 0, false, false);
      }
      b.s.tint = u < 0.3 ? 0xffb45a : u < 0.6 ? 0xc65a34 : 0x5a4448;
      b.s.scale.set(this.flip(b.k) * (1 - u * 0.35), 1 - u * 0.75);
      b.s.alpha = 1 - u * u;
    }
    // reward: ground a bloom would win back glows like coals
    this.winG.alpha = 0.55 + Math.sin(time * 4.2) * 0.25;
    if (this.wonT > 0) {
      this.wonT -= dt;
      this.wonG.alpha = Math.max(0, this.wonT / 0.9) * 0.55;
      if (this.wonT <= 0) this.wonG.clear();
    }
  }

  private flip(k: number): number {
    return (k * 7) % 5 < 2 ? -1 : 1;
  }

  /** Brings the sprites and the cached shapes in line with the simulation. */
  private sync(a: SorrelArena, low: boolean, wither: number): void {
    const n = a.n;
    let shape = false;
    let mark = false;
    let burnt = 0;
    if (wither === Infinity) this.won.fill(0);
    for (let k = 0; k < n * n; k++) {
      const x = a.org + ((k % n) + 0.5) * a.cell;
      const y = a.org + (((k / n) | 0) + 0.5) * a.cell;
      const want = a.thorn[k] === 1 && (wither === Infinity || Math.hypot(x, y) < wither);
      if (want && !this.has[k]) {
        shape = true;
        this.has[k] = 1;
        const s = this.take(this.free, this.tangles, 'sorrel_tangle_' + ((k * 13 + ((k / n) | 0) * 5) % TANGLES));
        s.position.set(x + (((k * 37) % 9) - 4), y + (((k * 53) % 9) - 4) + 2);
        s.zIndex = y;
        s.rotation = (((k * 29) % 11) - 5) * 0.05;
        s.scale.set(this.flip(k) * 0.5, 0.1);
        this.cell[k] = s;
        this.grow.push({ k, t: 0 });
        if (!low || k % 4 === 0) this.ctx.fx.part(this.ctx.atlas.get('dot'), x, y, (Math.random() - 0.5) * 120, -60 - Math.random() * 90, 0.45, 0x33242a, 1.6, 0.6, 1, 420, false, false);
      } else if (!want && this.has[k]) {
        shape = true;
        this.has[k] = 0;
        const s = this.cell[k]!;
        this.cell[k] = null;
        this.won[k] = 1;
        burnt++;
        this.burns.push({ s, k, t: 0, wait: this.burnAt ? (Math.hypot(x - this.burnAt[0], y - this.burnAt[1]) / SR.burnR) * 0.28 : 0 });
      }
      const pend = wither === Infinity && a.pend[k] > 0;
      if (pend && !this.pendOn[k]) {
        mark = true;
        this.pendOn[k] = 1;
        this.pendMax[k] = Math.max(0.01, a.pend[k]);
        const s = this.take(this.freeSprout, this.sprouts, 'sorrel_sprout_' + (k % SPROUTS));
        s.position.set(x + (((k * 41) % 15) - 7), y + 4 + (((k * 23) % 13) - 6));
        this.sprout[k] = s;
      } else if (!pend && this.pendOn[k]) {
        mark = true;
        this.pendOn[k] = 0;
        this.dropSprout(this.sprout[k]!);
        this.sprout[k] = null;
      }
    }
    if (shape) {
      const g = this.baseG;
      g.clear();
      this.outline(a, this.has, g);
      g.stroke({ width: 11, color: 0x0a1a20, alpha: 0.28, cap: 'round' });
      this.fill(a, this.has, g);
      g.fill({ color: C_BASE, alpha: 0.96 });
      this.outline(a, this.has, g);
      g.stroke({ width: 4, color: 0xc4183e, alpha: 1, cap: 'round' });
    }
    if (mark) {
      const g = this.pendG;
      g.clear();
      this.fill(a, this.pendOn, g);
      g.fill({ color: C_DANGER, alpha: 0.3 });
      this.outline(a, this.pendOn, g);
      g.stroke({ width: 3, color: C_DANGER, alpha: 0.95, cap: 'round' });
    }
    if (burnt && wither === Infinity) {
      this.wonG.clear();
      this.fill(a, this.won, this.wonG);
      this.wonG.fill({ color: 0xffd48a, alpha: 0.8 });
      this.wonT = 0.9;
    }
    this.burnAt = null;
  }

  /** Marks the thorn each bloom would burn back, in ember. */
  private reward(a: SorrelArena, blooms: Enemy[]): void {
    const n = a.n;
    const g = this.winG;
    g.clear();
    let any = false;
    for (let k = 0; k < n * n; k++) {
      let w = 0;
      if (this.has[k]) {
        const x = a.org + ((k % n) + 0.5) * a.cell;
        const y = a.org + (((k / n) | 0) + 0.5) * a.cell;
        for (const b of blooms) if (Math.hypot(b.x - x, b.y - y) <= SR.burnR) w = 1;
        this.cell[k]!.tint = w ? 0xffb872 : 0xffffff;
      }
      this.win[k] = w;
      if (w) any = true;
    }
    if (!any) return;
    this.fill(a, this.win, g);
    g.fill({ color: 0xc85a12, alpha: 0.42 });
    this.outline(a, this.win, g);
    g.stroke({ width: 3, color: C_EMBER, alpha: 0.9, cap: 'round' });
  }

  // Marching squares between cell centres: the boundary runs along the true
  // cell edges with its corners cut, and two cells that meet only at a corner
  // stay apart (Wick can slip between them).

  private at(set: Uint8Array, i: number, j: number): number {
    return i < 0 || j < 0 || i >= this.n || j >= this.n ? 0 : set[j * this.n + i];
  }

  private walk(a: SorrelArena, set: Uint8Array, visit: (code: number, x: number, y: number) => void): void {
    for (let j = -1; j < this.n; j++)
      for (let i = -1; i < this.n; i++) {
        const code = this.at(set, i, j) | (this.at(set, i + 1, j) << 1) | (this.at(set, i + 1, j + 1) << 2) | (this.at(set, i, j + 1) << 3);
        if (code) visit(code, a.org + (i + 0.5) * a.cell, a.org + (j + 0.5) * a.cell);
      }
  }

  private fill(a: SorrelArena, set: Uint8Array, g: Graphics): void {
    const c = a.cell;
    const h = c / 2;
    // corners and edge middles of one square, clockwise from its top left
    const P: [number, number][] = [[0, 0], [h, 0], [c, 0], [c, h], [c, c], [h, c], [0, c], [0, h]];
    this.walk(a, set, (code, x, y) => {
      if (code === 5 || code === 10) {
        for (let q = 0; q < 4; q++) {
          if (!((code >> q) & 1)) continue;
          const m = [P[(q * 2 + 7) % 8], P[q * 2], P[(q * 2 + 1) % 8]];
          g.poly(m.flatMap(([px, py]) => [x + px, y + py]));
        }
        return;
      }
      const pts: number[] = [];
      for (let q = 0; q < 4; q++) {
        const inQ = (code >> q) & 1;
        const next = (code >> ((q + 1) % 4)) & 1;
        if (inQ) pts.push(x + P[q * 2][0], y + P[q * 2][1]);
        if (inQ !== next) pts.push(x + P[q * 2 + 1][0], y + P[q * 2 + 1][1]);
      }
      g.poly(pts);
    });
  }

  private outline(a: SorrelArena, set: Uint8Array, g: Graphics): void {
    const c = a.cell;
    const h = c / 2;
    const M: [number, number][] = [[h, 0], [c, h], [h, c], [0, h]];
    this.walk(a, set, (code, x, y) => {
      if (code === 15) return;
      const seg = (p: number, q: number): void => {
        g.moveTo(x + M[p][0], y + M[p][1]).lineTo(x + M[q][0], y + M[q][1]);
      };
      if (code === 5 || code === 10) {
        for (let q = 0; q < 4; q++) if ((code >> q) & 1) seg((q + 3) % 4, q);
        return;
      }
      let first = -1;
      for (let q = 0; q < 4; q++) {
        if (((code >> q) & 1) === ((code >> ((q + 1) % 4)) & 1)) continue;
        if (first < 0) first = q;
        else seg(first, q);
      }
    });
  }

  destroy(): void {
    this.root.destroy({ children: true, context: true });
    this.cell.length = this.sprout.length = this.free.length = this.freeSprout.length = this.burns.length = this.grow.length = 0;
  }
}

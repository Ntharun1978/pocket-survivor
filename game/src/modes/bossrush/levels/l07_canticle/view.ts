/**
 * How the Choir Rotunda and Canticle look and move.
 *
 * The fight is a memory game, so the floor speaks one small language and never
 * mixes its words:
 *  - shown (it is being sung to you): the cell turns to lit glass in its own
 *    colour, its glyph stands up large, and rings of sound roll through it.
 *    Then it goes dark again and must be remembered.
 *  - about to erupt: colour gives way to heat. White-orange, hatched, shaking,
 *    with a front that closes on the edges and lands when they meet.
 *  - held: the cell keeps its colour, dark and heavy, crossed by vibrating
 *    strings, edged in ember and marked with a fermata that runs down.
 * The board under the boss bar says which way the song will play ("In order",
 * "Reversed", "Together"), with a chevron stream and a playhead that run that
 * way. The saint's halo is a map of the hall: the pane of a cell lights with
 * the cell, so a cell that is off the screen can still be read.
 *
 * The saint is a puppet: robe and organ body, four arms, two bellows, twelve
 * wing pipes (each voice owns a pair), a halo and a head. In the third phase
 * it lifts its hem and walks away from its niche on four pipes.
 */
import { CanvasSource, Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, ViewCtx } from '../../../types';
import { arcPath } from '../../arc';
import type { LevelView, LevelViewDef } from '../../contract';
import { GOLD, PIPE_LEN, canticleGroundTile, canticleSprites, paintRotunda, rowPoly, sectorPoly } from './art';
import { type CantArena, type Entry, type Held, KIND } from './boss';
import { C, type Cell, HZ, ORGAN, R, ROW_W, VOICES, cellCentroid, cellDist, row, sameCell, secAngle } from './data';

const hex = (s: string): number => parseInt(s.slice(1), 16);
const VC = VOICES.map((v) => hex(v.color));
const VD = VOICES.map((v) => hex(v.deep));
const C_GOLD = hex(GOLD);
const C_GOLDL = 0xffe9a6;
const C_BACK = 0xcbb8ff;
const EMBER = 0xff4d1c;
const HOT = 0xffb066;
const WHITE = 0xfff6e2;
const INK = 0x1a0805;

/** The feet are drawn this far below the simulation centre. */
const FEET = 30;
/** How far the hem lifts when it walks on its pipes. */
const STILTS = 54;
/** Size of the puppet. */
const S = 1.06;
/** Seconds of the closing scene. */
const FALL = 2.6;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const mix = (a: number, b: number, t: number): number => {
  const f = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};

interface Beam {
  s: Sprite;
  t: number;
  dur: number;
  h: number;
}
interface Flash {
  pts: number[];
  v: number;
  t: number;
}
interface Loose {
  s: Sprite;
  vx: number;
  vy: number;
  spin: number;
  at: number;
  floor: number;
}
/** The song on the board. */
interface Song {
  id: number;
  mode: 'fwd' | 'rev' | 'all';
  entries: Entry[];
  t: number;
  over: number;
}

class CanticleView implements LevelView<CantArena> {
  enemyArt = { [KIND]: { frames: ['canticle_body'], fps: 1, bob: 0 } };
  eshotTex = 'canticle_orb';
  // floor
  private floorTex: Texture;
  private floor: Sprite;
  private rowsG = new Graphics();
  private cellG = new Graphics();
  private glowG = new Graphics();
  private edgeG = new Graphics();
  private orbG = new Graphics();
  private marks: Sprite[] = [];
  private markN = 0;
  private stalls: Sprite[] = [];
  private flames: Sprite[] = [];
  private niche: Sprite;
  private beams: Beam[] = [];
  private flashes: Flash[] = [];
  private polys = new Map<string, number[]>();
  private boxX = ORGAN.x;
  private boxY = ORGAN.y;
  private rowsK = 0;
  private rowsLike: Cell | null = null;
  private rowsT = 1;
  // the saint
  private pup = new Container();
  private shadow: Sprite;
  private rays: Sprite;
  private halo: Sprite;
  private haloG = new Graphics();
  private haloGlyphs: Sprite[] = [];
  private pipes: Sprite[] = [];
  private glows: Sprite[] = [];
  private bells: Sprite[] = [];
  private legs: Sprite[] = [];
  private arms: Sprite[] = [];
  private body: Sprite;
  private blink: Sprite;
  private head: Sprite;
  private aura: Sprite;
  private floorGlow: Sprite;
  /** How strongly each voice is sounding (pipes, halo pane). */
  private ring = [0, 0, 0, 0, 0, 0];
  private hotRing = [0, 0, 0, 0, 0, 0];
  private hit = 0;
  private strike = 0;
  private lift = 0;
  private spin = 0;
  private spinV = 0.15;
  private raise = 0;
  private sway = 0;
  private lastX = ORGAN.x;
  private woken = 0;
  // the board
  private board = new Container();
  private boardG = new Graphics();
  private lab: Sprite;
  private slotGlyphs: Sprite[] = [];
  private song: Song | null = null;
  private boardY = 226;
  private boardAt = 226;
  /** Seconds until a phase banner has cleared. */
  private bannerT = 0;
  private banner: HTMLElement | null = null;
  // the end
  private deadT = -1;
  private deadX = 0;
  private deadY = 0;
  private loose: Loose[] = [];
  private drawn = false;
  private songOn = false;
  private calm = false;
  private cull: Cull = { camX: 0, camY: 0, hw: 280, top: 500, bot: 600 };

  constructor(private ctx: ViewCtx) {
    const L = ctx.layers;
    const at = ctx.atlas;
    const mk = (tex: string, parent: Container, add = false): Sprite => {
      const t = at.get(tex);
      const s = new Sprite(t);
      s.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
      if (add) s.blendMode = 'add';
      parent.addChild(s);
      return s;
    };
    const cv = paintRotunda(1.2);
    this.floorTex = new Texture({ source: new CanvasSource({ resource: cv, resolution: 1.2, scaleMode: 'linear' }) });
    this.floor = new Sprite(this.floorTex);
    this.floor.anchor.set(0.5);
    L.decals.addChild(this.floor);
    L.decals.addChild(this.rowsG);
    L.groundFx.addChild(this.cellG);
    this.glowG.blendMode = 'add';
    L.groundFx.addChild(this.glowG);
    for (let i = 0; i < 18; i++) {
      const m = mk('canticle_glyph0', L.groundFx);
      m.visible = false;
      this.marks.push(m);
    }
    L.top.addChild(this.edgeG);
    L.top.addChild(this.orbG);
    // choir stalls stand round the rim (the south stays open so Wick is never hidden)
    for (let i = 0; i < 38; i++) {
      const a = (i / 38) * Math.PI * 2 + 0.05;
      const y = Math.sin(a) * (R + 34);
      const x = Math.cos(a) * (R + 34);
      if (y > R * 0.62 || (y < 0 && Math.abs(x) < 200)) continue;
      const s = mk('canticle_stall', L.ents);
      s.position.set(x, y + 14);
      s.zIndex = y + 14;
      s.scale.set(1.05);
      this.stalls.push(s);
      const f = mk('glow', L.add, true);
      f.tint = 0xffb45a;
      f.position.set(x, y - 50);
      this.flames.push(f);
    }
    this.niche = mk('canticle_niche', L.ents);
    this.niche.position.set(ORGAN.x, ORGAN.y + FEET - 16);
    this.niche.zIndex = ORGAN.y - 30;
    this.floorGlow = mk('glow', L.groundFx, true);
    this.floorGlow.tint = 0xffc46a;
    this.shadow = mk('canticle_shadow', L.groundFx);
    // the saint, back to front
    this.pup.sortableChildren = false;
    L.ents.addChild(this.pup);
    this.rays = mk('canticle_rays', this.pup);
    // outer pipes first, so the tall ones stand in front
    for (let k = 5; k >= 0; k--) {
      for (const s of [-1, 1]) {
        const i = k * 2 + (s < 0 ? 0 : 1);
        this.pipes[i] = mk('canticle_pipe' + k, this.pup);
        this.glows[i] = mk('canticle_pipeglow', this.pup, true);
        this.glows[i].tint = VC[k];
      }
    }
    this.halo = mk('canticle_halo', this.pup);
    this.pup.addChild(this.haloG);
    for (let k = 0; k < 6; k++) this.haloGlyphs.push(mk('canticle_glyph' + k, this.pup));
    for (let i = 0; i < 4; i++) this.legs.push(mk('canticle_leg', this.pup));
    for (let i = 0; i < 2; i++) this.bells.push(mk('canticle_bellows', this.pup));
    this.body = mk('canticle_body', this.pup);
    // a hit whitens the robe a little (never the whole saint: it is hit almost all the time)
    this.blink = mk('canticle_body_f', this.pup);
    this.blink.alpha = 0.5;
    this.blink.visible = false;
    for (let i = 0; i < 4; i++) this.arms.push(mk('canticle_arm', this.pup));
    this.head = mk('canticle_head', this.pup);
    this.aura = mk('glow', L.add, true);
    this.aura.tint = 0xffcf70;
    // shafts of light for the eruptions
    for (let i = 0; i < 44; i++) {
      const s = mk('canticle_beam', L.add, true);
      s.visible = false;
      this.beams.push({ s, t: 9, dur: 1, h: 1 });
    }
    // the hymn board
    L.screen.addChild(this.board);
    mk('canticle_board', this.board);
    this.board.addChild(this.boardG);
    for (let i = 0; i < 6; i++) {
      const s = mk('canticle_glyph0', this.board);
      s.scale.set(0.62);
      s.visible = false;
      this.slotGlyphs.push(s);
    }
    this.lab = mk('canticle_lab_fwd', this.board);
    this.lab.position.set(0, -20);
    this.board.visible = false;
    this.hidePuppet();
  }

  private hidePuppet(): void {
    this.pup.visible = false;
    this.shadow.visible = false;
    this.aura.visible = false;
    this.floorGlow.visible = false;
  }

  reset(_sim: Sim): void {
    this.deadT = -1;
    for (const l of this.loose) l.s.destroy();
    this.loose.length = 0;
    this.flashes.length = 0;
    for (const b of this.beams) {
      b.t = 9;
      b.s.visible = false;
    }
    this.song = null;
    this.board.visible = false;
    this.ring.fill(0);
    this.hotRing.fill(0);
    this.lift = this.rowsK = this.woken = 0;
    this.rowsLike = null;
    this.pup.alpha = 1;
    this.hidePuppet();
  }

  // ------------------------------------------------------------------ cells

  private poly(c: Cell): number[] {
    const key = c.g === 0 ? 's' + c.k : `r${c.k},${c.ux.toFixed(4)},${c.uy.toFixed(4)}`;
    let p = this.polys.get(key);
    if (!p) {
      if (this.polys.size > 60) this.polys.clear();
      p = c.g === 0 ? sectorPoly(c.k) : rowPoly(c.k, c.ux, c.uy);
      this.polys.set(key, p);
    }
    return p;
  }

  /** Where a cell's sign stands: near its middle, but on the screen whenever a good part of the cell is. */
  private spot(c: Cell): [number, number] {
    const q = this.cull;
    const x0 = q.camX - q.hw + 122;
    const x1 = q.camX + q.hw - 122;
    const y0 = q.camY - q.top + 400;
    const y1 = q.camY + q.bot - 170;
    const [mx, my] = cellCentroid(c);
    if (mx > x0 && mx < x1 && my > y0 && my < y1) return [mx, my];
    let best = Infinity;
    let bx = mx;
    let by = my;
    for (let i = 0; i <= 24; i++) {
      let x: number;
      let y: number;
      if (c.g === 0) {
        // down the middle of the wedge, no nearer the point than the sign is wide
        const a = secAngle(c.k);
        const r = 92 + i * 17;
        x = Math.cos(a) * r;
        y = Math.sin(a) * r;
      } else {
        const w = (i - 12) * 40;
        x = mx - c.uy * w;
        y = my + c.ux * w;
        if (Math.hypot(x, y) > R - 50) continue;
      }
      const off = Math.max(0, x0 - x) + Math.max(0, x - x1) + Math.max(0, y0 - y) + Math.max(0, y - y1);
      const d = off * 8 + Math.hypot(x - mx, y - my);
      if (d < best) {
        best = d;
        bx = x;
        by = y;
      }
    }
    return [bx, by];
  }

  /** Strokes a cell's edge over the effects, but never across the saint itself. */
  private edge(pts: number[], width: number, color: number, alpha: number): void {
    // under everything first, so the line runs on behind the saint
    this.cellG.poly(pts).stroke({ width, color, alpha });
    const g = this.edgeG;
    const x0 = this.boxX - 150;
    const x1 = this.boxX + 150;
    const y0 = this.boxY - 330;
    const y1 = this.boxY + FEET + 4;
    for (let i = 0; i < pts.length; i += 2) {
      const j = (i + 2) % pts.length;
      const ax = pts[i];
      const ay = pts[i + 1];
      const dx = pts[j] - ax;
      const dy = pts[j + 1] - ay;
      // the part of this side inside the box is left out
      let a = 0;
      let b = 1;
      let hit = true;
      for (const [d, o, lo, hi] of [[dx, ax, x0, x1], [dy, ay, y0, y1]]) {
        if (Math.abs(d) < 1e-6) {
          if (o < lo || o > hi) hit = false;
          continue;
        }
        const u = (lo - o) / d;
        const v = (hi - o) / d;
        a = Math.max(a, Math.min(u, v));
        b = Math.min(b, Math.max(u, v));
      }
      if (!hit || a >= b) g.moveTo(ax, ay).lineTo(pts[j], pts[j + 1]);
      else {
        if (a > 0) g.moveTo(ax, ay).lineTo(ax + dx * a, ay + dy * a);
        if (b < 1) g.moveTo(ax + dx * b, ay + dy * b).lineTo(pts[j], pts[j + 1]);
      }
    }
    g.stroke({ width, color, alpha, cap: 'round' });
  }

  private mark(tex: string, x: number, y: number, scale: number, tint: number, alpha: number): void {
    const s = this.marks[this.markN++];
    if (!s) return;
    const t = this.ctx.atlas.get(tex);
    if (s.texture !== t) {
      s.texture = t;
      s.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
    }
    s.visible = alpha > 0.01;
    s.position.set(x, y);
    s.scale.set(scale);
    s.tint = tint;
    s.alpha = alpha;
  }

  /** Stripes clipped to a convex polygon (the hatching of heat). */
  private hatch(g: Graphics, pts: number[], gap: number, off: number): void {
    const nx = Math.SQRT1_2;
    const ny = Math.SQRT1_2;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < pts.length; i += 2) {
      const d = pts[i] * nx + pts[i + 1] * ny;
      if (d < lo) lo = d;
      if (d > hi) hi = d;
    }
    for (let d = Math.ceil((lo - off) / gap) * gap + off; d < hi; d += gap) {
      let ax = 0;
      let ay = 0;
      let n = 0;
      for (let i = 0; i < pts.length && n < 2; i += 2) {
        const j = (i + 2) % pts.length;
        const d1 = pts[i] * nx + pts[i + 1] * ny - d;
        const d2 = pts[j] * nx + pts[j + 1] * ny - d;
        if (d1 * d2 >= 0 && !(d1 === 0 && d2 !== 0)) continue;
        const f = d1 / (d1 - d2);
        const x = pts[i] + (pts[j] - pts[i]) * f;
        const y = pts[i + 1] + (pts[j + 1] - pts[i + 1]) * f;
        if (n === 0) {
          ax = x;
          ay = y;
        } else g.moveTo(ax, ay).lineTo(x, y);
        n++;
      }
    }
  }

  /** Waves of sound inside a cell: out from the organ's side when played on, inward for a reprise. */
  private waves(g: Graphics, c: Cell, u: number, col: number, alpha: number, back: boolean): void {
    for (let i = 0; i < 3; i++) {
      let f = (u * 1.25 + i / 3) % 1;
      const a = alpha * Math.sin(f * Math.PI);
      if (back) f = 1 - f;
      if (c.g === 0) {
        const a0 = secAngle(c.k);
        arcPath(g, 0, 0, 40 + f * (R - 50), a0 - Math.PI / 6 + 0.02, a0 + Math.PI / 6 - 0.02).stroke({ width: 7, color: col, alpha: a });
      } else {
        const s = -R + (c.k + f) * ROW_W;
        const w = Math.sqrt(Math.max(0, R * R - s * s));
        g.moveTo(c.ux * s - c.uy * w, c.uy * s + c.ux * w).lineTo(c.ux * s + c.uy * w, c.uy * s - c.ux * w).stroke({ width: 6, color: col, alpha: a });
      }
    }
  }

  private drawShown(e: Entry, age: number, time: number, back: boolean): void {
    const env = clamp01(age / 0.07) * (1 - ease((age - C.light * 0.8) / 0.22));
    if (env <= 0) return;
    const p = this.poly(e.cell);
    const col = VC[e.voice];
    this.cellG.poly(p).fill({ color: VD[e.voice], alpha: 0.5 * env });
    this.glowG.poly(p).fill({ color: col, alpha: 0.5 * env });
    this.waves(this.glowG, e.cell, age / C.light, mix(col, 0xffffff, 0.45), 0.75 * env, back);
    this.edge(p, 5, mix(col, 0xffffff, 0.35), 0.95 * env);
    const [x, y] = this.spot(e.cell);
    const pop = 1 + 0.45 * Math.exp(-age * 9) + 0.03 * Math.sin(time * 9);
    this.mark('canticle_glyph' + e.voice, x, y, 2.7 * pop, mix(col, 0xffffff, 0.55), env);
    if (e.hold > 0) this.mark('canticle_fermata', x, y - 66, 1.05, 0xffffff, env);
  }

  private drawHot(e: Entry, p: number, time: number, chord: boolean): void {
    const pts = this.poly(e.cell);
    const [cx, cy] = cellCentroid(e.cell);
    // (with reduced flashes it turns white once and stays so)
    const beat = this.calm ? (p > 0.7 ? 1 : 0) : 0.5 + 0.5 * Math.sin(time * 24);
    const k = 0.45 + 0.55 * p;
    this.cellG.poly(pts).fill({ color: INK, alpha: 0.42 * k });
    this.cellG.poly(pts).fill({ color: EMBER, alpha: 0.2 + 0.16 * p });
    this.hatch(this.cellG, pts, 46, (time * 70) % 46);
    this.cellG.stroke({ width: 13, color: HOT, alpha: 0.24 + 0.3 * p });
    // the front that closes on the edges: it lands when they meet
    const q = Math.max(0.03, p);
    const inner: number[] = [];
    for (let i = 0; i < pts.length; i += 2) inner.push(cx + (pts[i] - cx) * q, cy + (pts[i + 1] - cy) * q);
    this.glowG.poly(inner).fill({ color: 0xff8a3a, alpha: 0.16 + 0.26 * p });
    this.edge(inner, 3, WHITE, 0.75);
    // the edge itself
    const j = p * 2.2;
    const jx = (Math.random() - 0.5) * j;
    const jy = (Math.random() - 0.5) * j;
    const outer = pts.map((v, i) => v + (i % 2 ? jy : jx));
    this.edge(outer, 11, INK, 0.7);
    this.edge(outer, 6, p > 0.55 && beat > 0.5 ? WHITE : EMBER, 1);
    const [x, y] = this.spot(e.cell);
    this.mark('canticle_glyph' + e.voice, x + jx * 2, y + jy * 2, chord ? 2.4 : 1.9 + 0.5 * p, mix(VC[e.voice], WHITE, 0.45 + 0.5 * p * beat), 1);
    if (e.hold > 0) this.mark('canticle_fermata', x, y - 62, 1.05, 0xffffff, 1);
  }

  private drawHeld(h: Held, now: number, time: number): void {
    const left = h.t1 - now;
    const dur = Math.max(0.1, h.t1 - h.t0);
    const col = VC[h.voice];
    const pts = this.poly(h.cell);
    const inn = clamp01((now - h.t0) / 0.25);
    // the last second gutters, so its end can be read
    const k = inn * (left < 1.1 ? (this.calm ? 0.4 + 0.5 * clamp01(left) : 0.55 + 0.45 * Math.sin(time * 22) * clamp01(left)) : 1);
    this.cellG.poly(pts).fill({ color: INK, alpha: 0.5 * inn });
    this.cellG.poly(pts).fill({ color: col, alpha: 0.27 * k });
    // strings that never stop
    const g = this.glowG;
    const amp = 7 + 3 * Math.sin(time * 7);
    const c = h.cell;
    for (let i = 0; i < 5; i++) {
      const f = (i + 0.5) / 5;
      const ph = Math.sin(time * (34 + i * 3) + i * 1.7) * amp;
      const n = 14;
      for (let j = 0; j <= n; j++) {
        const u = j / n;
        const wob = Math.sin(u * Math.PI * (3 + (i % 2))) * ph * Math.sin(u * Math.PI);
        let x: number;
        let y: number;
        if (c.g === 0) {
          const a = secAngle(c.k) - Math.PI / 6 + f * (Math.PI / 3);
          const r = 60 + u * (R - 70);
          x = Math.cos(a) * r - Math.sin(a) * wob;
          y = Math.sin(a) * r + Math.cos(a) * wob;
        } else {
          const s = -R + (c.k + f) * ROW_W;
          const w = Math.sqrt(Math.max(0, R * R - s * s)) * (u * 2 - 1);
          x = c.ux * (s + wob) - c.uy * w;
          y = c.uy * (s + wob) + c.ux * w;
        }
        if (j === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
    }
    g.stroke({ width: 4, color: mix(col, 0xffffff, 0.3), alpha: 0.6 * k });
    this.edge(pts, 9, INK, 0.75 * inn);
    this.edge(pts, 4.5, mix(EMBER, 0xffffff, 0.12), 0.95 * inn);
    // the fermata and the ring that runs down round it
    const [x, y] = this.spot(c);
    this.edgeG.circle(x, y, 34).fill({ color: INK, alpha: 0.78 });
    this.edgeG.circle(x, y, 34).stroke({ width: 5, color: mix(col, INK, 0.6), alpha: 1 });
    arcPath(this.edgeG, x, y, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp01(left / dur)).stroke({ width: 5, color: mix(col, 0xffffff, 0.3), alpha: 1 });
    this.heldMark(x, y - 2);
  }

  /** The fermata over a held cell (in the edge layer's own strokes, so it sits on its disc). */
  private heldMark(x: number, y: number): void {
    arcPath(this.edgeG, x, y + 7, 15, Math.PI, Math.PI * 2).stroke({ width: 5, color: WHITE });
    this.edgeG.circle(x, y + 5, 3.6).fill({ color: WHITE });
  }

  private floorPass(a: CantArena, dt: number, time: number): void {
    this.cellG.clear();
    this.glowG.clear();
    this.edgeG.clear();
    this.markN = 0;
    const now = a.t;
    this.boxX = a.bossX;
    this.boxY = a.bossY - this.lift * STILTS * 0.4;
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.t += dt;
      const u = f.t / 0.42;
      if (u >= 1) {
        this.flashes.splice(i, 1);
        continue;
      }
      const w = (1 - u) * (1 - u);
      this.glowG.poly(f.pts).fill({ color: mix(0xffffff, VC[f.v], ease(u * 2.2)), alpha: (this.calm ? 0.3 : 0.7) * w });
      this.edge(f.pts, 5 + 14 * u, mix(0xffffff, VC[f.v], u), 0.8 * w);
    }
    if (this.deadT < 0) {
      for (const h of a.held) this.drawHeld(h, now, time);
      for (const e of a.sched) {
        if (!e.hz || e.done) continue;
        const left = e.erupt - now;
        const chord = e.kind === HZ.chord;
        const warm = chord ? C.chordWarn : C.hot;
        if (left <= warm) this.drawHot(e, clamp01(1 - left / warm), time, chord);
        else this.drawShown(e, now - e.lit, time, e.kind === HZ.reprise);
      }
    }
    for (let i = this.markN; i < this.marks.length; i++) this.marks[i].visible = false;
    // rows: in the third phase the mosaic sleeps and six bands cross the hall
    const want = a.phase >= 3 && this.deadT < 0 ? 1 : 0;
    this.rowsK += (want - this.rowsK) * Math.min(1, dt * 2.5);
    this.floor.tint = mix(0xe6e0ea, 0x5a5264, this.rowsK);
    const like = a.like;
    if (like.g === 1 && (!this.rowsLike || !sameCell(row(0, like.ux, like.uy), row(0, this.rowsLike.ux, this.rowsLike.uy)))) {
      this.rowsLike = row(0, like.ux, like.uy);
      this.rowsT = 0;
    }
    this.rowsT = Math.min(1, this.rowsT + dt * 2.2);
    const g = this.rowsG;
    g.clear();
    if (this.rowsK > 0.02 && this.rowsLike) {
      const q = this.rowsK * (0.4 + 0.6 * ease(this.rowsT));
      const { ux, uy } = this.rowsLike;
      for (let k = 0; k < 6; k++) {
        const p = this.poly(row(k, ux, uy));
        g.poly(p).fill({ color: VD[k], alpha: 0.5 * q });
      }
      for (let k = 1; k < 6; k++) {
        const s = -R + k * ROW_W;
        const w = Math.sqrt(R * R - s * s) * ease(this.rowsT);
        g.moveTo(ux * s - uy * w, uy * s + ux * w).lineTo(ux * s + uy * w, uy * s - ux * w);
      }
      g.stroke({ width: 8, color: 0x0c0604, alpha: 0.85 * q });
      for (let k = 1; k < 6; k++) {
        const s = -R + k * ROW_W;
        const w = Math.sqrt(R * R - s * s) * ease(this.rowsT);
        g.moveTo(ux * s - uy * w, uy * s + ux * w).lineTo(ux * s + uy * w, uy * s - ux * w);
      }
      g.stroke({ width: 3, color: C_GOLD, alpha: 0.9 * q });
    }
    // the way it will walk
    if (a.walkTo && this.deadT < 0) {
      const [tx, ty] = a.walkTo;
      const dx = tx - a.bossX;
      const dy = ty - a.bossY;
      const d = Math.hypot(dx, dy);
      if (d > 30) {
        for (let s = 20 + ((time * 50) % 34); s < d - 10; s += 34) this.cellG.ellipse(a.bossX + (dx / d) * s, a.bossY + FEET + (dy / d) * s, 4.5, 3).fill({ color: C_GOLDL, alpha: 0.55 });
        this.cellG.ellipse(tx, ty + FEET, 60, 26).stroke({ width: 2.5, color: C_GOLDL, alpha: 0.5 });
      }
    }
  }

  // ------------------------------------------------------------------ board

  private boardPass(a: CantArena, dt: number, time: number): void {
    const s = this.song;
    const g = this.boardG;
    g.clear();
    for (const q of this.slotGlyphs) q.visible = false;
    if (!s || this.deadT >= 0) {
      this.board.visible = false;
      return;
    }
    s.t += dt;
    if (!s.entries.length) for (const e of a.sched) if (e.song === s.id) s.entries.push(e);
    const n = s.entries.length;
    const done = n > 0 && s.entries.every((e) => e.done);
    if (done) s.over += dt;
    if (s.over > 0.5 || (n === 0 && s.t > 0.5)) {
      this.song = null;
      this.board.visible = false;
      return;
    }
    const k = ease(s.t / 0.18) * (1 - ease((s.over - 0.15) / 0.35));
    this.board.visible = true;
    this.board.alpha = k;
    // while a phase banner is up, the board hangs below it
    const bn = this.banner;
    if (bn?.classList.contains('show') && !bn.classList.contains('out')) this.bannerT = 0.55;
    else this.bannerT -= dt;
    const low = bn && this.bannerT > 0 ? Math.max(this.boardY, bn.getBoundingClientRect().bottom + 38) : this.boardY;
    this.boardAt += (low - this.boardAt) * Math.min(1, dt * 9);
    this.board.position.set(this.ctx.renderer.width / 2, this.boardAt - (1 - k) * 14);
    this.board.scale.set(Math.min(1, (this.ctx.renderer.width - 24) / 228));
    const rev = s.mode === 'rev';
    const all = s.mode === 'all';
    const ink = rev ? C_BACK : all ? 0xff9a6a : C_GOLDL;
    // a stream of chevrons running the way the song will play
    const now = a.t;
    const showing = s.entries.some((e) => now < e.lit + C.light);
    if (!all) {
      const dir = rev ? -1 : 1;
      const v = showing ? 26 : 95;
      for (let x = -100 + ((time * v) % 25); x < 100; x += 25) {
        const cx = x * dir;
        const al = (showing ? 0.32 : 0.7) * (1 - Math.abs(x) / 118);
        g.moveTo(cx - 4 * dir, -9).lineTo(cx + 4 * dir, 0).lineTo(cx - 4 * dir, 9).stroke({ width: 3, color: ink, alpha: al });
      }
      // the big arrow stands where the song ends
      const ex = 98 * dir;
      const bob = Math.sin(time * 7) * 2 * dir;
      g.poly([ex + bob + 9 * dir, 0, ex + bob - 7 * dir, -12, ex + bob - 7 * dir, 12]).fill({ color: ink, alpha: 1 });
    }
    const gap = n > 1 ? Math.min(44, 150 / (n - 1)) : 0;
    let next = Infinity;
    let head = NaN;
    for (let i = 0; i < n; i++) {
      const e = s.entries[i];
      const x = (i - (n - 1) / 2) * (all ? 38 : gap);
      const sung = now >= e.lit;
      const live = (sung && now < e.lit + C.light) || (all && !e.done);
      const hot = !e.done && e.erupt - now <= (e.kind === HZ.chord ? C.chordWarn : C.hot);
      g.circle(x, 0, 10).fill({ color: INK, alpha: 1 });
      if (live || hot || (e.done && now - e.erupt < 0.35)) {
        g.circle(x, 0, 11.5).fill({ color: hot ? EMBER : VC[e.voice], alpha: 1 });
        const q = this.slotGlyphs[i];
        q.texture = this.ctx.atlas.get('canticle_glyph' + e.voice);
        q.position.set(x, 0);
        q.visible = true;
      } else if (e.done) g.circle(x, 0, 5).fill({ color: ink, alpha: 0.35 });
      else if (sung) g.circle(x, 0, 8).fill({ color: ink, alpha: 0.95 }); // sung, and now yours to remember
      g.circle(x, 0, 10).stroke({ width: 2, color: ink, alpha: sung ? 1 : 0.55 });
      if (!e.done && !all && !showing && e.erupt < next) {
        next = e.erupt;
        head = x;
      }
    }
    if (head === head) {
      const b = 13 + Math.abs(Math.sin(time * 9)) * 3;
      g.poly([head, b, head - 6, b + 9, head + 6, b + 9]).fill({ color: WHITE, alpha: 1 });
    }
    this.lab.texture = this.ctx.atlas.get(rev ? 'canticle_lab_rev' : all ? 'canticle_lab_all' : 'canticle_lab_fwd');
    this.lab.scale.set(1 + 0.35 * Math.exp(-s.t * 7));
  }

  private openBoard(a: CantArena | undefined, id: number, mode: Song['mode']): void {
    this.song = { id, mode, entries: [], t: 0, over: 0 };
    if (a) for (const e of a.sched) if (e.song === id) this.song.entries.push(e);
    // it hangs just under the boss bar, wherever the phone's notch pushed that
    const r = typeof document !== 'undefined' ? document.querySelector('.hud-boss')?.getBoundingClientRect() : null;
    this.banner = typeof document !== 'undefined' ? document.getElementById('banner') : null;
    this.boardY = (r && r.height > 0 ? r.bottom : 180) + 54;
  }

  // ------------------------------------------------------------------ frame

  private arena: CantArena | undefined;

  update(sim: Sim, a: CantArena, dt: number, cull: Cull, low: boolean, time: number): void {
    this.arena = a;
    this.cull = cull;
    this.calm = this.ctx.renderer.settings.reducedFlashes;
    if (a.defeated && this.deadT < 0) {
      this.deadT = 0;
      this.deadX = a.bossX;
      this.deadY = a.bossY;
      this.songOn = false;
      this.letGo();
    }
    if (this.deadT >= 0) this.deadT += dt;
    this.songOn = a.sched.length > 0;
    for (let k = 0; k < 6; k++) {
      this.ring[k] = Math.max(0, this.ring[k] - dt * 1.7);
      this.hotRing[k] = 0;
    }
    for (const e of a.sched) if (e.hz && !e.done && e.erupt - a.t <= (e.kind === HZ.chord ? C.chordWarn : C.hot)) this.hotRing[e.voice] = 1;
    for (const h of a.held) this.ring[h.voice] = Math.max(this.ring[h.voice], 0.55 + 0.1 * Math.sin(time * 30));
    this.floorPass(a, dt, time);
    this.boardPass(a, dt, time);
    this.orbs(sim, a, dt, low, time);
    for (const b of this.beams) {
      if (b.t >= b.dur) continue;
      b.t += dt;
      const u = clamp01(b.t / b.dur);
      b.s.visible = u < 1;
      b.s.scale.set(1.15 - 0.55 * u, b.h * (u < 0.22 ? ease(u / 0.22) : 1 + 0.12 * u));
      b.s.alpha = (1 - u) * 0.95;
    }
    for (let i = 0; i < this.flames.length; i++) {
      const f = this.flames[i];
      f.alpha = 0.34 + 0.08 * Math.sin(time * 11 + i * 2.3) + 0.05 * Math.sin(time * 27 + i);
      f.scale.set(0.9 + 0.08 * Math.sin(time * 9 + i));
    }
    // quiet notes drift up from the stalls while the hall listens
    if (!low && this.deadT < 0 && Math.random() < dt * 1.6) {
      const s = this.stalls[Math.floor(Math.random() * this.stalls.length)];
      this.note(s.x, s.y - 50, Math.floor(Math.random() * 6), 0.7);
    }
    if (this.deadT >= 0) this.fall(dt, time, low);
  }

  private note(x: number, y: number, v: number, size = 1): void {
    this.ctx.fx.part(this.ctx.atlas.get('canticle_quaver'), x, y, (Math.random() - 0.5) * 50, -50 - Math.random() * 40, 1.3, mix(VC[v], 0xffffff, 0.3), size, size * 0.6, 0.6, 0, false, false);
  }

  private orbs(sim: Sim, a: CantArena, dt: number, low: boolean, time: number): void {
    const g = this.orbG;
    g.clear();
    for (const o of a.orbs) {
      const s = sim.eshots.find((q) => q.id === o.id);
      if (!s) continue;
      const col = VC[o.voice];
      const waiting = o.age < o.launch;
      const ang = waiting ? Math.atan2(sim.hero.y - s.y, sim.hero.x - s.x) : o.a;
      const seek = !waiting && o.age < o.launch + C.orbSeek;
      // where it is heading
      const len = waiting ? 54 * clamp01(o.age / o.launch) : 84;
      for (let d = 20; d < len; d += 14) g.circle(s.x + Math.cos(ang) * d, s.y + Math.sin(ang) * d, 3.4 - d * 0.022).fill({ color: WHITE, alpha: 0.85 - d * 0.007 });
      g.circle(s.x, s.y, 15).stroke({ width: 5, color: INK, alpha: 0.7 });
      g.circle(s.x, s.y, 15).stroke({ width: 3, color: seek || waiting ? mix(EMBER, 0xffffff, 0.15) : 0xb8a890, alpha: 1 });
      if (waiting) arcPath(g, s.x, s.y, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp01(o.age / o.launch)).stroke({ width: 3, color: WHITE, alpha: 0.95 });
      this.ring[o.voice] = Math.max(this.ring[o.voice], waiting ? 0.6 : 0);
      if (!waiting && Math.random() < dt * (low ? 7 : 24)) this.ctx.fx.part(this.ctx.atlas.get('dot'), s.x, s.y, -s.vx * 0.15, -s.vy * 0.15, 0.7, col, 1.5, 0.2, 1, 0, false, true);
      if (!low && !waiting && Math.random() < dt * 3) this.note(s.x, s.y, o.voice, 0.7);
    }
    void time;
  }

  // ------------------------------------------------------------------ the saint

  private setTex(s: Sprite, name: string): void {
    const t = this.ctx.atlas.get(name);
    if (s.texture !== t) s.texture = t;
  }

  drawSpecial(e: Enemy, _sim: Sim, a: CantArena, dt: number, time: number): boolean {
    if (e.kind !== KIND) return false;
    if (this.deadT >= 0) return true;
    this.drawn = true;
    const intro = a.pose === 'intro';
    const it = intro ? a.introT : 9;
    this.hit = Math.max(0, this.hit - dt * 5);
    this.strike = Math.max(0, this.strike - dt * 3.2);
    // stilts: out of the niche in the third phase
    this.lift += ((a.phase >= 3 ? 1 : 0) - this.lift) * Math.min(1, dt * 2.4);
    const vx = dt > 0 ? (e.x - this.lastX) / dt : 0;
    this.lastX = e.x;
    const walking = a.walking && a.phase >= 3;
    const gait = walking ? time * 5.7 : 0;
    const bob = walking ? Math.abs(Math.sin(gait)) * 6 : 0;
    this.sway += ((walking ? Math.max(-0.07, Math.min(0.07, vx * 0.0006)) : 0) - this.sway) * Math.min(1, dt * 5);
    const breath = Math.sin(time * 1.9);
    const singing = a.pose === 'sing' || a.pose === 'chord' || a.pose === 'orbs' || walking;
    const playing = a.pose === 'play';
    const rise = ease((it - 0.1) / 1.6);
    const wake = ease((it - 2.35) / 0.4);
    const awake = intro ? wake : 1;
    const P = this.pup;
    P.visible = true;
    const x = e.x;
    const y = e.y + FEET;
    P.position.set(x, y);
    P.zIndex = y;
    P.scale.set(S);
    P.rotation = this.sway + (walking ? Math.sin(gait) * 0.022 : 0);
    P.tint = intro ? mix(0x2a2230, 0xffffff, Math.max(rise * 0.55, wake)) : e.freezeT > 0 ? 0x9fd8ff : 0xffffff;
    const up = -this.lift * STILTS - bob - (this.strike > 0 ? this.strike * 3 : 0);

    // which way the song runs: the wheel of rays turns that way
    const rev = this.song?.mode === 'rev';
    const want = this.song ? (rev ? -2.6 : this.song.mode === 'all' ? 0.2 : 2.0) : 0.15;
    this.spinV += (want - this.spinV) * Math.min(1, dt * 5);
    this.spin += this.spinV * dt;
    const hy = -232 + up + breath * 1.2 + (intro ? (1 - rise) * 60 : 0);
    const hs = intro ? 0.2 + 0.8 * ease((it - 2.2) / 0.35) : 1 + 0.05 * this.strike;
    this.rays.position.set(0, hy);
    this.rays.rotation = this.spin;
    this.rays.scale.set(hs * (0.94 + 0.03 * breath + 0.1 * this.strike));
    this.rays.tint = rev ? C_BACK : 0xffffff;
    this.rays.alpha = awake;
    this.halo.position.set(0, hy);
    this.halo.scale.set(hs);
    this.halo.alpha = awake;
    this.drawHalo(a, hy, hs, awake, time);

    // wings: each voice owns a pair; a sounding pipe jumps and shines
    for (let k = 0; k < 6; k++) {
      const w = intro ? ease((it - 0.42 * (k + 0.55)) / 0.3) : 1;
      const r = Math.max(this.ring[k], this.hotRing[k] * 0.5);
      for (const s of [-1, 1]) {
        const i = k * 2 + (s < 0 ? 0 : 1);
        const p = this.pipes[i];
        const ang = s * (0.2 + k * 0.215 + 0.018 * Math.sin(time * 1.9 - k * 0.7) + (singing || playing ? 0.05 : 0) + (walking ? 0.03 * Math.sin(gait + k) * s : 0)) * (0.35 + 0.65 * w);
        const kick = this.ring[k] * 13 + (this.hotRing[k] ? Math.sin(time * 50 + k) * 1.6 : 0);
        const bx = s * (17 + k * 6.5);
        const by = -96 + k * 9 + up;
        p.position.set(bx + Math.sin(ang) * kick, by - Math.cos(ang) * kick + (1 - w) * 90);
        p.rotation = ang;
        p.scale.set(1, 0.25 + 0.75 * w);
        p.visible = w > 0.02;
        this.setTex(p, 'canticle_pipe' + k);
        const gl = this.glows[i];
        gl.position.copyFrom(p.position);
        gl.rotation = ang;
        gl.scale.set(1.25, (PIPE_LEN[k] / 100) * p.scale.y);
        gl.alpha = Math.min(1, r * 1.15) * w;
        gl.visible = gl.alpha > 0.02;
        gl.tint = this.hotRing[k] && this.ring[k] < 0.3 ? HOT : VC[k];
      }
    }
    // bellows: its lungs. They fill on the breath before a song and work hard while it plays
    const lung = a.pose === 'sing' && a.poseT < C.lead ? 1 + 0.35 * ease(a.poseT / C.lead) : 1 + (playing ? 0.24 : 0.09) * Math.sin(time * (playing ? 10 : 1.9));
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      const b = this.bells[i];
      b.position.set(s * 60, -34 + up * 0.9);
      b.rotation = s * 0.32;
      b.scale.set(0.92, Math.max(0.3, i ? lung : 2.04 - lung) * (intro ? 0.35 + 0.65 * rise : 1));
      this.setTex(b, 'canticle_bellows');
    }
    // legs
    for (let i = 0; i < 4; i++) {
      const l = this.legs[i];
      l.visible = this.lift > 0.04;
      const phi = gait + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.5 : 0);
      const step = walking ? Math.sin(phi) : 0;
      l.position.set((i - 1.5) * 21, -14 + up + (walking ? -Math.max(0, Math.cos(phi)) * 9 : 0));
      l.rotation = -step * 0.3 - this.sway;
      l.scale.set(1.1, 0.35 + 0.85 * this.lift);
      this.setTex(l, 'canticle_leg');
    }
    this.body.position.set(0, up);
    this.body.scale.set(1 + 0.008 * breath, 1 + 0.012 * breath);
    this.blink.visible = e.flash > 0;
    this.blink.position.copyFrom(this.body.position);
    this.blink.scale.copyFrom(this.body.scale);

    // arms: the upper pair prays, opens to sing and strikes on every eruption; the lower pair never stops playing
    const open = singing ? 1 : playing ? 0.62 : 0;
    this.raise += (open - this.raise) * Math.min(1, dt * 7);
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? 1 : -1;
      const m = this.arms[i];
      this.setTex(m, 'canticle_arm');
      if (i < 2) {
        // the lower pair, on the keys
        const tap = playing || singing ? Math.sin(time * 13 + (i ? 1.8 : 0)) * 0.06 : Math.sin(time * 2.4 + i * 2) * 0.03;
        m.position.set(s * 31, -168 + up);
        m.rotation = s * (0.02 + tap);
        m.scale.set(s * 0.72, 0.76 + tap * 0.5);
        m.alpha = intro ? wake : 1;
      } else {
        const r = this.raise;
        const beat = this.strike;
        const base = 0.62 + (-2.35 - 0.62) * r + 0.05 * breath * r + beat * 1.25 * (playing || walking ? 1 : 0.2);
        // forward songs are led by one hand, a reprise by the other
        const lead = this.song && (rev ? s < 0 : s > 0) ? -0.24 * r : 0.08 * r;
        m.position.set(s * 39, -190 + up);
        m.rotation = s * (base + lead) * (intro ? wake : 1);
        m.scale.set(s, 0.94);
        m.alpha = intro ? wake : 1;
      }
    }
    // the head: bowed asleep, lifted to sing
    const mouth = singing || (playing && this.strike > 0.25) || (intro && it > 2.75);
    this.setTex(this.head, mouth ? 'canticle_head_sing' : 'canticle_head');
    const nod = singing ? -4 : 0;
    this.head.position.set(0, -199 + up + breath * 1.3 + nod + (intro ? (1 - wake) * 14 : 0));
    this.head.rotation = (intro ? (1 - wake) * 0.16 : 0) + Math.sin(time * 1.1) * 0.02 + (rev ? -0.1 : this.song?.mode === 'fwd' ? 0.05 : 0) * this.raise;
    this.head.scale.set(1.04);

    this.shadow.visible = true;
    this.shadow.position.set(x, y);
    this.shadow.scale.set(1 - 0.12 * this.lift, 1);
    this.aura.visible = true;
    this.aura.position.set(x, y + (hy - 10) * S);
    this.aura.scale.set(5 + 0.3 * breath + 2 * this.strike);
    this.aura.alpha = (0.16 + 0.22 * this.strike) * awake;
    this.floorGlow.visible = true;
    this.floorGlow.position.set(x, y + 8);
    this.floorGlow.scale.set(5.2, 2.2);
    this.floorGlow.alpha = 0.26 * awake;
    return true;
  }

  /** The rose window behind its head: a map of the hall, lit pane by pane. */
  private drawHalo(a: CantArena, hy: number, hs: number, alpha: number, time: number): void {
    const g = this.haloG;
    g.clear();
    g.position.set(0, hy);
    g.scale.set(hs);
    g.alpha = alpha;
    const rows = a.like.g === 1 && a.phase >= 3;
    const r = 62;
    const { ux, uy } = a.like;
    for (let k = 0; k < 6; k++) {
      let lit = 0;
      let hot = false;
      let held = false;
      for (const h of a.held) if (h.cell.k === k) held = true;
      for (const e of a.sched) {
        if (e.voice !== k || !e.hz || e.done) continue;
        if (e.erupt - a.t <= (e.kind === HZ.chord ? C.chordWarn : C.hot)) hot = true;
        else if (a.t - e.lit < C.light) lit = 1;
      }
      const col = hot ? (this.calm || Math.sin(time * 24) > 0 ? mix(EMBER, WHITE, this.calm ? 0.3 : 0.85) : EMBER) : lit ? mix(VC[k], 0xffffff, 0.3) : held ? VC[k] : mix(VD[k], VC[k], 0.12);
      const gl = this.haloGlyphs[k];
      if (rows) {
        const s0 = -r + (k / 6) * 2 * r;
        const s1 = s0 + (2 * r) / 6;
        const n = 6;
        const pts: number[] = [];
        for (let i = 0; i <= n; i++) {
          const s = s0 + ((s1 - s0) * i) / n;
          const w = Math.sqrt(Math.max(0, r * r - s * s));
          pts.push(ux * s - uy * w, uy * s + ux * w);
        }
        for (let i = n; i >= 0; i--) {
          const s = s0 + ((s1 - s0) * i) / n;
          const w = Math.sqrt(Math.max(0, r * r - s * s));
          pts.push(ux * s + uy * w, uy * s - ux * w);
        }
        g.poly(pts).fill({ color: col }).stroke({ width: 2, color: INK });
        const sm = (s0 + s1) / 2;
        const w = Math.sqrt(r * r - sm * sm) - 11;
        gl.position.set((ux * sm - uy * w) * hs, hy + (uy * sm + ux * w) * hs);
      } else {
        const c = secAngle(k);
        g.moveTo(0, 0).arc(0, 0, r, c - Math.PI / 6, c + Math.PI / 6).lineTo(0, 0).fill({ color: col }).stroke({ width: 2, color: INK });
        gl.position.set(Math.cos(c) * 48 * hs, hy + Math.sin(c) * 48 * hs);
      }
      gl.scale.set((lit || hot ? 0.62 : 0.46) * hs);
      gl.alpha = alpha * (lit || hot || held ? 1 : 0.5);
      gl.tint = lit || hot ? 0xffffff : mix(VC[k], 0xffffff, 0.3);
    }
  }

  // ------------------------------------------------------------------ the end

  /** The wings come loose: twelve pipes begin to fall, one breath apart. */
  private letGo(): void {
    this.song = null;
    this.pup.tint = 0xffffff;
    for (let i = 0; i < 12; i++) {
      const p = this.pipes[i];
      const k = i >> 1;
      const s = new Sprite(this.ctx.atlas.get('canticle_pipe' + k));
      const gp = this.pup.toGlobal(p.position);
      const lp = this.ctx.layers.ents.toLocal(gp);
      s.anchor.set(0.5, 0.5);
      const L = PIPE_LEN[k] / 2;
      s.position.set(lp.x + Math.sin(p.rotation) * L * S, lp.y - Math.cos(p.rotation) * L * S);
      s.rotation = p.rotation;
      s.scale.set(S);
      s.zIndex = this.deadY + FEET + 1 + i;
      this.ctx.layers.ents.addChild(s);
      const side = i % 2 ? 1 : -1;
      this.loose.push({ s, vx: side * (50 + k * 26), vy: -120 - Math.random() * 60, spin: side * (1.4 + Math.random() * 2), at: 0.15 + (5 - k) * 0.17 + (i % 2) * 0.07, floor: this.deadY + FEET + 6 + (k % 3) * 16 });
      p.visible = false;
      this.glows[i].visible = false;
    }
  }

  private fall(dt: number, time: number, low: boolean): void {
    const t = this.deadT;
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const x = this.deadX;
    const y = this.deadY + FEET;
    for (const l of this.loose) {
      if (t < l.at) continue;
      if (l.s.y < l.floor || l.vy < 0) {
        l.vy += 900 * dt;
        l.s.x += l.vx * dt;
        l.s.y += l.vy * dt;
        l.s.rotation += l.spin * dt;
        if (l.s.y >= l.floor && l.vy > 0) {
          l.s.y = l.floor;
          l.s.rotation = Math.PI / 2 + (l.s.rotation % 0.3);
          this.ctx.renderer.shake(2.5, 0.1);
          for (let i = 0; i < (low ? 2 : 5); i++) fx.part(at.get('spark'), l.s.x, l.s.y, (Math.random() - 0.5) * 240, -90 - Math.random() * 90, 0.4, C_GOLDL, 1, 0.2, 2, 300, true);
        }
      }
      l.s.alpha = 1 - ease((t - FALL) / 1.2);
    }
    // the last breath: the robe settles, the mask looks up, the window goes out pane by pane
    const sink = ease((t - 0.9) / 1.1);
    const out = 1 - ease((t - FALL) / 1);
    const P = this.pup;
    P.visible = out > 0;
    P.position.set(x + (t < 0.5 ? Math.sin(t * 70) * 3 * (1 - t * 2) : 0), y);
    P.rotation = 0;
    P.alpha = out;
    P.zIndex = y;
    const up = -this.lift * STILTS * (1 - sink);
    this.body.position.set(0, up);
    this.body.scale.set(1 + 0.22 * sink, 1 - 0.62 * sink);
    this.blink.visible = false;
    for (let i = 0; i < 4; i++) {
      this.arms[i].alpha = 1 - ease((t - 0.8) / 0.5);
      this.legs[i].alpha = 1 - sink;
      if (i > 1) this.arms[i].rotation *= 1 - Math.min(1, dt * 3);
    }
    for (const b of this.bells) b.scale.y = 0.9 * (1 - 0.8 * sink);
    const hy = -232 + up + sink * 96 - ease((t - 1.6) / 1) * 34;
    this.head.position.set(0, -199 + up + sink * 118);
    this.head.rotation = 0.22 * sink;
    this.setTex(this.head, t < 1.5 ? 'canticle_head_sing' : 'canticle_head');
    this.halo.position.set(0, hy);
    this.rays.position.set(0, hy);
    this.spin += dt * 2.2 * (1 - sink);
    this.rays.rotation = this.spin;
    this.rays.alpha = 1 - ease((t - 1.1) / 0.9);
    const g = this.haloG;
    g.clear();
    g.position.set(0, hy);
    g.scale.set(1);
    for (let k = 0; k < 6; k++) {
      const c = secAngle(k);
      const on = 1 - ease((t - 0.7 - k * 0.24) / 0.22);
      g.moveTo(0, 0).arc(0, 0, 62, c - Math.PI / 6, c + Math.PI / 6).lineTo(0, 0).fill({ color: mix(0x120a10, mix(VC[k], 0xffffff, 0.25), on) }).stroke({ width: 2, color: INK });
      this.haloGlyphs[k].position.set(Math.cos(c) * 48, hy + Math.sin(c) * 48);
      this.haloGlyphs[k].alpha = 0.25 + 0.75 * on;
      // and each voice is given back to the floor as its pane goes dark
      const f = clamp01((t - 0.7 - k * 0.24) / 0.3) * (1 - ease((t - 2.5) / 1.2));
      if (f > 0) this.glowG.poly(sectorPoly(k)).fill({ color: VC[k], alpha: 0.2 * f });
      if (!low && f > 0 && Math.random() < dt * 5) {
        const a = c + (Math.random() - 0.5);
        const r = 80 + Math.random() * 380;
        this.note(Math.cos(a) * r, Math.sin(a) * r, k, 1);
      }
    }
    this.aura.visible = t < FALL;
    this.aura.alpha = 0.4 * (1 - ease((t - 1.4) / 1));
    this.aura.scale.set(6 + 0.4 * Math.sin(time * 8));
    this.aura.position.set(x, y + hy);
    this.shadow.alpha = out;
    this.floorGlow.alpha = 0.26 * out;
    if (t > FALL + 1.3) this.hidePuppet();
  }

  endSpecial(): void {
    if (!this.drawn && this.deadT < 0) this.hidePuppet();
    this.drawn = false;
  }

  /** Everything the floor says is drawn from the schedule, so the shared marks stay away. */
  drawHazard(_g: Graphics, z: Hazard): boolean {
    return z.kind >= 700 && z.kind < 800;
  }

  focus(sim: Sim): [number, number] | null {
    if (this.deadT < 0 || this.deadT > FALL) return null;
    const h = sim.hero;
    return [this.deadX * 0.7 + h.x * 0.3, (this.deadY - 60) * 0.7 + h.y * 0.3];
  }

  /** The whole height of the saint, and the middle of the hall while a song is on: there every sector can be seen. */
  subjects(sim: Sim): [number, number][] {
    const b = sim.boss;
    if (!b) return [];
    const out: [number, number][] = [[b.x, b.y - 330 - this.lift * STILTS], [b.x, b.y + 20]];
    if (this.songOn) out.push([0, 60]);
    return out;
  }

  // ------------------------------------------------------------------ events

  private erupt(ev: { x: number; y: number; a: number; b: number }, low: boolean): void {
    const v = ev.a;
    const cell = this.cellFor(ev.x, ev.y, v);
    this.flashes.push({ pts: this.poly(cell), v, t: 0 });
    const n = low ? 5 : 12;
    const q = this.cull;
    let made = 0;
    for (const b of this.beams) {
      if (made >= n) break;
      if (b.t < b.dur) continue;
      // inside the cell and, when it can be, on the screen
      let x = 0;
      let y = 0;
      let ok = false;
      for (let k = 0; k < 10 && !ok; k++) {
        x = q.camX + (Math.random() * 2 - 1) * q.hw * 0.95;
        y = q.camY - q.top * 0.7 + Math.random() * (q.top * 0.7 + q.bot);
        ok = Math.hypot(x, y) < R - 20 && cellDist(cell, x, y) < -16;
      }
      made++;
      if (!ok) continue;
      b.t = -0.0001 - Math.random() * 0.06;
      b.dur = 0.36 + Math.random() * 0.16;
      b.h = 0.75 + Math.random() * 0.9;
      b.s.tint = made % 3 ? VC[v] : WHITE;
      b.s.position.set(x, y + 10);
      b.s.visible = false;
      if (!low) this.ctx.fx.part(this.ctx.atlas.get('spark'), x, y, (Math.random() - 0.5) * 90, -260 - Math.random() * 160, 0.5, mix(VC[v], 0xffffff, 0.4), 1.4, 0.2, 1.4, 300, true);
      if (made % 4 === 0) this.note(x, y - 30, v, 1.3);
    }
  }

  /** The cell an event speaks of (events carry the voice and the cell's middle). */
  private cellFor(x: number, y: number, v: number): Cell {
    const s: Cell = { g: 0, k: v, ux: 0, uy: 1 };
    const [cx, cy] = cellCentroid(s);
    if (Math.hypot(cx - x, cy - y) < 1) return s;
    const d = Math.hypot(x, y) || 1;
    const side = v < 3 ? -1 : 1;
    return row(v, (x / d) * side, (y / d) * side);
  }

  event(ev: SimEvent, _sim: Sim, low: boolean, calm: boolean): boolean {
    const Rr = this.ctx.renderer;
    const fx = this.ctx.fx;
    if (ev.t === 'hazardHit' && ev.kind >= 700 && ev.kind < 800) return true;
    if (ev.t === 'death' && ev.kind === KIND) return true;
    if (ev.t === 'bossDown') {
      Rr.shake(12, 0.7);
      if (!calm) fx.screenFlash(0.5, C_GOLDL, ev.x, ev.y - 150);
      fx.ring(ev.x, ev.y - 160, 230, C_GOLDL, 0.8);
      return true;
    }
    if (ev.t === 'bossPhase') return true;
    if (ev.t !== 'm') return false;
    const a = this.arena;
    switch (ev.k) {
      case 'cant_song':
        if (ev.a > 0) this.openBoard(a, a?.songN ?? 0, ev.b === 1 ? 'rev' : ev.b === 2 ? 'all' : 'fwd');
        return true;
      case 'cant_chord':
        this.openBoard(a, a?.songN ?? 0, 'all');
        for (const v of [ev.a, ev.b, ev.c]) this.ring[v] = 1;
        return true;
      case 'cant_march':
        this.openBoard(a, a?.songN ?? 0, 'fwd');
        return true;
      case 'cant_light':
        this.ring[ev.a] = 1;
        if (a) this.note(a.bossX + (Math.random() - 0.5) * 120, a.bossY - 230, ev.a, 1.3);
        return true;
      case 'cant_erupt':
        this.ring[ev.a] = 1;
        this.strike = 1;
        this.erupt(ev, low);
        Rr.shake(ev.b === HZ.chord || ev.b === HZ.sustain ? 5 : 3.5, 0.16);
        return true;
      case 'cant_wake': {
        const k = Math.min(5, ev.a - 1);
        this.ring[k] = 1;
        this.woken = ev.a;
        for (const s of [-1, 1]) for (let i = 0; i < (low ? 2 : 5); i++) fx.part(at(this.ctx, 'dot'), ev.x + s * (30 + k * 24), ev.y - 60, s * 30 * Math.random(), -80 - Math.random() * 60, 0.9, 0x8a7a68, 1.2, 3, 1.5, 0, false, false);
        return true;
      }
      case 'cant_orbs':
        this.strike = 0.5;
        return true;
      case 'cant_orbGo':
        fx.ring(ev.x, ev.y, 34, VC[ev.a], 0.3);
        return true;
      case 'cant_heldEnd':
        return true;
      case 'cant_step':
        Rr.shake(3, 0.12);
        fx.dust(ev.x - 34, ev.y + FEET + 8);
        fx.dust(ev.x + 34, ev.y + FEET + 8);
        fx.ring(ev.x + (ev.a % 2 ? 30 : -30), ev.y + FEET + 8, 44, 0xb09060, 0.35);
        return true;
      case 'cant_hush':
        return true;
      case 'cant_phase': {
        Rr.shake(10, 0.6);
        this.strike = 1;
        this.ring.fill(1);
        if (!calm) fx.screenFlash(0.35, C_GOLDL, ev.x, ev.y - 200);
        fx.ring(ev.x, ev.y - 200, 260, C_GOLDL, 0.7);
        for (let i = 0; i < (low ? 6 : 18); i++) this.note(ev.x + (Math.random() - 0.5) * 200, ev.y - 60 - Math.random() * 200, i % 6, 1.4);
        return true;
      }
      default:
        return false;
    }
  }

  destroy(): void {
    for (const l of this.loose) l.s.destroy();
    this.loose.length = 0;
    this.board.destroy({ children: true, context: true });
    this.pup.destroy({ children: true, context: true });
    for (const s of [...this.stalls, ...this.flames, ...this.marks]) s.destroy();
    for (const b of this.beams) b.s.destroy();
    for (const o of [this.floor, this.rowsG, this.cellG, this.glowG, this.edgeG, this.orbG, this.niche, this.shadow, this.aura, this.floorGlow]) o.destroy();
    this.floorTex.destroy(true);
    this.beams.length = this.marks.length = this.stalls.length = this.flames.length = 0;
    this.polys.clear();
  }
}

const at = (c: ViewCtx, n: string): Texture => c.atlas.get(n);

export const CANTICLE_VIEW: LevelViewDef<CantArena> = {
  background: 0x0c0705,
  sprites: canticleSprites,
  groundTile: canticleGroundTile,
  danger: { fill: EMBER, hot: WHITE },
  heroLight: { tint: 0xffd9a0, scale: 1.9, alpha: 0.24 },
  create: (ctx) => new CanticleView(ctx),
};

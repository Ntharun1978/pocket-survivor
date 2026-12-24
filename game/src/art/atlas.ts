import { CanvasSource, Rectangle, Texture } from 'pixi.js';
import type { Ctx } from './draw';

/**
 * A sprite is a function that paints itself with Canvas2D. (0,0) is the
 * sprite's anchor (usually the feet / centre); it may paint anywhere inside
 * the box [-ax*w, (1-ax)*w] x [-ay*h, (1-ay)*h], in world units.
 */
export interface SpriteDef {
  w: number;
  h: number;
  ax: number;
  ay: number;
  draw: (c: Ctx) => void;
  /** Also bake a white silhouette (name + '_f') used for hit flashes. A number is how white it goes (true = 1). */
  flash?: boolean | number;
  /** Radius of a soft ground shadow baked under the anchor (not in the flash copy). */
  shadow?: number;
}

export const ART_SCALE = 2;
const PAGE = 2048;
const PAD = 2;

export interface Atlas {
  tex: Record<string, Texture>;
  pages: HTMLCanvasElement[];
  get(name: string): Texture;
  has(name: string): boolean;
  /** Frees the textures and their canvases. */
  destroy(): void;
}

/**
 * What the game draws from: the core atlas (hero, shared powers, effects),
 * which lives as long as the app, and the atlas of whichever mode is being
 * played, which is built when that mode is entered and destroyed on leaving.
 */
export class AtlasSet implements Atlas {
  mode: Atlas | null = null;
  constructor(public core: Atlas) {}
  get tex(): Record<string, Texture> {
    return this.mode ? { ...this.core.tex, ...this.mode.tex } : this.core.tex;
  }
  get pages(): HTMLCanvasElement[] {
    return this.mode ? [...this.core.pages, ...this.mode.pages] : this.core.pages;
  }
  get(name: string): Texture {
    return this.mode?.tex[name] ?? this.core.tex[name] ?? this.core.tex.glow;
  }
  has(name: string): boolean {
    return (!!this.mode && name in this.mode.tex) || name in this.core.tex;
  }
  destroy(): void {
    this.mode?.destroy();
    this.mode = null;
  }
}

interface Placed {
  name: string;
  def: SpriteDef;
  page: number;
  x: number;
  y: number;
  pw: number;
  ph: number;
  flash: boolean;
}

export function buildAtlas(defs: Record<string, SpriteDef>): Atlas {
  // shelf packing, tallest first
  const items: Placed[] = [];
  for (const name of Object.keys(defs)) {
    const def = defs[name];
    const pw = Math.ceil(def.w * ART_SCALE);
    const ph = Math.ceil(def.h * ART_SCALE);
    items.push({ name, def, page: 0, x: 0, y: 0, pw, ph, flash: false });
    if (def.flash) items.push({ name: name + '_f', def, page: 0, x: 0, y: 0, pw, ph, flash: true });
  }
  items.sort((a, b) => b.ph - a.ph);
  let page = 0;
  let x = PAD;
  let y = PAD;
  let shelf = 0;
  for (const it of items) {
    if (x + it.pw + PAD > PAGE) {
      x = PAD;
      y += shelf + PAD;
      shelf = 0;
    }
    if (y + it.ph + PAD > PAGE) {
      page++;
      x = PAD;
      y = PAD;
      shelf = 0;
    }
    it.page = page;
    it.x = x;
    it.y = y;
    x += it.pw + PAD;
    if (it.ph > shelf) shelf = it.ph;
  }
  const pages: HTMLCanvasElement[] = [];
  const ctxs: Ctx[] = [];
  for (let p = 0; p <= page; p++) {
    const cv = document.createElement('canvas');
    cv.width = PAGE;
    cv.height = PAGE;
    pages.push(cv);
    ctxs.push(cv.getContext('2d')!);
  }
  const scratch = document.createElement('canvas');
  const sctx = scratch.getContext('2d')!;
  for (const it of items) {
    const c = ctxs[it.page];
    const paint = (target: Ctx, ox: number, oy: number) => {
      target.save();
      target.beginPath();
      target.rect(ox, oy, it.pw, it.ph);
      target.clip();
      target.translate(ox + it.def.ax * it.pw, oy + it.def.ay * it.ph);
      target.scale(ART_SCALE, ART_SCALE);
      target.lineJoin = 'round';
      target.lineCap = 'round';
      if (it.def.shadow && !it.flash) {
        const r = it.def.shadow;
        const g = target.createRadialGradient(0, 0, 0, 0, 0, r);
        g.addColorStop(0, 'rgba(2,3,10,0.5)');
        g.addColorStop(0.65, 'rgba(2,3,10,0.32)');
        g.addColorStop(1, 'rgba(2,3,10,0)');
        target.save();
        target.scale(1, 0.42);
        target.fillStyle = g;
        target.beginPath();
        target.arc(0, 0, r, 0, Math.PI * 2);
        target.fill();
        target.restore();
      }
      it.def.draw(target);
      target.restore();
    };
    if (!it.flash) {
      paint(c, it.x, it.y);
    } else {
      scratch.width = it.pw;
      scratch.height = it.ph;
      sctx.clearRect(0, 0, it.pw, it.ph);
      paint(sctx, 0, 0);
      const white = typeof it.def.flash === 'number' ? it.def.flash : 1;
      sctx.globalCompositeOperation = white < 1 ? 'source-atop' : 'source-in';
      sctx.fillStyle = white < 1 ? `rgba(255,255,255,${white})` : '#ffffff';
      sctx.fillRect(0, 0, it.pw, it.ph);
      sctx.globalCompositeOperation = 'source-over';
      c.drawImage(scratch, it.x, it.y);
    }
  }
  const sources = pages.map(
    (cv) => new CanvasSource({ resource: cv, resolution: ART_SCALE, scaleMode: 'linear', autoGenerateMipmaps: false }),
  );
  const tex: Record<string, Texture> = {};
  for (const it of items) {
    const t = new Texture({
      source: sources[it.page],
      frame: new Rectangle(it.x / ART_SCALE, it.y / ART_SCALE, it.pw / ART_SCALE, it.ph / ART_SCALE),
      defaultAnchor: { x: it.def.ax, y: it.def.ay },
    });
    tex[it.name] = t;
  }
  return {
    tex,
    pages,
    get(name: string): Texture {
      // an unknown name must never crash a frame: fall back to the soft glow
      return tex[name] ?? tex.glow;
    },
    has(name: string): boolean {
      return name in tex;
    },
    destroy(): void {
      for (const k of Object.keys(tex)) {
        tex[k].destroy(false);
        delete tex[k];
      }
      for (const s of sources) s.destroy();
      for (const cv of pages) cv.width = cv.height = 0; // hand the pixel memory back at once
      pages.length = 0;
    },
  };
}

/** Paints one sprite to its own canvas (used for DOM icons and the app icon). */
export function spriteToCanvas(def: SpriteDef, scale: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(def.w * scale);
  cv.height = Math.ceil(def.h * scale);
  const c = cv.getContext('2d')!;
  c.translate(def.ax * cv.width, def.ay * cv.height);
  c.scale(scale, scale);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  def.draw(c);
  return cv;
}

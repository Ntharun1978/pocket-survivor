// The Ten Wards as they are drawn. The mode's view is a thin shell around the
// current level's LevelView (contract.ts): only that level's sprites, ground
// and light are loaded, and they are swapped when the next level begins
// (Renderer.swapModeArt). The shell draws only its own powers and trophies,
// with Graphics and the core atlas, so nothing of it depends on a level.
import { Graphics } from 'pixi.js';
import type { SpriteDef } from '../../art/atlas';
import { seeded } from '../../art/draw';
import { hex, P } from '../../art/palette';
import { drawVignette } from '../../art/sprites';
import type { Sim } from '../../sim/sim';
import type { Enemy, Gem, Hazard, SimEvent } from '../../sim/types';
import type { Cull, EnemyArt, ModeView, ModeViewDef, ViewCtx } from '../types';
import { BR } from './art/icons';
import type { BossLevel, LevelView } from './contract';
import { BOSSRUSH, TROPHY } from './data';
import { br } from './state';

/** How far the fight camera may draw back (share of the ordinary scale). */
const ZOOM_FAR = 0.74;

const DEFAULT_LIGHT = { tint: hex(P.amber2), scale: 2.3, alpha: 0.42 };
const DEFAULT_DANGER = { fill: hex(P.danger), hot: hex(P.dangerHot) };

/** Bosses are large: a hit whitens them by half, so face and pose stay readable. */
function softFlash(defs: Record<string, SpriteDef>): Record<string, SpriteDef> {
  for (const d of Object.values(defs)) if (d.flash === true) d.flash = 0.5;
  return defs;
}

/** The Undercroft's own floor, shown when no level is on the field. */
export function stoneTile(size = 256): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d')!;
  const rnd = seeded(310);
  c.fillStyle = BR.stone0;
  c.fillRect(0, 0, size, size);
  const n = 4;
  const s = size / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const off = y % 2 ? s / 2 : 0;
      const px = x * s + off;
      const shade = 0.75 + rnd() * 0.25;
      c.fillStyle = `rgba(${Math.round(43 * shade)},${Math.round(42 * shade)},${Math.round(68 * shade)},1)`;
      for (const ox of [-size, 0]) c.fillRect(px + 2 + ox, y * s + 2, s - 4, s - 4);
    }
  }
  c.globalAlpha = 0.25;
  for (let i = 0; i < 40; i++) {
    c.fillStyle = rnd() < 0.5 ? BR.stone2 : BR.out;
    c.fillRect(rnd() * size, rnd() * size, 2 + rnd() * 6, 1 + rnd() * 2);
  }
  c.globalAlpha = 1;
  return cv;
}

interface Flash {
  k: string;
  x: number;
  y: number;
  a: number;
  b: number;
  c: number;
  t: number;
  dur: number;
}

class BossRushView implements ModeView {
  private lv: BossLevel | null = null;
  private lvView: LevelView | null = null;
  private ground: Graphics;
  private top: Graphics;
  /** One boss stands under every bolt here: its pose is the warning, so the lightning stays see-through. */
  readonly boltAlpha = 0.45;
  private flashes: Flash[] = [];
  /** When each foe last blinked white. */
  private flashAt = new Map<number, number>();
  /** Where the boss was last seen, so its fall stays in the frame. */
  private seen: [number, number] | null = null;
  private time = 0;

  constructor(private ctx: ViewCtx) {
    this.ground = new Graphics();
    this.top = new Graphics();
    ctx.layers.groundFx.addChild(this.ground);
    ctx.layers.add.addChild(this.top);
  }

  get enemyArt(): Record<string, EnemyArt> {
    return this.lvView?.enemyArt ?? {};
  }
  get eshotTex(): string {
    return this.lvView?.eshotTex ?? 'orb';
  }
  get heroLight(): { tint: number; scale: number; alpha: number } {
    return this.lv?.view.heroLight ?? DEFAULT_LIGHT;
  }
  get danger(): { fill: number; hot: number } {
    return this.lv?.view.danger ?? DEFAULT_DANGER;
  }

  /** The level that should be on screen: the one being fought, or the next one. */
  private wanted(sim: Sim): BossLevel | null {
    if (sim.mode.id !== BOSSRUSH || !sim.ms) return null;
    const st = br(sim);
    return st.level ?? st.order[st.idx] ?? null;
  }

  private follow(sim: Sim): void {
    const want = this.wanted(sim);
    if (want === this.lv) return;
    this.lvView?.destroy();
    this.lvView = null;
    this.flashes.length = 0;
    this.ctx.layers.rim.clear();
    this.lv = want;
    this.seen = null;
    const r = this.ctx.renderer;
    if (!want) {
      r.swapModeArt({ sprites: {}, groundTile: stoneTile(), vignette: drawVignette(), background: hex(BR.out) });
      return;
    }
    const v = want.view;
    r.swapModeArt({ sprites: softFlash(v.sprites()), groundTile: v.groundTile(), vignette: v.vignette ? v.vignette() : drawVignette(), background: v.background });
    this.lvView = v.create(this.ctx);
    this.lvView.reset(sim);
  }

  private arena(sim: Sim): unknown {
    if (sim.mode.id !== BOSSRUSH || !sim.ms) return undefined; // the level select: no run yet
    const st = br(sim);
    return st.lastCtx && st.lastCtx.sim === sim && st.level === this.lv ? st.lastCtx.a : undefined;
  }

  reset(sim: Sim): void {
    this.flashes.length = 0;
    this.seen = null;
    this.flashAt.clear();
    this.follow(sim);
    this.lvView?.reset(sim);
  }

  update(sim: Sim, dt: number, cull: Cull, low: boolean, time: number): void {
    this.time = time;
    this.follow(sim);
    const a = this.arena(sim);
    if (this.lvView && a !== undefined) this.lvView.update(sim, a, dt, cull, low, time);
    this.drawShell(sim, dt);
  }

  drawSpecial(e: Enemy, sim: Sim, dt: number, time: number): boolean {
    const a = this.arena(sim);
    if (!this.lvView?.drawSpecial || a === undefined) return false;
    // a late build lands a hit nearly every frame: the white hit-flash is a blink now and then, never a bleached boss
    const flash = e.flash;
    if (flash > 0) {
      const last = this.flashAt.get(e.id) ?? -1;
      if (time - last > 0.45 || time < last) this.flashAt.set(e.id, time);
      if (time - (this.flashAt.get(e.id) ?? 0) > 0.06) e.flash = 0;
    }
    const drawn = this.lvView.drawSpecial(e, sim, a, dt, time);
    e.flash = flash;
    return drawn;
  }

  endSpecial(): void {
    this.lvView?.endSpecial?.();
  }

  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    return !!this.lvView?.drawHazard && this.lvView.drawHazard(g, z, p, time);
  }

  hazardObject(z: Hazard, p: number, time: number) {
    return this.lvView?.hazardObject ? this.lvView.hazardObject(z, p, time) : null;
  }

  pickupTex(g: Gem): string {
    return this.lvView?.pickupTex ? this.lvView.pickupTex(g) : 'gem5';
  }

  focus(sim: Sim): [number, number] | null {
    return this.lvView?.focus ? this.lvView.focus(sim) : null;
  }

  /**
   * The fight's camera: Wick and the boss in one frame. It leans toward the
   * boss, draws back when they are far apart, keeps clear of the empty dark
   * beyond the rim, and never lets Wick near the edge of the screen.
   */
  camera(sim: Sim, view: { hw: number; top: number; bot: number }): { x: number; y: number; zoom: number; rate: number } {
    const h = sim.hero;
    const f = this.focus(sim);
    if (f) return { x: f[0], y: f[1], zoom: 0.92, rate: 2.2 };
    const st = sim.mode.id === BOSSRUSH && sim.ms ? br(sim) : null;
    const b = sim.boss;
    if (b) this.seen = [b.x, b.y - b.r * 0.6];
    if (!st || (!b && !this.seen)) return { x: h.x, y: h.y, zoom: 1, rate: 3 };
    const pts = (b && this.lvView?.subjects?.(sim)) || [this.seen!];
    let x0 = h.x;
    let x1 = h.x;
    let y0 = h.y;
    let y1 = h.y;
    for (const [x, y] of pts) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    // room for the HUD above and the thumb below
    const zoom = Math.max(this.lvView?.zoomFar ?? ZOOM_FAR, Math.min(1, (view.hw * 2) / (x1 - x0 + 210), (view.top + view.bot) / (y1 - y0 + 430)));
    const hw = view.hw / zoom;
    const top = view.top / zoom;
    const bot = view.bot / zoom;
    // the middle of the frame, given that the camera point sits above the screen's middle
    let x = (x0 + x1) / 2;
    let y = (y0 + y1) / 2 - (bot - top) / 2 - 40 / zoom;
    // (above the arena the HUD covers the dark anyway, so a boss on the north rim may pull the view up)
    const lim = st.arenaR * 0.62;
    const lx = Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(y) / (st.arenaR * 1.1)) ** 2)) * lim;
    x = Math.max(-lx, Math.min(lx, x));
    y = Math.max(-st.arenaR * 0.95, Math.min(st.arenaR * 0.5, y));
    const mx = hw - 74;
    x = Math.max(h.x - mx, Math.min(h.x + mx, x));
    y = Math.max(h.y - (bot - 150), Math.min(h.y + (top - 210), y));
    return { x, y, zoom, rate: 4.5 };
  }

  event(ev: SimEvent, sim: Sim, low: boolean, calm: boolean): boolean {
    if (ev.t === 'm') {
      const dur: Record<string, number> = { hook: 0.22, ward: 0.5, vigil: 0.45, bell: TROPHY.bellDelay, bellRing: 0.45, echo: 0.35, thorn: 0.3, sigil: 0.5, trophy: 0.9, shards: 0.4 };
      if (ev.k in dur) {
        if (!(low && this.flashes.length > 40)) this.flashes.push({ k: ev.k, x: ev.x, y: ev.y, a: ev.a, b: ev.b, c: ev.c, t: 0, dur: dur[ev.k] });
        if (ev.k === 'bellRing' || ev.k === 'ward') this.ctx.renderer.shake(ev.k === 'ward' ? 3 : 4, 0.15);
        return true;
      }
    }
    return !!this.lvView?.event && this.lvView.event(ev, sim, low, calm);
  }

  /** The mode's own powers and trophies, drawn over the level. */
  private drawShell(sim: Sim, dt: number): void {
    const g = this.ground;
    const t = this.top;
    g.clear();
    t.clear();
    if (sim.mode.id !== BOSSRUSH || !sim.ms) return;
    const st = br(sim);
    const h = sim.hero;
    const ward = h.skills.find((s) => s.id === 'wardbreaker');
    // the sigil on its mark
    if (ward && st.p.wardTarget && sim.phase !== 'defeat') {
      const e = sim.enemyById(st.p.wardTarget);
      if (e) {
        const col = hex(ward.evolved ? P.amber3 : BR.ward1);
        const r = e.r + 12;
        const spin = this.time * 1.4;
        g.circle(e.x, e.y, r).stroke({ width: 2, color: col, alpha: 0.55 });
        for (let i = 0; i < 6; i++) {
          const a = spin + (i / 6) * Math.PI * 2;
          g.moveTo(e.x + Math.cos(a) * (r - 4), e.y + Math.sin(a) * (r - 4) * 0.6).lineTo(e.x + Math.cos(a) * (r + 4), e.y + Math.sin(a) * (r + 4) * 0.6);
        }
        g.stroke({ width: 2, color: col, alpha: 0.8 });
        // hit-free stacks, as pips over the mark
        for (let i = 0; i < st.p.wardStacks; i++) t.circle(e.x - (st.p.wardStacks - 1) * 5 + i * 10, e.y - e.r - 20, 3).fill({ color: col, alpha: 0.9 });
      }
    }
    // the vigil flame gathering at his feet
    if (h.skills.some((s) => s.id === 'vigil') && st.p.vigil > 0.02) {
      const c = st.p.vigil;
      g.circle(h.x, h.y, 16 + c * 40).fill({ color: hex(P.amber1), alpha: 0.12 + c * 0.18 });
      g.circle(h.x, h.y, 16 + c * 40).stroke({ width: 2, color: hex(P.amber3), alpha: 0.3 + c * 0.5 });
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.t += dt;
      const p = f.t / f.dur;
      if (p >= 1) {
        this.flashes.splice(i, 1);
        continue;
      }
      const fade = 1 - p;
      switch (f.k) {
        case 'hook':
          t.moveTo(f.x, f.y).lineTo(f.a, f.b).stroke({ width: 3, color: hex(BR.bronze2), alpha: fade });
          t.circle(f.a, f.b, 6 + p * 8).stroke({ width: 2, color: hex(P.amber3), alpha: fade });
          break;
        case 'ward':
          t.circle(f.x, f.y, 14 + p * (40 + f.a * 8)).stroke({ width: 4 * fade + 1, color: hex(f.b ? P.amber3 : BR.ward2), alpha: fade });
          break;
        case 'sigil':
          t.circle(f.x, f.y, 40 - p * 20).stroke({ width: 2, color: hex(BR.ward1), alpha: fade });
          break;
        case 'vigil':
          t.circle(f.x, f.y, f.a * (0.4 + p * 0.6)).stroke({ width: 6 * fade + 1, color: hex(P.amber2), alpha: fade * (0.5 + f.b * 0.5) });
          g.circle(f.x, f.y, f.a * p).fill({ color: hex(P.amber1), alpha: fade * 0.25 });
          break;
        case 'bell': {
          // the warning ring of a friendly bell: it only hurts foes
          g.circle(f.x, f.y, f.a).stroke({ width: 2, color: hex(BR.ward1), alpha: 0.35 + p * 0.5 });
          g.circle(f.x, f.y, f.a * p).fill({ color: hex(BR.ward1), alpha: 0.12 });
          t.roundRect(f.x - 7, f.y - 26 + Math.sin(this.time * 18) * (p > 0.7 ? 2 : 0), 14, 14, 4).fill({ color: hex(BR.stone3), alpha: 0.9 });
          break;
        }
        case 'bellRing':
          t.circle(f.x, f.y, f.a * (0.6 + p * 0.6)).stroke({ width: 5 * fade + 1, color: hex(BR.ward2), alpha: fade });
          break;
        case 'echo':
          t.moveTo(f.x, f.y).lineTo(f.a, f.b).stroke({ width: 2, color: hex(BR.ward2), alpha: fade });
          t.circle(f.a, f.b, 10 + p * 14).stroke({ width: 2, color: hex(BR.ward1), alpha: fade });
          break;
        case 'thorn':
          t.star(f.x, f.y, 6, 12 + p * 10, 5).stroke({ width: 2, color: hex('#b9d47a'), alpha: fade });
          break;
        case 'trophy':
          t.circle(h.x, h.y - 20, 20 + p * 60).stroke({ width: 3, color: hex(P.gold), alpha: fade });
          break;
        case 'shards':
          t.circle(f.x, f.y, 10 + p * 30).stroke({ width: 2, color: hex(BR.ward2), alpha: fade * 0.7 });
          break;
        default:
          break;
      }
    }
  }

  destroy(): void {
    this.lvView?.destroy();
    this.lvView = null;
    this.lv = null;
    this.ground.destroy();
    this.top.destroy();
  }
}

export const BOSSRUSH_VIEW: ModeViewDef = {
  background: hex(BR.out),
  sprites: () => ({}),
  groundTile: () => stoneTile(),
  vignette: () => drawVignette(),
  create: (ctx) => new BossRushView(ctx),
};

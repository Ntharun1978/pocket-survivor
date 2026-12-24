import { Application, CanvasSource, Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { AtlasSet, buildAtlas, type SpriteDef } from '../art/atlas';
import { hex, P } from '../art/palette';
import type { ModeView, ModeViewDef } from '../modes/types';
import type { Sim } from '../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../sim/types';
import { Fx } from './fx';
import { HeroView } from './hero';

// The core atlas: every `*SPRITES` record exported from src/art (the hero, the
// shared powers, effects, pickups). A mode's own sprites live in its folder
// and are loaded with it.
const artModules = import.meta.glob('../art/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;
export const ALL_SPRITES: Record<string, SpriteDef> = {};
for (const m of Object.values(artModules)) {
  for (const [k, v] of Object.entries(m)) {
    if (k.endsWith('SPRITES') && v && typeof v === 'object') Object.assign(ALL_SPRITES, v);
  }
}

export interface RenderSettings {
  shake: boolean;
  reducedFlashes: boolean;
  reducedEffects: boolean;
}

type V = Sprite & { _stamp?: number; _new?: boolean; _tex?: string };

export class Renderer {
  app = new Application();
  atlas!: AtlasSet;
  fx!: Fx;
  /** The world of the mode being played (null between modes, on the menu). */
  mv: ModeView | null = null;
  private groundTex: Texture | null = null;
  private vignetteTex: Texture | null = null;
  settings: RenderSettings = { shake: true, reducedFlashes: false, reducedEffects: false };

  private ground!: TilingSprite;
  private world = new Container();
  private decals = new Container();
  private groundFx = new Container();
  private rim = new Graphics();
  private rimDecor = new Container();
  private screenFx = new Container();
  private heroTop = new Container();
  private gemLayer = new Container();
  private ents = new Container();
  private shotLayer = new Container();
  private addLayer = new Container();
  private tele = new Graphics();
  private teleSprites = new Container();
  private bars = new Graphics();
  private vignette!: Sprite;
  private heroLight!: Sprite;
  hero!: HeroView;

  private enemyViews = new Map<number, V>();
  private enemyFree: V[] = [];
  private gemViews = new Map<number, V>();
  private gemFree: V[] = [];
  private shotViews = new Map<number, V>();
  private shotFree: V[] = [];
  private poolViews = new Map<number, V>();
  private poolFree: V[] = [];
  private eshotViews = new Map<number, V>();
  private eshotFree: V[] = [];
  private hazViews = new Map<number, V>();
  private hazFree: V[] = [];
  private mothViews: Sprite[] = [];
  private wispViews: Sprite[] = [];
  private stamp = 0;

  width = 400;
  height = 800;
  scale = 1;
  camX = 0;
  camY = 0;
  /** Extra zoom a mode's camera asks for (always 1 for modes that do not). */
  private zoom = 1;
  private shakeT = 0;
  private shakeAmp = 0;
  private time = 0;
  private stepT = 0;
  /** Set when the hero takes a step; the game plays a footstep. */
  stepped = false;
  /** Fraction of the screen height where the hero sits (above centre, clear of the thumb). */
  readonly heroAnchorY = 0.44;

  async init(canvas: HTMLCanvasElement, width: number, height: number, resolution: number): Promise<void> {
    await this.app.init({
      canvas,
      width,
      height,
      resolution,
      autoDensity: true,
      antialias: false,
      backgroundColor: hex(P.night0),
      preference: 'webgl',
      powerPreference: 'high-performance',
      autoStart: false,
      sharedTicker: false,
    });
    this.app.ticker.stop();
    this.atlas = new AtlasSet(buildAtlas(ALL_SPRITES));

    this.ground = new TilingSprite({ texture: Texture.EMPTY, width, height });
    this.ground.visible = false;
    this.app.stage.addChild(this.ground);

    this.app.stage.addChild(this.world);
    this.ents.sortableChildren = true;
    this.world.addChild(
      this.decals,
      this.rim,
      this.rimDecor,
      this.groundFx,
      this.gemLayer,
      this.ents,
      this.shotLayer,
      this.addLayer,
      this.heroTop,
      this.tele,
      this.teleSprites,
      this.bars,
    );
    this.hero = new HeroView(this.atlas);
    // Wick is drawn over the glow of every effect, so the eye never loses him in a storm
    this.heroTop.addChild(this.hero.root);
    this.heroLight = new Sprite(this.atlas.get('glow'));
    this.heroLight.blendMode = 'add';
    this.heroLight.tint = hex(P.amber2);
    this.addLayer.addChild(this.heroLight);

    this.fx = new Fx(this.atlas, this.groundFx, this.addLayer, this.shotLayer);

    this.app.stage.addChild(this.screenFx);
    this.vignette = new Sprite(Texture.EMPTY);
    this.vignette.anchor.set(0.5);
    this.vignette.visible = false;
    this.app.stage.addChild(this.vignette);
    this.resize(width, height, resolution);
  }

  // ---------------------------------------------------------- mode content

  /**
   * Builds one mode's world: its sprite atlas, ground, light and scenery.
   * Only one mode is ever loaded; entering another releases the first.
   */
  loadMode(def: ModeViewDef): void {
    this.unloadMode();
    this.atlas.mode = buildAtlas(def.sprites());
    this.groundTex = new Texture({ source: new CanvasSource({ resource: def.groundTile(), resolution: 2, addressMode: 'repeat' }) });
    this.ground.texture = this.groundTex;
    this.ground.visible = true;
    this.vignetteTex = new Texture({ source: new CanvasSource({ resource: def.vignette() }) });
    this.vignette.texture = this.vignetteTex;
    this.vignette.visible = true;
    this.app.renderer.background.color = def.background;
    this.mv = def.create({
      atlas: this.atlas,
      fx: this.fx,
      renderer: this,
      layers: {
        decals: this.decals,
        rim: this.rim,
        rimDecor: this.rimDecor,
        groundFx: this.groundFx,
        ents: this.ents,
        shots: this.shotLayer,
        add: this.addLayer,
        top: this.heroTop,
        screen: this.screenFx,
      },
    });
    this.fx.boltAlpha = this.mv.boltAlpha ?? 1;
  }

  /** Releases the loaded mode's textures, scenery and pooled sprites. */
  unloadMode(): void {
    if (!this.mv && !this.atlas.mode) return;
    this.releasePooled();
    this.rim.clear();
    this.mv?.destroy();
    this.mv = null;
    this.ground.texture = Texture.EMPTY;
    this.ground.tint = 0xffffff;
    this.ground.visible = false;
    this.vignette.texture = Texture.EMPTY;
    this.vignette.visible = false;
    this.groundTex?.destroy(true);
    this.vignetteTex?.destroy(true);
    this.groundTex = this.vignetteTex = null;
    this.atlas.mode?.destroy();
    this.atlas.mode = null;
  }

  /** Pooled views are sized by the busiest moment of the mode that used them: none of them outlive it. */
  private releasePooled(): void {
    this.fx.purge();
    for (const [map, free] of this.pools()) {
      for (const v of map.values()) v.destroy();
      for (const v of free) v.destroy();
      map.clear();
      free.length = 0;
    }
    for (const v of [...this.mothViews, ...this.wispViews]) v.destroy();
    this.mothViews.length = 0;
    this.wispViews.length = 0;
    this.tele.clear();
    this.bars.clear();
  }

  /**
   * Replaces the loaded mode's sprites (and, when given, its ground, light
   * and background) while its view lives on: a mode made of separate
   * encounters keeps only the one being played in memory. Pooled sprites go
   * first, since they may show textures of the old atlas. The mode's view
   * must drop its own sprites of the old atlas before calling this.
   */
  swapModeArt(art: { sprites: Record<string, SpriteDef>; groundTile?: HTMLCanvasElement; vignette?: HTMLCanvasElement; background?: number }): void {
    this.releasePooled();
    this.atlas.mode?.destroy();
    this.atlas.mode = buildAtlas(art.sprites);
    if (art.groundTile) {
      const old = this.groundTex;
      this.groundTex = new Texture({ source: new CanvasSource({ resource: art.groundTile, resolution: 2, addressMode: 'repeat' }) });
      this.ground.texture = this.groundTex;
      this.ground.tint = 0xffffff;
      this.ground.visible = true;
      old?.destroy(true);
    }
    if (art.vignette) {
      const old = this.vignetteTex;
      this.vignetteTex = new Texture({ source: new CanvasSource({ resource: art.vignette }) });
      this.vignette.texture = this.vignetteTex;
      this.vignette.visible = true;
      old?.destroy(true);
    }
    if (art.background !== undefined) this.app.renderer.background.color = art.background;
  }

  private pools(): [Map<number, V>, V[]][] {
    return [
      [this.enemyViews, this.enemyFree],
      [this.gemViews, this.gemFree],
      [this.shotViews, this.shotFree],
      [this.poolViews, this.poolFree],
      [this.eshotViews, this.eshotFree],
      [this.hazViews, this.hazFree],
    ];
  }

  /** Counts of live display objects and textures, for the leak test. */
  census(): { textures: number; modeLoaded: boolean; pooled: number; children: number } {
    let pooled = 0;
    for (const [map, free] of this.pools()) pooled += map.size + free.length;
    const count = (c: Container): number => c.children.reduce((n, k) => n + 1 + (k instanceof Container ? count(k) : 0), 0);
    return { textures: Object.keys(this.atlas.mode?.tex ?? {}).length, modeLoaded: !!this.mv, pooled, children: count(this.app.stage) };
  }

  resize(width: number, height: number, resolution: number): void {
    this.width = width;
    this.height = height;
    this.app.renderer.resolution = resolution;
    this.app.renderer.resize(width, height);
    // Show the same amount of world on every aspect ratio.
    this.scale = Math.sqrt((width * height) / (420 * 880));
    this.ground.width = width;
    this.ground.height = height;
    this.vignette.scale.set((Math.max(width, height * 0.9) / 256) * 1.9, (height / 256) * 1.75);
  }

  /** Tints the repeating ground (a mode may shift its light as a run goes on). */
  setGroundTint(tint: number): void {
    this.ground.tint = tint;
  }

  /** Half extents of the visible world, for the simulation's spawn logic. */
  viewHalf(): { hw: number; hh: number } {
    return { hw: this.width / 2 / this.scale, hh: (this.height * (1 - this.heroAnchorY)) / this.scale };
  }

  shake(amp: number, t = 0.25): void {
    if (!this.settings.shake) return;
    if (amp > this.shakeAmp) this.shakeAmp = amp;
    this.shakeT = Math.max(this.shakeT, t);
  }

  toScreen(wx: number, wy: number): { x: number; y: number } {
    return {
      x: this.width / 2 + (wx - this.camX) * this.scale * this.zoom,
      y: this.height * this.heroAnchorY + (wy - this.camY) * this.scale * this.zoom,
    };
  }

  applySettings(): void {
    this.fx.maxParts = this.settings.reducedEffects ? 180 : 560;
  }

  reset(sim: Sim): void {
    this.camX = sim.hero.x;
    this.camY = sim.hero.y;
    this.zoom = 1;
    this.fx.clear();
    this.mv?.reset(sim);
    this.hero.reset();
    this.stamp++;
    this.sweep(this.enemyViews, this.enemyFree);
    this.sweep(this.gemViews, this.gemFree);
    this.sweep(this.shotViews, this.shotFree);
    this.sweep(this.poolViews, this.poolFree);
    this.sweep(this.eshotViews, this.eshotFree);
    this.sweep(this.hazViews, this.hazFree);
    this.tele.clear();
    this.bars.clear();
  }

  handleEvents(events: SimEvent[], sim: Sim): void {
    const fx = this.fx;
    const low = this.settings.reducedEffects;
    const calm = this.settings.reducedFlashes;
    const h = sim.hero;
    for (const ev of events) {
      if (this.mv?.event && this.mv.event(ev, sim, low, calm)) continue;
      switch (ev.t) {
        case 'boltCharge':
          fx.boltCharge(ev.x, ev.y, ev.big > 0);
          break;
        case 'bolt':
          fx.bolt(ev.x, ev.y, ev.big > 0, ev.evolved, ev.r, low);
          if (ev.big > 0) {
            this.shake(9, 0.35);
            if (!calm) fx.screenFlash(0.5, hex(P.storm3), ev.x, ev.y);
          } else this.shake(1.8, 0.1);
          break;
        case 'arc':
          fx.arc(ev.x1, ev.y1, ev.x2, ev.y2, ev.ground);
          break;
        case 'hit':
          if (ev.big && !low) fx.hitSpark(ev.x, ev.y);
          break;
        case 'death':
          fx.death(ev.x, ev.y, ev.r, low);
          break;
        case 'gem':
          fx.pickup(ev.x, ev.y, ev.kind === 1 ? -1 : ev.value);
          break;
        case 'heroHurt':
          this.shake(6, 0.2);
          fx.hurt(h.x, h.y);
          if (!calm) fx.screenFlash(0.28, hex(P.danger), h.x, h.y);
          break;
        case 'levelup':
          this.hero.levelUp();
          fx.levelUp(h.x, h.y);
          break;
        case 'lamp':
          fx.lampLit(ev.x, ev.y);
          break;
        case 'evolve':
          this.hero.levelUp();
          fx.evolve(h.x, h.y);
          this.shake(7, 0.4);
          break;
        case 'cast':
          fx.cast(ev.skill, this.hero.lanternX, this.hero.lanternY, ev.a);
          break;
        case 'shotEnd':
          fx.shotEnd(ev.x, ev.y, ev.r);
          break;
        case 'ring':
          if (ev.kind === 'bell') fx.bellRing(ev.x, ev.y, ev.r);
          else if (ev.kind === 'roar') {
            fx.ring(ev.x, ev.y, ev.r, hex(P.rim), 0.7);
            this.shake(10, 0.6);
          } else fx.ring(ev.x, ev.y, ev.r, hex(P.amber2), 0.45);
          break;
        case 'beam':
          if (ev.charge > 0) fx.beamCharge(ev.x1, ev.y1, ev.x2, ev.y2, ev.w, ev.charge);
          else {
            fx.beamFire(ev.x1, ev.y1, ev.x2, ev.y2, ev.w, low);
            this.shake(5, 0.2);
          }
          break;
        case 'flask':
          fx.flask(ev.x1, ev.y1, ev.x2, ev.y2, ev.r, ev.delay);
          break;
        case 'wispHit':
          fx.wispHit(ev.x, ev.y);
          break;
        case 'flashfire':
          fx.flashfire(ev.x, ev.y, ev.r, low);
          this.shake(7, 0.3);
          if (!calm) fx.screenFlash(0.3, hex(P.storm1), ev.x, ev.y);
          break;
        case 'shatter':
          fx.shatter(ev.x, ev.y);
          break;
        case 'hazardHit':
          fx.hazardHit(ev.x, ev.y, ev.r, ev.shape, ev.x2, ev.y2, ev.kind, low);
          if (ev.kind >= 3) this.shake(ev.kind >= 4 ? 7 : 4, 0.25);
          break;
        case 'spawn':
          fx.poof(ev.x, ev.y);
          break;
        case 'enemyShot':
          fx.poof(ev.x, ev.y - 10);
          break;
        case 'bossPhase':
          this.shake(12, 0.7);
          if (!calm) fx.screenFlash(0.5, hex(P.rim), sim.boss?.x ?? h.x, sim.boss?.y ?? h.y);
          break;
        case 'bossDown':
          fx.bossDown(ev.x, ev.y);
          this.shake(16, 1.6);
          if (!calm) fx.screenFlash(0.9, 0xffffff, ev.x, ev.y);
          break;
        default:
          break;
      }
    }
  }

  private sweep(map: Map<number, V>, free: V[]): void {
    for (const [id, v] of map) {
      if (v._stamp !== this.stamp) {
        v.visible = false;
        free.push(v);
        map.delete(id);
      }
    }
  }

  private view(map: Map<number, V>, free: V[], layer: Container, id: number): V {
    let v = map.get(id);
    if (!v) {
      v = free.pop() ?? (layer.addChild(new Sprite()) as V);
      v.visible = true;
      v.alpha = 1;
      v.rotation = 0;
      v.tint = 0xffffff;
      v.scale.set(1);
      v.blendMode = 'normal';
      map.set(id, v);
      v._new = true;
      v._tex = '';
    }
    v._stamp = this.stamp;
    return v;
  }

  private setTex(v: V, name: string): void {
    if (v._tex === name) return;
    v._tex = name;
    const t = this.atlas.get(name);
    v.texture = t;
    v.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
  }

  frame(sim: Sim, dt: number): void {
    this.time += dt;
    this.stamp++;
    const h = sim.hero;
    const defeated = sim.phase === 'defeat';
    const live = sim.phase === 'playing';
    const low = this.settings.reducedEffects;

    // camera
    const cam = this.mv?.camera
      ? this.mv.camera(sim, { hw: this.width / 2 / this.scale, top: (this.height * this.heroAnchorY) / this.scale, bot: (this.height * (1 - this.heroAnchorY)) / this.scale })
      : null;
    if (cam) {
      const k = Math.min(1, dt * cam.rate);
      this.camX += (cam.x - this.camX) * k;
      this.camY += (cam.y - this.camY) * k;
      this.zoom += (cam.zoom - this.zoom) * Math.min(1, dt * 2.2);
    } else {
      const look = this.mv?.focus?.(sim) ?? null;
      const k = Math.min(1, dt * (look ? 1.6 : 9));
      this.camX += ((look ? look[0] : h.x) - this.camX) * k;
      this.camY += ((look ? look[1] : h.y) - this.camY) * k;
      this.zoom = 1;
    }
    let sx = 0;
    let sy = 0;
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeAmp * Math.min(1, this.shakeT * 6);
      sx = (Math.random() * 2 - 1) * a;
      sy = (Math.random() * 2 - 1) * a;
      if (this.shakeT <= 0) this.shakeAmp = 0;
    }
    const s = this.scale * this.zoom;
    const ox = this.width / 2 - this.camX * s + sx;
    const oy = this.height * this.heroAnchorY - this.camY * s + sy;
    this.world.scale.set(s);
    this.world.position.set(ox, oy);
    this.ground.tileScale.set(s);
    this.ground.tilePosition.set(ox, oy);

    // culling window (world units)
    const hw = this.width / 2 / s + 70;
    const top = (this.height * this.heroAnchorY) / s + 110;
    const bot = (this.height * (1 - this.heroAnchorY)) / s + 70;
    const mv = this.mv;
    if (!mv) {
      this.app.renderer.render(this.app.stage);
      return;
    }
    mv.update(sim, dt, { camX: this.camX, camY: this.camY, hw, top, bot }, low, this.time);
    const seen = (x: number, y: number, pad = 0) => {
      const dx = x - this.camX;
      const dy = y - this.camY;
      return dx > -hw - pad && dx < hw + pad && dy > -top - pad && dy < bot + pad;
    };

    // ground pools
    for (const p of sim.pools) {
      if (!seen(p.x, p.y, p.r)) continue;
      const v = this.view(this.poolViews, this.poolFree, this.groundFx, p.id);
      if (v._new) {
        v._new = false;
        const own = mv.poolArt?.(p.kind);
        this.setTex(v, own ? own.tex : p.kind === 'cinder' ? 'cinder_pool' : p.kind === 'charged' ? 'charged' : 'scorch');
        v.blendMode = own ? (own.add ? 'add' : 'normal') : p.kind === 'charged' ? 'add' : 'normal';
        v.rotation = (p.id * 2.399) % 6.283;
      }
      v.position.set(p.x, p.y);
      if (p.t < 0) {
        v.alpha = 0;
        continue;
      }
      const life = p.t / p.dur;
      const grow = Math.min(1, p.t * 7);
      const own = mv.poolArt?.(p.kind);
      const base = own ? p.r / own.r : p.kind === 'scorch' ? p.r / 44 : p.r / 60;
      v.scale.set(base * grow * (p.kind === 'charged' ? 1 + Math.sin(this.time * 30 + p.id) * 0.04 : 1));
      v.alpha = (life > 0.8 ? (1 - life) / 0.2 : 1) * (p.kind === 'charged' ? 0.7 + Math.sin(this.time * 40 + p.id) * 0.3 : 1);
      if (live && !low && p.kind === 'cinder' && Math.random() < dt * 22) this.fx.flame(p.x, p.y, p.r);
      if (live && !low && p.kind === 'scorch' && Math.random() < dt * 8) this.fx.flame(p.x, p.y, p.r * 0.7);
      if (live && !low && own && own.flame > 0 && Math.random() < dt * own.flame) this.fx.flame(p.x, p.y, p.r);
    }
    this.sweep(this.poolViews, this.poolFree);

    // enemies
    this.bars.clear();
    const es = sim.enemies;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (e.dead) continue;
      if (mv.drawSpecial && mv.drawSpecial(e, sim, dt, this.time)) continue;
      if (!seen(e.x, e.y, e.elite ? 60 : 0)) continue;
      this.drawEnemy(e, mv);
    }
    this.sweep(this.enemyViews, this.enemyFree);
    mv.endSpecial?.();

    // crystals and pickups
    for (const g of sim.gems) {
      if (!seen(g.x, g.y)) continue;
      const v = this.view(this.gemViews, this.gemFree, this.gemLayer, g.id);
      if (v._new) {
        v._new = false;
        this.setTex(v, (g.kind >= 3 && mv.pickupTex?.(g)) || (g.kind === 1 ? 'heart' : g.value >= 20 ? 'gem25' : g.value >= 4 ? 'gem5' : 'gem1'));
      }
      const pop = Math.min(1, g.age * 6);
      v.position.set(g.x, g.y - Math.sin(Math.min(1, g.age * 3) * Math.PI) * 10 + Math.sin(this.time * 3 + g.id) * 1.5);
      v.scale.set(pop * (g.pulled ? 0.85 : 1) * (g.kind === 1 ? 1 + Math.sin(this.time * 6) * 0.08 : 1));
    }
    this.sweep(this.gemViews, this.gemFree);

    // hero shots
    for (const sh of sim.shots) {
      const v = this.view(this.shotViews, this.shotFree, this.shotLayer, sh.id);
      if (v._new) {
        v._new = false;
        this.setTex(v, sh.kind === 'lance' ? 'lance' : sh.kind === 'glaive' ? 'glaive' : 'dart');
        v.blendMode = sh.kind === 'glaive' ? 'normal' : 'add';
      }
      v.position.set(sh.x, sh.y);
      if (sh.kind === 'glaive') {
        v.rotation = this.time * 22 + sh.id;
        v.scale.set(sh.r / 21);
        if (live && !low && Math.random() < 0.6) this.fx.trail(sh.x, sh.y, hex(P.frost));
      } else {
        v.rotation = Math.atan2(sh.vy, sh.vx);
        if (live && !low && Math.random() < 0.5) this.fx.trail(sh.x, sh.y, hex(P.amber2));
      }
    }
    this.sweep(this.shotViews, this.shotFree);

    // ember moths / firebirds
    const ms = sim.moths;
    const evolvedMoths = !!sim.skill('moths')?.evolved;
    while (this.mothViews.length < ms.length) {
      const m = new Sprite(this.atlas.get('moth_a'));
      m.anchor.set(0.5);
      this.mothViews.push(this.shotLayer.addChild(m));
    }
    for (let i = 0; i < this.mothViews.length; i++) {
      const v = this.mothViews[i];
      if (i >= ms.length) {
        v.visible = false;
        continue;
      }
      const m = ms[i];
      v.visible = true;
      v.position.set(m.x, m.y - 14);
      const flap = Math.floor(this.time * 14 + i) % 2 === 0;
      v.texture = this.atlas.get(evolvedMoths ? (flap ? 'firebird_a' : 'firebird_b') : flap ? 'moth_a' : 'moth_b');
      v.rotation = m.a + (m.ring === 0 ? Math.PI : 0) + Math.PI / 2;
      if (live && !low && Math.random() < (evolvedMoths ? 0.8 : 0.35)) this.fx.trail(m.x, m.y - 14, hex(evolvedMoths ? P.amber2 : P.amber1));
    }

    // wisps
    const ws = sim.wisps;
    while (this.wispViews.length < ws.length) {
      const w = new Sprite(this.atlas.get('wisp_a'));
      w.anchor.set(0.5);
      this.wispViews.push(this.shotLayer.addChild(w));
    }
    for (let i = 0; i < this.wispViews.length; i++) {
      const v = this.wispViews[i];
      if (i >= ws.length) {
        v.visible = false;
        continue;
      }
      const w = ws[i];
      v.visible = true;
      v.position.set(w.x, w.y - 6);
      v.texture = this.atlas.get(Math.floor(this.time * 9 + i) % 2 ? 'wisp_a' : 'wisp_b');
      v.scale.x = w.vx < -5 ? -1 : 1;
      if (live && !low && Math.random() < 0.4) this.fx.trail(w.x, w.y - 4, hex(P.mint));
    }

    // enemy projectiles
    for (const sh of sim.eshots) {
      if (!seen(sh.x, sh.y)) continue;
      const v = this.view(this.eshotViews, this.eshotFree, this.teleSprites, sh.id);
      if (v._new) {
        v._new = false;
        this.setTex(v, mv.eshotTex);
      }
      v.position.set(sh.x, sh.y);
      v.rotation = this.time * 5 + sh.id;
      v.scale.set((sh.r / 9) * (1 + Math.sin(this.time * 14 + sh.id) * 0.08));
    }
    this.sweep(this.eshotViews, this.eshotFree);

    // telegraphed attacks: always drawn on top of effects so they are never hidden
    this.drawHazards(sim.hazards, mv);

    // hero
    this.hero.update(h, dt, defeated);
    this.hero.root.zIndex = h.y;
    if (h.moving && live) {
      this.stepT -= dt;
      if (this.stepT <= 0) {
        this.stepT = 0.29;
        this.stepped = true;
        if (!low) this.fx.dust(h.x, h.y);
      }
    } else this.stepT = 0.08;
    this.heroLight.position.set(this.hero.lanternX, this.hero.lanternY + 8);
    const flick = 1 + Math.sin(this.time * 9) * 0.04 + Math.sin(this.time * 23) * 0.03;
    this.heroLight.tint = mv.heroLight.tint;
    this.heroLight.scale.set((defeated ? 0.9 : mv.heroLight.scale) * flick);
    this.heroLight.alpha = defeated ? mv.heroLight.alpha * 0.6 : mv.heroLight.alpha + (h.castT > 0 ? 0.25 : 0);

    this.fx.update(dt);

    const hs = this.toScreen(h.x, h.y - 16);
    this.vignette.position.set(hs.x, hs.y);
    this.app.renderer.render(this.app.stage);
  }

  private drawEnemy(e: Enemy, mv: ModeView): void {
    const art = mv.enemyArt[e.kind];
    if (!art) return;
    const v = this.view(this.enemyViews, this.enemyFree, this.ents, e.id);
    v._new = false;
    const st = art.states?.[e.state];
    let frame = mv.frameFor?.(e) ?? (typeof st === 'string' ? st : st ? st[Math.floor(e.age * art.fps + e.seed * 7) % st.length] : undefined);
    if (!frame || !this.atlas.has(frame)) frame = art.frames[Math.floor(e.age * art.fps + e.seed * 7) % art.frames.length];
    this.setTex(v, e.flash > 0 && this.atlas.has(frame + '_f') ? frame + '_f' : frame);
    const grow = Math.min(1, e.age * 5);
    let wob = 1 + Math.sin(e.age * 6 + e.seed * 9) * art.bob;
    let sx = 1;
    const pose = mv.pose ? mv.pose(e) : null;
    if (pose) {
      sx = pose[0];
      wob = pose[1] === 0 ? wob : pose[1];
    }
    v.position.set(e.x, e.y - (pose && pose.length > 2 ? pose[2]! : 0));
    v.scale.set(e.face * grow * (2 - wob) * sx, grow * wob);
    v.zIndex = e.y;
    v.alpha = grow;
    v.tint = e.freezeT > 0 ? 0x8fd0ff : e.chillT > 0 ? 0xbfe2ff : e.burnT > 0 ? 0xffc9a0 : 0xffffff;
    if (e.elite) {
      // elite health bar
      const w = 56;
      const y = e.y - e.r * 2.9;
      this.bars.rect(e.x - w / 2 - 1.5, y - 1.5, w + 3, 8).fill({ color: 0x05060f, alpha: 0.8 });
      this.bars.rect(e.x - w / 2, y, w * Math.max(0, e.hp / e.maxHp), 5).fill({ color: mv.eliteBar ?? hex(P.rim), alpha: 1 });
    }
  }

  private drawHazards(hazards: Hazard[], mv: ModeView): void {
    const g = this.tele;
    g.clear();
    const C_DANGER = mv.danger.fill;
    const C_DANGER_HOT = mv.danger.hot;
    const pulse = 0.75 + Math.sin(this.time * 16) * 0.25;
    // many overlapping marks would stack into a solid sheet; thin the fills as they pile up
    const thin = hazards.length > 3 ? Math.max(0.3, 1.75 / Math.sqrt(hazards.length)) : 1;
    for (const z of hazards) {
      const p = Math.min(1, z.t / z.warn);
      const late = p > 0.7;
      if (mv.drawHazard && mv.drawHazard(g, z, p, this.time)) continue;
      if (z.shape === 'circle') {
        // fills stay thin so whoever stands inside is still easy to see; the rim carries the warning
        g.circle(z.x, z.y, z.r).fill({ color: C_DANGER, alpha: (0.08 + p * 0.05) * thin });
        g.circle(z.x, z.y, Math.max(1, z.r * p)).fill({ color: C_DANGER, alpha: (0.1 + (late ? 0.07 * pulse : 0)) * thin });
        g.circle(z.x, z.y, Math.max(1, z.r * p)).stroke({ width: 1.5, color: C_DANGER_HOT, alpha: 0.5 });
        g.circle(z.x, z.y, z.r).stroke({ width: late ? 3.5 : 2.5, color: late ? C_DANGER_HOT : C_DANGER, alpha: 0.75 + 0.25 * pulse });
        // incoming object: whatever this mode throws at a marked spot
        const o = mv.hazardObject ? mv.hazardObject(z, p, this.time) : null;
        if (o) {
          const v = this.view(this.hazViews, this.hazFree, this.teleSprites, z.id);
          v._new = false;
          this.setTex(v, o.tex);
          v.position.set(o.x, o.y);
          v.scale.set(o.scale);
          v.rotation = o.rot;
          v.alpha = o.alpha;
        }
      } else if (z.shape === 'line') {
        const dx = z.x2 - z.x;
        const dy = z.y2 - z.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * z.r;
        const ny = (dx / len) * z.r;
        const quad = (f: number) => [z.x + nx, z.y + ny, z.x + dx * f + nx, z.y + dy * f + ny, z.x + dx * f - nx, z.y + dy * f - ny, z.x - nx, z.y - ny];
        g.poly(quad(1)).fill({ color: C_DANGER, alpha: (0.08 + p * 0.05) * thin });
        g.poly(quad(p)).fill({ color: C_DANGER, alpha: (0.12 + (late ? 0.08 * pulse : 0)) * thin });
        g.poly(quad(1)).stroke({ width: late ? 3 : 2, color: late ? C_DANGER_HOT : C_DANGER, alpha: 0.7 + 0.3 * pulse });
        // chevrons pointing the way the attack will travel
        const ux = dx / len;
        const uy = dy / len;
        for (let d = 30 + ((this.time * 140) % 46); d < len - 10; d += 46) {
          const cx = z.x + ux * d;
          const cy = z.y + uy * d;
          g.moveTo(cx - ux * 8 + nx * 0.55, cy - uy * 8 + ny * 0.55)
            .lineTo(cx + ux * 5, cy + uy * 5)
            .lineTo(cx - ux * 8 - nx * 0.55, cy - uy * 8 - ny * 0.55)
            .stroke({ width: 2.5, color: C_DANGER_HOT, alpha: 0.55 });
        }
      } else {
        g.circle(z.x, z.y, z.r).stroke({ width: z.ringW, color: C_DANGER, alpha: 0.15 + p * 0.2 });
      }
    }
    this.sweep(this.hazViews, this.hazFree);
  }

  /** Renders one frame without advancing anything (paused / menus). */
  renderStill(): void {
    this.app.renderer.render(this.app.stage);
  }
}

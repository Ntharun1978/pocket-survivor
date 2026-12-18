import { Application, CanvasSource, Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { buildAtlas, type Atlas } from '../art/atlas';
import { hex, P } from '../art/palette';
import { drawGroundTile, drawVignette, SPRITES } from '../art/sprites';
import { ARENA_R } from '../sim/data';
import type { Sim } from '../sim/sim';
import type { Enemy, EnemyKind, SimEvent } from '../sim/types';
import { Fx } from './fx';
import { HeroView } from './hero';

interface EnemyArt {
  frames: string[];
  fps: number;
  bob: number;
}

const ENEMY_ART: Partial<Record<EnemyKind, EnemyArt>> = {
  shade: { frames: ['shade_a', 'shade_b'], fps: 3.2, bob: 0.05 },
  flit: { frames: ['flit_a', 'flit_b'], fps: 11, bob: 0 },
};
const FALLBACK: EnemyArt = ENEMY_ART.shade!;

export interface RenderSettings {
  shake: boolean;
  reducedFlashes: boolean;
  reducedEffects: boolean;
}

export class Renderer {
  app = new Application();
  atlas!: Atlas;
  fx!: Fx;
  settings: RenderSettings = { shake: true, reducedFlashes: false, reducedEffects: false };

  private ground!: TilingSprite;
  private world = new Container();
  private groundFx = new Container();
  private rim = new Graphics();
  private gemLayer = new Container();
  private ents = new Container();
  private shotLayer = new Container();
  private addLayer = new Container();
  private overlay = new Container();
  private vignette!: Sprite;
  private heroLight!: Sprite;
  hero!: HeroView;

  private enemyViews = new Map<number, Sprite>();
  private enemyFree: Sprite[] = [];
  private gemViews = new Map<number, Sprite>();
  private gemFree: Sprite[] = [];
  private shotViews = new Map<number, Sprite>();
  private shotFree: Sprite[] = [];
  private mothViews: Sprite[] = [];
  private stamp = 0;

  width = 400;
  height = 800;
  scale = 1;
  camX = 0;
  camY = 0;
  private shakeT = 0;
  private shakeAmp = 0;
  private time = 0;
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
    this.atlas = buildAtlas(SPRITES);

    const tile = drawGroundTile(1024);
    const groundTex = new Texture({ source: new CanvasSource({ resource: tile, resolution: 2, addressMode: 'repeat' }) });
    this.ground = new TilingSprite({ texture: groundTex, width, height });
    this.app.stage.addChild(this.ground);

    this.app.stage.addChild(this.world);
    this.ents.sortableChildren = true;
    this.world.addChild(this.rim, this.groundFx, this.gemLayer, this.ents, this.shotLayer, this.addLayer);
    this.drawRim();

    this.hero = new HeroView(this.atlas);
    this.ents.addChild(this.hero.root);
    this.heroLight = new Sprite(this.atlas.get('glow'));
    this.heroLight.blendMode = 'add';
    this.heroLight.tint = hex(P.amber2);
    this.addLayer.addChild(this.heroLight);

    this.fx = new Fx(this.atlas, this.groundFx, this.addLayer);

    const vig = new Texture({ source: new CanvasSource({ resource: drawVignette(256) }) });
    this.vignette = new Sprite(vig);
    this.vignette.anchor.set(0.5);
    this.app.stage.addChild(this.vignette, this.overlay);
    this.resize(width, height, resolution);
  }

  private drawRim(): void {
    // The clearing ends in black water: a soft dark band, then nothing.
    const g = this.rim;
    g.clear();
    for (let i = 0; i < 7; i++) {
      g.circle(0, 0, ARENA_R + 30 + i * 60).stroke({ width: 64, color: hex(P.void), alpha: 0.18 + i * 0.13 });
    }
    g.circle(0, 0, ARENA_R + 700).stroke({ width: 900, color: hex(P.void), alpha: 1 });
    g.circle(0, 0, ARENA_R - 4).stroke({ width: 3, color: hex(P.fen3), alpha: 0.5 });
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
    const vs = Math.max(width, height * 0.9) / 256;
    this.vignette.scale.set(vs * 1.9, (height / 256) * 1.75);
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
      x: this.width / 2 + (wx - this.camX) * this.scale,
      y: this.height * this.heroAnchorY + (wy - this.camY) * this.scale,
    };
  }

  reset(sim: Sim): void {
    this.camX = sim.hero.x;
    this.camY = sim.hero.y;
    this.fx.clear();
    this.hero.reset();
    this.stamp++;
    this.sweep(this.enemyViews, this.enemyFree);
    this.sweep(this.gemViews, this.gemFree);
    this.sweep(this.shotViews, this.shotFree);
  }

  handleEvents(events: SimEvent[], sim: Sim): void {
    const fx = this.fx;
    const low = this.settings.reducedEffects;
    for (const ev of events) {
      switch (ev.t) {
        case 'boltCharge':
          fx.boltCharge(ev.x, ev.y, ev.big > 0);
          break;
        case 'bolt':
          fx.bolt(ev.x, ev.y, ev.big > 0, ev.evolved, ev.r, low);
          if (ev.big > 0) {
            this.shake(9, 0.35);
            if (!this.settings.reducedFlashes) fx.screenFlash(0.5);
          } else this.shake(2.2, 0.12);
          break;
        case 'arc':
          fx.arc(ev.x1, ev.y1, ev.x2, ev.y2, ev.ground);
          break;
        case 'death':
          fx.death(ev.x, ev.y, ev.r, low);
          break;
        case 'gem':
          fx.pickup(ev.x, ev.y, ev.value);
          break;
        case 'heroHurt':
          this.shake(6, 0.2);
          fx.hurt(sim.hero.x, sim.hero.y);
          break;
        case 'levelup':
          this.hero.levelUp();
          fx.levelUp(sim.hero.x, sim.hero.y);
          break;
        case 'shotEnd':
          fx.shotEnd(ev.x, ev.y, ev.r);
          break;
        case 'ring':
          fx.ring(ev.x, ev.y, ev.r, hex(P.amber2));
          break;
        case 'flashfire':
          fx.ring(ev.x, ev.y, ev.r, hex(P.storm1));
          this.shake(6, 0.25);
          break;
        default:
          break;
      }
    }
  }

  private sweep(map: Map<number, Sprite>, free: Sprite[]): void {
    for (const [id, v] of map) {
      if ((v as any)._stamp !== this.stamp) {
        v.visible = false;
        free.push(v);
        map.delete(id);
      }
    }
  }

  private view(map: Map<number, Sprite>, free: Sprite[], layer: Container, id: number): Sprite {
    let v = map.get(id);
    if (!v) {
      v = free.pop() ?? layer.addChild(new Sprite());
      v.visible = true;
      v.alpha = 1;
      v.rotation = 0;
      v.tint = 0xffffff;
      v.scale.set(1);
      map.set(id, v);
      (v as any)._new = true;
    }
    (v as any)._stamp = this.stamp;
    return v;
  }

  frame(sim: Sim, dt: number): void {
    this.time += dt;
    this.stamp++;
    const h = sim.hero;
    const defeated = sim.phase === 'defeat';
    const live = sim.phase === 'playing';

    // camera
    const k = Math.min(1, dt * 9);
    this.camX += (h.x - this.camX) * k;
    this.camY += (h.y - this.camY) * k;
    let sx = 0;
    let sy = 0;
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeAmp * Math.min(1, this.shakeT * 6);
      sx = (Math.random() * 2 - 1) * a;
      sy = (Math.random() * 2 - 1) * a;
      if (this.shakeT <= 0) this.shakeAmp = 0;
    }
    const s = this.scale;
    const ox = this.width / 2 - this.camX * s + sx;
    const oy = this.height * this.heroAnchorY - this.camY * s + sy;
    this.world.scale.set(s);
    this.world.position.set(ox, oy);
    this.ground.tileScale.set(s);
    this.ground.tilePosition.set(ox, oy);

    // culling window (world units)
    const hw = this.width / 2 / s + 60;
    const top = (this.height * this.heroAnchorY) / s + 80;
    const bot = (this.height * (1 - this.heroAnchorY)) / s + 60;

    // enemies
    const es = sim.enemies;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (e.dead) continue;
      const dx = e.x - this.camX;
      const dy = e.y - this.camY;
      if (dx < -hw || dx > hw || dy < -top || dy > bot) continue;
      this.drawEnemy(e);
    }
    this.sweep(this.enemyViews, this.enemyFree);

    // crystals
    for (const g of sim.gems) {
      const dx = g.x - this.camX;
      const dy = g.y - this.camY;
      if (dx < -hw || dx > hw || dy < -top || dy > bot) continue;
      const v = this.view(this.gemViews, this.gemFree, this.gemLayer, g.id);
      if ((v as any)._new) {
        (v as any)._new = false;
        v.texture = this.atlas.get(g.value >= 20 ? 'gem25' : g.value >= 4 ? 'gem5' : 'gem1');
        v.anchor.set(0.5);
      }
      const pop = Math.min(1, g.age * 6);
      v.position.set(g.x, g.y - Math.sin(Math.min(1, g.age * 3) * Math.PI) * 10 + Math.sin(this.time * 3 + g.id) * 1.5);
      v.scale.set(pop * (g.pulled ? 0.85 : 1));
    }
    this.sweep(this.gemViews, this.gemFree);

    // hero shots
    for (const sh of sim.shots) {
      const v = this.view(this.shotViews, this.shotFree, this.shotLayer, sh.id);
      if ((v as any)._new) {
        (v as any)._new = false;
        v.texture = this.atlas.get(sh.kind === 'lance' ? 'lance' : 'dart');
        v.anchor.set(0.5);
        v.blendMode = 'add';
      }
      v.position.set(sh.x, sh.y);
      v.rotation = Math.atan2(sh.vy, sh.vx);
      if (live && !this.settings.reducedEffects && Math.random() < 0.5) this.fx.trail(sh.x, sh.y, hex(P.amber2));
    }
    this.sweep(this.shotViews, this.shotFree);

    // ember moths
    const ms = sim.moths;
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
      v.texture = this.atlas.get(Math.floor(this.time * 14 + i) % 2 ? 'moth_a' : 'moth_b');
      v.rotation = m.a + (m.ring === 0 ? Math.PI : 0) + Math.PI / 2;
      if (live && !this.settings.reducedEffects && Math.random() < 0.35) this.fx.trail(m.x, m.y - 14, hex(P.amber1));
    }

    // hero
    this.hero.update(h, dt, defeated);
    this.hero.root.zIndex = h.y;
    this.heroLight.position.set(this.hero.lanternX, this.hero.lanternY + 8);
    const flick = 1 + Math.sin(this.time * 9) * 0.04 + Math.sin(this.time * 23) * 0.03;
    this.heroLight.scale.set((defeated ? 0.9 : 2.3) * flick);
    this.heroLight.alpha = defeated ? 0.25 : 0.42 + (h.castT > 0 ? 0.25 : 0);

    this.fx.update(dt, this.width, this.height);

    const hs = this.toScreen(h.x, h.y - 16);
    this.vignette.position.set(hs.x, hs.y);
    this.app.renderer.render(this.app.stage);
  }

  private drawEnemy(e: Enemy): void {
    const v = this.view(this.enemyViews, this.enemyFree, this.ents, e.id);
    const art = ENEMY_ART[e.kind] ?? FALLBACK;
    if ((v as any)._new) {
      (v as any)._new = false;
      (v as any)._tex = '';
    }
    const frame = art.frames[Math.floor(e.age * art.fps + e.seed * 7) % art.frames.length];
    const name = e.flash > 0 ? frame + '_f' : frame;
    if ((v as any)._tex !== name) {
      (v as any)._tex = name;
      v.texture = this.atlas.get(name);
      v.anchor.copyFrom(v.texture.defaultAnchor!);
    }
    const grow = Math.min(1, e.age * 5);
    const wob = 1 + Math.sin(e.age * 6 + e.seed * 9) * art.bob;
    v.position.set(e.x, e.y);
    v.scale.set(e.face * grow * (2 - wob), grow * wob);
    v.zIndex = e.y;
    v.alpha = grow;
    v.tint = e.freezeT > 0 ? 0x9fd8ff : e.chillT > 0 ? 0xc4e6ff : 0xffffff;
  }

  /** Renders one frame without advancing anything (paused / menus). */
  renderStill(): void {
    this.app.renderer.render(this.app.stage);
  }
}

// The Rimepass as it is drawn: blue snow under a paling sky, the road, the
// Emberwain and its ring of firelight, frost creeping in from the edge of the
// screen as Rime builds.
import { CanvasSource, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { RIME_COIL_SPRITES } from './art/coil';
import { RIME_MIDBOSS_SPRITES } from './art/midbosses';
import { RimeExtras } from './extras';
import { hex } from '../../art/palette';
import type { Sim } from '../../sim/sim';
import type { Enemy, Gem, Hazard, SimEvent } from '../../sim/types';
import type { Cull, EnemyArt, ModeView, ModeViewDef, ViewCtx } from '../types';
import { RIME_ENEMY_SPRITES } from './art/enemies';
import { RP } from './art/palette';
import { drawRimeVignette, drawSnowTile, RIME_WORLD_SPRITES } from './art/world';
import { COIL, HZ, LEASH, LEGS, RIME_ENEMIES, ROAD, roadX, TARN, WAIN } from './data';
import { hopPhase } from './enemies';
import { RimeScenery } from './scenery';
import { rs, type RimeState } from './state';
import { WainView } from './wainview';

const ENEMY_ART: Record<string, EnemyArt> = {
  rimeling: { frames: ['rimeling_a'], fps: 1, bob: 0.03 },
  thief: { frames: ['thief_a', 'thief_b'], fps: 9, bob: 0.02 },
  caller: { frames: ['caller_a', 'caller_b'], fps: 2.2, bob: 0.03 },
  bergback: { frames: ['bergback_a', 'bergback_b'], fps: 2.4, bob: 0.02 },
  skater: { frames: ['skater_a', 'skater_b'], fps: 7, bob: 0.02, states: { 1: 'skater_c', 2: ['skater_b', 'skater_c'] } },
  maw: { frames: ['maw_a', 'maw_b'], fps: 3, bob: 0.04, states: { 1: 'maw_c' } },
  flake: { frames: ['flake_a', 'flake_b'], fps: 3, bob: 0.05 },
  wing: { frames: ['wing_a', 'wing_b'], fps: 8, bob: 0.03, states: { 1: 'wing_c', 2: 'wing_c' } },
  quencher: { frames: ['quencher_a', 'quencher_b'], fps: 2, bob: 0.02, states: { 1: 'quencher_c', 2: 'quencher_d', 3: 'quencher_e' } },
  stag: { frames: ['stag_a', 'stag_b'], fps: 5, bob: 0.02, states: { 1: 'stag_c', 2: 'stag_d', 3: 'stag_a' } },
  coilegg: { frames: ['coil_egg'], fps: 1, bob: 0.05 },
};

/** The light after the Skyhearth is lit. */
const MORNING = [0xff, 0xe9, 0xd2];

const C_FIRE0 = hex(RP.fire0);
const C_FIRE1 = hex(RP.fire1);
const C_FIRE2 = hex(RP.fire2);
const C_FIRE3 = hex(RP.fire3);
const C_ICE1 = hex(RP.ice1);
const C_ICE2 = hex(RP.ice2);
const C_ICE3 = hex(RP.ice3);
const C_SNOW = 0xffffff;

/** Waystones stand where the wain rests. */
const STATIONS = [LEGS[1], LEGS[3]];

/** Colour of the snow at the foot of the pass and at the summit: the day comes up as you climb. */
const RING0 = 200;
const DUSK = [0x9a, 0x9e, 0xd0];
const DAWN = [0xda, 0xd2, 0xea];

function mix(a: number[], b: number[], t: number): number {
  const c = (i: number) => Math.round(a[i] + (b[i] - a[i]) * t);
  return (c(0) << 16) | (c(1) << 8) | c(2);
}

/** Frost that grows inward from the edges of the screen. */
function drawFrost(w: number, h: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.2, w / 2, h * 0.46, Math.hypot(w, h) * 0.56);
  g.addColorStop(0, 'rgba(214,240,255,0)');
  g.addColorStop(0.55, 'rgba(214,240,255,0.08)');
  g.addColorStop(0.82, 'rgba(226,246,255,0.6)');
  g.addColorStop(1, 'rgba(244,252,255,0.96)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  // crystal feathers reaching in from the rim
  let s = 12345;
  const rnd = () => ((s = (s * 16807) % 2147483647) & 0xffff) / 0xffff;
  c.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const side = Math.floor(rnd() * 4);
    let x = side === 0 ? 0 : side === 1 ? w : rnd() * w;
    let y = side === 2 ? 0 : side === 3 ? h : rnd() * h;
    let a = Math.atan2(h * 0.46 - y, w / 2 - x) + (rnd() - 0.5) * 1.1;
    const len = 8 + rnd() * 24;
    c.strokeStyle = `rgba(255,255,255,${0.35 + rnd() * 0.4})`;
    c.lineWidth = 1 + rnd() * 1.2;
    for (let k = 0; k < 4; k++) {
      const nx = x + Math.cos(a) * len * 0.3;
      const ny = y + Math.sin(a) * len * 0.3;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(nx, ny);
      for (const d of [-0.9, 0.9]) {
        c.moveTo(nx, ny);
        c.lineTo(nx + Math.cos(a + d) * len * 0.14, ny + Math.sin(a + d) * len * 0.14);
      }
      c.stroke();
      x = nx;
      y = ny;
      a += (rnd() - 0.5) * 0.5;
    }
  }
  return cv;
}

interface Slash {
  x: number;
  y: number;
  a: number;
  half: number;
  reach: number;
  t: number;
  smash: boolean;
}

interface Streak {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  t: number;
  life: number;
  color: number;
  w: number;
}

interface Flake {
  s: Sprite;
  x: number;
  y: number;
  z: number;
  ph: number;
}

class RimepassView implements ModeView {
  enemyArt = ENEMY_ART;
  eshotTex = 'icicle';
  heroLight = { tint: C_FIRE2, scale: 1.5, alpha: 0.14 };
  danger = { fill: hex(RP.danger), hot: hex(RP.dangerHot) };
  eliteBar = C_ICE2;

  /** The closing scene looks at the Skyhearth and the wain below it, not at Wick. */
  focus(): [number, number] | null {
    return this.extras.winT >= 0 ? [roadX(ROAD.total), -(ROAD.total + COIL.ahead) + 210] : null;
  }

  private scenery: RimeScenery;
  private extras: RimeExtras;
  private wain: WainView;
  private ringGlow: Sprite;
  /** The ring's outline is drawn once at radius RING0 and then only scaled and faded: redrawing circles every frame was the mode's largest upload. */
  private ringG = new Container();
  private ringIn = new Graphics();
  private ringOut = new Graphics();
  private ringEmbers = [new Graphics(), new Graphics()];
  /** Chains, threads, swings: redrawn every frame, above the characters. */
  private over = new Graphics();
  private ringShown = 0;
  private caches = new Map<number, Sprite>();
  private patches = new Map<number, Sprite>();
  private sparks: Sprite[] = [];
  private stones: Sprite[] = [];
  private slashes: Slash[] = [];
  private streaks: Streak[] = [];
  private flakes: Flake[] = [];
  private frost: Sprite;
  private frostTex: Texture;
  private pointer = new Graphics();
  private steamT = 0;
  private lastCamX = 0;
  private lastCamY = 0;
  private stepSeen = 0;
  /** Tracks pressed into the snow by Wick and the wain. */
  private printG = new Graphics();
  /** Footprints fade over many seconds, so they are redrawn eight times a second, not every frame. */
  private printWait = 0;
  private prints: { x: number; y: number; t: number; r: number }[] = [];
  private printD = 0;
  private printSide = 1;
  private lastHX = 0;
  private lastHY = 0;

  constructor(private ctx: ViewCtx) {
    const L = ctx.layers;
    const at = ctx.atlas;
    this.scenery = new RimeScenery(at, L.decals, L.ents, (x, y) => this.blocked(x, y));
    this.ringGlow = new Sprite(at.get('warm_glow'));
    this.ringGlow.anchor.set(0.5);
    L.decals.addChild(this.printG);
    this.ringIn.circle(0, 0, RING0).stroke({ width: 7, color: C_FIRE1, alpha: 0.12 }).circle(0, 0, RING0).stroke({ width: 2.5, color: C_FIRE1, alpha: 0.6 });
    this.ringOut.circle(0, 0, RING0).stroke({ width: 7, color: C_FIRE1, alpha: 0.24 }).circle(0, 0, RING0).stroke({ width: 3.5, color: C_FIRE3, alpha: 0.95 });
    for (let j = 0; j < 2; j++) {
      const n = j ? 10 : 22;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const rad = RING0 + Math.sin(k * 1.9) * 3;
        this.ringEmbers[j].circle(Math.cos(a) * rad, Math.sin(a) * rad, k % 3 === 0 ? 2.6 : 1.7).fill({ color: k % 2 ? C_FIRE2 : C_FIRE3, alpha: 0.9 });
      }
    }
    this.ringG.addChild(this.ringIn, this.ringOut, ...this.ringEmbers);
    L.groundFx.addChild(this.ringGlow, this.ringG);
    this.wain = new WainView(at, L);
    this.extras = new RimeExtras(ctx);
    L.shots.addChild(this.over);
    for (const u of STATIONS) {
      const s = new Sprite(at.get('waystone'));
      s.anchor.copyFrom(at.get('waystone').defaultAnchor ?? { x: 0.5, y: 0.9 });
      s.position.set(roadX(u) - ROAD.half - 34, -u - 26);
      s.zIndex = s.y;
      L.ents.addChild(s);
      this.stones.push(s);
    }
    this.frostTex = new Texture({ source: new CanvasSource({ resource: drawFrost(210, 440) }) });
    this.frost = new Sprite(this.frostTex);
    this.frost.alpha = 0;
    L.screen.addChild(this.frost, this.pointer);
  }

  /** Scenery keeps clear of the things that matter. */
  private blocked(x: number, y: number): boolean {
    for (const u of STATIONS) if (Math.abs(-y - u) < 90 && Math.abs(x - roadX(u)) < 190) return true;
    // the lake and the summit are open ground
    if (Math.hypot(x - roadX(TARN.at + TARN.ahead), y + TARN.at + TARN.ahead) < TARN.r + 30) return true;
    if (Math.hypot(x - roadX(ROAD.total), y + ROAD.total + COIL.ahead) < COIL.rim + 40) return true;
    const st = this.state;
    if (st) for (const c of st.caches) if (Math.abs(c.y - y) < 46 && Math.abs(c.x - x) < 56) return true;
    return Math.abs(x - roadX(-y)) < ROAD.half + 18;
  }

  private state: RimeState | null = null;

  reset(sim: Sim): void {
    this.state = rs(sim);
    this.extras.reset();
    this.ringShown = this.state.wain.ring;
    for (const s of this.caches.values()) s.destroy();
    this.caches.clear();
    for (const s of this.patches.values()) s.destroy();
    this.patches.clear();
    this.slashes.length = 0;
    this.streaks.length = 0;
    this.frost.alpha = 0;
    this.ctx.renderer.hero.root.tint = 0xffffff;
    this.lastCamX = sim.hero.x;
    this.lastCamY = sim.hero.y;
    this.prints.length = 0;
    this.lastHX = sim.hero.x;
    this.lastHY = sim.hero.y;
  }

  update(sim: Sim, dt: number, c: Cull, low: boolean, time: number): void {
    const st = rs(sim);
    this.state = st;
    const w = st.wain;
    const h = sim.hero;
    const R = this.ctx.renderer;
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const live = sim.phase === 'playing';

    // the light: dusk at the foot of the pass, morning at the top
    const sky = [0, 1, 2].map((i) => DUSK[i] + (DAWN[i] - DUSK[i]) * Math.min(1, Math.max(0, w.u / ROAD.total)));
    R.setGroundTint(mix(sky, MORNING, this.extras.calm));
    this.extras.update(sim, st, dt, c, low, time);
    this.scenery.update(c.camY, c.top, c.bot);
    this.wain.update(w, dt, time, low, fx);

    // ---- the Hearthring
    this.ringShown += (w.ring - this.ringShown) * Math.min(1, dt * 6);
    const rr = this.ringShown;
    const heat = w.heat / 100;
    const flick = 1 + Math.sin(time * 7.3) * 0.012 + Math.sin(time * 17.1) * 0.008;
    const rx = st.ringX;
    const ry = st.ringY;
    this.ringGlow.position.set(rx, ry);
    this.ringGlow.scale.set((rr / 128) * 1.28 * flick);
    this.ringGlow.alpha = 0.5 + heat * 0.38;
    const out = !st.warm;
    this.ringG.position.set(rx, ry);
    this.ringG.scale.set((rr * flick) / RING0);
    this.ringIn.visible = !out;
    this.ringOut.visible = out;
    // outside the warmth the ring calls Wick back
    if (out) this.ringOut.alpha = 0.62 + (0.6 + Math.sin(time * 9) * 0.4) * 0.38;
    // embers riding the edge of the warmth
    this.ringEmbers[0].visible = !low;
    this.ringEmbers[1].visible = low;
    this.ringEmbers[low ? 1 : 0].rotation = time * 0.22;

    // ---- caches
    for (const ca of st.caches) {
      const near = Math.abs(ca.y - c.camY) < c.top + c.bot;
      let v = this.caches.get(ca.id);
      if (!near) {
        if (v) {
          v.destroy();
          this.caches.delete(ca.id);
        }
        continue;
      }
      if (!v) {
        v = new Sprite();
        v.zIndex = ca.y;
        v.position.set(ca.x, ca.y);
        this.ctx.layers.ents.addChild(v);
        this.caches.set(ca.id, v);
      }
      const name = ca.ice ? (ca.open ? 'ice_cache_open' : 'ice_cache') : 'coal_cache';
      const t = at.get(name);
      if (v.texture !== t) {
        v.texture = t;
        v.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.9 });
      }
      v.visible = ca.ice || !ca.open;
      if (ca.ice && !ca.open && ca.thaw > 0) {
        // melting: it shivers and steams
        v.x = ca.x + Math.sin(time * 40) * 0.8;
        if (live && !low && Math.random() < dt * 9) fx.part(at.get('steam'), ca.x + (Math.random() - 0.5) * 30, ca.y - 30, 0, -30, 0.8, C_SNOW, 0.4, 1.1, 0.5, 0, false, false, 1);
      }
    }

    // ---- cold ground left by hail
    for (const [id, v] of this.patches) {
      if (!st.patches.some((p) => p.id === id)) {
        v.destroy();
        this.patches.delete(id);
      }
    }
    for (const p of st.patches) {
      if (p.t < 0) continue;
      let v = this.patches.get(p.id);
      if (!v) {
        v = new Sprite(at.get('hail_patch'));
        v.anchor.set(0.5);
        v.position.set(p.x, p.y);
        v.rotation = (p.id * 2.399) % 6.283;
        this.ctx.layers.groundFx.addChild(v);
        this.patches.set(p.id, v);
      }
      const life = p.t / p.dur;
      v.scale.set((p.r / 70) * Math.min(1, 0.6 + p.t * 3));
      v.alpha = life > 0.8 ? (1 - life) / 0.2 : 1;
    }

    // ---- everything drawn fresh each frame, above the characters
    const o = this.over;
    o.clear();
    // coal on its way to the fire
    while (this.sparks.length < st.sparks.length) {
      const s = new Sprite(at.get('coal_lump'));
      s.anchor.set(0.5);
      this.sparks.push(this.ctx.layers.shots.addChild(s));
    }
    for (let k = 0; k < this.sparks.length; k++) {
      const v = this.sparks[k];
      const sp = st.sparks[k];
      v.visible = !!sp;
      if (!sp) continue;
      const q = Math.min(1, sp.t / sp.dur);
      const x = sp.x + (this.wain.topX - sp.x) * q;
      const y = sp.y + (this.wain.topY - sp.y) * q - Math.sin(q * Math.PI) * 70;
      v.position.set(x, y);
      v.rotation = time * 12 + k;
      if (live && !low && Math.random() < 0.7) fx.trail(x, y, C_FIRE1);
    }
    // a Cinderthief drinking the fire: a thread from the firebox to its hands
    for (const e of sim.enemies) {
      if (e.dead || e.kind !== 'thief' || e.state !== 1) continue;
      const x1 = this.wain.doorX;
      const y1 = this.wain.doorY;
      const x2 = e.x + e.face * 8;
      const y2 = e.y - 18;
      o.moveTo(x1, y1);
      for (let k = 1; k <= 6; k++) {
        const q = k / 6;
        o.lineTo(x1 + (x2 - x1) * q + Math.sin(time * 22 + k * 1.7) * 3 * Math.sin(q * Math.PI), y1 + (y2 - y1) * q + Math.cos(time * 19 + k) * 3 * Math.sin(q * Math.PI));
      }
      o.stroke({ width: 3.2, color: C_FIRE1, alpha: 0.95 });
      o.circle(x2, y2, 4 + Math.sin(time * 30) * 1.2).fill({ color: C_FIRE3, alpha: 0.95 });
    }
    this.drawChains(sim, st, time, live && !low);
    this.drawSlashes(dt);
    this.drawStreaks(dt);

    // ---- Rime: frost on the glass, frost on Wick
    const rime = st.rime / 100;
    this.frost.width = R.width;
    this.frost.height = R.height;
    const target = Math.pow(rime, 1.3) * (0.92 + (st.rimeStage === 3 ? Math.sin(time * 10) * 0.08 : 0));
    this.frost.alpha += (target - this.frost.alpha) * Math.min(1, dt * 6);
    R.hero.root.tint = mix([255, 255, 255], [150, 200, 255], Math.min(1, rime * 1.1));
    if (live && st.warm && st.rime > 2 && !low) {
      // thawing out: Wick steams
      this.steamT -= dt;
      if (this.steamT <= 0) {
        this.steamT = 0.09;
        fx.part(at.get('steam'), h.x + (Math.random() - 0.5) * 16, h.y - 26, (Math.random() - 0.5) * 10, -36, 0.7, C_SNOW, 0.3, 0.9, 0.5, 0, false, false, 1);
      }
    }
    if (live && h.moving && !low) {
      // kicked-up snow off the road
      if (!st.onRoad && Math.random() < dt * 14) fx.part(at.get('snow_puff'), h.x + (Math.random() - 0.5) * 10, h.y - 2, -h.vx * 0.2, -22, 0.45, C_SNOW, 0.7, 1.4, 1.5, 60, false, false, 0);
    }

    // ---- the wain's footfalls
    const steps = Math.floor((w.walk * WAIN.stride) / Math.PI);
    if (steps !== this.stepSeen) {
      this.stepSeen = steps;
      const odd = steps % 2 === 0;
      for (const sx of odd ? [-22, 12] : [-14, 18]) {
        this.prints.push({ x: w.x + sx, y: w.y + 2, t: 0, r: 4.6 });
        if (live && !low) fx.part(at.get('snow_puff'), w.x + sx, w.y, sx * 0.4, -10, 0.4, C_SNOW, 0.5, 1.1, 0.7, 30, false, false, 0);
      }
    }
    // ---- tracks in the snow
    const mvx = h.x - this.lastHX;
    const mvy = h.y - this.lastHY;
    const mv = Math.hypot(mvx, mvy);
    this.lastHX = h.x;
    this.lastHY = h.y;
    if (mv > 0.01 && mv < 40) {
      this.printD += mv;
      if (this.printD > 11) {
        this.printD = 0;
        this.printSide = -this.printSide;
        this.prints.push({ x: h.x + (-mvy / mv) * 3.2 * this.printSide, y: h.y + 1 + (mvx / mv) * 3.2 * this.printSide, t: 0, r: 2.6 });
      }
    }
    const life = low ? 6 : 12;
    for (const pr of this.prints) pr.t += dt;
    this.printWait -= dt;
    if (this.printWait <= 0) {
      this.printWait = 0.125;
      const pg = this.printG;
      pg.clear();
      let keep = 0;
      for (const pr of this.prints) {
        if (pr.t >= life) continue;
        this.prints[keep++] = pr;
        if (Math.abs(pr.y - c.camY) > c.top + 60) continue;
        pg.ellipse(pr.x, pr.y, pr.r, pr.r * 0.62).fill({ color: 0x3d4f8c, alpha: 0.3 * (1 - pr.t / life) });
      }
      this.prints.length = keep;
    }

    this.updateSnow(dt, c, low, time, R.width, R.height, R.scale);
    this.drawPointer(st, h, R, time);
    for (let k = 0; k < this.stones.length; k++) {
      const lit = st.stationsDone > k || (st.stationOpen && st.stationsDone === k && w.u >= STATIONS[k] - 1);
      const t = at.get(lit ? 'waystone_lit' : 'waystone');
      if (this.stones[k].texture !== t) this.stones[k].texture = t;
    }
  }

  private drawChains(sim: Sim, st: RimeState, time: number, sparks: boolean): void {
    if (st.chains.length === 0) return;
    const o = this.over;
    const s = sim.skill('emberleash');
    const i = s ? (s.evolved ? 5 : s.tier - 1) : 0;
    const wide = LEASH.halfW[i];
    for (let k = 0; k < st.chains.length; k++) {
      const c = st.chains[k];
      // the chain hangs from Wick's lantern and the wain's firebox, not from their feet
      const x1 = c.main ? this.ctx.renderer.hero.lanternX : this.wain.doorX;
      const y1 = c.main ? this.ctx.renderer.hero.lanternY : this.wain.doorY;
      const x2 = c.main ? this.wain.doorX : c.x2;
      const y2 = c.main ? this.wain.doorY : c.y2 - 12;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const sag = Math.min(14, len * 0.06);
      const pt = (q: number): [number, number] => [x1 + (x2 - x1) * q, y1 + (y2 - y1) * q + Math.sin(q * Math.PI) * sag + Math.sin(time * 6 + q * 9 + k) * 1.2];
      const steps = Math.max(4, Math.round(len / 24));
      const path = () => {
        o.moveTo(x1, y1);
        for (let j = 1; j <= steps; j++) {
          const [px, py] = pt(j / steps);
          o.lineTo(px, py);
        }
      };
      path();
      o.stroke({ width: wide * 0.55 + 6, color: C_FIRE1, alpha: 0.22 });
      path();
      o.stroke({ width: wide * 0.3 + 3.4, color: C_FIRE0, alpha: 1 });
      path();
      o.stroke({ width: wide * 0.14 + 1.6, color: C_FIRE2, alpha: 1 });
      // links
      const off = (time * 30) % 12;
      for (let d = off; d < len; d += 12) {
        const [px, py] = pt(d / len);
        o.circle(px, py, 1.5).fill({ color: C_FIRE3, alpha: 0.95 });
      }
      if (sparks && Math.random() < 0.3) {
        const [px, py] = pt(Math.random());
        this.ctx.fx.part(this.ctx.atlas.get('spark'), px, py, (Math.random() - 0.5) * 30, -30 - Math.random() * 30, 0.4, C_FIRE2, 0.8, 0.2, 2, 0);
      }
      for (const f of st.flares) {
        if (f.chain !== k) continue;
        const [px, py] = pt(f.p);
        o.circle(px, py, 13).fill({ color: C_FIRE1, alpha: 0.5 });
        o.circle(px, py, 8).fill({ color: C_FIRE3, alpha: 1 });
        if (sparks) this.ctx.fx.burst(px, py, 2, C_FIRE2, 120, 0.3, 1);
      }
    }
  }

  private drawSlashes(dt: number): void {
    const o = this.over;
    for (let k = this.slashes.length - 1; k >= 0; k--) {
      const s = this.slashes[k];
      s.t += dt;
      const life = s.smash ? 0.24 : 0.17;
      const p = s.t / life;
      if (p >= 1) {
        this.slashes.splice(k, 1);
        continue;
      }
      // the blade's sweep: a crescent that opens across the arc and thins as it fades
      const a0 = s.a - s.half;
      const a1 = a0 + s.half * 2 * Math.min(1, p * 2.2);
      const cy = s.y - 14;
      const ro = s.reach;
      const ri = s.reach * (0.5 + p * 0.3);
      const pts: number[] = [];
      const n = 10;
      for (let j = 0; j <= n; j++) {
        const a = a0 + ((a1 - a0) * j) / n;
        pts.push(s.x + Math.cos(a) * ro, cy + Math.sin(a) * ro);
      }
      for (let j = n; j >= 0; j--) {
        const a = a0 + ((a1 - a0) * j) / n;
        pts.push(s.x + Math.cos(a) * ri, cy + Math.sin(a) * ri);
      }
      o.poly(pts).fill({ color: s.smash ? C_SNOW : C_ICE3, alpha: (1 - p) * 0.85 });
      o.poly(pts).stroke({ width: 1.5, color: C_ICE1, alpha: (1 - p) * 0.8 });
    }
  }

  private drawStreaks(dt: number): void {
    const o = this.over;
    for (let k = this.streaks.length - 1; k >= 0; k--) {
      const s = this.streaks[k];
      s.t += dt;
      const p = s.t / s.life;
      if (p >= 1) {
        this.streaks.splice(k, 1);
        continue;
      }
      const q0 = Math.max(0, p * 1.6 - 0.6);
      const q1 = Math.min(1, p * 1.6);
      o.moveTo(s.x1 + (s.x2 - s.x1) * q0, s.y1 + (s.y2 - s.y1) * q0)
        .lineTo(s.x1 + (s.x2 - s.x1) * q1, s.y1 + (s.y2 - s.y1) * q1)
        .stroke({ width: s.w, color: s.color, alpha: 1 - p * 0.5, cap: 'round' });
    }
  }

  /** Snow falling across the screen; it thickens and slants as Rime builds. */
  private updateSnow(dt: number, c: Cull, low: boolean, time: number, sw: number, sh: number, scale: number): void {
    const storm = this.state && this.state.white > 0 ? 1.8 : 1;
    const want = Math.round((low ? 22 : 54) * storm);
    while (this.flakes.length < want) {
      const s = new Sprite(this.ctx.atlas.get('snowflake'));
      s.anchor.set(0.5);
      this.ctx.layers.screen.addChildAt(s, 0);
      this.flakes.push({ s, x: Math.random() * sw, y: Math.random() * sh, z: 0.5 + Math.random(), ph: Math.random() * 6.28 });
    }
    while (this.flakes.length > want) this.flakes.pop()!.s.destroy();
    const dx = (c.camX - this.lastCamX) * scale;
    const dy = (c.camY - this.lastCamY) * scale;
    this.lastCamX = c.camX;
    this.lastCamY = c.camY;
    const gale = (1 + (this.state ? this.state.rime / 100 : 0) * 1.6) * (storm > 1 ? 2.2 : 1);
    const fade = 1 - this.extras.calm;
    for (const f of this.flakes) {
      f.x += (-26 * gale * f.z + Math.sin(time * 1.3 + f.ph) * 10) * dt - dx * f.z * 0.9;
      f.y += 62 * f.z * (0.8 + gale * 0.2) * dt - dy * f.z * 0.9;
      if (f.x < -10) f.x += sw + 20;
      else if (f.x > sw + 10) f.x -= sw + 20;
      if (f.y > sh + 10) f.y -= sh + 20;
      else if (f.y < -10) f.y += sh + 20;
      f.s.position.set(f.x, f.y);
      f.s.scale.set(0.45 + f.z * 0.5);
      f.s.alpha = (0.3 + f.z * 0.32) * fade;
    }
  }

  /** When the wain is off the screen, an ember at the edge points the way back. */
  private drawPointer(st: RimeState, h: { x: number; y: number }, R: ViewCtx['renderer'], time: number): void {
    const p = this.pointer;
    p.clear();
    const w = st.wain;
    const s = R.toScreen(w.x, w.y - 40);
    const m = 30;
    if (s.x > m && s.x < R.width - m && s.y > m + 60 && s.y < R.height - m) return;
    const cx = Math.max(m, Math.min(R.width - m, s.x));
    const cy = Math.max(m + 96, Math.min(R.height - m - 20, s.y));
    const a = Math.atan2(s.y - cy, s.x - cx);
    const beat = 1 + Math.sin(time * 6) * 0.12;
    p.circle(cx, cy, 15 * beat).fill({ color: 0x1a0f0c, alpha: 0.7 });
    p.circle(cx, cy, 10 * beat).fill({ color: C_FIRE1, alpha: 1 });
    p.circle(cx, cy, 5 * beat).fill({ color: C_FIRE3, alpha: 1 });
    p.poly([cx + Math.cos(a) * 26, cy + Math.sin(a) * 26, cx + Math.cos(a + 2.5) * 13, cy + Math.sin(a + 2.5) * 13, cx + Math.cos(a - 2.5) * 13, cy + Math.sin(a - 2.5) * 13]).fill({ color: C_FIRE2, alpha: 1 });
    void h;
  }

  frameFor(e: Enemy): string | undefined {
    switch (e.kind) {
      case 'rimeling':
        return hopPhase(e) >= 0 ? 'rimeling_b' : 'rimeling_a';
      case 'thief':
        if (e.state === 1) return 'thief_c';
        if (e.state === 2) return Math.floor(e.age * 10) % 2 ? 'thief_d' : 'thief_e';
        return undefined;
      case 'caller':
        return e.state === 1 ? 'caller_c' : undefined;
      case 'bergback':
        if (e.u === 1) return Math.floor(e.age * 2.4) % 2 ? 'bergback_bare_a' : 'bergback_bare_b';
        return e.state === 1 ? 'bergback_c' : undefined;
      case 'coilegg':
        return e.t < 1.6 ? 'coil_egg_crack' : undefined;
      default:
        return undefined;
    }
  }

  pose(e: Enemy): [number, number] | [number, number, number] | null {
    if (e.kind === 'rimeling') {
      const p = hopPhase(e);
      if (p >= 0) return [1 - Math.sin(p * Math.PI) * 0.08, 1 + Math.sin(p * Math.PI) * 0.12, Math.sin(p * Math.PI) * 15];
      return [1.08, 0.9, 0];
    }
    if (e.kind === 'wing') return [1, 0, e.state === 2 ? 8 : 26 + Math.sin(e.age * 5) * 4];
    if (e.kind === 'maw' && e.state === 1) {
      const p = 1 - Math.max(0, e.t2) / 0.6;
      return [1, 1 + Math.sin(p * Math.PI) * 0.15, Math.sin(p * Math.PI) * 34];
    }
    if (e.kind === 'bergback' && e.state === 1) return [1 + Math.sin(e.age * 40) * 0.02, 1 + Math.sin(Math.min(1, e.t2) * Math.PI) * 0.1, Math.sin(Math.min(1, e.t2) * Math.PI) * 10];
    if (e.kind === 'quencher' && e.state === 1) return [1 + Math.sin(e.age * 30) * 0.015, 1.04];
    if (e.kind === 'stag' && e.state === 1) return [1 + Math.sin(e.age * 50) * 0.02, 0];
    if (e.kind === 'coilegg') return [1 + Math.sin(e.age * (e.t < 1.6 ? 40 : 6)) * 0.04, 0];
    return null;
  }

  pickupTex(_g: Gem): string {
    return 'coal_lump';
  }

  poolArt(kind: string) {
    if (kind === 'steam') return { tex: 'steam', r: 17, add: false, flame: 0 };
    return kind === 'firewall' ? { tex: 'scorch', r: 30, add: true, flame: 26 } : undefined;
  }

  hazardObject(z: Hazard, p: number, time: number) {
    if (z.kind === HZ.hail) {
      // the first big stone of the fall
      const q = Math.max(0, (p - 0.3) / 0.7);
      return { tex: 'hailstone', x: z.x + (1 - q) * 46, y: z.y - (1 - q * q) * 460, scale: 1.5, rot: time * 7, alpha: Math.min(1, q * 5) };
    }
    return this.extras.hazardObject(z, p, time);
  }

  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    return this.extras.drawHazard(g, z, p, time, this.danger.fill, this.danger.hot);
  }

  drawSpecial(e: Enemy, sim: Sim, dt: number, time: number): boolean {
    return this.extras.drawSpecial(e, sim, dt, time);
  }

  endSpecial(): void {
    this.extras.endSpecial();
  }

  event(ev: SimEvent, sim: Sim, low: boolean, calm: boolean): boolean {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const R = this.ctx.renderer;
    switch (ev.t) {
      case 'death': {
        if (!(ev.kind in RIME_ENEMIES)) return false;
        // ice breaks: shards and a puff of snow, nothing left behind
        fx.burst(ev.x, ev.y - ev.r, low ? 4 : 9, C_ICE3, 170, 0.45, ev.r / 9, 260);
        fx.tween(at.get('snow_puff'), ev.x, ev.y - ev.r * 0.6, 0.35, C_SNOW, ev.r / 9, ev.r / 4.5, 0.9, 0, 1, false);
        if (!low) for (let k = 0; k < 3; k++) fx.part(at.get('dot'), ev.x, ev.y - ev.r, (Math.random() - 0.5) * 120, -60 - Math.random() * 60, 0.5, C_ICE2, ev.r / 7, 0, 2, 380);
        return true;
      }
      case 'gem':
        return ev.kind >= 3;
      case 'bossDown':
        return true;
      case 'hazardHit':
        if (ev.kind === HZ.hail) {
          fx.tween(at.get('ring'), ev.x, ev.y, 0.35, C_ICE3, 0.3, ev.r / 56, 1, 0, 1);
          fx.burst(ev.x, ev.y, low ? 8 : 18, C_SNOW, ev.r * 2.4, 0.4, 1.4, 200);
          if (!low) for (let k = 0; k < 6; k++) fx.tween(at.get('hailstone'), ev.x + (Math.random() - 0.5) * ev.r * 1.4, ev.y + (Math.random() - 0.5) * ev.r * 1.4, 0.3 + Math.random() * 0.2, C_SNOW, 0.9, 0.5, 1, 0, 1, false);
          R.shake(3, 0.18);
          return true;
        }
        if (ev.kind >= 20) this.extras.hazardHit(ev, low);
        return ev.kind >= 20;
      case 'm':
        if (!this.extras.event(ev, sim, low, calm)) this.modeEvent(ev, sim, low, calm);
        return true;
      default:
        return false;
    }
  }

  private modeEvent(ev: Extract<SimEvent, { t: 'm' }>, sim: Sim, low: boolean, calm: boolean): void {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const R = this.ctx.renderer;
    const st = rs(sim);
    switch (ev.k) {
      case 'swing': {
        const smash = ev.s.indexOf('smash') >= 0;
        this.slashes.push({ x: ev.x, y: ev.y, a: ev.a, half: ev.b, reach: ev.c, t: 0, smash });
        if (ev.s.indexOf('back') >= 0) this.slashes.push({ x: ev.x, y: ev.y, a: ev.a + Math.PI, half: ev.b, reach: ev.c, t: 0, smash: false });
        if (smash) {
          const x2 = ev.x + Math.cos(ev.a) * 160;
          const y2 = ev.y + Math.sin(ev.a) * 160;
          this.streaks.push({ x1: ev.x, y1: ev.y - 4, x2, y2: y2 - 4, t: 0, life: 0.22, color: C_SNOW, w: 9 });
          this.streaks.push({ x1: ev.x, y1: ev.y - 4, x2, y2: y2 - 4, t: 0, life: 0.26, color: C_ICE2, w: 16 });
          fx.burst(x2, y2, low ? 5 : 12, C_ICE3, 180, 0.35, 1.3, 200);
          R.shake(4, 0.15);
        }
        break;
      }
      case 'shard':
        this.streaks.push({ x1: ev.x, y1: ev.y - 8, x2: ev.a, y2: ev.b - 8, t: 0, life: 0.16, color: C_ICE3, w: 3.5 });
        if (ev.c > 0) fx.burst(ev.a, ev.b - 8, 3, C_ICE3, 90, 0.25, 1);
        break;
      case 'shock':
        fx.tween(at.get('ring'), ev.x, ev.y - 6, 0.3, C_FIRE2, 0.2, ev.a / 50, 1, 0, 1);
        fx.burst(ev.x, ev.y - 8, low ? 5 : 10, C_ICE3, 200, 0.35, 1.2, 0);
        fx.burst(ev.x, ev.y - 8, low ? 3 : 7, C_FIRE2, 150, 0.35, 1.2, 0);
        break;
      case 'flare':
        fx.tween(at.get('glow'), R.hero.lanternX, R.hero.lanternY, 0.25, C_FIRE2, 0.6, 1.8, 0.9, 0);
        break;
      case 'coal':
        fx.burst(ev.x, ev.y - 14, 5, C_FIRE2, 80, 0.3, 0.9);
        break;
      case 'feed':
        this.wain.flare(fx, low);
        fx.tween(at.get('ring'), st.wain.x, st.wain.y, 0.5, C_FIRE2, this.ringShown / 70, st.wain.ring / 56, 0.7, 0, 1);
        break;
      case 'cache':
        fx.burst(ev.x, ev.y - 10, low ? 5 : 10, 0x2a2433, 110, 0.4, 1.4, 260);
        fx.tween(at.get('snow_puff'), ev.x, ev.y - 8, 0.4, C_SNOW, 1.5, 3.5, 0.9, 0, 1, false);
        break;
      case 'thawed':
        fx.burst(ev.x, ev.y - 20, low ? 8 : 18, C_ICE3, 190, 0.5, 1.4, 300);
        fx.tween(at.get('ring'), ev.x, ev.y - 10, 0.4, C_ICE3, 0.2, 1.3, 1, 0, 1);
        for (let k = 0; k < (low ? 2 : 5); k++) fx.part(at.get('steam'), ev.x + (Math.random() - 0.5) * 30, ev.y - 20, 0, -40, 0.9, C_SNOW, 0.5, 1.5, 0.5, 0, false, false, 1);
        break;
      case 'latch':
        fx.burst(ev.x, ev.y - 16, 4, C_FIRE2, 70, 0.3, 0.9);
        break;
      case 'steal':
        fx.tween(at.get('glow'), ev.x, ev.y - 16, 0.3, C_FIRE1, 0.5, 1.5, 0.8, 0);
        fx.tween(at.get('ring'), st.wain.x, st.wain.y, 0.4, C_ICE2, this.ringShown / 56, st.wain.ring / 62, 0.6, 0, 1);
        break;
      case 'thiefDrop':
        fx.burst(ev.x, ev.y - 12, low ? 5 : 10, C_FIRE2, 120, 0.4, 1.1, 200);
        break;
      case 'thiefGone':
        fx.tween(at.get('snow_puff'), ev.x, ev.y - 10, 0.4, C_SNOW, 1, 2.6, 0.8, 0, 1, false);
        break;
      case 'hailCall':
        fx.burst(ev.x, ev.y - 50, low ? 3 : 6, C_ICE3, 90, 0.4, 1, -160);
        break;
      case 'rime':
        if (!calm) fx.screenFlash(0.14 + ev.a * 0.06, C_ICE2, ev.x, ev.y);
        fx.tween(at.get('ring'), ev.x, ev.y - 12, 0.35, C_ICE3, 1.2, 0.3, 0.9, 0, 1);
        break;
      case 'bite':
        fx.burst(ev.x, ev.y - 16, 4, C_ICE3, 90, 0.3, 1);
        R.shake(2, 0.1);
        break;
      case 'warm':
        if (ev.a > 12) fx.tween(at.get('glow'), ev.x, ev.y - 14, 0.4, C_FIRE2, 0.8, 2.2, 0.5, 0);
        break;
      case 'whistle':
        fx.tween(at.get('ring'), ev.x, ev.y, 0.45, C_SNOW, 0.3, ev.a / 56, 0.9, 0, 1);
        for (let k = 0; k < (low ? 3 : 8); k++) fx.part(at.get('steam'), this.wain.topX, this.wain.topY, (Math.random() - 0.5) * 120, -80 - Math.random() * 40, 0.8, C_SNOW, 0.5, 1.6, 1.2, 0, false, false, 1);
        R.shake(4, 0.2);
        break;
      case 'ember':
        this.streaks.push({ x1: ev.x, y1: ev.y, x2: ev.a, y2: ev.b, t: 0, life: 0.18, color: C_FIRE2, w: 4 });
        fx.burst(ev.a, ev.b, 4, C_FIRE2, 90, 0.3, 1);
        break;
      case 'gift':
        fx.ring(st.wain.x, st.wain.y - 30, 120, C_FIRE2, 0.6);
        this.wain.flare(fx, low);
        break;
      case 'waystone':
        fx.ring(ev.x - ROAD.half - 34, ev.y - 70, 90, C_FIRE2, 0.7);
        break;
      case 'wall':
        if (!low) for (let k = 0; k < 8; k++) fx.flame(ev.x + (ev.a - ev.x) * Math.random(), ev.y + (ev.b - ev.y) * Math.random(), 20);
        break;
      default:
        break;
    }
  }

  destroy(): void {
    this.scenery.destroy();
    this.extras.destroy();
    this.wain.destroy();
    this.ringGlow.destroy();
    // with an options object Pixi keeps a Graphics' own context (and its vertex buffers) unless told otherwise
    this.ringG.destroy({ children: true, context: true });
    this.printG.destroy();
    this.over.destroy();
    this.pointer.destroy();
    for (const s of this.caches.values()) s.destroy();
    for (const s of this.patches.values()) s.destroy();
    for (const s of this.sparks) s.destroy();
    for (const s of this.stones) s.destroy();
    for (const f of this.flakes) f.s.destroy();
    this.frost.destroy();
    this.frostTex.destroy(true);
    this.ctx.renderer.hero.root.tint = 0xffffff;
    this.ctx.layers.rim.clear();
  }
}

export const RIMEPASS_VIEW: ModeViewDef = {
  background: hex(RP.snow3),
  sprites: () => ({ ...RIME_ENEMY_SPRITES, ...RIME_WORLD_SPRITES, ...RIME_MIDBOSS_SPRITES, ...RIME_COIL_SPRITES }),
  groundTile: () => drawSnowTile(1024),
  vignette: () => drawRimeVignette(256),
  create: (ctx) => new RimepassView(ctx),
};

export { WAIN };

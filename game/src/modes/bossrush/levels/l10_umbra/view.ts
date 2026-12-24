// How the Undercroft Heart and Umbra look: a puppet of shadow built like
// Wick's own (render/hero.ts) but three times his height, a floor that
// transforms each phase, and darkness that never covers a warning (the
// renderer draws marks above the `top` layer; the darkness sits at its bottom).
import { arcPath } from '../../arc';
import { AlphaFilter, Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, ViewCtx, ViewLayers } from '../../../types';
import type { LevelView, LevelViewDef } from '../../contract';
import { U, umbraGroundTile, umbraSprites, umbraVignette } from './art';
import { ARENA_R, BOSS, HZ, LAMP, LIGHTS, RING } from './data';
import type { UmbraArena } from './sim';

const hx = (s: string): number => parseInt(s.slice(1), 16);
const C = {
  rim: hx(U.rim),
  rim2: hx(U.rim2),
  violet: hx(U.violet),
  mid: hx(U.mid),
  bone: hx(U.bone),
  amber: hx(U.amber),
  amber2: hx(U.amber2),
  ink: hx(U.ink),
  danger: 0xc35cff,
  hot: 0xfff0ff,
};

interface Part {
  s: Sprite;
  vx: number;
  vy: number;
  life: number;
  max: number;
  s0: number;
  s1: number;
  a0: number;
  /** Fly toward this point instead (light drunk by the lantern). */
  tx?: number;
  ty?: number;
}

interface Flash {
  g: Graphics;
  life: number;
  max: number;
}

const smooth = (k: number): number => {
  const x = Math.max(0, Math.min(1, k));
  return x * x * (3 - 2 * x);
};

class UmbraView implements LevelView<UmbraArena> {
  enemyArt = {};
  private L: ViewLayers;
  private floor = new Graphics();
  private mirrorG = new Graphics();
  private crackG = new Graphics();
  private overG = new Graphics();
  private lampSpr: Sprite[] = [];
  private lampGlow: Sprite[] = [];
  private doorSpr: Sprite[] = [];
  private doorGlyph: Sprite[] = [];
  private doorGlow: Sprite[] = [];
  // the puppet
  private body = new Container();
  private flip = new Container();
  private shadow: Sprite;
  private cloak: Sprite;
  private head: Sprite;
  private staff = new Container();
  private pole: Sprite;
  private lantern: Sprite;
  private eyeGlow: Sprite;
  private rimGlow: Sprite;
  private lanternGlow: Sprite;
  private faceLerp = 1;
  private walk = 0;
  private lastX = 0;
  private lastY = 0;
  private seen = false;
  private puffT = 0;
  // darkness
  private dark = new Container();
  private darkG = new Graphics();
  private heroHole: Sprite;
  private lampHole: Sprite[] = [];
  private doorHole: Sprite;
  private dawn: Sprite;
  private dawnHole: Sprite;
  private parts: Part[] = [];
  private free: Sprite[] = [];
  private flashes: Flash[] = [];
  private lastCrack = -1;
  private a: UmbraArena | null = null;
  private time = 0;

  constructor(private ctx: ViewCtx) {
    const L = (this.L = ctx.layers);
    const sp = (n: string) => {
      const s = new Sprite(ctx.atlas.get(n));
      const an = ANCHORS[n];
      if (an) s.anchor.set(an[0], an[1]);
      return s;
    };
    this.drawFloor();
    L.decals.addChild(this.floor, this.crackG, this.mirrorG);
    this.drawRim();
    for (let i = 0; i < 4; i++) {
      const s = sp('umbra_lamp_lit');
      L.ents.addChild(s);
      this.lampSpr.push(s);
      const g = sp('umbra_soft');
      g.anchor.set(0.5);
      g.blendMode = 'add';
      g.tint = C.amber;
      L.add.addChild(g);
      this.lampGlow.push(g);
    }
    for (let i = 0; i < 10; i++) {
      const d = sp('umbra_door');
      L.rimDecor.addChild(d);
      this.doorSpr.push(d);
      const gl = sp('umbra_glyph' + i);
      gl.anchor.set(0.5);
      L.rimDecor.addChild(gl);
      this.doorGlyph.push(gl);
      const g = sp('umbra_soft');
      g.anchor.set(0.5);
      g.blendMode = 'add';
      g.tint = C.rim;
      L.add.addChild(g);
      this.doorGlow.push(g);
    }
    // the shadow puppet
    this.shadow = sp('shadow');
    this.shadow.anchor.set(0.5);
    this.shadow.tint = 0x000000;
    this.cloak = sp('umbra_cloak');
    this.head = sp('umbra_head');
    this.pole = sp('umbra_staff');
    this.lantern = sp('umbra_lantern');
    this.lantern.position.set(39, -115);
    this.staff.addChild(this.pole, this.lantern);
    this.flip.addChild(this.cloak, this.head, this.staff);
    this.body.addChild(this.shadow, this.flip);
    L.ents.addChild(this.body);
    this.rimGlow = sp('umbra_soft');
    this.rimGlow.anchor.set(0.5);
    this.rimGlow.blendMode = 'add';
    this.rimGlow.tint = C.rim2;
    this.eyeGlow = sp('umbra_soft');
    this.eyeGlow.anchor.set(0.5);
    this.eyeGlow.blendMode = 'add';
    this.eyeGlow.tint = C.rim;
    this.lanternGlow = sp('umbra_soft');
    this.lanternGlow.anchor.set(0.5);
    this.lanternGlow.blendMode = 'add';
    this.lanternGlow.tint = C.rim2;
    L.add.addChild(this.rimGlow, this.eyeGlow, this.lanternGlow);
    // darkness: a sheet with soft holes erased out of it, isolated by a filter so the holes cut only the sheet
    this.heroHole = this.hole();
    for (let i = 0; i < 4; i++) this.lampHole.push(this.hole());
    this.doorHole = this.hole();
    this.dawnHole = this.hole();
    this.dark.addChildAt(this.darkG, 0);
    this.dark.filters = [new AlphaFilter({ alpha: 1 })];
    this.dark.visible = false;
    L.top.addChildAt(this.dark, 0);
    L.top.addChild(this.overG);
    this.dawn = sp('umbra_dawn');
    this.dawn.anchor.set(0.5, 300 / 302);
    this.dawn.blendMode = 'add';
    this.dawn.visible = false;
    L.add.addChild(this.dawn);
  }

  private hole(): Sprite {
    const s = new Sprite(this.ctx.atlas.get('umbra_soft'));
    s.anchor.set(0.5);
    s.blendMode = 'erase';
    this.dark.addChild(s);
    return s;
  }

  private tex(s: Sprite, name: string): void {
    const t = this.ctx.atlas.get(name);
    if (s.texture !== t) s.texture = t;
    // the atlas bakes anchors into the frame: sprites are placed by their defs' anchors
    const def = ANCHORS[name.replace(/_f$/, '')];
    if (def) s.anchor.set(def[0], def[1]);
  }

  // ------------------------------------------------------------ the floor

  private drawFloor(): void {
    const g = this.floor;
    g.clear();
    // the heart: a sunken seal of rings and ward marks
    g.circle(0, 0, ARENA_R).fill({ color: 0x120d1a, alpha: 0.55 });
    for (const [r, w, a] of [
      [ARENA_R - 18, 3, 0.35],
      [ARENA_R - 70, 1.5, 0.22],
      [RING.r + 8, 2.5, 0.28],
      [LAMP.ring, 1.2, 0.2],
      [118, 2, 0.3],
      [42, 1.5, 0.35],
    ] as [number, number, number][]) {
      g.circle(0, 0, r).stroke({ width: w, color: C.mid, alpha: a });
    }
    // ward ticks between the outer rings, ten groups for ten wards
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      const big = i % 12 === 0;
      const r0 = ARENA_R - 66;
      const r1 = big ? ARENA_R - 22 : ARENA_R - 50;
      g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0)
        .lineTo(Math.cos(a) * r1, Math.sin(a) * r1)
        .stroke({ width: big ? 2.5 : 1, color: big ? C.rim2 : C.mid, alpha: big ? 0.3 : 0.25 });
    }
    // the mirror axes: a star of faint lines through the heart
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      g.moveTo(Math.cos(a) * 46, Math.sin(a) * 46)
        .lineTo(Math.cos(a) * (ARENA_R - 72), Math.sin(a) * (ARENA_R - 72))
        .stroke({ width: 1, color: C.mid, alpha: 0.13 });
    }
    // the abyss beyond the wall
    g.circle(0, 0, 2600).fill({ color: 0x030106, alpha: 1 });
    g.circle(0, 0, ARENA_R + 30).cut();
  }

  private drawRim(): void {
    const g = this.L.rim;
    g.clear();
    g.circle(0, 0, ARENA_R + 16).stroke({ width: 34, color: 0x0c0912, alpha: 1 });
    g.circle(0, 0, ARENA_R + 1).stroke({ width: 4, color: 0x2a2236, alpha: 1 });
    g.circle(0, 0, ARENA_R - 2).stroke({ width: 1.5, color: C.rim2, alpha: 0.25 });
  }

  /** Phase 4: the floor outside the ring falls away into a jagged crack. */
  private drawCrack(a: UmbraArena): void {
    const g = this.crackG;
    g.clear();
    if (a.crack <= 0) return;
    const r = a.floorR;
    const pts: number[] = [];
    const n = 72;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      const j = Math.sin(i * 7.3) * 7 + Math.sin(i * 2.1) * 5;
      pts.push(Math.cos(ang) * (r + 10 + j), Math.sin(ang) * (r + 10 + j));
    }
    g.circle(0, 0, ARENA_R + 40).fill({ color: 0x030106, alpha: Math.min(1, a.crack * 1.4) });
    g.poly(pts).cut();
    g.poly(pts).stroke({ width: 4, color: 0x000000, alpha: 0.9 });
    g.poly(pts).stroke({ width: 1.5, color: C.rim2, alpha: 0.55 });
    // a faint glow from below the edge
    g.circle(0, 0, r + 22).stroke({ width: 18, color: C.violet, alpha: 0.35 * a.crack });
    // spokes of crack running in toward the lamps
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + 0.2;
      const r0 = r + 6;
      const r1 = r - 40 - (i % 3) * 18;
      g.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0)
        .lineTo(Math.cos(ang + 0.05) * ((r0 + r1) / 2), Math.sin(ang + 0.05) * ((r0 + r1) / 2))
        .lineTo(Math.cos(ang - 0.02) * r1, Math.sin(ang - 0.02) * r1)
        .stroke({ width: 1.6, color: 0x000000, alpha: 0.8 * a.crack });
    }
  }

  reset(_sim: Sim): void {
    for (const p of this.parts) this.recycle(p.s);
    this.parts.length = 0;
    this.lastCrack = -1;
  }

  // ------------------------------------------------------------ particles

  private part(tex: string, x: number, y: number, vx: number, vy: number, life: number, tint: number, s0: number, s1: number, a0: number, layer: Container, add: boolean): Part {
    const s = this.free.pop() ?? new Sprite();
    s.texture = this.ctx.atlas.get(tex);
    s.anchor.set(0.5);
    s.tint = tint;
    s.blendMode = add ? 'add' : 'normal';
    s.position.set(x, y);
    s.scale.set(s0);
    s.alpha = a0;
    s.visible = true;
    if (s.parent !== layer) layer.addChild(s);
    const p: Part = { s, vx, vy, life, max: life, s0, s1, a0 };
    this.parts.push(p);
    return p;
  }

  private recycle(s: Sprite): void {
    s.visible = false;
    this.free.push(s);
  }

  private smokePuff(x: number, y: number, vx: number, vy: number, big = 1): void {
    const p = this.part(Math.random() < 0.5 ? 'umbra_smoke_a' : 'umbra_smoke_b', x, y, vx, vy, 1.1 + Math.random() * 0.6, 0xffffff, 0.9 * big, 2.1 * big, 0.8, this.L.ents, false);
    p.s.zIndex = y - 30;
    p.s.rotation = Math.random() * 6.28;
  }

  private flash(life: number): Graphics {
    const g = new Graphics();
    g.blendMode = 'add';
    this.L.add.addChild(g);
    this.flashes.push({ g, life, max: life });
    return g;
  }

  // ------------------------------------------------------------ per frame

  update(sim: Sim, a: UmbraArena, dt: number, cull: Cull, low: boolean, time: number): void {
    this.a = a;
    this.time = time;
    this.seen = false;
    const h = sim.hero;
    // lamps
    for (let i = 0; i < 4; i++) {
      const l = a.lamps[i];
      const s = this.lampSpr[i];
      this.tex(s, l.lit ? 'umbra_lamp_lit' : 'umbra_lamp_out');
      s.position.set(l.x, l.y);
      s.zIndex = l.y;
      const g = this.lampGlow[i];
      const flick = 1 + Math.sin(time * 9 + i) * 0.05 + Math.sin(time * 23 + i * 2) * 0.03;
      const pop = l.lit ? 1 + Math.max(0, 1 - l.since * 2) * 0.8 : 0;
      g.position.set(l.x, l.y - 57);
      g.visible = l.lit || l.prog > 0;
      g.scale.set(l.lit ? 1.5 * flick * pop : 0.4 * l.prog);
      g.alpha = l.lit ? 0.75 : 0.5 * l.prog;
      const hole = this.lampHole[i];
      hole.visible = l.lit || l.prog > 0;
      hole.position.set(l.x, l.y - 10);
      hole.scale.set(l.lit ? ((LIGHTS.safeR + 60) / 50) * flick * Math.min(1.25, pop) : (l.prog * 60) / 50);
    }
    // doors rise in phase 3; each glows as it opens
    for (let i = 0; i < 10; i++) {
      const d = a.doors[i];
      const s = this.doorSpr[i];
      const up = a.doorsUp;
      s.visible = up > 0;
      const open = d.open < 1.6;
      this.tex(s, open ? 'umbra_door_open' : 'umbra_door');
      const out = ARENA_R + 22;
      s.position.set(Math.cos(d.a) * out, Math.sin(d.a) * out + 10);
      s.scale.set(1.15, 1.15 * smooth(up * 1.2 - i * 0.02));
      s.alpha = Math.min(1, up * 1.5);
      const gl = this.doorGlyph[i];
      gl.visible = up > 0.5;
      gl.position.set(s.x, s.y - 92);
      gl.alpha = open ? 1 : 0.55;
      gl.scale.set(open ? 1.4 : 1);
      const glow = this.doorGlow[i];
      glow.visible = open;
      glow.position.set(Math.cos(d.a) * (ARENA_R - 10), Math.sin(d.a) * (ARENA_R - 10) - 20);
      glow.scale.set(2.4 * (1 - d.open / 1.6) + 0.6);
      glow.alpha = Math.max(0, 1 - d.open / 1.6);
    }
    // phase 4: the crack
    if (Math.abs(a.crack - this.lastCrack) > 0.004) {
      this.lastCrack = a.crack;
      this.drawCrack(a);
    }
    // the mirror: a dotted thread from Wick through the heart to his shadow (phase 1 and 4)
    const mg = this.mirrorG;
    mg.clear();
    const boss = sim.boss;
    if (boss && (a.phase === 1 || a.phase === 4) && a.defeat < 0) {
      const n = 22;
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const x = h.x + (boss.x - h.x) * t;
        const y = h.y + (boss.y - h.y) * t;
        const wob = (Math.sin(time * 3 - t * 12) + 1) * 0.5;
        mg.circle(x, y, 1.6 + wob).fill({ color: C.rim, alpha: 0.12 + 0.12 * wob });
      }
      mg.poly([-9, 0, 0, -9, 9, 0, 0, 9]).stroke({ width: 1.6, color: C.rim, alpha: 0.4 });
    }
    // darkness
    this.dark.visible = a.dark > 0.02;
    this.dark.alpha = Math.min(0.97, a.dark);
    if (this.dark.visible) {
      const dg = this.darkG;
      dg.clear();
      dg.rect(cull.camX - cull.hw - 200, cull.camY - cull.top - 200, cull.hw * 2 + 400, cull.top + cull.bot + 400).fill({ color: 0x030107, alpha: 1 });
      const lo = a.lightsOut >= 0;
      const r = lo ? 70 : a.phase >= 2 ? 150 : 220;
      const flick = 1 + Math.sin(time * 9) * 0.03;
      this.heroHole.position.set(h.x, h.y - 14);
      this.heroHole.scale.set((r / 50) * flick);
      const open = a.doors.reduce((m, d) => Math.min(m, d.open), 99);
      this.doorHole.visible = false;
      if (open < 1.6) {
        // the opening door spills cold light along its lane
        const d = a.doors.find((x) => x.open === open)!;
        this.doorHole.visible = true;
        this.doorHole.position.set(Math.cos(d.a) * (ARENA_R - 60), Math.sin(d.a) * (ARENA_R - 60));
        this.doorHole.scale.set(3 * (1 - open / 1.6));
      }
      this.dawnHole.visible = a.defeat >= 0;
    }
    // over the darkness: relight progress, lamps that would shelter
    const og = this.overG;
    og.clear();
    for (const l of a.lamps) {
      if (!l.lit && l.prog > 0) {
        og.circle(l.x, l.y, LAMP.reach).stroke({ width: 2, color: C.amber, alpha: 0.35 });
        arcPath(og, l.x, l.y, LAMP.reach, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * l.prog).stroke({ width: 5, color: C.amber2, alpha: 0.95 });
      } else if (!l.lit && a.phase >= 2 && a.defeat < 0) {
        // an unlit lamp shows faintly through the dark so it can be found
        og.circle(l.x, l.y, 18).stroke({ width: 1.5, color: C.amber, alpha: 0.25 + 0.15 * Math.sin(time * 3) });
      }
    }
    // the defeat: dawn falls through the shaft
    if (a.defeat >= 0) this.defeatScene(sim, a, dt);
    else this.dawn.visible = false;
    // particles
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.recycle(p.s);
        this.parts[i] = this.parts[this.parts.length - 1];
        this.parts.pop();
        continue;
      }
      const k = 1 - p.life / p.max;
      if (p.tx !== undefined && p.ty !== undefined) {
        // drawn toward the lantern
        p.s.x += (p.tx - p.s.x) * Math.min(1, dt * (2 + k * 6));
        p.s.y += (p.ty - p.s.y) * Math.min(1, dt * (2 + k * 6));
      } else {
        p.s.x += p.vx * dt;
        p.s.y += p.vy * dt;
        p.vx *= 1 - dt * 1.2;
        p.vy *= 1 - dt * 1.2;
      }
      p.s.scale.set(p.s0 + (p.s1 - p.s0) * k);
      p.s.alpha = p.a0 * (1 - k) * Math.min(1, k * 6);
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life -= dt;
      f.g.alpha = Math.max(0, f.life / f.max);
      if (f.life <= 0) {
        f.g.destroy();
        this.flashes.splice(i, 1);
      }
    }
    // Lights Out: light streams out of the world into the lantern
    if (a.lightsOut >= 0 && boss && !low) {
      const lx = boss.x + this.flip.scale.x * 69;
      const ly = boss.y - 150;
      if (Math.random() < dt * 40) {
        const src = Math.random() < 0.4 ? { x: h.x, y: h.y - 20 } : a.lamps[Math.floor(Math.random() * 4)];
        const p = this.part('umbra_ash', src.x + (Math.random() - 0.5) * 40, src.y - 40 + (Math.random() - 0.5) * 40, 0, 0, 1.0, Math.random() < 0.5 ? C.amber2 : C.rim, 1.2, 0.4, 1, this.L.add, true);
        p.tx = lx;
        p.ty = ly + 20;
      }
    }
  }

  endSpecial(): void {
    if (!this.seen && (!this.a || this.a.defeat < 0)) {
      this.body.visible = false;
      this.eyeGlow.visible = false;
      this.rimGlow.visible = false;
      this.lanternGlow.visible = false;
    }
  }

  // ------------------------------------------------------------ Umbra

  drawSpecial(e: Enemy, sim: Sim, a: UmbraArena, dt: number, time: number): boolean {
    if (e.kind !== 'umbra') return false;
    this.seen = true;
    this.pose(e.x, e.y, e.flash > 0, sim, a, dt, time);
    return true;
  }

  private pose(x: number, y: number, hit: boolean, sim: Sim, a: UmbraArena, dt: number, time: number): void {
    const br = a.brain;
    const h = sim.hero;
    const mode = br?.mode ?? 'idle';
    const cur = br?.current?.id ?? '';
    const bt = br?.t ?? 0;
    this.body.visible = true;
    this.eyeGlow.visible = true;
    this.rimGlow.visible = true;
    this.lanternGlow.visible = true;
    const vx = dt > 0 ? (x - this.lastX) / dt : 0;
    const vy = dt > 0 ? (y - this.lastY) / dt : 0;
    const teleport = Math.hypot(x - this.lastX, y - this.lastY) > 60;
    this.lastX = x;
    this.lastY = y;
    const speed = teleport ? 0 : Math.hypot(vx, vy);
    // which way it faces: the mirror faces against Wick; the stalker faces its prey
    const want = a.phase === 1 || a.phase === 4 ? -h.face : h.x >= x ? 1 : -1;
    this.faceLerp += (want - this.faceLerp) * Math.min(1, dt * 8);
    const fx = this.faceLerp >= 0 ? Math.max(0.2, this.faceLerp) : Math.min(-0.2, this.faceLerp);
    const breathe = Math.sin(time * 1.7);
    // a stalking stride in phase 2, a glide otherwise
    const walking = a.phase === 2 && speed > 20;
    if (walking) this.walk += dt * (3 + speed * 0.03);
    const bob = walking ? -Math.abs(Math.sin(this.walk)) * 7 : Math.sin(time * 2.1) * 3 - 4;
    const lean = Math.max(-0.22, Math.min(0.22, vx * 0.0016)) * (walking ? 0.5 : 1);

    let rise = 1;
    let alpha = 1;
    let sx = 1;
    let raise = 0;
    let headTex = 'umbra_head';
    let drink = false;
    let shake = 0;
    if (mode === 'intro') {
      // it rises out of Wick's own shadow
      rise = smooth(bt / 1.6);
      alpha = Math.min(1, bt * 1.2);
      sx = 0.6 + 0.4 * rise;
      headTex = bt < 1.4 ? 'umbra_head_shut' : 'umbra_head_wide';
      if (bt < 1.6 && Math.random() < dt * 30) this.smokePuff(x + (Math.random() - 0.5) * 50, y - 10, (Math.random() - 0.5) * 30, -40, 0.8);
    } else if (cur) {
      raise = Math.min(1, bt * 4);
      if (cur === 'doors' || cur === 'lightsout') headTex = 'umbra_head_wide';
      if (cur === 'lightsout') {
        drink = true;
        raise = 1.4;
        shake = Math.min(1, bt / LIGHTS.warn) * 2.5;
      }
      if (cur === 'grasp') raise = bt < 0.2 ? 1 : -0.6; // the crook struck down
      if (cur === 'stalk') raise = 0;
    }
    if (a.guard > 0) {
      shake = 4;
      headTex = 'umbra_head_wide';
    }
    const jx = shake ? (Math.random() - 0.5) * shake : 0;
    this.body.position.set(x + jx, y);
    this.body.zIndex = y;
    this.body.alpha = alpha;
    this.flip.scale.set(fx * sx, rise);
    this.flip.rotation = lean;
    this.shadow.scale.set(3.6 + breathe * 0.1, 3.2);
    this.shadow.alpha = 0.75;
    const ripple = Math.floor(time * 4) % 2 === 0;
    this.tex(this.cloak, (ripple ? 'umbra_cloak' : 'umbra_cloak_b') + (hit ? '_f' : ''));
    this.cloak.position.set(0, -6 + bob * 0.5);
    this.cloak.scale.set(1 + breathe * 0.015, 1 - breathe * 0.015);
    this.cloak.rotation = walking ? Math.sin(this.walk) * 0.04 : 0;
    this.tex(this.head, headTex + (hit ? '_f' : ''));
    this.head.position.set(-1.5, -78 + bob);
    this.head.rotation = Math.sin(time * 0.9) * 0.03 + (cur === 'stalk' ? 0.08 : 0);
    this.staff.position.set(30, -42 + bob * 0.8 - raise * 18);
    this.staff.rotation = 0.08 - raise * 0.2 + (walking ? Math.sin(this.walk) * 0.06 : 0);
    this.tex(this.lantern, drink ? 'umbra_lantern_drink' : 'umbra_lantern');
    this.lantern.rotation = Math.sin(time * 1.9) * 0.08 - lean;
    // tint: violet-black, colder as it is hurt
    const hurt = 1 - (sim.boss ? sim.boss.hp / sim.boss.maxHp : 1);
    this.cloak.tint = hit ? 0xffffff : 0xffffff;
    // glows (additive layer)
    const lx = x + fx * (30 + 39) * 1 + jx;
    const ly = y - 42 + bob * 0.8 - raise * 18 - 115 + 30;
    this.lanternGlow.position.set(lx, ly);
    this.lanternGlow.scale.set(drink ? 1.2 + Math.sin(time * 20) * 0.15 : 0.45);
    this.lanternGlow.alpha = drink ? 0.85 : 0.25 + 0.1 * Math.sin(time * 3);
    this.lanternGlow.tint = drink ? C.rim : C.rim2;
    this.eyeGlow.position.set(x - fx * 13 + jx, y - 78 + bob - 25 * rise);
    this.eyeGlow.scale.set(0.55 + (headTex === 'umbra_head_wide' ? 0.25 : 0) + hurt * 0.2);
    this.eyeGlow.alpha = (0.45 + 0.15 * Math.sin(time * 5)) * alpha;
    this.rimGlow.position.set(x, y - 70);
    this.rimGlow.scale.set(2.6, 3.4 * rise);
    this.rimGlow.alpha = (0.1 + (a.guard > 0 ? 0.3 : 0) + (drink ? 0.15 : 0)) * alpha;
    // smoke trails off the hem and the hat, more when it moves
    this.puffT -= dt * (1 + speed * 0.02);
    if (this.puffT <= 0 && mode !== 'intro') {
      this.puffT = 0.07;
      const side = (Math.random() - 0.5) * 80;
      this.smokePuff(x + side, y - 4 - Math.random() * 30, -vx * 0.25 + side * 0.2, -vy * 0.25 - 26, 1);
      if (Math.random() < 0.3) this.smokePuff(x - fx * 30, y - 190 * rise, -vx * 0.2 - fx * 20, -30, 0.7);
    }
  }

  private defeatScene(sim: Sim, a: UmbraArena, dt: number): void {
    const h = sim.hero;
    const t = a.defeat;
    // it folds back into Wick's shadow
    const k = smooth(t / 1.6);
    const x = a.dx + (h.x - a.dx) * k;
    const y = a.dy + (h.y - a.dy) * k;
    if (t < 1.7) {
      this.pose(x, y, false, sim, a, dt, this.time);
      this.flip.scale.y = 1 - k * 0.92;
      this.flip.scale.x *= 1 - k * 0.5;
      this.body.alpha = 1 - k * 0.6;
      this.tex(this.head, 'umbra_head_shut');
      this.lanternGlow.visible = false;
      this.eyeGlow.alpha *= 1 - k;
      if (Math.random() < dt * 30) this.smokePuff(x + (Math.random() - 0.5) * 60, y - Math.random() * 120 * (1 - k), (h.x - x) * 0.8, (h.y - y) * 0.8, 0.9);
    } else {
      this.body.visible = false;
      this.eyeGlow.visible = false;
      this.rimGlow.visible = false;
      this.lanternGlow.visible = false;
    }
    // every ward-lamp lights; dawn falls through the shaft onto Wick
    const d = smooth((t - 1.0) / 1.6);
    this.dawn.visible = d > 0;
    this.dawn.position.set(h.x, h.y + 10);
    this.dawn.scale.set(1.3 + d * 0.6, 1.6 + d * 0.5);
    this.dawn.alpha = d * 0.9;
    this.dawn.tint = 0xfff1d0;
    this.dawnHole.position.set(h.x, h.y - 60);
    this.dawnHole.scale.set(2 + d * 10);
    for (const g of this.lampGlow) g.scale.set(g.scale.x * (1 + d * 1.2));
  }

  focus(sim: Sim): [number, number] | null {
    const a = this.a;
    if (!a || a.defeat < 0) return null;
    const h = sim.hero;
    const k = smooth(a.defeat / 1.6);
    return [h.x + (a.dx - h.x) * (1 - k) * 0.5, h.y - 40 * k + (a.dy - h.y) * (1 - k) * 0.5];
  }

  // ------------------------------------------------------------ marks

  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    const a = this.a;
    if (z.kind === HZ.lightsOut && a) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 10);
      const r = a.floorR;
      // the whole floor: a hot edge, rings closing inward, a thin fill
      g.circle(0, 0, r).fill({ color: C.danger, alpha: 0.05 + p * 0.08 });
      g.circle(0, 0, r - 4).stroke({ width: 6, color: p > 0.7 ? C.hot : C.danger, alpha: 0.6 + 0.4 * pulse });
      for (let k = 0; k < 3; k++) {
        const rr = r * (1 - ((p * 1.5 + k / 3) % 1));
        g.circle(0, 0, Math.max(4, rr)).stroke({ width: 2, color: C.danger, alpha: 0.35 });
      }
      // the shelter: every lit lamp's circle, bright and calm
      for (const l of a.lamps) {
        if (l.lit) {
          g.circle(l.x, l.y, LIGHTS.safeR).fill({ color: C.amber2, alpha: 0.22 });
          g.circle(l.x, l.y, LIGHTS.safeR).stroke({ width: 4, color: C.amber2, alpha: 0.95 });
          g.circle(l.x, l.y, LIGHTS.safeR + 8 + pulse * 6).stroke({ width: 2, color: C.amber, alpha: 0.6 });
        } else {
          g.circle(l.x, l.y, LIGHTS.safeR).stroke({ width: 1.5, color: C.amber, alpha: 0.3 });
        }
      }
      return true;
    }
    if (z.kind === HZ.mirrorSelf || z.kind === HZ.mirrorHero) {
      // a mirror sigil spins inside both circles of a pair
      const rot = time * (z.kind === HZ.mirrorSelf ? 1.5 : -1.5);
      const r = z.r * 0.72;
      const pts: number[] = [];
      for (let i = 0; i < 4; i++) {
        const an = rot + (i / 4) * Math.PI * 2;
        pts.push(z.x + Math.cos(an) * r, z.y + Math.sin(an) * r);
      }
      g.poly(pts).stroke({ width: 1.5, color: C.rim, alpha: 0.35 + 0.4 * p });
      return false;
    }
    if (z.kind === HZ.door) {
      // the door the lane comes from burns at its start
      g.circle(z.x, z.y, 30 + p * 10).stroke({ width: 3, color: C.hot, alpha: 0.5 + 0.5 * p });
      return false;
    }
    return false;
  }

  hazardObject(z: Hazard, p: number, time: number): { tex: string; x: number; y: number; scale: number; rot: number; alpha: number } | null {
    if (z.kind === HZ.hands) {
      return { tex: p > 0.82 ? 'umbra_hand_b' : 'umbra_hand_a', x: z.x, y: z.y + 6, scale: 0.35 + 0.75 * smooth(p), rot: Math.sin(time * 6 + z.id) * 0.08, alpha: Math.min(1, p * 2.5) };
    }
    if (z.kind === HZ.ash) {
      return { tex: 'umbra_ash', x: z.x, y: z.y, scale: 0.8 + p * 1.2 + Math.sin(time * 20 + z.id) * 0.15, rot: 0, alpha: 0.6 + 0.4 * p };
    }
    return null;
  }

  // ------------------------------------------------------------ events

  event(ev: SimEvent, sim: Sim, low: boolean, calm: boolean): boolean {
    const fx = this.ctx.fx;
    const R = this.ctx.renderer;
    const glow = this.ctx.atlas.get('glow');
    const ring = this.ctx.atlas.get('ring');
    if (ev.t === 'hazardHit' && ev.kind >= 1000 && ev.kind < 1100) {
      const k = ev.kind;
      if (ev.shape === 'line') {
        const g = this.flash(0.35);
        const col = k === HZ.door ? C.rim : C.rim2;
        g.moveTo(ev.x, ev.y).lineTo(ev.x2, ev.y2).stroke({ width: ev.r * 3, color: C.violet, alpha: 0.5, cap: 'round' });
        g.moveTo(ev.x, ev.y).lineTo(ev.x2, ev.y2).stroke({ width: ev.r * 1.6, color: col, alpha: 0.7, cap: 'round' });
        g.moveTo(ev.x, ev.y).lineTo(ev.x2, ev.y2).stroke({ width: ev.r * 0.5, color: 0xffffff, alpha: 1, cap: 'round' });
        if (!calm) R.shake(k === HZ.door ? 3 : 4, 0.2);
        return true;
      }
      if (k === HZ.lightsOut) return true;
      fx.tween(ring, ev.x, ev.y, 0.4, k === HZ.ash ? C.bone : C.rim2, 0.2, ev.r / 56, 1, 0, 1);
      fx.tween(glow, ev.x, ev.y, 0.3, C.danger, ev.r / 30, ev.r / 14, 0.8, 0, 1, 'ground');
      if (!low) {
        const n = k === HZ.ash ? 5 : 8;
        for (let i = 0; i < n; i++) {
          const an = Math.random() * Math.PI * 2;
          this.part('umbra_ash', ev.x, ev.y, Math.cos(an) * ev.r * 2, Math.sin(an) * ev.r * 2 - 30, 0.5, Math.random() < 0.5 ? C.bone : C.rim2, 0.9, 0.3, 1, this.L.add, true);
        }
        if (k === HZ.hands || k === HZ.mirrorSelf || k === HZ.mirrorHero || k === HZ.snuff) this.smokePuff(ev.x, ev.y - 10, 0, -50, 1.3);
      }
      return true;
    }
    if (ev.t !== 'm' || !ev.k.startsWith('umbra_')) return false;
    const k = ev.k.slice(6);
    switch (k) {
      case 'rise':
        fx.tween(glow, ev.x, ev.y, 1.6, C.violet, 0.5, 4, 0.9, 0, 0.45, 'ground');
        for (let i = 0; i < 10; i++) this.smokePuff(ev.x + (Math.random() - 0.5) * 40, ev.y, (Math.random() - 0.5) * 60, -30, 1);
        if (!calm) R.shake(3, 0.6);
        break;
      case 'blink':
        for (let i = 0; i < 6; i++) this.smokePuff(ev.x + (Math.random() - 0.5) * 50, ev.y - Math.random() * 120, (Math.random() - 0.5) * 80, -40, 1);
        fx.tween(ring, ev.a, ev.b, 0.35, C.rim, 0.2, 1.6, 0.9, 0, 0.5);
        break;
      case 'mirror':
        fx.tween(glow, ev.x, ev.y, 0.5, C.rim2, 1, 3, 0.6, 0, 0.5, 'ground');
        fx.tween(glow, ev.a, ev.b, 0.5, C.rim2, 1, 3, 0.6, 0, 0.5, 'ground');
        break;
      case 'beam':
        fx.tween(glow, ev.x, ev.y - 100, 0.9, C.rim, 0.5, 2, 0.9, 0, 1);
        break;
      case 'lampOut':
        fx.tween(glow, ev.x, ev.y - 57, 0.5, C.amber, 2, 0.2, 1, 0, 1);
        for (let i = 0; i < 5; i++) this.smokePuff(ev.x + (Math.random() - 0.5) * 16, ev.y - 60, (Math.random() - 0.5) * 20, -30, 0.6);
        break;
      case 'lampLit':
        fx.lampLit(ev.x, ev.y - 40);
        fx.tween(ring, ev.x, ev.y, 0.6, C.amber2, 0.3, LIGHTS.safeR / 56, 1, 0, 1);
        break;
      case 'snuff':
        fx.tween(glow, ev.y > 0 ? ev.b : ev.b, ev.c - 110, 0.9, C.violet, 0.4, 1.5, 0.8, 0, 1);
        break;
      case 'hands':
        if (!calm) R.shake(1.5, 0.12);
        break;
      case 'door':
        if (!calm) R.shake(2.5, 0.25);
        fx.burst(ev.x, ev.y, low ? 6 : 16, C.rim, 220, 0.5, 1.2);
        break;
      case 'lightsOut':
        fx.screenFlash(calm ? 0.1 : 0.25, C.violet, sim.hero.x, sim.hero.y);
        if (!calm) R.shake(2, LIGHTS.warn);
        break;
      case 'lightsHit':
        fx.screenFlash(calm ? 0.15 : 0.45, ev.a ? C.amber2 : C.rim, sim.hero.x, sim.hero.y);
        if (!calm) R.shake(8, 0.4);
        fx.tween(ring, 0, 0, 0.7, C.rim, 1, (this.a?.floorR ?? ARENA_R) / 56, 1, 0, 1);
        break;
      case 'phase':
        fx.screenFlash(calm ? 0.12 : 0.4, C.rim, ev.x, ev.y);
        if (!calm) R.shake(6, 0.9);
        fx.tween(ring, ev.x, ev.y, 1.0, C.rim, 0.5, 8, 1, 0, 0.6);
        for (let i = 0; i < 18; i++) {
          const an = (i / 18) * Math.PI * 2;
          this.smokePuff(ev.x + Math.cos(an) * 40, ev.y - 40 + Math.sin(an) * 30, Math.cos(an) * 160, Math.sin(an) * 100 - 30, 1.2);
        }
        break;
      case 'defeat':
        fx.screenFlash(calm ? 0.2 : 0.6, 0xfff1d0, ev.a, ev.b);
        if (!calm) R.shake(5, 1.2);
        for (const l of this.a?.lamps ?? []) fx.lampLit(l.x, l.y - 40);
        fx.tween(ring, ev.a, ev.b, 1.6, C.amber2, 0.5, 12, 1, 0, 0.6);
        break;
    }
    return true;
  }

  destroy(): void {
    for (const f of this.flashes) f.g.destroy();
    this.flashes.length = 0;
    for (const p of this.parts) p.s.destroy();
    for (const s of this.free) s.destroy();
    this.parts.length = 0;
    this.free.length = 0;
    this.L.rim.clear();
    const all = [this.floor, this.crackG, this.mirrorG, this.overG, this.body, this.dark, this.dawn, this.rimGlow, this.eyeGlow, this.lanternGlow, ...this.lampSpr, ...this.lampGlow, ...this.doorSpr, ...this.doorGlyph, ...this.doorGlow];
    for (const o of all) o.destroy({ children: true });
  }
}

/** Anchors of the level's sprites (the atlas frames carry no anchor of their own). */
const ANCHORS: Record<string, [number, number]> = {};
for (const [n, d] of Object.entries(umbraSprites())) ANCHORS[n] = [d.ax, d.ay];
ANCHORS.shadow = [0.5, 0.5];

export const UMBRA_VIEW: LevelViewDef<UmbraArena> = {
  background: 0x030106,
  sprites: umbraSprites,
  groundTile: umbraGroundTile,
  vignette: umbraVignette,
  danger: { fill: C.danger, hot: C.hot },
  heroLight: { tint: 0xffb347, scale: 2.4, alpha: 0.55 },
  create: (ctx) => new UmbraView(ctx),
};

void BOSS;
void Texture;

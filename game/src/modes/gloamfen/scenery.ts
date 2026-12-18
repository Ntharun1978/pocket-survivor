import { Container, Sprite } from 'pixi.js';
import type { Atlas } from '../../art/atlas';
import { seeded } from '../../art/draw';
import { hex, P } from '../../art/palette';
import { ARENA_R } from '../../sim/data';
import type { Lamp } from './world';

interface Item {
  s: Sprite;
  x: number;
  y: number;
  sway: number; // 0 = rigid
  phase: number;
  pad: number;
}

interface LampView {
  lamp: Lamp;
  post: Sprite;
  pool: Sprite; // light on the ground
  halo: Sprite; // glow at the glass
  lit: boolean;
  k: number; // 0..1 warm-up after lighting
}

interface Fly {
  s: Sprite;
  x: number;
  y: number;
  a: number;
  sp: number;
  ph: number;
}

/**
 * Everything that makes the clearing a place: black pools, stones, reeds,
 * the reed bank around the rim, the old lamps and drifting fireflies. The
 * layout is fixed so the lamps and stones work as landmarks run after run.
 */
export class Scenery {
  private items: Item[] = [];
  private lamps: LampView[] = [];
  private flies: Fly[] = [];
  private time = 0;

  constructor(
    private atlas: Atlas,
    private flat: Container, // on the ground, under everything
    private rim: Container, // over the dark rim water
    private ents: Container, // y-sorted with the characters
    private glowGround: Container,
    private add: Container,
  ) {
    this.build();
  }

  private put(layer: Container, name: string, x: number, y: number, scale = 1, flip = false, sway = 0, tint = 0xffffff, alpha = 1): Sprite {
    const s = new Sprite(this.atlas.get(name));
    s.position.set(x, y);
    s.scale.set(flip ? -scale : scale, scale);
    s.tint = tint;
    s.alpha = alpha;
    s.visible = false;
    layer.addChild(s);
    if (layer === this.ents) s.zIndex = y;
    this.items.push({ s, x, y, sway, phase: (x * 0.013 + y * 0.007) % 6.28, pad: Math.max(s.texture.width, s.texture.height) * scale + 20 });
    return s;
  }

  private build(): void {
    const rnd = seeded(4711);
    const taken: [number, number, number][] = [[0, 0, 120]]; // keep the start clear
    const free = (x: number, y: number, r: number) => {
      for (const [tx, ty, tr] of taken) if ((x - tx) ** 2 + (y - ty) ** 2 < (r + tr) ** 2) return false;
      return true;
    };
    const spot = (r: number, maxR = ARENA_R - 60): [number, number] | null => {
      for (let tries = 0; tries < 30; tries++) {
        const a = rnd() * Math.PI * 2;
        const d = Math.sqrt(rnd()) * maxR;
        const x = Math.cos(a) * d;
        const y = Math.sin(a) * d;
        if (free(x, y, r)) {
          taken.push([x, y, r]);
          return [x, y];
        }
      }
      return null;
    };
    // black pools with lilies and a fringe of reeds
    for (let i = 0; i < 13; i++) {
      const big = i % 3 !== 2;
      const p = spot(big ? 90 : 60);
      if (!p) continue;
      this.put(this.flat, big ? 'pool_a' : 'pool_b', p[0], p[1], 0.9 + rnd() * 0.5, rnd() < 0.5);
      if (rnd() < 0.7) this.put(this.flat, 'lily', p[0] + (rnd() - 0.5) * 50, p[1] + (rnd() - 0.5) * 20, 1, rnd() < 0.5);
      const n = 2 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) {
        const a = rnd() * Math.PI * 2;
        this.put(this.flat, rnd() < 0.5 ? 'reeds_a' : 'reeds_b', p[0] + Math.cos(a) * (big ? 62 : 42), p[1] + Math.sin(a) * (big ? 34 : 24), 0.8 + rnd() * 0.4, rnd() < 0.5, 0.05);
      }
    }
    for (let i = 0; i < 16; i++) {
      const p = spot(34);
      if (p) this.put(this.flat, i % 3 === 0 ? 'stone_a' : 'stone_b', p[0], p[1], 0.9 + rnd() * 0.5, rnd() < 0.5);
    }
    for (let i = 0; i < 9; i++) {
      const p = spot(30);
      if (p) this.put(this.flat, 'stump', p[0], p[1], 0.9 + rnd() * 0.3, rnd() < 0.5);
    }
    for (let i = 0; i < 70; i++) {
      const p = spot(16);
      if (p) this.put(this.flat, ['reeds_a', 'reeds_b', 'reeds_c', 'reeds_c'][i % 4], p[0], p[1], 0.75 + rnd() * 0.5, rnd() < 0.5, 0.06);
    }
    for (let i = 0; i < 44; i++) {
      const p = spot(12);
      if (p) this.put(this.flat, i % 2 ? 'shroom_a' : 'shroom_b', p[0], p[1], 0.9 + rnd() * 0.4, rnd() < 0.5);
    }
    for (let i = 0; i < 10; i++) {
      const p = spot(14);
      if (p) this.put(this.flat, 'bones', p[0], p[1], 1, rnd() < 0.5);
    }
    // the reed bank and rocks that close the clearing
    const step = 30;
    const n = Math.floor((Math.PI * 2 * ARENA_R) / step);
    const bank: { name: string; x: number; y: number; sc: number; flip: boolean; sway: number; tint: number }[] = [];
    for (let ring = 1; ring >= 0; ring--) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.01;
        const d = ARENA_R + 26 + ring * 46 + rnd() * 22;
        bank.push({ name: 'rim_reed', x: Math.cos(a) * d, y: Math.sin(a) * d, sc: 0.95 + rnd() * 0.5, flip: rnd() < 0.5, sway: 0.035, tint: ring ? 0x6f7f95 : 0xffffff });
        if (ring === 0 && i % 9 === 4) bank.push({ name: 'rim_rock', x: Math.cos(a) * (d + 70), y: Math.sin(a) * (d + 70), sc: 1 + rnd() * 0.4, flip: rnd() < 0.5, sway: 0, tint: 0x8fa0b5 });
        if (ring === 0 && i % 7 === 2) bank.push({ name: 'lily', x: Math.cos(a) * (d + 96), y: Math.sin(a) * (d + 96), sc: 1.1, flip: rnd() < 0.5, sway: 0, tint: 0x9fb0c5 });
      }
    }
    bank.sort((p, q) => p.y - q.y); // nearer reeds overlap the ones behind
    for (const b of bank) this.put(this.rim, b.name, b.x, b.y, b.sc, b.flip, b.sway, b.tint);
    for (let i = 0; i < 14; i++) {
      const s = new Sprite(this.atlas.get('firefly'));
      s.anchor.set(0.5);
      s.blendMode = 'add';
      this.add.addChild(s);
      this.flies.push({ s, x: (rnd() - 0.5) * 500, y: (rnd() - 0.5) * 900, a: rnd() * 6.28, sp: 10 + rnd() * 14, ph: rnd() * 6.28 });
    }
  }

  /** Binds the lamp sprites to this run's lamps. */
  setLamps(lamps: Lamp[]): void {
    for (const v of this.lamps) {
      v.post.destroy();
      v.pool.destroy();
      v.halo.destroy();
    }
    this.lamps.length = 0;
    const glow = this.atlas.get('glow');
    for (const lamp of lamps) {
      const post = new Sprite(this.atlas.get(lamp.lit ? 'lamp_on' : 'lamp_off'));
      post.position.set(lamp.x, lamp.y);
      post.zIndex = lamp.y;
      this.ents.addChild(post);
      const pool = new Sprite(glow);
      pool.anchor.set(0.5);
      pool.blendMode = 'add';
      pool.tint = hex(P.amber2);
      pool.position.set(lamp.x, lamp.y - 2);
      this.glowGround.addChild(pool);
      const halo = new Sprite(glow);
      halo.anchor.set(0.5);
      halo.blendMode = 'add';
      halo.tint = hex(P.amber3);
      halo.position.set(lamp.x + 8, lamp.y - 52);
      this.add.addChild(halo);
      this.lamps.push({ lamp, post, pool, halo, lit: lamp.lit, k: lamp.lit ? 1 : 0 });
    }
  }

  /** Removes every sprite this scenery put into the world. */
  destroy(): void {
    for (const it of this.items) it.s.destroy();
    for (const v of this.lamps) {
      v.post.destroy();
      v.pool.destroy();
      v.halo.destroy();
    }
    for (const f of this.flies) f.s.destroy();
    this.items.length = this.lamps.length = this.flies.length = 0;
  }

  update(dt: number, camX: number, camY: number, hw: number, up: number, down: number, low: boolean): void {
    this.time += dt;
    const t = this.time;
    for (const it of this.items) {
      const dx = it.x - camX;
      const dy = it.y - camY;
      const vis = dx > -hw - it.pad && dx < hw + it.pad && dy > -up - it.pad && dy < down + it.pad;
      it.s.visible = vis;
      if (vis && it.sway) it.s.skew.x = Math.sin(t * 1.3 + it.phase) * it.sway + Math.sin(t * 2.9 + it.phase * 2) * it.sway * 0.4;
    }
    for (const v of this.lamps) {
      if (v.lamp.lit !== v.lit) {
        v.lit = v.lamp.lit;
        v.post.texture = this.atlas.get(v.lit ? 'lamp_on' : 'lamp_off');
      }
      v.k += ((v.lit ? 1 : 0) - v.k) * Math.min(1, dt * 4);
      const dx = v.lamp.x - camX;
      const dy = v.lamp.y - camY;
      const vis = dx > -hw - 160 && dx < hw + 160 && dy > -up - 160 && dy < down + 200;
      v.post.visible = vis;
      const on = vis && v.k > 0.02;
      v.pool.visible = on;
      v.halo.visible = vis;
      if (on) {
        const fl = 0.9 + Math.sin(t * 7 + v.lamp.id) * 0.05 + Math.sin(t * 13.7 + v.lamp.id * 2) * 0.04;
        v.pool.scale.set(3.4 * v.k * fl, 2.1 * v.k * fl);
        v.pool.alpha = 0.34 * v.k;
        v.halo.tint = hex(P.amber3);
        v.halo.scale.set(0.95 * fl);
        v.halo.alpha = 0.75 * v.k;
      } else if (vis) {
        // a cold glint on the glass says "this can be lit"
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + v.lamp.id * 1.7);
        v.halo.tint = hex(P.storm2);
        v.halo.scale.set(0.3 + pulse * 0.12);
        v.halo.alpha = 0.16 + pulse * 0.2;
      }
    }
    const nFlies = low ? 5 : this.flies.length;
    for (let i = 0; i < this.flies.length; i++) {
      const f = this.flies[i];
      if (i >= nFlies) {
        f.s.visible = false;
        continue;
      }
      f.a += Math.sin(t * 0.7 + f.ph) * dt * 1.6;
      f.x += Math.cos(f.a) * f.sp * dt;
      f.y += Math.sin(f.a) * f.sp * 0.7 * dt;
      // wrap around the view so there are always a few in sight
      if (f.x - camX > hw + 40) f.x -= hw * 2 + 80;
      else if (f.x - camX < -hw - 40) f.x += hw * 2 + 80;
      if (f.y - camY > down + 40) f.y -= up + down + 80;
      else if (f.y - camY < -up - 40) f.y += up + down + 80;
      f.s.visible = true;
      f.s.position.set(f.x, f.y);
      const blink = Math.max(0, Math.sin(t * 1.9 + f.ph * 3));
      f.s.alpha = 0.25 + blink * 0.75;
      f.s.scale.set(0.8 + blink * 0.5);
    }
  }
}

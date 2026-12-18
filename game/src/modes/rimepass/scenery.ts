// The pass as it is drawn: a road climbing between pines and rock. It is far
// too long to build at once, so it is laid out in chunks around the camera,
// always the same chunks for the same stretch of road.
import { Container, Graphics, Sprite } from 'pixi.js';
import type { Atlas } from '../../art/atlas';
import { seeded } from '../../art/draw';
import { LEGS, ROAD, roadX, legAt } from './data';

const CHUNK = 320;

interface Item {
  tex: string;
  x: number;
  y: number;
  s: number;
  flip: boolean;
  /** Flat on the snow (drawn under everything) or standing (sorted with the characters). */
  flat: boolean;
  rot: number;
  alpha: number;
}

function chunkItems(i: number, blocked: (x: number, y: number) => boolean): Item[] {
  const out: Item[] = [];
  const rnd = seeded(7001 + (i + 4000) * 131);
  const u0 = i * CHUNK;
  const put = (tex: string, u: number, off: number, s: number, flat = false, rot = 0, alpha = 1) => {
    const x = roadX(u) + off;
    if (!flat && Math.abs(off) < ROAD.corridor && blocked(x, -u)) return;
    out.push({ tex, x, y: -u, s, flip: rnd() < 0.5, flat, rot, alpha });
  };
  // the walls of the pass: pines and rock, thickest right at the edge
  for (const side of [-1, 1]) {
    for (let n = 0; n < 12; n++) {
      const u = u0 + rnd() * CHUNK;
      const off = ROAD.corridor + 16 + Math.pow(rnd(), 1.6) * 300;
      const r = rnd();
      if (r < 0.14 && off < ROAD.corridor + 190) put('rock_big', u, side * (off + 30), 0.9 + rnd() * 0.35);
      else if (r < 0.3) put('pine_small', u, side * off, 1 + rnd() * 0.35);
      else put(r < 0.65 ? 'pine_a' : 'pine_b', u, side * off, 0.95 + rnd() * 0.4);
    }
  }
  const sideOff = (lo: number, hi: number) => (rnd() < 0.5 ? -1 : 1) * (lo + rnd() * (hi - lo));
  // inside the pass, each leg of the road has its own look
  const leg = legAt(u0 + CHUNK / 2);
  const drifts = leg === 2 ? 6 : 4;
  for (let n = 0; n < drifts; n++) put(rnd() < 0.5 ? 'drift_a' : 'drift_b', u0 + rnd() * CHUNK, sideOff(100, 410), 1 + rnd() * 0.7, true);
  for (let n = leg >= 2 ? 3 : 2; n > 0; n--) put(rnd() < 0.5 ? 'rock_a' : 'rock_b', u0 + rnd() * CHUNK, sideOff(120, 400), 0.8 + rnd() * 0.45);
  for (let n = leg === 0 ? 5 : 3; n > 0; n--) put('tuft_a', u0 + rnd() * CHUNK, sideOff(88, 400), 0.9 + rnd() * 0.4);
  if (leg === 0) {
    // Pinefoot: the wood still stands close to the road
    for (let n = 0; n < 3; n++) put(rnd() < 0.6 ? 'pine_small' : rnd() < 0.5 ? 'pine_a' : 'pine_b', u0 + rnd() * CHUNK, sideOff(170, 410), 0.85 + rnd() * 0.3);
  } else if (leg === 1) {
    // the Frozen Tarn: bare and windswept, hardly a tree
    // (the black ice itself is part of the play, drawn by the view: no look-alikes here)
    for (let n = 0; n < 2; n++) put(rnd() < 0.5 ? 'rock_a' : 'tuft_a', u0 + rnd() * CHUNK, sideOff(200, 410), 0.8 + rnd() * 0.4);
    if (rnd() < 0.4) put('pine_small', u0 + rnd() * CHUNK, sideOff(300, 410), 0.9 + rnd() * 0.3);
  } else if (leg === 2) {
    // the Howling Shelf: scoured rock
    if (rnd() < 0.7) put('rock_big', u0 + rnd() * CHUNK, sideOff(230, 400), 0.8 + rnd() * 0.3);
  } else if (leg === 3) {
    if (rnd() < 0.5) put('pine_small', u0 + rnd() * CHUNK, sideOff(240, 405), 0.95 + rnd() * 0.3);
  }
  // cairns mark the way; the cairnfield is thick with them
  const field = u0 >= LEGS[3] - 100 && u0 < LEGS[4];
  if (field) for (let n = 0; n < 3; n++) put(rnd() < 0.5 ? 'cairn_a' : 'cairn_b', u0 + rnd() * CHUNK, sideOff(100, 390), 0.9 + rnd() * 0.5);
  else if (rnd() < 0.22) put(rnd() < 0.5 ? 'cairn_a' : 'cairn_b', u0 + rnd() * CHUNK, sideOff(84, 100), 0.9);
  // the road itself: ruts and old tracks
  for (let u = u0 + 20; u < u0 + CHUNK; u += 84) {
    const slope = (roadX(u + 8) - roadX(u - 8)) / 16;
    out.push({ tex: rnd() < 0.55 ? 'rut_a' : 'rut_b', x: roadX(u) + (rnd() - 0.5) * 16, y: -u, s: 1, flip: false, flat: true, rot: Math.atan2(-1, slope), alpha: 0.85 });
  }
  return out;
}

export class RimeScenery {
  private chunks = new Map<number, Sprite[]>();
  private freeFlat: Sprite[] = [];
  private freeTall: Sprite[] = [];
  private road = new Graphics();
  private roadAt = NaN;

  constructor(
    private atlas: Atlas,
    private decals: Container,
    private ents: Container,
    private blocked: (x: number, y: number) => boolean,
  ) {
    decals.addChild(this.road);
  }

  update(camY: number, top: number, bot: number): void {
    const u = -camY;
    const lo = Math.floor((u - bot - 160) / CHUNK);
    const hi = Math.floor((u + top + 200) / CHUNK);
    for (const [i, list] of this.chunks) {
      if (i < lo - 1 || i > hi + 1) {
        for (const s of list) {
          s.visible = false;
          ((s as Sprite & { _flat?: boolean })._flat ? this.freeFlat : this.freeTall).push(s);
        }
        this.chunks.delete(i);
      }
    }
    for (let i = lo; i <= hi; i++) if (!this.chunks.has(i)) this.chunks.set(i, this.build(i));
    if (!(Math.abs(u - this.roadAt) < 240)) this.drawRoad(u);
  }

  private build(i: number): Sprite[] {
    const list: Sprite[] = [];
    for (const it of chunkItems(i, this.blocked)) {
      const s = (it.flat ? this.freeFlat.pop() : this.freeTall.pop()) ?? (it.flat ? this.decals : this.ents).addChild(new Sprite());
      (s as Sprite & { _flat?: boolean })._flat = it.flat;
      const t = this.atlas.get(it.tex);
      s.texture = t;
      s.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
      s.position.set(it.x, it.y);
      s.scale.set(it.flip ? -it.s : it.s, it.s);
      s.rotation = it.rot;
      s.alpha = it.alpha;
      s.zIndex = it.y;
      s.visible = true;
      list.push(s);
    }
    return list;
  }

  /** The packed snow of the road, redrawn for the stretch around the camera. */
  private drawRoad(u: number): void {
    this.roadAt = u;
    const g = this.road;
    g.clear();
    const a = u - 900;
    const b = u + 900;
    const left: number[] = [];
    const right: number[] = [];
    for (let v = a; v <= b; v += 24) {
      const x = roadX(v);
      left.push(x - ROAD.half, -v);
      right.unshift(x + ROAD.half, -v);
    }
    // right was built reversed as (x, y) pairs pushed to the front: restore pair order
    const rr: number[] = [];
    for (let k = 0; k < right.length; k += 2) rr.push(right[k], right[k + 1]);
    g.poly([...left, ...rr]).fill({ color: 0x2c426e, alpha: 0.13 });
    for (const side of [-1, 1]) {
      g.moveTo(roadX(a) + side * ROAD.half, -a);
      for (let v = a + 24; v <= b; v += 24) g.lineTo(roadX(v) + side * ROAD.half, -v);
      g.stroke({ width: 5, color: 0xffffff, alpha: 0.5 });
      g.moveTo(roadX(a) + side * (ROAD.half + 3), -a);
      for (let v = a + 24; v <= b; v += 24) g.lineTo(roadX(v) + side * (ROAD.half + 3), -v);
      g.stroke({ width: 2, color: 0x2c426e, alpha: 0.16 });
    }
  }

  destroy(): void {
    for (const list of this.chunks.values()) for (const s of list) s.destroy();
    for (const s of [...this.freeFlat, ...this.freeTall]) s.destroy();
    this.chunks.clear();
    this.freeFlat.length = this.freeTall.length = 0;
    this.road.destroy();
  }
}

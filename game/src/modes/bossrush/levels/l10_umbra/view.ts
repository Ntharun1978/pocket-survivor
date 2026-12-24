// How the Undercroft Heart and Umbra look.
//
// Umbra is a puppet built like Wick's own (render/hero.ts), three times his
// height, black, with a pale contour and a backlight behind it. Once the lamps
// go out it is drawn above the darkness, so the shape is never lost.
//
// The arena is a different place in every phase:
//   1 the mirror floor: lit, polished stone; each reflection is the other one
//   2 the lamps go out: black, and the dark beyond the light has eyes
//   3 the ten doors: the floor is a rose window, one petal per ward broken
//   4 the collapsing wick: the floor breaks to a black disc before a corona
// and the defeat turns that eclipse into a sunrise. The simulation stops
// ticking the arena when the boss falls, so the last scene runs on `deadT`.
import { AlphaFilter, Container, Graphics, Sprite } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, ViewCtx, ViewLayers } from '../../../types';
import { arcPath } from '../../arc';
import type { LevelView, LevelViewDef } from '../../contract';
import { U, umbraGroundTile, umbraSprites, umbraVignette, WARD_COL } from './art';
import { ARENA_R, BEAM, HANDS, HZ, LAMP, LIGHTS, MIRROR, RING, SNUFF } from './data';
import { leadsInto, nearestLead, type UmbraArena } from './sim';

const hx = (s: string): number => parseInt(s.slice(1), 16);
const C = {
  rim: hx(U.rim),
  rim2: hx(U.rim2),
  violet: hx(U.violet),
  mid: hx(U.mid),
  bone: hx(U.bone),
  brass: hx(U.brass),
  amber: hx(U.amber),
  amber2: hx(U.amber2),
  dawn: 0xffc987,
  danger: 0xff4fae,
  hot: 0xfff0fa,
};
const WARD = WARD_COL.map(hx);
/** The stone's tint in each phase, and at dawn. */
const GROUND = [0xc2bbd6, 0x6f6a9c, 0x7d769e, 0x575070];
const GROUND_DAWN = 0xffdca0;
const SCONCES = 20;
const TAU = Math.PI * 2;

/** The defeat, in seconds since it fell. */
const END = { crack: 0.35, fold: 0.85, slide0: 0.75, home: 1.4, lamp: 0.5, lampGap: 0.14, wall0: 0.85, wall1: 1.7, floor0: 0.8, floor1: 1.9, dawn0: 0.95, dawn1: 2.1, cheer: 1.4 };
/** The entrance: the shadow grows, slides away from his feet, stands up. */
const RISE = { grow: 1.15, eyes: 1.05, stand0: 2.2, stand1: 2.85 };

interface Part {
  s: Sprite;
  vx: number;
  vy: number;
  life: number;
  max: number;
  s0: number;
  s1: number;
  a0: number;
  /** Light drunk by the lantern: flies to wherever the lantern is. */
  drunk: boolean;
}

interface Flash {
  g: Graphics;
  life: number;
  max: number;
  close: boolean;
}

/** What the body is doing, as amounts; the drawn pose eases toward the wanted one. */
interface Pose {
  raise: number;
  reach: number;
  lean: number;
  lift: number;
  squash: number;
  tilt: number;
  aim: number;
}
const rest = (): Pose => ({ raise: 0, reach: 0, lean: 0, lift: 0, squash: 0, tilt: 0, aim: 0 });

const clamp01 = (k: number): number => (k < 0 ? 0 : k > 1 ? 1 : k);
const smooth = (k: number): number => {
  const x = clamp01(k);
  return x * x * (3 - 2 * x);
};
const mixCol = (a: number, b: number, k: number): number => {
  const f = (s: number): number => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s;
  return f(16) | f(8) | f(0);
};

class UmbraView implements LevelView<UmbraArena> {
  enemyArt = {};
  private L: ViewLayers;
  // the floor, bottom to top
  private floor = new Graphics();
  private sheen: Sprite;
  private seal: Sprite;
  private petals: Sprite[] = [];
  private petalSign: Sprite[] = [];
  private pools: Sprite[] = [];
  private wickMirror: Sprite;
  private umbraMirror = new Container();
  private threadG = new Graphics();
  private crackG = new Graphics();
  // things that stand
  private lampSpr: Sprite[] = [];
  private lampGlow: Sprite[] = [];
  private lampOn = [1, 1, 1, 1];
  private wall: Sprite[] = [];
  private wallGlow: Sprite[] = [];
  private wallOn: number[] = [];
  // the dark, and what shows above it
  private dark = new Container();
  private darkG = new Graphics();
  private heroHole: Sprite;
  private lampHole: Sprite[] = [];
  private beyond = new Container();
  private veinG = new Graphics();
  /** The doomed part of the floor splitting, just before it falls. */
  private fissureG = new Graphics();
  private corona: Sprite[] = [];
  private slabs: { s: Sprite; a: number; r: number; w: number; sc: number }[] = [];
  private watchers: { s: Sprite; x: number; y: number; ph: number; on: number }[] = [];
  private doorSpr: Sprite[] = [];
  private doorGlow: Sprite[] = [];
  private front = new Container();
  private beacon: Sprite[] = [];
  private overG = new Graphics();
  private laneSign: Sprite[] = [];
  /** Stand-ins for the doors of lanes that start out of sight. */
  private laneDoor: Sprite[] = [];
  /** 0..1: how far it has thinned because Wick, a relight ring or a mark is behind it. */
  private hides = 0;
  /** How large it stands; it eases between phases. */
  private size = 1;
  /** Wick's outline in the place he must stand in for Lights Out. */
  private stand = new Container();
  // the puppet
  private body = new Container();
  private flip = new Container();
  private shadow: Sprite;
  private aura: Sprite;
  private halo: Sprite[] = [];
  private freeArm: Sprite;
  private staffArm: Sprite;
  private cloak: Sprite;
  private headC = new Container();
  private head: Sprite;
  private face: Sprite;
  private flame: Sprite;
  private staff = new Container();
  private pole: Sprite;
  private lantern: Sprite;
  private lanternGlow: Sprite;
  /** It lying flat: the shadow it rises from, and folds back into. */
  private flat: Sprite;
  private flatAura: Sprite;
  private flatFace: Sprite;
  private p: Pose = rest();
  private want: Pose = rest();
  private hitK = 0;
  private pop = 0;
  private faceLerp = 1;
  private walk = 0;
  private lastX = 0;
  private lastY = 0;
  private lanternX = 0;
  private lanternY = 0;
  private seen = false;
  private stood = false;
  private puffT = 0;
  private trailT = 0;
  // the dawn
  private shafts: Sprite[] = [];
  private wash: Sprite;
  private deadT = -1;
  private cheered = false;
  private wick: Container;
  // running state
  private w = [1, 0, 0, 0];
  private darkV = 0;
  private lo = 0;
  private floorR = ARENA_R;
  private tint = 0xffffff;
  private parts: Part[] = [];
  private free: Sprite[] = [];
  private flashes: Flash[] = [];
  private drawnR = -1;
  private a: UmbraArena | null = null;
  private time = 0;
  private low = false;

  constructor(private ctx: ViewCtx) {
    const L = (this.L = ctx.layers);
    const sp = (n: string, add = false, tint = 0xffffff): Sprite => {
      const s = new Sprite(ctx.atlas.get(n));
      if (add) s.blendMode = 'add';
      s.tint = tint;
      return s;
    };
    // --- the floor
    this.drawFloor();
    this.sheen = sp('umbra_pool', true, 0x6f62b8);
    this.sheen.scale.set((ARENA_R * 1.15) / 64);
    this.seal = sp('umbra_seal');
    this.seal.scale.set(1.08);
    L.decals.addChild(this.floor, this.sheen);
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * TAU;
      const p = sp('umbra_petal', true, i === 9 ? 0xb9a8ff : WARD[i]);
      p.rotation = a;
      p.scale.set(2.52);
      const s = sp('umbra_sign' + i);
      s.position.set(Math.cos(a) * 236, Math.sin(a) * 236);
      s.scale.set(1.15);
      this.petals.push(p);
      this.petalSign.push(s);
    }
    L.decals.addChild(...this.petals, this.seal, ...this.petalSign);
    for (let i = 0; i < 4; i++) this.pools.push(sp('umbra_pool', true, 0xff9a2e));
    // each one's reflection in the polished floor is the other
    this.wickMirror = sp('umbra_sil');
    for (const [n, x, y] of [
      ['hero_cloak', 0, -5],
      ['hero_head', 0.5, -27],
      ['hero_staff', 10.5, -15],
    ] as [string, number, number][]) {
      const s = sp(n);
      s.position.set(x, y);
      this.umbraMirror.addChild(s);
    }
    L.decals.addChild(...this.pools, this.wickMirror, this.umbraMirror, this.crackG, this.threadG);
    this.drawRim();
    for (let i = 0; i < SCONCES; i++) {
      const a = ((i + 0.5) / SCONCES) * TAU;
      const s = sp('umbra_sconce_lit');
      s.position.set(Math.cos(a) * (ARENA_R + 14), Math.sin(a) * (ARENA_R + 14));
      s.scale.set(1.4);
      const g = sp('umbra_pool', true, C.amber);
      g.position.set(s.x * 0.975, s.y * 0.975 - 8);
      this.wall.push(s);
      this.wallGlow.push(g);
      this.wallOn.push(1);
    }
    L.rimDecor.addChild(...this.wallGlow, ...this.wall);
    for (let i = 0; i < 4; i++) {
      const s = sp('umbra_lamp_lit');
      s.scale.set(1.12);
      this.lampSpr.push(s);
      this.lampGlow.push(sp('umbra_pool', true, C.amber2));
      L.ents.addChild(s);
    }
    L.add.addChild(...this.lampGlow);

    // --- the dark: a sheet with soft holes erased from it, isolated by a filter so the holes cut only the sheet
    this.dark.addChild(this.darkG);
    this.heroHole = this.hole();
    for (let i = 0; i < 4; i++) this.lampHole.push(this.hole());
    this.dark.filters = [new AlphaFilter({ alpha: 1 })];
    this.dark.visible = false;
    // --- above it: what lies beyond the broken floor, the eyes, the doors
    this.drawVeins();
    this.drawFissures();
    this.veinG.blendMode = 'add';
    this.fissureG.blendMode = 'add';
    this.beyond.addChild(this.veinG, this.fissureG);
    for (let k = 0; k < 2; k++) this.corona.push(sp('umbra_corona', true, k ? C.rim2 : 0xe6dcff));
    this.beyond.addChild(...this.corona);
    let seed = 7;
    const rnd = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 26; i++) {
      const s = sp('umbra_slab' + (i % 3));
      this.slabs.push({ s, a: rnd() * TAU, r: 372 + rnd() * 250, w: (rnd() - 0.5) * 0.12, sc: 0.6 + rnd() * 1.1 });
      this.beyond.addChild(s);
    }
    for (let i = 0; i < 84; i++) {
      const a = rnd() * TAU;
      const r = 170 + Math.sqrt(rnd()) * 440;
      const s = sp('umbra_watcher', true);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      s.position.set(x, y);
      this.watchers.push({ s, x, y, ph: rnd() * 20, on: 0 });
      this.beyond.addChild(s);
    }
    for (let i = 0; i < 10; i++) {
      const g = sp('umbra_pool', true, WARD[i]);
      const d = sp('umbra_door' + i);
      this.doorSpr.push(d);
      this.doorGlow.push(g);
      this.beyond.addChild(g, d);
    }
    // --- the puppet
    this.shadow = sp('shadow', false, 0x000000);
    this.aura = sp('umbra_aura', true);
    this.freeArm = sp('umbra_arm_a');
    this.staffArm = sp('umbra_arm_a');
    this.cloak = sp('umbra_cloak00');
    this.head = sp('umbra_head');
    this.face = sp('umbra_face');
    this.flame = sp('umbra_flame0', true);
    this.pole = sp('umbra_staff');
    this.lantern = sp('umbra_lantern');
    this.lantern.position.set(39, -115);
    this.lanternGlow = sp('umbra_pool', true, C.rim2);
    this.lanternGlow.position.set(39, -86);
    this.staff.addChild(this.pole, this.lanternGlow, this.lantern);
    this.flame.position.set(-69, -113);
    this.face.position.set(5, -15);
    this.headC.addChild(this.flame, this.head, this.face);
    for (let i = 0; i < 10; i++) this.halo.push(sp('umbra_sign' + i));
    this.flip.addChild(this.aura, this.freeArm, this.cloak, this.headC, this.staffArm, this.staff);
    this.body.addChild(this.shadow, ...this.halo, this.flip);
    L.ents.addChild(this.body);
    this.flat = sp('umbra_sil');
    this.flatAura = sp('umbra_aura', true);
    this.flatFace = sp('umbra_face');
    for (let i = 0; i < 4; i++) this.beacon.push(sp('umbra_shaft', true, C.amber2));
    this.front.addChild(this.flatAura, this.flat, this.flatFace, ...this.beacon);
    for (let i = 0; i < 6; i++) {
      this.laneSign.push(sp('umbra_sign0'));
      this.laneDoor.push(sp('umbra_door0'));
    }
    L.top.addChildAt(this.dark, 0);
    L.top.addChildAt(this.beyond, 1);
    L.top.addChildAt(this.front, 2);
    L.top.addChild(this.overG, ...this.laneDoor, ...this.laneSign);
    for (const [n, x, y] of [
      ['hero_cloak', 0, -5],
      ['hero_head', 0.5, -27],
      ['hero_staff', 10.5, -15],
    ] as [string, number, number][]) {
      const q = sp(n, true, C.amber2);
      q.position.set(x, y);
      this.stand.addChild(q);
    }
    this.stand.visible = false;
    L.top.addChild(this.stand);
    // --- the dawn
    this.wash = sp('umbra_pool', true, C.dawn);
    for (let i = 0; i < 6; i++) this.shafts.push(sp('umbra_shaft', true, i ? 0xffc27a : 0xffdca6));
    L.add.addChild(this.wash, ...this.shafts);
    this.wick = ctx.renderer.hero.root;
    this.clearState();
  }

  private hole(): Sprite {
    const s = new Sprite(this.ctx.atlas.get('umbra_hole'));
    s.blendMode = 'erase';
    this.dark.addChild(s);
    return s;
  }

  private tex(s: Sprite, name: string): void {
    const t = this.ctx.atlas.get(name);
    if (s.texture === t) return;
    s.texture = t;
    if (t.defaultAnchor) s.anchor.copyFrom(t.defaultAnchor);
  }

  // ------------------------------------------------------------ fixed drawings

  private drawFloor(): void {
    const g = this.floor;
    // brass rings and ward marks let into the stone
    for (const [r, w, col, a] of [
      [ARENA_R - 16, 4, C.brass, 0.75],
      [ARENA_R - 62, 2, C.brass, 0.5],
      [RING.r + 10, 5, 0x120b1e, 0.5],
      [RING.r + 8, 2.5, C.brass, 0.7],
      [LAMP.ring, 1.5, C.mid, 0.6],
      [130, 2, C.brass, 0.5],
    ] as [number, number, number, number][])
      g.circle(0, 0, r).stroke({ width: w, color: col, alpha: a });
    for (let i = 0; i < 100; i++) {
      const a = (i / 100) * TAU;
      const big = i % 10 === 0;
      const r1 = big ? ARENA_R - 18 : ARENA_R - 48;
      g.moveTo(Math.cos(a) * (ARENA_R - 60), Math.sin(a) * (ARENA_R - 60)).lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    }
    g.stroke({ width: 1.6, color: C.brass, alpha: 0.45 });
    // the ten axes of the heart
    for (let i = 0; i < 10; i++) {
      const a = ((i + 0.5) / 10) * TAU - Math.PI / 2;
      g.moveTo(Math.cos(a) * 132, Math.sin(a) * 132).lineTo(Math.cos(a) * (ARENA_R - 64), Math.sin(a) * (ARENA_R - 64));
    }
    g.stroke({ width: 2, color: 0x120b1e, alpha: 0.5 });
    // the abyss beyond the wall
    g.circle(0, 0, 2600).fill({ color: 0x030106, alpha: 1 });
    g.circle(0, 0, ARENA_R + 30).cut();
  }

  private drawRim(): void {
    const g = this.L.rim;
    g.clear();
    g.circle(0, 0, ARENA_R + 16).stroke({ width: 36, color: 0x130c20, alpha: 1 });
    g.circle(0, 0, ARENA_R + 32).stroke({ width: 3, color: 0x3a2f58, alpha: 1 });
    g.circle(0, 0, ARENA_R + 1).stroke({ width: 5, color: 0x4a3d6e, alpha: 1 });
    g.circle(0, 0, ARENA_R - 2).stroke({ width: 2, color: C.rim2, alpha: 0.5 });
  }

  /** Light showing through the cracks of the last piece of floor. */
  private drawVeins(): void {
    const g = this.veinG;
    for (const [w, a] of [
      [9, 0.12],
      [4, 0.25],
      [1.6, 0.9],
    ]) {
      for (let i = 0; i < 11; i++) {
        let an = (i / 11) * TAU + 0.21;
        let r = RING.r + 4;
        g.moveTo(Math.cos(an) * r, Math.sin(an) * r);
        const n = 4 + (i % 3);
        for (let k = 0; k < n; k++) {
          an += Math.sin(i * 5.1 + k * 2.7) * 0.075;
          r -= 24 + ((i * 7 + k * 5) % 4) * 6;
          g.lineTo(Math.cos(an) * r, Math.sin(an) * r);
          if (k === 1) {
            const b = an + (i % 2 ? 0.14 : -0.14);
            g.lineTo(Math.cos(b) * (r - 34), Math.sin(b) * (r - 34)).moveTo(Math.cos(an) * r, Math.sin(an) * r);
          }
        }
      }
      g.stroke({ width: w, color: C.rim, alpha: a, join: 'round' });
    }
  }

  /** Everything outside the last ring splits: this is the part that will go. */
  private drawFissures(): void {
    const g = this.fissureG;
    for (const [w, a] of [
      [16, 0.1],
      [6, 0.3],
      [2.4, 1],
    ]) {
      for (let i = 0; i < 26; i++) {
        let an = (i / 26) * TAU + 0.1;
        let r = RING.r + 10;
        g.moveTo(Math.cos(an) * r, Math.sin(an) * r);
        for (let k = 0; r < ARENA_R - 10; k++) {
          an += Math.sin(i * 3.7 + k * 4.3) * 0.085;
          r += 38 + ((i * 5 + k * 3) % 4) * 11;
          g.lineTo(Math.cos(an) * r, Math.sin(an) * r);
        }
      }
      g.stroke({ width: w, color: C.rim, alpha: a, join: 'round' });
      g.circle(0, 0, RING.r + 10).stroke({ width: w * 1.6, color: C.rim, alpha: a });
    }
  }

  /** Phase 4: the floor outside the ring falls away along a jagged edge. */
  private drawCrack(r: number): void {
    const g = this.crackG;
    g.clear();
    if (r >= ARENA_R - 1) return;
    const pts: number[] = [];
    const low: number[] = [];
    const n = 80;
    for (let i = 0; i < n; i++) {
      const an = (i / n) * TAU;
      const j = r + 9 + Math.sin(i * 7.3) * 6 + Math.sin(i * 2.1) * 4;
      pts.push(Math.cos(an) * j, Math.sin(an) * j);
      low.push(Math.cos(an) * j, Math.sin(an) * j + 26);
    }
    g.circle(0, 0, ARENA_R + 60).fill({ color: 0x030106, alpha: 1 });
    // the broken thickness of the floor, seen from above and a little south
    g.poly(low).fill({ color: 0x1d1430, alpha: 1 });
    g.poly(low).stroke({ width: 2, color: 0x4b3b78, alpha: 0.9 });
    g.poly(pts).cut();
    g.poly(pts).stroke({ width: 3, color: C.rim, alpha: 0.9 });
  }

  // ------------------------------------------------------------ state

  private clearState(): void {
    for (const p of this.parts) this.recycle(p.s);
    this.parts.length = 0;
    for (const f of this.flashes) f.g.destroy();
    this.flashes.length = 0;
    this.deadT = -1;
    this.cheered = false;
    this.stood = false;
    this.w = [1, 0, 0, 0];
    this.darkV = 0;
    this.lo = 0;
    this.floorR = ARENA_R;
    this.drawnR = -1;
    this.tint = GROUND[0];
    this.p = rest();
    this.want = rest();
    this.lampOn = [1, 1, 1, 1];
    this.wallOn.fill(1);
    for (const w of this.watchers) w.on = 0;
    this.body.visible = false;
    this.flat.visible = this.flatAura.visible = this.flatFace.visible = this.stand.visible = false;
    this.size = 1;
    this.hides = 0;
    this.wash.visible = false;
    for (const s of [...this.shafts, ...this.laneSign, ...this.laneDoor, ...this.beacon]) s.visible = false;
  }

  reset(_sim: Sim): void {
    this.a = null;
    this.clearState();
  }

  // ------------------------------------------------------------ particles

  private part(tex: string, x: number, y: number, vx: number, vy: number, life: number, tint: number, s0: number, s1: number, a0: number, layer: Container, add: boolean): Part {
    const s = this.free.pop() ?? new Sprite();
    this.tex(s, tex);
    s.rotation = 0;
    s.tint = tint;
    s.blendMode = add ? 'add' : 'normal';
    s.position.set(x, y);
    s.scale.set(s0);
    s.alpha = 0;
    s.visible = true;
    if (s.parent !== layer) layer.addChild(s);
    const p: Part = { s, vx, vy, life, max: life, s0, s1, a0, drunk: false };
    this.parts.push(p);
    return p;
  }

  private recycle(s: Sprite): void {
    s.visible = false;
    this.free.push(s);
  }

  /** Things of the shadow are drawn among the living while there is light, and above the dark after. */
  private get stage(): Container {
    return this.body.parent ?? this.L.ents;
  }

  private smokePuff(x: number, y: number, vx: number, vy: number, big = 1): void {
    if (this.low && Math.random() < 0.6) return;
    const p = this.part(Math.random() < 0.5 ? 'umbra_smoke_a' : 'umbra_smoke_b', x, y, vx, vy, 0.9 + Math.random() * 0.6, 0xffffff, 0.8 * big, 1.9 * big, 0.7, this.stage, false);
    p.s.zIndex = y - 30;
    p.s.rotation = Math.random() * 6.28;
  }

  /** Light leaves a place and is drunk by the unlit lantern. */
  private drink(x: number, y: number, n: number, tint: number): void {
    for (let i = 0; i < (this.low ? n * 0.4 : n); i++) {
      const p = this.part('umbra_mote', x + (Math.random() - 0.5) * 50, y + (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 120, -60 * Math.random(), 0.8 + Math.random() * 0.7, tint, 1.7, 0.5, 1, this.front, true);
      p.drunk = true;
    }
  }

  private flash(life: number, add = true, close = false): Graphics {
    const g = new Graphics();
    g.blendMode = add ? 'add' : 'normal';
    (add ? this.L.add : this.front).addChild(g);
    this.flashes.push({ g, life, max: life, close });
    return g;
  }

  // ------------------------------------------------------------ per frame

  update(sim: Sim, a: UmbraArena, dt: number, cull: Cull, low: boolean, time: number): void {
    this.a = a;
    this.time = time;
    this.low = low;
    this.seen = false;
    if (a.defeat >= 0) this.deadT = this.deadT < 0 ? 0 : this.deadT + dt;
    const T = this.deadT;
    const dead = T >= 0;
    const h = sim.hero;
    const ease = (r: number): number => 1 - Math.exp(-dt * r);
    // which arena this is
    for (let i = 0; i < 4; i++) this.w[i] += ((!dead && a.phase === i + 1 ? 1 : dead && i === 0 ? smooth((T - END.floor0) / 1.2) : 0) - this.w[i]) * ease(3.2);
    this.lo += ((a.lightsOut >= 0 && !dead ? 1 : 0) - this.lo) * ease(5);
    const [w1, w2, w3, w4] = this.w;
    const lo = this.lo;
    if (dead) this.darkV *= Math.exp(-dt * (T > END.crack ? 2.6 : 0.4));
    else this.darkV = a.dark;
    const heal = dead ? smooth((T - END.floor0) / (END.floor1 - END.floor0)) : 0;
    this.floorR = a.floorR + (ARENA_R - a.floorR) * heal;
    this.tint = mixCol(this.tint, dead ? mixCol(GROUND[a.phase - 1], GROUND_DAWN, smooth((T - 0.6) / 0.9)) : GROUND[a.phase - 1], ease(dead ? 6 : 2.4));
    this.ctx.renderer.setGroundTint(this.tint);
    if (Math.abs(this.floorR - this.drawnR) > 0.8) {
      this.drawnR = this.floorR;
      this.drawCrack(this.floorR);
      this.L.rim.alpha = clamp01((this.floorR - RING.r) / 120);
    }
    // --- the floor
    const day = dead ? smooth((T - 0.7) / 1) : 0;
    this.sheen.tint = mixCol(0x6f62b8, 0xd98a3c, day);
    this.sheen.alpha = Math.max(0.34 * w1 + 0.1 * w3, 0.75 * day);
    this.seal.alpha = 0.95 * w1 + 0.35 * w2 + 0.8 * w3 + 0.4 * w4;
    this.floor.alpha = 1;
    for (let i = 0; i < 10; i++) {
      // the rose window fills clockwise as the doors rise
      const k = smooth(a.doorsUp * 2.4 - i * 0.14) * (dead ? 0 : 1);
      const open = a.doors[i].open;
      this.petals[i].visible = w3 > 0.01;
      this.petals[i].alpha = w3 * k * (0.34 + 0.04 * Math.sin(time * 1.3 + i));
      const s = this.petalSign[i];
      s.visible = w3 > 0.01;
      s.alpha = w3 * k * (open < 1.7 ? 1 : 0.62);
      s.scale.set(1.15 * (open < 1.7 ? 1.25 + 0.12 * Math.sin(time * 14) : 1));
    }
    this.drawMirror(sim, a, w1);
    this.drawLamps(sim, a, dt, low);
    this.drawWall(a, dt);
    this.drawBeyond(sim, a, dt, low, w2, w4);
    this.drawDoors(a, time);
    this.drawLaneSigns(sim, a, cull);
    // --- the dark
    this.dark.visible = this.darkV > 0.02;
    this.dark.alpha = Math.min(0.97, this.darkV);
    if (this.dark.visible) {
      const dg = this.darkG;
      dg.clear();
      dg.rect(cull.camX - cull.hw - 200, cull.camY - cull.top - 200, cull.hw * 2 + 400, cull.top + cull.bot + 400).fill({ color: 0x030107, alpha: 1 });
      const r = (a.phase === 2 ? 250 : a.phase === 3 ? 340 : 270) * (1 - lo) + 120 * lo;
      this.heroHole.position.set(h.x, h.y - 14);
      this.heroHole.scale.set((r / 64) * (1 + Math.sin(time * 9) * 0.025));
    }
    this.drawOver(sim, a, time);
    if (dead) this.defeatScene(sim, a, dt, cull);
    else this.wash.visible = false;
    // --- particles
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      const k = 1 - p.life / p.max;
      if (p.life <= 0 || (p.drunk && Math.hypot(p.s.x - this.lanternX, p.s.y - this.lanternY) < 8)) {
        this.recycle(p.s);
        this.parts[i] = this.parts[this.parts.length - 1];
        this.parts.pop();
        continue;
      }
      if (p.drunk) {
        const f = Math.min(1, dt * (1 + k * k * 14));
        p.s.x += (this.lanternX - p.s.x) * f;
        p.s.y += (this.lanternY - p.s.y) * f;
      }
      p.s.x += p.vx * dt;
      p.s.y += p.vy * dt;
      p.vx *= 1 - dt * 1.2;
      p.vy *= 1 - dt * 1.2;
      p.s.scale.set(p.s0 + (p.s1 - p.s0) * k);
      p.s.alpha = p.a0 * Math.min(1, (1 - k) * 1.6) * Math.min(1, k * 8);
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life -= dt;
      const left = Math.max(0, f.life / f.max);
      if (f.close) f.g.scale.y = Math.max(0.001, Math.min(1, left * 1.35) ** 2);
      else f.g.alpha = left;
      if (f.life <= 0) {
        f.g.destroy();
        this.flashes.splice(i, 1);
      }
    }
    // Lights Out: light streams out of the world into the lantern
    if (a.lightsOut >= 0 && !dead && Math.random() < dt * (low ? 10 : 34)) {
      const an = Math.random() * TAU;
      const r = 120 + Math.random() * 220;
      this.drink(h.x + Math.cos(an) * r, h.y + Math.sin(an) * r, 1, Math.random() < 0.4 ? C.amber2 : C.rim);
    }
  }

  /** Phase 1: a thread through the heart, and in the polished floor each stands on the other. */
  private drawMirror(sim: Sim, a: UmbraArena, w1: number): void {
    const g = this.threadG;
    g.clear();
    const b = sim.boss;
    const h = sim.hero;
    const on = b && w1 > 0.02 && a.defeat < 0 && a.brain?.mode !== 'intro';
    this.wickMirror.visible = this.umbraMirror.visible = !!on;
    if (b && on) {
      const sway = 1 + Math.sin(this.time * 2.3) * 0.02;
      this.wickMirror.position.set(h.x, h.y + 3);
      this.wickMirror.scale.set(0.62 * -h.face * sway, -0.62);
      this.wickMirror.alpha = 0.42 * w1;
      this.umbraMirror.position.set(b.x, b.y + 8);
      this.umbraMirror.scale.set(2.5 * h.face * sway, -2.1);
      this.umbraMirror.alpha = 0.34 * w1;
    }
    if (b && a.defeat < 0 && a.brain?.mode === 'intro') {
      // the shadow is still sewn to his feet: the thread thins, then parts
      const t = a.brain.t;
      const k = smooth((t - 1.6) / 0.75);
      if (t > 1.6 && k < 1) {
        const mx = (h.x + b.x) / 2;
        const my = (h.y + b.y) / 2;
        const w0 = 15 * (1 - k);
        const wm = 9 * (1 - k) * (1 - k);
        g.poly([h.x - w0, h.y, h.x + w0, h.y, mx + wm, my, b.x + w0 * 1.6, b.y, b.x - w0 * 1.6, b.y, mx - wm, my]).fill({ color: 0x050209, alpha: 0.95 });
      }
      return;
    }
    const w = Math.max(w1, this.w[3] * 0.7) * (1 - this.lo) * (a.pin > 0 ? 0 : 1);
    if (!b || w < 0.05 || a.defeat >= 0) return;
    for (let k = 1; k < 24; k++) {
      const t = k / 24;
      const wob = (Math.sin(this.time * 3 - t * 12) + 1) * 0.5;
      g.circle(h.x + (b.x - h.x) * t, h.y + (b.y - h.y) * t, 1.6 + wob);
    }
    g.fill({ color: C.rim, alpha: 0.32 * w });
  }

  private drawLamps(sim: Sim, a: UmbraArena, dt: number, low: boolean): void {
    const time = this.time;
    const T = this.deadT;
    const lo = this.lo;
    const near = nearestLead(a, sim.hero.x, sim.hero.y)[0];
    for (let i = 0; i < 4; i++) {
      const l = a.lamps[i];
      // after the fall they catch one after another
      const lit = T >= 0 ? T > END.lamp + i * END.lampGap : l.lit;
      const was = this.lampOn[i];
      this.lampOn[i] += ((lit ? 1 : 0) - was) * (1 - Math.exp(-dt * (lit ? 9 : 5)));
      const on = this.lampOn[i];
      if (T >= 0 && lit && T - dt <= END.lamp + i * END.lampGap) this.catchLight(l.x, l.y, low);
      const s = this.lampSpr[i];
      this.tex(s, on > 0.4 ? 'umbra_lamp_lit' : 'umbra_lamp_out');
      s.position.set(l.x, l.y);
      s.zIndex = l.y;
      const flick = 1 + Math.sin(time * 9 + i) * 0.03 + Math.sin(time * 23 + i * 2) * 0.02;
      const pop = lit && T < 0 ? Math.max(0, 1 - l.since * 2.2) : 0;
      const p = this.pools[i];
      p.visible = on > 0.01 || l.prog > 0;
      p.position.set(l.x, l.y - 4);
      p.scale.set((2.1 + pop * 1.6 + (T >= 0 ? smooth((T - 1) / 1.2) * 0.8 : 0)) * flick, (1.75 + pop * 1.4 + (T >= 0 ? smooth((T - 1) / 1.2) * 0.7 : 0)) * flick);
      p.alpha = (on * (0.42 + 0.3 * Math.max(this.w[1], this.w[3]) + pop * 0.3) + l.prog * 0.2) * (1 - 0.45 * lo);
      const g = this.lampGlow[i];
      g.visible = p.visible;
      g.position.set(l.x, l.y - 64);
      g.scale.set((0.72 + pop * 1.5) * flick * Math.max(on, l.prog * 0.5));
      g.alpha = (on * 0.75 + l.prog * 0.4) * (1 - 0.6 * lo);
      const hole = this.lampHole[i];
      hole.visible = on > 0.02 || l.prog > 0;
      hole.position.set(l.x, l.y - 14);
      hole.scale.set(((LIGHTS.pinR * (2.6 - lo * 0.55)) / 64) * flick * Math.max(on, l.prog * 0.4));
      // phase 4: a lit lamp stands in a column of light, and when everything else dies it blazes
      const bk = this.beacon[i];
      const k4 = T >= 0 ? 0 : Math.max(this.w[3] * 0.22, lo * (i === near ? 0.42 : 0.3)) * on;
      bk.visible = k4 > 0.01;
      bk.position.set(l.x, l.y + 6);
      bk.scale.set(1.06 + 0.03 * Math.sin(time * 5 + i), 1.75);
      bk.alpha = k4 * (0.92 + 0.08 * Math.sin(time * 12));
    }
  }

  private catchLight(x: number, y: number, low: boolean): void {
    this.ctx.fx.lampLit(x, y);
    for (let i = 0; i < (low ? 3 : 9); i++) this.part('umbra_mote', x + (Math.random() - 0.5) * 30, y - 60, (Math.random() - 0.5) * 60, -50 - Math.random() * 70, 1.2 + Math.random() * 0.8, C.amber2, 1.3, 0.3, 1, this.L.add, true);
  }

  private drawWall(a: UmbraArena, dt: number): void {
    const T = this.deadT;
    const fallen = T < 0 ? clamp01((ARENA_R - this.floorR) / 60) : 1 - clamp01((this.floorR - 440) / 120);
    for (let i = 0; i < SCONCES; i++) {
      // they go out around the wall when phase 2 begins, and come back the same way at the end
      const k = i / SCONCES;
      const lit = T >= 0 ? T > END.wall0 + k * (END.wall1 - END.wall0) : a.phase === 1 || (a.phase === 2 && a.phaseT < 0.1 + k * 0.8);
      this.wallOn[i] += ((lit ? 1 : 0) - this.wallOn[i]) * (1 - Math.exp(-dt * 10));
      const on = this.wallOn[i];
      const s = this.wall[i];
      this.tex(s, on > 0.5 ? 'umbra_sconce_lit' : 'umbra_sconce_out');
      s.alpha = 1 - fallen;
      const g = this.wallGlow[i];
      g.visible = on > 0.02;
      g.alpha = on * 0.55 * (1 - fallen);
      g.scale.set((T >= 0 ? 2.1 : 1.15) * (1 + Math.sin(this.time * 8 + i * 1.7) * 0.05));
    }
  }

  /** The eyes in the dark (phase 2), and the eclipse past the broken edge (phase 4). */
  private drawBeyond(sim: Sim, a: UmbraArena, dt: number, low: boolean, w2: number, w4: number): void {
    const h = sim.hero;
    const time = this.time;
    const T = this.deadT;
    const lo = this.lo;
    const dawn = T >= 0 ? smooth((T - END.crack) / 1.2) : 0;
    // eyes: only where no light reaches, and they shut as it comes near
    const eyesOn = Math.max(w2, lo * 0.85) * (T >= 0 ? 0 : 1);
    this.watchers.forEach((w, i) => {
      if ((low && i % 3) || eyesOn < 0.02) {
        w.s.visible = false;
        w.on = 0;
        return;
      }
      const d = Math.hypot(w.x - h.x, w.y - h.y);
      let k = clamp01((d - 205) / 70);
      for (let j = 0; j < 4; j++) if (this.lampOn[j] > 0.3) k = Math.min(k, clamp01((Math.hypot(w.x - a.lamps[j].x, w.y - a.lamps[j].y) - 130) / 50));
      if (a.phase === 4 && Math.hypot(w.x, w.y) < this.floorR + 30) k = 0;
      // each opens in its own time after the lamps go
      if (a.phase === 2 && a.phaseT < 0.9 + (w.ph / 20) * 2.2) k = 0;
      w.on += (k - w.on) * (1 - Math.exp(-dt * 5));
      const blink = Math.sin(time * 0.9 + w.ph) > 0.985 ? 0.1 : 1;
      w.s.visible = w.on > 0.02;
      w.s.alpha = w.on * eyesOn * 0.95;
      const sc = 1 + (w.ph / 20) * 1.1;
      w.s.scale.set(sc, sc * blink * (0.3 + 0.7 * w.on));
      // they turn to follow him
      w.s.position.set(w.x + ((h.x - w.x) / d) * 5, w.y + ((h.y - w.y) / d) * 5);
    });
    // the corona: born as the floor breaks, dead while the lights are out, gold at the end
    const born = T >= 0 ? (a.phase === 4 ? 1 : dawn) : smooth(a.phase === 4 ? a.phaseT / 0.5 : 0);
    // first the light comes up through the doomed floor, then that floor goes
    const split = T < 0 && a.phase === 4 ? smooth(a.phaseT / 0.25) * (1 - smooth((a.phaseT - 1.1) / 2.2)) : 0;
    this.fissureG.visible = split > 0.01;
    this.fissureG.alpha = split * (1 - lo * 0.5) * (0.85 + 0.15 * Math.sin(time * 22));
    const cor = born * (1 - lo * 0.94);
    const col = mixCol(0xcdbcff, 0xffb45e, dawn);
    this.corona.forEach((s, k) => {
      s.visible = cor > 0.01;
      s.scale.set(((this.floorR + 12) / 80) * (1 + 0.012 * Math.sin(time * 1.7 + k * 2) + dawn * 0.1 * k));
      s.rotation = time * (k ? -0.035 : 0.05);
      s.tint = k ? mixCol(0x8f78ff, 0xff8f3c, dawn) : col;
      s.alpha = cor * (k ? 0.65 : 0.85) * (1 - 0.35 * smooth((T - 2) / 1));
    });
    this.veinG.visible = born > 0.02;
    this.veinG.tint = mixCol(0xffffff, 0xffc070, dawn);
    this.veinG.alpha = born * (0.34 + 0.12 * Math.sin(time * 2.6)) * (1 - lo * 0.8) * (T >= 0 ? 1 - smooth((T - 1.2) / 0.8) : 1);
    // slabs of the old floor, still falling
    const adrift = T >= 0 ? (a.phase === 4 ? 1 - smooth((T - END.floor0) / 0.7) : 0) : w4 * smooth(a.crack * 1.6 - 0.3);
    this.slabs.forEach((f, i) => {
      const vis = adrift > 0.02 && !(low && i % 3);
      f.s.visible = vis;
      if (!vis) return;
      f.a += f.w * dt;
      const r = f.r + Math.sin(time * 0.5 + i) * 14;
      f.s.position.set(Math.cos(f.a) * r, Math.sin(f.a) * r + Math.sin(time * 0.8 + i * 2) * 9);
      f.s.rotation = Math.sin(time * 0.3 + i) * 0.35;
      f.s.scale.set(f.sc * (0.6 + 0.4 * adrift));
      f.s.alpha = adrift * (1 - lo * 0.85) * 0.95;
    });
  }

  private drawDoors(a: UmbraArena, time: number): void {
    const T = this.deadT;
    for (let i = 0; i < 10; i++) {
      const d = a.doors[i];
      const s = this.doorSpr[i];
      const glow = this.doorGlow[i];
      const up = smooth(a.doorsUp * 2.6 - i * 0.16);
      s.visible = up > 0;
      const isOpen = d.open < 1.75 && T < 0;
      glow.visible = up > 0;
      if (!s.visible) continue;
      this.tex(s, (isOpen ? 'umbra_door_open' : 'umbra_door') + i);
      // in phase 4 they hang in the dark where the wall was
      const bob = a.phase === 4 ? Math.sin(time * 0.9 + i * 1.3) * 6 * a.crack : 0;
      const kick = isOpen ? Math.max(0, 1 - d.open * 3) : 0;
      const x = Math.cos(d.a) * (ARENA_R + 6);
      const y = Math.sin(d.a) * (ARENA_R + 6) + 22 + bob;
      s.position.set(x, y);
      s.scale.set(1.3 + kick * 0.16, (1.3 + kick * 0.1) * up);
      const fade = (1 - this.lo * 0.85) * (T >= 0 ? 1 - smooth((T - 1.2) / 0.9) * 0.6 : 1);
      s.alpha = fade;
      glow.position.set(x * 0.97, y * 0.97 - 50);
      glow.scale.set(isOpen ? 5.2 - d.open * 1.2 : 2.3);
      glow.alpha = (isOpen ? 0.85 * (1 - d.open / 2.4) : 0.26) * up * fade;
    }
  }

  /** The rim is mostly out of sight, so a lane's own door also stands where the lane comes into view, and opens there. */
  private drawLaneSigns(sim: Sim, a: UmbraArena, cull: Cull): void {
    let n = 0;
    const x0 = cull.camX - cull.hw + 112;
    const x1 = cull.camX + cull.hw - 112;
    const y0 = cull.camY - cull.top + 330;
    const y1 = cull.camY + cull.bot - 170;
    for (const z of sim.hazards) {
      if (z.kind !== HZ.door || n >= this.laneSign.length) continue;
      const dx = z.x2 - z.x;
      const dy = z.y2 - z.y;
      let t0 = 0;
      let t1 = 1;
      for (const [d, lo, hi] of [
        [dx, x0 - z.x, x1 - z.x],
        [dy, y0 - z.y, y1 - z.y],
      ]) {
        if (Math.abs(d) < 0.01) {
          if (lo > 0 || hi < 0) t1 = -1;
          continue;
        }
        t0 = Math.max(t0, Math.min(lo / d, hi / d));
        t1 = Math.min(t1, Math.max(lo / d, hi / d));
      }
      if (t0 >= t1) continue;
      const i = a.doors.findIndex((d) => Math.hypot(d.x - z.x, d.y - z.y) < 1);
      if (i < 0) continue;
      const door = this.laneDoor[n];
      const s = this.laneSign[n++];
      this.tex(s, 'umbra_sign' + i);
      s.visible = true;
      const px = z.x + dx * t0;
      const py = z.y + dy * t0;
      const k = clamp01(z.t * 6);
      // only when the true door is off the screen: it slams up, then swings open before the lane fires
      const away = t0 * Math.hypot(dx, dy) > 90;
      door.visible = away;
      if (away) {
        const open = z.t > 0.35;
        const kick = open ? Math.max(0, 1 - (z.t - 0.35) * 4) : 0;
        this.tex(door, (open ? 'umbra_door_open' : 'umbra_door') + i);
        door.position.set(px, py + 58);
        door.scale.set(0.82 + kick * 0.14, (0.82 + kick * 0.08) * smooth(z.t * 7));
      }
      // the door carries its own sign
      s.visible = !away;
      s.position.set(px, py);
      s.scale.set((1.05 + 0.5 * (1 - k) + 0.07 * Math.sin(this.time * 14)) * 1.1);
      s.alpha = k;
    }
    for (; n < this.laneSign.length; n++) this.laneSign[n].visible = this.laneDoor[n].visible = false;
  }

  /** Marks drawn over the dark: relighting, lamps to be found, and the steps of Lights Out. */
  private drawOver(sim: Sim, a: UmbraArena, time: number): void {
    const g = this.overG;
    g.clear();
    if (this.deadT >= 0) {
      this.stand.visible = false;
      return;
    }
    const h = sim.hero;
    for (let i = 0; i < 4; i++) {
      const l = a.lamps[i];
      if (l.lit) continue;
      if (l.prog > 0) {
        g.circle(l.x, l.y, LAMP.reach).stroke({ width: 3, color: C.amber, alpha: 0.3 });
        arcPath(g, l.x, l.y, LAMP.reach, -Math.PI / 2, -Math.PI / 2 + TAU * l.prog).stroke({ width: 6, color: C.amber2, alpha: 0.95 });
      } else if (a.phase >= 2 && this.lo < 0.3) {
        // an ember left in the wick, and the ring to stand in
        const pulse = 0.5 + 0.5 * Math.sin(time * 3 + i);
        g.circle(l.x, l.y - 64, 3 + pulse * 1.5).fill({ color: C.amber2, alpha: 0.55 + 0.35 * pulse });
        for (let k = 0; k < 12; k++) {
          const an = (k / 12) * TAU + time * 0.25;
          arcPath(g, l.x, l.y, LAMP.reach, an, an + 0.26);
        }
        g.stroke({ width: 2, color: C.amber, alpha: 0.34 + 0.16 * pulse });
      }
    }
    // Lights Out: Wick walks to his place, and Umbra walks the same steps turned round, into the lamp
    const [best, bd] = nearestLead(a, h.x, h.y);
    const b = sim.boss;
    this.stand.visible = a.lightsOut >= 0 && best >= 0;
    if (a.lightsOut >= 0 && best >= 0 && b) {
      const l = a.lamps[best];
      this.stand.position.set(-l.x, -l.y);
      this.stand.alpha = 0.5 + 0.2 * Math.sin(time * 6);
      if (bd > LIGHTS.pinR * 0.7) {
        const ux = (-l.x - h.x) / bd;
        const uy = (-l.y - h.y) / bd;
        const run = (x: number, y: number, k: number, col: number): void => {
          for (let d = 24 + ((time * 150) % 26); d < bd - 20; d += 26) {
            const px = x + ux * k * d;
            const py = y + uy * k * d;
            g.moveTo(px - ux * k * 7 - uy * 8, py - uy * k * 7 + ux * 8)
              .lineTo(px + ux * k * 4, py + uy * k * 4)
              .lineTo(px - ux * k * 7 + uy * 8, py - uy * k * 7 - ux * 8);
          }
          g.stroke({ width: 4, color: col, alpha: 0.95 * this.lo, cap: 'round', join: 'round' });
        };
        run(h.x, h.y, 1, C.amber2);
        run(b.x, b.y, -1, C.rim2);
      }
      // the point that is tested
      g.poly([b.x - 11, b.y, b.x, b.y - 7, b.x + 11, b.y, b.x, b.y + 7]).fill({ color: 0xffffff, alpha: 0.95 }).stroke({ width: 2.5, color: 0x1a0f2c });
    }
    // caught: the ring closes on it, and runs out with the time it is held
    if (a.pin > 0 && a.pinLamp >= 0) {
      const l = a.lamps[a.pinLamp];
      const k = a.pin / LIGHTS.pin;
      g.circle(l.x, l.y, LIGHTS.pinR - 3).stroke({ width: 6, color: C.amber, alpha: 0.35 });
      arcPath(g, l.x, l.y, LIGHTS.pinR - 3, -Math.PI / 2, -Math.PI / 2 + TAU * k).stroke({ width: 6, color: C.amber2, alpha: 1 });
      for (let i = 0; i < 8; i++) {
        const an = (i / 8) * TAU + time * 0.8;
        const r = LIGHTS.pinR - 8;
        g.moveTo(l.x + Math.cos(an) * r, l.y + Math.sin(an) * r).lineTo(l.x + Math.cos(an) * (r - 13), l.y + Math.sin(an) * (r - 13));
      }
      g.stroke({ width: 3, color: C.amber2, alpha: 0.8, cap: 'round' });
    }
  }

  endSpecial(): void {
    if (!this.seen && this.deadT < 0) {
      this.body.visible = false;
      this.flat.visible = this.flatAura.visible = this.flatFace.visible = false;
    }
  }

  // ------------------------------------------------------------ Umbra

  drawSpecial(e: Enemy, sim: Sim, a: UmbraArena, dt: number, time: number): boolean {
    if (e.kind !== 'umbra') return false;
    this.seen = true;
    // among the living while there is light; above the dark once there is none
    const layer = a.phase === 1 ? this.L.ents : this.front;
    if (this.body.parent !== layer) layer.addChild(this.body);
    if (e.flash > 0) this.hitK = 1;
    this.act(e, sim, a, dt);
    if (a.brain?.mode === 'intro') this.entrance(e, sim, a, dt);
    else {
      this.flat.visible = this.flatAura.visible = this.flatFace.visible = false;
      this.draw(e.x, e.y, 1, sim, a, dt, time);
    }
    return true;
  }

  /** Chooses the pose from what the brain is doing: wind up, strike, recover. */
  private act(e: Enemy, sim: Sim, a: UmbraArena, dt: number): void {
    const br = a.brain;
    const w = this.want;
    Object.assign(w, rest());
    const id = br?.mode === 'attack' ? (br.current?.id ?? '') : '';
    const t = br?.t ?? 0;
    const toward = sim.hero.x >= e.x ? 1 : -1;
    switch (id) {
      case 'mirror': {
        const u = br!.phase >= 4 ? t % 0.6 : t;
        const hit = br!.phase >= 4 ? 0.45 : MIRROR.warn;
        if (u < hit) {
          w.raise = 1.25;
          w.reach = 0.9;
          w.lift = 10;
        } else {
          w.raise = -0.8;
          w.squash = 0.14;
        }
        break;
      }
      case 'beam': {
        const fire = (br!.phase >= 2 ? BEAM.blinkLead : 0.12) + BEAM.warn;
        if (t < fire) {
          // it levels the crook at him and leans into it
          w.aim = 0.5;
          w.raise = 0.5;
          w.lean = -0.1 * toward;
          w.reach = 0.3;
        } else {
          w.aim = -0.35;
          w.lean = -0.24 * toward;
          w.raise = 0.9;
        }
        break;
      }
      case 'trail':
        // sowing ash with a wide sweep of the free hand
        w.reach = 0.75 + 0.55 * Math.sin(t * 7);
        w.lean = 0.08 * Math.sin(t * 7);
        w.tilt = 0.08;
        break;
      case 'stalk':
        w.lean = 0.2 * toward;
        w.reach = 0.85 + 0.15 * Math.sin(this.walk);
        w.tilt = 0.14;
        w.squash = 0.07;
        break;
      case 'snuff':
        if (t < SNUFF.warn) {
          w.reach = 1.25;
          w.lift = 6;
          w.tilt = -0.08;
        } else {
          w.reach = 0.5;
          w.squash = 0.06;
        }
        break;
      case 'grasp':
        if (t < 0.18) {
          w.lift = 16;
          w.raise = 1.2;
          w.reach = 1;
        } else if (t < HANDS.gap * 3 + HANDS.warn) {
          w.squash = 0.2;
          w.raise = -1.2;
          w.reach = -0.05;
          w.tilt = 0.12;
        }
        break;
      case 'doors':
        w.lift = 22;
        w.raise = 1;
        w.reach = 1.3 + 0.1 * Math.sin(t * 9);
        w.tilt = -0.06;
        break;
      case 'lightsout':
        if (t < LIGHTS.warn) {
          const k = clamp01(t / LIGHTS.warn);
          // its feet stay on the floor: where they are is what counts
          w.raise = 1.1 + 0.4 * k;
          w.reach = 0.6 + 0.6 * k;
          w.tilt = -0.1;
        } else {
          w.squash = 0.2;
          w.raise = -0.6;
        }
        break;
      default:
        break;
    }
    if (a.pin > 0) {
      // the light has it: bent under its own arm, crook down
      const j = Math.sin(this.time * 31) * 0.03;
      Object.assign(w, { raise: -1, reach: 1.5, lean: 0.16 + j, squash: 0.16, tilt: 0.3 + j, lift: 0, aim: 0 });
    }
    if (a.guard > 0) {
      w.lift = 30;
      w.reach = 1.5;
      w.raise = 1.3;
      w.tilt = -0.14;
      w.squash = 0;
    }
    const f = 1 - Math.exp(-dt * 11);
    for (const k of Object.keys(w) as (keyof Pose)[]) this.p[k] += (w[k] - this.p[k]) * f;
  }

  /** `stand` 0..1: how far it has risen from lying flat. */
  private draw(x: number, y: number, stand: number, sim: Sim, a: UmbraArena, dt: number, time: number): void {
    const br = a.brain;
    const h = sim.hero;
    const cur = br?.mode === 'attack' ? (br.current?.id ?? '') : '';
    const p = this.p;
    const dead = this.deadT >= 0;
    this.body.visible = stand > 0.01;
    const vx = dt > 0 ? (x - this.lastX) / dt : 0;
    const vy = dt > 0 ? (y - this.lastY) / dt : 0;
    const jump = Math.hypot(x - this.lastX, y - this.lastY) > 60;
    this.lastX = x;
    this.lastY = y;
    const speed = jump ? 0 : Math.hypot(vx, vy);
    // the mirror faces against Wick; everything after faces its prey
    const face = a.phase === 1 && !dead ? -h.face : h.x >= x ? 1 : -1;
    this.faceLerp += (face - this.faceLerp) * Math.min(1, dt * 9);
    const fx = this.faceLerp >= 0 ? Math.max(0.25, this.faceLerp) : Math.min(-0.25, this.faceLerp);
    const breathe = Math.sin(time * 1.7);
    const walking = (a.phase <= 2 || a.lightsOut >= 0) && speed > 18;
    if (walking) this.walk += dt * (3.5 + speed * 0.03);
    const step = walking ? Math.sin(this.walk) : 0;
    const bob = walking ? -Math.abs(step) * 7 : Math.sin(time * 2.1) * 3 - 4;
    const held = a.pin > 0 && !dead;
    const wide = held || a.guard > 0 || cur === 'lightsout' || cur === 'doors' || (dead && this.deadT < END.crack + 0.1);
    const drinks = cur === 'lightsout' || (a.phase === 2 && a.phaseT < 1.2);
    const shake = a.guard > 0 ? 4 : cur === 'lightsout' ? 3 * clamp01((br?.t ?? 0) / LIGHTS.warn) : dead ? 5 : 0;
    const jx = shake ? (Math.random() - 0.5) * shake : 0;
    this.hitK *= Math.exp(-dt * 9);
    this.pop *= Math.exp(-dt * 10);
    // smaller while it hunts and while it is on Wick's lead, so that he, the lamps and the rings stay in view
    this.size += ([1, 0.68, 1.08, 1.16][a.phase - 1] * (a.lightsOut >= 0 ? 0.7 : a.pin > 0 ? 0.82 : 1) - this.size) * Math.min(1, dt * 5);
    const S = this.size;
    const lift = p.lift * stand;
    this.body.position.set(x + jx, y);
    this.body.zIndex = y;
    // what stands behind it is never lost: it thins for Wick, for a lamp he is relighting, and for a mark
    let thin = 0;
    if (!dead) {
      const over = (px: number, py: number, m: number): boolean => Math.abs(px - x) < 74 * S + m && py < y + 6 + m && py > y - 180 * S - m;
      const deep = a.phase === 2 ? 0.66 : 0.5;
      for (const z of sim.hazards) if (z.shape === 'circle' && z.kind !== HZ.lightsOut && over(z.x, z.y, z.r * 0.4)) thin = a.phase === 2 ? 0.55 : 0.35;
      for (const l of a.lamps) if (!l.lit && a.phase >= 2 && Math.hypot(h.x - l.x, h.y - l.y) < LAMP.reach + 24 && over(l.x, l.y, LAMP.reach * 0.6)) thin = deep;
      if (over(h.x, h.y - 14, 10)) thin = deep;
      if (a.lightsOut >= 0) thin = Math.min(thin, 0.3);
    }
    this.hides += (thin - this.hides) * Math.min(1, dt * 10);
    this.body.alpha = 1 - this.hides;
    this.flip.position.set(0, -lift);
    this.flip.scale.set(fx * S * (1 + p.squash * 0.6 + (1 - stand) * 0.5 - this.pop * 0.5), S * stand * (1 - p.squash + this.pop * 0.35));
    this.flip.rotation = p.lean + (walking ? step * 0.03 : 0) + Math.max(-0.12, Math.min(0.12, vx * 0.0009)) * (jump ? 0 : 1);
    this.shadow.scale.set((3.9 - lift * 0.02) * S, 3.2 * S);
    this.shadow.alpha = 0.8 * stand;
    // backlight: steady, stronger in the dark, flaring on a hit and when it changes
    const wake = a.phase === 1 ? 0.5 : 0.85;
    this.aura.alpha = clamp01(wake + 0.1 * breathe + this.hitK * 0.5 + (a.guard > 0 ? 0.6 : 0)) * (cur === 'lightsout' ? 1 : 0.9);
    this.aura.tint = dead ? 0xffe6c0 : held ? C.amber2 : 0xffffff;
    this.aura.scale.set(1.02 + this.hitK * 0.05 + (a.guard > 0 ? 0.12 : 0), 1.02 + this.hitK * 0.03 + (a.guard > 0 ? 0.1 : 0) + 0.015 * breathe);
    // the cloak tears further with every phase
    const rag = a.phase <= 1 ? 0 : a.phase === 4 ? 2 : 1;
    this.tex(this.cloak, `umbra_cloak${rag}${Math.floor(time * (a.phase === 4 ? 8 : 4)) % 2}`);
    this.cloak.position.set(0, -6 + bob * 0.5);
    this.cloak.scale.set(1 + breathe * 0.015, 1 - breathe * 0.015);
    this.cloak.rotation = step * 0.045;
    // the head, the pane in it, and the wick burning on its hat
    this.headC.position.set(-1.5, -78 + bob);
    this.headC.rotation = Math.sin(time * 0.9) * 0.03 + p.tilt;
    const blink = !wide && Math.sin(time * 1.1) > 0.992;
    this.tex(this.face, dead && this.deadT > END.crack ? 'umbra_face_shut' : wide ? 'umbra_face_wide' : blink ? 'umbra_face_shut' : cur === 'stalk' || cur === 'beam' || a.phase === 2 ? 'umbra_face_narrow' : 'umbra_face');
    // it gutters: never quite steady, never symmetrical
    const gut = 0.05 * Math.sin(time * 13) + 0.04 * Math.sin(time * 29);
    this.face.scale.set(1.28 + this.hitK * 0.12, 1.28 + this.hitK * 0.12 + gut);
    this.face.alpha = 0.9 + gut;
    const burn = [0, 0.55, 0.8, 1.2][a.phase - 1] * (dead ? 1 - smooth(this.deadT / 0.5) : 1) * (cur === 'lightsout' ? 1.35 : 1);
    this.flame.visible = burn > 0.03;
    this.tex(this.flame, 'umbra_flame' + (Math.floor(time * 11) % 3));
    this.flame.scale.set(burn * (1 + 0.08 * Math.sin(time * 17)), burn * (1 + 0.1 * Math.sin(time * 13)));
    this.flame.rotation = -this.headC.rotation - (jump ? 0 : Math.max(-0.5, Math.min(0.5, vx * 0.003 * Math.sign(fx))));
    // the crook, its lantern, and the arm that holds it
    this.staff.position.set(30 + p.aim * 14, -42 + bob * 0.8 - p.raise * 20);
    this.staff.rotation = 0.08 - p.raise * 0.14 + p.aim * 0.9 + step * 0.06;
    this.tex(this.lantern, drinks ? 'umbra_lantern_drink' : 'umbra_lantern');
    this.lantern.rotation = Math.sin(time * 1.9) * 0.1 - this.flip.rotation - this.staff.rotation * 0.8;
    const charge = cur === 'beam' ? clamp01((br?.t ?? 0) / BEAM.warn) : cur === 'mirror' ? 0.4 : 0;
    this.lanternGlow.scale.set(drinks ? 2 + 0.25 * Math.sin(time * 20) : 0.7 + charge * 1.5);
    this.lanternGlow.alpha = drinks ? 0.95 : 0.4 + charge * 0.6;
    this.lanternGlow.tint = charge > 0.05 || drinks ? C.rim : C.rim2;
    const sx = 17;
    const sy = -76 + bob * 0.6;
    const ax = this.staff.x - sx;
    const ay = this.staff.y - sy;
    this.staffArm.position.set(sx, sy);
    this.staffArm.rotation = -Math.atan2(ax, ay);
    this.staffArm.scale.set(0.85, Math.max(0.35, Math.hypot(ax, ay) / 66));
    this.freeArm.position.set(-17, sy);
    this.tex(this.freeArm, p.reach > 0.4 ? 'umbra_arm_b' : 'umbra_arm_a');
    this.freeArm.rotation = 0.16 + p.reach * 1.45 + step * 0.12;
    this.freeArm.scale.set(1.05, 1.05 + p.reach * 0.12);
    this.lanternX = x + this.flip.scale.x * (this.staff.x + 39 + Math.sin(this.staff.rotation) * 86);
    this.lanternY = y - lift + this.flip.scale.y * (this.staff.y - 86);
    // phase 3: the ten signs turn behind it, and the four it will open stand out in their order
    const w3 = this.w[2] * stand * (dead ? 0 : 1);
    const order = cur === 'doors' ? (br?.s.order ?? []) : [];
    const at = br?.s.step ?? 0;
    for (let i = 0; i < 10; i++) {
      const s = this.halo[i];
      s.visible = w3 > 0.02;
      if (!s.visible) continue;
      const an = -Math.PI / 2 + (i / 10) * TAU + time * 0.22;
      const k = order.indexOf(i);
      const next = k >= at && k >= 0;
      s.position.set(Math.cos(an) * 112 * w3, -112 - lift + Math.sin(an) * 112 * w3);
      s.scale.set(0.5 + (next ? 0.55 - (k - at) * 0.12 : 0));
      s.alpha = w3 * (order.length && !next ? 0.45 : 0.95);
    }
    // smoke off the hem and hat, more when it moves; its flame smears behind it when it hunts
    this.puffT -= dt * (1 + speed * 0.02) * (this.low ? 0.4 : 1);
    if (this.puffT <= 0 && stand > 0.9) {
      this.puffT = a.phase === 4 ? 0.05 : 0.08;
      const side = (Math.random() - 0.5) * 84;
      this.smokePuff(x + side, y - 4 - Math.random() * 26, side * 0.2, -28, 1);
    }
    this.trailT -= dt;
    if (this.trailT <= 0 && a.phase >= 2 && speed > 55 && !this.low) {
      this.trailT = 0.07;
      this.part('umbra_face_narrow', x + fx * 6, y - 93 * S + bob, 0, 0, 0.4, C.rim2, S, S * 0.9, 0.4, this.front, true);
    }
  }

  // ------------------------------------------------------------ entrance and defeat

  private layFlat(x: number, y: number, sx: number, sy: number, alpha: number, eyes: number, tint: number): void {
    const on = Math.abs(sy) > 0.01 && alpha > 0.01;
    this.flat.visible = this.flatAura.visible = on;
    this.flatFace.visible = on && eyes > 0;
    this.flat.position.set(x, y);
    this.flat.scale.set(sx, sy);
    this.flat.alpha = alpha;
    this.flatAura.position.set(x, y);
    this.flatAura.scale.set(sx * 1.02, sy * 1.02);
    this.flatAura.alpha = alpha * 0.75;
    this.flatAura.tint = tint;
    this.flatFace.position.set(x + 5 * sx, y - 93 * sy);
    this.flatFace.scale.set(sx * 1.25, sy * 1.25);
    this.flatFace.alpha = eyes;
  }

  /** Wick's own shadow grows long, opens its eyes, tears itself off his feet and stands up. */
  private entrance(e: Enemy, sim: Sim, a: UmbraArena, dt: number): void {
    const t = a.brain!.t;
    const grow = smooth(t / RISE.grow);
    const stand = smooth((t - RISE.stand0) / (RISE.stand1 - RISE.stand0));
    const wave = Math.sin(this.time * 5) * 0.02;
    this.layFlat(e.x, e.y + 2, (0.42 + 0.62 * grow) * -1 * (1 + wave), 1.28 * grow * (1 - stand), 0.97, t > RISE.eyes ? clamp01((t - RISE.eyes) * 4) : 0, 0xffffff);
    if (t < RISE.stand0) {
      this.body.visible = false;
      this.lastX = e.x;
      this.lastY = e.y;
      this.faceLerp = -1;
      if (Math.random() < dt * 26) this.smokePuff(e.x + (Math.random() - 0.5) * 60, e.y - Math.random() * 190 * grow, 0, -20, 0.7);
      return;
    }
    // it stands with its crook raised, and brings it down
    this.p.raise = t < RISE.stand1 ? 1.4 : -0.9;
    this.p.reach = t < RISE.stand1 ? 1.2 : 0.1;
    this.draw(e.x, e.y, Math.max(0.02, stand), sim, a, dt, this.time);
    this.tex(this.face, 'umbra_face_wide');
    if (!this.stood && t >= RISE.stand1) {
      this.stood = true;
      this.ctx.renderer.shake(6, 0.35);
      this.ctx.fx.tween(this.ctx.atlas.get('ring'), e.x, e.y, 0.9, C.rim, 0.4, 6, 1, 0, 0.6);
      for (let i = 0; i < 12; i++) this.smokePuff(e.x, e.y - 8, Math.cos((i / 12) * TAU) * 190, Math.sin((i / 12) * TAU) * 90, 1.2);
    }
  }

  /** It folds back into Wick's shadow; the lamps catch, the floor heals, and dawn falls down the shaft. */
  private defeatScene(sim: Sim, a: UmbraArena, dt: number, cull: Cull): void {
    const h = sim.hero;
    const T = this.deadT;
    const fold = smooth((T - END.crack) / (END.fold - END.crack));
    const home = smooth((T - END.slide0) / (END.home - END.slide0));
    const x = a.dx + (h.x - a.dx) * home;
    const y = a.dy + (h.y - a.dy) * home;
    Object.assign(this.want, rest());
    if (fold < 0.99) {
      this.p.reach += (1.6 - this.p.reach) * Math.min(1, dt * 14);
      this.p.raise += (1.5 - this.p.raise) * Math.min(1, dt * 14);
      this.p.lift *= Math.exp(-dt * 8);
      this.draw(x, y, 1 - fold, sim, a, dt, this.time);
      this.aura.alpha = 1;
      this.aura.scale.set(1.08 + 0.3 * smooth(T / END.crack) * (1 - fold));
    } else this.body.visible = false;
    if (fold > 0.01) {
      // flat on the stone it runs to his feet, and there turns to face the way a shadow should at dawn
      const turn = smooth((T - END.home + 0.2) / 0.45);
      const len = fold * 1.25 * (1 - turn) - 0.62 * turn;
      const wide = 1.05 - 0.58 * home;
      this.layFlat(x, y + 2, wide, len, 0.95 - 0.35 * turn, T < 1.2 ? 1 - home : 0, mixCol(0xffffff, C.dawn, home));
      this.flatAura.alpha *= 1 - home;
      if (T < END.home && Math.random() < dt * 40) this.smokePuff(x + (Math.random() - 0.5) * 60, y - Math.random() * 120 * (1 - home), (h.x - x) * 0.9, (h.y - y) * 0.9 - 20, 0.8);
    }
    if (!this.cheered && T > END.cheer) {
      this.cheered = true;
      this.ctx.renderer.hero.levelUp();
      this.ctx.fx.tween(this.ctx.atlas.get('ring'), h.x, h.y, 1.3, C.amber2, 0.4, 13, 0.9, 0, 0.7);
    }
    const d = smooth((T - END.dawn0) / (END.dawn1 - END.dawn0));
    this.wash.visible = d > 0;
    this.wash.position.set(h.x, h.y - 60);
    this.wash.scale.set(9 + d * 5);
    this.wash.alpha = d * 0.24;
    this.shafts.forEach((s, i) => {
      s.visible = d > 0 && !(this.low && i > 2);
      const o = [0, -205, -112, 104, 214, 300][i];
      const lag = smooth(d * 1.5 - i * 0.09);
      s.position.set(h.x + o + 24, h.y + (i ? 96 - (i % 3) * 46 : 34));
      s.rotation = 0.13;
      s.scale.set((i ? 1.05 + (i % 2) * 0.55 : 1.5) * (0.4 + 0.6 * lag), 2.9);
      s.alpha = lag * (i ? 0.4 + 0.08 * Math.sin(this.time * 1.3 + i * 2) : 0.5);
    });
    if (T > END.dawn0 && Math.random() < dt * (this.low ? 10 : 42)) {
      this.part('umbra_mote', cull.camX + (Math.random() - 0.5) * cull.hw * 2, cull.camY + (Math.random() - 0.35) * cull.bot * 1.6, 14, -26 - Math.random() * 30, 1.6 + Math.random(), C.amber2, 0.6 + Math.random() * 0.9, 0.3, 0.9, this.L.add, true);
    }
  }

  focus(sim: Sim): [number, number] | null {
    const a = this.a;
    if (!a || this.deadT < 0) return null;
    const h = sim.hero;
    const k = smooth(this.deadT / END.home);
    return [h.x + (a.dx - h.x) * (1 - k) * 0.75, h.y - 30 + (a.dy - h.y) * (1 - k) * 0.75];
  }

  /** The whole figure, hat and all, and both rings of Lights Out. */
  subjects(sim: Sim): [number, number][] {
    const b = sim.boss;
    if (!b) return [];
    const a = this.a;
    if (a?.brain?.mode === 'intro') {
      const x = -sim.hero.x;
      const y = -sim.hero.y;
      return [
        [x, y - 190],
        [x, y],
      ];
    }
    const pts: [number, number][] = [
      [b.x, b.y - 185 * this.size],
      [b.x, b.y],
    ];
    if (a && a.lightsOut >= 0) for (const l of a.lamps) if (l.lit) pts.push([l.x, l.y], [-l.x, -l.y]);
    return pts;
  }

  // ------------------------------------------------------------ marks

  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    const a = this.a;
    if (z.kind === HZ.lightsOut && a) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 10);
      const r = a.floorR;
      // the whole floor is the mark...
      g.circle(0, 0, r).fill({ color: C.danger, alpha: 0.05 + p * 0.07 });
      g.circle(0, 0, r - 4).stroke({ width: 7, color: p > 0.7 ? C.hot : C.danger, alpha: 0.65 + 0.35 * pulse });
      const h = this.wick.position;
      const best = nearestLead(a, h.x, h.y)[0];
      const into = leadsInto(a, h.x, h.y);
      if (best >= 0)
        for (let k = 0; k < 4; k++) {
          const u = (p * 2.4 + k / 4) % 1;
          g.circle(0, 0, LAMP.ring + LIGHTS.pinR + (1 - u) * 180).stroke({ width: 2.5, color: C.danger, alpha: 0.5 * Math.sin(u * Math.PI) });
        }
      a.lamps.forEach((l, i) => {
        if (!l.lit) return;
        const on = i === best;
        const R = LIGHTS.pinR;
        const d = Math.hypot(l.x, l.y);
        const ux = l.x / d;
        const uy = l.y / d;
        // through the heart, from his place to the lamp
        if (on)
          for (let s = -d + R + 8; s < d - R - 12; s += 22) g.moveTo(ux * s, uy * s).lineTo(ux * (s + 11), uy * (s + 11));
        if (on) g.stroke({ width: 3, color: C.amber2, alpha: 0.75, cap: 'round' });
        // the lit lamp, "bring it here": the outer edge of the gold is exactly what is tested
        g.circle(l.x, l.y, R).fill({ color: C.amber2, alpha: i === into ? 0.3 : 0.12 });
        g.circle(l.x, l.y, R - 4).stroke({ width: 8, color: 0x2a1504, alpha: on ? 0.85 : 0.5 });
        g.circle(l.x, l.y, R - 3).stroke({ width: 6, color: i === into ? 0xffffff : C.amber2, alpha: on ? 1 : 0.5 });
        // how long is left, running round inside it
        if (on) arcPath(g, l.x, l.y, R - 12, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.001, 1 - p)).stroke({ width: 4, color: C.amber, alpha: 0.95 });
        // his own place opposite: the same ring, drawn in dashes
        for (let k = 0; k < 14; k++) {
          const an = (k / 14) * TAU + time * 0.5;
          arcPath(g, -l.x, -l.y, R - 2.5, an, an + 0.27);
        }
        g.stroke({ width: 5, color: i === into ? 0xffffff : C.amber2, alpha: on ? 0.95 : 0.35 });
        if (on) g.circle(-l.x, -l.y, R).fill({ color: C.amber2, alpha: i === into ? 0.2 : 0.07 });
      });
      return true;
    }
    if (z.kind === HZ.mirrorSelf || z.kind === HZ.mirrorHero) {
      // the same sign turns the opposite way in each of the pair
      const rot = time * (z.kind === HZ.mirrorSelf ? 1.5 : -1.5);
      const r = z.r * (0.86 - 0.2 * p);
      for (const o of [0, Math.PI / 4]) {
        const pts: number[] = [];
        for (let i = 0; i < 4; i++) pts.push(z.x + Math.cos(rot + o + (i / 4) * TAU) * r, z.y + Math.sin(rot + o + (i / 4) * TAU) * r);
        g.poly(pts).stroke({ width: 1.8, color: C.hot, alpha: 0.3 + 0.45 * p });
      }
      return false;
    }
    if (z.kind === HZ.snuff) {
      // four fingers close on the lamp
      const r = z.r * (1.12 - 0.72 * smooth(p));
      for (let i = 0; i < 4; i++) {
        const an = (i / 4) * TAU + 0.6;
        g.moveTo(z.x + Math.cos(an) * z.r, z.y + Math.sin(an) * z.r).quadraticCurveTo(z.x + Math.cos(an + 0.5) * z.r * 0.95, z.y + Math.sin(an + 0.5) * z.r * 0.95, z.x + Math.cos(an + 0.25) * r, z.y + Math.sin(an + 0.25) * r);
      }
      g.stroke({ width: 6, color: 0x0b0614, alpha: 0.9, cap: 'round' });
      return false;
    }
    return false;
  }

  hazardObject(z: Hazard, p: number, time: number): { tex: string; x: number; y: number; scale: number; rot: number; alpha: number } | null {
    if (z.kind === HZ.hands) {
      return { tex: p > 0.8 ? 'umbra_hand_b' : 'umbra_hand_a', x: z.x, y: z.y + 10, scale: 0.35 + 0.85 * smooth(p), rot: Math.sin(time * 6 + z.id) * 0.1, alpha: Math.min(1, p * 3) };
    }
    if (z.kind === HZ.ash) {
      return { tex: 'umbra_ash', x: z.x, y: z.y, scale: 0.8 + p * 1.2 + Math.sin(time * 20 + z.id) * 0.15, rot: 0, alpha: 0.6 + 0.4 * p };
    }
    return null;
  }

  // ------------------------------------------------------------ events

  /** A strike of shadow: white at the edges, black at the core. */
  private strike(x: number, y: number, x2: number, y2: number, r: number, col: number): void {
    const glow = this.flash(0.4);
    glow.moveTo(x, y).lineTo(x2, y2).stroke({ width: r * 3.4, color: col, alpha: 0.4, cap: 'round' });
    // the blade closes to a line as it goes, so it never lies about as a grey band
    const len = Math.hypot(x2 - x, y2 - y);
    const g = this.flash(0.26, false, true);
    g.position.set(x, y);
    g.rotation = Math.atan2(y2 - y, x2 - x);
    g.rect(0, -r, len, r * 2).fill(col);
    g.rect(0, -r * 0.86, len, r * 1.72).fill(0xffffff);
    g.rect(0, -r * 0.56, len, r * 1.12).fill(0x050209);
  }

  event(ev: SimEvent, sim: Sim, low: boolean, calm: boolean): boolean {
    const fx = this.ctx.fx;
    const R = this.ctx.renderer;
    const at = this.ctx.atlas;
    const glow = at.get('glow');
    const ring = at.get('ring');
    // its own scenes replace the shared bursts
    if (ev.t === 'bossPhase' || ev.t === 'bossDown') return true;
    if (ev.t === 'death') return ev.kind === 'umbra';
    if (ev.t === 'hazardHit' && ev.kind >= 1000 && ev.kind < 1100) {
      const k = ev.kind;
      if (ev.shape === 'line') {
        const i = k === HZ.door && this.a ? this.a.doors.findIndex((d) => Math.hypot(d.x - ev.x, d.y - ev.y) < 1) : -1;
        this.strike(ev.x, ev.y, ev.x2, ev.y2, ev.r, i >= 0 && i < 9 ? WARD[i] : C.rim2);
        R.shake(k === HZ.door ? 3 : 4, 0.2);
        return true;
      }
      if (k === HZ.lightsOut) return true;
      fx.tween(ring, ev.x, ev.y, 0.4, k === HZ.ash ? C.bone : C.rim, 0.2, ev.r / 56, 1, 0, 1);
      fx.tween(glow, ev.x, ev.y, 0.3, C.rim2, ev.r / 30, ev.r / 14, 0.8, 0, 1, 'ground');
      if (!low) {
        const n = k === HZ.ash ? 4 : 8;
        for (let i = 0; i < n; i++) {
          const an = Math.random() * TAU;
          this.part('umbra_ash', ev.x, ev.y, Math.cos(an) * ev.r * 2, Math.sin(an) * ev.r * 2 - 30, 0.5, Math.random() < 0.5 ? C.bone : C.rim2, 0.9, 0.3, 1, this.front, true);
        }
        if (k !== HZ.ash) this.smokePuff(ev.x, ev.y - 10, 0, -50, 1.3);
      }
      if (k === HZ.mirrorSelf) R.shake(3, 0.2);
      return true;
    }
    if (ev.t !== 'm' || !ev.k.startsWith('umbra_')) return false;
    switch (ev.k.slice(6)) {
      case 'rise':
        // his lantern flares behind him, and throws the shadow
        fx.tween(glow, ev.x, ev.y + 40, 1.6, C.amber, 1, 4.5, 0.4, 0, 0.5, 'ground');
        for (let i = 0; i < 6; i++) this.smokePuff(ev.x + (Math.random() - 0.5) * 40, ev.y - 10, (Math.random() - 0.5) * 60, -30, 0.8);
        break;
      case 'blink': {
        // the place it left keeps its outline for a moment
        this.part('umbra_aura', ev.x, ev.y, 0, 0, 0.5, 0xffffff, 1.05, 0.85, 0.8, this.front, true);
        for (let i = 0; i < 6; i++) this.smokePuff(ev.x + (Math.random() - 0.5) * 50, ev.y - Math.random() * 120, (Math.random() - 0.5) * 80, -40, 1);
        fx.tween(ring, ev.a, ev.b, 0.35, C.rim, 0.2, 1.6, 0.9, 0, 0.5);
        this.pop = 1;
        break;
      }
      case 'mirror':
        for (const [x, y] of [
          [ev.x, ev.y],
          [ev.a, ev.b],
        ])
          fx.tween(glow, x, y, 0.5, C.rim2, 1, 3, 0.6, 0, 0.5, 'ground');
        break;
      case 'lampOut':
        this.drink(ev.x, ev.y - 60, 16, C.amber2);
        for (let i = 0; i < 5; i++) this.smokePuff(ev.x + (Math.random() - 0.5) * 16, ev.y - 60, (Math.random() - 0.5) * 20, -30, 0.6);
        break;
      case 'lampLit':
        this.catchLight(ev.x, ev.y, low);
        fx.tween(ring, ev.x, ev.y, 0.6, C.amber2, 0.3, (LIGHTS.pinR * 1.6) / 56, 1, 0, 1);
        break;
      case 'snuff':
        this.drink(ev.x, ev.y - 60, 8, C.amber);
        break;
      case 'grasp':
        fx.tween(ring, ev.x, ev.y, 0.8, C.rim2, 0.3, 6, 0.8, 0, 0.7);
        R.shake(4, 0.25);
        break;
      case 'door':
        R.shake(3.5, 0.25);
        fx.burst(ev.x, ev.y, low ? 6 : 16, WARD[ev.a] ?? C.rim, 220, 0.5, 1.2);
        break;
      case 'lightsOut':
        if (!calm) fx.screenFlash(0.2, C.violet, sim.hero.x, sim.hero.y);
        R.shake(2, LIGHTS.warn);
        break;
      case 'lightsHit':
        fx.screenFlash(calm ? 0.12 : 0.4, ev.a ? C.amber2 : C.danger, sim.hero.x, sim.hero.y);
        R.shake(9, 0.45);
        fx.tween(ring, 0, 0, 0.7, C.rim, 1, (this.a?.floorR ?? ARENA_R) / 56, 1, 0, 1);
        if (ev.a) {
          // the wave breaks on the lamp
          fx.tween(glow, ev.x, ev.y, 0.7, C.amber2, 3, 8, 1, 0, 1, 'ground');
          fx.burst(ev.x, ev.y - 60, low ? 8 : 26, C.amber2, 260, 0.7, 1.4);
          this.hitK = 1;
        }
        break;
      case 'phase':
        this.phaseBurst(ev.x, ev.y, ev.a, calm);
        break;
      case 'defeat':
        if (!calm) fx.screenFlash(0.5, 0xffffff, ev.x, ev.y);
        R.shake(8, 0.5);
        fx.tween(ring, ev.x, ev.y, 0.8, 0xffffff, 0.4, 9, 1, 0, 0.7);
        // everything it drank comes back out of the broken lantern
        for (let i = 0; i < (low ? 16 : 54); i++) {
          const an = Math.random() * TAU;
          const sp = 90 + Math.random() * 420;
          this.part('umbra_mote', this.lanternX, this.lanternY, Math.cos(an) * sp, Math.sin(an) * sp, 1 + Math.random() * 1.1, i % 3 ? C.amber2 : 0xffffff, 1.9, 0.4, 1, this.front, true);
        }
        break;
      default:
        break;
    }
    return true;
  }

  private phaseBurst(x: number, y: number, phase: number, calm: boolean): void {
    const fx = this.ctx.fx;
    const ring = this.ctx.atlas.get('ring');
    this.ctx.renderer.shake(phase === 4 ? 11 : 7, phase === 4 ? 1.4 : 0.9);
    if (!calm) fx.screenFlash(phase === 2 ? 0.2 : 0.4, C.rim, x, y);
    fx.tween(ring, x, y, 1.1, C.rim, 0.5, 11, 1, 0, 0.65);
    fx.tween(ring, x, y, 1.5, C.rim2, 0.3, 8, 0.8, 0, 0.65);
    for (let i = 0; i < 18; i++) {
      const an = (i / 18) * TAU;
      this.smokePuff(x + Math.cos(an) * 40, y - 40 + Math.sin(an) * 30, Math.cos(an) * 170, Math.sin(an) * 110 - 30, 1.2);
    }
    if (phase === 4 && !this.low) {
      // the floor lets go
      for (let i = 0; i < 26; i++) {
        const an = (i / 26) * TAU;
        const r = 330 + (i % 5) * 45;
        this.part('umbra_slab' + (i % 3), Math.cos(an) * r, Math.sin(an) * r, Math.cos(an) * 60, Math.sin(an) * 60 - 20, 1.6 + (i % 4) * 0.3, 0xffffff, 1.4, 0.3, 1, this.beyond, false);
      }
    }
  }

  destroy(): void {
    for (const f of this.flashes) f.g.destroy();
    this.flashes.length = 0;
    for (const p of this.parts) p.s.destroy();
    for (const s of this.free) s.destroy();
    this.parts.length = this.free.length = 0;
    this.L.rim.clear();
    this.L.rim.alpha = 1;
    const all: Container[] = [
      this.floor, this.sheen, this.seal, ...this.petals, ...this.petalSign, ...this.pools, this.wickMirror, this.umbraMirror, this.threadG, this.crackG,
      ...this.lampSpr, ...this.lampGlow, ...this.wall, ...this.wallGlow, this.body, this.dark, this.beyond, this.front, this.overG, this.stand, ...this.laneSign, ...this.laneDoor, this.wash, ...this.shafts,
    ];
    for (const o of all) o.destroy({ children: true, context: true });
  }
}

export const UMBRA_VIEW: LevelViewDef<UmbraArena> = {
  background: 0x030106,
  sprites: umbraSprites,
  groundTile: umbraGroundTile,
  vignette: umbraVignette,
  danger: { fill: C.danger, hot: C.hot },
  heroLight: { tint: 0xffb347, scale: 2.4, alpha: 0.42 },
  create: (ctx) => new UmbraView(ctx),
};


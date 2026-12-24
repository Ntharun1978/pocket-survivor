/**
 * Mother Sorrel as a puppet: a rose-headed gardener on briar legs, with a
 * mantle of thorned arches behind her that is as thick as her garden.
 *
 * Every limb is a painted length of cane placed by two-bone IK. Hands chase
 * their targets on springs, so each pose is reached with weight and left with
 * a settle; feet stay planted in the world and step when she leaves them
 * behind.
 */
import { Container, Sprite } from 'pixi.js';
import type { Enemy } from '../../../../sim/types';
import type { ViewCtx } from '../../../types';
import { LIMB } from './art';
import { SR } from './data';
import type { SorrelArena } from './sim';

/** Her feet sit this far below the simulation centre. */
export const FEET = 30;
const HIP = 64;
const WALK_LIFT = 26;
const LIME = 0xd9ff7a;
const EMBER = 0xffa62e;

const clamp01 = (u: number): number => (u < 0 ? 0 : u > 1 ? 1 : u);
const ease = (u: number): number => {
  const v = clamp01(u);
  return v * v * (3 - 2 * v);
};
/** 0 to 1 with an overshoot. */
const back = (u: number): number => {
  const v = clamp01(u) - 1;
  return 1 + v * v * (2.7 * v + 1.7);
};

class Spring {
  v = 0;
  constructor(
    public x: number,
    private k = 130,
    private d = 15,
  ) {}
  to(t: number, dt: number, k = 1): number {
    // two half steps keep it stable at 30 frames a second
    for (let i = 0; i < 2; i++) {
      const h = dt / 2;
      this.v += ((t - this.x) * this.k * k - this.v * this.d * Math.sqrt(k)) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  set(x: number): void {
    this.x = x;
    this.v = 0;
  }
}

interface Foot {
  /** Hip end, resting place (from her feet's middle), planted place, step in progress. */
  hx: number;
  hy: number;
  rx: number;
  ry: number;
  x: number;
  y: number;
  sx: number;
  sy: number;
  t: number;
  thigh: Sprite;
  shin: Sprite;
}

interface Arch {
  s: Sprite;
  tex: string;
  side: number;
  rot: number;
  size: number;
  /** Thickness of the mantle at which this arch has grown. */
  at: number;
  g: number;
}

export class SorrelRig {
  private root = new Container();
  private archC = new Container();
  private legC = new Container();
  private up = new Container();
  private skirt: Sprite;
  private torso: Sprite;
  private head: Sprite;
  private armL: Sprite;
  private foreL: Sprite;
  private armR: Sprite;
  private foreR: Sprite;
  private claw: Sprite;
  private clawR: Sprite;
  private can: Sprite;
  private shadow: Sprite;
  private heart: Sprite;
  private handGlow: Sprite;
  private feet: Foot[] = [];
  private arches: Arch[] = [];
  private lx = new Spring(-34);
  private ly = new Spring(-10);
  private rx = new Spring(38);
  private ry = new Spring(-8);
  private canA = new Spring(0);
  private lean = new Spring(0, 90, 12);
  private lift = new Spring(0, 110, 13);
  private squash = new Spring(1, 260, 14);
  private headK = new Spring(1, 170, 13);
  private headA = new Spring(0, 100, 12);
  private face = 1;
  private side = 1;
  private lastAtt = '';
  private stamped = false;
  private lastT = 0;
  private lastX = 0;
  private lastY = 0;
  private blinkAt = 2;
  private pourT = 0;
  /** Where the can's rose and her hands are, in the world (the view hangs light on them). */
  spout: [number, number] = [0, 0];
  handL: [number, number] = [0, 0];
  handR: [number, number] = [0, 0];
  pouring = false;

  constructor(private ctx: ViewCtx) {
    const L = ctx.layers;
    const mk = (tex: string, parent: Container): Sprite => {
      const s = new Sprite();
      parent.addChild(s);
      this.tex(s, tex);
      return s;
    };
    this.shadow = mk('glow', L.groundFx);
    this.shadow.tint = 0x06141a;
    this.root.addChild(this.archC, this.legC, this.up);
    L.ents.addChild(this.root);
    const plan: [number, number, number, number][] = [
      // side, turn, size, thickness needed
      [1, -0.42, 1.0, 0],
      [-1, -0.3, 0.92, 0],
      [-1, 0.32, 0.96, 0.14],
      [1, 0.26, 1.04, 0.24],
      [-1, 0.0, 1.14, 0.36],
      [1, -0.08, 1.16, 0.46],
      [1, 0.62, 0.92, 0.58],
      [-1, 0.68, 0.98, 0.66],
      [1, 0.98, 0.84, 0.78],
      [-1, 1.02, 0.86, 0.88],
    ];
    plan.forEach(([side, rot, size, at], i) => {
      const tex = 'sorrel_arch_' + (i % 2);
      this.arches.push({ s: mk(tex, this.archC), tex, side, rot, size, at, g: 0 });
    });
    const legs: [number, number, number, number][] = [
      [-20, -50, -66, -16],
      [20, -50, 66, -16],
      [-34, -44, -88, 8],
      [34, -44, 88, 8],
      [-26, -38, -58, 26],
      [26, -38, 58, 26],
      [-9, -34, -20, 34],
      [9, -34, 22, 34],
    ];
    for (const [hx, hy, rx, ry] of legs) this.feet.push({ hx, hy, rx, ry, x: 0, y: 0, sx: 0, sy: 0, t: 1, thigh: mk('sorrel_leg', this.legC), shin: mk('sorrel_shin', this.legC) });
    this.armL = mk('sorrel_arm', this.up);
    this.foreL = mk('sorrel_fore', this.up);
    this.claw = mk('sorrel_claw', this.up);
    this.skirt = mk('sorrel_skirt_0', this.up);
    this.torso = mk('sorrel_torso', this.up);
    this.head = mk('sorrel_head_calm', this.up);
    this.armR = mk('sorrel_arm', this.up);
    this.can = mk('sorrel_can', this.up);
    this.foreR = mk('sorrel_fore', this.up);
    this.clawR = mk('sorrel_claw', this.up);
    this.heart = mk('glow', L.add);
    this.handGlow = mk('glow', L.add);
    for (const s of [this.heart, this.handGlow]) {
      s.blendMode = 'add';
      s.tint = LIME;
    }
    this.hide();
  }

  private tex(s: Sprite, name: string): void {
    const t = this.ctx.atlas.get(name);
    if (s.texture !== t) {
      s.texture = t;
      s.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
    }
  }

  hide(): void {
    this.root.visible = this.shadow.visible = this.heart.visible = this.handGlow.visible = false;
  }

  /** Before a fight: everything folded, nothing remembered. */
  reset(): void {
    this.hide();
    this.lift.set(0);
    this.lean.set(0);
    this.squash.set(1);
    this.headK.set(1);
    this.headA.set(0);
    this.lx.set(-30);
    this.ly.set(0);
    this.rx.set(34);
    this.ry.set(0);
    this.canA.set(0);
    this.lastAtt = '';
    this.root.alpha = 1;
    this.root.rotation = 0;
    this.root.scale.set(1);
    for (const f of this.feet) f.t = -1;
    for (const a of this.arches) a.g = 0;
  }

  /** How much of her mantle is grown for this much open floor (0 bare .. 1 full). */
  static mantle(a: SorrelArena): number {
    return clamp01((1 - a.openFrac) / 0.52);
  }

  private bone(s: Sprite, x0: number, y0: number, x1: number, y1: number, len: number, w = 1): void {
    s.position.set(x0, y0);
    s.rotation = Math.atan2(y1 - y0, x1 - x0);
    s.scale.set(Math.hypot(x1 - x0, y1 - y0) / len, w);
  }

  /** Bends a two-bone limb from (sx, sy) to (tx, ty); returns the joint. */
  private joint(sx: number, sy: number, tx: number, ty: number, l1: number, l2: number, bend: number): [number, number] {
    const dx = tx - sx;
    const dy = ty - sy;
    const d = Math.max(1, Math.hypot(dx, dy));
    const m = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const q = Math.min(1, m / l1);
    const h = Math.sqrt(Math.max(0, 1 - q * q)) * l1;
    const f = Math.min(m, d);
    return [sx + (dx / d) * f - (dy / d) * h * bend, sy + (dy / d) * f + (dx / d) * h * bend];
  }

  draw(e: Enemy, a: SorrelArena, hx: number, hy: number, dt: number, time: number, low: boolean): void {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const gx = e.x;
    const gy = e.y + FEET;
    const att = a.att;
    const t = att ? a.attT : 0;
    const intro = a.intro < SR.intro ? a.intro : -1;
    if (att !== this.lastAtt || t < this.lastT - 0.05) this.stamped = false;
    this.lastAtt = att;
    this.lastT = t;
    if (dt > 0) {
      // she turns to him, not to every twitch
      if (Math.abs(hx - gx) > 26 && att !== 'drag') this.side = hx > gx ? 1 : -1;
      if (att === 'drag' && Math.abs(gx - this.lastX) > 0.3) this.side = gx > this.lastX ? 1 : -1;
      this.face += (this.side - this.face) * Math.min(1, dt * 11);
    }
    const f = this.face;
    const aim = Math.atan2(hy - (e.y - 70), hx - gx);
    // his direction as seen by her right (the can) side
    const ax = Math.cos(aim) * (this.side || 1);
    const ay = Math.sin(aim);

    // ---- what the body wants to do
    let lx = -36 + Math.sin(time * 1.3) * 3;
    let ly = -12 + Math.sin(time * 1.7) * 3;
    let rx = 40 + Math.sin(time * 1.1) * 2;
    let ry = -14 + Math.cos(time * 1.4) * 3;
    let can = Math.sin(time * 1.1) * 0.06;
    let lean = Math.sin(time * 0.9) * 0.035;
    let lift = a.rooted ? 0 : WALK_LIFT + Math.sin(time * 2.1) * 2;
    let headA = Math.sin(time * 0.9 + 0.7) * 0.05;
    let headK = 1 + Math.sin(time * 1.9) * 0.015;
    let stiff = 1;
    let shake = 0;
    let glow = 0;
    let frame = 'sorrel_head_calm';
    if (a.phase >= 3) headK += 0.06;
    this.pouring = false;
    if (time > this.blinkAt) {
      frame = 'sorrel_head_blink';
      if (time > this.blinkAt + 0.13) this.blinkAt = time + 2.2 + Math.random() * 2.5;
    }
    const stamp = (when: number): void => {
      if (t >= when && !this.stamped) {
        this.stamped = true;
        this.squash.v = -4.2;
        for (let i = 0; i < (low ? 4 : 12); i++) fx.part(at.get('dot'), gx + (Math.random() - 0.5) * 110, gy + Math.random() * 14, (Math.random() - 0.5) * 160, -40 - Math.random() * 90, 0.5, 0x33242a, 1.6, 0.8, 1.4, 380, false, false);
      }
    };

    if (intro >= 0) {
      lx = -22;
      ly = 18;
      rx = 24;
      ry = 18;
      frame = intro < 2.0 ? 'sorrel_head_bud' : intro < 2.2 ? 'sorrel_head_half' : intro < 2.95 ? 'sorrel_head_cry' : 'sorrel_head_calm';
      if (intro > 2.1) {
        lx = -62;
        ly = -78;
        rx = 58;
        ry = -74;
        headK = 1.14;
      }
    } else
      switch (att) {
        case 'creep': {
          // she lifts the can, waters the floor, then stamps the briar awake
          if (t < 0.3) {
            rx = 34;
            ry = -92;
            lean = -0.13;
            lx = -46;
            ly = -40;
          } else if (t < SR.creepWarn) {
            rx = 56;
            ry = -66;
            can = 0.95;
            lean = 0.1;
            this.pouring = true;
            lx = -50;
            ly = -22;
          } else {
            rx = 50;
            ry = -30;
            lx = -56;
            ly = 22;
            lean = 0.14;
            stiff = 2.4;
            lift -= 9;
          }
          frame = t > 0.25 ? 'sorrel_head_cast' : 'sorrel_head_blink';
          stamp(SR.creepWarn);
          break;
        }
        case 'bloom': {
          // she gathers light in her palms and throws it up like seed
          if (t < 0.35) {
            lx = -10;
            ly = -30;
            rx = 14;
            ry = -30;
            lean = 0.12;
            headA = 0.16;
            frame = 'sorrel_head_blink';
          } else {
            lx = -50;
            ly = -112;
            rx = 50;
            ry = -108;
            can = -0.4;
            lean = -0.1;
            headA = -0.12;
            headK = 1.1;
            frame = 'sorrel_head_cry';
            stiff = 1.7;
          }
          glow = t < 0.35 ? t / 0.35 : Math.max(0, 1 - (t - 0.35) / 0.5);
          break;
        }
        case 'snare': {
          // one claw drawn back, then driven toward his feet
          const cyc = a.phase >= 3 && t >= SR.snareGap ? t - SR.snareGap : t;
          if (cyc < 0.28) {
            lx = -52;
            ly = -84;
            lean = -0.16;
            frame = 'sorrel_head_calm';
          } else {
            lx = -18 + Math.max(-20, ax * 78);
            ly = -40 + ay * 62;
            lean = 0.18 * Math.sign(ax || 1);
            frame = 'sorrel_head_cast';
            stiff = 2.8;
            shake = cyc < SR.snareWarn ? 0.6 : 0;
          }
          break;
        }
        case 'pollen': {
          // the rose draws in, swells, and blows
          if (t < SR.pollenWarn - 0.12) {
            const u = ease(t / 0.9);
            lx = -58;
            ly = -34;
            rx = 54;
            ry = -32;
            lean = -0.2 * u;
            headA = -0.2 * u;
            headK = 1 - 0.16 * u + Math.sin(time * 34) * 0.012 * u;
            frame = t < 0.25 ? 'sorrel_head_blink' : 'sorrel_head_half';
            glow = 0;
          } else {
            lx = -54;
            ly = 4;
            rx = 56;
            ry = -2;
            lean = 0.2;
            headA = 0.12;
            headK = 1.3;
            stiff = 2.6;
            frame = 'sorrel_head_cry';
          }
          break;
        }
        case 'wheel': {
          // arms wide, she sinks to the ground and lets it turn round her
          const s = Math.sin(a.wheel.t * 2.4 * a.wheel.dir);
          lx = -64;
          ly = -50 + s * 16;
          rx = 60;
          ry = -50 - s * 16;
          lean = s * 0.09;
          headA = -s * 0.08;
          lift -= t < SR.wheelWarn ? 16 * ease(t / 0.5) : 12;
          can = s * 0.3;
          frame = 'sorrel_head_cast';
          break;
        }
        case 'drag': {
          if (t < SR.dragWarn) {
            const u = ease(t / 0.7);
            lift -= 15 * u;
            lean = -0.16 * u;
            lx = -46;
            ly = 8;
            rx = 34;
            ry = -34;
            shake = u * 0.7;
            frame = 'sorrel_head_blink';
          } else {
            lift += 4;
            lean = 0.27;
            lx = 34;
            ly = -34;
            rx = 60;
            ry = -40;
            can = 0.35;
            stiff = 1.6;
            frame = 'sorrel_head_cry';
          }
          break;
        }
        case 'overgrow': {
          if (t < 0.4) {
            lift -= 14;
            lx = -40;
            ly = 20;
            rx = 40;
            ry = 16;
            lean = 0.1;
            frame = 'sorrel_head_blink';
          } else if (t < SR.overgrowWarn) {
            lx = -56;
            ly = -110;
            rx = 48;
            ry = -118;
            can = 1.5;
            this.pouring = true;
            lift += 8;
            headK = 1.18;
            headA = -0.12;
            frame = 'sorrel_head_cry';
            shake = 0.5;
            glow = 0.7;
          } else {
            lx = -60;
            ly = 24;
            rx = 56;
            ry = 10;
            lift -= 12;
            stiff = 2.6;
            frame = 'sorrel_head_cry';
          }
          stamp(SR.overgrowWarn);
          break;
        }
        case 'uproot': {
          // hands on the lip of the bed; she hauls herself out
          if (t < 0.75) {
            lx = -52;
            ly = 26;
            rx = 48;
            ry = 20;
            lift = -6;
            shake = 0.6 + t;
            headA = 0.12;
            frame = 'sorrel_head_blink';
          } else {
            lx = -64;
            ly = -84;
            rx = 60;
            ry = -84;
            lift = WALK_LIFT + 16;
            headK = 1.2;
            frame = 'sorrel_head_cry';
            stiff = 2;
          }
          break;
        }
        default:
          // between attacks she waters what she has planted
          if (a.phase === 1 && (time * 0.23) % 1 > 0.62) {
            rx = 54;
            ry = -34;
            can = 0.75;
            this.pouring = true;
          }
      }

    // ---- springs carry the body there
    this.lx.to(lx, dt, stiff);
    this.ly.to(ly, dt, stiff);
    this.rx.to(rx, dt, stiff);
    this.ry.to(ry, dt, stiff);
    this.canA.to(can, dt, 0.8);
    this.lean.to(lean, dt, stiff);
    this.lift.to(lift, dt, stiff);
    this.headA.to(headA, dt);
    this.headK.to(headK, dt, stiff);
    const sq = Math.max(0.72, Math.min(1.25, this.squash.to(1, dt)));

    // ---- the entrance: she comes up out of the bed as a bud on a stem
    let rise = 1;
    if (intro >= 0) {
      rise = back((intro - 0.85) / 1.05);
      shake = intro > 0.85 && intro < 1.7 ? 0.8 : 0;
    }
    const jx = shake ? Math.sin(time * 71) * 1.6 * shake : 0;

    // ---- place it
    const flash = e.flash > 0 ? '_f' : '';
    this.root.visible = true;
    this.root.position.set(gx + jx, gy);
    this.root.zIndex = gy;
    this.root.alpha = 1;
    this.root.tint = e.freezeT > 0 ? 0xa8dcff : e.burnT > 0 ? 0xffd9b8 : 0xffffff;
    this.up.visible = rise > 0.02;
    this.up.scale.set(f * (2 - sq) * (0.6 + 0.4 * clamp01(rise)), sq * Math.max(0.02, rise));
    this.up.position.set(0, -this.lift.x);
    this.pose(flash, frame, time);

    // ---- the mantle: as thick as the garden
    const m = SorrelRig.mantle(a);
    for (let i = 0; i < this.arches.length; i++) {
      const A = this.arches[i];
      const want = intro >= 0 ? (i < 6 ? back((intro - 0.25 - i * 0.13) / 0.5) * 0.9 : 0) : clamp01((m - A.at + 0.12) / 0.14) * (A.at < 0.1 ? 1 : 0.9 + 0.1 * m) + (A.at < 0.1 ? 0.2 : 0);
      const target = Math.min(1, Math.max(0, want));
      const before = A.g;
      A.g += (target - A.g) * Math.min(1, dt * (intro >= 0 ? 14 : 3.4));
      // an arch burning back throws embers
      if (intro < 0 && before - A.g > 0.004 && Math.random() < dt * (low ? 8 : 26)) {
        const r = Math.random();
        fx.part(at.get('flame_a'), gx + A.side * (20 + r * 60), gy - 40 - r * 110, 0, -50, 0.5, EMBER, 1.3, 0.3, 0.5, 0);
      }
      const s = A.s;
      s.visible = A.g > 0.03;
      if (!s.visible) continue;
      this.tex(s, A.tex + flash);
      const breathe = Math.sin(time * 1.2 + i * 1.7) * 0.03 + (att === 'overgrow' ? Math.sin(time * 19 + i) * 0.05 : 0);
      s.position.set(A.side * (8 + (i % 3) * 7), -14 - this.lift.x * 0.8);
      s.rotation = A.side * (A.rot + breathe) + this.lean.x * 0.4 * f;
      s.scale.set(A.side * A.size * (0.55 + 0.45 * A.g), A.size * A.g * (rise < 1 && intro >= 0 ? 1 : sq));
    }

    this.walk(gx, gy, dt, a, flash, att === 'uproot' ? t : 9);

    // ---- light
    const base = -this.lift.x;
    this.heart.visible = rise > 0.7;
    const hs = Math.sin(this.lean.x);
    this.heart.position.set(gx + f * hs * 44, gy + base - HIP - 42);
    // the barer she stands, the more of the ward-light in her shows
    this.heart.alpha = 0.22 + 0.55 * (1 - m) + (a.phase >= 3 ? 0.1 : 0);
    this.heart.scale.set(0.9 + 0.9 * (1 - m) + Math.sin(time * 5) * 0.08);
    this.handGlow.visible = glow > 0.02;
    if (glow > 0.02) {
      this.handGlow.position.set((this.handL[0] + this.handR[0]) / 2, (this.handL[1] + this.handR[1]) / 2 - 6);
      this.handGlow.scale.set(1 + glow * 1.8);
      this.handGlow.alpha = glow * 0.8;
    }
    this.shadow.visible = true;
    this.shadow.position.set(gx, gy + 6);
    this.shadow.scale.set(3.6 * (0.4 + 0.6 * clamp01(rise)), 1.35);
    this.shadow.alpha = 0.75;

    // what she pours: ward-light, falling in drops
    if (this.pouring && this.canA.x > 0.45) {
      this.pourT -= dt;
      if (this.pourT <= 0) {
        this.pourT = low ? 0.12 : 0.035;
        fx.part(at.get('dot'), this.spout[0] + (Math.random() - 0.5) * 8, this.spout[1], f * (30 + Math.random() * 34), 20, 0.55, LIME, 1.2, 0.6, 0.2, 520, false);
      }
    }
    this.lastX = gx;
    this.lastY = gy;
  }

  private pose(flash: string, frame: string, time: number): void {
    const hipY = -HIP;
    const lean = this.lean.x;
    const cs = Math.cos(lean);
    const sn = Math.sin(lean);
    const rot = (x: number, y: number): [number, number] => [x * cs - y * sn, hipY + x * sn + y * cs];
    this.tex(this.skirt, 'sorrel_skirt_' + (Math.floor(time * 3.4) % 3) + flash);
    this.skirt.position.set(0, 0);
    this.skirt.rotation = lean * 0.25;
    this.tex(this.torso, 'sorrel_torso' + flash);
    this.torso.position.set(0, hipY + 2);
    this.torso.rotation = lean;
    const [nx, ny] = rot(0, -60);
    this.tex(this.head, frame + flash);
    this.head.position.set(nx, ny);
    this.head.rotation = lean * 0.6 + this.headA.x;
    this.head.scale.set(this.headK.x);
    const limb = (up: Sprite, fore: Sprite, hand: Sprite, sx: number, tx: number, ty: number, bend: number): [number, number] => {
      const [x0, y0] = rot(sx, -49);
      let hx = tx;
      let hy = hipY + ty;
      const max = LIMB.arm + LIMB.fore - 2;
      const d = Math.hypot(hx - x0, hy - y0);
      if (d > max * 1.12) {
        hx = x0 + ((hx - x0) / d) * max * 1.12;
        hy = y0 + ((hy - y0) / d) * max * 1.12;
      }
      // elbows ride high over a lowered hand and drop under a raised one
      const k = Math.max(-1, Math.min(1, (-55 - ty) / 25));
      const [jx, jy] = this.joint(x0, y0, hx, hy, LIMB.arm, LIMB.fore, bend * k);
      this.tex(up, 'sorrel_arm' + flash);
      this.tex(fore, 'sorrel_fore' + flash);
      this.bone(up, x0, y0, jx, jy, LIMB.arm);
      this.bone(fore, jx, jy, hx, hy, LIMB.fore);
      this.tex(hand, 'sorrel_claw' + flash);
      hand.position.set(hx, hy);
      hand.rotation = fore.rotation;
      return [hx, hy];
    };
    const [lx, ly] = limb(this.armL, this.foreL, this.claw, -15, this.lx.x, this.ly.x, -1);
    const [rx, ry] = limb(this.armR, this.foreR, this.clawR, 15, this.rx.x, this.ry.x, 1);
    this.clawR.scale.set(0.8);
    this.tex(this.can, 'sorrel_can' + flash);
    this.can.position.set(rx, ry);
    this.can.rotation = this.canA.x;
    const world = (x: number, y: number): [number, number] => [this.root.x + x * this.up.scale.x, this.root.y + this.up.y + y * this.up.scale.y];
    this.handL = world(lx, ly);
    this.handR = world(rx, ry);
    const c = Math.cos(this.canA.x);
    const s = Math.sin(this.canA.x);
    this.spout = world(rx + 40 * c - 6 * s, ry + 40 * s + 6 * c);
  }

  /** Eight briar legs under the gown: planted until she has walked away from them. */
  private walk(gx: number, gy: number, dt: number, a: SorrelArena, flash: string, tear: number): void {
    const out = !a.rooted && tear > 0.75;
    this.legC.visible = out;
    if (!out) {
      for (const f of this.feet) f.t = -1;
      return;
    }
    const vx = dt > 0 ? (gx - this.lastX) / dt : 0;
    const vy = dt > 0 ? (gy - this.lastY) / dt : 0;
    const fast = Math.hypot(vx, vy) > 120;
    const stepT = fast ? 0.12 : 0.24;
    let moving = 0;
    for (const f of this.feet) if (f.t >= 0 && f.t < 1) moving++;
    for (let i = 0; i < this.feet.length; i++) {
      const f = this.feet[i];
      const tx = gx + f.rx;
      const ty = gy + f.ry;
      if (f.t < 0) {
        f.x = f.sx = gx + f.rx * 0.2;
        f.y = f.sy = gy;
        f.t = 0;
      }
      if (f.t >= 1 && moving < 4 && Math.hypot(f.x - tx, f.y - ty) > (fast ? 26 : 17) + (i % 3) * 4) {
        f.t = 0;
        f.sx = f.x;
        f.sy = f.y;
        moving++;
      }
      let up = 0;
      if (f.t < 1) {
        f.t = Math.min(1, f.t + dt / stepT);
        const u = ease(f.t);
        f.x = f.sx + (tx + vx * stepT * 0.7 - f.sx) * u;
        f.y = f.sy + (ty + vy * stepT * 0.7 - f.sy) * u;
        up = Math.sin(Math.PI * f.t) * 18;
      }
      const x0 = f.hx;
      const y0 = f.hy - this.lift.x + 20;
      const x1 = f.x - gx;
      const y1 = f.y - gy - up;
      const side = f.rx < 0 ? -1 : 1;
      // knees ride high and wide, like a spider's
      const kx = x0 + (x1 - x0) * 0.55 + side * 10;
      const ky = Math.min(y0, y1) - 12 - Math.abs(f.rx) * 0.14;
      this.tex(f.thigh, 'sorrel_leg' + flash);
      this.tex(f.shin, 'sorrel_shin' + flash);
      this.bone(f.thigh, x0, y0, kx, ky, LIMB.leg);
      this.bone(f.shin, kx, ky, x1, y1, LIMB.leg);
    }
  }

  /**
   * Her end, `t` seconds in: the rose throws its petals, the mantle burns off
   * her arch by arch, she browns, folds and is gone. Lasts about 2.3 s.
   */
  die(x: number, y: number, t: number, dt: number, time: number, low: boolean): void {
    const fx = this.ctx.fx;
    const at = this.ctx.atlas;
    const gy = y + FEET;
    const wilt = t > 0.55;
    const fold = ease((t - 0.7) / 1.3);
    this.root.visible = t < 2.5;
    this.root.zIndex = gy;
    this.root.position.set(x + (t < 0.6 ? Math.sin(time * 80) * 2.4 : 0), gy);
    this.root.alpha = 1 - ease((t - 1.9) / 0.6);
    this.root.tint = 0xffffff;
    this.lift.to(-6 * fold, dt, 0.5);
    this.lean.to(t < 0.55 ? -0.25 : 0.5 * fold, dt, 0.7);
    this.headA.to(t < 0.55 ? -0.25 : 0.7 * fold, dt, 0.7);
    this.headK.to(t < 0.55 ? 1.3 : 1, dt);
    this.lx.to(t < 0.55 ? -62 : -26, dt, 0.7);
    this.ly.to(t < 0.55 ? -96 : 40, dt, 0.7);
    this.rx.to(t < 0.55 ? 60 : 30, dt, 0.7);
    this.ry.to(t < 0.55 ? -92 : 44, dt, 0.7);
    this.canA.to(t < 0.55 ? -0.5 : 2.3, dt, 0.4);
    this.up.position.set(0, -this.lift.x);
    this.up.scale.set((this.side || 1) * (1 + fold * 0.12), 1 - fold * 0.5);
    this.pose(t < 0.1 ? '_f' : '', 'sorrel_head_cry', time);
    if (wilt) {
      this.tex(this.head, 'sorrel_head_dead');
      this.tex(this.torso, 'sorrel_torso_dead');
      this.tex(this.skirt, 'sorrel_skirt_dead');
    }
    this.arches.forEach((A, i) => {
      const go = 0.35 + i * 0.12;
      const u = clamp01((t - go) / 0.45);
      this.tex(A.s, A.tex);
      if (u > 0 && u < 1 && Math.random() < dt * (low ? 5 : 15)) fx.part(at.get('flame_a'), x + A.side * (14 + Math.random() * 66), gy - 30 - Math.random() * 120 * (1 - u), 0, -60, 0.5, EMBER, 1.6, 0.3, 0.5, 0);
      A.s.tint = u > 0 ? 0xff9a4a : 0xffffff;
      A.s.scale.set(A.side * A.size * (0.55 + 0.45 * A.g), A.size * A.g * (1 - u));
    });
    for (const f of this.feet) {
      f.thigh.scale.y = f.shin.scale.y = 1 - fold * 0.7;
      f.thigh.alpha = f.shin.alpha = 1 - fold;
    }
    // petals: a burst as she cries out, then a slow fall
    const n = t < 0.6 ? (low ? 20 : 70) : low ? 5 : 22;
    if (t < 1.9 && Math.random() < dt * n) {
      const an = Math.random() * Math.PI * 2;
      const sp = t < 0.6 ? 120 + Math.random() * 160 : 24;
      fx.part(at.get('sorrel_petal'), x + Math.cos(an) * 26, gy - 150 + fold * 80 + Math.sin(an) * 26, Math.cos(an) * sp, Math.sin(an) * sp - 40, 1.6 + Math.random(), 0xffffff, 1.4, 0.9, 1.5, 70, false, false, 4);
    }
    this.heart.visible = t < 2.2;
    this.heart.position.set(x, gy - 100 + fold * 60);
    this.heart.alpha = 0.9 * (1 - ease((t - 1.5) / 0.7));
    this.heart.scale.set(1.6 + Math.sin(time * 16) * 0.25 + t * 0.5);
    this.handGlow.visible = false;
    this.shadow.visible = t < 2.4;
    this.shadow.alpha = 0.75 * (1 - fold * 0.6);
  }

  /** After a fight is over the parts are clean for the next one. */
  clean(): void {
    for (const A of this.arches) A.s.tint = 0xffffff;
    for (const f of this.feet) f.thigh.alpha = f.shin.alpha = 1;
  }

  destroy(): void {
    this.root.destroy({ children: true, context: true });
    this.shadow.destroy();
    this.heart.destroy();
    this.handGlow.destroy();
  }
}

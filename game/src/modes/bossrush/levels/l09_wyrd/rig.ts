// How the three sisters move: each is a puppet of baked parts hung on joints.
// This file only does the sums (no Pixi), so the preview sheet can pose them too.
//
// A sister is posed facing right with her feet at (0, 0); the view mirrors her.
//   Brannoch    plods: one boot, a pause, the other; the hammer drags behind her
//   Síle        runs on her toes, leaning into it, and freezes flat along her needle before a dart
//   Old Murrin  never touches the floor: she drifts, her head a beat behind her body
// (sim.ts's SIS_B and SIS_S, repeated so this file stands alone)
const SIS_B = 0;
const SIS_S = 1;

export interface Part {
  tex: string;
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
  on: boolean;
}

/** What the rig needs to know each frame. */
export interface Drive {
  /** sim act: 0 idle, 1 wind-up, 2 strike, 3 dash, 4 weave. */
  act: number;
  /** Speed over the floor (world units per second). */
  speed: number;
  /** Where her weapon points, mirrored so she faces right (0 = ahead, + = down the screen). */
  aim: number;
  /** Seconds until her blow lands (or a big number). */
  left: number;
  time: number;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
/** Frame-rate independent approach. */
const near = (dt: number, rate: number): number => 1 - Math.exp(-dt * rate);

const ORDER: string[][] = [
  ['boot0', 'boot1', 'upper1', 'fore1', 'body', 'head', 'hammer', 'upper0', 'fore0'],
  ['thigh1', 'shin1', 'upper1', 'fore1', 'hair', 'thigh0', 'shin0', 'body', 'head', 'needle', 'upper0', 'fore0'],
  ['upper1', 'body', 'head', 'distaff', 'fore1', 'spindle', 'upper0', 'fore0'],
];
const PRE = ['wyrd_b_', 'wyrd_s_', 'wyrd_m_'];

export class Rig {
  readonly parts: Part[] = [];
  private p: Record<string, Part> = {};
  /** Top of her head (where the crown floats) and her middle, in pose space. */
  crownY = -150;
  crownX = 0;
  /** Weapon tip in pose space. */
  tipX = 0;
  tipY = 0;
  /** Murrin's yarn: wool, hand, spindle. */
  yarn: number[] = [0, 0, 0, 0, 0, 0];
  /** A boot came down this frame (Brannoch). */
  stomp = false;
  /** 0..1 how far a blow has jolted her (set by the view, decays here). */
  jolt = 0;
  private ph = 0;
  private raise = 0;
  private swing = 0;
  private crouch = 0;
  private dash = 0;
  private weave = 0;
  private run = 0;
  private aim = 0;
  private hair = 0;

  constructor(readonly who: number) {
    for (const n of ORDER[who]) {
      const q: Part = { tex: PRE[who] + n.replace(/[01]$/, ''), x: 0, y: 0, rot: 0, sx: 1, sy: 1, on: true };
      this.p[n] = q;
      this.parts.push(q);
    }
    if (who === 2) this.p.body.tex = 'wyrd_m_body_a';
  }

  reset(): void {
    this.ph = this.raise = this.swing = this.crouch = this.dash = this.weave = this.run = this.aim = this.jolt = 0;
  }

  private set(n: string, x: number, y: number, rot: number, sx = 1, sy = 1): void {
    const q = this.p[n];
    q.x = x;
    q.y = y;
    q.rot = rot;
    q.sx = sx;
    q.sy = sy;
  }

  /** Two bones from a joint to a target; `bend` picks the side the elbow (or knee) goes. */
  private limb(up: string, lo: string, sx: number, sy: number, tx: number, ty: number, l1: number, l2: number, bend: number): void {
    const dx = tx - sx;
    const dy = ty - sy;
    const d0 = Math.hypot(dx, dy) || 0.01;
    const d = Math.max(Math.abs(l1 - l2) + 0.5, Math.min(l1 + l2 - 0.2, d0));
    const base = Math.atan2(dy, dx);
    const a1 = base + bend * Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    const ex = sx + Math.cos(a1) * l1;
    const ey = sy + Math.sin(a1) * l1;
    const hx = sx + (dx / d0) * d;
    const hy = sy + (dy / d0) * d;
    this.set(up, sx, sy, a1);
    this.set(lo, ex, ey, Math.atan2(hy - ey, hx - ex));
  }

  update(k: Drive, dt: number): void {
    this.stomp = false;
    this.jolt = Math.max(0, this.jolt - dt * 5);
    // mirrored aims behind her are drawn as straight up or down
    const aim = Math.max(-1.5, Math.min(1.5, k.aim));
    this.aim += (aim - this.aim) * near(dt, 16);
    this.run += (Math.min(1, k.speed / (this.who === SIS_S ? 150 : 40)) - this.run) * near(dt, 8);
    this.weave += ((k.act === 4 ? 1 : 0) - this.weave) * near(dt, 9);
    if (this.who === SIS_B) this.brannoch(k, dt);
    else if (this.who === SIS_S) this.sile(k, dt);
    else this.murrin(k, dt);
  }

  private brannoch(k: Drive, dt: number): void {
    const t = k.time;
    // plodding: the phase dwells while both boots are down
    const was = Math.sin(this.ph);
    this.ph += dt * (0.4 + 4.2 * this.run) * (0.35 + Math.abs(was) * 1.1);
    const now = Math.sin(this.ph);
    if (this.run > 0.4 && Math.sign(was) !== Math.sign(now)) this.stomp = true;
    const up = k.act === 1 || k.act === 2 ? 1 : 0;
    this.raise += (up - this.raise) * near(dt, up ? 9 : 5.5);
    // the swing starts just before the mark lands, so stone and mark meet the floor together
    if (k.act === 2) this.swing = Math.min(1, this.swing + dt * 12);
    else if (k.left < 0.13) this.swing = Math.max(this.swing, 1 - k.left / 0.13);
    else if (k.act === 1) this.swing = Math.max(0, this.swing - dt * 5);
    else if (this.raise < 0.08) this.swing = 0;
    const sw = this.swing * this.swing;
    const r = this.raise;
    const strain = r * (1 - sw);
    const shake = k.act === 1 && k.left < 0.6 ? Math.sin(t * 70) * 1.6 : 0;
    const breathe = Math.sin(t * 2.1);
    const step = Math.abs(now) * this.run;
    const by = -step * 5 + breathe * 0.8 - strain * 5 + sw * r * 9 + this.jolt * 3;
    const lean = now * 0.05 * this.run - strain * 0.13 + sw * r * 0.24 * Math.cos(this.aim) + this.weave * -0.05;
    const sx = 1 + sw * r * 0.05 + this.jolt * 0.04 - strain * 0.02;
    const sy = 1 - sw * r * 0.07 - this.jolt * 0.05 + strain * 0.03;
    const cs = Math.cos(lean);
    const sn = Math.sin(lean);
    const at = (x: number, y: number): [number, number] => [(x * sx * cs - y * sy * sn) , by + x * sx * sn + y * sy * cs];
    // boots
    const f0 = Math.cos(this.ph) * 15 * this.run;
    const lift0 = Math.max(0, -now) * 9 * this.run;
    const lift1 = Math.max(0, now) * 9 * this.run;
    const wide = r * 9;
    this.set('boot0', -20 - f0 - wide, -lift0, -lift0 * 0.02);
    this.set('boot1', 18 + f0 + wide, -2 - lift1, -lift1 * 0.02);
    this.set('body', 0, by, lean, sx, sy);
    const [hx, hy] = at(6, -123);
    this.set('head', hx, hy, lean * 0.6 + breathe * 0.015 - strain * 0.12 + sw * r * 0.2 + now * 0.04 * this.run);
    // the hammer: dragged behind, hoisted over her head, brought down along the mark
    const th = this.aim * 0.75 + 0.5;
    const idleT = 2.62 + now * 0.05 * this.run;
    const theta = lerp(idleT, lerp(Math.PI * 2 - 2.05, Math.PI * 2 + th, sw), r) + shake * 0.012;
    const gx = lerp(-42 - this.weave * 4, lerp(-24, 30 * Math.cos(this.aim) + 8, sw), r) + shake;
    const gy = lerp(-50, lerp(-160, -62 + Math.sin(this.aim) * 24, sw), r) + by * 0.6;
    this.set('hammer', gx, gy, theta);
    this.tipX = gx + Math.cos(theta) * 90;
    this.tipY = gy + Math.sin(theta) * 90;
    const [n0x, n0y] = at(-37, -109);
    const [f1x, f1y] = at(36, -109);
    this.limb('upper0', 'fore0', n0x, n0y, gx, gy, 32, 38, r > 0.5 ? 1 : 0.9);
    // the far hand joins the grip to lift; otherwise it swings, or holds up her end of the thread
    const g2x = gx + Math.cos(theta) * 20;
    const g2y = gy + Math.sin(theta) * 20;
    const freeX = lerp(50 + Math.cos(this.ph) * 10 * this.run, 62, this.weave);
    const freeY = lerp(-58 - Math.abs(Math.cos(this.ph)) * 5, -138 + Math.sin(t * 5) * 4, this.weave);
    this.limb('upper1', 'fore1', f1x, f1y, lerp(freeX, g2x, r), lerp(freeY, g2y, r), 32, 38, r > 0.5 ? -1 : -0.9);
    this.crownX = hx;
    this.crownY = hy - 66;
  }

  private sile(k: Drive, dt: number): void {
    const t = k.time;
    this.crouch += ((k.act === 1 ? 1 : 0) - this.crouch) * near(dt, 16);
    this.dash += ((k.act === 3 ? 1 : 0) - this.dash) * near(dt, k.act === 3 ? 40 : 12);
    this.ph += dt * (3 + 13 * this.run);
    const c = this.crouch;
    const d = this.dash;
    const move = this.run * (1 - c) * (1 - d);
    const shiver = c * Math.sin(t * 60) * (k.left < 0.35 ? 1.4 : 0.5);
    const hipY = -66 + Math.abs(Math.sin(this.ph)) * 6 * move + c * 24 + d * 12 + Math.sin(t * 3.4) * 1.5 * (1 - move) + this.jolt * 4;
    const hipX = -c * 8 + shiver;
    const lean = 0.08 + move * 0.3 + c * 0.42 + d * 0.95 - this.weave * 0.2 - this.jolt * 0.12;
    const cs = Math.cos(lean);
    const sn = Math.sin(lean);
    const at = (x: number, y: number): [number, number] => [hipX + x * cs - y * sn, hipY + x * sn + y * cs];
    this.set('body', hipX, hipY, lean, 1, 1 + d * 0.06);
    const [hx, hy] = at(3, -49);
    this.set('head', hx, hy, lean * 0.35 + Math.sin(t * 2.7) * 0.04);
    // legs: long scissoring strides on the toes
    const leg = (o: number): [number, number] => {
      const a = this.ph + o;
      const x = Math.cos(a) * 30 * move + (o ? 13 : -9) * (1 - move);
      const y = -Math.max(0, Math.sin(a)) * 20 * move;
      const cx = o ? 34 : -34;
      return [lerp(lerp(x, cx, c), o ? -48 : -62, d), lerp(lerp(y, 0, c), o ? -20 : -34, d)];
    };
    const [ax, ay] = leg(0);
    const [bx, by] = leg(Math.PI);
    this.limb('thigh0', 'shin0', hipX - 3, hipY, ax, ay - 1, 34, 36, -1);
    this.limb('thigh1', 'shin1', hipX + 4, hipY, bx, by - 2, 34, 36, -1);
    // the plait streams when she runs and drops when she stops
    const want = lerp(-1.25, -0.15, Math.max(move, d)) + Math.sin(t * (6 + move * 8)) * (0.12 + move * 0.1);
    this.hair += (want - this.hair) * near(dt, 9);
    this.set('hair', hx - 6 * cs + 18 * sn, hy - 6 * sn - 19 * cs, this.hair);
    // the needle: carried high, then laid dead along the coming dart
    const flat = Math.max(c, d);
    const idle = -0.95 + Math.sin(this.ph) * 0.1 * move + Math.sin(t * 2) * 0.05;
    const theta = lerp(lerp(idle, -1.35, this.weave), this.aim, flat);
    const gx = lerp(lerp(30, 22, this.weave), lerp(4 + Math.cos(this.aim) * 6, 46, d), flat) + shiver;
    const gy = lerp(lerp(-84, -122, this.weave), hipY - 24 + Math.sin(this.aim) * 16, flat);
    this.set('needle', gx, gy, theta);
    this.tipX = gx + Math.cos(theta) * 96;
    this.tipY = gy + Math.sin(theta) * 96;
    const [n0x, n0y] = at(-8, -40);
    const [f1x, f1y] = at(9, -41);
    this.limb('upper0', 'fore0', n0x, n0y, gx, gy, 24, 27, 1);
    // her free arm trails for balance, or steadies the needle's point
    const fx = lerp(-26 - Math.sin(this.ph) * 10 * move, gx + Math.cos(theta) * 30, c);
    const fy = lerp(hipY - 34 + Math.cos(this.ph) * 6 * move, gy + Math.sin(theta) * 30, c);
    this.limb('upper1', 'fore1', f1x, f1y, lerp(fx, 44, this.weave), lerp(fy, -132 + Math.sin(t * 7) * 5, this.weave), 24, 27, 1);
    this.crownX = hx + 2;
    this.crownY = hy - 48;
  }

  private murrin(k: Drive, dt: number): void {
    const t = k.time;
    const up = k.act === 1 || k.act === 4 ? 1 : 0;
    this.raise += (up - this.raise) * near(dt, 7);
    const r = this.raise;
    const lift = 9 + Math.sin(t * 1.7) * 4 + r * 9;
    const lean = -this.run * 0.09 + Math.sin(t * 1.1) * 0.035 - r * 0.07 - this.jolt * 0.08;
    const cs = Math.cos(lean);
    const sn = Math.sin(lean);
    const sy = 1 + Math.sin(t * 1.7 + 0.6) * 0.018 + r * 0.05 - this.jolt * 0.05;
    const at = (x: number, y: number): [number, number] => [x * cs - y * sy * sn, -lift + x * sn + y * sy * cs];
    this.p.body.tex = 'wyrd_m_body_' + 'abc'[Math.floor(t * 5) % 3];
    this.set('body', 0, -lift, lean, 1, sy);
    const [hx, hy] = at(21, -59);
    // her head follows late
    this.set('head', hx + Math.sin(t * 1.7 - 0.9) * 2, hy + Math.sin(t * 1.7 - 0.9) * 2.4 - r * 5, lean + Math.sin(t * 1.1 - 0.8) * 0.06 - r * 0.22);
    // the distaff in her far hand
    const gx = lerp(60, 56, r);
    const gy = lerp(-46, -74, r) - lift * 0.8;
    const dr = 0.16 + Math.sin(t * 1.3) * 0.05 + (k.act === 4 ? Math.sin(t * 9) * 0.07 : 0) + this.run * 0.05;
    this.set('distaff', gx, gy, dr);
    const [f1x, f1y] = at(26, -58);
    this.limb('upper1', 'fore1', f1x, f1y, gx, gy, 20, 26, 1);
    // the near hand spins, or plucks the air when she strings a thread
    const pl = t * 11;
    const nx = lerp(8 + Math.sin(t * 2.3) * 4, 34 + Math.cos(pl) * 13, r);
    const ny = lerp(-30, -96 + Math.sin(pl) * 11, r) - lift;
    const [n0x, n0y] = at(-14, -62);
    this.limb('upper0', 'fore0', n0x, n0y, nx, ny, 20, 27, -1);
    const drop = 12 + (0.5 + 0.5 * Math.sin(t * 1.9)) * 10;
    const px = nx + 6 + Math.sin(t * 2.6) * 2;
    this.set('spindle', px, ny + drop, Math.sin(t * 2.6) * 0.12, Math.cos(t * 16) * 0.35 + 0.75, 1);
    this.p.spindle.on = r < 0.6;
    this.tipX = gx + Math.sin(dr) * 90;
    this.tipY = gy - Math.cos(dr) * 90;
    const y = this.yarn;
    y[0] = gx + Math.sin(dr) * 58;
    y[1] = gy - Math.cos(dr) * 58;
    y[2] = nx + 6;
    y[3] = ny;
    y[4] = px;
    y[5] = ny + drop;
    this.crownX = hx - 16;
    this.crownY = hy - 54 - r * 5;
  }
}

export { clamp01, lerp, near };

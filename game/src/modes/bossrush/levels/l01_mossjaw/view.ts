/**
 * How the Lily Cistern and Mossjaw look and move.
 *
 * The toad is a puppet of a few sprites (body pose, throat sac, belly light,
 * shadow) plus a drawn tongue, so it can breathe, squash before a leap,
 * stretch in the air, splat on landing, swell its throat for a croak, flash
 * when hit, rise out of the water at the start and give up its lamp at the end.
 */
import { Container, Graphics, Sprite } from 'pixi.js';
import type { Sim } from '../../../../sim/sim';
import type { Enemy, Hazard, SimEvent } from '../../../../sim/types';
import type { Cull, ViewCtx } from '../../../types';
import type { LevelView, LevelViewDef } from '../../contract';
import { arcPath } from '../../arc';
import { arenaLayout, drawVignette, drawWaterTile, MP, mossjawSprites } from './art';
import { HZ, MJ, coneDepth, dryAt, mouth, padsFor, stateOf, type MossState } from './data';

const hex = (s: string): number => parseInt(s.slice(1), 16);
const C_DANGER = hex(MP.danger);
const C_HOT = hex(MP.dangerHot);
const C_LAMP = hex(MP.lamp1);
const C_LAMP2 = hex(MP.lamp2);
const C_WATER = hex(MP.water3);
const C_FOAM = 0xcfeee0;
const C_FIRE = hex(MP.fire);
const C_INK = hex(MP.bg);

/** The tongue starts out a breath before its line lands, so it is at full stretch on the very step that hurts. */
const LASH_LEAD = 0.09;
/** ... and stays stretched this long before it reels in. */
const LASH_HOLD = 0.13;
/** The first marks of each shape also show Wick the way out. */
const LESSONS = 2;

/** Toad sprite scale. */
const S = 1.12;
/** The sprite's feet sit this far below the simulation centre. */
const FEET = 30;

interface Ripple {
  x: number;
  y: number;
  t: number;
  max: number;
  r: number;
  a: number;
}

interface Blast {
  x: number;
  y: number;
  a: number;
  t: number;
}

/** The tongue's track, just after it struck: a wet streak the width of the mark. */
interface Streak {
  x: number;
  y: number;
  a: number;
  t: number;
}

interface Fly {
  bx: number;
  by: number;
  ph: number;
  s: Sprite;
}

const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

class MossView implements LevelView<MossState> {
  enemyArt = { mossjaw: { frames: ['mossjaw_sit'], fps: 1, bob: 0 } };
  private floor = new Graphics();
  private ripG = new Graphics();
  private blastG = new Graphics();
  private tongueG = new Graphics();
  private flat: Sprite[] = [];
  private upright: Sprite[] = [];
  private pads: Sprite[] = [];
  private padBase: number[] = [];
  private padKick = [0, 0, 0, 0, 0];
  private padGlow: Sprite;
  private waterGlow: Sprite;
  private shadow: Sprite;
  private body: Sprite;
  private sacS: Sprite;
  private bellyGlow: Sprite;
  private lamp: Sprite;
  private lampGlow: Sprite;
  private flies: Fly[] = [];
  private ripples: Ripple[] = [];
  private blasts: Blast[] = [];
  private streaks: Streak[] = [];
  /** Where Wick stands, for the arrows that teach the shapes. */
  private hx = 0;
  private hy = 0;
  /** Ids of the marks seen so far, by shape (line, circle, cone): the first few carry the lesson. */
  private taught: number[][] = [[], [], []];
  private drawn = false;
  private ripT = 0;
  private wadeT = 0;
  /** Defeat: seconds since the toad fell (-1 = not yet) and where. */
  private deadT = -1;
  private deadX = 0;
  private deadY = 0;
  private lampOut = false;

  constructor(private ctx: ViewCtx) {
    const L = ctx.layers;
    const at = ctx.atlas;
    const mk = (tex: string, parent: Container, add = false): Sprite => {
      const s = new Sprite(at.get(tex));
      s.anchor.copyFrom(at.get(tex).defaultAnchor ?? { x: 0.5, y: 0.5 });
      if (add) s.blendMode = 'add';
      parent.addChild(s);
      return s;
    };
    L.decals.addChild(this.floor);
    this.drawFloor();
    const pads = padsFor();
    for (const it of arenaLayout(MJ.arenaR, MJ.ringR, pads)) {
      const s = mk(it.tex, it.upright ? L.ents : L.decals);
      s.position.set(it.x, it.y);
      s.rotation = it.rot;
      s.scale.set(it.scale);
      if (it.upright) {
        s.zIndex = it.y;
        this.upright.push(s);
      } else this.flat.push(s);
      const k = it.tex.startsWith('mossjaw_pad') && it.scale > 0.6 ? pads.findIndex((p) => p.x === it.x && p.y === it.y) : -1;
      if (k >= 0) {
        this.pads[k] = s;
        this.padBase[k] = it.scale;
      }
    }
    L.groundFx.addChild(this.ripG);
    this.padGlow = mk('mossjaw_padglow', L.groundFx, true);
    this.padGlow.visible = false;
    this.waterGlow = mk('mossjaw_waterglow', L.groundFx, true);
    this.shadow = mk('mossjaw_shadow', L.groundFx);
    this.body = mk('mossjaw_sit', L.ents);
    this.sacS = mk('mossjaw_sac', L.ents);
    this.sacS.visible = false;
    L.ents.addChild(this.tongueG);
    this.bellyGlow = mk('glow', L.add, true);
    this.bellyGlow.tint = C_LAMP;
    this.lamp = mk('mossjaw_lamp', L.ents);
    this.lamp.visible = false;
    this.lampGlow = mk('glow', L.add, true);
    this.lampGlow.tint = C_LAMP;
    this.lampGlow.visible = false;
    L.add.addChild(this.blastG);
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2 + k * 0.7;
      const r = 120 + ((k * 97) % 380);
      const s = mk('mossjaw_firefly', L.add, true);
      this.flies.push({ bx: Math.cos(a) * r, by: Math.sin(a) * r, ph: k * 1.37, s });
    }
    this.hideToad();
  }

  /** The cistern's wall shadow and the dark floor beyond the rim. */
  private drawFloor(): void {
    const g = this.floor;
    g.clear();
    const R = MJ.arenaR;
    // beyond the wall: dark wet stone
    g.circle(0, 0, R + 420).stroke({ width: 760, color: 0x0b1712, alpha: 1 });
    // water darkens and deepens toward the wall
    for (let k = 0; k < 6; k++) g.circle(0, 0, R - 6 - k * 7).stroke({ width: 8, color: 0x041510, alpha: 0.16 });
    // the stone ring path casts a soft shadow on the water
    g.circle(0, 0, MJ.ringR + 34).stroke({ width: 10, color: 0x041510, alpha: 0.22 });
    g.circle(0, 0, MJ.ringR - 34).stroke({ width: 10, color: 0x041510, alpha: 0.18 });
    // light shafts from far above: a soft lighter pool in the middle
    g.circle(-40, -60, 220).fill({ color: 0x2f7a5c, alpha: 0.07 });
    g.circle(-30, -40, 130).fill({ color: 0x3c8f6a, alpha: 0.06 });
  }

  private hideToad(): void {
    this.body.visible = false;
    this.sacS.visible = false;
    this.shadow.visible = false;
    this.waterGlow.visible = false;
    this.bellyGlow.visible = false;
    this.tongueG.clear();
  }

  reset(_sim: Sim): void {
    this.ripples.length = 0;
    this.blasts.length = 0;
    this.streaks.length = 0;
    this.taught = [[], [], []];
    this.deadT = -1;
    this.lampOut = false;
    this.lamp.visible = false;
    this.lampGlow.visible = false;
    this.hideToad();
  }

  private ripple(x: number, y: number, r: number, max = 1.1, a = 0.5): void {
    if (this.ripples.length < 60) this.ripples.push({ x, y, t: 0, max, r, a });
  }

  private splash(x: number, y: number, n: number, speed: number, low: boolean): void {
    if (low) n = Math.ceil(n / 3);
    const fx = this.ctx.fx;
    const tex = this.ctx.atlas.get('mossjaw_drop');
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.6);
      fx.part(tex, x + Math.cos(a) * 20, y + Math.sin(a) * 10, Math.cos(a) * sp, Math.sin(a) * sp * 0.5 - speed * 0.9, 0.5 + Math.random() * 0.35, 0xffffff, 1.1, 0.5, 1.2, 900, false, false);
    }
  }

  update(sim: Sim, a: MossState, dt: number, _cull: Cull, low: boolean, time: number): void {
    const h = sim.hero;
    this.hx = h.x;
    this.hy = h.y;
    // ambient ripples, and Wick's own wake while he wades
    this.ripT -= dt;
    if (this.ripT <= 0) {
      this.ripT = low ? 0.7 : 0.32;
      const ang = Math.random() * Math.PI * 2;
      const rr = Math.sqrt(Math.random()) * (MJ.arenaR - 40);
      const x = Math.cos(ang) * rr;
      const y = Math.sin(ang) * rr;
      if (!dryAt(a, x, y)) this.ripple(x, y, 26 + Math.random() * 20, 1.6, 0.22);
    }
    if (h.moving && !dryAt(a, h.x, h.y)) {
      this.wadeT -= dt;
      if (this.wadeT <= 0) {
        this.wadeT = 0.22;
        this.ripple(h.x, h.y + 4, 20, 0.7, 0.45);
      }
    }
    // the glowing pad: where it will land
    if (a.target >= 0 && a.downT < 0) {
      const p = a.pads[a.target];
      this.padGlow.visible = true;
      this.padGlow.position.set(p.x, p.y);
      const pulse = 0.5 + 0.5 * Math.sin(time * 14);
      this.padGlow.alpha = 0.55 + 0.4 * pulse;
      this.padGlow.scale.set(0.96 + 0.05 * pulse);
      if (!low && Math.random() < dt * 22) {
        const ang = Math.random() * Math.PI * 2;
        this.ctx.fx.part(this.ctx.atlas.get('spark'), p.x + Math.cos(ang) * 60, p.y + Math.sin(ang) * 60, 0, -60 - Math.random() * 50, 0.6, C_HOT, 1, 0.2, 1, 0, true);
      }
    } else this.padGlow.visible = false;
    // pads bob; a landing pushes one under for a moment
    for (let k = 0; k < this.pads.length; k++) {
      const s = this.pads[k];
      if (!s) continue;
      this.padKick[k] = Math.max(0, this.padKick[k] - dt * 1.6);
      const kick = this.padKick[k];
      s.scale.set(this.padBase[k] * (1 + Math.sin(time * 1.3 + k * 1.7) * 0.012 - kick * 0.07 * Math.cos(kick * 14)));
      s.rotation = k * 1.3 + Math.sin(time * 0.4 + k) * 0.03;
    }
    // reeds sway
    for (let i = 0; i < this.upright.length; i++) this.upright[i].skew.x = Math.sin(time * 1.1 + i * 0.9) * 0.05;
    // fireflies drift and blink
    for (const f of this.flies) {
      const x = f.bx + Math.sin(time * 0.31 + f.ph) * 70 + Math.sin(time * 0.9 + f.ph * 2) * 12;
      const y = f.by + Math.cos(time * 0.23 + f.ph * 1.7) * 46 - 30;
      f.s.position.set(x, y);
      f.s.alpha = 0.15 + 0.85 * Math.max(0, Math.sin(time * 1.6 + f.ph * 3));
      f.s.scale.set(0.8 + 0.3 * Math.sin(time * 5 + f.ph));
      f.s.tint = C_FIRE;
    }
    this.drawRipples(dt);
    this.drawBlasts(dt);
    this.defeat(a, dt, time, low);
  }

  private drawRipples(dt: number): void {
    const g = this.ripG;
    g.clear();
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.t += dt;
      const u = r.t / r.max;
      if (u >= 1) {
        this.ripples.splice(i, 1);
        continue;
      }
      const rr = r.r * (0.25 + u * 1.1);
      g.ellipse(r.x, r.y, rr, rr * 0.62).stroke({ width: 2, color: C_FOAM, alpha: r.a * (1 - u) });
      if (rr > 18) g.ellipse(r.x, r.y, rr * 0.62, rr * 0.38).stroke({ width: 1.5, color: C_WATER, alpha: r.a * 0.8 * (1 - u) });
    }
  }

  private drawBlasts(dt: number): void {
    const g = this.blastG;
    g.clear();
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i];
      b.t += dt;
      const u = b.t / 0.5;
      if (u >= 1) {
        this.blasts.splice(i, 1);
        continue;
      }
      // the croak: the whole cone rings for an instant, then rings of sound rolling out through the cone
      if (u < 0.4) {
        g.moveTo(b.x, b.y);
        g.lineTo(b.x + Math.cos(b.a - MJ.croakHalf) * MJ.croakLen, b.y + Math.sin(b.a - MJ.croakHalf) * MJ.croakLen);
        g.arc(b.x, b.y, MJ.croakLen, b.a - MJ.croakHalf, b.a + MJ.croakHalf);
        g.lineTo(b.x, b.y);
        g.fill({ color: C_LAMP, alpha: 0.22 * (1 - u / 0.4) });
      }
      for (let k = 0; k < 3; k++) {
        const rr = MJ.croakLen * Math.min(1, u * 1.3 + k * 0.12);
        if (rr <= 10) continue;
        g.moveTo(b.x + Math.cos(b.a - MJ.croakHalf) * rr, b.y + Math.sin(b.a - MJ.croakHalf) * rr);
        g.arc(b.x, b.y, rr, b.a - MJ.croakHalf, b.a + MJ.croakHalf);
        g.stroke({ width: 9 - k * 2.5, color: k === 0 ? C_LAMP2 : C_LAMP, alpha: (1 - u) * (0.75 - k * 0.2) });
      }
    }
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.t += dt;
      const u = s.t / 0.32;
      if (u >= 1) {
        this.streaks.splice(i, 1);
        continue;
      }
      const ex = s.x + Math.cos(s.a) * MJ.tongueLen;
      const ey = s.y + Math.sin(s.a) * MJ.tongueLen;
      g.moveTo(s.x, s.y).lineTo(ex, ey).stroke({ width: MJ.tongueHalf * 2 * (1 - u * 0.7), color: C_DANGER, alpha: 0.4 * (1 - u) });
      g.moveTo(s.x, s.y).lineTo(ex, ey).stroke({ width: MJ.tongueHalf * (1 - u), color: C_HOT, alpha: 0.35 * (1 - u) });
    }
  }

  /** The lamp floats free of the fallen toad and goes out; the body sinks. */
  private defeat(a: MossState, dt: number, time: number, low: boolean): void {
    if (this.deadT < 0) {
      if (a.downT < 0) return;
      this.deadT = 0;
      this.deadX = a.downX;
      this.deadY = a.downY;
    }
    this.deadT += dt;
    const t = this.deadT;
    const at = this.ctx.atlas;
    const x = this.deadX;
    const y = this.deadY;
    this.tongueG.clear();
    this.sacS.visible = false;
    this.padGlow.visible = false;
    // the body
    const sink = ease((t - 0.9) / 2.0);
    this.body.visible = sink < 1;
    this.body.texture = at.get(t < 0.12 ? 'mossjaw_dead_f' : 'mossjaw_dead');
    this.body.position.set(x, y + FEET + sink * 26);
    this.body.scale.set(S * (1 + 0.15 * Math.exp(-t * 6) * Math.cos(t * 30)), S * (1 - sink * 0.5));
    this.body.alpha = 1 - sink;
    this.body.zIndex = y + FEET;
    this.shadow.visible = sink < 1;
    this.shadow.position.set(x, y + FEET - 2);
    this.shadow.alpha = 1 - sink;
    if (!low && t > 0.9 && t < 2.9 && Math.random() < dt * 6) this.ripple(x + (Math.random() - 0.5) * 80, y + FEET + (Math.random() - 0.5) * 30, 40, 1.2, 0.5);
    // the lamp
    const rise = ease(t / 1.7);
    const lx = x + Math.sin(t * 2.2) * 8 * rise;
    const ly = y + FEET - 30 * S - rise * 120;
    const out = t > 2.15;
    if (out && !this.lampOut) {
      this.lampOut = true;
      const fx = this.ctx.fx;
      for (let i = 0; i < 10; i++) fx.part(at.get('dot'), lx, ly - 10, (Math.random() - 0.5) * 30, -30 - Math.random() * 40, 1.4, 0x8a8f86, 1.6, 3.5, 1.2, -10, false, false);
      fx.ring(lx, ly, 70, C_LAMP, 0.5);
    }
    const fade = out ? 1 - ease((t - 2.4) / 0.9) : Math.min(1, t * 3);
    this.lamp.visible = fade > 0;
    this.lamp.texture = at.get(out ? 'mossjaw_lamp_out' : 'mossjaw_lamp');
    this.lamp.position.set(lx, ly);
    this.lamp.zIndex = y + FEET + 200;
    this.lamp.alpha = fade;
    this.lamp.scale.set(1 + 0.05 * Math.sin(time * 3));
    // the light gutters, then dies
    const gutter = t > 1.6 && !out ? 0.5 + 0.5 * Math.sin(t * 47) * Math.sin(t * 13) : 1;
    this.lampGlow.visible = !out;
    this.lampGlow.position.set(lx, ly);
    this.lampGlow.scale.set((3.2 + Math.sin(time * 9) * 0.2) * (out ? 0 : 1));
    this.lampGlow.alpha = 0.75 * gutter * Math.min(1, t * 3);
    this.waterGlow.visible = !out;
    this.waterGlow.position.set(lx, y + FEET);
    this.waterGlow.alpha = 0.45 * gutter;
    this.bellyGlow.visible = false;
  }

  drawSpecial(e: Enemy, sim: Sim, a: MossState, dt: number, time: number): boolean {
    if (e.kind !== 'mossjaw') return false;
    if (this.deadT >= 0) return true;
    this.drawn = true;
    const at = this.ctx.atlas;
    const back = Math.sin(a.face) < -0.55 && a.act !== 'intro';
    const flip = Math.cos(a.face) < -0.2 ? -1 : 1;
    let frame = back ? 'mossjaw_back' : 'mossjaw_sit';
    let sx = 1;
    let sy = 1 + Math.sin(time * 2.4) * 0.03; // breathing
    let lift = 0;
    let rise = 1;
    let sac = 0.22 + Math.sin(time * 9) * 0.04; // the throat flutters even at rest
    let lampK = 1;
    const t = a.actT;
    switch (a.act) {
      case 'intro': {
        // it surfaces: a glow under the water, bubbles, then the toad rises
        rise = ease((t - 0.8) / 1.3);
        if (t < 0.8 && Math.random() < dt * 14) this.ripple(e.x + (Math.random() - 0.5) * 50, e.y + FEET + (Math.random() - 0.5) * 20, 24, 0.8, 0.6);
        if (t > 0.8 && t < 0.8 + dt * 1.5) {
          this.ripple(e.x, e.y + FEET, 110, 1.2, 0.8);
          this.splash(e.x, e.y + FEET - 20, 26, 260, false);
        }
        if (t > 2.3) {
          frame = 'mossjaw_open';
          sac = 0.4 + 0.9 * ease((t - 2.3) / 0.5) * (1 - ease((t - 2.95) / 0.2));
        } else sac = 0;
        lampK = 0.5 + rise;
        sy *= 0.3 + 0.7 * rise;
        break;
      }
      case 'tongue': {
        const u = t / MJ.tongueWarn;
        if (u < 0.55) {
          // gathering: the head draws back, the belly brightens
          sy *= 1 - 0.06 * ease(u / 0.55);
          sx *= 1 + 0.04 * ease(u / 0.55);
          sac = 0.22 + 0.25 * ease(u / 0.55);
        } else if (!back) frame = 'mossjaw_open';
        if (a.tongue > 0) {
          sx *= 1.04;
          sy *= 0.96;
        }
        break;
      }
      case 'hop': {
        if (t < MJ.flopCrouch) {
          const u = ease(t / MJ.flopCrouch);
          frame = 'mossjaw_crouch';
          sy *= 1 - 0.16 * u;
          sx *= 1 + 0.12 * u;
          lampK = 1.2;
        } else if (t < MJ.flopWarn) {
          const u = (t - MJ.flopCrouch) / (MJ.flopWarn - MJ.flopCrouch);
          frame = back ? 'mossjaw_backair' : 'mossjaw_air';
          lift = Math.sin(Math.PI * u) * 150;
          // stretched on the way up, round at the top, stretched again coming down
          const st = Math.abs(Math.cos(Math.PI * u));
          sy *= 1 + 0.16 * st;
          sx *= 1 - 0.1 * st;
          sac = 0;
        } else {
          frame = 'mossjaw_flat';
          const l = t - MJ.flopWarn;
          if (l < 0.5) {
            const w = Math.exp(-l * 7) * Math.cos(l * 26);
            sx *= 1 + 0.24 * w;
            sy *= 1 - 0.3 * w;
          }
          sac = 0;
          lampK = 1.6 + 0.3 * Math.sin(time * 8);
          // a dazed toad: stars over its head
          if (Math.random() < dt * 5) {
            const ang = Math.random() * Math.PI * 2;
            this.ctx.fx.part(at.get('star'), e.x + Math.cos(ang) * 30, e.y + FEET - 95, Math.cos(ang) * 30, -20, 0.6, C_LAMP2, 0.8, 0.2, 1, 0, false, true, 3);
          }
        }
        break;
      }
      case 'croak': {
        const u = t / MJ.croakWarn;
        if (u < 1) {
          sac = 0.3 + 1.05 * ease(u);
          sac *= 1 + Math.sin(time * 30) * 0.03 * u;
          sy *= 1 + 0.05 * u;
        } else {
          const l = t - MJ.croakWarn;
          frame = back ? 'mossjaw_back' : 'mossjaw_open';
          sac = Math.max(0, 1.35 * (1 - l / 0.15));
          const w = Math.exp(-l * 8) * Math.cos(l * 30);
          sx *= 1 + 0.12 * w;
          sy *= 1 - 0.1 * w;
        }
        break;
      }
      default:
        if (!back && time % 3.7 < 0.13) frame = 'mossjaw_blink';
    }
    if (a.stuckT > 0 && a.act !== 'hop') frame = 'mossjaw_flat';
    const fx = e.x;
    const fy = e.y + FEET;
    const flash = e.flash > 0 && at.has(frame + '_f');
    this.body.visible = true;
    this.body.texture = at.get(flash ? frame + '_f' : frame);
    this.body.position.set(fx, fy - lift);
    this.body.scale.set(S * sx * flip, S * sy);
    this.body.alpha = a.act === 'intro' ? Math.min(1, 0.25 + rise) : 1;
    this.body.zIndex = fy;
    this.body.tint = e.freezeT > 0 ? 0x9fd8ff : e.burnT > 0 ? 0xffd2b0 : 0xffffff;
    // shadow on the water (shrinks as it rises)
    this.shadow.visible = true;
    const sh = 1 - Math.min(0.6, lift / 260);
    this.shadow.position.set(fx, fy - 2);
    this.shadow.scale.set(sh * 1.05, sh);
    this.shadow.alpha = (a.act === 'intro' ? rise : 1) * (0.5 + 0.5 * sh);
    // the throat sac sits under the chin, in front of the body
    const chinY = fy - lift - 34 * S * sy;
    this.sacS.visible = sac > 0.05 && !back;
    this.sacS.position.set(fx, chinY + 8 * sac);
    this.sacS.scale.set(sac * 1.0, sac * 0.92);
    this.sacS.zIndex = fy + 1;
    // the lamp's light: on the belly and on the water under it
    const bellyY = fy - lift - 26 * S * sy;
    this.bellyGlow.visible = !back;
    this.bellyGlow.position.set(fx, bellyY);
    this.bellyGlow.scale.set(2.2 + 0.2 * Math.sin(time * 3.1) + 0.4 * (lampK - 1));
    this.bellyGlow.alpha = Math.min(0.9, 0.32 * lampK * (a.act === 'intro' ? Math.min(1, t) : 1));
    this.waterGlow.visible = true;
    this.waterGlow.position.set(fx, fy + 6);
    this.waterGlow.alpha = Math.min(0.85, (0.3 + 0.06 * Math.sin(time * 2.3)) * lampK) * (1 - Math.min(1, lift / 200));
    this.waterGlow.scale.set(1 + 0.25 * (lampK - 1));
    this.drawTongue(e, a, fx, fy - lift - 38 * S * sy, back ? fy - 1 : fy + 2, time);
    return true;
  }

  /** How far out the tongue is: 0..1 (full stretch exactly as its line lands). */
  private lash(a: MossState): number {
    if (a.act !== 'tongue') return 0;
    const t = a.actT - MJ.tongueWarn;
    if (t < -LASH_LEAD) return 0;
    if (t < 0) return (t + LASH_LEAD) / LASH_LEAD;
    if (t < LASH_HOLD) return 1;
    return 1 - ease((t - LASH_HOLD) / (MJ.tongueOut - LASH_HOLD));
  }

  /** From the mouth down onto the middle of the marked line, then along it to its very end. */
  private drawTongue(e: Enemy, a: MossState, mx: number, my: number, z: number, time: number): void {
    const g = this.tongueG;
    g.clear();
    const out = this.lash(a);
    if (out <= 0.02) return;
    const ux = Math.cos(a.aim);
    const uy = Math.sin(a.aim);
    const [lx, ly] = mouth(e.x, e.y, a.aim);
    const reel = a.actT > MJ.tongueWarn + LASH_HOLD ? 1 - out : 0;
    const N = 14;
    const L: number[] = [];
    const R: number[] = [];
    const mid: number[] = [];
    let tx = mx;
    let ty = my;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const d = MJ.tongueLen * out * u;
      // leaves the mouth, joins the line within its first 70 px
      const j = ease(d / 70);
      // slack ripples down it as it reels in
      const w = Math.sin(u * 11 - time * 34) * 9 * reel * u;
      const x = mx + (lx - mx) * j + ux * d - uy * w;
      const y = my + (ly - my) * j + uy * d + ux * w;
      const half = 10 - 3.5 * Math.sin(Math.PI * Math.min(1, u * 1.05));
      L.push(x - uy * half, y + ux * half);
      R.push(x + uy * half, y - ux * half);
      mid.push(x - uy * 2.5, y + ux * 2.5);
      tx = x;
      ty = y;
    }
    const poly = L.slice();
    for (let i = N; i >= 0; i--) poly.push(R[i * 2], R[i * 2 + 1]);
    // the sticky pad at its end splats wide while it is at full stretch
    const splat = out >= 1 ? 1.3 : 1;
    const ang = a.aim;
    const pad = (k: number): number[] => {
      const p: number[] = [];
      for (let i = 0; i < 14; i++) {
        const th = (i / 14) * Math.PI * 2;
        const px = Math.cos(th) * 13 * k * (2 - splat);
        const py = Math.sin(th) * 15 * k * splat;
        p.push(tx + px * Math.cos(ang) - py * Math.sin(ang), ty + px * Math.sin(ang) + py * Math.cos(ang));
      }
      return p;
    };
    const ink = hex(MP.out);
    const flesh = hex(MP.tongue);
    g.poly(poly).stroke({ width: 5, color: ink, join: 'round' });
    g.poly(pad(1)).stroke({ width: 5, color: ink, join: 'round' });
    g.poly(poly).fill({ color: flesh });
    g.poly(pad(1)).fill({ color: flesh });
    g.moveTo(mid[0], mid[1]);
    for (let i = 1; i <= N; i++) g.lineTo(mid[i * 2], mid[i * 2 + 1]);
    g.stroke({ width: 3, color: hex(MP.tongueHi), alpha: 0.9, cap: 'round' });
    g.poly(pad(0.55)).fill({ color: hex(MP.tongueHi), alpha: 0.75 });
    g.circle(tx - 4, ty - 5, 3).fill({ color: 0xffffff, alpha: 0.8 });
    g.zIndex = z;
  }

  endSpecial(): void {
    if (!this.drawn && this.deadT < 0) this.hideToad();
    this.drawn = false;
  }

  /**
   * The three shapes of the lesson, all drawn the same way: the whole shape is
   * outlined at once, a brighter fill grows through it, and when the fill
   * reaches the edge it lands.
   */
  drawHazard(g: Graphics, z: Hazard, p: number, time: number): boolean {
    const late = p > 0.7;
    const pulse = 0.75 + Math.sin(time * 16) * 0.25;
    const kind = z.kind === HZ.tongue ? 0 : z.kind === HZ.flop ? 1 : z.kind === HZ.croak ? 2 : -1;
    if (kind < 0) return false;
    const a = Math.atan2(z.y2 - z.y, z.x2 - z.x);
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const shape = (f: number): void => {
      if (kind === 0) {
        const nx = -uy * z.r;
        const ny = ux * z.r;
        const ex = z.x + (z.x2 - z.x) * f;
        const ey = z.y + (z.y2 - z.y) * f;
        g.poly([z.x + nx, z.y + ny, ex + nx, ey + ny, ex - nx, ey - ny, z.x - nx, z.y - ny]);
      } else if (kind === 1) g.circle(z.x, z.y, Math.max(1, z.r * f));
      else {
        const r = Math.max(2, MJ.croakLen * f);
        g.moveTo(z.x, z.y);
        g.lineTo(z.x + Math.cos(a - MJ.croakHalf) * r, z.y + Math.sin(a - MJ.croakHalf) * r);
        g.arc(z.x, z.y, r, a - MJ.croakHalf, a + MJ.croakHalf);
        g.lineTo(z.x, z.y);
      }
    };
    shape(1);
    g.fill({ color: C_DANGER, alpha: 0.16 });
    shape(p);
    g.fill({ color: C_DANGER, alpha: 0.2 + (late ? 0.1 * pulse : 0) });
    // the growing edge
    if (kind === 0) {
      const ex = z.x + (z.x2 - z.x) * p;
      const ey = z.y + (z.y2 - z.y) * p;
      g.moveTo(ex - uy * z.r, ey + ux * z.r).lineTo(ex + uy * z.r, ey - ux * z.r);
    } else if (kind === 1) g.circle(z.x, z.y, Math.max(1, z.r * p));
    else arcPath(g, z.x, z.y, Math.max(2, MJ.croakLen * p), a - MJ.croakHalf, a + MJ.croakHalf);
    g.stroke({ width: 2.5, color: C_HOT, alpha: 0.65 });
    if (kind === 0) {
      // arrows running the way the tongue will go
      const len = MJ.tongueLen;
      for (let d = 30 + ((time * 140) % 46); d < len - 10; d += 46) {
        const cx = z.x + ux * d;
        const cy = z.y + uy * d;
        g.moveTo(cx - ux * 8 - uy * 12, cy - uy * 8 + ux * 12)
          .lineTo(cx + ux * 5, cy + uy * 5)
          .lineTo(cx - ux * 8 + uy * 12, cy - uy * 8 - ux * 12);
      }
      g.stroke({ width: 3, color: C_HOT, alpha: 0.6 });
    } else if (kind === 1) {
      // the toad's own shadow, growing where it will come down
      const k = 0.25 + 0.75 * p;
      g.ellipse(z.x, z.y + 6, 58 * k, 30 * k).fill({ color: C_INK, alpha: 0.2 + 0.35 * p });
    } else {
      // sound rolling outward: this one is a croak
      for (let k = 0; k < 3; k++) {
        const rr = ((time * 170 + k * 90) % (MJ.croakLen - 40)) + 40;
        arcPath(g, z.x, z.y, rr, a - MJ.croakHalf * 0.85, a + MJ.croakHalf * 0.85);
        g.stroke({ width: 3, color: C_HOT, alpha: 0.7 * (1 - rr / MJ.croakLen) * (0.4 + p) });
      }
    }
    // the outline, on a dark seam so it holds over water, pads and stone alike
    shape(1);
    g.stroke({ width: late ? 7 : 6, color: C_INK, alpha: 0.55, join: 'round' });
    shape(1);
    g.stroke({ width: late ? 4 : 3, color: late ? C_HOT : C_DANGER, alpha: 0.8 + 0.2 * pulse, join: 'round' });
    this.teach(g, z, kind, a, time);
    return true;
  }

  /** While Wick stands in one of the first marks of a shape, arrows at his feet run the shortest way out. */
  private teach(g: Graphics, z: Hazard, kind: number, a: number, time: number): void {
    const seen = this.taught[kind];
    if (!seen.includes(z.id)) seen.push(z.id);
    if (seen.indexOf(z.id) >= LESSONS) return;
    const dx = this.hx - z.x;
    const dy = this.hy - z.y;
    const d = Math.hypot(dx, dy) || 1;
    let ox = dx / d;
    let oy = dy / d;
    if (kind === 1) {
      if (d > z.r + 8) return;
    } else {
      // out of a line or a cone: sideways, to the nearer side
      const side = -Math.sin(a) * dx + Math.cos(a) * dy >= 0 ? 1 : -1;
      if (kind === 0) {
        const along = Math.cos(a) * dx + Math.sin(a) * dy;
        if (along > MJ.tongueLen + 20 || Math.abs(-Math.sin(a) * dx + Math.cos(a) * dy) > z.r + 8) return;
        ox = -Math.sin(a) * side;
        oy = Math.cos(a) * side;
      } else {
        if (coneDepth(z.x, z.y, a, this.hx, this.hy) < -8) return;
        const edge = a + (MJ.croakHalf + Math.PI / 2) * side;
        ox = Math.cos(edge);
        oy = Math.sin(edge);
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let k = 0; k < 3; k++) {
        const u = (time * 1.7 + k / 3) % 1;
        const r = 22 + u * 40;
        const x = this.hx + ox * r;
        const y = this.hy + oy * r;
        const w = 11;
        g.moveTo(x - ox * 8 - oy * w, y - oy * 8 + ox * w)
          .lineTo(x + ox * 5, y + oy * 5)
          .lineTo(x - ox * 8 + oy * w, y - oy * 8 - ox * w)
          .stroke({ width: pass ? 4.5 : 9, color: pass ? 0xffffff : C_INK, alpha: Math.sin(Math.PI * u) * (pass ? 1 : 0.7), cap: 'round', join: 'round' });
      }
    }
  }

  event(ev: SimEvent, sim: Sim, low: boolean, calm: boolean): boolean {
    const R = this.ctx.renderer;
    if (ev.t === 'm' && ev.s === 'mossjaw') {
      const a = stateOf(sim);
      switch (ev.k) {
        case 'leap':
          this.ripple(ev.x, ev.y + FEET, 70, 0.9, 0.7);
          this.splash(ev.x, ev.y + FEET - 10, 14, 200, low);
          return true;
        case 'land': {
          this.ripple(ev.x, ev.y + FEET, 90, 1.0, 0.9);
          this.ripple(ev.x, ev.y + FEET, 150, 1.4, 0.6);
          this.splash(ev.x, ev.y + FEET - 10, 30, 320, low);
          const k = a ? a.pads.findIndex((p) => Math.hypot(p.x - ev.x, p.y - ev.y) < 2) : -1;
          if (k >= 0) this.padKick[k] = 1;
          R.shake(6, 0.3);
          return true;
        }
        case 'croak':
          this.blasts.push({ x: ev.x, y: ev.y, a: ev.a, t: 0 });
          R.shake(4, 0.25);
          if (!calm) this.ctx.fx.screenFlash(0.12, C_LAMP, ev.x, ev.y);
          return true;
        default:
          return true;
      }
    }
    if (ev.t === 'hazardHit' && (ev.kind === HZ.croak || ev.kind === HZ.flop)) return true;
    if (ev.t === 'hazardHit' && ev.kind === HZ.tongue) {
      // the lash: a streak down the line, spray along it and a slap of water at its end
      this.streaks.push({ x: ev.x, y: ev.y, a: Math.atan2(ev.y2 - ev.y, ev.x2 - ev.x), t: 0 });
      this.ripple(ev.x2, ev.y2, 46, 0.7, 0.8);
      this.ripple(ev.x2, ev.y2, 24, 0.5, 0.7);
      this.splash(ev.x2, ev.y2, 12, 170, low);
      if (!low) for (let k = 1; k < 5; k++) this.ripple(ev.x + ((ev.x2 - ev.x) * k) / 5, ev.y + ((ev.y2 - ev.y) * k) / 5, 22, 0.5, 0.45);
      R.shake(3, 0.12);
      return true;
    }
    if (ev.t === 'death' && ev.kind === 'mossjaw') return true;
    return false;
  }

  destroy(): void {
    for (const s of [...this.flat, ...this.upright]) s.destroy();
    for (const f of this.flies) f.s.destroy();
    for (const o of [this.floor, this.ripG, this.blastG, this.tongueG, this.padGlow, this.waterGlow, this.shadow, this.body, this.sacS, this.bellyGlow, this.lamp, this.lampGlow]) o.destroy();
    this.flat.length = this.upright.length = this.flies.length = this.pads.length = 0;
  }
}

export const VIEW: LevelViewDef<MossState> = {
  background: hex(MP.bg),
  sprites: mossjawSprites,
  groundTile: () => drawWaterTile(512),
  vignette: () => drawVignette(256),
  danger: { fill: C_DANGER, hot: C_HOT },
  heroLight: { tint: hex(MP.lamp1), scale: 2.0, alpha: 0.26 },
  create: (ctx) => new MossView(ctx),
};

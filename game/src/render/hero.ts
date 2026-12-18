import { Container, Sprite } from 'pixi.js';
import type { Atlas } from '../art/atlas';
import type { Hero } from '../sim/types';

/** The Wickwarden: a cut-out puppet animated from the simulation state. */
export class HeroView {
  root = new Container();
  private flip = new Container();
  private shadow: Sprite;
  private bootL: Sprite;
  private bootR: Sprite;
  private scarf: Sprite;
  private cloak: Sprite;
  private staff: Container;
  private lantern: Sprite;
  private head: Sprite;
  private walk = 0;
  private idle = 0;
  private faceLerp = 1;
  private lanternSwing = 0;
  private lanternVel = 0;
  private cheer = 0;
  private fall = 0;
  private hurt = 0;
  /** World position of the lantern, for the light and for cast effects. */
  lanternX = 0;
  lanternY = 0;

  constructor(atlas: Atlas) {
    const sp = (n: string) => new Sprite(atlas.get(n));
    this.shadow = sp('shadow');
    this.shadow.scale.set(1.15);
    this.bootL = sp('hero_boot');
    this.bootR = sp('hero_boot');
    this.scarf = sp('hero_scarf');
    this.cloak = sp('hero_cloak');
    this.head = sp('hero_head');
    this.staff = new Container();
    const pole = sp('hero_staff');
    this.lantern = sp('hero_lantern');
    this.lantern.position.set(13, -38.5);
    this.staff.addChild(pole, this.lantern);
    this.root.addChild(this.shadow, this.flip);
    this.flip.addChild(this.bootL, this.bootR, this.scarf, this.cloak, this.head, this.staff);
  }

  levelUp(): void {
    this.cheer = 0.9;
  }

  reset(): void {
    this.fall = 0;
    this.cheer = 0;
    this.hurt = 0;
    this.root.alpha = 1;
  }

  update(h: Hero, dt: number, defeated: boolean): void {
    this.root.position.set(h.x, h.y);
    const speed = Math.hypot(h.vx, h.vy);
    const moving = h.moving && !defeated;
    this.idle += dt;
    if (moving) this.walk += dt * (6 + speed * 0.035);
    else this.walk += (Math.round(this.walk / Math.PI) * Math.PI - this.walk) * Math.min(1, dt * 12);
    const sw = Math.sin(this.walk);
    const cw = Math.cos(this.walk);
    const amp = moving ? 1 : 0;

    // smooth turn-around instead of an instant mirror
    this.faceLerp += (h.face - this.faceLerp) * Math.min(1, dt * 18);
    const fx = this.faceLerp >= 0 ? Math.max(0.25, this.faceLerp) : Math.min(-0.25, this.faceLerp);
    this.flip.scale.x = fx;

    const breathe = Math.sin(this.idle * 2.2) * 0.6;
    const bob = moving ? -Math.abs(sw) * 2.2 : breathe * 0.5;
    if (this.cheer > 0) this.cheer -= dt;
    const jump = this.cheer > 0 ? Math.sin((1 - this.cheer / 0.9) * Math.PI) * 14 : 0;

    this.bootL.position.set(-5 + sw * 4 * amp, -Math.max(0, cw) * 3.5 * amp - jump);
    this.bootR.position.set(5 - sw * 4 * amp, -Math.max(0, -cw) * 3.5 * amp - jump);
    this.bootL.rotation = sw * 0.25 * amp;
    this.bootR.rotation = -sw * 0.25 * amp;

    this.cloak.position.set(0, -5 + bob * 0.6 - jump);
    this.cloak.rotation = sw * 0.05 * amp;
    this.cloak.scale.set(1 + breathe * 0.012, 1 - breathe * 0.012 + (jump > 0 ? 0.06 : 0));

    this.head.position.set(0.5, -27 + bob - jump * 1.08);
    this.head.rotation = (moving ? 0.07 : 0) + sw * 0.035 * amp + (this.cheer > 0 ? -0.18 : 0);

    // scarf streams behind
    this.scarf.position.set(-5, -29 + bob - jump);
    const trail = moving ? 0.25 + Math.sin(this.idle * 11) * 0.22 : 1.05 + Math.sin(this.idle * 2) * 0.12;
    this.scarf.scale.x = -1;
    this.scarf.rotation = -trail;

    // staff: raised on casts and on level-up
    const cast = Math.max(0, h.castT) / 0.3;
    const raise = Math.min(1, cast) * 5 + (this.cheer > 0 ? 9 : 0);
    this.staff.position.set(10.5, -15 + bob * 0.8 - raise - jump);
    this.staff.rotation = 0.1 + sw * 0.06 * amp - Math.min(1, cast) * 0.22 - (this.cheer > 0 ? 0.3 : 0);

    // lantern swings on a damped spring driven by movement
    const target = -h.vx * h.face * 0.0035 - this.staff.rotation;
    this.lanternVel += (target - this.lanternSwing) * 60 * dt;
    this.lanternVel *= Math.max(0, 1 - 5 * dt);
    this.lanternSwing += this.lanternVel * dt;
    this.lantern.rotation = this.lanternSwing + Math.sin(this.idle * 2.6) * 0.06;

    // hurt squash and blink
    if (h.hurtT > 0) this.hurt = 1;
    else this.hurt = Math.max(0, this.hurt - dt * 6);
    const tint = h.hurtT > 0 ? 0xff8a9a : 0xffffff;
    this.cloak.tint = tint;
    this.head.tint = tint;
    this.root.alpha = h.iframes > 0 && Math.floor(this.idle * 20) % 2 === 0 && !defeated ? 0.55 : 1;

    // defeat: the warden crumples and the hat slides off
    if (defeated) {
      this.fall = Math.min(1, this.fall + dt * 1.6);
      const f = this.fall * this.fall;
      this.flip.rotation = f * 1.35 * (h.face >= 0 ? -1 : 1);
      this.flip.position.y = f * 3;
      this.head.position.x += f * -9;
      this.head.position.y += f * 6;
      this.head.rotation -= f * 0.9;
      this.staff.rotation += f * 1.2;
    } else {
      this.flip.rotation = 0;
      this.flip.position.y = 0;
    }
    this.flip.scale.y = 1 - this.hurt * 0.08;

    // lantern world position (approximate; good enough for light + effects)
    const sx = this.staff.position.x + 13;
    const sy = this.staff.position.y - 30;
    this.lanternX = h.x + sx * fx;
    this.lanternY = h.y + sy;
    this.shadow.scale.set(1.15 - jump * 0.02);
  }
}

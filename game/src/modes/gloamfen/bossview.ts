import { Container, Sprite } from 'pixi.js';
import type { Atlas } from '../../art/atlas';
import { hex, P } from '../../art/palette';
import type { Sim } from '../../sim/sim';
import type { Enemy } from '../../sim/types';

/** Noctua, the Hollow Moon: body, two flapping wings, a tracking eye, phase-3 cracks. */
export class BossView {
  root = new Container();
  halo: Sprite;
  private shadow: Sprite;
  private wingL: Sprite;
  private wingR: Sprite;
  private body: Sprite;
  private crack: Sprite;
  private eye: Sprite;
  private lift = new Container();
  private flap = 0;
  private bodyTex = '';

  constructor(private atlas: Atlas) {
    const sp = (n: string) => {
      const s = new Sprite(atlas.get(n));
      s.anchor.copyFrom(s.texture.defaultAnchor ?? { x: 0.5, y: 0.5 });
      return s;
    };
    this.shadow = sp('shadow');
    this.shadow.scale.set(5.2, 4.2);
    this.shadow.alpha = 0.8;
    this.wingR = sp('moon_wing');
    this.wingL = sp('moon_wing');
    this.body = sp('moon_body');
    this.crack = sp('moon_crack');
    this.crack.blendMode = 'add';
    this.eye = sp('moon_eye');
    this.halo = sp('moon_halo');
    this.halo.blendMode = 'add';
    this.lift.addChild(this.wingL, this.wingR, this.body, this.crack, this.eye);
    this.root.addChild(this.shadow, this.lift);
  }

  destroy(): void {
    this.root.destroy({ children: true });
    this.halo.destroy();
  }

  update(e: Enemy, sim: Sim, dt: number, time: number): void {
    const phase = sim.bossPhase;
    const diving = e.state === 2;
    const windup = e.state === 1;
    const roar = e.state === 3;
    this.root.position.set(e.x, e.y + 44);
    this.root.zIndex = e.y + 44;
    const grow = Math.min(1, e.age * 1.2);

    // it hovers: the body floats above its ground shadow
    const hover = 44 + Math.sin(time * 1.7) * 5 + (windup ? 14 : 0) - (diving ? 16 : 0);
    this.lift.position.set(0, -hover);
    this.lift.scale.set(grow * (roar ? 1.08 + Math.sin(time * 40) * 0.02 : 1));
    this.shadow.scale.set(5.2 * grow * (diving ? 1.2 : 1), 4.2 * grow);

    // wings
    const speed = diving ? 22 : windup ? 14 : phase >= 3 ? 7 : 4.2;
    this.flap += dt * speed;
    const f = Math.sin(this.flap);
    const spread = diving ? 0.45 : 1;
    this.wingR.position.set(40, -4);
    this.wingL.position.set(-40, -4);
    this.wingR.scale.set((0.82 + f * 0.2) * spread, 1);
    this.wingL.scale.set(-(0.82 + f * 0.2) * spread, 1);
    this.wingR.rotation = -0.1 + f * 0.16 + (diving ? 0.9 : 0);
    this.wingL.rotation = 0.1 - f * 0.16 - (diving ? 0.9 : 0);

    // body flash on hit
    const name = e.flash > 0 && this.atlas.has('moon_body_f') ? 'moon_body_f' : 'moon_body';
    if (name !== this.bodyTex) {
      this.bodyTex = name;
      this.body.texture = this.atlas.get(name);
    }
    this.body.rotation = Math.sin(time * 0.6) * 0.05;
    const tint = e.chillT > 0 ? 0xbfe2ff : 0xffffff;
    this.body.tint = tint;
    this.wingL.tint = tint;
    this.wingR.tint = tint;

    // cracks spread as it weakens
    const frac = e.hp / e.maxHp;
    this.crack.visible = phase >= 2;
    this.crack.alpha = phase >= 3 ? 0.75 + Math.sin(time * 9) * 0.25 : Math.max(0, (0.65 - frac) / 0.35) * 0.6;
    this.crack.rotation = this.body.rotation;

    // the eye in the void follows the hero
    const dx = sim.hero.x - e.x;
    const dy = sim.hero.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    this.eye.position.set((dx / d) * 11, (dy / d) * 9);
    this.eye.scale.set(roar || windup ? 1.45 : 1 + Math.sin(time * 5) * 0.06);

    this.halo.position.set(e.x, e.y - hover + 44);
    this.halo.scale.set(grow * (1.5 + Math.sin(time * 2.3) * 0.08 + (roar ? 0.5 : 0)));
    this.halo.alpha = 0.3 + (phase >= 3 ? 0.14 : 0);
    this.halo.tint = phase >= 3 ? hex(P.rim) : phase === 2 ? hex(P.violet) : hex(P.storm2);
  }
}

// The Emberwain as a puppet: four legs, a firebox, a crooked chimney and a
// lantern, animated from the simulation's wain state.
import { Container, Sprite } from 'pixi.js';
import type { Atlas } from '../../art/atlas';
import { hex } from '../../art/palette';
import type { Fx } from '../../render/fx';
import type { ViewLayers } from '../types';
import { RP } from './art/palette';
import { WAIN, roadX } from './data';
import type { Wain } from './state';

const HIPS = [-22, -14, 12, 18];
/** Which half of the stride each leg is in: diagonal pairs move together. */
const GAIT = [0, Math.PI, Math.PI, 0];
const STRIDE = WAIN.stride;
const RIDE = 27;

export class WainView {
  root = new Container();
  private legs: Sprite[] = [];
  private body = new Container();
  private lantern: Sprite;
  private fire: Sprite;
  private shadow: Sprite;
  private glow: Sprite;
  private face = 1;
  private smokeT = 0;
  private fireFrames: string[] = ['wain_fire_a', 'wain_fire_b', 'wain_fire_c'];
  /** World position of the chimney top (smoke, the fire's flare). */
  topX = 0;
  topY = 0;
  /** World position of the firebox door. */
  doorX = 0;
  doorY = 0;

  constructor(
    private atlas: Atlas,
    layers: ViewLayers,
  ) {
    const sp = (n: string) => {
      const t = atlas.get(n);
      const s = new Sprite(t);
      s.anchor.copyFrom(t.defaultAnchor ?? { x: 0.5, y: 0.5 });
      return s;
    };
    this.shadow = sp('wain_shadow');
    layers.groundFx.addChild(this.shadow);
    for (const x of HIPS) {
      const l = sp('wain_leg');
      l.position.set(x, -RIDE - 1);
      this.legs.push(l);
      this.root.addChild(l);
    }
    const chimney = sp('wain_chimney');
    chimney.position.set(6, -69);
    this.fire = sp('wain_fire_a');
    this.fire.position.set(9, -110);
    const hull = sp('wain_body');
    this.lantern = sp('wain_lantern');
    this.lantern.position.set(36.5, -56.5);
    this.body.addChild(this.fire, chimney, hull, this.lantern);
    this.body.position.set(0, -RIDE);
    this.root.addChild(this.body);
    layers.ents.addChild(this.root);
    this.glow = sp('wain_glow');
    this.glow.blendMode = 'add';
    layers.add.addChild(this.glow);
  }

  update(w: Wain, dt: number, time: number, low: boolean, fx: Fx): void {
    // it turns to face the way the road bends
    const bend = roadX(w.u + 40) - roadX(w.u - 10);
    if (bend > 4) this.face = 1;
    else if (bend < -4) this.face = -1;
    const f = this.face;
    this.root.position.set(w.x, w.y);
    this.root.zIndex = w.y;
    this.root.scale.x = f;
    const ph = w.walk * STRIDE;
    const going = w.moving ? 1 : 0;
    for (let k = 0; k < 4; k++) {
      const l = this.legs[k];
      const s = Math.sin(ph + GAIT[k]);
      l.rotation = -s * 0.38 * going;
      l.y = -RIDE - 1 - Math.max(0, Math.cos(ph + GAIT[k])) * 3 * going;
    }
    const bob = w.moving ? Math.abs(Math.sin(ph)) * 2.2 : Math.sin(time * 1.6) * 0.8;
    this.body.position.set(0, -RIDE - bob);
    this.body.rotation = w.moving ? Math.sin(ph) * 0.025 : 0;
    this.lantern.rotation = Math.sin(time * 2.2 + ph * 0.5) * (w.moving ? 0.3 : 0.08);
    // the fire in the chimney shows how much Heat is left
    const heat = w.heat / 100;
    const flare = Math.max(0, 1 - w.fed / 0.7);
    this.fire.visible = w.heat > 1;
    this.fire.texture = this.atlas.get(this.fireFrames[Math.floor(time * 9) % 3]);
    this.fire.scale.set((0.45 + heat * 0.75 + flare * 0.7) * (1 + Math.sin(time * 17) * 0.06));
    this.shadow.position.set(w.x, w.y + 3);
    this.topX = w.x + f * 9;
    this.topY = w.y - RIDE - bob - 112;
    this.doorX = w.x + f * 16;
    this.doorY = w.y - RIDE - bob - 25;
    this.glow.position.set(this.doorX, this.doorY);
    this.glow.alpha = (0.18 + heat * 0.42 + flare * 0.4) * (0.9 + Math.sin(time * 11) * 0.1);
    this.glow.scale.set(0.7 + heat * 0.7 + flare * 0.6);
    // chimney smoke: a thread when idle, puffs in step when it walks
    this.smokeT -= dt * (w.moving ? 1 : 0.35);
    if (this.smokeT <= 0 && !low) {
      this.smokeT = 0.22;
      fx.part(this.atlas.get('steam'), this.topX, this.topY - 6, -14 + (Math.random() - 0.5) * 10, -34, 1.1, w.heat > 1 ? 0xffffff : hex(RP.slate0), 0.45, 1.5, 0.6, -6, false, false, 1);
    }
  }

  /** Embers thrown up when coal reaches the firebox. */
  flare(fx: Fx, low: boolean): void {
    fx.burst(this.topX, this.topY, low ? 6 : 14, hex(RP.fire2), 150, 0.55, 1.2, 120);
    fx.tween(this.atlas.get('glow'), this.doorX, this.doorY, 0.4, hex(RP.fire1), 1.2, 3.4, 0.8, 0);
  }

  destroy(): void {
    this.root.destroy({ children: true });
    this.shadow.destroy();
    this.glow.destroy();
  }
}

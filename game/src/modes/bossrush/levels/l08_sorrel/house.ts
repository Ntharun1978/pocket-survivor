// The Overgrown Conservatory round the fight: moonlit glass and white iron at
// the rim, palms gone wild against it, rib shadows and window light on the
// tiles, a mosaic rose in the middle, and the bed she is rooted in.
import { Graphics, Sprite } from 'pixi.js';
import { seeded } from '../../../../art/draw';
import type { ViewCtx } from '../../../types';
import { SR } from './data';

const R = SR.arenaR;
const RIBS = 28;

export class House {
  private floor = new Graphics();
  private beams = new Graphics();
  private props: Sprite[] = [];
  private palms: Sprite[] = [];

  constructor(ctx: ViewCtx) {
    const L = ctx.layers;
    const at = ctx.atlas;
    L.decals.addChild(this.floor);
    L.add.addChild(this.beams);
    this.drawFloor();
    this.drawRim(L.rim);
    const put = (tex: string, x: number, y: number, k = 1): Sprite => {
      const s = new Sprite(at.get(tex));
      s.anchor.copyFrom(at.get(tex).defaultAnchor ?? { x: 0.5, y: 0.5 });
      s.position.set(x, y);
      s.zIndex = y;
      s.scale.set(k, Math.abs(k));
      L.ents.addChild(s);
      this.props.push(s);
      return s;
    };
    // posts and palms stand along the north and the flanks; the south stays open so nothing hides Wick
    for (let i = 0; i < RIBS; i++) {
      const a = ((i + 0.5) / RIBS) * Math.PI * 2;
      const y = Math.sin(a);
      if (y > 0.35) continue;
      if (i % 2) put('sorrel_post', Math.cos(a) * (R + 16), y * (R + 16));
      else this.palms.push(put('sorrel_palm_' + ((i / 2) % 2), Math.cos(a) * (R + 46), y * (R + 46), (i % 4 ? -1 : 1) * (0.95 + ((i * 7) % 5) * 0.06)));
    }
  }

  private drawFloor(): void {
    const g = this.floor;
    const rnd = seeded(8);
    // window light: skewed panes of moon on the tiles
    for (const [cx, cy, k] of [
      [-250, -260, 1],
      [150, -60, 1.25],
      [-190, 170, 1.1],
      [270, 290, 0.9],
      [10, 430, 0.8],
      [330, -330, 0.8],
    ])
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++) {
          const x = cx + i * 62 * k + j * 34 * k;
          const y = cy + j * 84 * k - i * 14 * k;
          g.poly([x, y, x + 54 * k, y - 12 * k, x + 86 * k, y + 64 * k, x + 32 * k, y + 76 * k]).fill({ color: 0xe4fbf4, alpha: 0.13 });
        }
    // the dome's ribs, thrown across the floor as shadow
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.11;
      const c = Math.cos(a);
      const s = Math.sin(a);
      g.moveTo(c * 128, s * 128).lineTo(c * R, s * R);
    }
    g.stroke({ width: 7, color: 0x24474e, alpha: 0.16 });
    g.circle(0, 0, 270).stroke({ width: 6, color: 0x24474e, alpha: 0.14 });
    // the heating grille: iron set in the floor where the outer third begins
    const gr = SR.overgrowIn;
    g.circle(0, 0, gr).stroke({ width: 17, color: 0x2c4a50, alpha: 0.62 });
    for (let i = 0; i < 180; i++) {
      const a = (i / 180) * Math.PI * 2;
      g.moveTo(Math.cos(a) * (gr - 6), Math.sin(a) * (gr - 6)).lineTo(Math.cos(a) * (gr + 6), Math.sin(a) * (gr + 6));
    }
    g.stroke({ width: 3, color: 0x7fa09d, alpha: 0.55 });
    for (const d of [-8.5, 8.5]) g.circle(0, 0, gr + d).stroke({ width: 2, color: 0xb9d2cb, alpha: 0.6 });
    // a mosaic rose at the heart of the hall
    g.circle(0, 0, 122).fill({ color: 0x34545a, alpha: 0.6 });
    g.circle(0, 0, 122).stroke({ width: 3, color: 0xb9d2cb, alpha: 0.5 });
    for (let ring = 0; ring < 3; ring++) {
      const n = 9 - ring * 2;
      const r0 = 108 - ring * 33;
      for (let i = 0; i < n; i++) {
        const a = ((i + ring * 0.5) / n) * Math.PI * 2;
        const w = 0.42 + ring * 0.12;
        const P = (d: number, q: number): [number, number] => [Math.cos(a + q) * d, Math.sin(a + q) * d];
        const pts = [...P(r0 * 0.3, 0), ...P(r0 * 0.75, -w), ...P(r0 * 0.98, -w * 0.45), ...P(r0, 0), ...P(r0 * 0.98, w * 0.45), ...P(r0 * 0.75, w)];
        g.poly(pts).fill({ color: [0x86a69f, 0x9bb8ae, 0xb7cfc2][ring], alpha: 0.75 });
        g.poly(pts).stroke({ width: 2, color: 0x34545a, alpha: 0.8 });
      }
    }
    g.circle(0, 0, 11).fill({ color: 0xd9e8d8, alpha: 0.8 });
    // the floor darkens and greens toward the glass
    for (let k = 0; k < 6; k++) g.circle(0, 0, R - 4 - k * 9).stroke({ width: 10, color: 0x1c3f3c, alpha: 0.2 - k * 0.025 });
    for (let k = 0; k < 46; k++) {
      const a = rnd() * Math.PI * 2;
      const d = R - 8 - rnd() * rnd() * 90;
      g.ellipse(Math.cos(a) * d, Math.sin(a) * d, 8 + rnd() * 16, 5 + rnd() * 9).fill({ color: rnd() < 0.5 ? 0x4c7350 : 0x5f8a58, alpha: 0.45 });
    }
    // shafts of moon through the broken panes
    const b = this.beams;
    for (const [x, w] of [
      [-330, 90],
      [-40, 130],
      [260, 80],
    ])
      b.poly([x, -760, x + w, -760, x + w + 230, 260, x + 90, 330]).fill({ color: 0xbfe8f0, alpha: 0.055 });
  }

  /** Glass and white iron, falling away into the night garden. */
  private drawRim(g: Graphics): void {
    const rnd = seeded(28);
    g.circle(0, 0, R + 420).stroke({ width: 840, color: 0x0a1a26, alpha: 1 });
    const rows = [R + 26, R + 92, R + 164, R + 250];
    for (let i = 0; i < RIBS; i++) {
      const a0 = (i / RIBS) * Math.PI * 2;
      const a1 = ((i + 1) / RIBS) * Math.PI * 2;
      for (let j = 0; j < 3; j++) {
        const P = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
        const quad = [...P(rows[j], a0), ...P(rows[j], a1), ...P(rows[j + 1], a1), ...P(rows[j + 1], a0)];
        const broken = rnd() < 0.12;
        const k = rnd();
        g.poly(quad).fill({ color: broken ? 0x07121c : [0x2b5a70, 0x356b80, 0x244e66][Math.floor(k * 3)], alpha: broken ? 1 : 0.95 - j * 0.22 });
        if (!broken) {
          // a slant of moon on the pane
          const m0 = a0 + (a1 - a0) * (0.15 + k * 0.3);
          const m1 = m0 + (a1 - a0) * 0.22;
          g.poly([...P(rows[j] + 5, m0), ...P(rows[j] + 5, m1), ...P(rows[j + 1] - 5, m1 + 0.05), ...P(rows[j + 1] - 5, m0 + 0.05)]).fill({ color: 0xa9dbe6, alpha: 0.3 - j * 0.08 });
        }
      }
    }
    for (let i = 0; i < RIBS; i++) {
      const a = (i / RIBS) * Math.PI * 2;
      g.moveTo(Math.cos(a) * (R + 20), Math.sin(a) * (R + 20)).lineTo(Math.cos(a) * rows[3], Math.sin(a) * rows[3]);
    }
    g.stroke({ width: 10, color: 0x10242e, alpha: 1 });
    for (let i = 0; i < RIBS; i++) {
      const a = (i / RIBS) * Math.PI * 2;
      g.moveTo(Math.cos(a) * (R + 20), Math.sin(a) * (R + 20)).lineTo(Math.cos(a) * rows[3], Math.sin(a) * rows[3]);
    }
    g.stroke({ width: 5, color: 0xc6d9d6, alpha: 1 });
    for (const r of rows.slice(1)) {
      g.circle(0, 0, r).stroke({ width: 8, color: 0x10242e, alpha: 1 });
      g.circle(0, 0, r).stroke({ width: 4, color: 0x9fbcbd, alpha: 1 });
    }
    // the sill
    g.circle(0, 0, R + 13).stroke({ width: 30, color: 0x10242e, alpha: 1 });
    g.circle(0, 0, R + 13).stroke({ width: 23, color: 0x86a5a6, alpha: 1 });
    g.circle(0, 0, R + 19).stroke({ width: 6, color: 0xdfe9e4, alpha: 0.9 });
    for (let i = 0; i < RIBS * 3; i++) {
      const a = (i / (RIBS * 3)) * Math.PI * 2;
      g.moveTo(Math.cos(a) * (R + 3), Math.sin(a) * (R + 3)).lineTo(Math.cos(a) * (R + 15), Math.sin(a) * (R + 15));
    }
    g.stroke({ width: 2, color: 0x3a545c, alpha: 0.8 });
  }

  update(time: number): void {
    for (let i = 0; i < this.palms.length; i++) this.palms[i].skew.x = Math.sin(time * 0.9 + i * 1.3) * 0.035;
    this.beams.alpha = 0.85 + Math.sin(time * 0.5) * 0.15;
  }

  destroy(): void {
    for (const s of this.props) s.destroy();
    this.props.length = this.palms.length = 0;
    this.floor.destroy();
    this.beams.destroy();
  }
}

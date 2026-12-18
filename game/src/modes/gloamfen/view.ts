import { hex, P } from '../../art/palette';
import { drawGroundTile, drawVignette, GLOAM_FIRST } from '../../art/sprites';
import { ARENA_R } from '../../sim/data';
import type { Sim } from '../../sim/sim';
import type { Enemy, Hazard } from '../../sim/types';
import type { Cull, EnemyArt, ModeView, ModeViewDef, ViewCtx } from '../types';
import { BOSS_SPRITES } from './art/bosses';
import { ENEMY_SPRITES } from './art/enemies';
import { WORLD_SPRITES } from './art/world';
import { BossView } from './bossview';
import { Scenery } from './scenery';

const ENEMY_ART: Record<string, EnemyArt> = {
  shade: { frames: ['shade_a', 'shade_b'], fps: 3.2, bob: 0.05 },
  flit: { frames: ['flit_a', 'flit_b'], fps: 11, bob: 0 },
  spitter: { frames: ['spitter_a', 'spitter_b'], fps: 3, bob: 0.04, states: { 1: 'spitter_c' } },
  boar: { frames: ['boar_a', 'boar_b'], fps: 5, bob: 0.03, states: { 1: 'boar_c', 2: 'boar_d' } },
  bloat: { frames: ['bloat_a', 'bloat_b'], fps: 2.4, bob: 0.06, states: { 1: 'bloat_c' } },
  tangle: { frames: ['tangle_a', 'tangle_b'], fps: 3.4, bob: 0.04 },
  tanglet: { frames: ['tanglet_a', 'tanglet_b'], fps: 8, bob: 0.05 },
  snuffer: { frames: ['snuffer_a', 'snuffer_b'], fps: 2.2, bob: 0.02, states: { 1: 'snuffer_c' } },
};

/** The Gloamfen as it is drawn: the reed-ringed clearing, its lamps, the Gloam and Noctua. */
class GloamfenView implements ModeView {
  enemyArt = ENEMY_ART;
  eshotTex = 'orb';
  heroLight = { tint: hex(P.amber2), scale: 2.3, alpha: 0.42 };
  danger = { fill: hex(P.danger), hot: hex(P.dangerHot) };
  private scenery: Scenery;
  private boss: BossView;
  private bossSeen = false;

  constructor(private ctx: ViewCtx) {
    const L = ctx.layers;
    // The clearing ends in black water: a soft dark band, then nothing.
    const g = L.rim;
    g.clear();
    for (let i = 0; i < 16; i++) {
      g.circle(0, 0, ARENA_R + 14 + i * 22).stroke({ width: 26, color: hex(P.void), alpha: 0.1 + i * 0.058 });
    }
    g.circle(0, 0, ARENA_R + 760).stroke({ width: 800, color: hex(P.void), alpha: 1 });
    g.circle(0, 0, ARENA_R - 2).stroke({ width: 2.5, color: hex(P.fen3), alpha: 0.45 });
    this.scenery = new Scenery(ctx.atlas, L.decals, L.rimDecor, L.ents, L.groundFx, L.add);
    this.boss = new BossView(ctx.atlas);
    this.boss.root.visible = false;
    this.boss.halo.visible = false;
    L.ents.addChild(this.boss.root);
    L.add.addChild(this.boss.halo);
  }

  reset(sim: Sim): void {
    this.scenery.setLamps(sim.lamps);
    this.boss.root.visible = false;
    this.boss.halo.visible = false;
  }

  update(_sim: Sim, dt: number, c: Cull, low: boolean): void {
    this.scenery.update(dt, c.camX, c.camY, c.hw, c.top, c.bot, low);
    this.bossSeen = false;
  }

  drawSpecial(e: Enemy, sim: Sim, dt: number, time: number): boolean {
    if (!e.boss) return false;
    this.bossSeen = true;
    this.boss.update(e, sim, dt, time);
    return true;
  }

  endSpecial(): void {
    this.boss.root.visible = this.bossSeen;
    this.boss.halo.visible = this.bossSeen;
  }

  pose(e: Enemy): [number, number] | null {
    if (e.kind === 'bloat' && e.state === 1) {
      // swelling before the blast
      const p = 1 - Math.max(0, e.t) / 0.9;
      const sx = 1 + p * 0.28 + Math.sin(e.age * 40) * 0.03;
      return [sx, sx];
    }
    if (e.kind === 'boar' && e.state === 1) return [1 + Math.sin(e.age * 50) * 0.03, 0]; // trembling wind-up
    return null;
  }

  hazardObject(z: Hazard, p: number, time: number) {
    if (z.kind === 1) {
      // a lobbed glob
      return {
        tex: 'orb',
        x: z.x2 + (z.x - z.x2) * p,
        y: z.y2 + (z.y - z.y2) * p - Math.sin(p * Math.PI) * 90,
        scale: 1.15 + Math.sin(p * Math.PI) * 0.5,
        rot: time * 9,
        alpha: 1,
      };
    }
    if (z.kind === 5) {
      // a falling moon shard
      const q = Math.max(0, (p - 0.35) / 0.65);
      return { tex: 'moon_shard', x: z.x + (1 - q) * 60, y: z.y - (1 - q * q) * 520, scale: 1.5, rot: 0.12, alpha: Math.min(1, q * 4) };
    }
    return null;
  }

  destroy(): void {
    this.scenery.destroy();
    this.boss.destroy();
    this.ctx.layers.rim.clear();
  }
}

export const GLOAMFEN_VIEW: ModeViewDef = {
  background: hex(P.night0),
  sprites: () => ({ ...GLOAM_FIRST, ...ENEMY_SPRITES, ...BOSS_SPRITES, ...WORLD_SPRITES }),
  groundTile: () => drawGroundTile(1024),
  vignette: () => drawVignette(256),
  create: (ctx) => new GloamfenView(ctx),
};

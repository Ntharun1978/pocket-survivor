// A practice dummy for driving the shell in a browser before any real level
// exists. Only the devhooks build can register it (window.__wwBrDummies, see
// index.ts); the delivered bundle never contains it.
import { circle } from '../../art/draw';
import type { SpriteDef } from '../../art/atlas';
import type { BossSpec } from '../../sim/bossfw';
import type { BossLevel } from './contract';
import { TROPHIES } from './data';
import { stoneTile } from './view';

export function makeDevLevel(level: number, trophy: string): BossLevel<{ t: number }> {
  const id = `devdummy${level}`;
  const kind = `br_${id}`;
  const spec: BossSpec<{ n: number }> = {
    kind,
    intro: 1.5,
    phases: [0.5],
    rest: [1.0, 1.4],
    rhythm: [
      ['mark', 'line'],
      ['mark', 'line', 'ring'],
    ],
    vary: 0.2,
    state: () => ({ n: 0 }),
    idle: (c, dt) => {
      c.s.n += dt;
      c.e.x = Math.cos(c.s.n * 0.4) * 160;
      c.e.y = -120 + Math.sin(c.s.n * 0.4) * 80;
    },
    attacks: [
      {
        id: 'mark',
        phases: [1, 2],
        begin: (c) => void c.sim.addHazard({ shape: 'circle', x: c.sim.hero.x, y: c.sim.hero.y, r: 60, warn: 1.1, dmg: 14, kind: level * 100 + 1 }),
        tick: (_c, _dt, t) => t > 1.2,
      },
      {
        id: 'line',
        phases: [1, 2],
        begin: (c) => {
          const h = c.sim.hero;
          const dx = h.x - c.e.x;
          const dy = h.y - c.e.y;
          const d = Math.hypot(dx, dy) || 1;
          c.sim.addHazard({ shape: 'line', x: c.e.x, y: c.e.y, x2: c.e.x + (dx / d) * 600, y2: c.e.y + (dy / d) * 600, r: 24, warn: 1.0, dmg: 14, kind: level * 100 + 2 });
        },
        tick: (_c, _dt, t) => t > 1.1,
      },
      {
        id: 'ring',
        phases: [2],
        begin: (c) => void c.sim.addHazard({ shape: 'ring', x: c.e.x, y: c.e.y, r: 170, ringW: 40, warn: 1.2, dmg: 16, kind: level * 100 + 3 }),
        tick: (_c, _dt, t) => t > 1.3,
      },
    ],
  };
  const body: SpriteDef = {
    w: 90,
    h: 110,
    ax: 0.5,
    ay: 0.9,
    flash: true,
    shadow: 28,
    draw: (c) => {
      c.fillStyle = '#5a4a36';
      c.fillRect(-4, -96, 8, 96);
      c.fillRect(-38, -70, 76, 8);
      circle(c, 0, -64, 26);
      c.fillStyle = '#c9a66b';
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = '#120e1c';
      c.stroke();
      c.fillStyle = '#120e1c';
      c.fillRect(-11, -70, 6, 6);
      c.fillRect(5, -70, 6, 6);
    },
  };
  return {
    level,
    id,
    name: `Straw Warden ${level}`,
    title: 'a practice dummy',
    lore: 'Stuffed with old wicks. It exists only in test builds.',
    arenaName: 'The Practice Yard',
    idea: 'practice',
    arenaR: 440,
    targetTime: [20, 120],
    enemy: { kind, name: `Straw Warden ${level}`, hp: 900 + level * 300, speed: 30, dmg: 8, r: 30, xp: 0, mass: 30, boss: true },
    spec,
    phaseBanners: [['Unstuffed', 'Rings now too']],
    bar: { name: `Straw Warden ${level}`, ticks: [0.5] },
    patterns: [
      { id: 'mark', name: 'Mark', phases: [1, 2], hz: [level * 100 + 1] },
      { id: 'line', name: 'Line', phases: [1, 2], hz: [level * 100 + 2] },
      { id: 'ring', name: 'Ring', phases: [2], hz: [level * 100 + 3] },
    ],
    arena: { init: () => ({ t: 0 }) },
    view: {
      background: 0x120e1c,
      sprites: () => ({ [`${id}_body`]: body }),
      groundTile: () => stoneTile(),
      danger: { fill: 0xff3564, hot: 0xffd0dc },
      create: (ctx) => {
        const g = new (ctx.layers.rim.constructor as new () => import('pixi.js').Graphics)();
        ctx.layers.decals.addChild(g);
        g.circle(0, 0, 440).stroke({ width: 4, color: 0x6c6488, alpha: 0.8 });
        return {
          enemyArt: { [kind]: { frames: [`${id}_body`], fps: 2, bob: 0.03 } },
          reset() {},
          update() {},
          destroy() {
            g.destroy();
          },
        };
      },
    },
    audio: { sfx: {}, songs: {}, music: 'boss' },
    trophy: { id: trophy, name: TROPHIES[trophy]?.name ?? trophy, text: TROPHIES[trophy]?.text ?? '', icon: trophy },
  };
}

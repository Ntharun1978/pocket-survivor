// Live capture of the Veyra fight through the game's real renderer (PixiJS,
// headless Chromium on the cloud machine; not an Android capture). The level's
// view is wrapped as a mode view the same way the Boss Rush shell does it.
import { Renderer } from '../../src/render/renderer';
import { Sim } from '../../src/sim/sim';
import { registerRules } from '../../src/sim/mode';
import { botInput, greedyPolicy } from '../../src/sim/bot';
import { fightBehave, fightDamageMod, fightDeath, fightLate, fightMoveHero, startFight, type Fight } from '../../src/modes/bossrush/fight';
import { LEVEL } from '../../src/modes/bossrush/levels/l05_veyra';
import type { ModeViewDef } from '../../src/modes/types';
import type { Input } from '../../src/sim/types';

let fight: Fight | null = null;
registerRules({
  id: 'br-veyra-live',
  actives: ['storm', 'moths', 'wick', 'lance', 'glaive', 'wisps'],
  starters: ['storm', 'moths', 'wick'],
  passives: ['bright', 'quick', 'wide', 'fleet', 'hearth'],
  init: () => ({
    pacer: { update() {}, hpMul: () => 1 },
    moveHero: (sim, mx, my, ml, dt) => fight && fightMoveHero(fight, sim, mx, my, ml, dt),
    behave: (sim, e, dt, dx, dy, d, fr) => (fight ? fightBehave(fight, sim, e, dt, dx, dy, d, fr) : 0),
    late: (sim, dt) => fight && fightLate(fight, sim, dt),
    damageMod: (sim, e, a, src) => (fight ? fightDamageMod(fight, sim, e, a, src) : a),
    onEnemyDeath: (sim, e) => {
      if (fight && fightDeath(fight, sim, e)) sim.onBossDown(e);
    },
    botScore: (sim, px, py) => (fight && LEVEL.arena.botScore ? LEVEL.arena.botScore(fight.ctx, px, py) : 0),
  }),
});

function modeView(): ModeViewDef {
  const def = LEVEL.view;
  return {
    background: def.background,
    sprites: def.sprites,
    groundTile: def.groundTile,
    vignette: def.vignette!,
    create(ctx) {
      const lv = def.create(ctx);
      const a = () => fight!.ctx.a;
      return {
        enemyArt: lv.enemyArt,
        eshotTex: lv.eshotTex ?? 'dot',
        heroLight: def.heroLight ?? { tint: 0xffc768, scale: 1, alpha: 0.5 },
        danger: def.danger,
        reset: (s) => lv.reset(s),
        update: (s, dt, c, low, t) => lv.update(s, a(), dt, c, low, t),
        drawSpecial: (e, s, dt, t) => (lv.drawSpecial ? lv.drawSpecial(e, s, a(), dt, t) : false),
        endSpecial: () => lv.endSpecial?.(),
        drawHazard: (g, z, p, t) => (lv.drawHazard ? lv.drawHazard(g, z, p, t) : false),
        hazardObject: (z, p, t) => (lv.hazardObject ? lv.hazardObject(z, p, t) : null),
        event: (ev, s, low, calm) => (lv.event ? lv.event(ev, s, low, calm) : false),
        focus: (s) => (lv.focus ? lv.focus(s) : null),
        destroy: () => lv.destroy(),
      };
    },
  };
}

export async function live(W: number, H: number): Promise<HTMLCanvasElement> {
  const cv = document.createElement('canvas');
  document.body.appendChild(cv);
  const r = new Renderer();
  await r.init(cv, W, H, 1);
  r.resize(W, H, 1);
  const sim = new Sim({ seed: 21, mode: 'br-veyra-live' });
  sim.chooseStarter('wick');
  while (sim.hero.level < 7) {
    sim.gainXp(sim.hero.xpNeed);
    sim.step(1 / 60, { mx: 0, my: 0 });
    while (sim.phase === 'levelup') sim.chooseCard(greedyPolicy(sim.cards, sim));
  }
  fight = startFight(sim, LEVEL);
  r.loadMode(modeView());
  r.reset(sim);
  const f = fight;
  const input: Input = { mx: 0, my: 0 };
  const shots: [string, HTMLCanvasElement][] = [];
  const snap = (label: string) => {
    r.frame(sim, 1 / 60);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    c.getContext('2d')!.drawImage(cv, 0, 0);
    shots.push([label, c]);
  };
  const tick = (bot = true) => {
    if (sim.phase === 'levelup') sim.chooseCard(greedyPolicy(sim.cards, sim));
    if (bot && sim.tick % 4 === 0) botInput(sim, input);
    sim.step(1 / 60, bot ? input : { mx: 0, my: 0 });
    r.handleEvents(sim.events, sim);
    sim.events.length = 0;
    r.frame(sim, 1 / 60);
  };
  const until = (pred: () => boolean, max = 60 * 40) => {
    for (let i = 0; i < max && !pred(); i++) tick();
  };
  const br = () => f.ctx.brain!;
  for (let i = 0; i < 70; i++) tick(false);
  snap('entrance: she steps out of the north pane');
  until(() => br().mode === 'idle' && br().t > 0.5 && !f.ctx.a.blink);
  snap('phase 1: one shadow, one glint');
  br().force('panes');
  until(() => br().current?.id === 'panes' && br().t > 0.6);
  snap('pane volley');
  br().force('prism');
  until(() => br().current?.id === 'prism' && br().t > 0.8);
  snap('prism beam: the bent path');
  until(() => br().current?.id === 'prism' && br().t > 1.26, 200);
  snap('prism fires');
  br().force('shuffle');
  until(() => br().current?.id === 'shuffle' && br().t > 0.3);
  snap('shuffle');
  // phase 2
  const boss = f.ctx.boss!;
  boss.hp = boss.maxHp * 0.49;
  until(() => br().phase === 2 && br().mode === 'idle' && !f.ctx.a.blink && br().t > 0.4);
  br().force('kaleido');
  until(() => br().current?.id === 'kaleido' && br().t > 2.0);
  snap('phase 2: kaleidoscope');
  br().force('shards');
  until(() => br().current?.id === 'shards' && br().t > 0.75);
  snap('glass rain');
  // a reflection cracks
  const refl = sim.enemies.find((e) => e.kind === 'veyra_mirror' && !e.dead);
  if (refl) {
    sim.damage(refl, 100, 'wick');
    for (let i = 0; i < 6; i++) tick();
    snap('a reflection cracks');
  }
  // defeat
  sim.damage(boss, boss.hp + 10, 'wick');
  for (let i = 0; i < 30; i++) tick(false);
  snap('defeat: she shatters into light');
  for (let i = 0; i < 70; i++) tick(false);
  snap('every pane cracked');
  // contact sheet
  const cols = 4;
  const rows = Math.ceil(shots.length / cols);
  const out = document.createElement('canvas');
  out.width = cols * (W + 10);
  out.height = rows * (H + 30);
  const c = out.getContext('2d')!;
  c.fillStyle = '#0b0816';
  c.fillRect(0, 0, out.width, out.height);
  c.font = '15px sans-serif';
  c.fillStyle = '#ddd';
  shots.forEach(([label, s], i) => {
    const x = (i % cols) * (W + 10);
    const y = Math.floor(i / cols) * (H + 30);
    c.fillText(label, x + 4, y + 18);
    c.drawImage(s, x, y + 26);
  });
  cv.remove();
  document.body.insertBefore(out, document.body.firstChild);
  return out;
}

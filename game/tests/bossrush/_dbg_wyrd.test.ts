import { it } from 'vitest';
import { fightBehave, fightDamageMod, fightDeath, fightLate, fightMoveHero, startFight, type Fight } from '../../src/modes/bossrush/fight';
import { LEVEL } from '../../src/modes/bossrush/levels/l09_wyrd';
import { wyrdState } from '../../src/modes/bossrush/levels/l09_wyrd/sim';
import { botInput, greedyPolicy } from '../../src/sim/bot';
import { registerRules } from '../../src/sim/mode';
import { Sim, distToSegment } from '../../src/sim/sim';
import { applyCard, rollCards } from '../../src/sim/upgrades';
const REB: Record<string, number> = { storm: 1.15, moths: 1.35, lance: 1.2, glaive: 1.25, wisps: 1.2 };
const FIGHTS = new WeakMap<Sim, Fight>();
const F = (sim: Sim): Fight => FIGHTS.get(sim)!;
registerRules({ id: 'dbgw', actives: ['storm', 'moths', 'wick', 'lance', 'glaive', 'wisps'], starters: ['storm', 'moths', 'wick'], passives: ['bright', 'quick', 'wide', 'fleet', 'hearth'],
  init: () => ({ pacer: { update() {}, hpMul: () => 1 },
    moveHero: (sim, mx, my, ml, dt) => fightMoveHero(F(sim), sim, mx, my, ml, dt),
    behave: (sim, e, dt, dx, dy, d, fr) => fightBehave(F(sim), sim, e, dt, dx, dy, d, fr),
    late: (sim, dt) => fightLate(F(sim), sim, dt),
    damageMod: (sim, e, a, src) => fightDamageMod(F(sim), sim, e, a * (REB[src] ?? 1), src),
    onEnemyDeath: (sim, e) => { if (fightDeath(F(sim), sim, e)) sim.onBossDown(e); },
    botScore: (sim, px, py) => LEVEL.arena.botScore!(F(sim).ctx, px, py) }) });
it("dbg", () => { const out: string[] = [];
  for (const seed of [4]) {
  const sim = new Sim({ seed, mode: 'dbgw' });
  sim.chooseStarter(['storm','moths','wick'][seed%3]);
  const f = startFight(sim, LEVEL); FIGHTS.set(sim, f);
  for (let i = 0; i < 16; i++) { const c = rollCards(sim); applyCard(sim, c[greedyPolicy(c, sim)]); }
  sim.hero.hp = sim.hero.maxHp;
  const a = wyrdState(sim)!;
  let hp = sim.hero.hp;
  const hits: string[] = [];
  while (!f.won && sim.phase === 'playing' && f.t < 400) {
    if (sim.phase as string === 'levelup') { sim.chooseCard(0); continue; }
    const prev = sim.hazards.map(z => ({k: z.kind, left: z.warn - z.t, d: distToSegment(sim.hero.x, sim.hero.y, z.x, z.y, z.x2, z.y2) - z.r}));
    sim.step(1/60, botInput(sim));
    if (sim.hero.hp < hp) { hits.push(`t=${f.t.toFixed(2)} ph${f.ctx.brain?.phase} ${f.ctx.brain?.current?.id} -${(hp-sim.hero.hp).toFixed(0)} needles=${a.needles.length} thr=${a.threads.length} hz=${JSON.stringify(prev.map(p=>[p.k,+p.left.toFixed(2),+p.d.toFixed(0)]))}`); }
    hp = sim.hero.hp;
  }
  out.push(`seed ${seed} won=${f.won} t=${f.t.toFixed(1)} life=${f.ctx.boss?.hp.toFixed(0)} ph=${f.ctx.brain?.phase} crown=${wyrdState(sim)!.crown} hp=${sim.hero.hp.toFixed(0)} hits=${hits.length} ${sim.hero.skills.map(s=>s.id+s.tier).join(",")} by=${JSON.stringify(Object.fromEntries(Object.entries(sim.stats.damageBy).map(([k,v])=>[k,Math.round(v as number)])))}`);
  }
  throw new Error(out.join("\n"));
});

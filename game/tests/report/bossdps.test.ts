import { it } from 'vitest';
import '../../src/modes/rules';
import { ALL_LEVELS } from '../../src/modes/bossrush/levels';
import { startFight } from '../../src/modes/bossrush/fight';
import { br } from '../../src/modes/bossrush/state';
import { LEVELS } from '../../src/modes/bossrush/levels';
import { SKILLS } from '../../src/sim/data';
import { botInput } from '../../src/sim/bot';
import { Sim } from '../../src/sim/sim';
// single-power damage per second against three real bosses
// Run with: BOSSDPS=1 npx vitest run tests/report/bossdps.test.ts --silent=false --reporter=verbose  (Node, cloud machine)
it.skipIf(!process.env.BOSSDPS)('dps', () => {
  LEVELS.splice(0, LEVELS.length, ...ALL_LEVELS);
  const rows: string[] = [];
  for (const id of ['storm', 'moths', 'wick', 'lance', 'glaive', 'wisps', 'wardbreaker', 'lamphook', 'vigil']) {
    const cells: string[] = [];
    for (const tier of [1, 2, 3, 4, 5, 6]) {
      if (tier === 6 && !SKILLS[id as 'storm'].evoWith) continue;
      let sum = 0; let n = 0;
      for (const lv of [1, 4, 7]) for (const seed of [1, 2]) {
        const sim = new Sim({ seed, mode: 'bossrush', modeData: { start: 1 } });
        sim.chooseStarter('storm');
        sim.hero.skills.length = 0;
        const s = sim.addSkill(id as 'storm'); s.tier = Math.min(5, tier); s.evolved = tier === 6;
        const st = br(sim); const L = ALL_LEVELS[lv - 1];
        const input = { mx: 0, my: 0 };
        sim.step(1 / 60, input);
        st.fight = startFight(sim, L, 1000); st.level = L; st.lastCtx = st.fight.ctx; st.arenaR = L.arenaR; st.shardValue = 0;
        const T = 45;
        for (let i = 0; i < 60 * (T + 4); i++) { if (sim.tick % 4 === 0) botInput(sim, input); sim.step(1 / 60, input); sim.events.length = 0; sim.gems.length = 0; sim.hero.hp = sim.hero.maxHp; }
        const b = sim.boss!; sum += (b.maxHp - b.hp) / T; n++;
      }
      cells.push((sum / n).toFixed(0).padStart(6));
    }
    rows.push(id.padEnd(12) + cells.join(''));
  }
  console.log('DPS tier        1     2     3     4     5   evo\n' + rows.map((r) => 'R ' + r).join('\n'));
}, 120000);

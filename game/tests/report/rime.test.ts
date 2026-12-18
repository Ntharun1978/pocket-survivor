// A balance report for the Rimepass, not a test: RIME_REPORT=1 npx vitest run tests/report
import { describe, it } from 'vitest';
import { greedyPolicy, runBot } from '../../src/sim/bot';
import { Sim } from '../../src/sim/sim';
import { rs } from '../../src/modes/rimepass/state';

describe.skipIf(!process.env.RIME_REPORT)('rimepass report', () => {
  it('bot climbs', () => {
    const starters = (process.env.STARTERS ?? 'emberleash,rimepick,thawburst').split(',');
    const seeds = (process.env.SEEDS ?? '1,2,3').split(',').map(Number);
    const max = Number(process.env.MAXT ?? 600);
    for (const starter of starters) {
      for (const seed of seeds) {
        const sim = new Sim({ mode: 'rimepass', seed });
        sim.chooseStarter(starter);
        const marks: string[] = [];
        let next = 30;
        let rimeT = 0;
        let outT = 0;
        const r = runBot(sim, max, greedyPolicy, (s) => {
          const st = rs(s);
          if (st.rime >= 40) rimeT += 1 / 60;
          if (!st.warm) outT += 1 / 60;
          if (s.time >= next) {
            marks.push(`${next}s u=${Math.round(st.wain.u)} heat=${Math.round(st.wain.heat)} hp=${Math.round(s.hero.hp)} L${s.hero.level} n=${s.enemies.length} k=${s.stats.kills}`);
            next += 60;
          }
        });
        const st = rs(sim);
        const sum = sim.summary();
        const s0 = sim.director;
        process.stderr.write(
          `\n${starter} seed ${seed}: ${r.phase} at ${r.time.toFixed(0)}s, level ${r.level}, first level ${r.firstLevelAt.toFixed(1)}s, height ${Math.round(st.wain.u)}, heat ${Math.round(st.wain.heat)} (min ${Math.round(st.heatMin)}), kills ${sum.kills}, coal ${Math.round(st.coal)}, stolen ${st.stolen}, thawed ${st.thawed}, chilled ${rimeT.toFixed(0)}s, outside ${outT.toFixed(0)}s, gifts ${st.gifts.join('+')}, fights ${st.fightDone}, log ${(s0 as any).log.join('>')}\n  ` +
            marks.join('\n  ') +
            `\n  build: ${sum.skills.map((k) => k.id + k.tier + (k.evolved ? '*' : '')).join(' ')} | ${sum.passives.map((p) => p.id + p.lv).join(' ')}\n  dmg: ${Object.entries(sum.damageBy).map(([k, v]) => k + ':' + Math.round(v as number)).join(' ')}\n  taken: ${Object.entries(sum.takenBy).map(([k, v]) => k + ':' + Math.round(v as number)).join(' ')}`,
        );
      }
    }
  }, 600000);
});

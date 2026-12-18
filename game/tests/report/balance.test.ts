// Balance report: full bot runs per starter. Run with: BALANCE=1 npx vitest run tests/report
// Platform: Node on the cloud machine (pure simulation, no rendering).
import { describe, it } from 'vitest';
import { greedyPolicy, runBot } from '../../src/sim/bot';
import { BOSS_TIME, STARTERS } from '../../src/sim/data';
import { Sim } from '../../src/sim/sim';

const seeds = (process.env.SEEDS || '1,2,3,4').split(',').map(Number);

describe.skipIf(!process.env.BALANCE)('balance report', () => {
  it('full runs', () => {
    for (const starter of STARTERS) {
      for (const seed of seeds) {
        const sim = new Sim({ seed, difficulty: Number(process.env.DIFF ?? 0) });
        sim.chooseStarter(starter);
        const marks: string[] = [];
        let nextMark = 60;
        let bossStart = -1;
        let maxEnemies = 0;
        let evoAt = -1;
        const r = runBot(sim, 1500, greedyPolicy, (s) => {
          if (s.enemies.length > maxEnemies) maxEnemies = s.enemies.length;
          if (evoAt < 0 && s.stats.evolutions.length) evoAt = s.time;
          if (s.time >= nextMark) {
            marks.push(`${nextMark / 60}m:L${s.hero.level}/hp${Math.round(s.hero.hp)}/n${s.enemies.length}`);
            nextMark += 60;
          }
          if (bossStart < 0 && s.boss) bossStart = s.time;
        });
        const sum = sim.summary();
        const dmg = Object.entries(sum.damageBy)
          .sort((a, b) => (b[1] as number) - (a[1] as number))
          .map(([k, v]) => `${k}:${Math.round((v as number) / 1000)}k`)
          .join(' ');
        console.log(
          `${starter} seed${seed}: ${r.phase} t=${r.time.toFixed(0)}s L${r.level} first=${r.firstLevelAt.toFixed(0)}s evo=${evoAt.toFixed(0)} ` +
            `boss=${bossStart < 0 ? '-' : (r.time - BOSS_TIME).toFixed(0) + 's'} maxN=${maxEnemies} taken=${sum.damageTaken} [${Object.entries(sum.takenBy).map(([k, v]) => k + ':' + Math.round(v as number)).join(' ')}] kills=${sum.kills}\n   ${marks.join(' ')}\n   ${dmg}\n   build: ${sum.skills.map((s) => s.id + s.tier + (s.evolved ? '*' : '')).join(' ')} | ${sum.passives.map((p) => p.id + p.lv).join(' ')}`,
        );
      }
    }
  }, 600000);
});

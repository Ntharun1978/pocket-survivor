// Balance detail for the Rimepass, not a test: RIME_DBG=1 npx vitest run tests/report/rimedbg
import { describe, it } from 'vitest';
import { greedyPolicy, runBot } from '../../src/sim/bot';
import { Sim } from '../../src/sim/sim';
import { rs } from '../../src/modes/rimepass/state';

describe.skipIf(!process.env.RIME_DBG)('rimepass detail', () => {
  it('bot climbs, with what happened where', () => {
    const starters = (process.env.STARTERS ?? 'emberleash,rimepick,thawburst').split(',');
    const seeds = (process.env.SEEDS ?? '1,2,3').split(',').map(Number);
    const max = Number(process.env.MAXT ?? 1500);
    const brief = !!process.env.BRIEF;
    let wins = 0;
    let n = 0;
    for (const starter of starters) {
      for (const seed of seeds) {
        const sim = new Sim({ mode: 'rimepass', seed, difficulty: Number(process.env.DIFF ?? 0) });
        sim.chooseStarter(starter);
        const st = rs(sim);
        const log = (sim.director as any).log as string[];
        let seen = 0;
        let lastHp = sim.hero.hp;
        let taken: Record<string, number> = {};
        let prevTaken: Record<string, number> = {};
        const lines: string[] = [];
        const recent: string[] = [];
        let bossHp = '';
        const r = runBot(sim, max, greedyPolicy, (s) => {
          if (log.length > seen) {
            const now: Record<string, number> = { ...(s.stats.takenBy as any) };
            const d = Object.entries(now).map(([k, v]) => [k, Math.round(v - (prevTaken[k] ?? 0))] as const).filter(([, v]) => v > 0).map(([k, v]) => k + ':' + v).join(' ');
            prevTaken = now;
            lines.push(`  ${s.time.toFixed(0)}s ${log[seen]} hp=${Math.round(s.hero.hp)}/${s.hero.maxHp} heat=${Math.round(st.wain.heat)} L${s.hero.level} | before: ${d}`);
            seen = log.length;
          }
          if (s.hero.hp < lastHp - 0.5) {
            recent.push(`${s.time.toFixed(1)}:-${Math.round(lastHp - s.hero.hp)}`);
            if (recent.length > 14) recent.shift();
          }
          lastHp = s.hero.hp;
          if (s.boss) bossHp = `${s.boss.kind} ${Math.round((s.boss.hp / s.boss.maxHp) * 100)}%`;
        });
        void taken;
        n++;
        if (r.phase === 'victory') wins++;
        const sum = sim.summary();
        const evo = sum.skills.filter((k) => k.evolved).map((k) => k.id).join(',');
        process.stderr.write(`\n${starter} ${seed}: ${r.phase} ${r.time.toFixed(0)}s L${r.level} u=${Math.round(st.wain.u)} fights=${st.fightDone} heatMin=${Math.round(st.heatMin)} boss=${bossHp} evo=${evo} build=${sum.skills.map((k) => k.id + k.tier + (k.evolved ? '*' : '')).join(' ')} | ${sum.passives.map((p) => p.id + p.lv).join(' ')}\n`);
        if (brief) process.stderr.write(lines.filter((l) => /tarn|leg3|cairn|leg5|coil/.test(l)).map((l) => l.split(' hp=')[0].trim()).join(' ') + ` end ${r.time.toFixed(0)}s\n`);
        if (!brief) process.stderr.write(lines.join('\n') + `\n  last hits: ${recent.join(' ')}\n  taken: ${Object.entries(sum.takenBy).map(([k, v]) => k + ':' + Math.round(v as number)).join(' ')}\n  dmg: ${Object.entries(sum.damageBy).map(([k, v]) => k + ':' + Math.round(v as number)).join(' ')}\n`);
      }
    }
    process.stderr.write(`\nvictories ${wins}/${n}\n`);
  }, 900000);
});

// Boss Rush report: whole descents (or one ward from a level-select draft) played by the bot.
//   BOSSRUN=1 npx vitest run tests/report/bossrun.test.ts
//   SEEDS=1,2  STARTERS=storm,wick  START=1 (ward to begin at)  ONLY=1 (stop after that ward)  MORTAL=1 (defeat counts)
// Without MORTAL the hero is kept alive, so every fight's length is measured even where the bot plays badly.
// Platform: Node on the cloud machine (pure simulation, no rendering).
import { describe, it } from 'vitest';
import { ALL_LEVELS, LEVELS } from '../../src/modes/bossrush/levels';
import { brGo, brWaiting } from '../../src/modes/bossrush/rules';
import { br } from '../../src/modes/bossrush/state';
import '../../src/modes/rules';
import { bossPolicy, botInput } from '../../src/sim/bot';
import { Sim } from '../../src/sim/sim';
import type { Input, SkillId } from '../../src/sim/types';

const E = process.env;
const seeds = (E.SEEDS || '1,2').split(',').map(Number);
const starters = (E.STARTERS || 'storm,moths,wick').split(',') as SkillId[];
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

describe.skipIf(!E.BOSSRUN)('boss rush report', () => {
  for (const starter of starters)
    for (const seed of seeds)
      it(`${starter} seed ${seed}`, () => {
        LEVELS.splice(0, LEVELS.length, ...ALL_LEVELS);
        const sim = new Sim({ seed, mode: 'bossrush', modeData: { start: Number(E.START || 1) } });
        sim.chooseStarter(starter);
        const st = br(sim);
        const input: Input = { mx: 0, my: 0 };
        const rows: string[] = [];
        let hurt = 0;
        let done = 0;
        let hp = sim.hero.hp;
        let evo = '';
        const line = (lost: string) => {
          const lv = st.level!;
          const f = st.fights[st.fights.length - 1];
          const b = sim.boss;
          const [lo, hi] = lv.targetTime;
          const t = f && f.level === lv.level ? f.time : (st.fight?.t ?? 0);
          rows.push(
            `  ${String(lv.level).padStart(2)} ${lv.id.padEnd(9)} ${mmss(t)}${t < lo ? ' FAST' : t > hi ? ' SLOW' : '     '} (want ${mmss(lo)}-${mmss(hi)}) hits ${String(st.fightHits).padStart(3)} hurt ${String(Math.round(hurt)).padStart(4)} L${sim.hero.level}${evo ? ' evo:' + evo : ''}${lost}${b ? ` boss at ${Math.round((100 * b.hp) / b.maxHp)}%` : ''}`,
          );
        };
        let guard = 0;
        while (guard++ < 60 * 60 * 60) {
          if (sim.phase === 'levelup') {
            sim.chooseCard(bossPolicy(sim.cards, sim));
            hp = sim.hero.hp;
            continue;
          }
          if (sim.phase !== 'playing') break;
          if (E.TRACE && st.fight && sim.tick % 1500 === 0) rows.push(`      ${st.fight.level.id} ${st.fight.t.toFixed(0)}s ${Math.round((100 * (sim.boss?.hp ?? 0)) / (sim.boss?.maxHp ?? 1))}% ${sim.hero.skills.map((s) => s.id + s.tier).join(' ')} | ${Object.entries(sim.hero.passives).map(([k, v]) => k + v).join(' ')} | ${Object.entries(sim.stats.damageBy).map(([k, v]) => k + Math.round(v as number)).join(' ')}`);
          if (st.fights.length > done) {
            done = st.fights.length;
            evo = sim.stats.evolutions.join('+');
            line('');
            hurt = 0;
            if (E.ONLY) break;
          }
          if (brWaiting(sim)) brGo(sim);
          if (sim.tick % 4 === 0) botInput(sim, input);
          sim.step(1 / 60, input);
          sim.events.length = 0;
          if (sim.hero.hp < hp) hurt += hp - sim.hero.hp;
          if (!E.MORTAL && sim.hero.hp < sim.hero.maxHp * 0.5) sim.hero.hp = sim.hero.maxHp;
          hp = sim.hero.hp;
          if (st.fight && st.fight.t > 600) {
            line(' STUCK');
            break;
          }
        }
        if (st.fights.length > done) line('');
        if (sim.phase === 'defeat') line(' DIED');
        const by = Object.entries(sim.stats.damageBy).sort((a, b) => (b[1] as number) - (a[1] as number)).slice(0, 7).map(([k, v]) => `${k}:${Math.round((v as number) / 1000)}k`).join(' ');
        console.log(`${starter} seed ${seed}: ${sim.phase} ${mmss(sim.time)}\n${rows.join('\n')}\n  ${by}\n  ${sim.hero.skills.map((s) => s.id + s.tier + (s.evolved ? '*' : '')).join(' ')} | ${Object.entries(sim.hero.passives).map(([k, v]) => k + v).join(' ')}`);
      }, 300_000);
});

// The v2 screenshot set for Mode 2 (the Rimepass), taken from ordinary bot-played climbs: the bot
// only steers and picks cards, nothing is staged and nothing is given to the hero. Each frame is
// caught on a game event (an attack being marked, a phase beginning) and frozen for the shot.
// If a climb ends in defeat, its results screen is kept as the defeat shot and the next seed
// carries on with the shots still missing.
// Platform: headless Chromium on the cloud machine, dev bundle (dist-dev). NOT Android captures.
//   node tools/v2-shots.mjs <outDir> [starterIndex] [seed,seed,...] [only:prefix,prefix]
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './drive.mjs';

const out = path.resolve(process.argv[2] || '../docs/screenshots/v2');
const starter = Number(process.argv[3] || 0);
const seeds = (process.argv[4] || '4,2,8,12,1').split(',').map(Number);
const only = process.argv[5] ? process.argv[5].replace('only:', '').split(',') : null;
fs.mkdirSync(out, { recursive: true });
const f = (n) => path.join(out, n + '.png');
const have = (n) => fs.existsSync(f(n));
const SAVE = { v: 2, lastMode: 'rimepass', modes: { gloamfen: { coachDone: true }, rimepass: { coachDone: true } } };

const state = (g) => g.page.evaluate(() => {
  const G = window.__ww.game;
  const s = G.sim;
  const m = s.ms;
  return {
    t: s.time, screen: G.screen, phase: s.phase, level: s.hero.level, enemies: s.enemies.length, u: m ? m.wain.u : 0, fight: m ? m.fight : '',
    boss: s.boss ? s.boss.hp / s.boss.maxHp : null, bossKind: s.boss ? s.boss.kind : '', gift: !!(s.cards && s.cards[0] && s.cards[0].kind === 'gift'),
    evolved: s.hero.skills.filter((k) => k.evolved).map((k) => k.id), tiers: Object.fromEntries(s.hero.skills.map((k) => [k.id, k.tier])),
    kinds: [...new Set(s.enemies.map((e) => e.kind))], white: m ? m.white : 0, steal: m ? m.stealT : 0, warm: m ? m.warm : true, rime: m ? m.rime : 0,
  };
});

// what to catch, in no fixed order: `when` says the moment has come, `ev` is the event to freeze on
// (count-th occurrence, `d` seconds after it), `max` how long to wait for it at normal speed.
const STAGES = [
  { n: '04-early-combat', when: (s) => s.t > 14 && s.enemies >= 6, ev: 'death', d: 0.06, max: 15000 },
  { n: '05-out-in-the-cold', when: (s) => s.t > 30 && !s.warm && s.rime > 25, shot: true },
  { n: '06-emberleash-flare', when: (s) => (s.tiers.emberleash ?? 0) >= 3 && s.enemies >= 5 && !s.fight, ev: 'm:flare', d: 0.12, max: 9000 },
  { n: '07-cinderthief-on-the-wain', when: (s) => s.u > 640 && s.kinds.includes('thief'), ev: 'm:latch', d: 0.7, max: 30000 },
  { n: '08-hailcaller', when: (s) => s.u > 1320 && s.kinds.includes('caller'), ev: 'm:hailCall', d: 0.95, max: 30000 },
  { n: '10-rimeskaters-and-black-ice', when: (s) => s.u > 2350 && s.kinds.includes('skater'), ev: 'm:skPass', d: 0.35, max: 30000 },
  { n: '11-whiteout', when: (s) => s.white > 0, wait: 7000, shot: true },
  { n: '12-elite-quencher-inhale', when: (s) => s.kinds.includes('quencher'), ev: 'm:inhale', d: 1.3, max: 30000 },
  { n: '13-tarnmother-arrives', when: (s) => s.bossKind === 'tarnmother' && s.boss > 0.97, wait: 1700, shot: true },
  { n: '14-tarnmother-breach', when: (s) => s.bossKind === 'tarnmother' && s.boss < 0.95, ev: 'm:tarnBreach', d: 0.3, max: 30000 },
  { n: '15-tarnmother-undertow', when: (s) => s.bossKind === 'tarnmother' && s.boss < 0.62, ev: 'm:hole', count: 3, d: 0.4, max: 30000 },
  { n: '17-wind-and-galewings', when: (s) => s.u > 4500 && s.kinds.includes('wing') && !s.fight, ev: 'm:wingMark', d: 0.7, max: 40000 },
  { n: '18-bergback-stomp', when: (s) => s.kinds.includes('bergback') && !s.fight, ev: 'm:bergStomp', d: 0.7, max: 40000 },
  { n: '19-avalanche', when: (s) => s.u > 5150 && s.u < 5600, ev: 'm:avalLane', count: 2, d: 1.6, max: 40000 },
  { n: '21-driftmaw-wakes', when: (s) => s.u > 6500 && s.u < 8300, ev: 'm:mawSteam', d: 1.0, max: 40000 },
  { n: '22-elite-whitestag', when: (s) => s.kinds.includes('stag'), ev: 'm:stagCharge', count: 2, d: 0.5, max: 40000 },
  { n: '23-auld-cairn-boulders', when: (s) => s.bossKind === 'auldcairn' && s.boss < 0.99, ev: 'm:cairnThrow', d: 1.3, max: 40000 },
  { n: '24-auld-cairn-roll', when: (s) => s.bossKind === 'auldcairn' && s.boss < 0.9, ev: 'm:cairnRollMark', d: 0.6, max: 40000 },
  { n: '25-auld-cairn-steals-the-fire', when: (s) => s.bossKind === 'auldcairn' && s.steal > 0, wait: 2600, shot: true },
  { n: '26-late-combat', when: (s) => s.u > 8900 && s.u < 9330 && s.enemies >= 16, ev: 'death', d: 0.06, max: 9000 },
  { n: '27-winter-coil-entrance', when: (s) => s.bossKind === 'vhaldrim' && s.boss > 0.995, wait: 2300, shot: true },
  { n: '28-winter-coil-phase1-frost-breath', when: (s) => s.bossKind === 'vhaldrim' && s.boss > 0.67, ev: 'm:coilBreath', d: 0.9, max: 60000 },
  { n: '29-winter-coil-phase1-brazier', when: (s) => s.bossKind === 'vhaldrim' && s.boss > 0.4, ev: 'm:coilBurn', d: 0.4, max: 60000 },
  { n: '30-winter-coil-phase2-lunge', when: (s) => s.bossKind === 'vhaldrim' && s.boss < 0.655 && s.boss > 0.34, ev: 'm:coilLungeMark', d: 1.0, max: 60000 },
  { n: '31-winter-coil-phase2-eggs', when: (s) => s.bossKind === 'vhaldrim' && s.boss < 0.655 && s.boss > 0.34, ev: 'm:coilEgg', d: 1.2, max: 60000 },
  { n: '32-winter-coil-phase3-stillwinter-warning', when: (s) => s.bossKind === 'vhaldrim' && s.boss < 0.34, ev: 'm:stillWarn', d: 3.1, max: 60000 },
  { n: '33-winter-coil-phase3-burrow', when: (s) => s.bossKind === 'vhaldrim' && s.boss < 0.3, ev: 'm:coilEruptMark', count: 2, d: 0.6, max: 60000 },
  { n: 'evolved-sunwheel', when: (s) => s.evolved.includes('emberleash') && s.enemies >= 6 && !s.fight, ev: 'm:flare', d: 0.15, max: 9000 },
  { n: 'evolved-geyser-heart', when: (s) => s.evolved.includes('thawburst') && s.enemies >= 5, ev: 'm:geyser', d: 0.25, max: 40000 },
  { n: 'skill-rimepick-smash', when: (s) => (s.tiers.rimepick ?? 0) >= 3 && s.enemies >= 4, ev: 'm:swing', count: 3, d: 0.08, max: 9000 },
  { n: 'skill-thawburst-release', when: (s) => (s.tiers.thawburst ?? 0) >= 1 && s.enemies >= 5 && s.t > 20, ev: 'm:thaw', d: 0.12, max: 30000 },
  { n: 'skill-coalpot', when: (s) => (s.tiers.coalpot ?? 0) >= 1 && s.enemies >= 4, ev: 'm:pot', d: 2.2, max: 20000 },
  { n: 'synergy-web-of-embers', when: (s) => (s.tiers.coalpot ?? 0) >= 1 && (s.tiers.emberleash ?? 0) >= 1 && s.enemies >= 3, ev: 'm:web', d: 0.6, max: 20000 },
];
const wanted = (n) => !have(n) && (!only || only.some((p) => n.startsWith(p)));

async function climb(seed) {
  const g = await launch({ width: 412, height: 915, dsf: 2, save: SAVE });
  const log = [];
  await g.wait(1200);
  if (wanted('01-mode-selection')) await g.shot(f('01-mode-selection'));
  await g.hooks({ seed });
  await g.enter('rimepass');
  await g.wait(400);
  if (wanted('02-starter-choice')) await g.shot(f('02-starter-choice'));
  await g.page.locator('.card').nth(starter).tap();
  await g.wait(900);
  if (wanted('03-the-pass-and-the-emberwain')) await g.shot(f('03-the-pass-and-the-emberwain'));
  await g.hooks({ bot: true, autoCards: true, speed: 1 });
  const fast = only ? 8 : 5;
  let speed = 1;
  const setSpeed = async (v) => { if (v !== speed) { speed = v; await g.hooks({ speed: v }); } };
  const t0 = Date.now();
  let s = await state(g);
  let giftShot = !wanted('09-waystone-gift');
  let cardShot = !wanted('level-up-cards');
  while (Date.now() - t0 < 1500000) {
    s = await state(g);
    if (s.screen === 'results') break;
    if (s.phase === 'victory' || s.phase === 'defeat') {
      await setSpeed(1);
      if (s.phase === 'victory' && wanted('34-victory-the-skyhearth-lit')) { await g.wait(4200); await g.shot(f('34-victory-the-skyhearth-lit')); }
      if (s.phase === 'defeat' && wanted('36-defeat')) { await g.wait(700); await g.shot(f('36-defeat')); }
      await g.wait(300);
      continue;
    }
    // the first card choices of each kind are shot before the bot takes one
    if ((!giftShot && s.u > 2100 && s.u < 2260) || (!cardShot && s.level >= 3)) {
      await g.hooks({ autoCards: false });
      const end = Date.now() + 60000;
      for (;;) {
        s = await state(g);
        if (s.screen === 'cards' || s.screen === 'results' || Date.now() > end) break;
        await g.wait(60);
      }
      if (s.screen === 'cards') {
        await g.wait(900);
        if (s.gift && !giftShot) { await g.shot(f('09-waystone-gift')); giftShot = true; }
        else if (!s.gift && !cardShot) { await g.shot(f('level-up-cards')); cardShot = true; }
        await g.page.locator('.card').nth(0).tap();
        await g.wait(350);
      }
      await g.hooks({ autoCards: true });
      continue;
    }
    const st = STAGES.find((x) => wanted(x.n) && x.when(s));
    if (st) {
      await setSpeed(1);
      if (st.shot) {
        if (st.wait) await g.wait(st.wait);
        await g.shot(f(st.n));
      } else await g.catch(f(st.n), st.ev, st.count ?? 1, st.d, false, st.max);
      const now = await state(g);
      // a catch that timed out shows an ordinary moment, not the event: drop it and try again later
      if (now.screen !== 'run' && !st.shot) fs.rmSync(f(st.n), { force: true });
      log.push(`${st.n} at ${s.t.toFixed(0)} s, height ${Math.round(s.u)}`);
      continue;
    }
    // nothing to catch right now: hurry, unless a wanted moment is close
    const near = STAGES.some((x) => wanted(x.n) && !x.shot && x.when({ ...s, enemies: 99 }));
    await setSpeed(near ? 2 : fast);
    await g.wait(120);
  }
  await setSpeed(1);
  s = await state(g);
  for (let i = 0; i < 80 && s.screen !== 'results'; i++) { await g.wait(250); s = await state(g); }
  await g.wait(1500);
  const won = s.phase === 'victory';
  if (won && wanted('35-results-victory')) await g.shot(f('35-results-victory'));
  if (!won && wanted('37-results-defeat')) await g.shot(f('37-results-defeat'));
  log.push(`climb ended: ${s.phase} at ${s.t.toFixed(0)} s, level ${s.level}, height ${Math.round(s.u)}`);
  const errors = g.errors.slice();
  await g.browser.close();
  return { won, log, errors };
}

for (const seed of seeds) {
  const r = await climb(seed);
  console.log(JSON.stringify({ platform: 'headless Chromium, cloud machine, dev bundle', seed, starter, ...r }));
  const left = STAGES.filter((x) => wanted(x.n) && !/^(evolved|skill|synergy)/.test(x.n)).map((x) => x.n);
  if (!left.length && (only || (have('35-results-victory') && have('37-results-defeat')))) break;
  console.log('still missing:', left.join(', '));
}

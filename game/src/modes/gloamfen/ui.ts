// What the menus say about the Gloamfen: strings, achievements and its card illustration.
// Nothing here needs the renderer, so tests can read it in Node.
import { glow, linear, seeded, withAlpha } from '../../art/draw';
import { P } from '../../art/palette';
import { GLOAM_FIRST } from '../../art/sprites';
import { drawWick, stamp } from '../../art/wick2d';
import { BOSS_TIME, PASSIVES, SKILLS, STARTERS } from '../../sim/data';
import type { ModeUi } from '../types';
import { WORLD_SPRITES } from './art/world';

// The static part of the card illustration is painted once per size.
let still: HTMLCanvasElement | null = null;

function paintStill(w: number, h: number, px: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * px);
  cv.height = Math.round(h * px);
  const c = cv.getContext('2d')!;
  c.scale(px, px);
  const rnd = seeded(77);
  c.fillStyle = linear(c, 0, 0, 0, h, [
    [0, P.night0],
    [0.5, P.night2],
    [1, P.fen0],
  ]);
  c.fillRect(0, 0, w, h);
  // the hollow moon
  const mx = w * 0.8;
  const my = h * 0.26;
  const mr = h * 0.15;
  c.globalCompositeOperation = 'lighter';
  glow(c, mx, my, mr * 3.2, P.violet, 0.35);
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#d9d2ff';
  c.beginPath();
  c.arc(mx, my, mr, 0, 7);
  c.fill();
  c.fillStyle = P.night1;
  c.beginPath();
  c.arc(mx - mr * 0.18, my - mr * 0.05, mr * 0.72, 0, 7);
  c.fill();
  // far reeds, then the black water and the near bank
  const ground = h * 0.7;
  c.fillStyle = P.fen1;
  for (let i = 0; i < 60; i++) {
    const x = rnd() * w;
    const hh = 12 + rnd() * 26;
    c.fillRect(x, ground - hh, 1.6, hh);
  }
  c.fillStyle = linear(c, 0, ground, 0, h, [
    [0, P.fen1],
    [1, P.night0],
  ]);
  c.fillRect(0, ground, w, h - ground);
  for (let i = 0; i < 9; i++) {
    const x = (i + 0.2 + rnd() * 0.6) * (w / 9);
    stamp(c, i % 2 ? WORLD_SPRITES.reeds_a : WORLD_SPRITES.reeds_b, x, ground + 6 + rnd() * 30, 0.8 + rnd() * 0.5, 0, rnd() < 0.5);
  }
  stamp(c, WORLD_SPRITES.stone_a, w * 0.14, h * 0.92, 1.1);
  stamp(c, WORLD_SPRITES.lamp_on, w * 0.26, ground + 22, 1.05);
  stamp(c, WORLD_SPRITES.lamp_off, w * 0.9, ground + 30, 0.95);
  return cv;
}

function preview(c: CanvasRenderingContext2D, w: number, h: number, t: number, px: number): void {
  if (!still || still.width !== Math.round(w * px) || still.height !== Math.round(h * px)) still = paintStill(w, h, px);
  c.drawImage(still, 0, 0, w, h);
  const ground = h * 0.7;
  // the Gloam waits just outside the light
  for (const [fx, fy, s, ph] of [
    [0.06, 0.2, 1.0, 0],
    [0.62, 0.12, 0.85, 1.7],
    [0.74, 0.25, 1.1, 3.1],
  ]) {
    const bob = Math.sin(t * 1.3 + ph) * 2;
    c.globalAlpha = 0.9;
    stamp(c, Math.floor(t * 3 + ph) % 2 ? GLOAM_FIRST.shade_a : GLOAM_FIRST.shade_b, w * fx + 20, ground + h * fy + bob + 16, s, 0, fx < 0.4);
    c.globalAlpha = 1;
  }
  c.globalCompositeOperation = 'lighter';
  const fl = 0.9 + Math.sin(t * 7) * 0.05 + Math.sin(t * 13.7) * 0.04;
  glow(c, w * 0.26 + 8, ground - 30, 46 * fl, P.amber2, 0.55);
  // fireflies
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + t * (0.12 + (i % 3) * 0.05);
    const x = ((i * 0.137 + 0.05 + Math.sin(a) * 0.04 + t * 0.006 * ((i % 2) * 2 - 1)) % 1 + 1) % 1;
    const y = 0.35 + ((i * 0.31) % 0.5) + Math.cos(a * 1.3) * 0.05;
    const blink = Math.max(0, Math.sin(t * 1.9 + i * 2.1));
    glow(c, x * w, y * h, 5 + blink * 4, P.mint, 0.25 + blink * 0.6);
  }
  c.globalCompositeOperation = 'source-over';
  drawWick(c, w * 0.47, ground + 34, 1.25, t);
  // a soft frame of night so the title above the picture stays readable
  c.fillStyle = linear(c, 0, 0, 0, h * 0.4, [
    [0, withAlpha(P.night0, 0.55)],
    [1, withAlpha(P.night0, 0)],
  ]);
  c.fillRect(0, 0, w, h * 0.4);
}

export const GLOAMFEN_UI: ModeUi = {
  title: 'The Gloamfen',
  kicker: 'Hold the clearing until dawn',
  description: 'One long night in a drowned fen. The Gloam closes in from every side, and at ten minutes the Hollow Moon comes for your lantern.',
  difficulty: 'Standard',
  difficultyPips: 2,
  playLabel: 'Light the lantern',
  journal: 'Grimoire',
  bossName: 'Noctua, the Hollow Moon',
  bossShort: 'Noctua',
  midBossCount: 0,
  words: {
    run: 'Night',
    runs: 'Nights',
    victory: 'Dawn',
    victories: 'Dawns',
    bestTime: 'Longest night',
    fastest: 'Fastest dawn',
    kills: 'Banished',
    giveUp: 'Give up the night',
    pausedSub: 'The night waits for you.',
    replayWin: 'Another night',
    replayLoss: 'Relight',
  },
  starterTitle: 'Choose your first light',
  starterSub: 'Nothing stirs until you choose. More powers come as you grow.',
  coach: [
    'Touch anywhere and drag to walk',
    'Your powers strike on their own. Keep moving.',
    'Gather the crystals that fall to grow stronger',
    'Pink marks show where danger will land. Step out of them.',
  ],
  resultsTitle: (s) => (s.victory ? 'Dawn breaks' : 'The lantern gutters'),
  resultsSub: (s) =>
    s.victory ? 'Noctua is put out. The Gloamfen sleeps until tomorrow.' : s.time >= BOSS_TIME ? 'The Hollow Moon still hangs over the fen.' : 'The Gloam closes in. Another night, lamplighter.',
  resultsStats: (s) => [
    ['Elites felled', String(s.eliteKills)],
    ['Lamps relit', `${s.lamps} / ${s.lampTotal}`],
  ],
  sources: {
    flashfire: { name: 'Flashfire', icon: 'flask' },
    shatter: { name: 'Shatter', icon: 'bell' },
  },
  phaseBanner: (_kind, phase) => (phase === 2 ? ['Eclipse', 'The moon dives. Watch the pink line.'] : phase === 3 ? ['Hollow', 'It anchors and sweeps its beams'] : null),
  bossBar: () => ({ name: 'Noctua, the Hollow Moon', ticks: [0.65, 0.3] }),
  achievements: [
    { id: 'dawn', name: 'First Dawn', text: 'Put out the Hollow Moon.', icon: 'kindle', test: (m) => m.victories > 0 },
    ...STARTERS.map((id) => ({
      id: 'evo_' + id,
      name: SKILLS[id].evoName,
      text: `Evolve ${SKILLS[id].name} (Tier 5 with ${PASSIVES[SKILLS[id].evoWith!].name}).`,
      icon: id + '_evo',
      test: (m: { evolutions: string[] }) => m.evolutions.includes(id),
    })),
    { id: 'shatter', name: 'Shatter', text: 'Break a chilled foe with lightning.', icon: 'bell', test: (m) => m.secrets.includes('shatter') },
    { id: 'flashfire', name: 'Flashfire', text: 'Set burning oil off with lightning.', icon: 'flask', test: (m) => m.secrets.includes('flashfire') },
    { id: 'three_lights', name: 'Three Lights', text: 'See the dawn with each of the three starting powers.', icon: 'gather', test: (m) => STARTERS.every((id) => (m.starterWins[id] ?? 0) > 0) },
    { id: 'all_lamps', name: 'Every Lamp Burns', text: 'Relight all 22 lamps in one night.', icon: 'hearth', test: (_m, r) => !!r && r.lampTotal > 0 && r.lamps >= r.lampTotal },
  ],
  secrets: [
    ['shatter', 'Shatter', 'Lightning that lands on a chilled or frozen foe bursts the ice for half again the damage.', 'Something happens when the storm meets the cold.', 'bell'],
    ['flashfire', 'Flashfire', 'Lightning that lands in a Cinder Flask pool detonates it in a wide blue blast.', 'Something happens when the storm meets burning oil.', 'flask'],
  ],
  unlock: ['second_thoughts', 'Second Thoughts', 'Once a night, redraw the three cards you are offered.', 'See one dawn to earn a card redraw every night.'],
  runSecrets: (s) => [...(s.flashfires > 0 ? ['flashfire'] : []), ...(s.shatters > 0 ? ['shatter'] : [])],
  preview,
  simOptions: (m) => ({ rerolls: m.unlocks.includes('second_thoughts') ? 1 : 0 }),
  clockLate: (sim) => sim.time >= BOSS_TIME - 60 && sim.time < BOSS_TIME,
};

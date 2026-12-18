// What the menus say about the Rimepass: strings, achievements, its card
// illustration and its own HUD. Nothing here needs the renderer.
import { glow, linear, seeded, withAlpha } from '../../art/draw';
import { iconCanvas } from '../../art/icons';
import { drawWick, stamp } from '../../art/wick2d';
import { PASSIVES, SKILLS } from '../../sim/data';
import type { Sim } from '../../sim/sim';
import type { ModeUi } from '../types';
import { RIME_ENEMY_SPRITES } from './art/enemies';
import './art/icons';
import { RP } from './art/palette';
import { RIME_WORLD_SPRITES as W } from './art/world';
import { LEGS, LEG_NAMES, RIME, ROAD } from './data';
import { rs } from './state';

// ------------------------------------------------------------- illustration

let still: HTMLCanvasElement | null = null;

function paintStill(w: number, h: number, px: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * px);
  cv.height = Math.round(h * px);
  const c = cv.getContext('2d')!;
  c.scale(px, px);
  const rnd = seeded(41);
  // a paling sky over the pass
  c.fillStyle = linear(c, 0, 0, 0, h, [
    [0, '#5a78b8'],
    [0.34, '#a9c0e6'],
    [0.5, RP.skyGlow],
    [0.56, '#dfe9f7'],
    [1, '#a9bfe2'],
  ]);
  c.fillRect(0, 0, w, h);
  const horizon = h * 0.54;
  // far peaks, the summit with its dead hearth
  const peak = (x0: number, x1: number, top: number, col: string) => {
    c.beginPath();
    c.moveTo(x0, horizon + 4);
    const mid = (x0 + x1) / 2;
    c.lineTo(mid - (x1 - x0) * 0.08, top);
    c.lineTo(mid + (x1 - x0) * 0.06, top + (horizon - top) * 0.16);
    c.lineTo(x1, horizon + 4);
    c.closePath();
    c.fillStyle = col;
    c.fill();
  };
  peak(-w * 0.1, w * 0.5, h * 0.2, '#7f97c8');
  peak(w * 0.3, w * 1.1, h * 0.1, '#6c86be');
  // snow on the high peak
  c.beginPath();
  c.moveTo(w * 0.66, h * 0.1);
  c.lineTo(w * 0.57, h * 0.25);
  c.lineTo(w * 0.63, h * 0.22);
  c.lineTo(w * 0.68, h * 0.27);
  c.lineTo(w * 0.73, h * 0.21);
  c.lineTo(w * 0.8, h * 0.26);
  c.closePath();
  c.fillStyle = '#eef5ff';
  c.fill();
  // the snowfield and the road winding up it
  c.fillStyle = linear(c, 0, horizon, 0, h, [
    [0, '#cfdcf2'],
    [1, '#9fb6de'],
  ]);
  c.fillRect(0, horizon, w, h - horizon);
  c.beginPath();
  c.moveTo(w * 0.3, h);
  c.bezierCurveTo(w * 0.42, h * 0.8, w * 0.72, h * 0.74, w * 0.6, h * 0.62);
  c.bezierCurveTo(w * 0.54, h * 0.57, w * 0.64, horizon, w * 0.66, horizon);
  c.lineTo(w * 0.68, horizon);
  c.bezierCurveTo(w * 0.68, h * 0.58, w * 0.62, h * 0.6, w * 0.7, h * 0.66);
  c.bezierCurveTo(w * 0.9, h * 0.8, w * 0.72, h * 0.9, w * 0.66, h);
  c.closePath();
  c.fillStyle = withAlpha('#5673ad', 0.22);
  c.fill();
  for (let i = 0; i < 7; i++) {
    const x = (i + 0.15 + rnd() * 0.5) * (w / 7);
    if (x > w * 0.36 && x < w * 0.7) continue;
    const y = horizon + 18 + rnd() * 26;
    stamp(c, rnd() < 0.5 ? W.pine_a : W.pine_b, x, y, 0.5 + rnd() * 0.2, 0, rnd() < 0.5);
  }
  stamp(c, W.rock_big, w * 0.06, h * 0.99, 0.9);
  stamp(c, W.pine_a, w * 0.93, h * 1.02, 1.05);
  stamp(c, W.cairn_a, w * 0.8, h * 0.86, 0.8);
  return cv;
}

/** The Emberwain, assembled from its sprite parts. `step` drives the legs. */
function drawWain(c: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, step: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  stamp(c, W.wain_shadow, 0, 3);
  const gait = [0, Math.PI, Math.PI, 0];
  const hips = [-22, -14, 12, 18];
  for (let k = 0; k < 4; k++) stamp(c, W.wain_leg, hips[k], -28 - Math.max(0, Math.cos(step + gait[k])) * 3, 1, -Math.sin(step + gait[k]) * 0.38);
  const bob = Math.abs(Math.sin(step)) * 2.2;
  c.translate(0, -27 - bob);
  stamp(c, [W.wain_fire_a, W.wain_fire_b, W.wain_fire_c][Math.floor(t * 9) % 3], 9, -110, 1.05 + Math.sin(t * 17) * 0.06);
  stamp(c, W.wain_chimney, 6, -69);
  stamp(c, W.wain_body, 0, 0);
  stamp(c, W.wain_lantern, 36.5, -56.5, 1, Math.sin(t * 2.2 + step * 0.5) * 0.3);
  c.restore();
}

function preview(c: CanvasRenderingContext2D, w: number, h: number, t: number, px: number): void {
  if (!still || still.width !== Math.round(w * px) || still.height !== Math.round(h * px)) still = paintStill(w, h, px);
  c.drawImage(still, 0, 0, w, h);
  const gx = w * 0.5;
  const gy = h * 0.84;
  // the ring of firelight on the snow
  const fl = 1 + Math.sin(t * 7) * 0.02 + Math.sin(t * 13.1) * 0.015;
  c.save();
  c.translate(gx, gy);
  c.scale(1, 0.34);
  glow(c, 0, 0, w * 0.44 * fl, RP.fire2, 0.5);
  c.beginPath();
  c.arc(0, 0, w * 0.34 * fl, 0, 7);
  c.lineWidth = 2.2;
  c.strokeStyle = withAlpha(RP.fire1, 0.75);
  c.stroke();
  c.restore();
  // the Rime keeps to the edge of the warmth
  for (const [fx, fy, s, ph] of [
    [0.1, 0.83, 1.1, 0],
    [0.9, 0.8, 1.0, 1.4],
    [0.2, 0.7, 0.8, 2.6],
  ]) {
    const hop = Math.max(0, Math.sin(t * 4 + ph));
    stamp(c, hop > 0.2 ? RIME_ENEMY_SPRITES.rimeling_b : RIME_ENEMY_SPRITES.rimeling_a, w * fx, h * fy - hop * 7, s, 0, fx > 0.5);
  }
  drawWain(c, gx + 22, gy + 2, 0.92, t, t * 5.2);
  drawWick(c, gx - 46, gy + 12, 1.12, t, false);
  // falling snow
  c.fillStyle = '#ffffff';
  for (let i = 0; i < 34; i++) {
    const sp = 0.05 + (i % 5) * 0.012;
    const x = (((i * 0.173 + 0.1 - t * sp * 0.4 + Math.sin(t * 0.8 + i) * 0.01) % 1) + 1) % 1;
    const y = (((i * 0.311 + t * sp) % 1) + 1) % 1;
    c.globalAlpha = 0.5 + (i % 3) * 0.2;
    c.beginPath();
    c.arc(x * w, y * h, 0.9 + (i % 4) * 0.4, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
  // a little dusk at the top so the title reads
  c.fillStyle = linear(c, 0, 0, 0, h * 0.42, [
    [0, withAlpha('#1c2a52', 0.6)],
    [1, withAlpha('#1c2a52', 0)],
  ]);
  c.fillRect(0, 0, w, h * 0.42);
}

// ------------------------------------------------------------------------ hud

const el = (tag: string, cls: string): HTMLElement => {
  const e = document.createElement(tag);
  e.className = cls;
  return e;
};

interface Hud {
  heat: HTMLElement;
  heatFill: HTMLElement;
  heatNum: HTMLElement;
  rime: HTMLElement;
  rimeFill: HTMLElement;
  wain: HTMLElement;
  note: HTMLElement;
  shown: { heat: number; rime: number; u: number; note: string; stage: number };
}
let hud: Hud | null = null;

function buildHud(root: HTMLElement): void {
  const wrap = el('div', 'rp-hud');
  // the road: five legs, the wain's place on it
  const road = el('div', 'rp-road');
  for (let i = 1; i < LEGS.length - 1; i++) {
    const m = el('i', 'rp-mark' + (i % 2 === 0 ? ' gate' : ''));
    m.style.left = (LEGS[i] / ROAD.total) * 100 + '%';
    road.append(m);
  }
  const summit = el('i', 'rp-summit');
  const fill = el('i', 'rp-road-fill');
  const wain = el('i', 'rp-wain');
  road.append(fill, summit, wain);
  const gauges = el('div', 'rp-gauges');
  const heat = el('div', 'rp-g rp-heat');
  const heatBar = el('div', 'rp-bar');
  const heatFill = el('i', 'rp-fill');
  heatBar.append(heatFill);
  const heatNum = el('b', 'rp-num');
  heat.append(iconCanvas('heat', 44, 'skill'), heatBar, heatNum);
  const rime = el('div', 'rp-g rp-rime');
  const rimeBar = el('div', 'rp-bar');
  const rimeFill = el('i', 'rp-fill');
  for (const f of [RIME.chilled, RIME.numb]) {
    const t = el('i', 'rp-tick');
    t.style.left = f + '%';
    rimeBar.append(t);
  }
  rimeBar.append(rimeFill);
  rime.append(iconCanvas('frost', 44, 'skill'), rimeBar);
  gauges.append(heat, rime);
  const note = el('div', 'rp-note');
  wrap.append(road, gauges, note);
  root.append(wrap);
  hud = { heat, heatFill, heatNum, rime, rimeFill, wain, note, shown: { heat: -1, rime: -1, u: -1, note: '', stage: -1 } };
  (wain as HTMLElement & { _fill?: HTMLElement })._fill = fill;
}

function updateHud(sim: Sim): void {
  if (!hud) return;
  const st = rs(sim);
  const s = hud.shown;
  const heat = Math.round(st.wain.heat);
  if (heat !== s.heat) {
    s.heat = heat;
    hud.heatFill.style.transform = `scaleX(${heat / 100})`;
    hud.heatNum.textContent = String(heat);
    hud.heat.classList.toggle('low', heat < 20);
  }
  const rime = Math.round(st.rime);
  if (rime !== s.rime) {
    s.rime = rime;
    hud.rimeFill.style.transform = `scaleX(${rime / 100})`;
    hud.rime.classList.toggle('on', rime > 0);
  }
  if (st.rimeStage !== s.stage) {
    s.stage = st.rimeStage;
    hud.rime.dataset.stage = String(st.rimeStage);
  }
  const u = Math.round((st.wain.u / ROAD.total) * 500);
  if (u !== s.u) {
    s.u = u;
    hud.wain.style.left = u / 5 + '%';
    const fill = (hud.wain as HTMLElement & { _fill?: HTMLElement })._fill;
    if (fill) fill.style.transform = `scaleX(${u / 500})`;
  }
  const k = st.coil;
  const note =
    st.rimeStage === 3
      ? 'Frostbite! Get back to the fire'
      : k && k.still > 0
        ? 'Stillwinter! Reach warmth'
        : st.stealT > 0
          ? 'Auld Cairn holds the fire'
          : st.fight === 'coil' && st.rimeStage === 0 && st.braziers.every((b) => b.lit <= 0)
            ? 'Stand by a brazier to light it'
            : st.white > 0
              ? 'Whiteout: the ring is smaller'
              : st.wain.halt === 'far' && sim.time > 2 && st.fight === '' && !sim.stats.bossDefeated
                ? 'The Emberwain waits for you'
        : st.wain.heat <= 0
          ? 'The fire is out. Find coal'
          : st.rimeStage === 2
            ? 'Numb with cold'
            : st.rimeStage === 1
              ? 'Chilled'
              : '';
  if (note !== s.note) {
    s.note = note;
    hud.note.textContent = note;
    hud.note.classList.toggle('bad', st.rimeStage === 3);
  }
}

// ------------------------------------------------------------------------- ui

const height = (n: number) => `${Math.round(n)} m`;

export const RIMEPASS_UI: ModeUi = {
  title: 'The Rimepass',
  kicker: 'Bring the fire to the summit',
  description: 'A frozen pass, and a walking hearth that follows your lantern. Stay in its ring of warmth, keep it fed with coal, and climb.',
  difficulty: 'Demanding',
  difficultyPips: 3,
  playLabel: 'Stoke the fire',
  journal: 'Waybook',
  bossName: 'Vhaldrim, the Winter Coil',
  bossShort: 'Vhaldrim',
  midBossCount: 2,
  words: {
    run: 'Climb',
    runs: 'Climbs',
    victory: 'Summit',
    victories: 'Summits',
    bestTime: 'Longest climb',
    fastest: 'Fastest summit',
    kills: 'Shattered',
    giveUp: 'Give up the climb',
    pausedSub: 'The fire waits for you.',
    replayWin: 'Climb again',
    replayLoss: 'Rekindle',
  },
  starterTitle: 'Choose what you carry',
  starterSub: 'Nothing stirs until you choose. More powers come as you climb.',
  coach: [
    'Touch anywhere and drag to walk',
    'Stay in the ring of firelight. The Emberwain only walks while you are in it.',
    'Gather crystals to grow stronger. Coal beside the road feeds the fire.',
    'Outside the ring, frost builds on you. Red marks show where danger will land.',
  ],
  resultsTitle: (s) => (s.victory ? 'The Skyhearth burns' : 'The fire goes dark'),
  resultsSub: (s) =>
    s.victory
      ? 'Winter lets go of the mountain. The light spreads down the pass.'
      : `The Rime closes over the road ${height(s.extra.height ?? 0)} up, in ${LEG_NAMES[Math.max(0, LEGS.findIndex((g) => g >= (s.extra.height ?? 0)) - 1)] ?? LEG_NAMES[4]}.`,
  resultsStats: (s) => [
    [`Height of ${ROAD.total} m`, height(s.extra.height ?? 0)],
    ['Coal fed', String(s.extra.coal ?? 0)],
    ['Heat stolen', String(s.extra.stolen ?? 0)],
    ['Caches thawed', String(s.extra.thawed ?? 0)],
  ],
  sources: {
    shock: { name: 'Thermal Shock', icon: 'shock' },
    web: { name: 'Web of Embers', icon: 'web' },
    wain: { name: 'The Emberwain', icon: 'wain' },
    brazier: { name: 'Sky-braziers', icon: 'wain' },
    flashfire: { name: 'Flashfire', icon: 'flask' },
    shatter: { name: 'Shatter', icon: 'frost' },
  },
  phaseBanner: (kind, phase) => (kind !== 'vhaldrim' ? null : phase === 2 ? ['The Tightening', 'The coil draws in. It will dive across the summit'] : ['The Long Frost', 'It goes under the snow. Stillwinter is coming']),
  bossBar: (kind) =>
    kind === 'tarnmother'
      ? { name: 'Tarnmother', ticks: [0.6, 0.3] }
      : kind === 'auldcairn'
        ? { name: 'Auld Cairn', ticks: [0.7, 0.35] }
        : { name: 'Vhaldrim, the Winter Coil', ticks: [0.66, 0.33] },
  achievements: [
    { id: 'summit', name: 'Skyhearth Lit', text: 'Bring the fire to the summit.', icon: 'ach_summit', test: (m) => m.victories > 0 },
    { id: 'tarn', name: 'Icebreaker', text: 'Break the Tarnmother.', icon: 'ach_tarn', test: (_m, r) => !!r && (r.extra.tarn ?? 0) > 0 },
    { id: 'cairn', name: 'Stonebreaker', text: 'Bring down Auld Cairn.', icon: 'ach_cairn', test: (_m, r) => !!r && (r.extra.cairn ?? 0) > 0 },
    {
      id: 'evo_emberleash',
      name: SKILLS.emberleash.evoName,
      text: `Evolve ${SKILLS.emberleash.name} (Tier 5 with ${PASSIVES.banked.name}).`,
      icon: 'emberleash_evo',
      test: (m) => m.evolutions.includes('emberleash'),
    },
    { id: 'evo_thawburst', name: 'Geyser Heart', text: 'Evolve Thawburst (Tier 5 with Wool & Wax).', icon: 'thawburst_evo', test: (m) => m.evolutions.includes('thawburst') },
    { id: 'web', name: 'Web of Embers', text: 'Run a chain of fire to a Coalpot.', icon: 'web', test: (m) => m.secrets.includes('web') },
    { id: 'shock', name: 'Thermal Shock', text: 'Crack a foe that is still hot from the fire.', icon: 'shock', test: (m) => m.secrets.includes('shock') },
    { id: 'blaze', name: 'Full Blaze', text: 'Reach the summit without Heat ever falling below 25.', icon: 'ach_blaze', test: (_m, r) => !!r && r.victory && (r.extra.heatMin ?? 0) >= 25 },
    { id: 'cache', name: 'Cache Breaker', text: 'Thaw 6 icebound caches in one climb.', icon: 'ach_cache', test: (_m, r) => !!r && (r.extra.thawed ?? 0) >= 6 },
  ],
  secrets: [
    ['shock', 'Thermal Shock', 'The Rimepick deals far more to a foe that fire touched in the last two seconds, and the crack hurts its neighbours.', 'Something happens when ice goes from hot to cold too fast.', 'shock'],
    ['web', 'Web of Embers', 'With the Emberleash, a chain also runs from you to every Coalpot.', 'Something happens when one fire can see another.', 'web'],
  ],
  runSecrets: (s) => [...((s.extra.shock ?? 0) > 0 ? ['shock'] : []), ...((s.extra.web ?? 0) > 0 ? ['web'] : [])],
  unlock: ['kindled_start', 'Kindled Start', 'Every climb begins with a hot firebox and one Waystone gift.', 'Light the Skyhearth to begin every climb with a hot firebox and a gift.'],
  preview,
  simOptions: (m) => ({ perks: m.unlocks.includes('kindled_start') ? ['kindled_start'] : [] }),
  clockLate: () => false,
  hud: { build: buildHud, update: updateHud },
};

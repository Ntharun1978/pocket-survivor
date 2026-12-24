// What the menus say about the Ten Wards: strings, achievements, the mode
// card, the level select (with a portrait per boss, a silhouette until it is
// met), the intermission screen and the run HUD. Nothing here needs the
// renderer: portraits are painted from the level's own sprite definitions.
import { glow, linear, seeded, withAlpha } from '../../art/draw';
import { iconCanvas } from '../../art/icons';
import type { SpriteDef } from '../../art/atlas';
import { drawWick, stamp } from '../../art/wick2d';
import type { ModeSave } from '../../save';
import { PASSIVES, SKILLS } from '../../sim/data';
import type { Sim } from '../../sim/sim';
import { button, el, fmtTime } from '../../ui/dom';
import type { InterludeApi, ModeUi, PreRunApi } from '../types';
import './art/icons';
import { BR } from './art/icons';
import type { BossLevel } from './contract';
import { LEVEL_COUNT } from './data';
import { brRecord, foldRun, storeCheckpoint } from './record';
import { brGo, brWaiting, levelForKind, runLevels, trophyInfo, type BrStart } from './rules';
import { br } from './state';

// --------------------------------------------------------------- portraits

const portraitCache = new Map<string, HTMLCanvasElement>();

/** The sprite that best stands for a level's boss: `<id>_portrait` if the level drew one, else its largest sprite. */
function portraitSprite(lv: BossLevel): SpriteDef | null {
  let defs: Record<string, SpriteDef>;
  try {
    defs = lv.view.sprites();
  } catch {
    return null;
  }
  if (defs[`${lv.id}_portrait`]) return defs[`${lv.id}_portrait`];
  let best: SpriteDef | null = null;
  let area = 0;
  for (const [k, d] of Object.entries(defs)) {
    if (k.endsWith('_f')) continue;
    const a = d.w * d.h;
    if (a > area && d.w < 2000 && d.h < 2000) {
      area = a;
      best = d;
    }
  }
  return best;
}

/** A locked door: the generic silhouette for a ward whose level is not here yet. */
function paintLocked(c: CanvasRenderingContext2D, s: number, n: number): void {
  c.fillStyle = BR.stone1;
  c.beginPath();
  c.moveTo(s * 0.22, s * 0.95);
  c.lineTo(s * 0.22, s * 0.4);
  c.arc(s * 0.5, s * 0.4, s * 0.28, Math.PI, 0);
  c.lineTo(s * 0.78, s * 0.95);
  c.closePath();
  c.fill();
  c.strokeStyle = BR.stone3;
  c.lineWidth = s * 0.03;
  c.stroke();
  c.fillStyle = BR.out;
  c.beginPath();
  c.arc(s * 0.5, s * 0.55, s * 0.06, 0, Math.PI * 2);
  c.fill();
  c.fillRect(s * 0.47, s * 0.55, s * 0.06, s * 0.16);
  c.fillStyle = withAlpha(BR.stone3, 0.8);
  c.font = `${Math.round(s * 0.16)}px 'Grenze Gotisch', Georgia, serif`;
  c.textAlign = 'center';
  c.fillText(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n - 1] ?? String(n), s * 0.5, s * 0.33);
}

/** A boss portrait, or its silhouette until it has been met. */
export function portrait(lv: BossLevel | undefined, n: number, met: boolean, px = 192): HTMLCanvasElement {
  const key = `${lv?.id ?? 'none'}:${n}:${met}:${px}`;
  const hit = portraitCache.get(key);
  if (hit) {
    const cp = document.createElement('canvas');
    cp.width = hit.width;
    cp.height = hit.height;
    cp.getContext('2d')!.drawImage(hit, 0, 0);
    return cp;
  }
  const cv = document.createElement('canvas');
  cv.width = px;
  cv.height = px;
  const c = cv.getContext('2d')!;
  c.fillStyle = linear(c, 0, 0, 0, px, [
    [0, '#1d1b33'],
    [1, BR.out],
  ]);
  c.fillRect(0, 0, px, px);
  const def = lv ? portraitSprite(lv) : null;
  if (!lv || !def) paintLocked(c, px, n);
  else {
    // an unmet boss stands against a lit doorway, so its outline can be read on a small tile
    glow(c, px / 2, px * 0.5, px * (met ? 0.5 : 0.62), met ? BR.ward1 : '#7fb9c9', met ? 0.25 : 0.8);
    const fit = Math.min((px * 0.84) / def.w, (px * 0.84) / def.h);
    // draw the sprite into its own layer, so a silhouette can be cut from it
    const layer = document.createElement('canvas');
    layer.width = px;
    layer.height = px;
    const lc = layer.getContext('2d')!;
    const x = px / 2 - (0.5 - def.ax) * def.w * fit;
    const y = px / 2 - (0.5 - def.ay) * def.h * fit;
    try {
      stamp(lc, def, x, y, fit);
    } catch {
      /* a sprite that cannot paint here: leave it blank */
    }
    if (!met) {
      lc.globalCompositeOperation = 'source-atop';
      lc.fillStyle = '#07060d';
      lc.fillRect(0, 0, px, px);
      lc.globalCompositeOperation = 'source-over';
      c.shadowColor = withAlpha(BR.ward1, 0.9);
      c.shadowBlur = px * 0.04;
    }
    c.drawImage(layer, 0, 0);
    c.shadowBlur = 0;
    if (!met) {
      c.fillStyle = BR.ward2;
      c.font = `${Math.round(px * 0.26)}px 'Grenze Gotisch', Georgia, serif`;
      c.textAlign = 'center';
      c.fillText('?', px / 2, px * 0.6);
    }
  }
  portraitCache.set(key, cv);
  return portrait(lv, n, met, px);
}

// ------------------------------------------------------------ level select

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

function levelSelect(api: PreRunApi): (Node | string)[] {
  const rec = brRecord(api.save);
  const levels = runLevels();
  const byN = new Map(levels.map((l) => [l.level, l]));
  const first = levels[0]?.level ?? 1;
  let chosen = first;
  const nodes: (Node | string)[] = [el('h2', 'title-md', 'The Ten Wards'), el('p', 'sub', 'Choose where to begin the descent. Starting deeper grants a quick draft of powers and the trophies of the wards above.')];

  const cp = rec.checkpoint;
  if (cp) {
    const next = byN.get(levels.find((l) => l.id === cp.order[cp.next])?.level ?? -1);
    const box = el('div', 'br-resume');
    const txt = el('div', 'br-resume-text');
    txt.append(
      el('div', 'br-resume-title', 'A descent is waiting'),
      el('div', 'br-resume-sub', `Next: ward ${next ? ROMAN[next.level - 1] : '?'}${next && rec.met.includes(next.id) ? ' · ' + next.name : ''} · level ${cp.hero.level} · ${fmtTime(cp.time)}`),
    );
    box.append(
      txt,
      button('Carry on', 'btn', () => api.start({ modeData: { start: cp.startLevel, resume: cp } satisfies BrStart }, { modeData: { start: cp.startLevel } satisfies BrStart })),
    );
    nodes.push(box);
  }

  const grid = el('div', 'br-grid');
  const tiles: HTMLElement[] = [];
  const go = button('', 'btn br-go', () => {
    if (!byN.has(chosen)) return;
    // a new descent replaces a waiting one
    const r = brRecord(api.save);
    if (r.checkpoint) {
      r.checkpoint = null;
      api.store();
    }
    api.start({ modeData: { start: chosen } satisfies BrStart });
  });
  const label = () => {
    const lv = byN.get(chosen);
    go.textContent = !lv ? 'Not yet open' : chosen === first ? 'Descend from ward I' : `Descend to ward ${ROMAN[chosen - 1]}`;
    go.classList.toggle('locked', !lv);
  };
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const lv = byN.get(n);
    const met = !!lv && rec.met.includes(lv.id);
    const b = lv ? rec.bosses[lv.id] : undefined;
    const tile = el('button', 'br-tile' + (lv ? '' : ' closed') + (b && b.victories > 0 ? ' won' : '') + (n === chosen ? ' on' : '')) as HTMLButtonElement;
    tile.type = 'button';
    tile.append(portrait(lv, n, met, 160));
    const meta = el('div', 'br-tile-meta');
    meta.append(el('div', 'br-tile-n', `Ward ${ROMAN[n - 1]}`), el('div', 'br-tile-name', !lv ? 'Sealed' : met ? lv.name : '???'));
    const line = !lv ? 'Not yet open' : !b || b.attempts === 0 ? 'Unmet' : b.victories > 0 ? `Best ${fmtTime(b.bestTime)} · ${b.victories} of ${b.attempts}${b.hitless ? ' · unhurt' : ''}` : `${b.attempts} ${b.attempts === 1 ? 'attempt' : 'attempts'}`;
    meta.append(el('div', 'br-tile-rec', line));
    tile.append(meta);
    tile.addEventListener('click', () => {
      if (!lv) return;
      chosen = n;
      tiles.forEach((t, i) => t.classList.toggle('on', i + 1 === n));
      label();
    });
    tiles.push(tile);
    grid.append(tile);
  }
  label();
  nodes.push(grid);
  if (cp) nodes.push(el('p', 'br-note', 'Starting a new descent replaces the one that is waiting.'));
  nodes.push(go, button('Back', 'btn ghost small', () => api.back(), true));
  return nodes;
}

// -------------------------------------------------------------- intermission

function interlude(sim: Sim, api: InterludeApi): (Node | string)[] {
  const st = br(sim);
  const done = st.order[st.idx];
  const next = st.order[st.idx + 1];
  const f = st.fights[st.fights.length - 1];
  const h = sim.hero;
  const nodes: (Node | string)[] = [];
  nodes.push(el('div', 'br-kicker', `Ward ${ROMAN[done.level - 1]} broken`), el('h2', 'title-md', `${done.name} falls`));
  nodes.push(el('p', 'sub', f ? `${fmtTime(f.time)}${f.hitless ? ' · not a scratch on you' : ''}. Rest a moment. Your descent is saved here.` : 'Rest a moment. Your descent is saved here.'));
  const grid = el('div', 'stat-grid');
  const tile = (label: string, value: string) => {
    const s = el('div', 'stat');
    s.append(el('div', 'stat-v', value), el('div', 'stat-l', label));
    return s;
  };
  grid.append(tile('Health', `${Math.ceil(h.hp)}/${h.maxHp}`), tile('Level', String(h.level)), tile('Time', fmtTime(sim.time)));
  nodes.push(grid);
  // what he carries
  const carried = el('div', 'br-carried');
  for (const s of h.skills) {
    const it = el('div', 'br-chip' + (s.evolved ? ' evo' : ''));
    it.append(iconCanvas(s.evolved ? s.id + '_evo' : s.id, 72, s.evolved ? 'evolve' : 'skill'), el('b', '', s.evolved ? '★' : String(s.tier)));
    carried.append(it);
  }
  for (const [id, lv] of Object.entries(h.passives)) {
    const it = el('div', 'br-chip');
    it.append(iconCanvas(id, 72, 'passive'), el('b', '', String(lv)));
    carried.append(it);
  }
  nodes.push(carried);
  if (st.trophies.length) {
    nodes.push(el('h3', 'title-sm', 'Trophies'));
    const list = el('div', 'grim-list');
    for (const id of st.trophies) {
      const t = trophyInfo(id);
      const it = el('div', 'grim-item found');
      it.append(iconCanvas(id, 96, 'gift'));
      const b = el('div', 'grim-body');
      b.append(el('div', 'grim-name', t.name), el('div', 'grim-text', t.text));
      it.append(b);
      list.append(it);
    }
    nodes.push(list);
  }
  if (next) {
    const rec = el('div', 'br-next');
    const met = st.met.includes(next.id) || brMet.has(next.id);
    rec.append(portrait(next, next.level, met, 128));
    const t = el('div', 'br-next-text');
    t.append(el('div', 'br-tile-n', `Below: ward ${ROMAN[next.level - 1]}`), el('div', 'br-tile-name', met ? `${next.name}, ${next.title}` : 'Something waits behind the door'));
    if (met) t.append(el('div', 'br-tile-rec', next.arenaName));
    rec.append(t);
    nodes.push(rec);
  }
  nodes.push(button('Descend', 'btn', () => api.go()), button('Rest here and leave', 'btn ghost small', () => api.leave(), true));
  return nodes;
}

/** Bosses met on earlier launches (kept fresh by the level select and the interlude). */
const brMet = new Set<string>();

// -------------------------------------------------------------------- hud

interface Hud {
  root: HTMLElement;
  ward: HTMLElement;
  name: HTMLElement;
  shown: string;
}
let hud: Hud | null = null;

function buildHud(root: HTMLElement): void {
  const wrap = el('div', 'br-hud');
  const ward = el('div', 'br-hud-ward');
  const name = el('div', 'br-hud-name');
  wrap.append(ward, name);
  root.append(wrap);
  hud = { root: wrap, ward, name, shown: '' };
}

function updateHud(sim: Sim): void {
  if (!hud || !sim.ms) return;
  const st = br(sim);
  const lv = st.level ?? st.order[st.idx];
  const entrance = !!st.fight && st.fight.t < st.fight.level.spec.intro + 1;
  const key = lv ? `${lv.id}:${st.stage}:${entrance}` : '';
  if (key === hud.shown) return;
  hud.shown = key;
  hud.root.classList.toggle('entrance', entrance);
  if (!lv) {
    hud.ward.textContent = '';
    hud.name.textContent = '';
    return;
  }
  hud.ward.textContent = `Ward ${ROMAN[lv.level - 1]} of ${ROMAN[LEVEL_COUNT - 1]}`;
  hud.name.textContent = st.stage === 'draft' || st.stage === 'start' ? 'Arming for the descent' : lv.name;
}

// ---------------------------------------------------------- illustration

let still: HTMLCanvasElement | null = null;

function paintStill(w: number, h: number, px: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * px);
  cv.height = Math.round(h * px);
  const c = cv.getContext('2d')!;
  c.scale(px, px);
  const rnd = seeded(77);
  c.fillStyle = linear(c, 0, 0, 0, h, [
    [0, '#05040a'],
    [0.5, '#151328'],
    [1, '#24203c'],
  ]);
  c.fillRect(0, 0, w, h);
  // the vault: courses of stone receding to a far arch
  for (let i = 0; i < 9; i++) {
    const k = i / 8;
    const aw = w * (0.95 - k * 0.72);
    const ah = h * (0.92 - k * 0.62);
    const cx = w / 2;
    const base = h * (0.98 - k * 0.38);
    c.beginPath();
    c.moveTo(cx - aw / 2, base);
    c.lineTo(cx - aw / 2, base - ah + aw / 2);
    c.arc(cx, base - ah + aw / 2, aw / 2, Math.PI, 0);
    c.lineTo(cx + aw / 2, base);
    c.strokeStyle = withAlpha(BR.stone3, 0.18 + k * 0.25);
    c.lineWidth = 6 - k * 4;
    c.stroke();
  }
  // flagstones
  c.strokeStyle = withAlpha(BR.stone2, 0.35);
  c.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const y = h * (0.62 + i * i * 0.008 + i * 0.03);
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y);
    c.stroke();
  }
  for (let i = 0; i < 30; i++) {
    c.fillStyle = withAlpha(BR.stone3, 0.1 + rnd() * 0.15);
    c.fillRect(rnd() * w, h * 0.62 + rnd() * h * 0.38, 3 + rnd() * 8, 1);
  }
  return cv;
}

function preview(c: CanvasRenderingContext2D, w: number, h: number, t: number, px: number): void {
  if (!still || still.width !== Math.round(w * px) || still.height !== Math.round(h * px)) still = paintStill(w, h, px);
  c.drawImage(still, 0, 0, w, h);
  // ten doors on the curve of the descent; one after another their wards wake
  const lit = Math.floor(t * 1.2) % 13;
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * (0.08 + (i / 9) * 0.84);
    const x = w / 2 - Math.cos(a) * w * 0.38;
    const y = h * 0.5 - Math.sin(a) * h * 0.22;
    const s = 0.7 + Math.sin(a) * 0.15;
    const on = i < lit;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.fillStyle = BR.stone1;
    c.beginPath();
    c.moveTo(-10, 16);
    c.lineTo(-10, -4);
    c.arc(0, -4, 10, Math.PI, 0);
    c.lineTo(10, 16);
    c.closePath();
    c.fill();
    c.strokeStyle = on ? BR.ward1 : BR.stone3;
    c.lineWidth = 2;
    c.stroke();
    if (on) {
      c.globalCompositeOperation = 'lighter';
      glow(c, 0, 2, 26, BR.ward1, 0.35 + 0.15 * Math.sin(t * 4 + i));
      c.globalCompositeOperation = 'source-over';
    }
    c.restore();
  }
  // the shadow at the bottom of it all
  const sx = w / 2;
  const sy = h * 0.47;
  c.globalAlpha = 0.55 + 0.2 * Math.sin(t * 1.3);
  c.fillStyle = '#000';
  c.beginPath();
  c.ellipse(sx, sy, 16, 26, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = withAlpha(BR.blood, 0.9);
  c.fillRect(sx - 7, sy - 12, 3, 2);
  c.fillRect(sx + 4, sy - 12, 3, 2);
  c.globalAlpha = 1;
  // a ward-sigil turning on the floor, and Wick with his lantern
  c.save();
  c.translate(w * 0.5, h * 0.86);
  c.scale(1, 0.34);
  c.rotate(t * 0.4);
  c.strokeStyle = withAlpha(BR.ward1, 0.7);
  c.lineWidth = 2.5;
  c.beginPath();
  c.arc(0, 0, w * 0.3, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    c.beginPath();
    c.moveTo(Math.cos(a) * w * 0.25, Math.sin(a) * w * 0.25);
    c.lineTo(Math.cos(a) * w * 0.33, Math.sin(a) * w * 0.33);
    c.stroke();
  }
  c.restore();
  drawWick(c, w * 0.47, h * 0.9, 1.1, t, true);
  // dust in the lantern light
  c.fillStyle = BR.ward2;
  for (let i = 0; i < 22; i++) {
    const x = (((i * 0.237 + Math.sin(t * 0.3 + i) * 0.03) % 1) + 1) % 1;
    const y = (((i * 0.413 - t * (0.01 + (i % 4) * 0.004)) % 1) + 1) % 1;
    c.globalAlpha = 0.25 + (i % 3) * 0.15;
    c.fillRect(x * w, y * h, 1.4, 1.4);
  }
  c.globalAlpha = 1;
  c.fillStyle = linear(c, 0, 0, 0, h * 0.42, [
    [0, withAlpha('#05040a', 0.7)],
    [1, withAlpha('#05040a', 0)],
  ]);
  c.fillRect(0, 0, w, h * 0.42);
}

// ---------------------------------------------------------------------- ui

const rec = (m: ModeSave) => brRecord(m);

export const BOSSRUSH_UI: ModeUi = {
  title: 'The Ten Wards',
  oneDifficulty: true,
  briefBanners: true,
  kicker: 'Ten bosses, one descent',
  description: 'Beneath the fen, ten warded doors. Behind each, one thing the old lamplighters could not kill. Break them in order, take their trophies, and grow between the fights.',
  difficulty: 'Hard',
  difficultyPips: 4,
  playLabel: 'Descend',
  journal: 'Ward-book',
  bossName: 'Umbra, the Wick Unmade',
  bossShort: 'Umbra',
  midBossCount: 9,
  words: {
    run: 'Descent',
    runs: 'Descents',
    victory: 'Clear',
    victories: 'Clears',
    bestTime: 'Longest descent',
    fastest: 'Fastest clear',
    kills: 'Foes felled',
    giveUp: 'Abandon the descent',
    pausedSub: 'The ward holds its breath.',
    replayWin: 'Descend again',
    replayLoss: 'Try again',
  },
  starterTitle: 'Choose what you carry down',
  starterSub: 'Nothing stirs until you choose. Every broken ward makes you stronger.',
  coach: [
    'Touch anywhere and drag to walk',
    'Your powers strike on their own. Stay close enough to reach the boss.',
    'Every blow that breaks its ward sheds crystals. Gather them to grow.',
    'Marks on the ground show where danger will land. Step out before it does.',
  ],
  resultsTitle: (s) => (!s.victory ? 'The descent ends' : (s.extra.full ?? 0) > 0 ? 'The last ward breaks' : 'Umbra falls'),
  resultsSub: (s) => {
    const n = s.extra.ward ?? 1;
    if (s.victory) return (s.extra.full ?? 0) > 0 ? 'Every door is shut for good. Dawn reaches the Undercroft.' : `From ward ${ROMAN[(s.extra.startLevel ?? 1) - 1]} to the last: practice done.`;
    return `Wick falls at ward ${ROMAN[n - 1] ?? n}.`;
  },
  resultsStats: (s) => [
    ['Wards broken', String(s.extra.bosses ?? 0)],
    ['Began at', `Ward ${ROMAN[(s.extra.startLevel ?? 1) - 1] ?? '?'}`],
    ['Trophies', String(s.extra.trophies ?? 0)],
  ],
  sources: {
    gravebell: { name: 'Gravebell', icon: 'gravebell' },
    lasthymn: { name: 'Last Hymn', icon: 'lasthymn' },
    thornward: { name: 'Thornward', icon: 'thornward' },
  },
  phaseBanner: (kind, phase) => {
    const lv = levelForKind(kind);
    return lv?.phaseBanners[phase - 2] ?? null;
  },
  bossBar: (kind) => levelForKind(kind)?.bar ?? { name: kind, ticks: [] },
  achievements: [
    { id: 'br_first', name: 'The First Door', text: 'Break a ward.', icon: 'br_ach_first', test: (m) => rec(m).defeated > 0 },
    { id: 'br_five', name: 'Halfway Down', text: 'Break five wards in one descent.', icon: 'br_ach_five', test: (_m, r) => !!r && (r.extra.bosses ?? 0) >= 5 },
    { id: 'br_clear', name: 'Dawn in the Undercroft', text: 'Clear a full descent from the first ward.', icon: 'br_ach_clear', test: (m) => rec(m).full.clears > 0 },
    { id: 'br_hitless', name: 'Untouched', text: 'Break a ward without being hit.', icon: 'br_ach_hitless', test: (m) => Object.values(rec(m).bosses).some((b) => b.hitless) },
    {
      id: 'br_dawnward',
      name: SKILLS.wardbreaker.evoName,
      text: `Evolve ${SKILLS.wardbreaker.name} (Tier 5 with ${PASSIVES.steady.name}).`,
      icon: 'wardbreaker_evo',
      test: (m) => m.evolutions.includes('wardbreaker'),
    },
    { id: 'br_trophies', name: 'Trophy Hall', text: 'Carry five trophies at once.', icon: 'br_ach_trophies', test: (_m, r) => !!r && (r.extra.trophies ?? 0) >= 5 },
  ],
  secrets: [],
  runSecrets: () => [],
  unlock: ['br_reroll', 'Second Look', 'Every descent may redraw one level-up choice.', 'Clear a full descent to earn a redraw for every descent after.'],
  preview,
  simOptions: (m) => (m.unlocks.includes('br_reroll') ? { rerolls: 1 } : {}),
  clockLate: () => false,
  hud: { build: buildHud, update: updateHud },
  cardStats: (m) => {
    const r = rec(m);
    return [
      { label: 'Furthest ward', value: r.furthest ? ROMAN[r.furthest - 1] ?? String(r.furthest) : '-' },
      { label: 'Fastest clear', value: r.fastestClear ? fmtTime(r.fastestClear) : '-' },
      { label: 'Wards broken', value: String(r.defeated), won: r.full.clears > 0 },
    ];
  },
  preRun: {
    build: (api) => {
      for (const id of rec(api.save).met) brMet.add(id);
      return levelSelect(api);
    },
  },
  interlude: {
    waiting: brWaiting,
    checkpoint: (sim, m) => {
      const r = storeCheckpoint(m, sim);
      for (const id of r.met) brMet.add(id);
    },
    build: interlude,
    go: brGo,
  },
  recordRun: (m, _sum, sim) => foldRun(m, sim),
};

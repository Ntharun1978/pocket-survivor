// Art preview page (not part of the game bundle). Used by tools/sheet.mjs to
// render any sprites / icons to a contact sheet PNG for visual review.
//   ?names=shade_a,shade_b   sprite names (or prefix* wildcards); omit for all
//   ?icons=storm,bell        icon ids
//   ?scale=4                 pixels per world unit
//   ?bg=ground|dark|snow
import { spriteToCanvas, type SpriteDef } from './art/atlas';
import { iconCanvas } from './art/icons';
import { drawGroundTile } from './art/sprites';

const mods = import.meta.glob(['./art/*.ts', './modes/*/art/*.ts'], { eager: true }) as Record<string, Record<string, unknown>>;
const sprites: Record<string, SpriteDef> = {};
for (const m of Object.values(mods)) {
  for (const [k, v] of Object.entries(m)) {
    if (k.endsWith('SPRITES') && v && typeof v === 'object') Object.assign(sprites, v);
  }
}
const q = new URLSearchParams(location.search);
const scale = Number(q.get('scale') || 4);
const grid = document.getElementById('grid')!;
if (q.get('bg') === 'snow') {
  document.body.style.background = '#e4eef8';
  document.body.style.color = '#172a52';
} else if (q.get('bg') !== 'dark') {
  document.body.style.backgroundImage = `url(${drawGroundTile(1024).toDataURL()})`;
  document.body.style.backgroundSize = `${512 * 1.5}px`;
}
const match = (name: string, pats: string[]) => pats.some((p) => (p.endsWith('*') ? name.startsWith(p.slice(0, -1)) : name === p));
const names = q.get('names');
const wanted = names === null ? (q.get('icons') ? [] : ['*']) : names.split(',').filter(Boolean);
for (const name of Object.keys(sprites)) {
  if (!match(name, wanted)) continue;
  const cell = document.createElement('div');
  cell.className = 'cell';
  cell.append(spriteToCanvas(sprites[name], scale), `${name} ${sprites[name].w}x${sprites[name].h}`);
  grid.append(cell);
}
for (const id of (q.get('icons') || '').split(',').filter(Boolean)) {
  const [iconId, frame] = id.split(':');
  for (const px of [144, 56]) {
    const cell = document.createElement('div');
    cell.className = 'cell dark';
    const cv = iconCanvas(iconId, px * 2, (frame as 'skill') || 'skill');
    cv.style.width = px + 'px';
    cv.style.height = px + 'px';
    cell.append(cv, `${iconId} @${px}px`);
    grid.append(cell);
  }
}
(window as any).__previewReady = true;

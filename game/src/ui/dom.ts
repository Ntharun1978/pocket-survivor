import { iconCanvas, iconIdFor } from '../art/icons';
import { MAX_PASSIVE, MAX_TIER } from '../sim/data';
import type { Card } from '../sim/types';

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function el(tag: string, cls = '', text = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** Sound hook for interface taps; the game installs the real one at boot. */
export const uiSound = { tap: () => {}, back: () => {} };

export function button(label: string, cls: string, onClick: () => void, back = false): HTMLButtonElement {
  const b = el('button', cls, label) as HTMLButtonElement;
  b.type = 'button';
  b.addEventListener('click', () => {
    if (back) uiSound.back();
    else uiSound.tap();
    onClick();
  });
  return b;
}

/** Tier / level pips under an icon: filled = owned, glowing = what this card adds. */
export function pips(from: number, to: number, max: number): HTMLElement {
  const p = el('div', 'pips');
  for (let i = 1; i <= max; i++) p.append(el('i', 'pip' + (i <= from ? ' on' : i === to ? ' next' : '')));
  return p;
}

export function cardEl(card: Card, extraClass = ''): HTMLButtonElement {
  const c = el('button', `card k-${card.kind} ${extraClass}`) as HTMLButtonElement;
  c.type = 'button';
  const icon = el('div', 'card-icon');
  icon.append(iconCanvas(iconIdFor(card.kind, card.id), 152, card.kind));
  if (card.kind === 'skill') icon.append(pips(card.from, card.to, MAX_TIER));
  else if (card.kind === 'passive') icon.append(pips(card.from, card.to, MAX_PASSIVE));
  const body = el('div', 'card-body');
  body.append(el('div', 'card-tag', card.tag), el('div', 'card-title', card.title), el('div', 'card-text', card.text));
  if (card.hint) body.append(el('div', 'card-hint', card.hint));
  c.append(icon, body);
  return c;
}

/** A touch slider (0..1) that works under `touch-action: none`. */
export function slider(value: number, onChange: (v: number, done: boolean) => void): HTMLElement {
  const root = el('div', 'slider');
  const fill = el('div', 'slider-fill');
  const knob = el('div', 'slider-knob');
  root.append(fill, knob);
  let v = value;
  const paint = () => {
    fill.style.width = v * 100 + '%';
    knob.style.left = v * 100 + '%';
  };
  const at = (e: PointerEvent, done: boolean) => {
    const r = root.getBoundingClientRect();
    v = Math.max(0, Math.min(1, (e.clientX - r.left - 14) / Math.max(1, r.width - 28)));
    v = Math.round(v * 20) / 20;
    paint();
    onChange(v, done);
  };
  let drag = false;
  root.addEventListener('pointerdown', (e) => {
    drag = true;
    try {
      root.setPointerCapture(e.pointerId);
    } catch {
      /* not capturable: taps still work */
    }
    at(e, false);
  });
  root.addEventListener('pointermove', (e) => {
    if (drag) at(e, false);
  });
  const end = (e: PointerEvent) => {
    if (!drag) return;
    drag = false;
    at(e, true);
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', () => {
    drag = false;
    onChange(v, true);
  });
  paint();
  return root;
}

export function toggle(on: boolean, onChange: (v: boolean) => void): HTMLButtonElement {
  const b = el('button', 'toggle' + (on ? ' on' : '')) as HTMLButtonElement;
  b.type = 'button';
  b.append(el('i'));
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', String(on));
  b.addEventListener('click', () => {
    on = !on;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
    uiSound.tap();
    onChange(on);
  });
  return b;
}

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function fmtNum(n: number): string {
  n = Math.round(n);
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1) + 'M';
  if (n >= 10_000) return (n / 1000).toFixed(n >= 100_000 ? 0 : 1) + 'k';
  return String(n);
}

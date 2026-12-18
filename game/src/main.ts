import './styles.css';
import { drawIconBackground, drawIconForeground, drawIconPreview } from './art/appicon';
import { iconCanvas, iconIdFor } from './art/icons';
import { Joystick } from './input';
import { Renderer } from './render/renderer';
import { MAX_TIER, Sim } from './sim/sim';
import type { Card, Input } from './sim/types';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, cls = '', text = ''): HTMLElement => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

type Mode = 'title' | 'run' | 'paused' | 'over';

class Game {
  renderer = new Renderer();
  sim = new Sim({ seed: 1 });
  joy!: Joystick;
  mode: Mode = 'title';
  private input: Input = { mx: 0, my: 0 };
  private last = 0;
  private overlay = $('overlay');
  private hud = $('hud');
  private hudXp!: HTMLElement;
  private hudLevel!: HTMLElement;
  private hudHp!: HTMLElement;
  private hudHpFill!: HTMLElement;
  private hudHpText!: HTMLElement;
  private hudTime!: HTMLElement;
  private shown = { xp: -1, level: -1, hp: -1, maxHp: -1, sec: -1 };
  private cardsOpen = false;
  private overQueued = false;
  private fpsEl = $('fps');
  private frames: number[] = [];

  async boot(): Promise<void> {
    const canvas = $<HTMLCanvasElement>('stage');
    const { w, h, dpr } = this.viewport();
    await this.renderer.init(canvas, w, h, dpr);
    this.joy = new Joystick(canvas, $('joy'), $('joy-knob'));
    this.buildHud();
    window.addEventListener('resize', () => this.onResize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    });
    const w2 = window as any;
    w2.__wwPause = () => this.pause();
    w2.__wwResume = () => {
      this.last = 0;
    };
    w2.__wwBack = () => this.back();
    w2.__wwInsets = (t: number, r: number, b: number, l: number) => {
      const s = document.documentElement.style;
      s.setProperty('--inset-top', t + 'px');
      s.setProperty('--inset-right', r + 'px');
      s.setProperty('--inset-bottom', b + 'px');
      s.setProperty('--inset-left', l + 'px');
    };
    if (__DEVHOOKS__) {
      w2.__ww = {
        game: this,
        appIcon: (px: number) => ({
          bg: drawIconBackground(px).toDataURL('image/png'),
          fg: drawIconForeground(px).toDataURL('image/png'),
          preview: drawIconPreview(px).toDataURL('image/png'),
        }),
        atlasPages: () => this.renderer.atlas.pages.map((c) => c.toDataURL('image/png')),
      };
    }
    this.showTitle();
    requestAnimationFrame((t) => this.loop(t));
  }

  private viewport() {
    return { w: window.innerWidth, h: window.innerHeight, dpr: Math.min(window.devicePixelRatio || 1, 2) };
  }

  private onResize(): void {
    const { w, h, dpr } = this.viewport();
    this.renderer.resize(w, h, dpr);
    this.joy.release();
  }

  // ------------------------------------------------------------------ flow

  private showTitle(): void {
    this.mode = 'title';
    this.hud.classList.add('hidden');
    this.joy.setEnabled(false);
    const o = this.overlay;
    o.replaceChildren();
    o.append(el('h1', 'title-xl', 'Wickwarden'), el('p', 'sub', 'Keep the last lantern burning.'));
    const b = el('button', 'btn', 'Light the lantern');
    b.addEventListener('click', () => this.startRun());
    o.append(b);
    o.append(el('p', 'sub', `v${__VERSION_NAME__} (${__VERSION_CODE__})`));
    o.classList.add('open');
  }

  private startRun(): void {
    this.sim = new Sim({ seed: (Date.now() & 0x7fffffff) || 1 });
    const v = this.renderer.viewHalf();
    this.sim.viewHW = v.hw;
    this.sim.viewHH = v.hh;
    this.sim.chooseStarter('storm');
    this.renderer.reset(this.sim);
    this.overlay.classList.remove('open');
    this.overlay.replaceChildren();
    this.hud.classList.remove('hidden');
    this.cardsOpen = false;
    this.overQueued = false;
    this.shown = { xp: -1, level: -1, hp: -1, maxHp: -1, sec: -1 };
    this.mode = 'run';
    this.joy.setEnabled(true);
    this.last = 0;
  }

  pause(): void {
    this.joy.release();
    if (this.mode !== 'run' || this.sim.phase !== 'playing') return;
    this.mode = 'paused';
    this.joy.setEnabled(false);
    const o = this.overlay;
    o.replaceChildren();
    o.append(el('h2', 'title-md', 'Paused'), el('p', 'sub', 'The night waits for you.'));
    const b = el('button', 'btn', 'Resume');
    b.addEventListener('click', () => this.resume());
    o.append(b);
    o.classList.add('open');
  }

  resume(): void {
    if (this.mode !== 'paused') return;
    this.overlay.classList.remove('open');
    this.overlay.replaceChildren();
    this.mode = 'run';
    this.joy.setEnabled(true);
    this.last = 0;
  }

  /** Android Back. Returns true when the game handled it. */
  back(): boolean {
    if (this.mode === 'run' && this.sim.phase === 'playing') {
      this.pause();
      return true;
    }
    if (this.mode === 'paused') {
      this.resume();
      return true;
    }
    if (this.mode === 'run') return true; // choosing a card: Back does nothing
    if (this.mode === 'over') {
      this.showTitle();
      return true;
    }
    return false; // title screen: leave the app
  }

  private showCards(): void {
    this.cardsOpen = true;
    this.joy.setEnabled(false);
    const o = this.overlay;
    o.replaceChildren();
    o.append(el('h2', 'title-md', `Level ${this.sim.hero.level - this.sim.pendingLevels + 1}`), el('p', 'sub', 'Choose one power'));
    const wrap = el('div', 'cards');
    const cards = this.sim.cards;
    const els: HTMLElement[] = [];
    cards.forEach((card, i) => {
      const c = this.cardEl(card);
      c.classList.add('locked');
      c.addEventListener('click', () => {
        if (c.classList.contains('locked')) return;
        els.forEach((x, j) => {
          x.classList.add('locked');
          x.classList.add(j === i ? 'picked' : 'faded');
        });
        setTimeout(() => this.pickCard(i), 160);
      });
      els.push(c);
      wrap.append(c);
    });
    o.append(wrap);
    o.classList.add('open');
    // a thumb that was steering must not pick a card by accident
    setTimeout(() => els.forEach((x) => x.classList.remove('locked')), 420);
  }

  private cardEl(card: Card): HTMLElement {
    const c = el('button', `card k-${card.kind}`);
    const icon = el('div', 'card-icon');
    icon.append(iconCanvas(iconIdFor(card.kind, card.id), 152, card.kind));
    if (card.kind === 'skill' || card.kind === 'passive') {
      const pips = el('div', 'pips');
      for (let p = 1; p <= MAX_TIER; p++) pips.append(el('i', 'pip' + (p <= card.from ? ' on' : p === card.to ? ' next' : '')));
      icon.append(pips);
    }
    const body = el('div', 'card-body');
    body.append(el('div', 'card-tag', card.tag), el('div', 'card-title', card.title), el('div', 'card-text', card.text));
    if (card.hint) body.append(el('div', 'card-hint', card.hint));
    c.append(icon, body);
    return c;
  }

  private pickCard(i: number): void {
    this.sim.chooseCard(i);
    if (this.sim.phase === 'levelup') {
      this.showCards();
      return;
    }
    this.cardsOpen = false;
    this.overlay.classList.remove('open');
    this.overlay.replaceChildren();
    this.joy.setEnabled(true);
    this.last = 0;
  }

  private showDefeat(): void {
    this.mode = 'over';
    this.joy.setEnabled(false);
    const s = this.sim.summary();
    const o = this.overlay;
    o.replaceChildren();
    o.append(
      el('h2', 'title-md', 'The lantern gutters'),
      el('p', 'sub', `Survived ${fmtTime(s.time)} · Level ${s.level} · ${s.kills} banished`),
    );
    const b = el('button', 'btn', 'Relight');
    b.addEventListener('click', () => this.startRun());
    o.append(b);
    o.classList.add('open');
  }

  // ------------------------------------------------------------------- HUD

  private buildHud(): void {
    const xp = el('div', 'hud-xp');
    this.hudXp = el('div', 'hud-xp-fill');
    xp.append(this.hudXp);
    const row = el('div', 'hud-row');
    this.hudLevel = el('div', 'hud-level', 'Lv 1');
    this.hudHp = el('div', 'hud-hp');
    this.hudHpFill = el('div', 'hud-hp-fill');
    this.hudHpText = el('div', 'hud-hp-text');
    this.hudHp.append(this.hudHpFill, this.hudHpText);
    this.hudTime = el('div', 'hud-time', '0:00');
    const pause = el('button', 'hud-pause');
    pause.append(el('i'), el('i'));
    pause.setAttribute('aria-label', 'Pause');
    pause.addEventListener('click', () => this.pause());
    row.append(this.hudLevel, this.hudHp, this.hudTime, pause);
    this.hud.append(xp, row);
  }

  private updateHud(): void {
    const h = this.sim.hero;
    const s = this.shown;
    const xp = Math.round((h.xp / h.xpNeed) * 200);
    if (xp !== s.xp) {
      s.xp = xp;
      this.hudXp.style.transform = `scaleX(${xp / 200})`;
    }
    if (h.level !== s.level) {
      s.level = h.level;
      this.hudLevel.textContent = 'Lv ' + h.level;
    }
    const hp = Math.ceil(h.hp);
    if (hp !== s.hp || h.maxHp !== s.maxHp) {
      s.hp = hp;
      s.maxHp = h.maxHp;
      this.hudHpFill.style.transform = `scaleX(${Math.max(0, h.hp / h.maxHp)})`;
      this.hudHpText.textContent = `${hp} / ${h.maxHp}`;
      this.hudHp.classList.toggle('low', h.hp / h.maxHp < 0.3);
    }
    const sec = Math.floor(this.sim.time);
    if (sec !== s.sec) {
      s.sec = sec;
      this.hudTime.textContent = fmtTime(sec);
    }
  }

  // ------------------------------------------------------------------ loop

  private loop(ts: number): void {
    requestAnimationFrame((t) => this.loop(t));
    if (this.last === 0) this.last = ts;
    let dt = (ts - this.last) / 1000;
    this.last = ts;
    if (dt > 0.1) dt = 0.1;
    if (dt < 0) dt = 0;

    if (this.mode === 'paused') return;
    const sim = this.sim;
    if (this.mode === 'run') {
      if (sim.phase === 'playing') {
        this.joy.read(this.input);
        let left = dt;
        while (left > 1e-5) {
          const d = Math.min(left, 1 / 50);
          sim.step(d, this.input);
          left -= d;
          if (sim.phase !== 'playing') break;
        }
      }
      this.renderer.handleEvents(sim.events, sim);
      sim.events.length = 0;
      if (sim.phase === 'levelup' && !this.cardsOpen) this.showCards();
      if (sim.phase === 'defeat' && !this.overQueued) {
        this.overQueued = true;
        this.joy.setEnabled(false);
        setTimeout(() => this.showDefeat(), 1100);
      }
      this.updateHud();
    }
    this.renderer.frame(sim, dt);
    this.frames.push(dt);
    if (this.frames.length > 60) this.frames.shift();
  }
}

function fmtTime(sec: number): string {
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const game = new Game();
game.boot().catch((err) => {
  const p = document.createElement('pre');
  p.style.cssText = 'position:fixed;inset:0;margin:0;padding:16px;color:#ffd98a;background:#0a0d1c;white-space:pre-wrap;font:12px monospace;z-index:99';
  p.textContent = 'Wickwarden could not start.\n\n' + (err && err.stack ? err.stack : String(err));
  document.body.append(p);
});

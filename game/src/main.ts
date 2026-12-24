import { DIFFICULTIES } from './sim/difficulty';
import './styles.css';
import './art/icons2';
import { drawIconBackground, drawIconForeground, drawIconPreview } from './art/appicon';
import { iconCanvas } from './art/icons';
import { AudioEngine } from './audio/audio';
import { Joystick } from './input';
import { Renderer } from './render/renderer';
import { MODES, loadGameSave, modeById } from './modes';
import { runRules } from './modes/records';
import type { ModeDef } from './modes/types';
import { modeSave, recordRun, storeSave, type ModeSave, type RunRecord, type SaveData } from './save';
import { botInput, greedyPolicy } from './sim/bot';
import { MAX_PASSIVE, MAX_TIER, PASSIVES, SKILLS } from './sim/data';
import { Sim, type RunSummary, type SimOptions } from './sim/sim';
import type { Card, Input, SimEvent, SkillId } from './sim/types';
import { SoundMap } from './sound';
import { $, button, cardEl, el, fmtNum, fmtTime, pips, slider, toggle, uiSound } from './ui/dom';

/** 'hub' is the mode selection screen: the only screen where no mode is loaded. */
type Screen = 'hub' | 'prerun' | 'starter' | 'run' | 'cards' | 'interlude' | 'paused' | 'settings' | 'journal' | 'results';

interface DevHooks {
  game: Game;
  bot: boolean;
  autoCards: boolean;
  speed: number;
  seed: number;
  /** Stops the loop dead (nothing steps, nothing redraws) so a screenshot can catch an exact frame. */
  freeze: boolean;
  /** Freeze `delay` seconds after the `count`-th event of `type` (optionally only big bolts). */
  watch: { type: string; count: number; delay: number; big?: boolean } | null;
  freezeIn: number;
  /** Milliseconds of script time per frame, split into simulation and drawing (cloud profiling only). */
  perf: { sim: number[]; draw: number[]; frame: number[] } | null;
  /** Frozen capture: advances the run by exact 1/60 s steps (bot or still hero), drawing every other step. `until` stops it early. */
  adv: (seconds: number, opts?: { bot?: boolean; safe?: boolean; until?: () => boolean }) => boolean;
  appIcon: (px: number) => { bg: string; fg: string; preview: string };
  atlasPages: () => string[];
}

/** Mode card illustrations are painted in this many logical units across, whatever the screen. */
const PREVIEW_W = 320;

class Game {
  renderer = new Renderer();
  audio = new AudioEngine();
  sound = new SoundMap(this.audio);
  save: SaveData = loadGameSave();
  /** The mode being played, or the one whose card is in front on the mode selection screen. */
  mode: ModeDef = modeById(this.save.lastMode);
  /** Id of the mode whose world, sprites and sounds are loaded right now (null on the mode selection screen). */
  loaded: string | null = null;
  sim = new Sim({ seed: 1, mode: this.mode.id });
  joy!: Joystick;
  screen: Screen = 'hub';
  hooks: DevHooks | null = null;

  private input: Input = { mx: 0, my: 0 };
  private last = 0;
  private overlay = $('overlay');
  private hud = $('hud');
  private banner = $('banner');
  private coach = $('coach');
  private fpsEl = $('fps');
  private settingsFrom: 'hub' | 'paused' = 'hub';
  private unloadAudio: (() => void) | null = null;
  /** Mode card illustrations currently on screen. */
  private previews: { mode: ModeDef; cv: HTMLCanvasElement; c: CanvasRenderingContext2D }[] = [];
  private hubT = 0;
  private hubRail: HTMLElement | null = null;
  private hubDots: HTMLElement[] = [];
  private endT = -1; // countdown to the results screen once a run is decided
  private cardsT = 0; // lets the level-up flourish play before the field freezes
  private bannerT = 0;
  /** The run's music has been stopped for its ending; the mode no longer chooses the track. */
  private musicHeld = false;
  private bossKind = '';
  private lastRecord: RunRecord | null = null;
  private lastSummary: RunSummary | null = null;
  /** Extra options the current run was started with (a mode's pre-run screen), and those a replay uses. */
  private startOpts: Partial<SimOptions> = {};
  private replayOpts: Partial<SimOptions> = {};

  // HUD nodes and the values they currently show
  private hudXp!: HTMLElement;
  private hudLevel!: HTMLElement;
  private hudHp!: HTMLElement;
  private hudHpFill!: HTMLElement;
  private hudHpText!: HTMLElement;
  private hudTime!: HTMLElement;
  private hudBuild!: HTMLElement;
  private hudBoss!: HTMLElement;
  private hudBossFill!: HTMLElement;
  private hudBossName!: HTMLElement;
  private hudBossBar!: HTMLElement;
  private hudMode!: HTMLElement;
  private shown = { xp: -1, level: -1, hp: -1, maxHp: -1, sec: -1, build: '', boss: -2 };

  // tutorial
  private tutStep = -1;
  private tutT = 0;
  private tutMoved = 0;

  // frame statistics for the Show FPS setting
  private fAcc = 0;
  private fN = 0;
  private fMax = 0;

  async boot(): Promise<void> {
    const canvas = $<HTMLCanvasElement>('stage');
    const { w, h, dpr } = this.viewport();
    await this.renderer.init(canvas, w, h, dpr);
    this.joy = new Joystick(canvas, $('joy'), $('joy-knob'));
    this.buildHud();
    this.applySettings();
    uiSound.tap = () => this.audio.play('ui_tap');
    uiSound.back = () => this.audio.play('ui_back');
    // browsers and WebViews only allow sound after a touch
    const unlock = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
    window.addEventListener('resize', () => this.onResize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.background();
      else this.foreground();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') this.back();
    });
    const w2 = window as unknown as Record<string, unknown>;
    w2.__wwPause = () => this.background();
    w2.__wwResume = () => this.foreground();
    w2.__wwBack = () => this.back();
    w2.__wwInsets = (t: number, r: number, b: number, l: number) => {
      const s = document.documentElement.style;
      s.setProperty('--inset-top', t + 'px');
      s.setProperty('--inset-right', r + 'px');
      s.setProperty('--inset-bottom', b + 'px');
      s.setProperty('--inset-left', l + 'px');
    };
    if (__DEVHOOKS__) {
      this.hooks = {
        game: this,
        bot: false,
        autoCards: false,
        speed: 1,
        seed: 0,
        freeze: false,
        watch: null,
        freezeIn: -1,
        perf: null,
        adv: (seconds, opts = {}) => {
          const sim = this.sim;
          const dt = 1 / 60;
          for (let i = 0; i < Math.round(seconds * 60); i++) {
            while (sim.phase === 'levelup') sim.chooseCard(greedyPolicy(sim.cards, sim));
            if (sim.phase !== 'playing') return false;
            if (opts.bot === false) this.input.mx = this.input.my = 0;
            else if (i % 4 === 0) botInput(sim, this.input);
            if (opts.safe) sim.hero.iframes = Math.max(sim.hero.iframes, 0.1);
            sim.step(dt, this.input);
            this.drainEvents(dt);
            if (i % 2 === 1) {
              this.updateHud();
              this.renderer.frame(sim, dt * 2);
            }
            if (this.bannerT > 0) {
              this.bannerT -= dt;
              if (this.bannerT <= 0) this.banner.classList.add('out');
            }
            if (opts.until?.()) return true;
          }
          return !opts.until;
        },
        appIcon: (px: number) => ({
          bg: drawIconBackground(px).toDataURL('image/png'),
          fg: drawIconForeground(px).toDataURL('image/png'),
          preview: drawIconPreview(px).toDataURL('image/png'),
        }),
        atlasPages: () => this.renderer.atlas.pages.map((c) => c.toDataURL('image/png')),
      };
      w2.__ww = this.hooks;
    }
    this.showHub();
    requestAnimationFrame((t) => this.loop(t));
  }

  private viewport() {
    // reduced effects also draws fewer pixels: the fill cost of big glows is what slower phones feel
    return { w: window.innerWidth, h: window.innerHeight, dpr: Math.min(window.devicePixelRatio || 1, this.dprCap) };
  }

  private dprCap = 2;

  private onResize(): void {
    const { w, h, dpr } = this.viewport();
    this.renderer.resize(w, h, dpr);
    const v = this.renderer.viewHalf();
    this.sim.viewHW = v.hw;
    this.sim.viewHH = v.hh;
    this.joy.release();
    this.renderer.frame(this.sim, 0);
    if (this.screen === 'hub') this.showHub();
  }

  private get ms(): ModeSave {
    return modeSave(this.save, this.mode.id);
  }

  private applySettings(): void {
    const s = this.save.settings;
    this.renderer.settings.shake = s.shake;
    this.renderer.settings.reducedFlashes = s.reducedFlashes;
    this.renderer.settings.reducedEffects = s.reducedEffects;
    this.renderer.applySettings();
    const cap = s.reducedEffects ? 1.5 : 2;
    if (cap !== this.dprCap) {
      this.dprCap = cap;
      const { w, h, dpr } = this.viewport();
      this.renderer.resize(w, h, dpr);
    }
    this.audio.setVolumes(s.music, s.sfx);
    this.fpsEl.classList.toggle('hidden', !s.showFps);
    document.body.classList.toggle('calm', s.reducedFlashes);
  }

  private haptic(ms: number): void {
    if (!this.save.settings.haptics) return;
    try {
      (window as unknown as { AndroidBridge?: { haptic(ms: number): void } }).AndroidBridge?.haptic(ms);
    } catch {
      /* no bridge in a browser */
    }
  }

  // ----------------------------------------------------------------- overlay

  private open(cls: string, ...nodes: (Node | string)[]): void {
    const o = this.overlay;
    o.className = 'open ' + cls;
    o.replaceChildren(...nodes);
    o.scrollTop = 0;
    // full-page menus cover the field; the HUD must not show through their headings
    this.hud.classList.toggle('covered', /scroll|results/.test(cls));
  }

  private close(): void {
    this.hud.classList.remove('covered');
    this.overlay.className = '';
    this.overlay.replaceChildren();
  }

  // --------------------------------------------------------- mode selection

  /**
   * The mode selection screen. Coming here releases whatever mode was loaded:
   * its sprites, scenery, pooled views, sounds and simulation.
   */
  private showHub(): void {
    this.screen = 'hub';
    this.leaveMode();
    this.hud.classList.add('hidden');
    this.hideCoach();
    this.banner.className = '';
    this.joy.setEnabled(false);
    this.audio.setMusic('title');

    const top = el('div', 'hub-top');
    top.append(el('div', 'title-kicker', 'Wick, the last lamplighter'), el('h1', 'title-xl hub-title', 'Wickwarden'));

    const rail = el('div', 'hub-rail' + (MODES.length === 1 ? ' single' : ''));
    this.previews = [];
    this.hubRail = rail;
    for (const mode of MODES) rail.append(this.modeCard(mode));

    const foot = el('div', 'hub-foot');
    this.hubDots = [];
    if (MODES.length > 1) {
      const dots = el('div', 'hub-dots');
      for (const mode of MODES) {
        const d = el('i', mode.id === this.mode.id ? 'on' : '');
        this.hubDots.push(d);
        dots.append(d);
      }
      foot.append(dots);
    }
    foot.append(button('Settings', 'btn ghost small', () => this.showSettings('hub')), el('div', 'version', `v${__VERSION_NAME__}`));
    this.open('hub', top, rail, foot);

    // open on the mode played last
    const i = Math.max(0, MODES.indexOf(this.mode));
    const card = rail.children[i] as HTMLElement | undefined;
    if (card) rail.scrollLeft = card.offsetLeft - (rail.clientWidth - card.offsetWidth) / 2;
    rail.addEventListener('scroll', () => this.hubScrolled(), { passive: true });
    this.paintPreviews(0);
  }

  /** Which card sits in the middle of the rail: that is the mode Back, the dots and the next launch remember. */
  private hubScrolled(): void {
    const rail = this.hubRail;
    if (!rail) return;
    const mid = rail.scrollLeft + rail.clientWidth / 2;
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < rail.children.length; i++) {
      const k = rail.children[i] as HTMLElement;
      const d = Math.abs(k.offsetLeft + k.offsetWidth / 2 - mid);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (MODES[best] && MODES[best] !== this.mode) {
      this.mode = MODES[best];
      this.hubDots.forEach((d, i) => d.classList.toggle('on', i === best));
    }
  }

  private modeCard(mode: ModeDef): HTMLElement {
    const ui = mode.ui;
    const m = modeSave(this.save, mode.id);
    const card = el('section', 'mode-card');
    card.dataset.mode = mode.id;

    const art = el('div', 'mode-art');
    const cv = document.createElement('canvas');
    art.append(cv);
    const c = cv.getContext('2d');
    if (c) this.previews.push({ mode, cv, c });
    const head = el('div', 'mode-head');
    head.append(el('div', 'mode-kicker', ui.kicker), el('h2', 'mode-title', ui.title));
    art.append(head);
    if (m.victories > 0) art.append(el('div', 'mode-done', m.victories === 1 ? `${ui.words.victory} seen` : `${m.victories} ${ui.words.victories.toLowerCase()}`));

    const body = el('div', 'mode-body');
    body.append(el('p', 'mode-text', ui.description));
    // difficulty: the pips and the three numbers below follow the level picked here
    const diff = el('div', 'mode-diff');
    const dp = el('span', 'mode-pips');
    const dv = el('span', 'mode-diff-v');
    diff.append(el('span', 'mode-diff-l', 'Difficulty'), dp, dv);
    const seg = el('div', 'mode-levels');
    const stats = el('div', 'mode-stats');
    const paint = () => {
      if (ui.cardStats) {
        // a mode that keeps other records shows those
        stats.replaceChildren(
          ...ui.cardStats(m).map((c) => {
            const t = el('div', 'stat' + (c.won ? ' mode-boss won' : ''));
            t.append(el('div', 'stat-v', c.value), el('div', 'stat-l', c.label));
            return t;
          }),
        );
      }
      const lv = m.levels[m.difficulty];
      const d = DIFFICULTIES[m.difficulty];
      const pips = Math.min(5, ui.difficultyPips + d.id);
      dp.replaceChildren();
      for (let i = 1; i <= 5; i++) dp.append(el('i', i <= pips ? 'on' : ''));
      dv.textContent = d.short || ui.difficulty;
      for (let i = 0; i < seg.children.length; i++) seg.children[i].classList.toggle('on', i === m.difficulty);
      if (ui.cardStats) return;
      const boss = el('div', 'stat mode-boss' + (lv.victories > 0 ? ' won' : ''));
      boss.append(
        el('div', 'stat-v', lv.victories > 0 ? (lv.victories > 1 ? `Felled ×${lv.victories}` : 'Felled') : lv.runs ? 'Unbeaten' : 'Unmet'),
        el('div', 'stat-l', ui.bossShort),
      );
      stats.replaceChildren(stat('Best time', lv.runs ? fmtTime(lv.bestTime) : '-'), stat('Most kills', lv.runs ? fmtNum(lv.bestKills) : '-'), boss);
    };
    for (const d of ui.oneDifficulty ? [] : DIFFICULTIES) {
      const b = el('button', 'mode-level' + (m.levels[d.id].victories > 0 ? ' won' : ''), d.name) as HTMLButtonElement;
      b.type = 'button';
      b.dataset.level = String(d.id);
      b.addEventListener('click', () => {
        if (this.screen !== 'hub' || m.difficulty === d.id) return;
        uiSound.tap();
        m.difficulty = d.id;
        storeSave(this.save);
        paint();
      });
      seg.append(b);
    }
    paint();
    body.append(diff, ...(ui.oneDifficulty ? [] : [seg]), stats);

    // achievements: one small medal each, lit when earned; the row opens the mode's journal
    const ach = el('button', 'mode-ach') as HTMLButtonElement;
    ach.type = 'button';
    const medals = el('span', 'mode-medals');
    let got = 0;
    for (const a of ui.achievements) {
      const on = m.achievements.includes(a.id);
      if (on) got++;
      const w = el('i', on ? 'on' : '');
      w.append(iconCanvas(a.icon, 48, on ? 'evolve' : 'skill'));
      medals.append(w);
    }
    ach.append(medals, el('span', 'mode-ach-n', `${got} / ${ui.achievements.length}`), el('span', 'mode-ach-go', ui.journal));
    ach.addEventListener('click', () => {
      uiSound.tap();
      this.mode = mode;
      this.showJournal();
    });
    body.append(ach);

    const play = button(ui.playLabel, 'btn mode-play', () => {
      if (this.screen !== 'hub') return;
      play.classList.add('locked');
      play.textContent = 'One moment…';
      this.mode = mode;
      // let the button repaint before the world is drawn into its atlas
      setTimeout(() => {
        if (this.screen === 'hub') this.play();
      }, 30);
    });
    body.append(play);
    card.append(art, body);
    return card;
  }

  /** Repaints the mode card illustrations that are on screen. */
  private paintPreviews(dt: number): void {
    this.hubT += dt;
    const vw = window.innerWidth;
    for (const p of this.previews) {
      const r = p.cv.getBoundingClientRect();
      if (r.width < 8 || r.right < 0 || r.left > vw) continue;
      const k = (r.width / PREVIEW_W) * Math.min(window.devicePixelRatio || 1, this.dprCap);
      const pw = Math.round(PREVIEW_W * k);
      const ph = Math.round(r.height * (pw / r.width));
      if (p.cv.width !== pw || p.cv.height !== ph) {
        p.cv.width = pw;
        p.cv.height = ph;
      }
      p.c.setTransform(k, 0, 0, k, 0, 0);
      p.mode.ui.preview(p.c, PREVIEW_W, ph / k, this.hubT, k);
    }
  }

  /** Loads a mode's world, sprites and sounds (only one mode is ever loaded). */
  private enterMode(mode: ModeDef): void {
    this.mode = mode;
    if (this.loaded === mode.id) return;
    this.leaveMode();
    this.renderer.loadMode(mode.view);
    this.unloadAudio = mode.audio.load ? mode.audio.load() : null;
    this.sound.mode = mode.audio;
    this.audio.setAmbience(mode.audio.ambience);
    this.loaded = mode.id;
    this.hudMode.replaceChildren();
    mode.ui.hud?.build(this.hudMode);
    if (this.save.lastMode !== mode.id) {
      this.save.lastMode = mode.id;
      storeSave(this.save);
    }
  }

  /** Releases the loaded mode completely. */
  private leaveMode(): void {
    this.previews = [];
    this.hubRail = null;
    if (!this.loaded) return;
    this.renderer.unloadMode();
    this.audio.setAmbience('');
    this.sound.mode = null;
    this.sound.reset();
    this.unloadAudio?.();
    this.unloadAudio = null;
    this.hudMode.replaceChildren();
    this.loaded = null;
    this.endT = -1;
    this.tutStep = -1;
    this.bossKind = '';
    this.lastRecord = null;
    this.lastSummary = null;
    // nothing of the finished run stays reachable
    this.sim = new Sim({ seed: 1, mode: this.mode.id });
  }

  // ----------------------------------------------------------------- starter

  /** Play: the mode's own pre-run screen if it has one, else the starter choice. */
  private play(): void {
    if (this.mode.ui.preRun) this.showPreRun();
    else this.showStarter();
  }

  /** A mode's own screen before the run (a level select). */
  private showPreRun(): void {
    const pre = this.mode.ui.preRun;
    if (!pre) return;
    this.enterMode(this.mode);
    this.screen = 'prerun';
    this.hud.classList.add('hidden');
    this.hideCoach();
    this.banner.className = '';
    this.joy.setEnabled(false);
    this.audio.setMusic('title');
    const nodes = pre.build({
      save: this.ms,
      start: (opts, replay) => {
        if (this.screen !== 'prerun') return;
        this.showStarter(opts, replay);
      },
      back: () => this.showHub(),
      store: () => storeSave(this.save),
    });
    this.open('dim scroll prerun', ...nodes);
  }

  private showStarter(extra: Partial<SimOptions> = {}, replay: Partial<SimOptions> = extra): void {
    this.enterMode(this.mode);
    this.startOpts = extra;
    this.replayOpts = replay;
    const ui = this.mode.ui;
    const ms = this.ms;
    this.screen = 'starter';
    this.hud.classList.add('hidden');
    this.joy.setEnabled(false);
    this.sim = new Sim({
      mode: this.mode.id,
      seed: (__DEVHOOKS__ && this.hooks?.seed) || (Date.now() & 0x7fffffff) || 1,
      tutorial: !ms.coachDone,
      difficulty: ui.oneDifficulty ? 0 : ms.difficulty,
      ...ui.simOptions(ms),
      ...extra,
    });
    const v = this.renderer.viewHalf();
    this.sim.viewHW = v.hw;
    this.sim.viewHH = v.hh;
    this.renderer.reset(this.sim);
    this.sound.reset();
    this.musicHeld = false;
    this.bossKind = '';
    this.endT = -1;
    this.audio.setMusic('title');
    // a mode may begin the run itself (a saved run carried on): no starter to choose
    if (this.sim.phase !== 'starter') {
      this.screen = 'starter';
      this.beginRun();
      return;
    }

    const wrap = el('div', 'cards');
    const els: HTMLButtonElement[] = [];
    this.sim.mode.starters.forEach((id, i) => {
      const d = SKILLS[id];
      const card: Card = { kind: 'skill', id, title: d.name, tag: d.role, from: 0, to: 1, text: d.blurb, hint: '' };
      const c = cardEl(card, 'starter');
      const wins = ms.starterWins[id] ?? 0;
      if (wins > 0) c.append(el('div', 'card-badge', wins === 1 ? `Seen the ${ui.words.victory.toLowerCase()}` : `${wins} ${ui.words.victories.toLowerCase()}`));
      c.addEventListener('click', () => {
        if (els.some((x) => x.classList.contains('locked'))) return;
        els.forEach((x, j) => x.classList.add('locked', j === i ? 'picked' : 'faded'));
        this.audio.play('card_pick');
        setTimeout(() => this.startRun(id), 200);
      });
      els.push(c);
      wrap.append(c);
    });
    this.open('dim', el('h2', 'title-md', ui.starterTitle), el('p', 'sub', ui.starterSub), wrap, button('Back', 'btn ghost small', () => (this.mode.ui.preRun ? this.showPreRun() : this.showHub()), true));
    this.audio.play('card_show');
  }

  private startRun(starter: SkillId): void {
    if (this.screen !== 'starter') return;
    this.sim.chooseStarter(starter);
    this.beginRun();
  }

  private beginRun(): void {
    this.close();
    this.hud.classList.remove('hidden');
    this.shown = { xp: -1, level: -1, hp: -1, maxHp: -1, sec: -1, build: '', boss: -2 };
    this.screen = 'run';
    this.joy.setEnabled(true);
    this.last = 0;
    this.audio.setIntensity(0);
    this.audio.setMusic(this.mode.audio.music(this.sim));
    this.tutMoved = 0;
    if (!this.ms.coachDone) this.tutorial(0);
    else this.tutStep = -1;
  }

  // ---------------------------------------------------------------- tutorial

  private tutorial(step: number): void {
    this.tutStep = step;
    this.tutT = 0;
    const c = this.coach;
    const lines = this.mode.ui.coach;
    if (step >= lines.length) {
      this.hideCoach();
      this.tutStep = -1;
      const ms = this.ms;
      if (!ms.coachDone) {
        ms.coachDone = true;
        storeSave(this.save);
      }
      return;
    }
    const text = lines[step];
    c.replaceChildren();
    if (step === 0) {
      const demo = el('div', 'coach-demo');
      demo.append(el('i', 'coach-ring'), el('i', 'coach-thumb'));
      c.append(demo);
    } else if (step === 3) c.append(el('i', 'coach-mark'));
    c.append(el('div', 'coach-text', text));
    c.className = 'show';
  }

  private hideCoach(): void {
    this.coach.className = '';
  }

  private updateTutorial(dt: number): void {
    if (this.tutStep < 0) return;
    this.tutT += dt;
    const sim = this.sim;
    switch (this.tutStep) {
      case 0:
        if (sim.hero.moving) this.tutMoved += dt;
        if (this.tutMoved > 1.1) this.tutorial(1);
        break;
      case 1:
        if (this.tutT > 4.5) this.tutorial(2);
        break;
      case 2:
        if (sim.stats.gems >= 2 || this.tutT > 14) this.tutorial(3);
        break;
      default:
        // a mode's own extra lessons follow the four shared ones
        if (this.tutT > (this.tutStep > 3 ? 6.5 : 5)) this.tutorial(this.tutStep + 1);
    }
  }

  // ------------------------------------------------------------------- pause

  pause(): void {
    this.joy.release();
    if (this.screen !== 'run' || this.sim.phase !== 'playing') return;
    this.screen = 'paused';
    this.joy.setEnabled(false);
    this.showPause();
  }

  private showPause(): void {
    const sim = this.sim;
    this.banner.classList.add('under'); // an announcement waits behind the pause instead of showing through it
    const info = el('div', 'stat-row');
    const words = this.mode.ui.words;
    info.append(stat('Time', fmtTime(sim.time)), stat('Level', String(sim.hero.level)), stat(words.kills, fmtNum(sim.stats.kills)));
    const level = el('p', 'sub level-line', this.mode.ui.oneDifficulty ? this.mode.ui.title : `${this.mode.ui.title} · ${sim.diff.name}`);
    let armed = false;
    const quit = button(words.giveUp, 'btn ghost small', () => {
      if (!armed) {
        armed = true;
        quit.textContent = 'Tap again to give up';
        quit.classList.add('warn');
        return;
      }
      this.finishRun();
    });
    this.open(
      'dim',
      el('h2', 'title-md', 'Paused'),
      el('p', 'sub', words.pausedSub),
      level,
      info,
      this.buildPanel(),
      button('Resume', 'btn', () => this.resume()),
      button('Settings', 'btn ghost', () => this.showSettings('paused')),
      quit,
    );
  }

  /** The powers currently carried, with tiers (pause and results screens). */
  private buildPanel(): HTMLElement {
    const h = this.sim.hero;
    const panel = el('div', 'build');
    for (const s of h.skills) {
      const d = SKILLS[s.id];
      const it = el('div', 'build-item' + (s.evolved ? ' evo' : ''));
      it.append(iconCanvas(s.evolved ? s.id + '_evo' : s.id, 96, s.evolved ? 'evolve' : 'skill'));
      it.append(s.evolved ? el('div', 'build-evo', 'Evolved') : pips(s.tier, 0, MAX_TIER));
      it.append(el('div', 'build-name', s.evolved ? d.evoName : d.name));
      panel.append(it);
    }
    for (const [id, lv] of Object.entries(h.passives)) {
      const it = el('div', 'build-item');
      it.append(iconCanvas(id, 96, 'passive'), pips(lv, 0, MAX_PASSIVE), el('div', 'build-name', PASSIVES[id].name));
      panel.append(it);
    }
    return panel;
  }

  resume(): void {
    if (this.screen !== 'paused') return;
    this.close();
    this.banner.classList.remove('under');
    this.screen = 'run';
    this.joy.setEnabled(true);
    this.last = 0;
  }

  private background(): void {
    this.joy.release();
    this.pause();
    this.audio.suspend();
  }

  private foreground(): void {
    this.last = 0;
    this.audio.resume();
  }

  /** Android Back. Returns true when the game handled it. */
  back(): boolean {
    switch (this.screen) {
      case 'run':
        if (this.sim.phase === 'playing') this.pause();
        return true;
      case 'paused':
        this.audio.play('ui_back');
        this.resume();
        return true;
      case 'cards':
        return true; // a choice is owed; Back must not skip it
      case 'interlude':
        // the mode has saved the run here: Back leaves, and the run waits for the next launch
        this.audio.play('ui_back');
        this.showHub();
        return true;
      case 'prerun':
        this.audio.play('ui_back');
        this.showHub();
        return true;
      case 'settings':
        this.audio.play('ui_back');
        this.leaveSettings();
        return true;
      case 'starter':
        this.audio.play('ui_back');
        if (this.mode.ui.preRun) this.showPreRun();
        else this.showHub();
        return true;
      case 'journal':
      case 'results':
        this.audio.play('ui_back');
        this.showHub();
        return true;
      default:
        return false; // mode selection: leave the app
    }
  }

  // ---------------------------------------------------------------- settings

  private showSettings(from: 'hub' | 'paused'): void {
    this.settingsFrom = from;
    this.screen = 'settings';
    const s = this.save.settings;
    const commit = () => {
      storeSave(this.save);
      this.applySettings();
    };
    const list = el('div', 'settings');
    const row = (label: string, note: string, control: HTMLElement) => {
      const r = el('div', 'set-row');
      const l = el('div', 'set-label');
      l.append(el('div', 'set-name', label));
      if (note) l.append(el('div', 'set-note', note));
      r.append(l, control);
      list.append(r);
    };
    row(
      'Music',
      '',
      slider(s.music, (v, done) => {
        s.music = v;
        this.audio.setVolumes(s.music, s.sfx);
        if (done) commit();
      }),
    );
    row(
      'Effects',
      '',
      slider(s.sfx, (v, done) => {
        s.sfx = v;
        this.audio.setVolumes(s.music, s.sfx);
        if (done) {
          commit();
          this.audio.play('gem');
        }
      }),
    );
    const tg = (key: 'shake' | 'reducedFlashes' | 'reducedEffects' | 'showFps' | 'haptics') =>
      toggle(s[key], (v) => {
        s[key] = v;
        commit();
        if (key === 'haptics' && v) this.haptic(30);
      });
    row('Screen shake', '', tg('shake'));
    row('Reduced flashes', 'Softens lightning and full-screen flashes', tg('reducedFlashes'));
    row('Reduced effects', 'Fewer particles and a lighter picture, for slower phones', tg('reducedEffects'));
    row('Show FPS', 'Frame rate and frame time while you play', tg('showFps'));
    row('Vibration', '', tg('haptics'));
    this.open(
      'dim scroll centred',
      el('h2', 'title-md', 'Settings'),
      list,
      button('Done', 'btn', () => this.leaveSettings(), true),
      el('div', 'version', `Wickwarden v${__VERSION_NAME__} (build ${__VERSION_CODE__})`),
      el('div', 'version', 'Fonts: Grenze Gotisch and Nunito, SIL Open Font License 1.1. Drawn with PixiJS (MIT).'),
    );
  }

  private leaveSettings(): void {
    storeSave(this.save);
    if (this.settingsFrom === 'paused') {
      this.screen = 'paused';
      this.showPause();
    } else this.showHub();
  }

  // ----------------------------------------------------------------- journal

  /** A mode's book of records: statistics, achievements, evolutions, secrets and its unlock. */
  private showJournal(): void {
    this.screen = 'journal';
    const ui = this.mode.ui;
    const w = ui.words;
    const m = this.ms;
    const rules = new Sim({ seed: 1, mode: this.mode.id }).mode;
    const rec = el('div', 'stat-grid');
    rec.append(
      stat(w.runs, String(m.runs)),
      stat(w.victories, String(m.victories)),
      stat(w.bestTime, m.runs ? fmtTime(m.bestTime) : '-'),
      stat('Best level', m.runs ? String(m.bestLevel) : '-'),
      stat('Most ' + w.kills.toLowerCase(), m.runs ? fmtNum(m.bestKills) : '-'),
      stat(w.fastest, m.fastestWin ? fmtTime(m.fastestWin) : '-'),
    );
    if (ui.midBossCount > 0) rec.append(stat('Mid-bosses felled', String(m.midBosses)));
    rec.append(stat(`${ui.bossShort} felled`, String(m.finalBosses)));

    // the same records, one line per difficulty level
    const levels = el('div', 'level-table');
    for (const d of DIFFICULTIES) {
      const lv = m.levels[d.id];
      const row = el('div', 'level-row' + (lv.victories > 0 ? ' won' : ''));
      row.append(
        el('b', '', d.name),
        el('span', '', lv.runs ? `${lv.runs} ${(lv.runs === 1 ? w.run : w.runs).toLowerCase()}` : 'not tried'),
        el('span', '', lv.runs ? `best ${fmtTime(lv.bestTime)}` : ''),
        el('span', '', lv.victories ? `${lv.victories} ${(lv.victories === 1 ? w.victory : w.victories).toLowerCase()}` : ''),
        el('span', '', lv.fastestWin ? `fastest ${fmtTime(lv.fastestWin)}` : ''),
      );
      levels.append(row);
    }

    const ach = el('div', 'grim-list');
    for (const a of ui.achievements) {
      const found = m.achievements.includes(a.id);
      const it = el('div', 'grim-item' + (found ? ' found' : ''));
      it.append(iconCanvas(a.icon, 112, found ? 'evolve' : 'skill'));
      const b = el('div', 'grim-body');
      b.append(el('div', 'grim-name', a.name), el('div', 'grim-text', a.text));
      it.append(b);
      ach.append(it);
    }
    const evo = el('div', 'grim-list');
    for (const id of rules.actives) {
      const d = SKILLS[id];
      if (!d.evoWith) continue;
      const found = m.evolutions.includes(id);
      const it = el('div', 'grim-item' + (found ? ' found' : ''));
      it.append(iconCanvas(found ? id + '_evo' : id, 112, found ? 'evolve' : 'skill'));
      const b = el('div', 'grim-body');
      b.append(
        el('div', 'grim-name', found ? d.evoName : 'Undiscovered'),
        el('div', 'grim-text', found ? d.evoText : `${d.name} has a greater form.`),
        el('div', 'card-hint', `${d.name} at Tier ${MAX_TIER} + ${PASSIVES[d.evoWith].name}`),
      );
      it.append(b);
      evo.append(it);
    }
    const sec = el('div', 'grim-list');
    for (const [key, name, text, tease, icon] of ui.secrets) {
      const found = m.secrets.includes(key);
      const it = el('div', 'grim-item' + (found ? ' found' : ''));
      it.append(iconCanvas(icon, 112, 'skill'));
      const b = el('div', 'grim-body');
      b.append(el('div', 'grim-name', found ? name : 'A secret'), el('div', 'grim-text', found ? text : tease));
      it.append(b);
      sec.append(it);
    }
    const [unlockId, unlockName, unlockText, unlockTease] = ui.unlock;
    const has = m.unlocks.includes(unlockId);
    const perk = el('div', 'grim-perk' + (has ? ' found' : ''));
    perk.append(el('div', 'grim-name', has ? unlockName : 'Locked'), el('div', 'grim-text', has ? unlockText : unlockTease));
    const got = ui.achievements.filter((a) => m.achievements.includes(a.id)).length;
    this.open(
      'dim scroll',
      el('h2', 'title-md', ui.journal),
      el('p', 'sub', ui.title),
      rec,
      ...(this.mode.ui.oneDifficulty ? [] : [el('h3', 'title-sm', 'By difficulty'), levels]),
      el('h3', 'title-sm', `Achievements · ${got} / ${ui.achievements.length}`),
      ach,
      el('h3', 'title-sm', 'Evolutions'),
      evo,
      el('h3', 'title-sm', 'Secrets'),
      sec,
      el('h3', 'title-sm', 'Unlocked'),
      perk,
      button('Back', 'btn', () => this.showHub(), true),
    );
  }

  // ------------------------------------------------------------------- cards

  private showCards(): void {
    this.screen = 'cards';
    this.cardsT = 0.45;
    this.joy.setEnabled(false);
    const sim = this.sim;
    const cards = sim.cards;
    const evolving = cards.some((c) => c.kind === 'evolve');
    const ctx = sim.cardCtx;
    // a reward offered by the mode has its own heading: the banner that announced it steps aside
    if (ctx.source === 'gift') {
      this.banner.classList.add('out');
      this.bannerT = 0;
    }
    // any other announcement waits behind the choice instead of showing through its heading
    this.banner.classList.add('under');
    const level = sim.hero.level - sim.pendingLevels + 1;
    const wrap = el('div', 'cards');
    const els: HTMLButtonElement[] = [];
    cards.forEach((card, i) => {
      const c = cardEl(card, 'locked');
      c.addEventListener('click', () => {
        if (c.classList.contains('locked')) return;
        els.forEach((x, j) => x.classList.add('locked', j === i ? 'picked' : 'faded'));
        this.audio.play('card_pick');
        setTimeout(() => this.pickCard(i), 170);
      });
      els.push(c);
      wrap.append(c);
    });
    const nodes: (Node | string)[] =
      ctx.source === 'level'
        ? [
            el('h2', 'title-md', evolving ? 'A power awakens' : `Level ${level}`),
            el('p', 'sub', sim.pendingLevels > 1 ? `Choose one power. ${sim.pendingLevels - 1} more to come.` : 'Choose one power'),
            wrap,
          ]
        : [el('h2', 'title-md', ctx.title), el('p', 'sub', ctx.sub), wrap];
    let rr: HTMLButtonElement | null = null;
    if (sim.hero.rerolls > 0 && ctx.source === 'level') {
      rr = button('Redraw cards', 'btn ghost small locked', () => {
        if (rr!.classList.contains('locked')) return;
        if (sim.reroll()) this.showCards();
      });
      nodes.push(rr);
    }
    this.open('dim cardscreen', ...nodes);
    this.audio.play('card_show');
    // a thumb that was steering must not pick a card by accident
    setTimeout(() => {
      els.forEach((x) => x.classList.remove('locked'));
      rr?.classList.remove('locked');
    }, 420);
  }

  private pickCard(i: number): void {
    if (this.screen !== 'cards') return;
    this.sim.chooseCard(i);
    this.drainEvents(0);
    if (this.sim.phase === 'levelup') {
      this.showCards();
      return;
    }
    this.close();
    this.banner.classList.remove('under');
    this.screen = 'run';
    this.joy.setEnabled(true);
    this.last = 0;
    if (this.tutStep >= 0 && this.tutStep <= 3) this.tutorial(4);
  }

  // --------------------------------------------------------------- interlude

  /** A mode's own screen between encounters. The run is saved before it shows. */
  private showInterlude(): void {
    const il = this.mode.ui.interlude;
    if (!il) return;
    this.screen = 'interlude';
    this.joy.release();
    this.joy.setEnabled(false);
    this.hideCoach();
    this.banner.classList.add('out');
    const sim = this.sim;
    if (il.checkpoint) {
      il.checkpoint(sim, this.ms);
      storeSave(this.save);
    }
    const go = () => {
      if (this.screen !== 'interlude') return;
      il.go(sim);
      this.close();
      this.screen = 'run';
      this.joy.setEnabled(true);
      this.last = 0;
    };
    if (__DEVHOOKS__ && this.hooks?.autoCards) {
      go();
      return;
    }
    this.open('dim scroll interlude', ...il.build(sim, { go, leave: () => this.showHub() }));
  }

  // ----------------------------------------------------------------- results

  private finishRun(): void {
    const sum = this.sim.summary();
    const ui = this.mode.ui;
    this.lastSummary = sum;
    // a mode may keep its own records, and keep a practice run out of the shared ones
    const shared = ui.recordRun ? ui.recordRun(this.ms, sum, this.sim) : true;
    if (shared) this.lastRecord = recordRun(this.save, sum, runRules(ui, sum));
    else {
      storeSave(this.save);
      this.lastRecord = { newBestTime: false, newBestLevel: false, newBestKills: false, fastestWin: false, firstVictory: false, firstVictoryAtLevel: false, newEvolutions: [], newSecrets: [], newAchievements: [], newUnlocks: [] };
    }
    this.showResults(sum, this.lastRecord);
  }

  private showResults(s: RunSummary, rec: RunRecord): void {
    this.screen = 'results';
    const ui = this.mode.ui;
    const w = ui.words;
    this.joy.setEnabled(false);
    this.hud.classList.add('hidden');
    this.hideCoach();
    this.banner.className = '';
    this.audio.setMusic(s.victory ? this.mode.audio.victory : this.mode.audio.defeat);
    const head = el('h2', 'title-lg' + (s.victory ? ' win' : ''), ui.resultsTitle(s));
    const sub = el('p', 'sub', ui.resultsSub(s));
    const level = el('p', 'sub level-line', ui.oneDifficulty ? ui.title : `${ui.title} · ${DIFFICULTIES[s.difficulty].name}`);
    const grid = el('div', 'stat-grid');
    grid.append(stat('Survived', fmtTime(s.time), rec.newBestTime), stat('Level', String(s.level), rec.newBestLevel), stat(w.kills, fmtNum(s.kills), rec.newBestKills));
    for (const [label, value] of ui.resultsStats(s)) grid.append(stat(label, value));
    grid.append(stat('Damage taken', fmtNum(s.damageTaken)));
    const news = el('div', 'news');
    for (const id of rec.newUnlocks) if (id === ui.unlock[0]) news.append(newsLine(`Unlocked: ${ui.unlock[1]}`, ui.unlock[2]));
    if (rec.firstVictoryAtLevel) news.append(newsLine(`First ${w.victory.toLowerCase()} on ${DIFFICULTIES[s.difficulty].name}`, fmtTime(s.time)));
    if (rec.fastestWin) news.append(newsLine(`${w.fastest} yet`, fmtTime(s.time)));
    for (const id of rec.newAchievements) {
      const a = ui.achievements.find((x) => x.id === id);
      if (a) news.append(newsLine('Achievement', a.name));
    }
    for (const e of rec.newEvolutions) news.append(newsLine(`New in the ${ui.journal}`, SKILLS[e].evoName));
    for (const k of rec.newSecrets) news.append(newsLine('Secret found', ui.sources[k]?.name ?? ui.secrets.find((x) => x[0] === k)?.[1] ?? k));

    // damage by power
    const dmg = el('div', 'dmg');
    const rows = Object.entries(s.damageBy)
      .filter(([k, v]) => k !== 'other' && (v ?? 0) > 0)
      .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)) as [string, number][];
    const total = rows.reduce((n, r) => n + r[1], 0) || 1;
    const top = rows.length ? rows[0][1] : 1;
    for (const [k, v] of rows) {
      const sk = s.skills.find((x) => x.id === k);
      const name = sk ? sk.name : (ui.sources[k]?.name ?? (SKILLS[k]?.name || k));
      const icon = sk ? (sk.evolved ? k + '_evo' : k) : (ui.sources[k]?.icon ?? k);
      const r = el('div', 'dmg-row');
      const bar = el('div', 'dmg-bar');
      const fill = el('i');
      fill.style.width = Math.max(2, (v / top) * 100) + '%';
      bar.append(fill);
      const mid = el('div', 'dmg-mid');
      const line = el('div', 'dmg-line');
      line.append(el('span', 'dmg-name', name), el('span', 'dmg-val', `${fmtNum(v)} · ${Math.round((v / total) * 100)}%`));
      mid.append(line, bar);
      r.append(iconCanvas(icon, 72, sk?.evolved ? 'evolve' : 'skill'), mid);
      dmg.append(r);
    }
    const nodes: (Node | string)[] = [head, sub, level, grid];
    if (news.childElementCount) nodes.push(news);
    if (rows.length) nodes.push(el('h3', 'title-sm', 'Damage by power'), dmg);
    nodes.push(el('h3', 'title-sm', 'Carried'), this.buildPanel());
    const row = el('div', 'btn-row');
    row.append(
      button('Modes', 'btn ghost', () => this.showHub(), true),
      button(s.victory ? w.replayWin : w.replayLoss, 'btn', () => this.showStarter(this.replayOpts)),
    );
    nodes.push(row);
    this.open('dim scroll results' + (s.victory ? ' win' : ''), ...nodes);
  }

  // --------------------------------------------------------------------- HUD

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
    pause.addEventListener('click', () => {
      this.audio.play('ui_tap');
      this.pause();
    });
    row.append(this.hudLevel, this.hudHp, this.hudTime, pause);
    this.hudBuild = el('div', 'hud-build');
    this.hudBoss = el('div', 'hud-boss hidden');
    this.hudBossBar = el('div', 'hud-boss-bar');
    this.hudBossFill = el('i', 'hud-boss-fill');
    this.hudBossBar.append(this.hudBossFill);
    this.hudBossName = el('div', 'hud-boss-name');
    this.hudBoss.append(this.hudBossName, this.hudBossBar);
    this.hudMode = el('div', 'hud-mode');
    this.hud.append(xp, row, this.hudBuild, this.hudBoss, this.hudMode);
  }

  /** Names the boss bar and places its phase ticks for the boss now on the field. */
  private dressBossBar(kind: string): void {
    this.bossKind = kind;
    const bar = this.mode.ui.bossBar(kind);
    this.hudBossName.textContent = bar.name;
    this.hudBoss.dataset.kind = kind;
    this.hudBossBar.replaceChildren(this.hudBossFill);
    for (const f of bar.ticks) {
      const t = el('i', 'tick');
      t.style.left = f * 100 + '%';
      this.hudBossBar.append(t);
    }
  }

  private updateHud(): void {
    const sim = this.sim;
    const h = sim.hero;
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
      this.hudHpText.textContent = `${Math.max(0, hp)} / ${h.maxHp}`;
      this.hudHp.classList.toggle('low', h.hp / h.maxHp < 0.3);
    }
    const sec = Math.floor(sim.time);
    if (sec !== s.sec) {
      s.sec = sec;
      this.hudTime.textContent = fmtTime(sec);
      this.hudTime.classList.toggle('late', this.mode.ui.clockLate(sim));
    }
    let sig = '';
    for (const k of h.skills) sig += k.id + k.tier + (k.evolved ? 'e' : '') + ',';
    for (const id in h.passives) sig += id + h.passives[id] + ',';
    if (sig !== s.build) {
      s.build = sig;
      const kids: HTMLElement[] = [];
      for (const k of h.skills) {
        const it = el('div', 'hb' + (k.evolved ? ' evo' : ''));
        it.append(iconCanvas(k.evolved ? k.id + '_evo' : k.id, 64, k.evolved ? 'evolve' : 'skill'), el('b', '', k.evolved ? '' : String(k.tier)));
        kids.push(it);
      }
      if (Object.keys(h.passives).length) kids.push(el('div', 'hb-gap'));
      for (const [id, lv] of Object.entries(h.passives)) {
        const it = el('div', 'hb passive');
        it.append(iconCanvas(id, 64, 'passive'), el('b', '', String(lv)));
        kids.push(it);
      }
      this.hudBuild.replaceChildren(...kids);
    }
    const b = sim.boss;
    const bv = b && b.hp > 0 ? Math.round((b.hp / b.maxHp) * 300) : -1;
    if (b && b.kind !== this.bossKind) this.dressBossBar(b.kind);
    this.mode.ui.hud?.update(sim);
    if (bv !== s.boss) {
      s.boss = bv;
      this.hudBoss.classList.toggle('hidden', bv < 0);
      if (bv >= 0) this.hudBossFill.style.transform = `scaleX(${bv / 300})`;
    }
  }

  private announce(text: string, sub: string, tone: string): void {
    const b = this.banner;
    b.replaceChildren(el('div', 'banner-title', text), el('div', 'banner-sub', sub));
    b.className = '';
    void b.offsetWidth; // restart the entrance animation
    b.className = 'show tone-' + tone;
    this.bannerT = tone === 'boss' ? 3.6 : 2.8;
  }

  // -------------------------------------------------------------------- loop

  /** Feeds pending simulation events to the picture, the sound and the HUD. */
  private drainEvents(simDt: number): void {
    const sim = this.sim;
    const evs = sim.events;
    if (__DEVHOOKS__ && this.hooks?.watch) {
      const w = this.hooks.watch;
      // 'm:swing' watches one kind of a mode's own events
      const [wt, wk] = w.type.split(':');
      for (const ev of evs) if (ev.t === wt && (!wk || (ev.t === 'm' && ev.k === wk)) && (!w.big || (ev.t === 'bolt' && ev.big > 0))) w.count--;
      if (w.count <= 0) {
        this.hooks.freezeIn = w.delay;
        this.hooks.watch = null;
      }
    }
    if (evs.length) {
      this.renderer.handleEvents(evs, sim);
      this.sound.handle(evs, sim);
      for (const ev of evs) this.onEvent(ev);
      evs.length = 0;
    }
    this.sound.tick(simDt, sim);
  }

  private onEvent(ev: SimEvent): void {
    switch (ev.t) {
      case 'announce':
        this.announce(ev.text, ev.sub, ev.tone);
        if (ev.tone !== 'wave') this.haptic(40);
        break;
      case 'evolve':
        this.announce(SKILLS[ev.skill].evoName, `${SKILLS[ev.skill].name} has evolved`, 'good');
        this.haptic(60);
        break;
      case 'heroHurt':
        this.haptic(25);
        break;
      case 'bossPhase': {
        const line = this.mode.ui.phaseBanner(this.sim.boss?.kind ?? this.bossKind, ev.phase);
        if (line) {
          this.announce(line[0], line[1], 'boss');
          // a fight goes on under this one
          if (this.mode.ui.briefBanners) this.bannerT = 2;
        }
        this.haptic(50);
        break;
      }
      case 'bossDown':
        // the last boss takes the music with it; after a mid-boss the mode's own track returns
        if (this.sim.stats.bossDefeated) {
          this.musicHeld = true;
          this.audio.setMusic('none');
        }
        if (this.mode.ui.briefBanners && this.bannerT > 0) {
          this.bannerT = 0;
          this.banner.classList.add('out');
        }
        this.haptic(120);
        break;
      case 'victory':
        this.endT = 0.5;
        break;
      case 'defeat':
        this.musicHeld = true;
        this.audio.setMusic('none');
        this.haptic(150);
        this.endT = 1.7;
        break;
      default:
        break;
    }
  }

  private loop(ts: number): void {
    requestAnimationFrame((t) => this.loop(t));
    if (__DEVHOOKS__ && this.hooks?.freeze) {
      this.last = ts;
      return;
    }
    if (this.last === 0) this.last = ts;
    const raw = (ts - this.last) / 1000;
    this.last = ts;
    const dt = Math.max(0, Math.min(0.1, raw));
    const sim = this.sim;
    const hooks = __DEVHOOKS__ ? this.hooks : null;

    switch (this.screen) {
      case 'run': {
        let simDt = 0;
        const t0 = __DEVHOOKS__ && hooks?.perf ? performance.now() : 0;
        if (sim.phase === 'playing') {
          if (__DEVHOOKS__ && hooks?.bot) botInput(sim, this.input);
          else this.joy.read(this.input);
          let left = dt * (__DEVHOOKS__ && hooks ? hooks.speed : 1);
          const il = this.mode.ui.interlude;
          while (left > 1e-5) {
            const d = Math.min(left, 1 / 50);
            sim.step(d, this.input);
            left -= d;
            simDt += d;
            if (__DEVHOOKS__ && hooks?.bot && sim.tick % 4 === 0) botInput(sim, this.input);
            if (sim.phase !== 'playing') break;
            if (il && il.waiting(sim)) break;
          }
        }
        this.drainEvents(simDt);
        this.updateTutorial(simDt);
        this.updateHud();
        if (this.bannerT > 0) {
          this.bannerT -= dt;
          if (this.bannerT <= 0) this.banner.classList.add('out');
        }
        if (!this.musicHeld) {
          this.audio.setMusic(this.mode.audio.music(sim));
          this.audio.setIntensity(this.mode.audio.intensity(sim));
        }
        const il = this.mode.ui.interlude;
        if (il && sim.phase === 'playing' && il.waiting(sim)) this.showInterlude();
        else if (sim.phase === 'levelup') {
          this.showCards();
          if (__DEVHOOKS__ && hooks?.autoCards) {
            this.sim.chooseCard(greedyPolicy(sim.cards, sim));
            while (sim.phase === 'levelup') this.sim.chooseCard(greedyPolicy(sim.cards, sim));
            this.close();
            this.screen = 'run';
            this.joy.setEnabled(true);
          }
        } else if (this.endT >= 0) {
          this.endT -= dt;
          if (this.endT < 0) this.finishRun();
        }
        const t1 = __DEVHOOKS__ && hooks?.perf ? performance.now() : 0;
        this.renderer.frame(sim, dt);
        if (__DEVHOOKS__ && hooks?.perf) {
          const t2 = performance.now();
          hooks.perf.sim.push(t1 - t0);
          hooks.perf.draw.push(t2 - t1);
          hooks.perf.frame.push(raw * 1000);
        }
        break;
      }
      case 'cards':
        // let the level-up flourish finish, then hold the field perfectly still
        if (this.cardsT > 0) {
          this.cardsT -= dt;
          this.renderer.frame(sim, dt * Math.max(0, this.cardsT / 0.45));
        }
        break;
      case 'paused':
      case 'interlude':
        break;
      case 'settings':
      case 'journal':
      case 'results':
        break;
      case 'hub':
        this.paintPreviews(dt);
        break;
      default:
        // starter choice: the world idles behind the menu
        this.renderer.frame(sim, dt);
    }

    if (__DEVHOOKS__ && this.hooks && this.hooks.freezeIn >= 0) {
      this.hooks.freezeIn -= dt;
      if (this.hooks.freezeIn < 0) this.hooks.freeze = true;
    }
    if (this.save.settings.showFps) {
      this.fAcc += raw;
      this.fN++;
      if (raw > this.fMax) this.fMax = raw;
      if (this.fAcc >= 0.5) {
        const ms = (this.fAcc / this.fN) * 1000;
        this.fpsEl.textContent = `${Math.round(1000 / ms)} fps · ${ms.toFixed(1)} ms · worst ${(this.fMax * 1000).toFixed(0)} ms`;
        this.fAcc = 0;
        this.fN = 0;
        this.fMax = 0;
      }
    }
  }
}

function stat(label: string, value: string, best = false): HTMLElement {
  const s = el('div', 'stat' + (best ? ' best' : ''));
  s.append(el('div', 'stat-v', value), el('div', 'stat-l', label));
  if (best) s.append(el('div', 'stat-best', 'New best'));
  return s;
}

function newsLine(title: string, text: string): HTMLElement {
  const n = el('div', 'news-line');
  n.append(el('i', 'news-gem'), el('b', '', title), el('span', '', text));
  return n;
}

const game = new Game();
game.boot().catch((err) => {
  const p = document.createElement('pre');
  p.style.cssText = 'position:fixed;inset:0;margin:0;padding:16px;color:#ffd98a;background:#0a0d1c;white-space:pre-wrap;font:12px monospace;z-index:99';
  p.textContent = 'Wickwarden could not start.\n\n' + (err && err.stack ? err.stack : String(err));
  document.body.append(p);
});

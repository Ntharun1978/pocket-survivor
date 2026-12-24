import { DIFFICULTIES, difficultyId, type Difficulty } from './difficulty';
import { ENEMIES, HERO_BASE_HP, HERO_BASE_PICKUP, HERO_BASE_SPEED, MAX_TIER, PASSIVES, SKILLS, xpForLevel } from './data';
import { updateEnemy } from './enemies';
import { rulesFor, type ModeRules, type ModeRuntime, type Pacer } from './mode';
import { Rng } from './rng';
import { updateSkills, updateStrikes, updateShots, updatePools } from './skills';
import type {
  Card,
  CardContext,
  DamageSource,
  Enemy,
  EnemyKind,
  EnemyShot,
  Gem,
  Hazard,
  Hero,
  Input,
  Moth,
  OwnedSkill,
  PassiveId,
  Phase,
  Pool,
  RunStats,
  Shot,
  SimEvent,
  SkillId,
  Strike,
  Wisp,
} from './types';
import { applyCard, rollCards } from './upgrades';

export const HERO_R = 12;
const GRID_CELL = 72;
const GRID_HALF = 1800;
const GRID_N = Math.ceil((GRID_HALF * 2) / GRID_CELL);
const MAX_GEMS = 260;

/** A landmark the hero can light by walking up to it (the Gloamfen's lamps). */
export interface Lamp {
  id: number;
  x: number;
  y: number;
  lit: boolean;
}

export interface SimOptions {
  /** Which registered mode to play. Defaults to the Gloamfen (Mode 1). */
  mode?: string;
  seed?: number;
  /** One free card reroll per run (unlocked by a first victory). */
  rerolls?: number;
  /** Gentler opening while the controls are being taught. */
  tutorial?: boolean;
  /** What the mode's saved record has unlocked for this run (the mode reads them). */
  perks?: string[];
  /** Start data owned by the mode (where a run begins, a saved run to resume). Only that mode's init reads it. */
  modeData?: unknown;
  /** Difficulty level (0 Normal, 1 Hard, 2 Brutal). Defaults to Normal. */
  difficulty?: number;
}

const LEVEL_CARDS: CardContext = { source: 'level', title: '', sub: '' };

export class Sim {
  /** The rules of the mode being played, and their state for this run. */
  mode: ModeRules;
  rt: ModeRuntime;
  /** The active mode's own per-run state (typed inside the mode). */
  ms: unknown = null;
  rng: Rng;
  seed: number;
  phase: Phase = 'starter';
  /** Survival clock in seconds. Only advances while combat is live. */
  time = 0;
  tick = 0;
  hero: Hero;
  enemies: Enemy[] = [];
  gems: Gem[] = [];
  shots: Shot[] = [];
  eshots: EnemyShot[] = [];
  hazards: Hazard[] = [];
  pools: Pool[] = [];
  strikes: Strike[] = [];
  moths: Moth[] = [];
  wisps: Wisp[] = [];
  events: SimEvent[] = [];
  cards: Card[] = [];
  /** Why the current cards are offered. */
  cardCtx: CardContext = LEVEL_CARDS;
  /** Card sets a mode has handed out that are waiting behind the current choice. */
  private giftQueue: { cards: Card[]; ctx: CardContext }[] = [];
  pendingLevels = 0;
  resumeGrace = 0;
  stats: RunStats;
  /** The mode's pacing: a wave director, or a scripted run of encounters. */
  director: Pacer;
  /** Landmarks that can be lit (the Gloamfen's lamps; empty elsewhere). */
  lamps: Lamp[] = [];
  boss: Enemy | null = null;
  bossPhase = 0;
  /** Counts down after the boss falls; victory when it reaches zero. */
  winT = 0;
  tutorial: boolean;
  perks: string[];
  /** The mode's own start data (SimOptions.modeData). */
  modeData: unknown;
  /** Half extents of what the player can see, so spawns appear just off-screen. */
  viewHW = 215;
  viewHH = 440;
  /** Centre of the spatial grid. Fixed for an arena; a travelling mode moves it with the hero. */
  gridX = 0;
  gridY = 0;
  /** The difficulty this run is played at. */
  readonly diff: Difficulty;
  /** How far into the opening a harder level's extra crowd has arrived (seconds until it is all there). */
  static readonly SWELL = 90;
  private nextId = 1;
  private grid: Enemy[][] = [];
  private scratch: Enemy[] = [];

  constructor(opts: SimOptions = {}) {
    this.seed = opts.seed ?? 1;
    this.rng = new Rng(this.seed);
    this.tutorial = !!opts.tutorial;
    this.perks = opts.perks ?? [];
    this.modeData = opts.modeData;
    for (let i = 0; i < GRID_N * GRID_N; i++) this.grid.push([]);
    this.hero = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      face: 1,
      aimX: 1,
      aimY: 0,
      hp: HERO_BASE_HP,
      maxHp: HERO_BASE_HP,
      level: 1,
      xp: 0,
      xpNeed: xpForLevel(1),
      iframes: 0,
      hurtT: 0,
      castT: 0,
      moving: false,
      skills: [],
      passives: {},
      dmgMul: 1,
      cdMul: 1,
      areaMul: 1,
      speed: HERO_BASE_SPEED,
      pickupR: HERO_BASE_PICKUP,
      xpMul: 1,
      regen: 0,
      rerolls: opts.rerolls ?? 0,
    };
    this.stats = {
      kills: 0,
      eliteKills: 0,
      damageBy: {},
      damageTaken: 0,
      takenBy: {},
      gems: 0,
      bolts: 0,
      flashfires: 0,
      shatters: 0,
      evolutions: [],
      lamps: 0,
      bossDefeated: false,
      midBosses: 0,
      starter: null,
      extra: {},
    };
    this.mode = rulesFor(opts.mode ?? 'gloamfen');
    const level = difficultyId(opts.difficulty);
    const own = this.mode.difficulty?.[level];
    this.diff = own ? { ...DIFFICULTIES[level], ...own } : DIFFICULTIES[level];
    this.rt = this.mode.init(this);
    this.director = this.rt.pacer;
  }

  id(): number {
    return this.nextId++;
  }

  emit(e: SimEvent): void {
    // A stalled consumer must never grow this without bound.
    if (this.events.length < 600) this.events.push(e);
  }

  // ---------------------------------------------------------------- run flow

  chooseStarter(id: SkillId): void {
    if (this.phase !== 'starter') return;
    this.addSkill(id);
    this.stats.starter = id;
    this.phase = 'playing';
    this.resumeGrace = 1.2;
  }

  addSkill(id: SkillId): OwnedSkill {
    const s: OwnedSkill = { id, tier: 1, evolved: false, cd: 0.6, beat: 0, a: 0, t: 0 };
    this.hero.skills.push(s);
    return s;
  }

  skill(id: SkillId): OwnedSkill | undefined {
    for (const s of this.hero.skills) if (s.id === id) return s;
    return undefined;
  }

  passive(id: PassiveId): number {
    return this.hero.passives[id] ?? 0;
  }

  recomputeMods(): void {
    const h = this.hero;
    const p = (id: PassiveId) => h.passives[id] ?? 0;
    h.dmgMul = 1 + 0.1 * p('bright') + this.kindle * 0.04;
    h.cdMul = Math.max(0.4, 1 - 0.07 * p('quick'));
    h.areaMul = 1 + 0.09 * p('wide');
    h.speed = HERO_BASE_SPEED * (1 + 0.07 * p('fleet'));
    const newMax = HERO_BASE_HP + 20 * p('hearth');
    if (newMax > h.maxHp) h.hp += newMax - h.maxHp;
    h.maxHp = newMax;
    h.regen = 0.4 * p('hearth');
    h.pickupR = HERO_BASE_PICKUP * (1 + 0.25 * p('charm'));
    h.xpMul = 1 + 0.06 * p('charm');
    this.rt.recompute?.(this);
  }
  /** Stacks of the repeatable "Kindle" boon. */
  kindle = 0;

  chooseCard(index: number): void {
    if (this.phase !== 'levelup') return;
    const card = this.cards[index];
    if (!card) return;
    applyCard(this, card);
    if (this.cardCtx.source === 'level') this.pendingLevels--;
    const gift = this.giftQueue.shift();
    if (gift) {
      this.cards = gift.cards;
      this.cardCtx = gift.ctx;
      this.emit({ t: 'cards', source: 'gift' });
    } else if (this.pendingLevels > 0) {
      this.cards = rollCards(this);
      this.cardCtx = LEVEL_CARDS;
      this.emit({ t: 'levelup', level: this.hero.level - this.pendingLevels + 1 });
    } else {
      this.cards = [];
      this.cardCtx = LEVEL_CARDS;
      this.phase = 'playing';
      this.resumeGrace = 0.7;
    }
  }

  reroll(): boolean {
    if (this.phase !== 'levelup' || this.hero.rerolls <= 0 || this.cardCtx.source !== 'level') return false;
    this.hero.rerolls--;
    this.cards = rollCards(this);
    return true;
  }

  /**
   * Puts three cards in front of the player outside the level-up loop: a
   * reward between encounters, a boss's spoils. Combat freezes exactly as it
   * does for a level-up; several offers queue one behind another.
   */
  offerCards(cards: Card[], title: string, sub: string): void {
    if (cards.length === 0) return;
    const ctx: CardContext = { source: 'gift', title, sub };
    if (this.phase === 'levelup') {
      this.giftQueue.push({ cards, ctx });
      return;
    }
    if (this.phase !== 'playing') return;
    this.cards = cards;
    this.cardCtx = ctx;
    this.phase = 'levelup';
    this.emit({ t: 'cards', source: 'gift' });
  }

  // ------------------------------------------------------------------- step

  step(dt: number, input: Input): void {
    if (this.phase !== 'playing') return;
    this.tick++;
    this.time += dt;
    const h = this.hero;

    // hero movement
    let mx = input.mx;
    let my = input.my;
    const ml = Math.hypot(mx, my);
    if (ml > 1) {
      mx /= ml;
      my /= ml;
    }
    h.moving = ml > 0.08;
    // the mode decides how its ground is walked on and where it ends
    this.rt.moveHero(this, mx, my, ml, dt);
    if (h.iframes > 0) h.iframes -= dt;
    if (h.hurtT > 0) h.hurtT -= dt;
    if (h.castT > 0) h.castT -= dt;
    if (this.resumeGrace > 0) this.resumeGrace -= dt;
    if (h.regen > 0 && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + h.regen * dt);

    this.director.update(dt);
    this.rebuildGrid();

    // enemies
    const es = this.enemies;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (e.dead) continue;
      updateEnemy(this, e, dt, i);
    }

    updateSkills(this, dt);
    updateStrikes(this, dt);
    updateShots(this, dt);
    updatePools(this, dt);
    if (this.rt.late) this.rt.late(this, dt);
    this.updateHazards(dt);
    this.updateEnemyShots(dt);
    this.updateGems(dt);

    // sweep the dead
    for (let i = es.length - 1; i >= 0; i--) {
      if (es[i].dead) {
        es[i] = es[es.length - 1];
        es.pop();
      }
    }

    if (this.winT > 0) {
      this.winT -= dt;
      this.resumeGrace = 1;
      if (this.winT <= 0) {
        this.phase = 'victory';
        this.emit({ t: 'victory' });
        return;
      }
    }
    if (h.hp <= 0) {
      h.hp = 0;
      this.phase = 'defeat';
      this.emit({ t: 'heroDown' });
      this.emit({ t: 'defeat' });
      return;
    }
    if (this.pendingLevels > 0 && this.phase === 'playing') {
      this.phase = 'levelup';
      this.cards = rollCards(this);
      this.cardCtx = LEVEL_CARDS;
      this.emit({ t: 'levelup', level: h.level - this.pendingLevels + 1 });
    }
  }

  // ------------------------------------------------------------ spatial grid

  private cellIndex(x: number, y: number): number {
    let cx = Math.floor((x - this.gridX + GRID_HALF) / GRID_CELL);
    let cy = Math.floor((y - this.gridY + GRID_HALF) / GRID_CELL);
    if (cx < 0) cx = 0;
    else if (cx >= GRID_N) cx = GRID_N - 1;
    if (cy < 0) cy = 0;
    else if (cy >= GRID_N) cy = GRID_N - 1;
    return cy * GRID_N + cx;
  }

  rebuildGrid(): void {
    const g = this.grid;
    for (let i = 0; i < g.length; i++) if (g[i].length) g[i].length = 0;
    for (const e of this.enemies) if (!e.dead) g[this.cellIndex(e.x, e.y)].push(e);
  }

  /** Living enemies whose centre is within r (+ their own radius) of the point. */
  query(x: number, y: number, r: number, out: Enemy[] = this.scratch): Enemy[] {
    out.length = 0;
    const pad = r + 60;
    const gx = GRID_HALF - this.gridX;
    const gy = GRID_HALF - this.gridY;
    let x0 = Math.floor((x - pad + gx) / GRID_CELL);
    let x1 = Math.floor((x + pad + gx) / GRID_CELL);
    let y0 = Math.floor((y - pad + gy) / GRID_CELL);
    let y1 = Math.floor((y + pad + gy) / GRID_CELL);
    if (x0 < 0) x0 = 0;
    if (y0 < 0) y0 = 0;
    if (x1 >= GRID_N) x1 = GRID_N - 1;
    if (y1 >= GRID_N) y1 = GRID_N - 1;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const cell = this.grid[cy * GRID_N + cx];
        for (let i = 0; i < cell.length; i++) {
          const e = cell[i];
          if (e.dead) continue;
          const dx = e.x - x;
          const dy = e.y - y;
          const rr = r + e.r;
          if (dx * dx + dy * dy <= rr * rr) out.push(e);
        }
      }
    }
    return out;
  }

  nearest(x: number, y: number, range: number): Enemy | null {
    const list = this.query(x, y, range);
    let best: Enemy | null = null;
    let bd = Infinity;
    for (const e of list) {
      const d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  enemyById(id: number): Enemy | null {
    for (const e of this.enemies) if (e.id === id && !e.dead) return e;
    return null;
  }

  // ------------------------------------------------------------------ combat

  /**
   * The spawn-rate dial as it applies right now: a harder level's extra crowd swells in over
   * the opening, so nobody is buried before the first level-up. Exactly 1 on Normal.
   */
  spawnMul(): number {
    const k = this.diff.spawn;
    return k === 1 ? 1 : 1 + (k - 1) * Math.min(1, this.time / Sim.SWELL);
  }

  /** The alive-cap dial as it applies right now (see spawnMul). */
  capMul(): number {
    const k = this.diff.cap;
    return k === 1 ? 1 : 1 + (k - 1) * Math.min(1, this.time / Sim.SWELL);
  }

  spawnEnemy(kind: EnemyKind, x: number, y: number, hpMul = 1): Enemy {
    const d = ENEMIES[kind];
    const e: Enemy = {
      id: this.id(),
      kind,
      x,
      y,
      kx: 0,
      ky: 0,
      hp: d.hp * hpMul * this.diff.tough,
      maxHp: d.hp * hpMul * this.diff.tough,
      r: d.r,
      speed: d.speed,
      dmg: d.dmg,
      xp: d.xp,
      touchCd: 0,
      chillT: 0,
      freezeT: 0,
      slowT: 0,
      burnT: 0,
      burnDps: 0,
      burnTick: 0,
      beat: 0,
      flash: -1,
      state: 0,
      t: 0,
      t2: 0,
      ax: 0,
      ay: 0,
      face: 1,
      seed: this.rng.next(),
      age: 0,
      elite: !!d.elite,
      boss: !!d.boss,
      dead: false,
      mothCd: 0,
      poolCd: 0,
      glaiveCd: 0,
      nosep: false,
      armor: 1,
      owner: 0,
      ownerMul: 1,
      heatT: 0,
      stunT: 0,
      burnSrc: 'moths',
      u: 0,
      v: 0,
      pace: d.elite || d.boss ? this.diff.pace : 1,
    };
    this.enemies.push(e);
    return e;
  }

  /** Applies damage (already including hero modifiers) and returns what was dealt. */
  damage(e: Enemy, amount: number, src: DamageSource, big = false): number {
    if (e.dead || amount <= 0) return 0;
    if (e.owner !== 0) {
      // a body part: the hit shows here, the health comes off the whole creature
      const o = this.enemyById(e.owner);
      if (!o) return 0;
      if (e.flash <= -0.3) e.flash = 0.07;
      return this.damage(o, amount * e.ownerMul, src, big);
    }
    if (this.rt.damageMod) amount = this.rt.damageMod(this, e, amount, src);
    if (e.armor !== 1) amount *= e.armor;
    if (amount <= 0) return 0;
    if (e.freezeT > 0 && this.brittle > 0) amount *= 1 + this.brittle;
    const dealt = Math.min(e.hp, amount);
    e.hp -= amount;
    // a short blink with a gap after it, so sustained damage never hides a foe behind white
    if (e.flash <= (e.boss || e.elite ? -0.3 : -0.1)) e.flash = e.boss ? 0.07 : 0.1;
    this.stats.damageBy[src] = (this.stats.damageBy[src] ?? 0) + dealt;
    const kill = e.hp <= 0;
    this.emit({ t: 'hit', x: e.x, y: e.y - e.r, dmg: amount, src, kill, big });
    if (kill) this.kill(e);
    return dealt;
  }
  /** Bonus damage against frozen enemies (Hush Bell tier 5). */
  brittle = 0;

  kill(e: Enemy): void {
    if (e.dead) return;
    e.dead = true;
    this.stats.kills++;
    if (e.elite) this.stats.eliteKills++;
    this.emit({ t: 'death', x: e.x, y: e.y, kind: e.kind, r: e.r });
    if (e.xp > 0) this.dropGem(e.x, e.y, e.xp);
    this.rt.onEnemyDeath(this, e);
  }

  onBossDown(e: Enemy): void {
    this.stats.bossDefeated = true;
    this.boss = null;
    this.emit({ t: 'bossDown', x: e.x, y: e.y });
    // everything the moon brought with it burns away
    this.hazards.length = 0;
    this.eshots.length = 0;
    for (const o of this.enemies) {
      if (o !== e && !o.dead) {
        o.xp = 0;
        o.dead = true;
        this.emit({ t: 'death', x: o.x, y: o.y, kind: o.kind, r: o.r });
      }
    }
    this.vacuum();
    this.winT = 3.2;
  }

  knock(e: Enemy, fromX: number, fromY: number, force: number): void {
    const mass = ENEMIES[e.kind].mass;
    if (mass >= 10) return;
    const dx = e.x - fromX;
    const dy = e.y - fromY;
    const d = Math.hypot(dx, dy) || 1;
    e.kx += (dx / d) * force / mass;
    e.ky += (dy / d) * force / mass;
  }

  hurtHero(dmg: number, x: number, y: number, src = 'other'): boolean {
    const h = this.hero;
    if (h.iframes > 0 || this.resumeGrace > 0 || this.phase !== 'playing') return false;
    if (this.diff.hurt !== 1) dmg *= this.diff.hurt;
    h.hp -= dmg;
    h.iframes = 0.4;
    h.hurtT = 0.35;
    this.stats.damageTaken += dmg;
    this.stats.takenBy[src] = (this.stats.takenBy[src] ?? 0) + dmg;
    this.emit({ t: 'heroHurt', dmg, x, y });
    return true;
  }

  heal(amount: number): void {
    const h = this.hero;
    h.hp = Math.min(h.maxHp, h.hp + amount);
  }

  // -------------------------------------------------------------------- gems

  dropGem(x: number, y: number, value: number, kind = 0): void {
    if (kind === 0 && this.gems.length >= MAX_GEMS) {
      // Fold the value into the oldest crystal instead of losing it.
      let oldest = this.gems[0];
      for (const g of this.gems) if (g.kind === 0 && (oldest.kind !== 0 || g.age > oldest.age)) oldest = g;
      oldest.value += value;
      return;
    }
    const a = this.rng.angle();
    const sp = this.rng.range(20, 70);
    this.gems.push({
      id: this.id(),
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      value,
      kind,
      pulled: false,
      age: 0,
    });
  }

  gainXp(value: number): void {
    const h = this.hero;
    h.xp += value * h.xpMul;
    while (h.xp >= h.xpNeed) {
      h.xp -= h.xpNeed;
      h.level++;
      h.xpNeed = xpForLevel(h.level);
      this.pendingLevels++;
    }
  }

  /** Pulls every crystal on the field to the hero (elite reward, boon). */
  vacuum(): void {
    for (const g of this.gems) g.pulled = true;
  }

  private updateGems(dt: number): void {
    const h = this.hero;
    const gs = this.gems;
    const pr2 = h.pickupR * h.pickupR;
    for (let i = gs.length - 1; i >= 0; i--) {
      const g = gs[i];
      g.age += dt;
      const dx = h.x - g.x;
      const dy = h.y - g.y;
      const d2 = dx * dx + dy * dy;
      if (!g.pulled && d2 < pr2 && g.age > 0.25) g.pulled = true;
      if (g.pulled) {
        const d = Math.sqrt(d2) || 1;
        // accelerate in: slow start, then a snap
        const sp = Math.min(900, 220 + g.age * 0 + (1 - Math.min(1, d / 300)) * 520 + h.speed);
        g.vx = (dx / d) * sp;
        g.vy = (dy / d) * sp;
        if (d < 16) {
          this.emit({ t: 'gem', x: g.x, y: g.y, value: g.value, kind: g.kind });
          if (g.kind === 1) this.heal(h.maxHp * 0.3);
          else if (g.kind === 2) this.vacuum();
          else if (g.kind >= 3) this.rt.onPickup?.(this, g);
          else {
            this.stats.gems++;
            this.gainXp(g.value);
          }
          gs[i] = gs[gs.length - 1];
          gs.pop();
          continue;
        }
      } else {
        g.vx *= Math.max(0, 1 - 5 * dt);
        g.vy *= Math.max(0, 1 - 5 * dt);
        if (this.rt.gemDrift) this.rt.gemDrift(this, g, dt);
      }
      g.x += g.vx * dt;
      g.y += g.vy * dt;
    }
  }

  // ----------------------------------------------------------------- hazards

  addHazard(p: Partial<Hazard> & { shape: Hazard['shape']; x: number; y: number; r: number; warn: number; dmg: number }): Hazard {
    const hz: Hazard = {
      id: this.id(),
      x2: p.x,
      y2: p.y,
      ringW: 0,
      t: 0,
      hurtsEnemies: 0,
      kind: 0,
      ...p,
    };
    this.hazards.push(hz);
    return hz;
  }

  private updateHazards(dt: number): void {
    const hs = this.hazards;
    const h = this.hero;
    for (let i = hs.length - 1; i >= 0; i--) {
      const z = hs[i];
      z.t += dt;
      if (z.t < z.warn) continue;
      let hit = false;
      if (z.shape === 'circle') {
        hit = Math.hypot(h.x - z.x, h.y - z.y) < z.r + HERO_R * 0.6;
      } else if (z.shape === 'ring') {
        const d = Math.hypot(h.x - z.x, h.y - z.y);
        hit = Math.abs(d - z.r) < z.ringW * 0.5 + HERO_R * 0.6;
      } else {
        hit = distToSegment(h.x, h.y, z.x, z.y, z.x2, z.y2) < z.r + HERO_R * 0.6;
      }
      if (hit && z.dmg > 0) this.hurtHero(z.dmg, z.x, z.y, 'hz' + z.kind);
      if (z.hurtsEnemies > 0 && z.shape === 'circle') {
        const list = this.query(z.x, z.y, z.r, []);
        for (const e of list) this.damage(e, z.hurtsEnemies, 'other');
      } else if (z.hurtsEnemies > 0 && z.shape === 'line') {
        const mx = (z.x + z.x2) / 2;
        const my = (z.y + z.y2) / 2;
        const list = this.query(mx, my, Math.hypot(z.x2 - z.x, z.y2 - z.y) / 2 + z.r, []);
        for (const e of list) if (distToSegment(e.x, e.y, z.x, z.y, z.x2, z.y2) < z.r + e.r) this.damage(e, z.hurtsEnemies, 'other');
      }
      this.emit({ t: 'hazardHit', x: z.x, y: z.y, r: z.r, shape: z.shape, x2: z.x2, y2: z.y2, kind: z.kind });
      hs[i] = hs[hs.length - 1];
      hs.pop();
    }
  }

  private updateEnemyShots(dt: number): void {
    const ss = this.eshots;
    const h = this.hero;
    for (let i = ss.length - 1; i >= 0; i--) {
      const s = ss[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      let gone = s.life <= 0;
      if (!gone && Math.hypot(h.x - s.x, h.y - s.y) < s.r + HERO_R * 0.7) {
        this.hurtHero(s.dmg, s.x, s.y, 'shot');
        gone = true;
      }
      if (gone) {
        ss[i] = ss[ss.length - 1];
        ss.pop();
      }
    }
  }

  // ---------------------------------------------------------------- summary

  /** Plain-data summary used by the results screen and by saves. */
  summary() {
    const h = this.hero;
    return {
      mode: this.mode.id,
      difficulty: this.diff.id,
      time: this.time,
      level: h.level,
      midBosses: this.stats.midBosses,
      extra: { ...this.stats.extra, ...(this.rt.summary ? this.rt.summary(this) : {}) },
      victory: this.phase === 'victory',
      bossDefeated: this.stats.bossDefeated,
      kills: this.stats.kills,
      eliteKills: this.stats.eliteKills,
      damageBy: { ...this.stats.damageBy },
      damageTaken: Math.round(this.stats.damageTaken),
      takenBy: { ...this.stats.takenBy },
      gems: this.stats.gems,
      bolts: this.stats.bolts,
      lamps: this.stats.lamps,
      lampTotal: this.lamps.length,
      flashfires: this.stats.flashfires,
      shatters: this.stats.shatters,
      evolutions: [...this.stats.evolutions],
      starter: this.stats.starter,
      skills: h.skills.map((s) => ({
        id: s.id,
        tier: s.tier,
        evolved: s.evolved,
        name: s.evolved ? SKILLS[s.id].evoName : SKILLS[s.id].name,
      })),
      passives: Object.entries(h.passives).map(([id, lv]) => ({ id, lv, name: PASSIVES[id].name })),
    };
  }
}

export type RunSummary = ReturnType<Sim['summary']>;

export function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

export { MAX_TIER };

// Registers every mode's rules, so `new Sim({ mode })` works wherever the engine is imported.
import '../modes/rules';

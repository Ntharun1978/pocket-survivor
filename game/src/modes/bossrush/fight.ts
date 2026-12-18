/**
 * One Boss Rush fight: a level's arena + its boss, run on the engine.
 * The full run (rules.ts) chains fights and intermissions around this; tests
 * use `startFight` directly to put a single level on the field.
 */
import { BossBrain } from '../../sim/bossfw';
import { ENEMIES } from '../../sim/data';
import { moveToward } from '../../sim/enemies';
import { HERO_R, type Sim } from '../../sim/sim';
import type { Enemy } from '../../sim/types';
import type { BossLevel, LevelCtx } from './contract';

export interface Fight {
  level: BossLevel;
  ctx: LevelCtx<any>;
  /** The boss has fallen. */
  won: boolean;
  /** Seconds since the fight began. */
  t: number;
}

/** Makes the level's kinds known to the engine (idempotent). */
export function registerLevelKinds(lv: BossLevel): void {
  ENEMIES[lv.enemy.kind] = lv.enemy;
  for (const h of lv.helpers ?? []) ENEMIES[h.kind] = h;
}

/** Clears the field and puts the level's boss in its arena. `hpMul` scales the boss's health. */
export function startFight(sim: Sim, lv: BossLevel, hpMul = 1): Fight {
  registerLevelKinds(lv);
  sim.enemies.length = 0;
  sim.hazards.length = 0;
  sim.eshots.length = 0;
  sim.pools.length = 0;
  sim.gems.length = 0;
  const [hx, hy] = lv.heroStart ?? [0, lv.arenaR * 0.55];
  sim.hero.x = hx;
  sim.hero.y = hy;
  const a = lv.arena.init(sim);
  const e = sim.spawnEnemy(lv.enemy.kind, 0, -lv.arenaR * 0.35, hpMul);
  const brain = new BossBrain(lv.spec, sim, e);
  sim.boss = e;
  sim.bossPhase = 1;
  sim.emit({ t: 'bossIntro', kind: e.kind, x: e.x, y: e.y });
  return { level: lv, ctx: { sim, a, boss: e, brain, t: 0 }, won: false, t: 0 };
}

/** Ordinary walking inside the arena circle. */
export function walkInArena(sim: Sim, r: number, mx: number, my: number, dt: number, speedMul = 1): void {
  const h = sim.hero;
  h.x += mx * h.speed * speedMul * dt;
  h.y += my * h.speed * speedMul * dt;
  if (mx !== 0 || my !== 0) {
    h.aimX = mx;
    h.aimY = my;
    if (Math.abs(mx) > 0.1) h.face = mx > 0 ? 1 : -1;
  }
  const d = Math.hypot(h.x, h.y);
  const lim = r - HERO_R;
  if (d > lim) {
    h.x *= lim / d;
    h.y *= lim / d;
  }
}

export function fightMoveHero(f: Fight, sim: Sim, mx: number, my: number, ml: number, dt: number): void {
  const lv = f.level;
  if (lv.arena.moveHero && lv.arena.moveHero(f.ctx, mx, my, ml, dt)) return;
  walkInArena(sim, lv.arenaR, mx, my, dt);
}

/** Behaviour hook for any enemy during a fight. */
export function fightBehave(f: Fight, sim: Sim, e: Enemy, dt: number, dx: number, dy: number, d: number, frozen: boolean): number {
  const c = f.ctx;
  if (e === c.boss) {
    c.brain!.update(dt);
    // keep the boss inside its arena
    const lim = f.level.arenaR - e.r * 0.5;
    const bd = Math.hypot(e.x, e.y);
    if (bd > lim) {
      e.x *= lim / bd;
      e.y *= lim / bd;
    }
    return e.dmg > 0 && c.brain!.mode !== 'intro' ? e.dmg : 0;
  }
  if (f.level.arena.behaveHelper) return f.level.arena.behaveHelper(c, e, dt, dx, dy, d, frozen);
  moveToward(e, sim.hero.x, sim.hero.y, e.speed, dt);
  return e.dmg;
}

export function fightLate(f: Fight, sim: Sim, dt: number): void {
  f.t += dt;
  f.ctx.t = f.t;
  f.level.arena.late?.(f.ctx, dt);
}

export function fightDamageMod(f: Fight, sim: Sim, e: Enemy, amount: number, src: string): number {
  return f.level.arena.damageMod ? f.level.arena.damageMod(f.ctx, e, amount, src) : amount;
}

/** Called from the mode's onEnemyDeath. Returns true when the boss fell. */
export function fightDeath(f: Fight, sim: Sim, e: Enemy): boolean {
  if (e === f.ctx.boss) {
    f.level.arena.onDefeat?.(f.ctx);
    f.won = true;
    f.ctx.boss = null;
    return true;
  }
  f.level.arena.onHelperDeath?.(f.ctx, e);
  return false;
}

// Mode 3 - The Ten Wards (Boss Rush): the run. A starter, then the levels in
// order, each one boss in its own arena (fight.ts runs one level), with a safe
// intermission after each victory: health, the boss's trophy, two picks, and
// the run saved. Growth inside a fight comes from ward-shards the boss sheds.
import { registerRules, type ModeRuntime, type Pacer } from '../../sim/mode';
import { distToSegment, HERO_R, Sim } from '../../sim/sim';
import { ENEMIES, MAX_PASSIVE_SLOTS, SKILLS, xpForLevel } from '../../sim/data';
import type { Card, Enemy, Hazard, PassiveId, SkillId } from '../../sim/types';
import { applyCard as applyShared, passiveCard, rollCards } from '../../sim/upgrades';
import type { BossLevel } from './contract';
import {
  BOSS_HP_MUL, BOSSRUSH, BR_ACTIVES, BR_BOONS, BR_PASSIVES, BR_STARTERS, DAMAGE_MUL, draftFor, levelXp, RUN, SENSE, SHARD_STEP, SHARDS, STEADY, TROPHIES, TROPHY, WARDSTONE_HP,
} from './data';
import { fightBehave, fightDamageMod, fightDeath, fightLate, fightMoveHero, startFight, walkInArena } from './fight';
import { LEVELS } from './levels';
import { validCheckpoint, type Checkpoint } from './record';
import './skills';
import { onCast, pickTarget } from './skills';
import { br, has, newPowerState, type BrState } from './state';

/** What a run is started with (SimOptions.modeData). */
export interface BrStart {
  /** Level number to begin at (default: the first there is). */
  start?: number;
  /** A run saved at an intermission, to carry on. */
  resume?: Checkpoint | null;
}

/** The levels that exist, in order. */
export function runLevels(): BossLevel[] {
  return LEVELS.slice().sort((a, b) => a.level - b.level);
}

export function levelById(id: string): BossLevel | undefined {
  return LEVELS.find((l) => l.id === id);
}

/** The level whose boss (or helper) is this enemy kind. */
export function levelForKind(kind: string): BossLevel | undefined {
  return LEVELS.find((l) => l.enemy.kind === kind || (l.helpers ?? []).some((h) => h.kind === kind));
}

const mev = (sim: Sim, k: string, x: number, y: number, a = 0, b = 0, c = 0, s = '') => sim.emit({ t: 'm', k, x, y, a, b, c, s });

// ------------------------------------------------------------------- cards

export function trophyInfo(id: string): { id: string; name: string; text: string; boss: string } {
  const lv = LEVELS.find((l) => l.trophy && l.trophy.id === id);
  const d = TROPHIES[id];
  return { id, name: lv?.trophy.name ?? d?.name ?? id, text: lv?.trophy.text ?? d?.text ?? '', boss: lv?.name ?? '' };
}

export function trophyCard(id: string): Card {
  const t = trophyInfo(id);
  return { kind: 'gift', id, title: t.name, tag: t.boss ? `Trophy · ${t.boss}` : 'Trophy', from: 0, to: 1, text: t.text, hint: '' };
}

/** A trophy this shell knows how to grant (a level without one, like the last ward, drops nothing). */
export function trophyOf(lv: BossLevel): string | null {
  const id = lv.trophy?.id;
  return id && TROPHIES[id] ? id : null;
}

/** The passive that would let the most advanced unevolved power evolve, if it is missing and there is room for it. */
function missingPartner(sim: Sim): Card | null {
  if (Object.keys(sim.hero.passives).length >= MAX_PASSIVE_SLOTS) return null;
  let best: PassiveId | null = null;
  let tier = 2;
  for (const s of sim.hero.skills) {
    const need = SKILLS[s.id].evoWith;
    if (!need || s.evolved || s.tier <= tier || sim.passive(need) > 0) continue;
    best = need;
    tier = s.tier;
  }
  return best ? passiveCard(sim, best) : null;
}

/**
 * The cards of one intermission pick: the usual three, or four with the
 * Three-Fold Cord. When a power from tier 3 up still lacks the passive it
 * evolves with, that passive is always among them: an evolution is something
 * the player can plan for, not a lucky draw.
 */
export function pickCards(sim: Sim): Card[] {
  const cards = rollCards(sim);
  const need = missingPartner(sim);
  if (need && !cards.some((c) => c.kind === 'passive' && c.id === need.id)) cards[cards.length - 1] = need;
  if (has(sim, 'threefoldcord')) {
    const key = (c: Card) => c.kind + ':' + c.id;
    const seen = new Set(cards.map(key));
    const more = rollCards(sim).find((c) => !seen.has(key(c)));
    if (more) cards.push(more);
  }
  return cards;
}

// -------------------------------------------------------------------- flow

function beginFight(sim: Sim, i: number): void {
  const st = br(sim);
  const lv = st.order[i];
  st.idx = i;
  const f = startFight(sim, lv, BOSS_HP_MUL[lv.level - 1] ?? 1);
  st.fight = f;
  st.level = lv;
  st.lastCtx = f.ctx;
  st.arenaR = lv.arenaR;
  st.shed = 0;
  st.shardValue = levelXp(lv.level) / SHARDS;
  st.fightHits = 0;
  st.stage = 'fight';
  st.stageT = 0;
  st.p.wardTarget = 0;
  st.p.wardT = 0;
  st.p.bellT = 0;
  if (!sim.skill('wardbreaker')?.evolved) st.p.wardStacks = 0;
  if (!st.met.includes(lv.id)) st.met.push(lv.id);
  sim.gridX = 0;
  sim.gridY = 0;
  sim.emit({ t: 'announce', text: lv.name, sub: `Ward ${lv.level} · ${lv.title}`, tone: 'boss' });
}

function dropShards(sim: Sim, e: Enemy, n: number): void {
  const st = br(sim);
  for (let k = 0; k < n; k++) sim.dropGem(e.x + sim.rng.range(-e.r, e.r) * 0.6, e.y + sim.rng.range(-e.r, e.r) * 0.4, st.shardValue);
  if (n > 0) mev(sim, 'shards', e.x, e.y, n);
}

function bossFell(sim: Sim, e: Enemy): void {
  const st = br(sim);
  const f = st.fight!;
  const lv = f.level;
  st.fights.push({ id: lv.id, level: lv.level, won: true, time: f.t, hitless: st.fightHits === 0 });
  sim.stats.midBosses++;
  sim.stats.extra.bosses = (sim.stats.extra.bosses ?? 0) + 1;
  sim.stats.extra['won_' + lv.id] = 1;
  if (st.fightHits === 0) sim.stats.extra.hitless = (sim.stats.extra.hitless ?? 0) + 1;
  const last = st.idx >= st.order.length - 1;
  if (last) sim.stats.bossDefeated = true;
  sim.boss = null;
  sim.emit({ t: 'bossDown', x: e.x, y: e.y });
  sim.hazards.length = 0;
  sim.eshots.length = 0;
  for (const o of sim.enemies) {
    if (o !== e && !o.dead) {
      o.xp = 0;
      o.dead = true;
      sim.emit({ t: 'death', x: o.x, y: o.y, kind: o.kind, r: o.r });
    }
  }
  dropShards(sim, e, SHARDS - st.shed);
  st.shed = SHARDS;
  sim.vacuum();
  st.fight = null;
  st.stageT = 0;
  if (last) {
    st.stage = 'won';
    sim.winT = RUN.win;
  } else st.stage = 'spoils';
}

function beginRest(sim: Sim): void {
  const st = br(sim);
  const h = sim.hero;
  st.stage = 'rest';
  st.stageT = 0;
  // whatever has not reached him yet is his anyway
  for (const g of sim.gems) {
    if (g.kind === 0) {
      sim.stats.gems++;
      sim.gainXp(g.value);
    } else if (g.kind === 1) sim.heal(h.maxHp * 0.3);
  }
  sim.gems.length = 0;
  sim.heal((h.maxHp - h.hp) * RUN.rest);
  const lv = st.order[st.idx];
  mev(sim, 'rest', h.x, h.y, lv.level);
  const tr = trophyOf(lv);
  if (tr && !st.trophies.includes(tr)) sim.offerCards([trophyCard(tr)], `${lv.name} is broken`, 'Take its trophy');
  for (let k = 0; k < RUN.picks; k++) sim.offerCards(pickCards(sim), 'Intermission', `Choose a power (${k + 1} of ${RUN.picks})`);
}

function beginWait(sim: Sim): void {
  const st = br(sim);
  st.stage = 'wait';
  st.stageT = 0;
  sim.shots.length = 0;
  sim.strikes.length = 0;
  sim.pools.length = 0;
  sim.eshots.length = 0;
  sim.hazards.length = 0;
  sim.gems.length = 0;
  st.chains.length = 0;
  st.bells.length = 0;
  st.echoes.length = 0;
  // foes are numbered afresh when a saved descent is resumed: nothing may still point at one from this ward
  st.lastHit = {};
  st.p.wardTarget = 0;
  for (const w of sim.wisps) w.targetId = 0;
  st.brittle.clear();
  st.pullT = 0;
  mev(sim, 'interlude', sim.hero.x, sim.hero.y, st.order[st.idx + 1]?.level ?? 0);
}

/** Level select: deepens what the player drafted, evenly, until it matches a run that came all the way down. */
export function hone(sim: Sim, picks: number): void {
  for (let k = 0; k < picks; k++) {
    let best: Card | null = null;
    let bs = Infinity;
    // two rolls, so an upgrade of something owned is nearly always on offer
    for (const c of [...rollCards(sim), ...rollCards(sim)]) {
      const s = c.kind === 'evolve' ? -10 : c.kind === 'boon' ? 20 : c.from === 0 ? 10 : c.from;
      if (s < bs) {
        bs = s;
        best = c;
      }
    }
    if (best) applyShared(sim, best);
  }
  sim.hero.hp = sim.hero.maxHp;
}

class WardPacer implements Pacer {
  constructor(private sim: Sim) {}
  hpMul(): number {
    return 1;
  }
  update(dt: number): void {
    const sim = this.sim;
    const st = br(sim);
    st.stageT += dt;
    switch (st.stage) {
      case 'start':
        if (st.order.length === 0) {
          st.stage = 'won';
          sim.winT = 0.1;
        } else if (st.draftPicks > 0) {
          // a descent begun deeper: the level and trophies a full run would bring here
          sim.hero.level = draftFor(st.idx).level;
          sim.hero.xpNeed = xpForLevel(sim.hero.level);
          sim.recomputeMods();
          st.stage = 'draft';
        }
        else beginFight(sim, st.idx);
        break;
      case 'draft':
        if (st.draftPicks > 0) {
          const n = st.draftTotal - st.draftPicks + 1;
          st.draftPicks--;
          sim.offerCards(rollCards(sim), 'Quick draft', `Power ${n} of ${st.draftTotal}: arm yourself for ward ${st.order[st.idx].level}`);
          return;
        }
        hone(sim, st.draftHoned);
        st.draftHoned = 0;
        beginFight(sim, st.idx);
        break;
      case 'spoils':
        if (st.stageT >= RUN.spoils) beginRest(sim);
        break;
      case 'rest':
        // the pacer only runs while no choice is on screen: the picks are done
        beginWait(sim);
        break;
      case 'wait':
        if (st.go) {
          st.go = false;
          beginFight(sim, st.idx + 1);
        }
        break;
      default:
        break;
    }
  }
}

// ------------------------------------------------------------------- hooks

function inHazard(h: { x: number; y: number }, z: Hazard): boolean {
  if (z.shape === 'circle') return Math.hypot(h.x - z.x, h.y - z.y) < z.r + HERO_R;
  if (z.shape === 'ring') return Math.abs(Math.hypot(h.x - z.x, h.y - z.y) - z.r) < z.ringW * 0.5 + HERO_R;
  return distToSegment(h.x, h.y, z.x, z.y, z.x2, z.y2) < z.r + HERO_R;
}

function moveHero(sim: Sim, mx: number, my: number, ml: number, dt: number): void {
  const st = br(sim);
  const h = sim.hero;
  const sense = sim.passive('wardsense');
  let mul = 1;
  if (sense > 0 && st.stage === 'fight') for (const z of sim.hazards) if (inHazard(h, z)) {
    mul = 1 + SENSE.speed * sense;
    break;
  }
  const sp = h.speed;
  h.speed = sp * mul;
  if (st.fight && st.stage === 'fight') fightMoveHero(st.fight, sim, mx, my, ml, dt);
  else walkInArena(sim, st.arenaR, mx, my, dt);
  h.speed = sp;
  if (st.pullT > 0) {
    const k = Math.min(dt, st.pullT) / 0.18;
    st.pullT -= dt;
    h.x += st.pullX * k;
    h.y += st.pullY * k;
    const d = Math.hypot(h.x, h.y);
    const lim = st.arenaR - HERO_R;
    if (d > lim) {
      h.x *= lim / d;
      h.y *= lim / d;
    }
  }
}

function late(sim: Sim, dt: number): void {
  const st = br(sim);
  const p = st.p;
  const h = sim.hero;
  p.hitT += dt;
  if (p.hookStun > 0) p.hookStun -= dt;
  const f = st.fight;
  if (f && st.stage === 'fight') {
    fightLate(f, sim, dt);
    const b = f.ctx.boss;
    if (b && !b.dead) {
      const lost = 1 - Math.max(0, b.hp) / b.maxHp;
      let n = 0;
      while (st.shed < SHARDS && lost >= (st.shed + 1) * SHARD_STEP - 1e-9) {
        st.shed++;
        n++;
      }
      if (n > 0) dropShards(sim, b, n);
    }
  }
  for (const [id, t] of st.brittle) {
    if (t - dt <= 0) st.brittle.delete(id);
    else st.brittle.set(id, t - dt);
  }
  for (let i = st.chains.length - 1; i >= 0; i--) {
    const c = st.chains[i];
    c.t -= dt;
    c.tick -= dt;
    const e = sim.enemyById(c.id);
    if (!e || c.t <= 0) {
      st.chains.splice(i, 1);
      continue;
    }
    if (c.tick <= 0) {
      c.tick += 0.25;
      sim.damage(e, c.dps * 0.25, 'lamphook');
    }
  }
  if (has(sim, 'gravebell') && st.stage === 'fight') {
    p.bellT += dt;
    if (p.bellT >= TROPHY.bellEvery) {
      p.bellT = 0;
      st.bells.push({ x: h.x, y: h.y, t: 0 });
      mev(sim, 'bell', h.x, h.y, TROPHY.bellR, TROPHY.bellDelay);
    }
  }
  for (let i = st.bells.length - 1; i >= 0; i--) {
    const b = st.bells[i];
    b.t += dt;
    if (b.t < TROPHY.bellDelay) continue;
    st.bells.splice(i, 1);
    mev(sim, 'bellRing', b.x, b.y, TROPHY.bellR);
    for (const e of sim.query(b.x, b.y, TROPHY.bellR, []).slice()) sim.damage(e, TROPHY.bellDmg * h.dmgMul, 'gravebell', true);
  }
  for (let i = st.echoes.length - 1; i >= 0; i--) {
    const ec = st.echoes[i];
    ec.t -= dt;
    if (ec.t > 0) continue;
    st.echoes.splice(i, 1);
    const e = pickTarget(sim, 520);
    if (!e) continue;
    mev(sim, 'echo', h.x, h.y - 20, e.x, e.y - e.r * 0.5);
    sim.damage(e, ec.dmg * TROPHY.hymnMul, 'lasthymn');
  }
}

function damageMod(sim: Sim, e: Enemy, amount: number, src: string): number {
  const st = br(sim);
  if (st.fight) amount = fightDamageMod(st.fight, sim, e, amount, src);
  if (src !== 'lasthymn') st.lastHit[src] = amount;
  const m = DAMAGE_MUL[src];
  if (m) {
    const k = sim.skill(src as SkillId);
    amount *= m[!k ? 0 : k.evolved ? 5 : k.tier - 1];
  }
  const steady = sim.passive('steady');
  if (steady > 0 && st.p.hitT >= STEADY.calm) amount *= 1 + STEADY.per * steady;
  if (st.brittle.has(e.id)) amount *= 1.1;
  if (!e.boss && has(sim, 'snuffersmercy')) amount *= TROPHY.mercy;
  if ((src === 'moths' || src === 'glaive') && has(sim, 'millwheel')) amount *= TROPHY.mill;
  return amount;
}

function recompute(sim: Sim): void {
  const h = sim.hero;
  h.maxHp += WARDSTONE_HP * br(sim).p.stones;
  if (has(sim, 'padhopper')) h.speed *= TROPHY.padSpeed;
  if (has(sim, 'millwheel')) h.areaMul *= TROPHY.millArea;
}

function applyCard(sim: Sim, card: Card): boolean {
  if (card.kind === 'boon' && card.id === 'wardstone') {
    br(sim).p.stones++;
    sim.recomputeMods();
    sim.heal(WARDSTONE_HP);
    return true;
  }
  if (card.kind !== 'gift' || !TROPHIES[card.id]) return false;
  const st = br(sim);
  if (!st.trophies.includes(card.id)) st.trophies.push(card.id);
  sim.recomputeMods();
  mev(sim, 'trophy', sim.hero.x, sim.hero.y, 0, 0, 0, card.id);
  return true;
}

/**
 * Per-run hooks that need to see every hit on the hero, every target choice
 * and every cast. They are installed on this run's Sim only, so no other
 * mode's engine is touched.
 */
function wrap(sim: Sim): void {
  const hurt = Sim.prototype.hurtHero;
  const nearest = Sim.prototype.nearest;
  const emit = Sim.prototype.emit;
  sim.hurtHero = function (this: Sim, dmg: number, x: number, y: number, src = 'other'): boolean {
    const st = br(this);
    const h = this.hero;
    if (has(this, 'ironvow')) {
      const dx = x - h.x;
      const dy = y - h.y;
      const d = Math.hypot(dx, dy);
      const al = Math.hypot(h.aimX, h.aimY) || 1;
      if (d > 1 && (dx * h.aimX + dy * h.aimY) / (d * al) > TROPHY.vowCos) dmg *= TROPHY.vow;
    }
    const sense = this.passive('wardsense');
    if (sense > 0) dmg *= 1 - SENSE.soften * sense;
    const hit = hurt.call(this, dmg, x, y, src);
    if (!hit) return false;
    st.p.hitT = 0;
    st.fightHits++;
    if (st.p.wardGuard > 0) st.p.wardGuard = 0;
    else st.p.wardStacks = 0;
    if (has(this, 'padhopper')) h.iframes = Math.max(h.iframes, TROPHY.padIframes);
    if (has(this, 'thornward') && ENEMIES[src]) {
      // whatever touched him
      let best: Enemy | null = null;
      let bd = Infinity;
      for (const e of this.enemies) {
        if (e.dead || e.kind !== src) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (best) {
        best.slowT = Math.max(best.slowT, TROPHY.thornSlow);
        mev(this, 'thorn', best.x, best.y);
        this.damage(best, TROPHY.thornDmg * h.dmgMul, 'thornward');
      }
    }
    return true;
  };
  sim.nearest = function (this: Sim, x: number, y: number, range: number): Enemy | null {
    if (!has(this, 'paneoftruth')) return nearest.call(this, x, y, range);
    let best: Enemy | null = null;
    let bs = -Infinity;
    for (const e of this.query(x, y, range)) {
      const s = e.maxHp * 1000 - Math.hypot(e.x - x, e.y - y);
      if (s > bs) {
        bs = s;
        best = e;
      }
    }
    return best;
  };
  sim.emit = function (this: Sim, ev) {
    emit.call(this, ev);
    if (ev.t === 'cast') onCast(this, ev.skill);
  };
}

function newState(sim: Sim, start: BrStart): BrState {
  const all = runLevels();
  let i = 0;
  if (start.start !== undefined) {
    i = all.findIndex((l) => l.level >= start.start!);
    if (i < 0) i = Math.max(0, all.length - 1);
  }
  const owed = draftFor(i);
  return {
    order: all,
    startLevel: all[i]?.level ?? 1,
    full: i === 0,
    idx: i,
    stage: 'start',
    stageT: 0,
    fight: null,
    level: null,
    lastCtx: null,
    // the wards above count as broken: their trophies come along
    trophies: all.slice(0, i).map(trophyOf).filter((t): t is string => !!t),
    shed: 0,
    shardValue: 0,
    fightHits: 0,
    fights: [],
    folded: 0,
    met: [],
    draftPicks: owed.chosen,
    draftTotal: owed.chosen,
    draftHoned: owed.honed,
    p: newPowerState(),
    brittle: new Map(),
    chains: [],
    bells: [],
    echoes: [],
    lastHit: {},
    pullX: 0,
    pullY: 0,
    pullT: 0,
    go: false,
    arenaR: all[i]?.arenaR ?? 420,
  };
}

/** Carries a saved run on from its intermission. Returns false when the checkpoint no longer fits this build. */
function restore(sim: Sim, st: BrState, cp: Checkpoint): boolean {
  const order = cp.order.map(levelById);
  if (order.some((l) => !l)) return false;
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  sim.seed = cp.seed;
  sim.rng.state = cp.rng;
  sim.time = cp.time;
  sim.tick = cp.tick;
  sim.kindle = cp.kindle;
  Object.assign(sim.hero, clone(cp.hero));
  sim.wisps = clone(cp.wisps ?? []);
  sim.stats = clone(cp.stats);
  sim.stats.extra = sim.stats.extra ?? {};
  // a run saved by an earlier build with fewer wards open goes on through the ones opened since
  const now = runLevels();
  st.order = now.length > order.length && order.every((l, i) => l === now[i]) ? now : (order as BossLevel[]);
  st.startLevel = cp.startLevel;
  st.full = cp.full;
  st.idx = cp.next - 1;
  st.level = st.order[st.idx];
  st.arenaR = cp.arenaR;
  st.trophies = cp.trophies.slice();
  st.fights = clone(cp.fights);
  st.folded = cp.folded;
  st.met = cp.met.slice();
  st.p = { ...newPowerState(), ...cp.p };
  st.draftPicks = 0;
  st.draftHoned = 0;
  st.stage = 'wait';
  sim.phase = 'playing';
  sim.resumeGrace = 1;
  return true;
}

registerRules({
  id: BOSSRUSH,
  actives: BR_ACTIVES,
  starters: BR_STARTERS,
  passives: BR_PASSIVES,
  boons: BR_BOONS,
  init(sim: Sim): ModeRuntime {
    const start = (sim.modeData ?? {}) as BrStart;
    let st = newState(sim, start);
    sim.ms = st;
    sim.hero.x = 0;
    sim.hero.y = st.arenaR * 0.55;
    sim.hero.aimX = 0;
    sim.hero.aimY = -1;
    const cp = validCheckpoint(start.resume);
    if (cp && !restore(sim, st, cp)) {
      st = newState(sim, start);
      sim.ms = st;
    }
    wrap(sim);
    const rt: ModeRuntime = {
      pacer: new WardPacer(sim),
      moveHero,
      behave: (s, e, dt, dx, dy, d, frozen) => {
        const f = br(s).fight;
        return f ? fightBehave(f, s, e, dt, dx, dy, d, frozen) : 0;
      },
      onEnemyDeath: (s, e) => {
        const f = br(s).fight;
        if (f && fightDeath(f, s, e)) bossFell(s, e);
      },
      late,
      recompute,
      damageMod,
      applyCard,
      botScore: (s, px, py) => {
        const f = br(s).fight;
        if (!f) return 0;
        let score = f.level.arena.botScore ? f.level.arena.botScore(f.ctx, px, py) : 0;
        // a build that strikes close has to stand close: the automated player fights at its powers' reach
        const b = s.boss;
        if (b && !b.dead) {
          let near = 0;
          let all = 0;
          for (const k of s.hero.skills) {
            all += k.tier;
            if (k.id === 'moths' || k.id === 'vigil') near += k.tier;
          }
          const want = b.r + (near > all * 0.45 ? 60 : 170);
          score -= Math.max(0, Math.hypot(b.x - px, b.y - py) - want) * 0.14;
        }
        return score;
      },
      summary: (s) => {
        const x = br(s);
        return {
          ward: x.order[x.idx]?.level ?? 0,
          startLevel: x.startLevel,
          full: x.full ? 1 : 0,
          trophies: x.trophies.length,
          levels: x.order.length,
        };
      },
    };
    return rt;
  },
});

/** The intermission screen's "go on". */
export function brGo(sim: Sim): void {
  const st = br(sim);
  if (st.stage === 'wait') st.go = true;
}

/** True while the run waits on the intermission screen. */
export function brWaiting(sim: Sim): boolean {
  return sim.mode.id === BOSSRUSH && sim.phase === 'playing' && br(sim).stage === 'wait' && !br(sim).go;
}

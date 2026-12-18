// The mode registry and the parts of the engine a mode plugs into (Node).
import { describe, expect, it } from 'vitest';
import { GLOAMFEN_UI } from '../src/modes/gloamfen/ui';
import { ACTIVE_POOL, PASSIVE_IDS, STARTERS } from '../src/sim/data';
import { hasRules, registerRules, rulesFor, type ModeRuntime } from '../src/sim/mode';
import { Sim } from '../src/sim/sim';
import type { Card, Input } from '../src/sim/types';

const still: Input = { mx: 0, my: 0 };
const gift = (id: string): Card => ({ kind: 'gift', id, title: id, tag: 'Gift', from: 0, to: 1, text: '', hint: '' });

/**
 * A stand-in for a mode built from scripted encounters instead of timed
 * waves: it spawns nothing by the clock, offers a reward when told to, and
 * owns a card kind the engine has never heard of. It exists only in this test.
 */
const applied: string[] = [];
function scriptedRuntime(): ModeRuntime {
  return {
    pacer: { update() {}, hpMul: () => 1 },
    moveHero(sim, mx, my, _ml, dt) {
      sim.hero.x += mx * sim.hero.speed * dt;
      sim.hero.y += my * sim.hero.speed * dt;
    },
    behave: () => 0,
    onEnemyDeath() {},
    applyCard(_sim, card) {
      if (card.kind !== 'gift') return false;
      applied.push(card.id);
      return true;
    },
    summary: () => ({ gifts: applied.length }),
  };
}
registerRules({ id: 'test-encounters', actives: ['storm', 'bell'], starters: ['storm', 'bell', 'storm'], passives: ['quick'], init: scriptedRuntime });

describe('mode registry', () => {
  it('the Gloamfen is the default mode and is what v1.0.0 was', () => {
    const sim = new Sim({ seed: 1 });
    expect(sim.mode.id).toBe('gloamfen');
    expect(sim.mode.actives).toEqual(ACTIVE_POOL);
    expect(sim.mode.starters).toEqual(STARTERS);
    expect(sim.mode.passives).toEqual(PASSIVE_IDS);
    expect(sim.lamps.length).toBe(22);
    expect(hasRules('gloamfen')).toBe(true);
  });

  it('an unknown mode is an error, not a silent fallback', () => {
    expect(() => rulesFor('nowhere')).toThrow();
    expect(() => new Sim({ seed: 1, mode: 'nowhere' })).toThrow();
  });

  it('a mode owns its card pool: nothing outside it is ever offered', () => {
    const sim = new Sim({ seed: 5, mode: 'test-encounters' });
    sim.chooseStarter('storm');
    const seen = new Set<string>();
    for (let n = 0; n < 60; n++) {
      sim.gainXp(sim.hero.xpNeed);
      sim.step(1 / 30, still);
      while (sim.phase === 'levelup') {
        for (const c of sim.cards) seen.add(`${c.kind}:${c.id}`);
        sim.chooseCard(0);
      }
    }
    const allowed = new Set(['skill:storm', 'skill:bell', 'passive:quick', 'evolve:storm', 'boon:mend', 'boon:kindle', 'boon:gather']);
    for (const k of seen) expect(allowed.has(k), k).toBe(true);
    expect(seen.has('skill:bell')).toBe(true);
    // the engine's own world state for another mode is not there
    expect(sim.lamps.length).toBe(0);
  });

  it('a mode without timed waves spawns nothing on its own', () => {
    const sim = new Sim({ seed: 5, mode: 'test-encounters' });
    sim.chooseStarter('storm');
    for (let i = 0; i < 1800; i++) sim.step(1 / 30, still);
    expect(sim.time).toBeGreaterThan(59);
    expect(sim.enemies.length).toBe(0);
    expect(sim.boss).toBeNull();
  });
});

describe('card flow between encounters', () => {
  it('a mode can put cards in front of the player at any moment; combat and the clock stop until one is taken', () => {
    applied.length = 0;
    const sim = new Sim({ seed: 2, mode: 'test-encounters' });
    sim.chooseStarter('storm');
    for (let i = 0; i < 60; i++) sim.step(1 / 30, still);
    const t = sim.time;
    sim.offerCards([gift('a'), gift('b'), gift('c')], 'Spoils', 'Choose one');
    expect(sim.phase).toBe('levelup');
    expect(sim.cardCtx).toEqual({ source: 'gift', title: 'Spoils', sub: 'Choose one' });
    expect(sim.events.some((e) => e.t === 'cards')).toBe(true);
    for (let i = 0; i < 90; i++) sim.step(1 / 30, still);
    expect(sim.time).toBe(t);
    // a redraw belongs to level-up cards only
    sim.hero.rerolls = 1;
    expect(sim.reroll()).toBe(false);
    const level = sim.hero.level;
    sim.chooseCard(1);
    expect(applied).toEqual(['b']);
    expect(sim.phase).toBe('playing');
    expect(sim.hero.level).toBe(level);
    expect(sim.cardCtx.source).toBe('level');
    sim.step(1 / 30, still);
    expect(sim.time).toBeGreaterThan(t);
    expect(sim.summary().extra.gifts).toBe(1);
  });

  it('a gift offered during a level-up waits its turn, and level-ups still count correctly', () => {
    applied.length = 0;
    const sim = new Sim({ seed: 2, mode: 'test-encounters' });
    sim.chooseStarter('storm');
    sim.gainXp(sim.hero.xpNeed);
    sim.step(1 / 30, still);
    expect(sim.phase).toBe('levelup');
    expect(sim.cardCtx.source).toBe('level');
    sim.offerCards([gift('x'), gift('y'), gift('z')], 'Waystone', 'A gift');
    sim.offerCards([gift('p')], 'Second', '');
    expect(sim.cardCtx.source).toBe('level');
    sim.chooseCard(0); // the level-up card
    expect(sim.phase).toBe('levelup');
    expect(sim.cardCtx.title).toBe('Waystone');
    expect(sim.pendingLevels).toBe(0);
    sim.chooseCard(2);
    expect(sim.cardCtx.title).toBe('Second');
    sim.chooseCard(0);
    expect(applied).toEqual(['z', 'p']);
    expect(sim.phase).toBe('playing');
  });

  it('nothing is offered once the run is over', () => {
    const sim = new Sim({ seed: 2, mode: 'test-encounters' });
    sim.chooseStarter('storm');
    sim.hero.hp = 0;
    sim.phase = 'defeat';
    sim.offerCards([gift('a')], 't', 's');
    expect(sim.phase).toBe('defeat');
    expect(sim.cards.length).toBe(0);
  });
});

describe('mode menu definition', () => {
  it('describes the Gloamfen for the mode card and its journal', () => {
    const ui = GLOAMFEN_UI;
    expect(ui.title).toBe('The Gloamfen');
    expect(ui.description.length).toBeGreaterThan(40);
    expect(ui.difficultyPips).toBeGreaterThanOrEqual(1);
    expect(ui.difficultyPips).toBeLessThanOrEqual(5);
    expect(ui.bossBar('moon')).toEqual({ name: 'Noctua, the Hollow Moon', ticks: [0.65, 0.3] });
    expect(ui.phaseBanner('moon', 2)?.[0]).toBe('Eclipse');
    expect(ui.phaseBanner('moon', 3)?.[0]).toBe('Hollow');
    expect(ui.coach.length).toBe(4);
    const ids = ui.achievements.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(8);
  });

  it('awards the all-lamps achievement from the run that did it, not from old records', () => {
    const ui = GLOAMFEN_UI;
    const lamps = ui.achievements.find((a) => a.id === 'all_lamps')!;
    const sim = new Sim({ seed: 1 });
    sim.chooseStarter('storm');
    const m = { runs: 0, victories: 0, bestTime: 0, bestLevel: 0, bestKills: 0, fastestWin: 0, eliteKills: 0, midBosses: 0, finalBosses: 0, evolutions: [], secrets: [], starterWins: {}, achievements: [], unlocks: [], coachDone: false };
    expect(lamps.test(m, null)).toBe(false);
    expect(lamps.test(m, sim.summary())).toBe(false);
    for (const l of sim.lamps) l.lit = true;
    sim.stats.lamps = sim.lamps.length;
    expect(lamps.test(m, sim.summary())).toBe(true);
  });
});

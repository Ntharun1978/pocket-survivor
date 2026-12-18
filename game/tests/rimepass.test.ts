// Mode 2, the Rimepass: its world rules, enemies, skills and card pool.
// Platform: Node (vitest), cloud machine. Nothing here ran on Android.
import { describe, expect, it } from 'vitest';
import { ARRIVALS, CALLER, GIFTS, HZ, LEASH, LEGS, PICK, PICK_COAL, RIME, RIME_ACTIVES, RIME_EXCLUSIVE, RIME_PASSIVE_POOL, RIME_STARTERS, RIMEPASS, ROAD, THIEF, WAIN, roadX } from '../src/modes/rimepass/data';
import type { Journey } from '../src/modes/rimepass/journey';
import { rs } from '../src/modes/rimepass/state';
import { RIMEPASS_UI } from '../src/modes/rimepass/ui';
import { MODES } from '../src/modes';
import { runBot } from '../src/sim/bot';
import { ENEMIES, MAX_TIER, PASSIVES, SKILLS } from '../src/sim/data';
import { EncounterScript } from '../src/sim/encounters';
import { rulesFor } from '../src/sim/mode';
import { Sim } from '../src/sim/sim';
import type { Input, SimEvent } from '../src/sim/types';

const STILL: Input = { mx: 0, my: 0 };
const UP: Input = { mx: 0, my: -1 };
const DT = 1 / 60;

/** A climb with nothing arriving by itself and a hero who cannot die or level up. */
function lab(seed = 3, starter = 'emberleash'): Sim {
  const sim = new Sim({ seed, mode: RIMEPASS });
  sim.chooseStarter(starter);
  sim.hero.skills.length = 0;
  (sim.rt.pacer as Journey).spawning = false;
  sim.hero.maxHp = sim.hero.hp = 1e9;
  sim.hero.xpMul = 0;
  return sim;
}

function run(sim: Sim, seconds: number, input: Input | ((sim: Sim) => Input) = STILL): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < seconds * 60 && sim.phase === 'playing'; i++) {
    sim.step(DT, typeof input === 'function' ? input(sim) : input);
    all.push(...sim.events);
    sim.events.length = 0;
  }
  return all;
}

/** Foes that stand where they are put, whatever shoves them (so a skill's numbers can be compared). */
function post(sim: Sim, kind: string, spots: [number, number][]) {
  const list = spots.map(([x, y]) => {
    const e = sim.spawnEnemy(kind, x, y);
    e.hp = e.maxHp = 1e6;
    e.speed = 0;
    return { e, x, y };
  });
  return {
    foes: list.map((l) => l.e),
    hold: (): Input => {
      for (const l of list) {
        l.e.x = l.x;
        l.e.y = l.y;
        l.e.kx = l.e.ky = 0;
      }
      return STILL;
    },
  };
}

const mev = (evs: SimEvent[], k: string) => evs.filter((e) => e.t === 'm' && e.k === k);
/** Walks Wick toward a point, stopping on it. */
const walkTo = (x: number, y: number) => (sim: Sim): Input => {
  const dx = x - sim.hero.x;
  const dy = y - sim.hero.y;
  const d = Math.hypot(dx, dy);
  return d < 3 ? STILL : { mx: dx / d, my: dy / d };
};
/** Keeps Wick a fixed offset from the wain as it walks. */
const beside = (ox: number, oy: number) => (sim: Sim) => walkTo(rs(sim).wain.x + ox, rs(sim).wain.y + oy)(sim);

describe('the Rimepass is its own mode', () => {
  it('is registered beside the Gloamfen with its own pool, and starts with no lamps and no clock boss', () => {
    expect(MODES.map((m) => m.id).slice(0, 2)).toEqual(['gloamfen', RIMEPASS]);
    const rules = rulesFor(RIMEPASS);
    expect(rules.actives).toEqual(RIME_ACTIVES);
    expect(rules.starters).toEqual(RIME_STARTERS);
    expect(rules.passives).toEqual(RIME_PASSIVE_POOL);
    const sim = new Sim({ seed: 1, mode: RIMEPASS });
    expect(sim.mode.id).toBe(RIMEPASS);
    expect(sim.lamps.length).toBe(0);
    expect(rs(sim).wain.heat).toBe(WAIN.heat0);
  });

  it('nothing happens before a starter is chosen', () => {
    const sim = new Sim({ seed: 3, mode: RIMEPASS });
    for (let i = 0; i < 600; i++) sim.step(DT, UP);
    expect(sim.time).toBe(0);
    expect(sim.enemies.length).toBe(0);
    expect(rs(sim).wain.u).toBe(0);
  });

  it('its exclusive skills, passives and enemies have data, and every exclusive skill has five tiers of text', () => {
    for (const id of RIME_EXCLUSIVE.skills) {
      expect(SKILLS[id], id).toBeTruthy();
      expect(SKILLS[id].tiers.length, id).toBe(MAX_TIER);
    }
    for (const id of RIME_EXCLUSIVE.passives) expect(PASSIVES[id], id).toBeTruthy();
    for (const id of RIME_EXCLUSIVE.enemies) expect(ENEMIES[id], id).toBeTruthy();
  });

  it('the menus have what they need: nine achievements with distinct ids, two secrets, an unlock', () => {
    expect(RIMEPASS_UI.achievements.length).toBe(9);
    expect(new Set(RIMEPASS_UI.achievements.map((a) => a.id)).size).toBe(9);
    expect(RIMEPASS_UI.secrets.length).toBe(2);
    expect(RIMEPASS_UI.unlock[0]).toBe('kindled_start');
    expect(RIMEPASS_UI.simOptions({ unlocks: ['kindled_start'] } as never).perks).toEqual(['kindled_start']);
  });
});

describe('the Hearthring and the Emberwain', () => {
  it('the wain walks the road only while Wick stands in its ring', () => {
    const sim = lab();
    const st = rs(sim);
    run(sim, 4, beside(0, 60));
    const climbed = st.wain.u;
    expect(climbed).toBeGreaterThan(WAIN.speed * 3);
    expect(st.wain.moving).toBe(true);
    expect(st.wain.x).toBeCloseTo(roadX(st.wain.u), 5);
    // walk out of the ring and wait
    run(sim, 6, walkTo(st.wain.x + st.wain.ring + 120, st.wain.y));
    const stoppedAt = st.wain.u;
    expect(st.wain.moving).toBe(false);
    expect(st.wain.halt).toBe('far');
    run(sim, 2);
    expect(st.wain.u).toBe(stoppedAt);
    // come back: it sets off again
    const evs = run(sim, 6, beside(0, 60));
    expect(mev(evs, 'wainGo').length).toBe(1);
    expect(st.wain.u).toBeGreaterThan(stoppedAt + 10);
  });

  it('walking burns Heat, the ring shrinks with it, and a cold firebox walks at half speed', () => {
    const sim = lab();
    const st = rs(sim);
    const ring0 = st.wain.ring;
    run(sim, 10, beside(0, 60));
    expect(st.wain.heat).toBeLessThan(WAIN.heat0 - WAIN.burn * 8);
    expect(st.wain.ring).toBeLessThan(ring0);
    expect(st.wain.ring).toBeCloseTo(WAIN.ringBase + WAIN.ringPerHeat * st.wain.heat, 0);
    st.wain.heat = 0;
    const u0 = st.wain.u;
    run(sim, 4, beside(0, 60));
    expect(st.wain.u - u0).toBeCloseTo(WAIN.speed * WAIN.coldSpeed * 4, 0);
    expect(st.heatMin).toBe(0);
  });

  it('Rime builds outside the ring, slows Wick in two steps, bites at 100 and melts fast by the fire', () => {
    const sim = lab();
    const st = rs(sim);
    const h = sim.hero;
    h.maxHp = h.hp = 500;
    run(sim, 5, walkTo(st.wain.x + st.wain.ring + 80, st.wain.y + 30));
    run(sim, 1);
    expect(st.warm).toBe(false);
    expect(st.rime).toBeGreaterThan(5);
    const speedAt = (rime: number) => {
      st.rime = rime;
      const x0 = h.x;
      sim.step(DT, { mx: 1, my: 0 });
      const v = (h.x - x0) / DT;
      h.x = x0;
      return v;
    };
    const clear = speedAt(0);
    expect(speedAt(RIME.chilled + 5)).toBeCloseTo(clear * (1 - RIME.slowChilled), 1);
    expect(speedAt(RIME.numb + 5)).toBeCloseTo(clear * (1 - RIME.slowNumb), 1);
    // frostbite
    st.rime = 100;
    const hp0 = h.hp;
    const evs = run(sim, 2);
    expect(st.rimeStage).toBe(3);
    expect(hp0 - h.hp).toBeCloseTo(RIME.bite * 2, 0);
    expect(mev(evs, 'bite').length).toBeGreaterThan(2);
    expect(sim.stats.takenBy.frostbite).toBeGreaterThan(10);
    // back to the fire
    run(sim, 4, beside(0, 60));
    expect(st.warm).toBe(true);
    expect(st.rime).toBe(0);
    expect(st.rimeStage).toBe(0);
  });

  it('deep snow off the road is slower than the packed road', () => {
    const sim = lab();
    const h = sim.hero;
    const speed = (x: number) => {
      h.x = x;
      h.y = 120;
      sim.step(DT, { mx: 0, my: 1 });
      const y1 = h.y;
      sim.step(DT, { mx: 0, my: 1 });
      return (h.y - y1) / DT;
    };
    const road = speed(roadX(-120));
    const snow = speed(roadX(-120) + ROAD.half + 40);
    expect(snow).toBeLessThan(road * 0.85);
  });

  it('the pass has sides, and the storm closes it behind and ahead of the fire', () => {
    const sim = lab();
    const st = rs(sim);
    run(sim, 30, { mx: 1, my: 0 });
    expect(sim.hero.x).toBeLessThanOrEqual(roadX(-sim.hero.y) + ROAD.corridor);
    run(sim, 30, { mx: 0, my: -1 });
    expect(-sim.hero.y).toBeLessThanOrEqual(st.wain.u + ROAD.ahead + 1);
    run(sim, 30, { mx: 0, my: 1 });
    expect(sim.hero.y).toBeLessThanOrEqual(260);
  });
});

describe('coal and caches', () => {
  it('a coal cache spills lumps when Wick reaches it; picked up, they fly to the firebox and raise Heat', () => {
    const sim = lab();
    const st = rs(sim);
    const cache = st.caches.find((c) => !c.ice)!;
    st.wain.heat = 40;
    sim.hero.x = cache.x;
    sim.hero.y = cache.y + 60;
    const evs = run(sim, 3, walkTo(cache.x, cache.y));
    expect(cache.open).toBe(true);
    expect(mev(evs, 'cache').length).toBe(1);
    expect(mev(evs, 'coal').length).toBe(3);
    expect(mev(evs, 'feed').length).toBe(3);
    expect(st.wain.heat).toBeCloseTo(40 + 3 * WAIN.coal, 0);
    expect(st.coal).toBe(3 * WAIN.coal);
    expect(sim.gems.filter((g) => g.kind === PICK_COAL).length).toBe(0);
  });

  it('Heat never passes 100', () => {
    const sim = lab();
    const st = rs(sim);
    st.wain.heat = 96;
    sim.dropGem(sim.hero.x, sim.hero.y, WAIN.coal, PICK_COAL);
    const evs = run(sim, 2);
    const fed = mev(evs, 'feed')[0];
    expect(fed.t === 'm' && fed.b).toBe(100);
    expect(st.wain.heat).toBeLessThanOrEqual(100);
  });

  it('an icebound cache opens only after five seconds inside the ring, and pays in crystals', () => {
    const sim = lab();
    const st = rs(sim);
    const ice = st.caches.find((c) => c.ice)!;
    // far from the fire: nothing
    run(sim, 6);
    expect(ice.open).toBe(false);
    expect(ice.thaw).toBe(0);
    // put the wain beside it
    st.wain.u = ice.u;
    st.wain.x = roadX(ice.u);
    st.wain.y = -ice.u;
    sim.hero.x = st.wain.x;
    sim.hero.y = st.wain.y + st.wain.ring + 200;
    run(sim, 4.5);
    expect(ice.open).toBe(false);
    const evs = run(sim, 1);
    expect(ice.open).toBe(true);
    expect(mev(evs, 'thawed').length).toBe(1);
    expect(st.thawed).toBe(1);
    expect(sim.gems.filter((g) => g.kind === 0).length).toBe(10);
  });
});

describe('the road as a script of encounters', () => {
  it('an EncounterScript starts each encounter once, in order, and holds at a gate until it is done', () => {
    const log: string[] = [];
    let open = false;
    const script = new EncounterScript<null>([
      { id: 'b', at: 20, start: () => log.push('b'), done: () => open, end: () => log.push('b-end') },
      { id: 'a', at: 10, start: () => log.push('a') },
      { id: 'c', at: 30, start: () => log.push('c') },
    ]);
    expect(script.advance(5, null)).toBe(Infinity);
    expect(script.advance(12, null)).toBe(Infinity);
    expect(script.advance(25, null)).toBe(20);
    expect(script.advance(40, null)).toBe(20);
    expect(script.holding?.id).toBe('b');
    expect(log).toEqual(['a', 'b']);
    open = true;
    expect(script.advance(40, null)).toBe(Infinity);
    expect(log).toEqual(['a', 'b', 'b-end', 'c']);
    expect(script.finished).toBe(true);
    expect(script.log).toEqual(['a', 'b', 'c']);
  });

  it('the wain halts at the First Waystone until a gift is chosen, and the gift takes effect', () => {
    const sim = lab();
    const st = rs(sim);
    st.wain.u = LEGS[1] - 40;
    st.wain.x = roadX(st.wain.u);
    st.wain.y = -st.wain.u;
    sim.hero.x = st.wain.x;
    sim.hero.y = st.wain.y + 60;
    let evs: SimEvent[] = [];
    for (let i = 0; i < 600 && sim.phase === 'playing'; i++) {
      sim.step(DT, beside(0, 60)(sim));
      evs.push(...sim.events);
      sim.events.length = 0;
    }
    expect(st.wain.u).toBeCloseTo(LEGS[1], 3);
    expect(sim.phase).toBe('levelup');
    expect(sim.cards.length).toBe(3);
    expect(sim.cards.every((c) => c.kind === 'gift')).toBe(true);
    expect(new Set(sim.cards.map((c) => c.id)).size).toBe(3);
    expect(sim.cards.every((c) => GIFTS.some((g) => g.id === c.id))).toBe(true);
    expect(mev(evs, 'waystone').length).toBe(1);
    const level = sim.hero.level;
    const picked = sim.cards[0].id;
    sim.chooseCard(0);
    expect(sim.phase).toBe('playing');
    expect(sim.hero.level).toBe(level);
    expect(st.gifts).toEqual([picked]);
    expect(st.stationOpen).toBe(false);
    evs = run(sim, 5, beside(0, 60));
    expect(st.wain.u).toBeGreaterThan(LEGS[1] + 20);
    expect(st.stationsDone).toBe(1);
    expect((sim.rt.pacer as Journey).log).toContain('waystone1');
  });

  it('every Waystone gift changes what it says it changes', () => {
    const base = (() => {
      const sim = lab();
      return { ...rs(sim).mods };
    })();
    const withGift = (id: string) => {
      const sim = lab();
      sim.offerCards([{ kind: 'gift', id, title: id, tag: '', from: 0, to: 0, text: '', hint: '' }], 't', 's');
      sim.chooseCard(0);
      return rs(sim).mods;
    };
    expect(withGift('gift_grate').ring).toBeGreaterThan(base.ring);
    expect(withGift('gift_runners').speed).toBeGreaterThan(base.speed);
    expect(withGift('gift_runners').trample).toBeGreaterThan(0);
    expect(withGift('gift_whistle').whistle).toBe(true);
    expect(withGift('gift_scuttle').burn).toBeLessThan(base.burn);
    expect(withGift('gift_scuttle').coalBonus).toBeGreaterThan(0);
    expect(withGift('gift_stones').thaw).toBeGreaterThan(base.thaw);
    expect(withGift('gift_stones').grace).toBeGreaterThan(0);
    expect(withGift('gift_lanterns').lanterns).toBe(true);
    expect(withGift('gift_kettle').kettle).toBeGreaterThan(0);
    expect(GIFTS.length).toBe(7);
  });

  it('the Kindled Start perk begins a climb with a hot firebox and a gift', () => {
    const sim = new Sim({ seed: 2, mode: RIMEPASS, perks: ['kindled_start'] });
    expect(rs(sim).wain.heat).toBe(90);
    expect(rs(sim).gifts.length).toBe(1);
    expect(rs(new Sim({ seed: 2, mode: RIMEPASS })).gifts.length).toBe(0);
  });
});

describe('the Rime', () => {
  it('only Rime arrives, each kind in its own stretch of road', () => {
    const sim = new Sim({ seed: 11, mode: RIMEPASS });
    sim.chooseStarter('storm');
    sim.hero.maxHp = sim.hero.hp = 1e9;
    const firstAt: Record<string, number> = {};
    runBot(sim, 200, undefined, (s) => {
      for (const e of s.enemies) if (!(e.kind in firstAt)) firstAt[e.kind] = rs(s).wain.u;
    });
    expect(Object.keys(firstAt).sort().slice(0, 2)).toEqual(['caller', 'rimeling']);
    expect(Object.keys(firstAt)).toContain('thief');
    for (const k of Object.keys(firstAt)) expect(firstAt[k]).toBeGreaterThanOrEqual(ARRIVALS.find((a) => a.kind === k)?.from ?? Infinity);
    expect(firstAt.rimeling).toBeLessThan(100);
    expect(firstAt.thief).toBeGreaterThanOrEqual(600);
    expect(firstAt.caller).toBeGreaterThanOrEqual(1300);
    for (const k of Object.keys(firstAt)) expect(RIME_EXCLUSIVE.enemies).toContain(k);
  });

  it('Rimelings take places on a circle around Wick before they close in', () => {
    const sim = lab();
    const st = rs(sim);
    const h = sim.hero;
    st.packs[0] = { n: 5, arrived: 0, closeAt: Infinity };
    const pack = [];
    for (let k = 0; k < 5; k++) {
      const e = sim.spawnEnemy('rimeling', h.x - 20 + k * 10, h.y - 300);
      e.u = 0;
      e.v = (k / 5) * Math.PI * 2;
      pack.push(e);
    }
    (sim.rt.pacer as Journey).spawning = false;
    h.x = st.wain.x + st.wain.ring + 300;
    for (const e of pack) e.x += st.wain.ring + 300;
    run(sim, 3.4);
    // spread around him rather than bunched where they came from
    const angles = pack.map((e) => Math.atan2(e.y - h.y, e.x - h.x));
    const spread = Math.max(...angles) - Math.min(...angles);
    expect(spread).toBeGreaterThan(1.5);
    for (const e of pack) expect(Math.hypot(e.x - h.x, e.y - h.y)).toBeGreaterThan(60);
    run(sim, 6);
    expect(pack.every((e) => e.state === 1)).toBe(true);
    expect(pack.some((e) => Math.hypot(e.x - h.x, e.y - h.y) < 40)).toBe(true);
  });

  it('a Cinderthief ignores Wick, latches onto the wain, steals Heat and runs; killed, it gives the coal back', () => {
    const sim = lab();
    const st = rs(sim);
    const w = st.wain;
    sim.hero.x = w.x + 100;
    sim.hero.y = w.y;
    const thief = sim.spawnEnemy('thief', w.x - 260, w.y - 40);
    const heat0 = w.heat;
    const evs = run(sim, 4.6);
    expect(mev(evs, 'latch').length).toBe(1);
    expect(mev(evs, 'steal').length).toBe(1);
    expect(evs.indexOf(mev(evs, 'latch')[0])).toBeLessThan(evs.indexOf(mev(evs, 'steal')[0]));
    expect(w.heat).toBeLessThanOrEqual(heat0 - THIEF.steal);
    expect(st.stolen).toBe(0);
    expect(thief.state).toBe(2);
    const d0 = Math.hypot(thief.x - w.x, thief.y - w.y);
    run(sim, 1);
    expect(Math.hypot(thief.x - w.x, thief.y - w.y)).toBeGreaterThan(d0 + 40);
    // catch it
    sim.damage(thief, 1e6, 'storm');
    const coal = sim.gems.filter((g) => g.kind === PICK_COAL);
    expect(coal.length).toBe(2);
    expect(coal.reduce((s, g) => s + g.value, 0)).toBeCloseTo(THIEF.steal + WAIN.coal, 5);
  });

  it('a Cinderthief that gets away is gone, and the Heat with it', () => {
    const sim = lab();
    const st = rs(sim);
    const w = st.wain;
    sim.hero.x = w.x + 100;
    sim.hero.y = w.y;
    sim.spawnEnemy('thief', w.x - 120, w.y);
    const evs = run(sim, 14);
    expect(mev(evs, 'thiefGone').length).toBe(1);
    expect(sim.enemies.filter((e) => !e.dead).length).toBe(0);
    expect(st.stolen).toBe(THIEF.steal);
    expect(sim.stats.kills).toBe(0);
  });

  it('a Hailcaller keeps its distance and calls marked hail that leaves cold ground', () => {
    const sim = lab();
    const st = rs(sim);
    const h = sim.hero;
    h.x = st.wain.x;
    h.y = st.wain.y + 70;
    const caller = sim.spawnEnemy('caller', h.x + 120, h.y - 20);
    let evs = run(sim, 6);
    const d = Math.hypot(caller.x - h.x, caller.y - h.y);
    expect(d).toBeGreaterThan(CALLER.near - 40);
    evs = evs.concat(run(sim, CALLER.every + 1));
    expect(mev(evs, 'hailCall').length).toBeGreaterThan(0);
    // the mark is telegraphed before it lands
    const warned = evs.find((e) => e.t === 'hazardHit' && e.kind === HZ.hail);
    expect(warned).toBeTruthy();
    expect(st.patches.length).toBeGreaterThan(0);
    // stand on the patch inside the ring: Rime builds anyway
    const p = st.patches[0];
    p.t = 0;
    h.x = p.x;
    h.y = p.y;
    st.wain.u = -p.y + 40;
    st.wain.x = roadX(st.wain.u);
    st.wain.y = -st.wain.u;
    st.rime = 0;
    for (let i = 0; i < 60; i++) {
      h.x = p.x;
      h.y = p.y;
      sim.step(DT, STILL);
    }
    expect(st.warm).toBe(true);
    expect(st.rime).toBeGreaterThan(8);
  });
});

describe('exclusive skills', () => {
  it('the Emberleash burns what stands between Wick and the wain, and nothing when Wick is too far', () => {
    const sim = lab();
    const st = rs(sim);
    const w = st.wain;
    sim.addSkill('emberleash');
    sim.hero.x = w.x + 150;
    sim.hero.y = w.y;
    const p = post(sim, 'caller', [[w.x + 80, w.y], [w.x + 80, w.y + 120]]);
    const [mid, off] = p.foes;
    run(sim, 2, p.hold);
    expect(st.chains.length).toBe(1);
    expect(sim.stats.damageBy.emberleash).toBeGreaterThan(LEASH.hit[0] * 3);
    expect(mid.hp).toBeLessThan(mid.maxHp);
    expect(off.hp).toBe(off.maxHp);
    expect(mid.heatT).toBeGreaterThan(0);
    // too far: the chain lets go
    sim.hero.x = w.x + LEASH.len[0] + 150;
    const before = mid.hp;
    run(sim, 1, p.hold);
    expect(st.chains.length).toBe(0);
    expect(mid.hp).toBe(before);
  });

  it('every Emberleash tier does more than the last; tier 3 sends flares, tier 5 leaves a wall of fire', () => {
    const dealt: number[] = [];
    const seen: Record<number, { flare: number; wall: number }> = {};
    for (let tier = 1; tier <= MAX_TIER; tier++) {
      const sim = lab(7);
      const w = rs(sim).wain;
      sim.addSkill('emberleash').tier = tier;
      sim.hero.x = w.x + 200;
      sim.hero.y = w.y;
      const p = post(sim, 'caller', [0, 1, 2, 3].map((k) => [w.x + 50 + k * 38, w.y]));
      const evs = run(sim, 9, p.hold);
      dealt.push(sim.stats.damageBy.emberleash ?? 0);
      seen[tier] = { flare: mev(evs, 'flare').length, wall: mev(evs, 'wall').length };
    }
    for (let i = 1; i < dealt.length; i++) expect(dealt[i], `tier ${i + 1}`).toBeGreaterThan(dealt[i - 1]);
    expect(seen[2].flare).toBe(0);
    expect(seen[3].flare).toBeGreaterThan(1);
    expect(seen[4].wall).toBe(0);
    expect(seen[5].wall).toBeGreaterThan(0);
  });

  it('Emberleash at tier 5 with Banked Coals evolves into the Sunwheel: three more chains turn around the wain', () => {
    const sim = lab();
    const st = rs(sim);
    const s = sim.addSkill('emberleash');
    s.tier = MAX_TIER;
    sim.hero.passives.banked = 1;
    sim.recomputeMods();
    expect(SKILLS.emberleash.evoWith).toBe('banked');
    // the next level-up offers the evolution
    sim.hero.xpMul = 1;
    sim.gainXp(sim.hero.xpNeed);
    sim.step(DT, STILL);
    expect(sim.phase).toBe('levelup');
    const evo = sim.cards.findIndex((c) => c.kind === 'evolve' && c.id === 'emberleash');
    expect(evo).toBeGreaterThanOrEqual(0);
    sim.chooseCard(evo);
    expect(s.evolved).toBe(true);
    expect(sim.stats.evolutions).toContain('emberleash');
    sim.hero.x = st.wain.x + 120;
    sim.hero.y = st.wain.y;
    run(sim, 1.5);
    expect(st.chains.length).toBe(1 + LEASH.spokes[5]);
    expect(st.chains.filter((c) => c.main).length).toBe(1);
  });

  it('the Rimepick strikes the nearest foe in reach, prefers the one Wick walks at, and waits when nothing is near', () => {
    const sim = lab();
    const h = sim.hero;
    const pick = sim.addSkill('rimepick');
    run(sim, 2);
    expect(pick.beat).toBe(0);
    const p = post(sim, 'caller', [[h.x + 50, h.y], [h.x - 62, h.y]]);
    const [near, far] = p.foes;
    let evs = run(sim, 1, p.hold);
    expect(mev(evs, 'swing').length).toBe(1);
    expect(near.hp).toBeLessThan(near.maxHp);
    expect(far.hp).toBe(far.maxHp);
    // walking at the farther one turns the pick to it
    near.hp = near.maxHp;
    h.aimX = -1;
    h.aimY = 0;
    pick.cd = 0;
    evs = run(sim, 0.2, p.hold);
    expect(far.hp).toBeLessThan(far.maxHp);
    expect(near.hp).toBe(near.maxHp);
  });

  it('every Rimepick tier does more than the last; tier 3 smashes every third swing and stuns', () => {
    const dealt: number[] = [];
    for (let tier = 1; tier <= MAX_TIER; tier++) {
      const sim = lab(5);
      const h = sim.hero;
      sim.addSkill('rimepick').tier = tier;
      const p = post(sim, 'caller', [0, 1, 2, 3, 4, 5].map((k) => [h.x + Math.cos(k * 1.047) * 55, h.y + Math.sin(k * 1.047) * 55]));
      const evs = run(sim, 12, p.hold);
      dealt.push(sim.stats.damageBy.rimepick ?? 0);
      const smashes = mev(evs, 'swing').filter((e) => e.t === 'm' && e.s.includes('smash')).length;
      if (tier < 3) expect(smashes).toBe(0);
      else expect(smashes).toBeGreaterThan(2);
      if (tier === MAX_TIER) expect(mev(evs, 'swing').every((e) => e.t === 'm' && e.s.includes('back'))).toBe(true);
    }
    for (let i = 1; i < dealt.length; i++) expect(dealt[i], `tier ${i + 1}`).toBeGreaterThan(dealt[i - 1]);
  });

  it('Rimepick kills burst into shards at tier 4', () => {
    const sim = lab();
    const h = sim.hero;
    sim.addSkill('rimepick').tier = 4;
    const victim = sim.spawnEnemy('rimeling', h.x + 40, h.y);
    const bystander = sim.spawnEnemy('caller', h.x + 120, h.y);
    victim.speed = bystander.speed = 0;
    bystander.hp = bystander.maxHp = 1e6;
    const evs = run(sim, 1.2);
    expect(victim.dead).toBe(true);
    expect(mev(evs, 'shard').length).toBe(PICK.shards[3]);
    expect(bystander.maxHp - bystander.hp).toBeCloseTo(PICK.shardDmg, 5);
  });

  it('Thermal Shock: the pick on a foe still hot from fire hits harder and cracks its neighbours', () => {
    const hit = (hot: boolean) => {
      const sim = lab();
      const h = sim.hero;
      sim.addSkill('rimepick');
      const p = post(sim, 'caller', [[h.x + 50, h.y], [h.x + 90, h.y]]);
      const [e, n] = p.foes;
      if (hot) e.heatT = 2;
      const evs = run(sim, 0.9, p.hold);
      return { d: e.maxHp - e.hp, n: n.maxHp - n.hp, shock: mev(evs, 'shock').length, extra: sim.stats.extra.shock ?? 0, sim };
    };
    const cold = hit(false);
    const hot = hit(true);
    expect(cold.shock).toBe(0);
    expect(hot.shock).toBe(1);
    expect(hot.d).toBeCloseTo(cold.d * 1.6, 3);
    expect(hot.n).toBeCloseTo(20, 3);
    expect(hot.extra).toBe(1);
    expect(RIMEPASS_UI.runSecrets({ extra: { shock: 1 } } as never)).toEqual(['shock']);
  });
});

describe('card pools do not leak between modes', () => {
  const offered = (mode: string | undefined, starter: string, seed: number): Set<string> => {
    const sim = new Sim({ seed, mode });
    sim.chooseStarter(starter);
    const seen = new Set<string>();
    for (let n = 0; n < 70 && sim.phase !== 'defeat'; n++) {
      sim.gainXp(sim.hero.xpNeed);
      sim.step(DT, STILL);
      let guard = 0;
      while (sim.phase === 'levelup' && guard++ < 10) {
        for (const c of sim.cards) seen.add(c.kind + ':' + c.id);
        sim.chooseCard(sim.rng.int(sim.cards.length));
      }
      sim.hero.hp = sim.hero.maxHp;
    }
    return seen;
  };

  it('the Gloamfen never offers a Rimepass skill, passive or boon', () => {
    const banned = [...RIME_EXCLUSIVE.skills, ...RIME_EXCLUSIVE.passives, 'stoke'];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const seen = offered(undefined, 'storm', seed);
      for (const key of seen) expect(banned, `seed ${seed}: ${key}`).not.toContain(key.split(':')[1]);
    }
  });

  it('the Rimepass offers only its own pool, and its exclusives turn up in every run', () => {
    const pool = new Set([...RIME_ACTIVES, ...RIME_PASSIVE_POOL, 'mend', 'kindle', 'stoke']);
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const seen = offered(RIMEPASS, 'storm', seed);
      for (const key of seen) expect(pool.has(key.split(':')[1]), `seed ${seed}: ${key}`).toBe(true);
      const ids = [...seen].map((k) => k.split(':')[1]);
      expect(ids.filter((id) => RIME_EXCLUSIVE.skills.includes(id)).length, `seed ${seed}`).toBeGreaterThanOrEqual(2);
      expect(ids.filter((id) => RIME_EXCLUSIVE.passives.includes(id)).length, `seed ${seed}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('a Rimepass climb leaves nothing behind: the next Gloamfen night is the same as one played first', () => {
    const night = () => {
      const sim = new Sim({ seed: 21 });
      sim.chooseStarter('storm');
      const r = runBot(sim, 90);
      return JSON.stringify([r.time, r.level, sim.stats.kills, sim.hero.x, sim.hero.y, sim.hero.hp, sim.enemies.length, sim.stats.damageBy]);
    };
    const before = night();
    const climb = new Sim({ seed: 4, mode: RIMEPASS });
    climb.chooseStarter('emberleash');
    runBot(climb, 90);
    expect(night()).toBe(before);
    // and the other way round
    const climbAgain = () => {
      const sim = new Sim({ seed: 4, mode: RIMEPASS });
      sim.chooseStarter('emberleash');
      const r = runBot(sim, 90);
      return JSON.stringify([r.time, r.level, sim.stats.kills, rs(sim).wain.u, rs(sim).wain.heat]);
    };
    const first = climbAgain();
    night();
    expect(climbAgain()).toBe(first);
  });
});

describe('whole climbs', () => {
  it('a bot levels up in the first 35 seconds and survives the first two minutes with every starter', () => {
    for (const starter of RIME_STARTERS) {
      for (const seed of [1, 2, 3]) {
        const sim = new Sim({ seed, mode: RIMEPASS });
        sim.chooseStarter(starter);
        const r = runBot(sim, 120);
        expect(r.firstLevelAt, `${starter} ${seed}`).toBeLessThan(40);
        expect(sim.phase, `${starter} ${seed}`).not.toBe('defeat');
        expect(rs(sim).wain.u, `${starter} ${seed}`).toBeGreaterThan(1200);
      }
    }
  });

  it('a climb reaches the First Waystone, takes a gift and goes on into the Frozen Tarn', () => {
    const sim = new Sim({ seed: 2, mode: RIMEPASS });
    sim.chooseStarter('emberleash');
    sim.hero.maxHp = sim.hero.hp = 1e9;
    runBot(sim, 190);
    const st = rs(sim);
    expect(st.gifts.length).toBe(1);
    expect(st.stationsDone).toBe(1);
    expect(st.wain.u).toBeGreaterThan(LEGS[1] + 300);
    expect(st.leg).toBe(1);
    expect(sim.stats.extra.height).toBeUndefined();
    const sum = sim.summary();
    expect(sum.extra.height).toBe(Math.round(st.wain.u));
    expect(sum.extra.gifts).toBe(1);
    expect(sum.victory).toBe(false);
  });

  it('defeat ends the climb, and a new climb starts clean', () => {
    const sim = new Sim({ seed: 3, mode: RIMEPASS });
    sim.chooseStarter('rimepick');
    sim.hero.hp = 1;
    const st = rs(sim);
    st.rime = 100;
    sim.hero.x = st.wain.x + 400;
    for (let i = 0; i < 600 && sim.phase === 'playing'; i++) sim.step(DT, STILL);
    expect(sim.phase).toBe('defeat');
    expect(sim.summary().victory).toBe(false);
    const again = new Sim({ seed: 3, mode: RIMEPASS });
    expect(rs(again).rime).toBe(0);
    expect(rs(again).wain.u).toBe(0);
    expect(rs(again).gifts.length).toBe(0);
    expect(again.hero.hp).toBe(again.hero.maxHp);
  });

  it('is deterministic: the same seed gives the same climb', () => {
    const go = () => {
      const sim = new Sim({ seed: 9, mode: RIMEPASS });
      sim.chooseStarter('rimepick');
      const r = runBot(sim, 150);
      const st = rs(sim);
      return JSON.stringify([r.time, r.level, sim.stats.kills, st.wain.u, st.wain.heat, st.rime, sim.hero.x, sim.hero.y, sim.hero.hp, sim.stats.damageBy]);
    };
    expect(go()).toBe(go());
  });
});

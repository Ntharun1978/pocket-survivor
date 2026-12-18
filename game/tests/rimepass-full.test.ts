// Mode 2, the Rimepass, full content: the boss framework, the upper-pass enemies, both elites,
// both gatekeepers, every phase of the Winter Coil, terrain, events, the last skills and the pool.
// Platform: Node (vitest), cloud machine. Nothing here ran on Android.
import { describe, expect, it } from 'vitest';
import { ARRIVALS, BERG, CAIRN, COIL, EVENTS, FLAKE, HZ, ICE, MAW, POT, QUENCH, RIME_ACTIVES, RIME_SKILLS, RIME_ENEMIES, RIME_EXCLUSIVE, RIME_STARTERS, RIMEPASS, ROAD, STAG, TARN, THAW, WAIN, WIND, roadX } from '../src/modes/rimepass/data';
import { brainOf, spawnBoss } from '../src/modes/rimepass/bosses';
import type { Journey } from '../src/modes/rimepass/journey';
import { rs } from '../src/modes/rimepass/state';
import { addBlock, addWind, onIce, startAvalanche, startWhiteout, warmAt } from '../src/modes/rimepass/terrain';
import { RIMEPASS_UI } from '../src/modes/rimepass/ui';
import { greedyPolicy, runBot } from '../src/sim/bot';
import { BossBrain, type BossSpec } from '../src/sim/bossfw';
import { EncounterScript } from '../src/sim/encounters';
import { rulesFor } from '../src/sim/mode';
import { Sim } from '../src/sim/sim';
import { rollCards } from '../src/sim/upgrades';
import type { Enemy, Hazard, Input, SimEvent } from '../src/sim/types';

const STILL: Input = { mx: 0, my: 0 };
const DT = 1 / 60;

/** A climb with nothing arriving by itself, a hero who cannot die or level up, and no skills. */
function lab(seed = 3, at = 0): Sim {
  const sim = new Sim({ seed, mode: RIMEPASS });
  sim.chooseStarter('emberleash');
  sim.hero.skills.length = 0;
  (sim.rt.pacer as Journey).spawning = false;
  sim.hero.maxHp = sim.hero.hp = 1e9;
  sim.hero.xpMul = 0;
  if (at > 0) (sim.rt.pacer as Journey).skipTo(at);
  return sim;
}

interface Seen {
  events: SimEvent[];
  hazards: Hazard[];
}

function run(sim: Sim, seconds: number, input: Input | ((sim: Sim) => Input) = STILL, seen?: Seen): SimEvent[] {
  const all: SimEvent[] = seen?.events ?? [];
  const known = new Set<Hazard>(seen?.hazards ?? []);
  for (let i = 0; i < seconds * 60 && sim.phase === 'playing'; i++) {
    sim.step(DT, typeof input === 'function' ? input(sim) : input);
    all.push(...sim.events);
    sim.events.length = 0;
    if (seen) for (const z of sim.hazards) if (!known.has(z)) (known.add(z), seen.hazards.push(z));
  }
  return all;
}

type MEv = Extract<SimEvent, { t: 'm' }>;
const mev = (evs: SimEvent[], k: string): MEv[] => evs.filter((e): e is MEv => e.t === 'm' && e.k === k);
const walkTo = (x: number, y: number) => (sim: Sim): Input => {
  const dx = x - sim.hero.x;
  const dy = y - sim.hero.y;
  const d = Math.hypot(dx, dy);
  return d < 3 ? STILL : { mx: dx / d, my: dy / d };
};
/** Holds Wick on a spot whatever pushes him. */
const pin = (sim: Sim, x: number, y: number) => (): Input => {
  sim.hero.x = x;
  sim.hero.y = y;
  return STILL;
};
/** Keeps the wain where it is, so a spot beside it stays a spot beside it. */
const park = (sim: Sim) => ((rs(sim).mods.speed = 0), sim);
const tough = (e: Enemy, hp = 1e7) => ((e.hp = e.maxHp = hp), e);

// ------------------------------------------------------------------ framework

describe('the boss framework (shared, ready for a boss rush)', () => {
  interface S {
    contact: number;
    log: string[];
  }
  const spec = (over: Partial<BossSpec<S>> = {}): BossSpec<S> => ({
    kind: 'toy',
    intro: 1,
    phases: [0.5],
    rest: [0.2, 0.2],
    attacks: [
      { id: 'a', phases: [1, 2], begin: (c) => c.s.log.push('a'), tick: (_c, _dt, t) => t >= 0.3 },
      { id: 'b', phases: [1, 2], begin: (c) => c.s.log.push('b'), tick: (_c, _dt, t) => t >= 0.3 },
      { id: 'c', phases: [2], begin: (c) => c.s.log.push('c'), tick: (_c, _dt, t) => t >= 0.3 },
      { id: 'big', phases: [], begin: (c) => c.s.log.push('big'), tick: (_c, _dt, t) => t >= 0.5 },
    ],
    specials: [{ at: 0.8, id: 'big' }],
    state: () => ({ contact: 0, log: [] }),
    idle: () => {},
    ...over,
  });
  const make = (s: BossSpec<S> = spec()) => {
    const sim = lab();
    const e = tough(sim.spawnEnemy('rimeling', sim.hero.x + 500, sim.hero.y), 1000);
    const brain = new BossBrain(s, sim, e);
    const tick = (seconds: number) => {
      const evs: SimEvent[] = [];
      for (let i = 0; i < seconds * 60; i++) {
        brain.update(DT);
        evs.push(...sim.events);
        sim.events.length = 0;
      }
      return evs;
    };
    return { sim, e, brain, tick };
  };

  it('is untouchable only during its introduction', () => {
    const { e, brain, tick } = make();
    expect(e.armor).toBe(0);
    expect(brain.mode).toBe('intro');
    tick(1.05);
    expect(e.armor).toBe(1);
    expect(brain.mode).not.toBe('intro');
  });

  it('never repeats an attack while it has a choice, and keeps phase-two attacks for phase two', () => {
    const { e, brain, tick } = make();
    tick(12);
    const log = brain.s.log;
    expect(log.length).toBeGreaterThan(10);
    expect(log).not.toContain('c');
    for (let i = 1; i < log.length; i++) expect(log[i]).not.toBe(log[i - 1]);
    e.hp = 400;
    const evs = tick(8);
    expect(brain.phase).toBe(2);
    expect(evs.some((x) => x.t === 'bossPhase' && x.phase === 2)).toBe(true);
    expect(brain.s.log).toContain('c');
  });

  it('plays a special once when health crosses its mark, and an attack may be forced', () => {
    const { e, brain, tick } = make();
    tick(2);
    expect(brain.s.log).not.toContain('big');
    e.hp = 790;
    tick(3);
    expect(brain.s.log.filter((x) => x === 'big').length).toBe(1);
    tick(4);
    expect(brain.s.log.filter((x) => x === 'big').length).toBe(1);
    brain.force('big');
    tick(2);
    expect(brain.s.log.filter((x) => x === 'big').length).toBe(2);
  });

  it('an attack marked `repeat` may follow itself, and an interrupt ends the attack in progress', () => {
    const s = spec();
    s.attacks = [
      { id: 'a', phases: [1], weight: 50, repeat: true, begin: (c) => c.s.log.push('a'), tick: (_c, _dt, t) => t >= 0.3 },
      { id: 'b', phases: [1], weight: 1, begin: (c) => c.s.log.push('b'), tick: (_c, _dt, t) => t >= 0.3 },
    ];
    s.specials = [];
    const { brain, tick } = make(s);
    tick(8);
    const log = brain.s.log;
    expect(log.some((x, i) => i > 0 && x === 'a' && log[i - 1] === 'a')).toBe(true);
    while (brain.mode !== 'attack') tick(0.05);
    brain.interrupt(1);
    expect(brain.mode).toBe('idle');
    expect(brain.current).toBeNull();
  });

  it('an encounter script can be moved past everything below a height', () => {
    const ran: string[] = [];
    const script = new EncounterScript<null>([
      { id: 'one', at: 100, start: () => ran.push('one') },
      { id: 'gate', at: 200, start: () => ran.push('gate'), done: () => false },
      { id: 'three', at: 300, start: () => ran.push('three') },
    ]);
    script.skip(250);
    expect(script.advance(260, null)).toBeGreaterThanOrEqual(300);
    script.advance(320, null);
    expect(ran).toEqual(['three']);
  });
});

// -------------------------------------------------------------------- enemies

describe('the upper pass', () => {
  it('is registered: eight standard Rime, two elites, two gatekeepers and the Coil, none of them in Mode 1', () => {
    const standard = ['rimeling', 'thief', 'caller', 'bergback', 'skater', 'maw', 'flake', 'wing'];
    for (const k of [...standard, 'quencher', 'stag', 'tarnmother', 'auldcairn', 'vhaldrim', 'coilseg', 'coilegg']) {
      expect(RIME_ENEMIES[k], k).toBeDefined();
      expect(RIME_EXCLUSIVE.enemies, k).toContain(k);
    }
    expect(RIME_ENEMIES.quencher.elite && RIME_ENEMIES.stag.elite).toBe(true);
    expect(RIME_ENEMIES.tarnmother.boss && RIME_ENEMIES.auldcairn.boss && RIME_ENEMIES.vhaldrim.boss).toBe(true);
    // each kind that arrives by itself has its own stretch of road; maws are terrain
    expect(ARRIVALS.map((a) => a.kind).sort()).toEqual(['bergback', 'caller', 'flake', 'rimeling', 'skater', 'thief', 'wing']);
    expect(MAW.from).toBeGreaterThan(6000);
  });

  it('a Bergback keeps its plate in the cold, loses it in the warmth and grows it back', () => {
    const sim = lab();
    const st = rs(sim);
    const far = sim.spawnEnemy('bergback', st.wain.x + 600, st.wain.y);
    far.speed = 0;
    far.t = 99;
    run(sim, 0.5);
    expect(far.armor).toBe(BERG.plate);
    const hp0 = far.hp;
    sim.damage(far, 100, 'storm');
    expect(hp0 - far.hp).toBeCloseTo(100 * BERG.plate, 3);
    // the pick goes through plate
    const hp1 = far.hp;
    sim.damage(far, 10, 'rimepick');
    expect(hp1 - far.hp).toBeCloseTo(10, 3);
    far.x = st.wain.x + 60;
    const evs = run(sim, BERG.melt + 0.3);
    expect(mev(evs, 'plateMelt').length).toBe(1);
    expect(far.armor).toBe(1);
    far.x = st.wain.x + 600;
    const back = run(sim, BERG.regrow + 0.5);
    expect(mev(back, 'plateGrow').length).toBe(1);
    expect(far.armor).toBe(BERG.plate);
  });

  it('a Bergback stomp is a growing band with a full second of warning', () => {
    const sim = lab();
    const h = sim.hero;
    const e = tough(sim.spawnEnemy('bergback', h.x + 120, h.y));
    e.t = 0.1;
    const seen: Seen = { events: [], hazards: [] };
    run(sim, 0.4, STILL, seen);
    const z = seen.hazards.find((x) => x.kind === HZ.stomp)!;
    expect(z.shape).toBe('ring');
    expect(z.warn).toBeGreaterThanOrEqual(1);
    expect(mev(seen.events, 'bergStomp').length).toBe(1);
  });

  it('a Rimeskater shows its line, crosses, and leaves black ice that the ring melts', () => {
    const sim = lab();
    const st = rs(sim);
    const h = sim.hero;
    const n0 = st.ice.length;
    const e = tough(sim.spawnEnemy('skater', h.x + 250, h.y - 30));
    e.t = 0.1;
    const evs = run(sim, 2.2);
    expect(mev(evs, 'skLine').length).toBeGreaterThanOrEqual(1);
    expect(mev(evs, 'skPass').length).toBeGreaterThanOrEqual(1);
    expect(st.ice.length).toBeGreaterThan(n0);
    const trail = st.ice[st.ice.length - 1];
    expect(trail.dur).toBe(ICE.trail);
    expect(onIce(st, trail.x, trail.y)).toBe(true);
  });

  it('black ice makes Wick slide: his velocity follows the stick late', () => {
    const sim = lab();
    const st = rs(sim);
    const h = sim.hero;
    const stopAfter = (ice: boolean) => {
      st.ice.length = 0;
      h.x = st.wain.x + 80;
      h.y = st.wain.y + 60;
      if (ice) st.ice.push({ id: sim.id(), x: h.x + 40, y: h.y, r: 200, t: 0, dur: 99, melt: -99 });
      run(sim, 0.8, { mx: 1, my: 0 });
      const x0 = h.x;
      run(sim, 0.5, STILL);
      return h.x - x0;
    };
    expect(stopAfter(false)).toBeLessThan(2);
    expect(stopAfter(true)).toBeGreaterThan(15);
  });

  it('a Driftmaw bites when stepped on in the cold, and only steams awake at the ring', () => {
    const sim = lab(3, 6400);
    const st = rs(sim);
    const h = sim.hero;
    st.maws.length = 0;
    // one far out in the cold, where Wick walks onto it
    const cx = st.wain.x + 420;
    st.maws.push({ id: sim.id(), x: cx, y: st.wain.y, wake: 0, bite: 0 });
    const seen: Seen = { events: [], hazards: [] };
    run(sim, 0.3, pin(sim, cx + 20, st.wain.y), seen);
    const bite = seen.hazards.find((z) => z.kind === HZ.bite)!;
    expect(bite.warn).toBe(MAW.biteWarn);
    expect(bite.warn).toBeGreaterThanOrEqual(0.6);
    expect(mev(seen.events, 'mawBite').length).toBe(1);
    run(sim, 1, pin(sim, cx + 20, st.wain.y));
    expect(sim.enemies.some((e) => e.kind === 'maw')).toBe(true);
    // one inside the ring: it steams and wakes groggy, no bite
    for (const e of sim.enemies) e.dead = true;
    st.maws.length = 0;
    st.maws.push({ id: sim.id(), x: st.wain.x + 70, y: st.wain.y, wake: 0, bite: 0 });
    h.x = st.wain.x - 60;
    h.y = st.wain.y;
    const calm: Seen = { events: [], hazards: [] };
    run(sim, MAW.wake + 0.2, pin(sim, st.wain.x - 60, st.wain.y), calm);
    expect(mev(calm.events, 'mawSteam').length).toBe(1);
    expect(mev(calm.events, 'mawWake').length).toBe(1);
    expect(calm.hazards.some((z) => z.kind === HZ.bite)).toBe(false);
    const woke = sim.enemies.find((e) => e.kind === 'maw' && !e.dead)!;
    expect(woke.state).toBe(2);
  });

  it('a Hushflake shields the Rime it is threaded to until warmth cuts the thread', () => {
    const sim = lab();
    const st = rs(sim);
    const fx = st.wain.x + 520;
    const flake = tough(sim.spawnEnemy('flake', fx, st.wain.y));
    flake.speed = 0;
    const ally = tough(sim.spawnEnemy('rimeling', fx + 60, st.wain.y));
    ally.speed = 0;
    const hold = (): Input => {
      ally.x = fx + 60;
      ally.y = st.wain.y;
      flake.x = fx;
      flake.y = st.wain.y;
      return STILL;
    };
    run(sim, FLAKE.every + 0.2, hold);
    expect(st.threads.length).toBe(1);
    expect(st.shielded.has(ally.id)).toBe(true);
    const hp0 = ally.hp;
    sim.damage(ally, 100, 'storm');
    expect(hp0 - ally.hp).toBeCloseTo(100 * FLAKE.shield, 3);
    // a Coalpot's warmth at the ally's feet cuts it
    st.pots.push({ id: sim.id(), x: fx + 60, y: st.wain.y, r: 50, t: 0, dur: 99, tick: 99 });
    run(sim, FLAKE.every + 0.2, hold);
    expect(st.shielded.has(ally.id)).toBe(false);
    const hp1 = ally.hp;
    sim.damage(ally, 100, 'storm');
    expect(hp1 - ally.hp).toBeCloseTo(100, 3);
  });

  it('a Hailcaller hails the way home when Wick is out in the cold', () => {
    const sim = lab();
    const st = rs(sim);
    park(sim);
    const h = sim.hero;
    h.maxHp = h.hp = 1000;
    h.x = st.wain.x + st.wain.ring + 140;
    h.y = st.wain.y;
    const e = tough(sim.spawnEnemy('caller', h.x + 330, h.y));
    e.t = 0.05;
    const seen: Seen = { events: [], hazards: [] };
    run(sim, 0.3, STILL, seen);
    const hail = seen.hazards.find((z) => z.kind === HZ.hail)!;
    expect(hail).toBeTruthy();
    // inside the ring, on the line between the fire and Wick, and not on the wain itself
    const fromWain = Math.hypot(hail.x - st.wain.x, hail.y - st.wain.y);
    expect(fromWain).toBeLessThan(st.wain.ring);
    expect(fromWain).toBeGreaterThan(60);
    expect(hail.x).toBeGreaterThan(st.wain.x);
    expect(Math.abs(hail.y - st.wain.y)).toBeLessThan(5);
    expect(Math.hypot(hail.x - h.x, hail.y - h.y)).toBeGreaterThan(hail.r);
  });

  it('a Galewing comes in over the fire, marks its lane, and its wake throws Wick out of the warmth', () => {
    const sim = lab();
    const st = rs(sim);
    park(sim);
    const h = sim.hero;
    sim.hero.maxHp = sim.hero.hp = 1000;
    h.x = st.wain.x + 70;
    h.y = st.wain.y;
    // spawned on the cold side: it has to fly round to the fire side before it may dive
    const e = tough(sim.spawnEnemy('wing', h.x + 200, h.y));
    e.t = 0.05;
    const seen: Seen = { events: [], hazards: [] };
    const hx = h.x;
    const hy = h.y;
    run(sim, 1.2, STILL, seen);
    expect(seen.hazards.find((z) => z.kind === HZ.swoop)).toBeUndefined();
    run(sim, 3.2, STILL, seen);
    const lane = seen.hazards.find((z) => z.kind === HZ.swoop)!;
    expect(lane).toBeTruthy();
    // the lane runs from the fire side outward through Wick
    const out = (lane.x2! - lane.x) * (hx - st.wain.x) + (lane.y2! - lane.y) * (hy - st.wain.y);
    expect(out).toBeGreaterThan(0);
    expect(Math.hypot(lane.x - st.wain.x, lane.y - st.wain.y)).toBeLessThan(Math.hypot(lane.x - hx, lane.y - hy) + 80);
    expect(lane.shape).toBe('line');
    expect(lane.dmg).toBe(0);
    expect(lane.warn).toBeGreaterThanOrEqual(0.9);
    run(sim, 2, STILL, seen);
    expect(mev(seen.events, 'wingDive').length).toBe(1);
    expect(mev(seen.events, 'wingHit').length).toBe(1);
    expect(sim.stats.takenBy.wing).toBeGreaterThan(0);
    expect(Math.hypot(h.x - hx, h.y - hy)).toBeGreaterThan(30);
    expect(Math.hypot(h.x - st.wain.x, h.y - st.wain.y)).toBeGreaterThan(Math.hypot(hx - st.wain.x, hy - st.wain.y) + 30);
    expect(st.pushX).toBeDefined();
  });
});

describe('the elites', () => {
  it('the Quencher drinks Heat while it inhales, breathes a marked line, and chokes on enough damage', () => {
    const sim = lab();
    const st = rs(sim);
    const h = sim.hero;
    const q = sim.spawnEnemy('quencher', h.x + 200, h.y);
    expect(q.elite).toBe(true);
    q.t = 0.05;
    const heat0 = st.wain.heat;
    const seen: Seen = { events: [], hazards: [] };
    run(sim, QUENCH.inhale * 0.8, pin(sim, h.x, h.y), seen);
    expect(mev(seen.events, 'inhale').length).toBe(1);
    expect(heat0 - st.wain.heat).toBeGreaterThan(QUENCH.drain * QUENCH.inhale * 0.6);
    run(sim, QUENCH.inhale * 0.2 + 0.2, pin(sim, h.x, h.y), seen);
    const breath = seen.hazards.find((z) => z.kind === HZ.breath)!;
    expect(breath.shape).toBe('line');
    expect(breath.warn).toBeGreaterThanOrEqual(1);
    // next inhale: hurt it enough and it staggers, open to more damage, and never breathes
    run(sim, QUENCH.warn + 0.5 + QUENCH.rest + 0.3, pin(sim, h.x, h.y), seen);
    expect(q.state).toBe(1);
    sim.damage(q, QUENCH.stagger + 5, 'storm');
    const evs = run(sim, 0.1, pin(sim, h.x, h.y));
    expect(mev(evs, 'stagger').length).toBe(1);
    expect(q.armor).toBe(QUENCH.staggerMul);
    const hp0 = q.hp;
    sim.damage(q, 100, 'storm');
    expect(hp0 - q.hp).toBeCloseTo(100 * QUENCH.staggerMul, 3);
    run(sim, QUENCH.staggerT + 0.2, pin(sim, h.x, h.y));
    expect(q.armor).toBe(1);
  });

  it('a breath that covers the wain chokes the ring for a while', () => {
    const sim = lab();
    const st = rs(sim);
    const w = st.wain;
    const q = sim.spawnEnemy('quencher', w.x + 220, w.y);
    q.t = 0.05;
    const ring0 = w.ring;
    // Wick stands on the far side of the wain, so the breath crosses it
    const evs = run(sim, QUENCH.inhale + QUENCH.warn + 0.4, pin(sim, w.x - 60, w.y));
    expect(mev(evs, 'choke').length).toBe(1);
    run(sim, 0.2, pin(sim, w.x - 60, w.y));
    expect(w.ring).toBeLessThan(ring0 * 0.75);
    run(sim, QUENCH.ringT + 0.5, pin(sim, w.x - 300, w.y + 300));
    expect(st.chokeT).toBeLessThanOrEqual(0);
  });

  it('the Whitestag marks three charges in a row and leaves pillars that warmth melts', () => {
    const sim = lab();
    const st = rs(sim);
    const h = sim.hero;
    sim.hero.maxHp = sim.hero.hp = 1e6;
    const s = sim.spawnEnemy('stag', h.x + 300, h.y - 200);
    expect(s.elite).toBe(true);
    s.t = 0.05;
    const seen: Seen = { events: [], hazards: [] };
    run(sim, STAG.charges * (STAG.warn + STAG.dash) + 0.6, STILL, seen);
    expect(mev(seen.events, 'stagMark').length).toBe(STAG.charges);
    expect(mev(seen.events, 'stagCharge').length).toBe(STAG.charges);
    const marks = seen.hazards.filter((z) => z.kind === HZ.charge);
    expect(marks.length).toBe(STAG.charges);
    for (const z of marks) expect(z.warn).toBeGreaterThanOrEqual(0.7);
    expect(st.blocks.filter((b) => b.kind === 'pillar').length).toBeGreaterThan(6);
    expect(s.state).toBe(3);
    // pillars inside the ring are gone in about a second; those in the cold stand for their eight
    for (const e of sim.enemies) e.dead = true;
    st.blocks.length = 0;
    park(sim);
    addBlock(sim, st, st.wain.x + 80, st.wain.y + 60, STAG.pillarR, STAG.pillarT, 'pillar');
    addBlock(sim, st, st.wain.x + 600, st.wain.y, STAG.pillarR, STAG.pillarT, 'pillar');
    run(sim, STAG.melt + 0.2, pin(sim, st.wain.x - 60, st.wain.y));
    expect(st.blocks.length).toBe(1);
    expect(st.blocks[0].x).toBe(st.wain.x + 600);
  });

  it('a pillar is a wall for Wick', () => {
    const sim = lab();
    const st = rs(sim);
    const h = sim.hero;
    const bx = st.wain.x + 400;
    addBlock(sim, st, bx, st.wain.y, STAG.pillarR, 99, 'pillar');
    h.x = bx - 70;
    h.y = st.wain.y;
    run(sim, 1.2, { mx: 1, my: 0 });
    expect(Math.hypot(h.x - bx, h.y - st.wain.y)).toBeGreaterThanOrEqual(STAG.pillarR + 8);
    expect(h.x).toBeLessThan(bx + 40);
  });

  it('elites leave a pile of coal and a heart, and have their own health whatever the clock says', () => {
    const sim = lab();
    const h = sim.hero;
    sim.time = 600;
    const q = sim.spawnEnemy('quencher', h.x + 500, h.y, 1);
    expect(q.maxHp).toBe(RIME_ENEMIES.quencher.hp);
    const g0 = sim.gems.length;
    sim.damage(q, 1e9, 'storm');
    run(sim, 0.1);
    const dropped = sim.gems.slice(g0);
    expect(dropped.filter((g) => g.kind === 3).length).toBe(3);
    expect(dropped.filter((g) => g.kind === 1).length).toBe(1);
  });
});

// ----------------------------------------------------------- terrain / events

describe('wind, whiteout and avalanche', () => {
  it('a wind lane shows itself, then pushes Wick across the road; Hobnail Boots hold better', () => {
    const push = (boots: number) => {
      const sim = lab();
      const st = rs(sim);
      const h = sim.hero;
      if (boots) {
        sim.hero.passives.hobnail = boots;
        sim.recomputeMods();
      }
      h.x = st.wain.x + 60;
      h.y = st.wain.y + 40;
      addWind(sim, st, h.y, 1);
      const x0 = h.x;
      const warn = run(sim, WIND.warn - 0.1);
      expect(mev(warn, 'windWarn').length + mev(warn, 'windBlow').length).toBeLessThanOrEqual(1);
      expect(Math.abs(h.x - x0)).toBeLessThan(1);
      const evs = run(sim, WIND.blow + 0.3);
      expect(mev(evs, 'windBlow').length).toBe(1);
      expect(st.winds.length).toBe(0);
      return h.x - x0;
    };
    const bare = push(0);
    expect(bare).toBeGreaterThan(WIND.push * WIND.blow * 0.5);
    expect(push(3)).toBeLessThan(bare * 0.75);
  });

  it('wind comes by itself on the Howling Shelf and nowhere below it', () => {
    const low = lab(3, 3000);
    expect(mev(run(low, 12), 'windWarn').length).toBe(0);
    const shelf = lab(3, WIND.from + 100);
    expect(mev(run(shelf, 12), 'windWarn').length).toBeGreaterThanOrEqual(1);
  });

  it('a Whiteout warns, shrinks the ring, deepens the cold and passes', () => {
    const sim = park(lab());
    const st = rs(sim);
    const w = st.wain;
    run(sim, 0.2);
    const ring0 = w.ring;
    startWhiteout(sim, st);
    const E = EVENTS.whiteout;
    run(sim, E.warn - 0.2);
    expect(st.white).toBe(0);
    expect(Math.abs(w.ring - ring0)).toBeLessThan(5);
    const evs = run(sim, 0.5);
    expect(mev(evs, 'whiteout').length).toBe(1);
    expect(st.white).toBeGreaterThan(0);
    // Heat does not burn while the wain stands (Wick is out of the ring), so the ring only changes by the storm
    const out = pin(sim, w.x + 500, w.y);
    st.rime = 0;
    run(sim, 1, out);
    const gainStorm = st.rime;
    expect(w.ring).toBeLessThan(ring0 * (E.ring + 0.05));
    run(sim, E.dur + 0.5, pin(sim, w.x + 40, w.y + 40));
    expect(st.white).toBe(0);
    st.rime = 0;
    run(sim, 1, out);
    expect(gainStorm).toBeGreaterThan(st.rime * 1.3);
    expect(w.ring).toBeGreaterThan(ring0 * 0.8);
  });

  it('an Avalanche rumbles, then marks four lanes one after another; it buries the Rime as well', () => {
    const sim = lab(3, 5000);
    const st = rs(sim);
    const h = sim.hero;
    const A = EVENTS.avalanche;
    startAvalanche(sim, st);
    const seen: Seen = { events: [], hazards: [] };
    run(sim, A.rumble - 0.2, pin(sim, h.x, h.y), seen);
    expect(seen.hazards.length).toBe(0);
    run(sim, A.lanes * A.gap + 0.3, pin(sim, h.x, h.y), seen);
    const lanes = seen.hazards.filter((z) => z.kind === HZ.avalanche);
    expect(lanes.length).toBe(A.lanes);
    expect(new Set(lanes.map((z) => Math.round(z.x))).size).toBe(A.lanes);
    for (const z of lanes) {
      expect(z.warn).toBeGreaterThanOrEqual(2);
      expect(z.dmg).toBe(A.dmg);
      expect(z.hurtsEnemies).toBe(A.foes);
    }
    // five slots across the pass and four lanes: there is always a clear one
    const slot = (ROAD.corridor * 2) / 5;
    expect(A.half * 2).toBeLessThan(slot + 1);
    const last = lanes[lanes.length - 1];
    const foe = sim.spawnEnemy('rimeling', last.x, h.y - 100);
    foe.speed = 0;
    run(sim, A.warn + 0.4, () => {
      foe.x = last.x;
      foe.y = h.y - 100;
      return pin(sim, h.x, h.y)();
    });
    expect(foe.dead || foe.hp <= 0).toBe(true);
    run(sim, 1.5, pin(sim, h.x, h.y));
    expect(st.avalT).toBeLessThan(0);
  });
});

// --------------------------------------------------------------- gatekeepers

/** Brings the wain to a gate and lets the fight begin. */
it('an elite still alive when the wain comes up to a gate breaks off: the two are never fought at once', () => {
  for (const [kind, gateAt, bossKind] of [['quencher', TARN.at, 'tarnmother'], ['stag', CAIRN.at, 'auldcairn']] as const) {
    const sim = lab(3, gateAt - 260);
    const st = rs(sim);
    const stay = (s: Sim) => walkTo(rs(s).wain.x + 30, rs(s).wain.y + 40)(s);
    const e = tough(sim.spawnEnemy(kind, st.wain.x + 260, st.wain.y, 1));
    e.t = 1e6; // it only has to be alive for this
    const gems = sim.gems.length;
    const kills = sim.stats.eliteKills;
    const evs = run(sim, 8, stay);
    // gone 170 short of the gate, without its reward, and the gatekeeper has not woken yet
    expect(st.wain.u).toBeGreaterThan(gateAt - 170);
    expect(st.wain.u).toBeLessThan(gateAt);
    expect(sim.enemies.some((o) => o.kind === kind && !o.dead)).toBe(false);
    expect(mev(evs, 'eliteFlee').length).toBe(1);
    expect(evs.filter((v) => v.t === 'announce' && v.text.includes('slinks away')).length).toBe(1);
    expect(sim.gems.length).toBe(gems);
    expect(sim.stats.eliteKills).toBe(kills);
    expect(sim.boss).toBeNull();
    run(sim, 14, stay);
    expect(sim.boss?.kind).toBe(bossKind);
    expect(sim.enemies.filter((o) => (o.elite || o.boss) && !o.dead).length).toBe(1);
  }
  // with the elite already dead nothing is announced
  const sim = lab(3, TARN.at - 260);
  const evs = run(sim, 20, (s) => walkTo(rs(s).wain.x + 30, rs(s).wain.y + 40)(s));
  expect(sim.boss?.kind).toBe('tarnmother');
  expect(evs.some((v) => v.t === 'announce' && v.text.includes('slinks away'))).toBe(false);
});

function atGate(u: number, kind: string): { sim: Sim; boss: Enemy } {
  const sim = lab(3, u - 4);
  run(sim, 1.2, (s) => walkTo(rs(s).wain.x + 30, rs(s).wain.y + 40)(s));
  const boss = sim.boss!;
  expect(boss?.kind).toBe(kind);
  return { sim, boss };
}
const skipIntro = (sim: Sim, boss: Enemy) => {
  const b = brainOf(sim, boss)!;
  let guard = 0;
  while (b.mode === 'intro' && guard++ < 600) run(sim, 0.05);
  return b;
};
/** Runs until the brain has started and finished the attack it was told to make. */
function play(sim: Sim, boss: Enemy, id: string, input: Input | ((sim: Sim) => Input) = STILL, max = 14): Seen {
  const b = brainOf(sim, boss)!;
  const seen: Seen = { events: [], hazards: [] };
  // whatever it is in the middle of comes to an end first
  let guard = 0;
  while (b.mode === 'attack' && guard++ < 500) run(sim, 0.05, input);
  b.force(id);
  let began = false;
  for (let i = 0; i < max * 20; i++) {
    run(sim, 0.05, input, seen);
    if (b.current?.id === id) began = true;
    else if (began) break;
  }
  expect(began, `attack ${id} began`).toBe(true);
  return seen;
}

describe('the Tarnmother', () => {
  it('holds the wain at the lake, is introduced by name and has her own bar', () => {
    const { sim, boss } = atGate(TARN.at, 'tarnmother');
    const st = rs(sim);
    expect(st.fight).toBe('tarn');
    expect(boss.maxHp).toBe(RIME_ENEMIES.tarnmother.hp);
    expect(RIMEPASS_UI.bossBar!('tarnmother')!.name).toBe('Tarnmother');
    expect(boss.armor).toBe(0);
    skipIntro(sim, boss);
    const u0 = st.wain.u;
    run(sim, 3, (s) => walkTo(rs(s).wain.x + 30, rs(s).wain.y + 40)(s));
    expect(st.wain.u).toBeLessThanOrEqual(TARN.at + 0.5);
    expect(st.wain.u).toBeCloseTo(u0, 0);
  });

  it('breach: a crack with a second of warning, then she is up and can be hurt in full; the ice she broke is a hole', () => {
    const { sim, boss } = atGate(TARN.at, 'tarnmother');
    const st = rs(sim);
    sim.hero.maxHp = sim.hero.hp = 1e6;
    skipIntro(sim, boss);
    // Wick waits out on the lake
    const lx = roadX(TARN.at + TARN.ahead);
    const ly = -(TARN.at + TARN.ahead) + 150;
    run(sim, 2.5, walkTo(lx, ly));
    const seen = play(sim, boss, 'breach', walkTo(lx, ly));
    const crack = seen.hazards.find((z) => z.kind === HZ.breach)!;
    expect(crack.warn).toBeGreaterThanOrEqual(1);
    expect(mev(seen.events, 'tarnCrack').length).toBe(1);
    expect(mev(seen.events, 'tarnBreach').length).toBe(1);
    expect(mev(seen.events, 'tarnFan').length).toBe(1);
    expect(mev(seen.events, 'tarnTail').length).toBe(1);
    expect(mev(seen.events, 'tarnDive').length).toBe(1);
    expect(seen.hazards.some((z) => z.kind === HZ.sweep && z.shape === 'ring' && z.warn >= 1)).toBe(true);
    expect(mev(seen.events, 'hole').length).toBe(1);
    expect(st.holes.length).toBeGreaterThanOrEqual(1);
    // she never comes up under the wain
    const b = mev(seen.events, 'tarnBreach')[0];
    expect(Math.hypot(b.x - st.wain.x, b.y - st.wain.y)).toBeGreaterThanOrEqual(125);
  });

  it('is armoured under the ice and open on top of it; open water chills and slows', () => {
    const { sim, boss } = atGate(TARN.at, 'tarnmother');
    const st = rs(sim);
    const b = skipIntro(sim, boss);
    tough(boss);
    run(sim, 0.3);
    const hp0 = boss.hp;
    sim.damage(boss, 100, 'storm');
    expect(hp0 - boss.hp).toBeCloseTo(100 * TARN.under, 3);
    b.force('breach');
    let guard = 0;
    while (boss.armor < 1 && guard++ < 400) run(sim, 0.05);
    expect(boss.armor).toBe(1);
    const hp1 = boss.hp;
    sim.damage(boss, 100, 'storm');
    expect(hp1 - boss.hp).toBeCloseTo(100, 3);
    // a hole
    const hole = st.holes[0];
    expect(hole).toBeDefined();
    st.rime = 0;
    const far = { x: hole.x, y: hole.y };
    run(sim, 0.5, pin(sim, far.x, far.y));
    expect(st.rime).toBeGreaterThanOrEqual(TARN.holeRime * 0.4);
  });

  it('floes: three slabs cross the lake on marked lines, one after another', () => {
    const { sim, boss } = atGate(TARN.at, 'tarnmother');
    skipIntro(sim, boss);
    const seen = play(sim, boss, 'floes');
    const lines = seen.hazards.filter((z) => z.kind === HZ.floe);
    expect(lines.length).toBe(TARN.floes);
    const warns = lines.map((z) => z.warn).sort((a, b) => a - b);
    expect(warns[0]).toBeGreaterThanOrEqual(0.9);
    expect(warns[2]).toBeGreaterThan(warns[0]);
  });

  it('undertow comes at 60% and at 30%, drags Wick toward the middle and opens holes in a spiral', () => {
    const { sim, boss } = atGate(TARN.at, 'tarnmother');
    const st = rs(sim);
    const h = sim.hero;
    sim.hero.maxHp = sim.hero.hp = 1e6;
    const b = skipIntro(sim, boss);
    run(sim, 2, walkTo(roadX(TARN.at + TARN.ahead) + 40, -(TARN.at + TARN.ahead) + 330));
    boss.hp = boss.maxHp * 0.59;
    const seen: Seen = { events: [], hazards: [] };
    let guard = 0;
    while (b.current?.id !== 'undertow' && guard++ < 400) run(sim, 0.05, STILL, seen);
    expect(b.current?.id).toBe('undertow');
    const cx = roadX(TARN.at + TARN.ahead);
    const cy = -(TARN.at + TARN.ahead);
    const d0 = Math.hypot(h.x - cx, h.y - cy);
    run(sim, TARN.undertow + 0.2, STILL, seen);
    expect(mev(seen.events, 'undertow').length).toBe(1);
    expect(Math.hypot(h.x - cx, h.y - cy)).toBeLessThan(d0 - 60);
    expect(seen.hazards.filter((z) => z.kind === HZ.breach).length).toBeGreaterThanOrEqual(TARN.spiral);
    // once per mark
    boss.hp = boss.maxHp * 0.29;
    run(sim, 14, STILL, seen);
    expect(mev(seen.events, 'undertow').length).toBe(2);
    boss.hp = boss.maxHp * 0.1;
    run(sim, 10, STILL, seen);
    expect(mev(seen.events, 'undertow').length).toBe(2);
    expect(st.fight).toBe('tarn');
  });

  it('is never out of reach for long: she is up for more than a third of a long fight', () => {
    const { sim, boss } = atGate(TARN.at, 'tarnmother');
    sim.hero.maxHp = sim.hero.hp = 1e9;
    skipIntro(sim, boss);
    tough(boss);
    let up = 0;
    let under = 0;
    let longest = 0;
    for (let i = 0; i < 60 * 60; i++) {
      run(sim, DT);
      if (boss.armor >= 1) {
        up++;
        under = 0;
      } else longest = Math.max(longest, ++under);
    }
    expect(up / 3600).toBeGreaterThan(0.33);
    expect(longest / 60).toBeLessThan(9);
    expect(boss.armor).toBeGreaterThan(0);
  });

  it('falls: the road opens after a gift, with coal, a heart and ten more health', () => {
    const { sim, boss } = atGate(TARN.at, 'tarnmother');
    const st = rs(sim);
    sim.hero.maxHp = sim.hero.hp = 200;
    skipIntro(sim, boss);
    const g0 = sim.gems.length;
    sim.damage(boss, 1e9, 'storm');
    const evs = run(sim, 0.2);
    expect(mev(evs, 'tarnDown').length).toBe(1);
    expect(st.fight).toBe('');
    expect(sim.boss).toBeNull();
    expect(sim.stats.midBosses).toBe(1);
    expect(sim.hero.maxHp).toBe(200 + TARN.maxHp);
    const dropped = sim.gems.slice(g0);
    expect(dropped.filter((g) => g.kind === 3).length).toBe(3);
    expect(dropped.filter((g) => g.kind === 1).length).toBe(1);
    // the gift is offered through the card flow a breath later
    for (let i = 0; i < 60 * 5 && sim.phase === 'playing'; i++) sim.step(DT, STILL);
    expect(sim.phase).toBe('levelup');
    expect(sim.cards.length).toBe(3);
    for (const c of sim.cards) expect(c.id.startsWith('gift_')).toBe(true);
    sim.chooseCard(0);
    expect(st.gifts.length).toBe(1);
    const u0 = st.wain.u;
    run(sim, 3, (s) => walkTo(rs(s).wain.x + 30, rs(s).wain.y + 40)(s));
    expect(st.wain.u).toBeGreaterThan(u0 + 20);
    expect(sim.summary().extra.fights).toBe(1);
  });
});

describe('Auld Cairn', () => {
  it('takes half damage in the cold and all of it in warmth', () => {
    const { sim, boss } = atGate(CAIRN.at, 'auldcairn');
    const st = rs(sim);
    skipIntro(sim, boss);
    tough(boss);
    boss.speed = 0;
    boss.x = st.wain.x + 600;
    run(sim, 0.2);
    expect(warmAt(st, boss.x, boss.y)).toBe(false);
    expect(boss.armor).toBe(CAIRN.cold);
    const hp0 = boss.hp;
    sim.damage(boss, 100, 'storm');
    expect(hp0 - boss.hp).toBeCloseTo(100 * CAIRN.cold, 3);
    boss.x = st.wain.x + 70;
    boss.y = st.wain.y;
    run(sim, 0.2);
    expect(boss.armor).toBe(1);
  });

  it('boulders: three marked circles, each leaving a boulder that blocks Wick for a while', () => {
    const { sim, boss } = atGate(CAIRN.at, 'auldcairn');
    const st = rs(sim);
    sim.hero.maxHp = sim.hero.hp = 1e6;
    skipIntro(sim, boss);
    const seen = play(sim, boss, 'boulders', { mx: -1, my: 0.2 });
    const marks = seen.hazards.filter((z) => z.kind === HZ.boulder);
    expect(marks.length).toBe(CAIRN.boulders);
    for (const z of marks) expect(z.warn).toBeGreaterThanOrEqual(0.9);
    run(sim, 1.5, { mx: -1, my: 0.2 }, seen);
    expect(mev(seen.events, 'block').length).toBeGreaterThanOrEqual(2);
    expect(st.blocks.filter((b) => b.kind === 'boulder').length).toBeGreaterThanOrEqual(2);
    for (const b of st.blocks) expect(Math.hypot(b.x - st.wain.x, b.y - st.wain.y)).toBeGreaterThan(WAIN.r);
    run(sim, CAIRN.blockT + 1);
    expect(st.blocks.filter((b) => b.kind === 'boulder' && b.t > CAIRN.blockT).length).toBe(0);
  });

  it('stomp bands: three bands with rising warnings, so there are gaps to step through', () => {
    const { sim, boss } = atGate(CAIRN.at, 'auldcairn');
    sim.hero.maxHp = sim.hero.hp = 1e6;
    skipIntro(sim, boss);
    const seen = play(sim, boss, 'bands');
    const rings = seen.hazards.filter((z) => z.kind === HZ.stomp && z.shape === 'ring');
    expect(rings.length).toBe(CAIRN.bands.length);
    const warns = rings.map((z) => z.warn);
    expect(warns[0]).toBeGreaterThanOrEqual(0.9);
    expect(warns[1]).toBeGreaterThan(warns[0] + 0.3);
    expect(warns[2]).toBeGreaterThan(warns[1] + 0.3);
    // neighbouring bands do not touch
    expect(CAIRN.bands[1] - CAIRN.bands[0]).toBeGreaterThan(CAIRN.bandW);
  });

  it('roll: a marked line, two rebounds, then it lies scattered and takes double; one roll hurts once', () => {
    const { sim, boss } = atGate(CAIRN.at, 'auldcairn');
    const h = sim.hero;
    sim.hero.maxHp = sim.hero.hp = 1e6;
    skipIntro(sim, boss);
    tough(boss);
    // Wick stays in its way on purpose: he does not move at all
    const seen = play(sim, boss, 'roll', STILL, 20);
    expect(mev(seen.events, 'cairnRollMark').length).toBe(1 + CAIRN.rebounds);
    expect(mev(seen.events, 'cairnRoll').length).toBe(1 + CAIRN.rebounds);
    expect(mev(seen.events, 'cairnScatter').length).toBe(1);
    expect(sim.stats.takenBy.auldcairn ?? 0).toBeLessThanOrEqual(CAIRN.rollDmg);
    expect(h.hp).toBeGreaterThan(0);
    // the brain is past the attack only when the scatter is over; check the multiplier while it lies open
    const again = atGate(CAIRN.at, 'auldcairn');
    const b2 = skipIntro(again.sim, again.boss);
    tough(again.boss);
    again.sim.hero.maxHp = again.sim.hero.hp = 1e6;
    b2.force('roll');
    let open = false;
    for (let i = 0; i < 400 && !open; i++) {
      const evs = run(again.sim, 0.05);
      if (mev(evs, 'cairnScatter').length) open = true;
    }
    expect(open).toBe(true);
    run(again.sim, 0.1);
    expect(again.boss.armor).toBe(CAIRN.scatterMul);
  });

  it('steals the fire at 70% and 35%: the ring is at its feet for twelve seconds, and there it takes full damage', () => {
    const { sim, boss } = atGate(CAIRN.at, 'auldcairn');
    const st = rs(sim);
    sim.hero.maxHp = sim.hero.hp = 1e6;
    const b = skipIntro(sim, boss);
    tough(boss, 1e6);
    boss.hp = boss.maxHp * 0.69;
    const seen: Seen = { events: [], hazards: [] };
    let guard = 0;
    while (st.stealT <= 0 && guard++ < 500) run(sim, 0.05, STILL, seen);
    expect(mev(seen.events, 'cairnSteal').length).toBe(1);
    expect(st.stealT).toBeGreaterThan(CAIRN.steal - 3);
    run(sim, 0.3);
    expect(Math.hypot(st.ringX - boss.x, st.ringY - boss.y)).toBeLessThan(2);
    expect(warmAt(st, boss.x, boss.y)).toBe(true);
    expect(warmAt(st, st.wain.x + 5, st.wain.y) && Math.hypot(st.wain.x - boss.x, st.wain.y - boss.y) > st.wain.ring + 10).toBe(false);
    expect(boss.armor).toBeGreaterThanOrEqual(1);
    const back = run(sim, CAIRN.steal + 1);
    expect(mev(back, 'fireBack').length).toBe(1);
    run(sim, 0.2);
    expect(st.ringX).toBe(st.wain.x);
    expect(b.s).toBeDefined();
  });

  it('falls to rubble: the second gift, and the road to the summit', () => {
    const { sim, boss } = atGate(CAIRN.at, 'auldcairn');
    const st = rs(sim);
    skipIntro(sim, boss);
    sim.damage(boss, 1e9, 'storm');
    const evs = run(sim, 0.2);
    expect(mev(evs, 'cairnDown').length).toBe(1);
    expect(sim.stats.midBosses).toBe(1);
    expect(sim.stats.extra.cairn).toBe(1);
    expect(st.fight).toBe('');
    for (let i = 0; i < 60 * 5 && sim.phase === 'playing'; i++) sim.step(DT, STILL);
    expect(sim.phase).toBe('levelup');
    sim.chooseCard(1);
    const u0 = st.wain.u;
    run(sim, 3, (s) => walkTo(rs(s).wain.x + 30, rs(s).wain.y + 40)(s));
    expect(st.wain.u).toBeGreaterThan(u0 + 20);
  });

  it('is a different fight from the Tarnmother: no attack id, no hazard kind in common', () => {
    const ids = (kind: string) => {
      const sim = lab(3, 100);
      const e = spawnBoss(sim, kind);
      return (brainOf(sim, e) as unknown as { spec: BossSpec<unknown> }).spec.attacks.map((a) => a.id);
    };
    const t = ids('tarnmother');
    const c = ids('auldcairn');
    const v = ids('vhaldrim');
    expect(t.length).toBeGreaterThanOrEqual(3);
    expect(c.length).toBeGreaterThanOrEqual(4);
    expect(v.length).toBeGreaterThanOrEqual(8);
    for (const id of t) expect(c).not.toContain(id);
    for (const id of v) expect([...t, ...c]).not.toContain(id);
  });
});

// ------------------------------------------------------------ the Winter Coil

function summit(): { sim: Sim; boss: Enemy; brain: BossBrain<any> } {
  const sim = lab(3, ROAD.total - 3);
  run(sim, 1.0, (s) => walkTo(rs(s).wain.x + 30, rs(s).wain.y + 40)(s));
  const boss = sim.boss!;
  expect(boss?.kind).toBe('vhaldrim');
  sim.hero.maxHp = sim.hero.hp = 1e7;
  return { sim, boss, brain: brainOf(sim, boss)! };
}
const centre = () => ({ x: roadX(ROAD.total), y: -(ROAD.total + COIL.ahead) });

describe('Vhaldrim, the Winter Coil', () => {
  it('uncoils around the dead hearth: an entrance, a name, its own bar and music, and a body of fifteen lengths', () => {
    const { sim, boss, brain } = summit();
    const st = rs(sim);
    expect(st.fight).toBe('coil');
    expect(boss.maxHp).toBe(RIME_ENEMIES.vhaldrim.hp);
    expect(brain.mode).toBe('intro');
    expect(boss.armor).toBe(0);
    const segs = sim.enemies.filter((e) => e.kind === 'coilseg');
    expect(segs.length).toBe(COIL.segs);
    for (const g of segs) expect(g.owner).toBe(boss.id);
    expect(RIMEPASS_UI.bossBar!('vhaldrim')!.name).toContain('Vhaldrim');
    expect(RIMEPASS_UI.bossBar!('vhaldrim')!.ticks).toEqual([0.66, 0.33]);
    run(sim, COIL.intro + 0.3);
    expect(brain.mode).not.toBe('intro');
    expect(boss.armor).toBe(1);
    // nothing else arrives during this fight
    (sim.rt.pacer as Journey).spawning = true;
    run(sim, 6);
    expect(sim.enemies.filter((e) => !e.dead && e.kind !== 'coilseg' && e.kind !== 'vhaldrim' && e.kind !== 'coilegg').length).toBe(0);
  });

  it('its body is a wall that takes a third of the damage, and passes it on to the head', () => {
    const { sim, boss } = summit();
    run(sim, COIL.intro + 0.5);
    const seg = sim.enemies.find((e) => e.kind === 'coilseg')!;
    const hp0 = boss.hp;
    sim.damage(seg, 100, 'storm');
    expect(hp0 - boss.hp).toBeCloseTo(100 * COIL.segMul, 3);
    expect(seg.dead).toBeFalsy();
    const hp1 = boss.hp;
    sim.damage(boss, 100, 'storm');
    expect(hp1 - boss.hp).toBeCloseTo(100, 3);
    // Wick cannot walk through it
    const h = sim.hero;
    h.x = seg.x + 2;
    h.y = seg.y + 1;
    run(sim, 0.1);
    expect(Math.hypot(h.x - seg.x, h.y - seg.y)).toBeGreaterThan(seg.r * 0.6);
  });

  it('phase one: frost breath sweeps a quarter circle after a warning, the tail comes down on a mark, the spines fire in two volleys', () => {
    const { sim, boss } = summit();
    const st = rs(sim);
    run(sim, COIL.intro + 0.5);
    tough(boss);
    const k = st.coil!;
    const breath = play(sim, boss, 'breath');
    expect(mev(breath.events, 'coilBreathWarn').length).toBe(1);
    expect(mev(breath.events, 'coilBreath').length).toBe(1);
    expect(COIL.breathWarn).toBeGreaterThanOrEqual(1);
    expect(k.beam).toBe(0);
    // the tail: only when Wick is near it
    const tail = sim.enemies.filter((e) => e.kind === 'coilseg').sort((a, b) => b.u - a.u)[0];
    const near = (): Input => {
      sim.hero.x = tail.x + 60;
      sim.hero.y = tail.y + 60;
      return STILL;
    };
    const whip = play(sim, boss, 'whip', near);
    const mark = whip.hazards.find((z) => z.kind === HZ.whip)!;
    expect(mark.shape).toBe('circle');
    expect(mark.warn).toBeGreaterThanOrEqual(1);
    const spines = play(sim, boss, 'spines');
    expect(mev(spines.events, 'coilVolley').length).toBe(2);
    expect(COIL.spineWarn).toBeGreaterThanOrEqual(1);
  });

  it('the breath hurts only in front of the beam: behind where it starts is safe', () => {
    const { sim, boss, brain } = summit();
    const st = rs(sim);
    run(sim, COIL.intro + 0.5);
    tough(boss);
    sim.hero.maxHp = sim.hero.hp = 1000;
    const k = st.coil!;
    brain.force('breath');
    let guard = 0;
    while (k.beam === 0 && guard++ < 400) run(sim, 0.05);
    expect(k.beam).toBe(1);
    // step behind the starting line during the warning
    const a = k.beamA - k.beamDir * 0.5;
    const spot = pin(sim, boss.x + Math.cos(a) * 200, boss.y + Math.sin(a) * 200);
    run(sim, COIL.breathWarn + COIL.breathSweep + 0.3, spot);
    expect(sim.stats.takenBy.breath ?? 0).toBe(0);
    expect(k.beam).toBe(0);
  });

  it('sky-braziers: standing beside one lights it for Heat; it is warm ground and it burns the Coil', () => {
    const { sim, boss } = summit();
    const st = rs(sim);
    run(sim, COIL.intro + 0.5);
    tough(boss);
    expect(st.braziers.length).toBe(3);
    const c = centre();
    for (const b of st.braziers) expect(Math.hypot(b.x - c.x, b.y - c.y)).toBeCloseTo(COIL.brazierR, 0);
    const b = st.braziers[0];
    const heat0 = st.wain.heat;
    const evs = run(sim, COIL.brazierLight + 0.2, pin(sim, b.x + 20, b.y + 20));
    expect(mev(evs, 'brazier').length).toBe(1);
    expect(b.lit).toBeGreaterThan(COIL.brazierT - 1);
    expect(heat0 - st.wain.heat).toBeCloseTo(COIL.brazierCost, 0);
    run(sim, 0.1, pin(sim, b.x + 20, b.y + 20));
    expect(warmAt(st, b.x + 60, b.y)).toBe(true);
    // a length of the body lying by the fire burns, and the damage is credited to the braziers
    const seg = sim.enemies.find((e) => e.kind === 'coilseg')!;
    const hp0 = boss.hp;
    const burn = run(sim, 1.5, () => {
      seg.x = b.x + 40;
      seg.y = b.y;
      sim.hero.x = b.x - 60;
      sim.hero.y = b.y + 40;
      return STILL;
    });
    expect(boss.hp).toBeLessThan(hp0);
    expect(sim.stats.damageBy.brazier).toBeGreaterThan(0);
    expect(mev(burn, 'coilBurn').length).toBeGreaterThanOrEqual(1);
    // it burns out by itself
    run(sim, COIL.brazierT + 1, pin(sim, c.x, c.y + 300));
    expect(b.lit).toBe(0);
  });

  it('phase two, the Tightening: the coil draws in, it lunges across the summit, lays eggs and quenches a brazier', () => {
    const { sim, boss, brain } = summit();
    const st = rs(sim);
    run(sim, COIL.intro + 0.5);
    tough(boss, 1e6);
    const c = centre();
    const radius = () => Math.hypot(boss.x - c.x, boss.y - c.y);
    run(sim, 3);
    const r1 = radius();
    expect(r1).toBeGreaterThan(COIL.r1 - 40);
    boss.hp = boss.maxHp * 0.6;
    const seen: Seen = { events: [], hazards: [] };
    run(sim, 8, STILL, seen);
    expect(brain.phase).toBe(2);
    expect(sim.bossPhase).toBe(2);
    expect(seen.events.some((e) => e.t === 'bossPhase' && e.phase === 2)).toBe(true);
    expect(RIMEPASS_UI.phaseBanner!('vhaldrim', 2)![0]).toBe('The Tightening');
    let guard = 0;
    while (brain.mode === 'attack' && guard++ < 300) run(sim, 0.05);
    run(sim, 6);
    // lunge
    const lunge = play(sim, boss, 'lunge');
    const lane = lunge.hazards.find((z) => z.kind === HZ.lunge)!;
    expect(lane.shape).toBe('line');
    expect(lane.warn).toBeGreaterThanOrEqual(1.2);
    expect(mev(lunge.events, 'coilLunge').length).toBe(1);
    // eggs: three, hatching four Rimelings each unless broken
    for (const e of sim.enemies) if (e.kind === 'rimeling' || e.kind === 'coilegg') e.dead = true;
    const eggs = play(sim, boss, 'eggs');
    // it does nothing else while these are watched
    brain.interrupt(30);
    expect(mev(eggs.events, 'coilEgg').length).toBe(COIL.eggs);
    const laid = sim.enemies.filter((e) => e.kind === 'coilegg' && !e.dead);
    expect(laid.length).toBe(COIL.eggs);
    sim.damage(laid[0], 1e6, 'storm');
    run(sim, COIL.eggHatch + 0.5);
    expect(sim.enemies.filter((e) => e.kind === 'rimeling' && !e.dead).length).toBe((COIL.eggs - 1) * COIL.eggBrood);
    // quench: only a lit brazier can be put out, and the slam is marked
    for (const e of sim.enemies) if (e.kind === 'rimeling') e.dead = true;
    brain.interrupt(0.2);
    st.braziers[1].lit = 20;
    const quench = play(sim, boss, 'quench');
    const slam = quench.hazards.find((z) => z.kind === HZ.quench)!;
    expect(slam.warn).toBeGreaterThanOrEqual(1.2);
    expect(Math.hypot(slam.x - st.braziers[1].x, slam.y - st.braziers[1].y)).toBeLessThan(50);
    run(sim, 0.6);
    expect(st.braziers[1].lit).toBe(0);
    expect(mev([...quench.events], 'coilQuench').length).toBe(1);
    // the coil is tighter than in phase one
    let tight = Infinity;
    for (let i = 0; i < 300; i++) {
      run(sim, 0.1);
      tight = Math.min(tight, radius());
    }
    expect(tight).toBeLessThan(r1 - 60);
  });

  it('an egg thaws without hatching when it lies in warmth', () => {
    const { sim, boss } = summit();
    const st = rs(sim);
    run(sim, COIL.intro + 0.5);
    tough(boss, 1e6);
    const egg = sim.spawnEnemy('coilegg', st.wain.x + 60, st.wain.y - 40);
    run(sim, COIL.eggHatch + 0.5, pin(sim, st.wain.x - 50, st.wain.y + 30));
    expect(egg.dead || egg.hp <= 0).toBe(true);
    expect(sim.enemies.filter((e) => e.kind === 'rimeling' && !e.dead).length).toBe(0);
  });

  it('phase three, the Long Frost: Stillwinter comes first, with four seconds to reach warmth; shelter saves, the open kills', () => {
    const outcome = (shelter: boolean) => {
      const { sim, boss, brain } = summit();
      const st = rs(sim);
      run(sim, COIL.intro + 0.5);
      tough(boss, 1e6);
      sim.hero.maxHp = sim.hero.hp = 1000;
      boss.hp = boss.maxHp * 0.65;
      run(sim, 4);
      boss.hp = boss.maxHp * 0.3;
      const seen: Seen = { events: [], hazards: [] };
      let guard = 0;
      while (st.coil!.still <= 0 && guard++ < 600) run(sim, 0.05, STILL, seen);
      expect(brain.phase).toBe(3);
      expect(mev(seen.events, 'stillWarn').length).toBe(1);
      expect(RIMEPASS_UI.phaseBanner!('vhaldrim', 3)![0]).toBe('The Long Frost');
      const c = centre();
      const w = st.wain;
      const spot = shelter ? pin(sim, w.x + 30, w.y + 40) : pin(sim, c.x + 60, c.y + 100);
      st.rime = 0;
      const hp0 = sim.hero.hp;
      run(sim, COIL.stillWarn + 0.5, spot, seen);
      expect(mev(seen.events, 'stillwinter').length).toBe(1);
      return { lost: hp0 - sim.hero.hp, taken: sim.stats.takenBy.stillwinter ?? 0, rime: st.rime, spent: st.coil!.spent, boss, sim };
    };
    const safe = outcome(true);
    expect(safe.taken).toBe(0);
    const open = outcome(false);
    expect(open.taken).toBe(COIL.stillDmg);
    expect(open.rime).toBeGreaterThan(90);
    // afterwards it lies spent and takes double
    expect(safe.spent).toBeGreaterThan(COIL.spent - 1.5);
    const hp0 = safe.boss.hp;
    safe.sim.damage(safe.boss, 100, 'storm');
    expect(hp0 - safe.boss.hp).toBeCloseTo(100 * COIL.spentMul, 3);
    expect(COIL.stillWarn).toBeGreaterThanOrEqual(4);
    expect(COIL.stillDmg).toBeLessThan(100);
  });

  it('phase three: it burrows and erupts under three marks in a row, and the wind comes onto the summit', () => {
    const { sim, boss, brain } = summit();
    const st = rs(sim);
    run(sim, COIL.intro + 0.5);
    tough(boss, 1e6);
    boss.hp = boss.maxHp * 0.65;
    run(sim, 4);
    boss.hp = boss.maxHp * 0.3;
    const all: Seen = { events: [], hazards: [] };
    run(sim, COIL.stillWarn + COIL.spent + 6, (s) => walkTo(rs(s).wain.x + 30, rs(s).wain.y + 40)(s), all);
    expect(brain.phase).toBe(3);
    const burrow = play(sim, boss, 'burrow', (s) => walkTo(rs(s).wain.x + 30, rs(s).wain.y + 40)(s), 20);
    expect(mev(burrow.events, 'coilBurrow').length).toBe(1);
    const marks = burrow.hazards.filter((z) => z.kind === HZ.erupt);
    expect(marks.length).toBe(3);
    for (const z of marks) {
      expect(z.warn).toBeGreaterThanOrEqual(1);
      // never on the wain
      expect(Math.hypot(z.x - st.wain.x, z.y - st.wain.y)).toBeGreaterThan(COIL.eruptR * 0.5);
    }
    expect(mev(burrow.events, 'coilEruptMark').length).toBe(3);
    expect(mev(burrow.events, 'coilErupt').length).toBe(1);
    expect(st.coil!.under).toBe(false);
    const more = run(sim, 14, (s) => walkTo(rs(s).wain.x + 30, rs(s).wain.y + 40)(s));
    expect(mev([...all.events, ...burrow.events, ...more], 'windWarn').length).toBeGreaterThanOrEqual(1);
  });

  it('every damaging mark of the three boss fights gives at least 0.9 s of warning', () => {
    const marks: Hazard[] = [];
    const collect = (sim: Sim, boss: Enemy, ids: string[], pre?: () => void) => {
      run(sim, 4.5);
      tough(boss, 1e6);
      sim.hero.maxHp = sim.hero.hp = 1e7;
      pre?.();
      for (const id of ids) marks.push(...play(sim, boss, id, STILL, 22).hazards);
    };
    const t = atGate(TARN.at, 'tarnmother');
    collect(t.sim, t.boss, ['breach', 'floes', 'undertow']);
    const c = atGate(CAIRN.at, 'auldcairn');
    collect(c.sim, c.boss, ['boulders', 'bands', 'roll']);
    const v = summit();
    collect(v.sim, v.boss, ['whip', 'spines', 'lunge', 'quench', 'burrow'], () => (rs(v.sim).braziers[0].lit = 99));
    const hurting = marks.filter((z) => z.dmg > 0);
    expect(hurting.length).toBeGreaterThan(15);
    for (const z of hurting) expect(z.warn, `kind ${z.kind}`).toBeGreaterThanOrEqual(0.9 - 1e-9);
    // the rebound of the roll is the one short mark, and it only shows the line (no damage of its own)
    for (const z of marks.filter((m) => m.dmg === 0)) expect(z.warn).toBeGreaterThanOrEqual(0.7 - 1e-9);
  });

  it('falls: it breaks from the tail to the head, the braziers and the Skyhearth burn, and the climb is won', () => {
    const { sim, boss } = summit();
    const st = rs(sim);
    sim.hero.maxHp = sim.hero.hp = 200;
    run(sim, COIL.intro + 0.5);
    sim.spawnEnemy('rimeling', sim.hero.x + 200, sim.hero.y);
    sim.damage(boss, 1e9, 'storm');
    const evs = run(sim, 0.2);
    expect(mev(evs, 'coilDown').length).toBe(1);
    expect(mev(evs, 'coilBreak').length).toBe(COIL.segs);
    expect(sim.stats.bossDefeated).toBe(true);
    expect(sim.enemies.filter((e) => !e.dead).length).toBe(0);
    expect(st.braziers.every((b) => b.lit > 100)).toBe(true);
    expect(sim.phase).toBe('playing');
    run(sim, 7);
    expect(sim.phase).toBe('victory');
    const sum = sim.summary();
    expect(sum.victory).toBe(true);
    expect(sum.extra.fights).toBe(1);
    expect(sum.extra.height).toBe(ROAD.total);
  });

  it('is nothing like Noctua: no shared attack, a body that is terrain, braziers to light, and an ultimate that is survived by shelter', () => {
    const { sim, boss } = summit();
    const spec = (brainOf(sim, boss) as unknown as { spec: BossSpec<unknown> }).spec;
    expect(spec.phases).toEqual([0.66, 0.33]);
    expect(spec.attacks.map((a) => a.id).sort()).toEqual(['breath', 'burrow', 'eggs', 'lunge', 'quench', 'spines', 'stillwinter', 'whip']);
    // what each phase adds
    const inPhase = (p: number) => spec.attacks.filter((a) => a.phases.includes(p)).map((a) => a.id);
    expect(inPhase(1)).toEqual(expect.arrayContaining(['breath', 'whip', 'spines']));
    expect(inPhase(2)).toEqual(expect.arrayContaining(['lunge', 'eggs', 'quench']));
    expect(inPhase(1)).not.toContain('lunge');
    expect(inPhase(3)).toEqual(expect.arrayContaining(['burrow', 'stillwinter']));
    expect(inPhase(2)).not.toContain('burrow');
  });
});

// ---------------------------------------------------------------------- skills

describe('Thawburst', () => {
  const setup = (tier: number, evolved = false) => {
    const sim = park(lab());
    const s = sim.addSkill('thawburst');
    s.tier = tier;
    s.evolved = evolved;
    return { sim, s, st: rs(sim) };
  };
  const foeAt = (sim: Sim, dx: number, dy: number) => {
    const st = rs(sim);
    const e = tough(sim.spawnEnemy('rimeling', st.wain.x + dx, st.wain.y + dy));
    e.speed = 0;
    return { e, x: st.wain.x + dx, y: st.wain.y + dy };
  };

  it('is a starter, charges by the fire and releases when something is in reach', () => {
    expect(RIME_STARTERS).toContain('thawburst');
    const { sim, s, st } = setup(1);
    const hx = st.wain.x + 60;
    const hy = st.wain.y + 50;
    // nothing near: it waits, full
    run(sim, 100 / THAW.warm[0] + 1, pin(sim, hx, hy));
    expect(s.t).toBe(100);
    const f = foeAt(sim, 60 + 70, 50);
    const hp0 = f.e.hp;
    const evs = run(sim, 0.2, () => {
      f.e.x = f.x;
      f.e.y = f.y;
      return pin(sim, hx, hy)();
    });
    expect(mev(evs, 'thaw').length).toBe(1);
    expect(hp0 - f.e.hp).toBeCloseTo(THAW.dmg[0], 0);
    expect(s.t).toBeLessThan(10);
  });

  it('charges faster out in the cold, bursts on stepping back into warmth, and harder when Wick comes back chilled', () => {
    const { sim, s, st } = setup(1);
    const w = st.wain;
    expect(THAW.cold).toBeGreaterThan(THAW.warm[0] * 1.5);
    const out = pin(sim, w.x + 420, w.y);
    run(sim, 1.5, out);
    expect(s.t).toBeGreaterThan(THAW.cold * 1.2);
    expect(mev(run(sim, 1.6, out), 'thaw').length).toBe(0);
    expect(st.rime).toBeLessThan(40);
    const f = foeAt(sim, 130, 0);
    const hp0 = f.e.hp;
    const evs = run(sim, 0.1, pin(sim, w.x + 60, w.y));
    const ev = mev(evs, 'thaw')[0];
    expect(ev).toBeDefined();
    expect(ev.s).toBe('');
    const plain = hp0 - f.e.hp;
    expect(plain).toBeCloseTo(THAW.dmg[0], 0);
    // again, but chilled
    st.rime = 0;
    run(sim, 4.6, out);
    expect(st.rime).toBeGreaterThanOrEqual(40);
    const hp1 = f.e.hp;
    const hot = run(sim, 0.1, () => {
      f.e.x = f.x;
      f.e.y = f.y;
      return pin(sim, w.x + 60, w.y)();
    });
    expect(mev(hot, 'thaw')[0].s).toBe('over');
    expect(hp1 - f.e.hp).toBeCloseTo(plain * THAW.over, 0);
  });

  it('every tier changes what happens: scald, faster charge, a cloud, a wide burst that clears Rime', () => {
    const burst = (tier: number) => {
      const { sim, s, st } = setup(tier);
      const w = st.wain;
      const f = foeAt(sim, 60 + 100, 50);
      const far = foeAt(sim, 60 + 200, 50);
      s.t = 100;
      st.rime = 30;
      const evs = run(sim, 0.1, () => {
        f.e.x = f.x;
        f.e.y = f.y;
        far.e.x = far.x;
        far.e.y = far.y;
        return pin(sim, w.x + 60, w.y + 50)();
      });
      return { ev: mev(evs, 'thaw')[0], burn: f.e.burnT, cloud: sim.pools.filter((p) => p.kind === 'steam').length, rime: st.rime, hold: st.holdT, farHit: far.e.hp < far.e.maxHp, sim, st };
    };
    const t1 = burst(1);
    const t2 = burst(2);
    const t4 = burst(4);
    const t5 = burst(5);
    expect(t1.burn).toBe(0);
    expect(t2.burn).toBeGreaterThan(2.5);
    expect(THAW.warm[2]).toBeGreaterThan(THAW.warm[1]);
    expect(t2.cloud).toBe(0);
    expect(t4.cloud).toBe(1);
    expect(t1.farHit).toBe(false);
    expect(t5.farHit).toBe(true);
    expect(t1.rime).toBeGreaterThan(20);
    expect(t5.rime).toBe(0);
    expect(t5.hold).toBeGreaterThan(1.5);
    expect(t5.ev.a).toBeGreaterThan(t1.ev.a);
    // held off: no Rime for two seconds in the cold
    run(t5.sim, 1, pin(t5.sim, t5.st.wain.x + 500, t5.st.wain.y));
    expect(t5.st.rime).toBe(0);
    for (let i = 1; i < THAW.dmg.length; i++) expect(THAW.dmg[i]).toBeGreaterThan(THAW.dmg[i - 1]);
  });

  it('Geyser Heart (with Wool & Wax): jets in the cold, and three geysers on the way back in', () => {
    const def = RIME_SKILLS.thawburst;
    expect(def.evoWith).toBe('wool');
    expect(def.evoName).toBe('Geyser Heart');
    const { sim, s, st } = setup(5, true);
    const w = st.wain;
    const f = foeAt(sim, 420 + 120, 0);
    const out = (): Input => {
      f.e.x = f.x;
      f.e.y = f.y;
      return pin(sim, w.x + 420, w.y)();
    };
    const cold = run(sim, 2.6, out);
    expect(mev(cold, 'jet').length).toBeGreaterThanOrEqual(2);
    expect(sim.stats.damageBy.thawburst).toBeGreaterThanOrEqual(THAW.jetDmg * 2);
    // walk back in: the burst, then the geysers behind him
    sim.hero.x = w.x + w.ring + 30;
    const back = run(sim, 1.5, (x) => walkTo(w.x + 60, w.y)(x));
    expect(mev(back, 'thaw').length).toBeGreaterThanOrEqual(1);
    expect(mev(back, 'geyser').length).toBe(THAW.geysers);
    expect(s.evolved).toBe(true);
  });

  it('the evolution is offered once Thawburst is maxed and Wool & Wax is owned', () => {
    const sim = new Sim({ seed: 5, mode: RIMEPASS });
    sim.chooseStarter('thawburst');
    sim.skill('thawburst')!.tier = 5;
    sim.hero.passives.wool = 1;
    const cards = rollCards(sim);
    expect(cards.some((c) => c.kind === 'evolve' && c.id === 'thawburst')).toBe(true);
  });
});

describe('Coalpot', () => {
  const setup = (tier: number) => {
    const sim = park(lab());
    const s = sim.addSkill('coalpot');
    s.tier = tier;
    s.cd = 0.05;
    return { sim, s, st: rs(sim) };
  };

  it('sets down a pot that is a warm zone of its own and burns what stands in it', () => {
    const { sim, st } = setup(1);
    const w = st.wain;
    const hx = w.x + 420;
    const evs = run(sim, 0.3, pin(sim, hx, w.y));
    expect(mev(evs, 'pot').length).toBe(1);
    expect(st.pots.length).toBe(1);
    expect(warmAt(st, hx + 30, w.y)).toBe(true);
    expect(warmAt(st, hx + POT.r[0] + 40, w.y)).toBe(false);
    // Rime thaws on Wick there, far from the wain
    st.rime = 50;
    run(sim, 1, pin(sim, hx + 10, w.y));
    expect(st.rime).toBeLessThan(50);
    const e = tough(sim.spawnEnemy('rimeling', hx + 20, w.y));
    e.speed = 0;
    run(sim, 1, () => {
      e.x = hx + 20;
      e.y = w.y;
      return pin(sim, hx + 10, w.y)();
    });
    expect(e.maxHp - e.hp).toBeGreaterThan(POT.dps[0] * 0.6);
    expect(sim.stats.damageBy.coalpot).toBeGreaterThan(0);
    run(sim, POT.dur[0] + 0.5, pin(sim, w.x + 40, w.y + 40));
    expect(st.pots.length).toBe(0);
  });

  it('is not wasted in the middle of the Hearthring', () => {
    const { sim, st } = setup(1);
    run(sim, 2, pin(sim, st.wain.x + 40, st.wain.y + 30));
    expect(st.pots.length).toBe(0);
  });

  it('every tier changes what happens: wider and longer, two pots, a burst when one goes out, three pots and coal', () => {
    expect(POT.r[1]).toBeGreaterThan(POT.r[0]);
    expect(POT.dur[1]).toBeGreaterThan(POT.dur[0]);
    expect(POT.live).toEqual([1, 1, 2, 2, 3]);
    expect(POT.burst[2]).toBe(0);
    expect(POT.burst[3]).toBeGreaterThan(0);
    expect(POT.coal[3]).toBe(0);
    expect(POT.coal[4]).toBeGreaterThan(0);
    const live = (tier: number) => {
      const { sim, st } = setup(tier);
      const w = st.wain;
      let most = 0;
      let k = 0;
      const evs = run(sim, 22, () => {
        k++;
        most = Math.max(most, st.pots.length);
        // keep walking a wide circle in the cold so each pot has its own ground
        const a = k * 0.004;
        return pin(sim, w.x + Math.cos(a) * 520, w.y + Math.sin(a) * 520)();
      });
      return { most, bursts: mev(evs, 'potBurst').length };
    };
    expect(live(1).most).toBe(1);
    const t3 = live(3);
    expect(t3.most).toBe(2);
    expect(t3.bursts).toBe(0);
    const t4 = live(4);
    expect(t4.bursts).toBeGreaterThanOrEqual(1);
    expect(live(5).most).toBe(3);
  });

  it('at tier five a kill beside a pot may leave coal', () => {
    const { sim, st } = setup(5);
    const w = st.wain;
    const hx = w.x + 420;
    run(sim, 0.3, pin(sim, hx, w.y));
    expect(st.pots.length).toBe(1);
    let coal = 0;
    for (let i = 0; i < 80; i++) {
      const e = sim.spawnEnemy('rimeling', hx + 10, w.y + 10);
      const g0 = sim.gems.length;
      sim.damage(e, 1e6, 'storm');
      coal += sim.gems.slice(g0).filter((g) => g.kind === 3).length;
      sim.gems.length = g0;
    }
    expect(coal).toBeGreaterThan(3);
    expect(coal).toBeLessThan(40);
  });
});

describe('synergies and the fire rule', () => {
  it('Web of Embers: with Emberleash and Coalpot a chain runs to every live pot and burns what it crosses', () => {
    const sim = lab();
    const st = rs(sim);
    const w = st.wain;
    const leash = sim.addSkill('emberleash');
    leash.tier = 2;
    const hx = w.x + 150;
    st.pots.push({ id: sim.id(), x: hx, y: w.y - 220, r: 70, t: 0, dur: 99, tick: 99 });
    const e = tough(sim.spawnEnemy('rimeling', hx, w.y - 110));
    e.speed = 0;
    const hold = (): Input => {
      e.x = hx + 8;
      e.y = w.y - 110;
      return pin(sim, hx, w.y)();
    };
    run(sim, 1.2, hold);
    expect(st.webbed).toBe(false);
    expect(e.hp).toBe(e.maxHp);
    sim.addSkill('coalpot').cd = 99;
    const evs = run(sim, 1.2, hold);
    expect(st.webbed).toBe(true);
    expect(sim.stats.extra.web).toBe(1);
    expect(mev(evs, 'web').length).toBeGreaterThanOrEqual(1);
    expect(e.hp).toBeLessThan(e.maxHp);
  });

  it('fire softens armour: a heated Bergback has lost half its plate, and the pick still ignores all of it', () => {
    const sim = lab();
    const st = rs(sim);
    const e = tough(sim.spawnEnemy('bergback', st.wain.x + 600, st.wain.y));
    e.speed = 0;
    e.t = 99;
    run(sim, 0.2);
    const hit = (src: string) => {
      const hp = e.hp;
      sim.damage(e, 100, src);
      return hp - e.hp;
    };
    expect(hit('storm')).toBeCloseTo(100 * BERG.plate, 3);
    sim.damage(e, 1, 'flask');
    expect(e.heatT).toBeGreaterThan(0);
    expect(hit('storm')).toBeCloseTo((100 * (1 + BERG.plate)) / 2, 3);
    expect(hit('rimepick')).toBeGreaterThanOrEqual(100);
  });
});

// ------------------------------------------------------------------ the pool

describe('the card pool and whole climbs', () => {
  it('the Rimepass offers its four own skills among seven, three of them as starters, and none of them in Mode 1', () => {
    expect(RIME_ACTIVES).toEqual(['emberleash', 'rimepick', 'thawburst', 'coalpot', 'storm', 'wisps', 'flask']);
    expect(RIME_STARTERS).toEqual(['emberleash', 'rimepick', 'thawburst']);
    for (const id of ['emberleash', 'rimepick', 'thawburst', 'coalpot']) expect(RIME_EXCLUSIVE.skills).toContain(id);
    const fen = rulesFor('gloamfen');
    for (const id of RIME_EXCLUSIVE.skills) expect(fen.actives).not.toContain(id);
    for (const id of RIME_EXCLUSIVE.passives) expect(fen.passives).not.toContain(id);
    // a Mode 1 night never sees them
    const night = new Sim({ seed: 4, mode: 'gloamfen' });
    night.chooseStarter(fen.starters[0]);
    const seen = new Set<string>();
    runBot(night, 240, (cards) => {
      for (const c of cards) seen.add(c.id);
      return greedyPolicy(cards, night);
    });
    for (const id of [...RIME_EXCLUSIVE.skills, ...RIME_EXCLUSIVE.passives]) expect(seen.has(id), id).toBe(false);
    for (const e of night.enemies) expect(RIME_EXCLUSIVE.enemies).not.toContain(e.kind);
  });

  it('bot climbs, every starter: the summit is reached and won, own skills are offered all the way, an own evolution is reached', () => {
    // Bot results on the cloud machine, not human play.
    let wins = 0;
    let evolved = 0;
    const winsBy: Record<string, number> = {};
    for (const starter of RIME_STARTERS) {
      for (const seed of [1, 2, 3, 4]) {
        const sim = new Sim({ seed, mode: RIMEPASS });
        sim.chooseStarter(starter);
        let offers = 0;
        let own = 0;
        const r = runBot(sim, 1500, (cards) => {
          offers++;
          if (cards.some((c) => (c.kind === 'skill' || c.kind === 'evolve') && RIME_EXCLUSIVE.skills.includes(c.id))) own++;
          return greedyPolicy(cards, sim);
        });
        const sum = sim.summary();
        const label = `${starter} ${seed}`;
        expect(rs(sim).wain.u, label).toBeGreaterThan(3600);
        // a card of one of the mode's own skills in at least a third of all choices
        expect(own / offers, label).toBeGreaterThan(0.33);
        if (r.phase === 'victory') {
          wins++;
          winsBy[starter] = (winsBy[starter] ?? 0) + 1;
          expect(sum.victory).toBe(true);
          expect(sum.extra.fights, label).toBe(3);
          expect(sim.stats.midBosses, label).toBe(2);
          expect(r.time, label).toBeGreaterThan(600);
          expect(r.time, label).toBeLessThan(1300);
        }
        if (sum.skills.some((k) => k.evolved && (k.id === 'emberleash' || k.id === 'thawburst'))) evolved++;
      }
    }
    // twelve climbs: more than half are won, each starter wins, and an own evolution is common
    expect(wins).toBeGreaterThanOrEqual(7);
    for (const starter of RIME_STARTERS) expect(winsBy[starter] ?? 0, starter).toBeGreaterThanOrEqual(1);
    expect(evolved).toBeGreaterThanOrEqual(5);
  }, 180000);

  it('a won climb is the same climb again from the same seed', () => {
    const go = () => {
      const sim = new Sim({ seed: 4, mode: RIMEPASS });
      sim.chooseStarter('thawburst');
      const r = runBot(sim, 1500);
      return JSON.stringify([r.phase, r.time, r.level, sim.stats.kills, sim.stats.damageBy, sim.hero.hp]);
    };
    expect(go()).toBe(go());
  }, 60000);
});

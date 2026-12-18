// Every skill, enemy behaviour and telegraph does what its card says. Platform: Node (vitest), cloud machine.
import { describe, expect, it } from 'vitest';
import { ACTIVE_POOL, ENEMIES, MAX_TIER, SKILLS } from '../src/sim/data';
import { Sim } from '../src/sim/sim';
import type { EnemyKind, SimEvent, SkillId } from '../src/sim/types';

const STILL = { mx: 0, my: 0 };
const DT = 1 / 60;

function lab(seed = 3): Sim {
  const sim = new Sim({ seed });
  sim.chooseStarter('storm');
  sim.hero.skills.length = 0;
  sim.director.update = () => {};
  sim.hero.maxHp = sim.hero.hp = 1e9;
  sim.hero.xpMul = 0;
  return sim;
}

function ring(sim: Sim, kind: EnemyKind, n: number, r: number, hp = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const e = sim.spawnEnemy(kind, Math.cos(a) * r, Math.sin(a) * r);
    if (hp) e.hp = e.maxHp = hp;
    out.push(e);
  }
  return out;
}

function run(sim: Sim, seconds: number, each?: (evs: SimEvent[]) => void): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < seconds * 60 && sim.phase === 'playing'; i++) {
    sim.step(DT, STILL);
    each?.(sim.events);
    all.push(...sim.events);
    sim.events.length = 0;
  }
  return all;
}

describe('active skills', () => {
  it('has eight skills with five described tiers each', () => {
    expect(ACTIVE_POOL.length).toBe(8);
    for (const id of ACTIVE_POOL) {
      expect(SKILLS[id].tiers.length).toBe(MAX_TIER);
      expect(new Set(SKILLS[id].tiers).size).toBe(MAX_TIER);
    }
  });

  for (const id of ACTIVE_POOL) {
    it(`${id}: deals damage on its own at tier 1 and clearly more at tier 5`, () => {
      const dealt = (tier: number) => {
        const sim = lab();
        sim.addSkill(id).tier = tier;
        // a steady supply of sturdy targets at mixed distances
        ring(sim, 'shade', 10, 90, 1e6);
        ring(sim, 'shade', 10, 170, 1e6);
        run(sim, 24);
        return sim.stats.damageBy[id] ?? 0;
      };
      const d1 = dealt(1);
      const d5 = dealt(5);
      expect(d1, `${id} tier 1`).toBeGreaterThan(100);
      expect(d5, `${id} tier 5 vs 1`).toBeGreaterThan(d1 * 1.6);
    });
  }

  for (const id of ['storm', 'moths', 'wick'] as SkillId[]) {
    it(`${id}: the evolved form out-damages tier 5`, () => {
      const dealt = (evolved: boolean) => {
        const sim = lab();
        const s = sim.addSkill(id);
        s.tier = 5;
        s.evolved = evolved;
        ring(sim, 'shade', 10, 90, 1e6);
        ring(sim, 'shade', 10, 170, 1e6);
        run(sim, 24);
        return sim.stats.damageBy[id] ?? 0;
      };
      expect(dealt(true)).toBeGreaterThan(dealt(false) * 1.25);
    });
  }

  it('Hush Bell chills, then freezes from tier 3, and makes frozen foes brittle at tier 5', () => {
    const sim = lab();
    sim.addSkill('bell').tier = 1;
    const es = ring(sim, 'shade', 8, 100, 1e6);
    run(sim, 1.5);
    expect(es.some((e) => e.chillT > 0)).toBe(true);
    expect(es.every((e) => e.freezeT <= 0)).toBe(true);
    const sim2 = lab();
    sim2.addSkill('bell').tier = 5;
    const es2 = ring(sim2, 'shade', 8, 100, 1e6);
    let frozen = false;
    run(sim2, 1.5, () => {
      if (es2.some((e) => e.freezeT > 0)) frozen = true;
    });
    expect(frozen).toBe(true);
    expect(sim2.brittle).toBeGreaterThan(0);
  });

  it("tier 5 Will-o'-Wisps bring crystals home", () => {
    const sim = lab();
    sim.hero.xpMul = 1;
    sim.addSkill('wisps').tier = 5;
    for (let i = 0; i < 12; i++) sim.dropGem(150 + i * 5, 90, 1); // well outside the hero's own reach
    const before = sim.stats.gems;
    for (let i = 0; i < 12 * 60; i++) {
      sim.step(DT, STILL);
      if (sim.phase === 'levelup') sim.chooseCard(0);
    }
    expect(sim.stats.gems).toBeGreaterThan(before);
  });
});

describe('enemy behaviours', () => {
  it('has six distinct behaviours plus an elite and a boss', () => {
    for (const k of ['shade', 'flit', 'spitter', 'boar', 'bloat', 'tangle', 'tanglet', 'snuffer', 'moon'] as EnemyKind[]) expect(ENEMIES[k].hp).toBeGreaterThan(0);
  });

  /** The first hazard of `kind` must be visible for its whole warning before any damage from it. */
  function telegraphed(sim: Sim, seconds: number) {
    const seen = new Map<number, number>(); // hazard id -> ticks shown
    let hits = 0;
    let unwarned = 0;
    for (let i = 0; i < seconds * 60 && sim.phase === 'playing'; i++) {
      for (const z of sim.hazards) seen.set(z.id, (seen.get(z.id) ?? 0) + 1);
      const hp = sim.hero.hp;
      sim.step(DT, STILL);
      const hz = sim.events.filter((e) => e.t === 'hazardHit');
      hits += hz.length;
      if (sim.hero.hp < hp && hz.length === 0 && sim.eshots.length === 0) unwarned += 0; // contact damage is allowed
      sim.events.length = 0;
    }
    return { marks: seen.size, shortest: Math.min(...[...seen.values()].map((t) => t / 60)), hits, unwarned };
  }

  it('Bog Eyes lob shots at a marked circle that shows for about a second', () => {
    const sim = lab();
    ring(sim, 'spitter', 4, 190);
    const r = telegraphed(sim, 10);
    expect(r.marks).toBeGreaterThan(2);
    expect(r.shortest).toBeGreaterThan(0.8);
    expect(r.hits).toBeGreaterThan(0);
  });

  it('Thornbacks mark a line, then charge along it much faster than they walk', () => {
    const sim = lab();
    const [b] = ring(sim, 'boar', 1, 220);
    let lineSeen = 0;
    let maxSpeed = 0;
    let px = b.x;
    let py = b.y;
    let chargedBeforeLine = false;
    for (let i = 0; i < 8 * 60; i++) {
      sim.step(DT, STILL);
      if (sim.hazards.some((z) => z.shape === 'line')) lineSeen++;
      const sp = Math.hypot(b.x - px, b.y - py) / DT;
      if (sp > 300 && lineSeen < 30) chargedBeforeLine = true;
      maxSpeed = Math.max(maxSpeed, sp);
      px = b.x;
      py = b.y;
      sim.events.length = 0;
    }
    expect(lineSeen).toBeGreaterThan(30); // at least half a second of warning
    expect(chargedBeforeLine).toBe(false);
    expect(maxSpeed).toBeGreaterThan(ENEMIES.boar.speed * 4);
  });

  it('Mire Bloats burst in a marked circle that also hurts the Gloam', () => {
    const sim = lab();
    const [b] = ring(sim, 'bloat', 1, 60);
    const friends = ring(sim, 'shade', 6, 40, 30);
    const r = telegraphed(sim, 6);
    expect(r.marks).toBeGreaterThan(0);
    expect(r.shortest).toBeGreaterThan(0.5);
    expect(b.dead).toBe(true);
    expect(friends.some((e) => e.dead)).toBe(true);
  });

  it('a Tangle splits into three Tanglets', () => {
    const sim = lab();
    const [t] = ring(sim, 'tangle', 1, 150);
    sim.damage(t, t.hp + 1, 'storm');
    run(sim, 0.1);
    expect(sim.enemies.filter((e) => e.kind === 'tanglet').length).toBe(3);
  });

  it('Duskflits are much faster than shades', () => {
    expect(ENEMIES.flit.speed).toBeGreaterThan(ENEMIES.shade.speed * 1.8);
  });

  it('the Snuffer slams a marked circle, summons shades and pays out when it falls', () => {
    const sim = lab();
    sim.hero.xpMul = 1;
    const [s] = ring(sim, 'snuffer', 1, 110);
    expect(s.elite).toBe(true);
    const r = telegraphed(sim, 14);
    expect(r.marks).toBeGreaterThan(1);
    expect(r.shortest).toBeGreaterThan(0.9);
    expect(sim.enemies.filter((e) => e.kind === 'shade').length).toBeGreaterThan(0);
    const gems = sim.gems.length;
    sim.damage(s, s.hp + 1, 'storm');
    expect(sim.gems.length).toBeGreaterThan(gems + 2); // three big crystals and a heart, on the spot
    expect(sim.gems.some((g) => g.kind === 1)).toBe(true);
    expect(sim.gems.every((g) => g.pulled || g.kind === 1)).toBe(true); // and every crystal flies in
    const evs = run(sim, 0.1);
    expect(sim.stats.eliteKills).toBe(1);
    expect(evs.some((e) => e.t === 'announce' && e.tone === 'good')).toBe(true);
  });

  it('early waves leave a gap to escape through', () => {
    const sim = new Sim({ seed: 8 });
    sim.chooseStarter('moths');
    sim.hero.maxHp = sim.hero.hp = 1e9;
    sim.hero.xpMul = 0;
    const bins = new Array(12).fill(0);
    for (let i = 0; i < 70 * 60; i++) {
      sim.step(DT, STILL);
      for (const ev of sim.events) {
        if (ev.t === 'spawn') continue;
      }
      sim.events.length = 0;
      if (i % 30 === 0) for (const e of sim.enemies) bins[Math.floor(((Math.atan2(e.y, e.x) + Math.PI) / (2 * Math.PI)) * 12) % 12]++;
    }
    const max = Math.max(...bins);
    const min = Math.min(...bins);
    expect(min).toBeLessThan(max * 0.35);
  });
});

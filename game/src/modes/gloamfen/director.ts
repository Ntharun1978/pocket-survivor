import { BOSS_TIME } from '../../sim/data';
import { scaled } from '../../sim/difficulty';
import type { Pacer } from '../../sim/mode';
import type { Sim } from '../../sim/sim';
import type { EnemyKind } from '../../sim/types';

interface Unlock {
  kind: EnemyKind;
  at: number; // seconds on the survival clock
  level: number; // or reaching this level, whichever comes first
  weight: number;
  pack: number;
  intro: string;
  sub: string;
}

/** New enemy types arrive on a timer, or early for a fast leveller. */
export const UNLOCKS: Unlock[] = [
  { kind: 'flit', at: 40, level: 4, weight: 0.32, pack: 3, intro: 'Duskflits', sub: 'Fast and weaving - they come in packs' },
  { kind: 'spitter', at: 120, level: 7, weight: 0.17, pack: 1, intro: 'Bog Eyes', sub: 'They spit where the ring is drawn - step out of it' },
  { kind: 'boar', at: 190, level: 10, weight: 0.13, pack: 1, intro: 'Thornbacks', sub: 'They charge along the marked line' },
  { kind: 'bloat', at: 300, level: 14, weight: 0.11, pack: 1, intro: 'Mire Bloats', sub: 'They burst - keep clear of the ring' },
  { kind: 'tangle', at: 360, level: 17, weight: 0.13, pack: 1, intro: 'Tangles', sub: 'Cut one down and it splits' },
];

interface Scripted {
  at: number;
  run: (d: Director) => void;
}

/**
 * Decides what spawns and when. Pressure follows the survival clock; the
 * player's level can only unlock a new enemy type early, never add density,
 * so a fast leveller is not buried.
 */
export class Director implements Pacer {
  private acc = 0;
  private gapAngle: number;
  private introduced = new Set<EnemyKind>();
  private script: Scripted[];
  private scriptIdx = 0;
  bossSpawned = false;

  constructor(public sim: Sim) {
    this.gapAngle = sim.rng.angle();
    this.script = [
      { at: 90, run: (d) => d.surgeRing('shade', 14, 'The fen stirs', 'They are closing in') },
      { at: 180, run: (d) => d.surgeSide('flit', 18, 'A cloud of wings', '') },
      { at: 240, run: (d) => d.elite(1, 1) },
      { at: 330, run: (d) => d.surgeSide('boar', 5, 'The herd breaks cover', 'Watch the lines') },
      { at: 420, run: (d) => d.surgeRing('shade', 30, 'Encircled', 'Break through') },
      { at: 465, run: (d) => d.elite(2, 1.35) },
      { at: 540, run: (d) => d.sim.emit({ t: 'announce', text: 'The Long Dark', sub: 'One more minute until the moon comes down', tone: 'wave' }) },
      { at: BOSS_TIME - 8, run: (d) => d.sim.emit({ t: 'announce', text: 'The moon is hollow', sub: 'Something vast is descending', tone: 'boss' }) },
      { at: BOSS_TIME, run: (d) => d.boss() },
    ];
  }

  /** Enemy health multiplier at the current time. */
  hpMul(): number {
    const m = Math.min(this.sim.time, BOSS_TIME) / 60;
    return 1 + 0.2 * m + 0.03 * m * m;
  }

  /** A point just beyond the visible screen in direction `a` from the hero. */
  edgePoint(a: number, extra = 0): { x: number; y: number } {
    const s = this.sim;
    const hw = s.viewHW + 34 + extra;
    const hh = s.viewHH + 34 + extra;
    const c = Math.abs(Math.cos(a));
    const sn = Math.abs(Math.sin(a));
    const d = Math.min(c > 1e-4 ? hw / c : Infinity, sn > 1e-4 ? hh / sn : Infinity);
    return { x: s.hero.x + Math.cos(a) * d, y: s.hero.y + Math.sin(a) * d };
  }

  /** Random spawn direction that leaves an escape gap open early in the run. */
  spawnAngle(): number {
    const s = this.sim;
    const gapWidth = s.time < 90 ? 2.2 : s.time < 240 ? 1.2 : 0;
    if (gapWidth <= 0) return s.rng.angle();
    return this.gapAngle + gapWidth / 2 + s.rng.next() * (Math.PI * 2 - gapWidth);
  }

  spawn(kind: EnemyKind, a = this.spawnAngle(), extra = 0, hpMul = 1): void {
    const p = this.edgePoint(a, extra);
    const e = this.sim.spawnEnemy(kind, p.x, p.y, this.hpMul() * hpMul);
    if (kind === 'boar') e.t = 0.6 + this.sim.rng.next();
    if (kind === 'spitter') e.t = 1.2 + this.sim.rng.next() * 1.5;
  }

  surgeRing(kind: EnemyKind, n: number, text: string, sub: string): void {
    const s = this.sim;
    s.emit({ t: 'announce', text, sub, tone: 'wave' });
    n = scaled(n, s.diff.spawn);
    // a ring with one clear opening
    const gap = s.rng.angle();
    for (let i = 0; i < n; i++) {
      const a = gap + 0.45 + (i / (n - 1)) * (Math.PI * 2 - 0.9);
      this.spawn(kind, a, s.rng.range(0, 40));
    }
  }

  surgeSide(kind: EnemyKind, n: number, text: string, sub: string): void {
    const s = this.sim;
    s.emit({ t: 'announce', text, sub, tone: 'wave' });
    n = scaled(n, s.diff.spawn);
    const a0 = s.rng.angle();
    for (let i = 0; i < n; i++) this.spawn(kind, a0 + s.rng.range(-0.45, 0.45), s.rng.range(0, 120));
  }

  elite(count: number, hpMul: number): void {
    const s = this.sim;
    s.emit({
      t: 'announce',
      text: count > 1 ? 'The Snuffer Twins' : 'The Snuffer',
      sub: 'It has come to put out your light',
      tone: 'elite',
    });
    const a0 = s.rng.angle();
    for (let i = 0; i < count; i++) {
      const p = this.edgePoint(a0 + i * Math.PI, 20);
      const e = s.spawnEnemy('snuffer', p.x, p.y, hpMul * (1 + (s.time - 240) / 300));
      e.t = 2.5 + i;
      e.ax = 6 + i * 2;
    }
  }

  boss(): void {
    const s = this.sim;
    if (this.bossSpawned) return;
    this.bossSpawned = true;
    // the lesser Gloam scatters before the moon
    for (const e of s.enemies) {
      if (!e.elite && !e.dead) {
        e.xp = 0;
        s.kill(e);
      }
    }
    const p = this.edgePoint(-Math.PI / 2, 60);
    const b = s.spawnEnemy('moon', p.x, p.y, 1);
    b.t = 2.4;
    s.boss = b;
    s.bossPhase = 0;
    s.emit({ t: 'announce', text: 'Moonfall', sub: 'Put out the moon before it puts out you', tone: 'boss' });
  }

  private pickKind(): { kind: EnemyKind; pack: number } {
    const s = this.sim;
    const t = s.time;
    let total = 1; // shade
    const ws: number[] = [];
    for (const u of UNLOCKS) {
      let w = 0;
      if (t >= u.at) w = u.weight;
      else if (s.hero.level >= u.level) w = u.weight * 0.5;
      if (w > 0 && !this.introduced.has(u.kind)) {
        this.introduced.add(u.kind);
        s.emit({ t: 'announce', text: u.intro, sub: u.sub, tone: 'wave' });
      }
      ws.push(w);
      total += w;
    }
    let r = s.rng.next() * total;
    for (let i = 0; i < UNLOCKS.length; i++) {
      r -= ws[i];
      if (r < 0) return { kind: UNLOCKS[i].kind, pack: UNLOCKS[i].pack };
    }
    return { kind: 'shade', pack: 1 };
  }

  update(dt: number): void {
    const s = this.sim;
    const t = s.time;
    this.gapAngle += dt * 0.05;

    while (this.scriptIdx < this.script.length && t >= this.script[this.scriptIdx].at) {
      this.script[this.scriptIdx++].run(this);
    }

    const bossFight = this.bossSpawned;
    // the difficulty level raises both how many may be alive and how fast they come (x1 on Normal)
    const cap = (bossFight ? 36 : Math.min(240, 26 + t * 0.4)) * s.capMul();
    if (s.enemies.length < cap && s.winT <= 0) {
      let rate: number;
      if (bossFight) rate = 0.55;
      else {
        rate = 0.9 + t * 0.014;
        if (s.tutorial && t < 14) rate = 0.4;
        if (t >= 540) rate *= 1.4;
        if (t >= BOSS_TIME - 8) rate = 0; // a hush before the moon
      }
      this.acc += rate * s.spawnMul() * dt;
      while (this.acc >= 1) {
        this.acc -= 1;
        if (bossFight) {
          this.spawn('shade', s.rng.angle(), 0, 0.6);
          continue;
        }
        const pick = this.pickKind();
        if (pick.pack > 1) {
          const a = this.spawnAngle();
          for (let i = 0; i < pick.pack; i++) this.spawn(pick.kind, a + (i - 1) * 0.08, i * 14);
        } else this.spawn(pick.kind);
      }
    }

    // recycle stragglers that were left far behind
    if ((s.tick & 31) === 0) {
      for (const e of s.enemies) {
        if (e.boss || e.dead) continue;
        const dx = e.x - s.hero.x;
        const dy = e.y - s.hero.y;
        if (dx * dx + dy * dy > 950 * 950) {
          const p = this.edgePoint(this.spawnAngle(), e.elite ? 20 : 0);
          e.x = p.x;
          e.y = p.y;
        }
      }
    }
  }
}

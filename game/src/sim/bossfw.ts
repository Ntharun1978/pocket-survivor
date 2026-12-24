/**
 * A boss as data: phases, a table of attacks, forced specials at health marks.
 *
 * Nothing here knows which mode it runs in or what the boss looks like. A mode
 * writes a `BossSpec` (what the boss can do) and keeps one `BossBrain` per
 * living boss; the brain decides what happens next and when. The Rimepass's
 * two gatekeepers and its final boss use it, and a mode made only of boss
 * fights can use it the same way (see docs/BOSS_RUSH_NOTES.md).
 *
 * The engine side of a boss stays where it was: `sim.boss` feeds the health
 * bar and the music, `bossPhase` events drive the phase banner.
 */
import type { Sim } from './sim';
import type { Enemy } from './types';

export interface BossCtx<S> {
  sim: Sim;
  e: Enemy;
  /** The boss's own memory (positions, counters), made by `BossSpec.state`. */
  s: S;
  brain: BossBrain<S>;
}

export interface BossAttack<S> {
  id: string;
  /** Phases (1 = first) in which the brain may choose it. Empty = only when forced. */
  phases: number[];
  weight?: number;
  /** May follow itself (default: never the same thing twice in a row). */
  repeat?: boolean;
  /** Seconds before it may be chosen again (default: not twice in a row). */
  cooldown?: number;
  /** A reason not to choose it right now (nothing to aim at, no room...). */
  ready?(c: BossCtx<S>): boolean;
  begin(c: BossCtx<S>): void;
  /** Called every step with the seconds since `begin`. Returns true when the attack is over. */
  tick(c: BossCtx<S>, dt: number, t: number): boolean;
}

export interface BossSpec<S> {
  kind: string;
  /** Seconds of entrance during which it cannot be hurt and does not attack. */
  intro: number;
  /** Health fractions at which phase 2, 3... begin. */
  phases: number[];
  /** Seconds between attacks: [shortest, longest]; the brain shortens it a little each phase. */
  rest: [number, number];
  attacks: BossAttack<S>[];
  /**
   * A learnable rhythm: for each phase (index 0 = phase 1) the attack ids in
   * the order the boss uses them, looping. When set for the current phase the
   * brain follows it instead of drawing by weight, skipping an entry whose
   * `ready` test fails. `vary` (0..1) is the chance that two neighbouring
   * entries swap on a pass, so the pattern is learnable but not rote.
   * Bosses without it behave exactly as before.
   */
  rhythm?: string[][];
  vary?: number;
  /** Attacks forced once each, when health first falls to a fraction. */
  specials?: { at: number; id: string }[];
  state(sim: Sim, e: Enemy): S;
  /** What it does between attacks (how it moves is part of who it is). */
  idle(c: BossCtx<S>, dt: number): void;
  onIntro?(c: BossCtx<S>, dt: number, t: number): void;
  onPhase?(c: BossCtx<S>, phase: number): void;
  /** Runs every step whatever the brain is doing (body parts, auras). */
  always?(c: BossCtx<S>, dt: number): void;
}

export type BrainMode = 'intro' | 'idle' | 'attack';

export class BossBrain<S> {
  phase = 1;
  mode: BrainMode = 'intro';
  /** Seconds in the current mode (for an attack: since it began). */
  t = 0;
  /** The attack in progress. */
  current: BossAttack<S> | null = null;
  /** Ids of every attack begun, in order (tests and the bot read it). */
  readonly log: string[] = [];
  private rest = 0;
  private last = '';
  private cds: Record<string, number> = {};
  private forced: string[] = [];
  private specialsDone = 0;
  private beat = 0;
  private order: string[] | null = null;
  private orderPhase = 0;
  private ctx: BossCtx<S>;

  constructor(
    public spec: BossSpec<S>,
    sim: Sim,
    e: Enemy,
  ) {
    this.ctx = { sim, e, s: spec.state(sim, e), brain: this };
    e.armor = 0;
  }

  get s(): S {
    return this.ctx.s;
  }

  /** Puts an attack at the head of the queue (a test scenario, a scripted moment). */
  force(id: string): void {
    this.forced.push(id);
  }

  /** Ends the attack in progress and rests for `seconds` (a stagger). */
  interrupt(seconds: number): void {
    this.current = null;
    this.mode = 'idle';
    this.t = 0;
    this.rest = seconds;
  }

  update(dt: number): void {
    const c = this.ctx;
    const { sim, e } = c;
    const spec = this.spec;
    if (e.dead) return;
    this.t += dt;
    for (const k in this.cds) if (this.cds[k] > 0) this.cds[k] -= dt * sim.diff.tempo;

    if (this.mode === 'intro') {
      spec.onIntro?.(c, dt, this.t);
      if (this.t >= spec.intro) {
        e.armor = 1;
        this.mode = 'idle';
        this.t = 0;
        this.rest = spec.rest[0] / sim.diff.tempo;
      }
      spec.always?.(c, dt);
      return;
    }

    // phases and specials follow health, whatever else is going on
    const f = e.hp / e.maxHp;
    let want = 1;
    for (const p of spec.phases) if (f <= p) want++;
    if (want > this.phase) {
      this.phase = want;
      sim.bossPhase = want;
      sim.emit({ t: 'bossPhase', phase: want });
      spec.onPhase?.(c, want);
    }
    const sp = spec.specials;
    if (sp) {
      while (this.specialsDone < sp.length && f <= sp[this.specialsDone].at) this.forced.push(sp[this.specialsDone++].id);
    }

    if (this.mode === 'attack' && this.current) {
      if (this.current.tick(c, dt, this.t)) {
        this.cds[this.current.id] = this.current.cooldown ?? 0;
        this.last = this.current.id;
        this.current = null;
        this.mode = 'idle';
        this.t = 0;
        const [lo, hi] = spec.rest;
        // a harder level shortens the rest between attacks, never an attack's warning
        this.rest = ((lo + sim.rng.next() * (hi - lo)) * (1 - 0.12 * (this.phase - 1))) / sim.diff.tempo;
      }
    } else {
      spec.idle(c, dt);
      if (this.t >= this.rest && e.stunT <= 0 && e.freezeT <= 0) {
        const next = this.choose();
        if (next) {
          this.current = next;
          this.mode = 'attack';
          this.t = 0;
          this.log.push(next.id);
          next.begin(c);
        }
      }
    }
    spec.always?.(c, dt);
  }

  /** Between attacks: the next one starts no sooner than `s` seconds from now. */
  hold(s: number): void {
    if (this.mode === 'idle') this.rest = Math.max(this.rest, this.t + s);
  }

  private choose(): BossAttack<S> | null {
    const c = this.ctx;
    const all = this.spec.attacks;
    while (this.forced.length) {
      const id = this.forced.shift()!;
      const a = all.find((x) => x.id === id);
      if (a) return a;
    }
    const rh = this.spec.rhythm?.[this.phase - 1];
    if (rh && rh.length) {
      if (this.orderPhase !== this.phase || !this.order) {
        this.orderPhase = this.phase;
        this.order = rh.slice();
        this.beat = 0;
      }
      for (let tries = 0; tries < rh.length; tries++) {
        if (this.beat >= this.order.length) {
          this.beat = 0;
          this.order = rh.slice();
          const v = this.spec.vary ?? 0;
          for (let i = 0; i + 1 < this.order.length; i++) {
            if (c.sim.rng.next() < v) {
              const t = this.order[i];
              this.order[i] = this.order[i + 1];
              this.order[i + 1] = t;
              i++;
            }
          }
        }
        const id = this.order[this.beat++];
        const a = all.find((x) => x.id === id);
        if (a && (!a.ready || a.ready(c))) return a;
      }
      return null;
    }
    let total = 0;
    const open: BossAttack<S>[] = [];
    for (const a of all) {
      if (a.phases.indexOf(this.phase) < 0) continue;
      if ((this.cds[a.id] ?? 0) > 0) continue;
      if (a.ready && !a.ready(c)) continue;
      open.push(a);
    }
    // never the same thing twice in a row while there is a choice
    const pool = open.length > 1 ? open.filter((a) => a.id !== this.last || a.repeat) : open;
    for (const a of pool) total += a.weight ?? 1;
    if (total <= 0) return null;
    let r = c.sim.rng.next() * total;
    for (const a of pool) {
      r -= a.weight ?? 1;
      if (r <= 0) return a;
    }
    return pool[pool.length - 1];
  }
}

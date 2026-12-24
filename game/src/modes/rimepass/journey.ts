// The climb: what arrives, where and when. Progress is the wain's height, not
// the clock, so the road is a script of encounters the player walks into.
import { scaled } from '../../sim/difficulty';
import { EncounterScript, type Encounter } from '../../sim/encounters';
import type { Pacer } from '../../sim/mode';
import type { Sim } from '../../sim/sim';
import type { Card } from '../../sim/types';
import { spawnBoss } from './bosses';
import { ARRIVALS, CAIRN, EVENTS, GIFTS, legAt, LEG_NAMES, LEGS, PRESSURE, QUENCH, ROAD, roadX, STAG, TARN } from './data';
import { rs, type RimeState } from './state';
import { startAvalanche, startWhiteout } from './terrain';

/** Three Waystone gifts the wain does not carry yet. */
export function giftCards(sim: Sim): Card[] {
  const st = rs(sim);
  const left = GIFTS.filter((g) => !st.gifts.includes(g.id));
  sim.rng.shuffle(left);
  return left.slice(0, 3).map((g) => ({ kind: 'gift' as const, id: g.id, title: g.name, tag: 'Waystone gift', from: 0, to: 0, text: g.text, hint: '' }));
}

function waystone(id: string, at: number, name: string): Encounter<Sim> {
  let readyAt = Infinity;
  return {
    id,
    at,
    start(sim) {
      const st = rs(sim);
      st.stationOpen = true;
      sim.emit({ t: 'announce', text: name, sub: 'The Emberwain rests. Choose a gift for the road', tone: 'good' });
      sim.emit({ t: 'm', k: 'waystone', x: roadX(at), y: -at, a: 0, b: 0, c: 0, s: '' });
    },
    done(sim) {
      const st = rs(sim);
      if (!st.stationOpen) return true;
      // the gift is offered once the wain has arrived and Wick stands beside it
      if (st.wain.u >= at - 0.5 && Math.hypot(sim.hero.x - st.wain.x, sim.hero.y - st.wain.y) < st.wain.ring && sim.phase === 'playing') {
        // a breath to see the stone wake before the choice covers it
        if (readyAt === Infinity) readyAt = sim.time + 1.6;
        if (sim.time >= readyAt) sim.offerCards(giftCards(sim), name, 'A gift for the Emberwain');
      }
      return false;
    },
    end(sim) {
      rs(sim).stationsDone++;
    },
  };
}

function legMark(leg: number): Encounter<Sim> {
  return {
    id: 'leg' + (leg + 1),
    at: LEGS[leg] + 60,
    start(sim) {
      const st = rs(sim);
      st.legT = 0;
      sim.emit({ t: 'announce', text: LEG_NAMES[leg], sub: LEG_SUBS[leg], tone: 'wave' });
      sim.emit({ t: 'm', k: 'leg', x: 0, y: 0, a: leg, b: 0, c: 0, s: '' });
    },
  };
}

const LEG_SUBS = ['', 'Black ice on the road', 'The wind owns this shelf', 'Old stones are watching', 'The Skyhearth is close'];

/** A gatekeeper: the wain waits until it falls, then a gift is chosen and the road opens. */
function gate(id: string, at: number, kind: string, title: string, sub: string, fallen: string): Encounter<Sim> {
  let offerAt = Infinity;
  return {
    id,
    at,
    start(sim) {
      spawnBoss(sim, kind);
      sim.emit({ t: 'announce', text: title, sub, tone: 'boss' });
      // a heart ember waits by the wain: nobody has to begin a gatekeeper on their last legs
      const w = rs(sim).wain;
      sim.dropGem(w.x, w.y + 46, 0, 1);
    },
    done(sim) {
      const st = rs(sim);
      if (st.fight === id) return false;
      if (offerAt === Infinity) {
        // a breath to watch it fall before the choice covers the screen
        offerAt = sim.time + 2.8;
        st.stationOpen = true;
      }
      if (st.stationOpen && sim.time >= offerAt && sim.phase === 'playing') sim.offerCards(giftCards(sim), fallen, 'A gift for the Emberwain');
      return !st.stationOpen;
    },
    end(sim) {
      rs(sim).stationsDone++;
      sim.emit({ t: 'announce', text: 'The road is open', sub: 'The Emberwain walks on', tone: 'good' });
    },
  };
}

function elite(id: string, at: number, kind: string, title: string, sub: string): Encounter<Sim> {
  return {
    id,
    at,
    start(sim) {
      const st = rs(sim);
      const y = -(st.wain.u + 330);
      // an elite's health is its own, like a gatekeeper's: the same fight whenever the wain arrives
      const e = sim.spawnEnemy(kind, roadX(-y), y, 1);
      e.t = 2.5;
      sim.emit({ t: 'announce', text: title, sub, tone: 'elite' });
      sim.emit({ t: 'm', k: 'elite', x: e.x, y: e.y, a: 0, b: 0, c: 0, s: kind });
    },
  };
}

/**
 * An elite and a gatekeeper are never fought at once: one that is still alive when the wain comes up to a
 * gate breaks off and is gone, and its coal and its ember with it. If it is already dead, nothing happens.
 */
function breakOff(id: string, at: number, kind: string, name: string): Encounter<Sim> {
  return {
    id,
    at,
    start(sim) {
      let gone = false;
      for (const e of sim.enemies) {
        if (e.kind !== kind || e.dead) continue;
        e.xp = 0;
        e.dead = true;
        gone = true;
        sim.emit({ t: 'm', k: 'eliteFlee', x: e.x, y: e.y, a: e.r, b: 0, c: 0, s: kind });
      }
      if (gone) sim.emit({ t: 'announce', text: `${name} slinks away`, sub: 'It will not face what waits ahead', tone: 'elite' });
    },
  };
}

/** The whole road, in order. */
function script(): Encounter<Sim>[] {
  const W = EVENTS.whiteout.at;
  const A = EVENTS.avalanche.at;
  return [
    waystone('waystone1', LEGS[1], 'The First Waystone'),
    legMark(1),
    { id: 'whiteout1', at: W[0], start: (sim) => startWhiteout(sim, rs(sim)) },
    elite('quencher', QUENCH.at, 'quencher', 'The Quencher', 'It drinks the fire. Hurt it while it inhales and it chokes'),
    breakOff('quencherOff', TARN.at - 170, 'quencher', 'The Quencher'),
    gate('tarn', TARN.at, 'tarnmother', 'Tarnmother', 'Something long turns under the ice', 'The Tarnmother is still'),
    legMark(2),
    { id: 'avalanche1', at: A[0], start: (sim) => startAvalanche(sim, rs(sim)) },
    waystone('waystone2', LEGS[3], 'The Second Waystone'),
    legMark(3),
    elite('stag', STAG.at, 'stag', 'The Whitestag', 'Ice rises where it has charged. Warmth melts the pillars'),
    { id: 'whiteout2', at: W[1], start: (sim) => startWhiteout(sim, rs(sim)) },
    breakOff('stagOff', CAIRN.at - 170, 'stag', 'The Whitestag'),
    gate('cairn', CAIRN.at, 'auldcairn', 'Auld Cairn', 'The oldest stones on the pass stand up', 'Auld Cairn is rubble'),
    legMark(4),
    { id: 'avalanche2', at: A[1], start: (sim) => startAvalanche(sim, rs(sim)) },
    {
      id: 'summit',
      at: ROAD.total - 260,
      start(sim) {
        rs(sim).summit = true;
        sim.emit({ t: 'm', k: 'summit', x: 0, y: 0, a: 0, b: 0, c: 0, s: '' });
      },
    },
    {
      id: 'coil',
      at: ROAD.total,
      start(sim) {
        spawnBoss(sim, 'vhaldrim');
        sim.emit({ t: 'announce', text: 'Vhaldrim', sub: 'The Winter Coil is wound around the dead hearth. Light the sky-braziers', tone: 'boss' });
      },
      done: () => false,
    },
  ];
}

export class Journey implements Pacer {
  private acc = 1.2;
  private introduced = new Set<string>();
  private script = new EncounterScript<Sim>(script());
  private packN = 0;
  /** Off in tests and staged screenshots: the road still unfolds, nothing arrives by itself. */
  spawning = true;

  constructor(public sim: Sim) {}

  /** Ids of the encounters reached so far. */
  get log(): string[] {
    return this.script.log;
  }

  /** Sets the wain down at a height, as if the road below had been walked (test scenarios and staged captures). */
  skipTo(u: number): void {
    const sim = this.sim;
    const st = rs(sim);
    this.script.skip(u);
    st.stationOpen = false;
    const w = st.wain;
    w.u = u;
    w.x = roadX(u);
    w.y = -u;
    sim.hero.x = w.x + 44;
    sim.hero.y = w.y + 52;
    st.leg = legAt(u);
    st.legT = 0;
    st.mawNext = Math.max(st.mawNext, u + 300);
    if (u >= ROAD.total - 260) st.summit = true;
  }

  hpMul(): number {
    const m = this.sim.time / 60;
    return 1 + 0.16 * m + 0.02 * m * m;
  }

  update(dt: number): void {
    const sim = this.sim;
    const st = rs(sim);
    const h = sim.hero;
    st.leg = legAt(st.wain.u);
    st.legT += dt;
    st.limit = this.script.advance(st.wain.u, sim);

    // pressure follows the leg and how long the wain has dawdled in it
    // the first minute is an easy walk: the Rime gathers as the wain leaves the trees
    const open = Math.min(1, PRESSURE.open + (1 - PRESSURE.open) * (sim.time / PRESSURE.openFor));
    const event = st.fight === 'coil' ? 0 : st.fight !== '' ? PRESSURE.fight : this.eliteAlive() ? PRESSURE.elite : st.white > 0 ? EVENTS.whiteout.pressure : 1;
    const rate = PRESSURE.base[st.leg] * (1 + PRESSURE.perMin * (st.legT / 60)) * open * (sim.tutorial && sim.time < 25 ? 0.6 : 1) * event;
    // the difficulty level raises how many may be alive and how fast they come (x1 on Normal)
    const cap = (PRESSURE.cap0 + PRESSURE.capPerLeg * st.leg + Math.min(16, st.legT / 8)) * sim.capMul();
    if (!this.spawning) return void ((sim.gridX = h.x), (sim.gridY = h.y));
    // nothing gathers while the Coil is fought, and nothing saved up before it arrives late
    if (rate <= 0) this.acc = 0;
    this.acc += rate * sim.spawnMul() * dt;
    let alive = 0;
    for (const e of sim.enemies) if (!e.dead) alive++;
    let guard = 0;
    while (this.acc >= 1 && alive < cap && guard++ < 6) {
      const spent = this.spawn(st);
      this.acc -= spent.cost;
      alive += spent.n;
    }
    if (this.acc > 3) this.acc = 3;

    // the spatial grid travels with the hero
    sim.gridX = h.x;
    sim.gridY = h.y;
  }

  private eliteAlive(): boolean {
    for (const e of this.sim.enemies) if (e.elite && !e.dead) return true;
    return false;
  }

  private alive(kind: string): number {
    let n = 0;
    for (const e of this.sim.enemies) if (!e.dead && e.kind === kind) n++;
    return n;
  }

  private spawn(st: RimeState): { cost: number; n: number } {
    const sim = this.sim;
    // a fight keeps the heavy and the subtle kinds away; a whiteout is mostly Rimelings
    const light = st.fight !== '';
    const open = ARRIVALS.filter((a) => st.wain.u >= a.from && (!light || (a.cost < 1.5 && a.kind !== 'thief')) && (a.max === undefined || this.alive(a.kind) < scaled(a.max, sim.diff.cap)));
    let total = 0;
    for (const a of open) total += a.weight;
    let r = sim.rng.next() * total;
    let pick = open[0];
    if (st.white > 0 && sim.rng.chance(0.55)) r = -1;
    for (const a of open) {
      r -= a.weight;
      if (r <= 0) {
        pick = a;
        break;
      }
    }
    if (pick.title && !this.introduced.has(pick.kind)) {
      this.introduced.add(pick.kind);
      sim.emit({ t: 'announce', text: pick.title, sub: pick.sub, tone: 'wave' });
    }
    const n = pick.pack[0] + sim.rng.int(pick.pack[1] - pick.pack[0] + 1);
    const p = this.edge();
    const hp = this.hpMul();
    if (pick.kind === 'rimeling') {
      // a pack: each member is given a place on a circle around the hero
      const idx = this.packN++ % 64;
      st.packs[idx] = { n, arrived: 0, closeAt: Infinity };
      const a0 = sim.rng.angle();
      for (let k = 0; k < n; k++) {
        const e = sim.spawnEnemy('rimeling', p.x + sim.rng.range(-34, 34), p.y + sim.rng.range(-34, 34), hp);
        e.u = idx;
        e.v = a0 + (k / n) * Math.PI * 2;
      }
    } else {
      for (let k = 0; k < n; k++) {
        const e = sim.spawnEnemy(pick.kind, p.x + sim.rng.range(-30, 30), p.y + sim.rng.range(-30, 30), hp);
        e.t = 1.5 + sim.rng.next() * 2;
      }
    }
    return { cost: n * pick.cost, n };
  }

  /**
   * A point just out of sight, inside the pass. Most things come down the
   * road from ahead; some step out of the trees; a few follow from behind.
   */
  edge(): { x: number; y: number } {
    const sim = this.sim;
    const h = sim.hero;
    const top = sim.viewHH * (0.44 / 0.56) + 50;
    const roll = sim.rng.next();
    const inPass = (x: number, y: number) => Math.abs(x - roadX(-y)) < ROAD.corridor + 60;
    if (roll < 0.3) {
      const side = sim.rng.chance(0.5) ? 1 : -1;
      const y = h.y + sim.rng.range(-top * 0.8, sim.viewHH * 0.45);
      let x = h.x + side * (sim.viewHW + 46);
      if (!inPass(x, y)) x = h.x - side * (sim.viewHW + 46);
      if (inPass(x, y)) return { x, y };
    } else if (roll < 0.45) {
      const y = h.y + sim.viewHH + 50;
      return { x: roadX(-y) + sim.rng.range(-240, 240), y };
    }
    const y = h.y - top - sim.rng.range(0, 60);
    return { x: roadX(-y) + sim.rng.range(-300, 300), y };
  }
}

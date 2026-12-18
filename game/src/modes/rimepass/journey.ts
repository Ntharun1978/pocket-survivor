// The climb: what arrives, where and when. Progress is the wain's height, not
// the clock, so the road is a script of encounters the player walks into.
import { EncounterScript, type Encounter } from '../../sim/encounters';
import type { Pacer } from '../../sim/mode';
import type { Sim } from '../../sim/sim';
import type { Card } from '../../sim/types';
import { ARRIVALS, GIFTS, legAt, LEG_NAMES, LEGS, PRESSURE, ROAD, roadX } from './data';
import { rs, type RimeState } from './state';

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

/** The road, in order. (This build: the first two legs.) */
function script(): Encounter<Sim>[] {
  return [
    waystone('waystone1', LEGS[1], 'The First Waystone'),
    legMark(1),
    {
      // the frozen tarn: the road beyond it opens in the next build
      id: 'tarn',
      at: LEGS[2],
      start(sim) {
        sim.emit({ t: 'announce', text: 'The Frozen Tarn', sub: 'The ice ahead is still closed. Hold the fire as long as you can', tone: 'boss' });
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
    const rate = PRESSURE.base[st.leg] * (1 + PRESSURE.perMin * (st.legT / 60)) * open * (sim.tutorial && sim.time < 25 ? 0.6 : 1);
    const cap = PRESSURE.cap0 + PRESSURE.capPerLeg * st.leg + Math.min(30, st.legT / 6);
    if (!this.spawning) return void ((sim.gridX = h.x), (sim.gridY = h.y));
    this.acc += rate * dt;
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

  private spawn(st: RimeState): { cost: number; n: number } {
    const sim = this.sim;
    const open = ARRIVALS.filter((a) => st.wain.u >= a.from);
    let total = 0;
    for (const a of open) total += a.weight;
    let r = sim.rng.next() * total;
    let pick = open[0];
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

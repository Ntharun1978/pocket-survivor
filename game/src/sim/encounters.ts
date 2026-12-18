/**
 * A run written as a sequence of encounters instead of timed waves.
 *
 * Each encounter sits at a mark on some measure of progress the mode chooses:
 * distance travelled, bosses beaten, seconds, anything that only grows. When
 * progress reaches the mark the encounter runs once. An encounter with a
 * `done` test is a gate: progress may not pass its mark until the test holds
 * (a boss is dead, a reward has been taken), and nothing after it starts.
 *
 * The Rimepass uses the wain's height as progress. A boss rush would use the
 * index of the fight: encounter n spawns boss n and is done when it falls,
 * encounter n + 0.5 offers cards and is done when one is taken.
 */
export interface Encounter<C> {
  id: string;
  at: number;
  /** Runs once, when progress first reaches `at`. */
  start?(ctx: C): void;
  /** A gate: the script waits here until this returns true. */
  done?(ctx: C): boolean;
  /** Runs once when a gate opens. */
  end?(ctx: C): void;
}

export class EncounterScript<C> {
  private list: Encounter<C>[];
  private next = 0;
  private started = false;
  /** Ids of encounters that have begun, in order. */
  readonly log: string[] = [];

  constructor(list: Encounter<C>[]) {
    this.list = list.slice().sort((a, b) => a.at - b.at);
  }

  /** The encounter the script is waiting on (a gate that has started and is not done), if any. */
  get holding(): Encounter<C> | null {
    return this.started && this.next < this.list.length ? this.list[this.next] : null;
  }

  get finished(): boolean {
    return this.next >= this.list.length;
  }

  /**
   * Runs everything progress has reached. Returns the mark progress must not
   * pass yet: the gate being held, or Infinity when the way is clear.
   */
  /** Passes over every encounter below `progress` without running it (test scenarios, a run that starts part-way). */
  skip(progress: number): void {
    while (this.next < this.list.length && this.list[this.next].at < progress) this.next++;
    this.started = false;
  }

  advance(progress: number, ctx: C): number {
    while (this.next < this.list.length) {
      const e = this.list[this.next];
      if (progress < e.at) return Infinity;
      if (!this.started) {
        this.started = true;
        this.log.push(e.id);
        e.start?.(ctx);
      }
      if (e.done && !e.done(ctx)) return e.at;
      e.end?.(ctx);
      this.started = false;
      this.next++;
    }
    return Infinity;
  }
}

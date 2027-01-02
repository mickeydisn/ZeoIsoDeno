/**
 * Watches what the effects cost and says when to make them lighter: 2 all of them, 1 without the dear ones, 0 the
 * colours alone. It never goes back up by itself (the picture would change again and again). Pure: it is given the times.
 */
export type Detail = 0 | 1 | 2;

/** Milliseconds a picture may cost at 60 pictures a second (twice as much at 30), and the longest usual wait between two of them (60 a second, with some room). */
export const COST = 4;
const WAIT = 1000 / 55;
/** Pictures looked at together; as many groups in a row must be too slow. */
const GROUP = 90, ROWS = 2;
/**
 * One picture in so many that comes a whole one late is seen as jerks, though the usual wait is right: the card is full
 * now and then. (A new piece of land makes two or three late in a group.)
 */
const JERKS = 8, JERK = 1.4 * WAIT;
/** A longer wait is a pause (a hidden page, a load), not a slow picture. */
const PAUSE = 250;

export class Governor {
  detail: Detail = 2;
  /** The effects are made half as wide and half as high, then laid on the scene, which stays whole (pass.ts): before any of them goes. `halves`: they may be. */
  half = false;
  halves = false;
  /** Pictures a second at most, as the player set it (0: no limit). */
  pace = 0;
  private costs: number[] = [];
  private waits: number[] = [];
  private slow = 0;

  /** One picture: its cost, and the wait since the one before when both followed each other. True: the detail went down. */
  picture(cost: number, wait?: number): boolean {
    this.costs.push(cost);
    if (wait !== undefined && wait < PAUSE) this.waits.push(wait);
    if (this.costs.length < GROUP) return false;
    const dear = middle(this.costs) > (this.pace && this.pace <= 30 ? 2 * COST : COST), late = this.waits.length > GROUP / 2 && (middle(this.waits) > WAIT || this.waits.filter((w) => w > JERK).length > this.waits.length / JERKS);
    this.costs = [], this.waits = [];
    this.slow = dear || late ? this.slow + 1 : 0;
    if (this.slow < ROWS || this.detail === 0) return false;
    this.slow = 0;
    if (this.halves && !this.half) return this.half = true, false;
    this.detail--;
    return true;
  }
}

const middle = (n: number[]): number => n.toSorted((a, b) => a - b)[n.length >> 1] ?? 0;

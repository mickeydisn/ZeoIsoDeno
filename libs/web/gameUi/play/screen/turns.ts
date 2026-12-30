/**
 * The long works of the page, done now and then (a step of the game, the buildings, the alerts...), take one frame each:
 * fallen in the same one they made it late, four times a second. Pure.
 */

/** Frames a work may be put off: then it is done, whatever else is. */
const PATIENCE = 4;

export class Turns {
  /** Before the first frame nothing is put off: who works without frames is not held back. */
  private taken = false;
  private framed = false;
  private tail = false;
  private put = new Map<string, number>();

  /** A new frame. */
  frame(): void {
    this.taken = this.tail, this.tail = false, this.framed = true;
  }
  /** A long work that does not wait was done in this frame. */
  took(): void {
    this.taken = this.framed;
  }
  /** One was done at the very end of this frame: it eats into the next one, which holds none. */
  ended(): void {
    this.tail = this.framed;
  }
  /** `work` is due: may it be done in this frame? Not: to ask again at the next one. */
  may(work: string): boolean {
    const late = this.put.get(work) ?? 0;
    if (this.taken && late < PATIENCE) return this.put.set(work, late + 1), false;
    this.put.delete(work);
    this.took();
    return true;
  }
}

/** Those of the page. */
export const turns = new Turns();

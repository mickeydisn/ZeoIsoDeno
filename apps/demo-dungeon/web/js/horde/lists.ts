/** What flies, burns, lies about and is shown for a moment: lists of a fixed length, their places used again. Pure. */
import { MOST } from "./table.ts";

/** So many things of the same numbers; those with `left` over 0 are there. */
export class Pool<K extends string> {
  readonly at: Record<K, Float32Array>;
  readonly left: Float32Array;
  private turn = 0;
  constructor(readonly most: number, names: readonly K[]) {
    this.left = new Float32Array(most);
    this.at = Object.fromEntries(names.map((n) => [n, new Float32Array(most)])) as Record<K, Float32Array>;
  }
  /** A free place, or the one used longest ago. */
  take(left: number): number {
    const { most } = this;
    for (let k = 0; k < most; k++) {
      this.turn = (this.turn + 1) % most;
      if (this.left[this.turn] <= 0) break;
    }
    this.left[this.turn] = left;
    return this.turn;
  }
  clear(): void {
    this.left.fill(0);
  }
}
export const EMBER = 0, ARROW = 1;
/** Of what is shown: a number over a monster, one that burst. */
export const HIT = 0, HURT = 1, HEAL = 2;
export const CIRCLE = 0, LINE = 1;
export const makeLists = () => ({
  /** Embers go from (fx, fy) to (x, y) in an arc; arrows follow the one with that name (uid). */
  bolts: new Pool(MOST.bolts, ["what", "x", "y", "z", "fx", "fy", "gx", "gy", "long", "harm", "r", "who", "of", "burns", "fire"]),
  gems: new Pool(MOST.gems, ["x", "y", "vx", "vy", "worth", "age", "flies"]),
  hearts: new Pool(12, ["x", "y", "age"]),
  /** Of the monsters. */
  shots: new Pool(MOST.shots, ["x", "y", "vx", "vy", "harm"]),
  rings: new Pool(MOST.rings, ["x", "y", "r", "far", "harm", "push", "level", "shock"]),
  fires: new Pool(MOST.fires, ["x", "y", "r", "harm", "tick", "long"]),
  /** The ground is marked, then struck. */
  marks: new Pool(MOST.marks, ["shape", "x", "y", "r", "look", "long", "whole", "harm"]),
  arcs: new Pool(MOST.arcs, ["ax", "ay", "az", "bx", "by", "bz"]),
  pops: new Pool(MOST.pops, ["what", "x", "y", "z", "n"]),
  bursts: new Pool(MOST.bursts, ["what", "x", "y", "size", "hue"]),
});
export type Lists = ReturnType<typeof makeLists>;

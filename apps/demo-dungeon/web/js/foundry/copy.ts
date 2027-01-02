/** « Copier ce bout de ligne »: the pieces of a track from one of them to its end, as the gestures that lay them again. Pure. */
import { groundOf, turned } from "./ground.ts";
import { cash, COST } from "./money.ts";
import { add, dirAt, nextPiece } from "./track.ts";
import { FALL, fallFor, type Make, type Plant, STEP, type Track, type Turn } from "./types.ts";

export interface Gesture { make: Make; turn: Turn; rise: -1 | 0 | 1; free: boolean }

/** From piece `k` on (the first of a track is not one: it comes with its start). Stops at what one gesture cannot lay. */
export function copyFrom(p: Plant, t: Track, k: number): Gesture[] {
  const got: Gesture[] = [];
  for (let i = Math.max(1, k); i < t.path.length; i++) {
    // (a section of the ground is not copied)
    if (t.path[i].fixed !== undefined) break;
    const q = t.path[i - 1], n = t.path[i], before = dirAt(p, t, i - 1), now = dirAt(p, t, i);
    const turn = ([0, -1, 1] as const).find((x) => turned(before, x) === now);
    const grounded = q.h === groundOf(p, q.cell) && n.h === groundOf(p, n.cell) && !(q.make in FALL);
    const rise = grounded ? 0 : q.make in FALL ? n.h - (q.h - fallFor(q)) : q.make === "jump" ? Number(n.h === q.h) : n.h - q.h;
    // (a stacked elevator is several gestures)
    if (turn === undefined || (rise !== -1 && rise !== 0 && rise !== 1) || (n.up ?? STEP) > STEP) break;
    got.push({ make: n.make, turn, rise, free: !!n.free });
  }
  return got;
}
/** Lays them at the end of `t` while there is room and money: how many, and why it stopped short. */
export function paste(p: Plant, t: Track, gestures: readonly Gesture[]): { laid: number; why: string } {
  let laid = 0;
  for (const g of gestures) {
    if (t.to) break;
    const next = nextPiece(p, t, g.turn, g.rise, g.make, g.free);
    if (typeof next === "string") return { laid, why: next };
    if (COST[g.make] + Math.max(0, next.h - groundOf(p, next.cell)) > cash(p)) return { laid, why: "Pas assez de pièces d’or" };
    const why = add(p, t, g.turn, g.rise, g.make, g.free);
    if (why) return { laid, why };
    laid++;
  }
  return { laid, why: "" };
}

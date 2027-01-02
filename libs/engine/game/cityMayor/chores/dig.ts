/** The mayor who works alone opens the mines a research has just allowed, in the quarters of mines he founded. */
import type { Ctx } from "../../ctx.ts";
import { growFree, minesOf } from "../day/free.ts";
import { quartersOf } from "../hall.ts";
import { TUNE } from "../tune.ts";

/** A mine that found no way to its deposit is not tried all the time. */
export function stepMayorDig(c: Ctx, dt: number): void {
  const turn = Math.floor(c.s.time / TUNE.playerChores.dig);
  if (turn === Math.floor((c.s.time - dt) / TUNE.playerChores.dig)) return;
  for (const p of quartersOf(c.s, c.rules)) {
    if (!p.gift?.site || !p.built || !p.grow?.grown.length || p.grow.order) continue;
    const list = minesOf(c, p);
    // each in its turn: one that has no way does not stop the others
    if (list.length && growFree(c, p, 1, [list[turn % list.length]])) return;
  }
}

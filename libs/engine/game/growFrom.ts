/**
 * An older building turned into a growing one where it stands (`BuildDef.upgrades`: the school into a research
 * building), and the first unit a growing building orders by itself (`GrowsDef.first`).
 *
 *   turn: the build changes, what it held goes into its places -> its start is grown, from one tile of the old
 *   building, then from the next one -> its first unit, already paid -> done
 *   no room anywhere: it is the old building again, with its price and its goods. Nothing is lost. Pure.
 */
import { forgetKinds } from "./kinds.ts";
import type { Ctx } from "./ctx.ts";
import type { GrowsDef } from "./growTypes.ts";
import { giveBack } from "./growPay.ts";
import { roomFor } from "./stacks.ts";
import type { BuildDef, Placed, Stack } from "./types.ts";
import { growCost, growSeconds, newGrow } from "./growLookup.ts";

/** `paid`: what the change cost; `back`: what comes back of the old building, once the new one stands. */
export function turnInto(c: Ctx, p: Placed, into: BuildDef, bill: { pay: Stack[]; back: Stack[] }): void {
  const { s } = c, was = { build: p.build, cells: p.cells.map((k) => ({ ...k })), tries: 0, paid: bill.pay, back: bill.back };
  const held = [...p.input, ...p.store];
  for (const key of ["conf", "level", "equip", "cycle", "enough", "stopped", "empty", "stage"] as const) delete p[key];
  p.build = into.id, p.supply = null, p.input = [], p.store = [];
  forgetKinds(s);
  const start = was.cells[0];
  p.grow = { ...newGrow((s.seed + p.id * 7919) >>> 0, c.view?.growLand?.(s).level(start.x, start.y) ?? 0, 1), was };
  startAt(p, 0);
  for (const st of held) {
    const n = Math.min(st.n, roomFor(c.rules, p, st.id));
    if (n > 0) p.store.push({ id: st.id, n });
    if (st.n > n) giveBack(c, p, [{ id: st.id, n: st.n - n }]);
  }
}

/** The start stands on this tile of the old building; the others are free. */
function startAt(p: Placed, n: number): void {
  const at = p.grow!.was!.cells[n];
  p.cells = [{ ...at }], p.x = at.x, p.y = at.y;
}

/** No room from this tile: the next one is tried, else the old building is there again. */
export function turnBack(c: Ctx, p: Placed, next: boolean): void {
  const { was, order, seed, level } = p.grow!;
  const left = [...order?.got ?? [], ...order?.paid?.slice(1).flat() ?? []];
  if (next && ++was!.tries < was!.cells.length) {
    p.grow = { ...newGrow(seed, level, 1), was };
    startAt(p, was!.tries);
    return giveBack(c, p, left);
  }
  p.build = was!.build, p.cells = was!.cells, p.x = p.cells[0].x, p.y = p.cells[0].y;
  forgetKinds(c.s);
  const held = [...p.store, ...p.input];
  delete p.grow, delete p.conf;
  p.store = [], p.input = [];
  const school = c.rules.builds.find((b) => b.id === p.build)?.school;
  if (school) p.input = held;
  else giveBack(c, p, held);
  giveBack(c, p, [...left, ...was!.paid]);
  c.events.push({ type: "growFailed", id: p.id, why: "no_room", units: [] });
}

/** The start stands: its first unit is ordered (what the old building was worth pays it). */
export function orderFirst(p: Placed, g: GrowsDef): void {
  if (!g.first || p.grow!.done.length) return;
  const units = [{ kind: g.first, n: 1 }];
  p.grow!.order = { units, got: [], ...(p.grow!.was ? { paid: [growCost(g, units)], since: growSeconds(g, units) } : {}) };
}

/** Its first unit stands: the old building is forgotten. */
export function turned(c: Ctx, p: Placed): void {
  const was = p.grow!.was;
  if (!was) return;
  delete p.grow!.was;
  giveBack(c, p, was.back);
  c.events.push({ type: "upgraded", id: p.id, build: p.build });
}

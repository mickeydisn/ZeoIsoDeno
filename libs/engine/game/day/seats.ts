/**
 * The seats of the day (dailyLife.ts): the decorations where one eats or rests, the way to a free one, and the built
 * tiles the way to it does not cross.
 */
import { isFire } from "../people/arrivals.ts";
import type { Ctx } from "../ctx.ts";
import { back, change, hereOf, leave, onWay, own, straight } from "./moves.ts";
import type { DayRules } from "./rules.ts";
import { centerOf, tileKey } from "../roads/graph.ts";
import { wayFrom } from "../people/inside.ts";
import { placedOf } from "../kinds.ts";
import type { SeatUse } from "../types/life.ts";
import { routeBetween } from "../roads/links.ts";
import { buildOf } from "../rules/lookup.ts";
import { type Spot, spotsOf, standAround, takenSeats } from "../people/seats.ts";
import type { Citizen, Placed, Point } from "../types.ts";
import { goTo } from "../people/walking.ts";
import { monoGround, monoWalls } from "../mono/look.ts";

const SOLID = new WeakMap<Ctx, { solid: ReadonlySet<string>; spots: Spot[] }>();
/** The built tiles, kept from a step to the next while no building changed (its cells are replaced, never changed in place). */
let builtTiles: { cells: Placed["cells"][]; solid: Set<string> } | null = null;
export function solidOf(placed: Placed[]): ReadonlySet<string> {
  if (builtTiles?.cells.length !== placed.length || placed.some((p, i) => p.cells !== builtTiles!.cells[i])) {
    builtTiles = { cells: placed.map((p) => p.cells), solid: new Set(placed.flatMap((p) => p.cells.map((q) => tileKey(q.x, q.y)))) };
  }
  return builtTiles!.solid;
}
const seatsNow = (c: Ctx) => {
  let k = SOLID.get(c);
  if (!k) SOLID.set(c, k = { solid: c.s.mono ? new Set([...solidOf(c.s.placed), ...monoWalls(c.s, monoGround(c.s, c.view))]) : solidOf(c.s.placed), spots: spotsOf(c.s, c.rules) });
  return k;
};

/**
 * Goes to a free seat: near where one stands, better if near its home or its work, not the same as last time. `want`:
 * what one comes for. False: none in reach.
 */
export function goSit(c: Ctx, z: Citizen, d: DayRules, want: "eat" | "evening" | "free"): boolean {
  const { s, rules } = c, { solid, spots } = seatsNow(c), taken = takenSeats(s), from = hereOf(c, z);
  const mine = [z.home, z.job].flatMap((id) => { const p = id === null ? undefined : placedOf(s, id); return p ? [centerOf(p)] : []; });
  // one who only rests leaves its seat to one who eats
  const resting = (key: string) => want === "eat" ? s.citizens.find((q) => q.phase === "seat" && q.day?.seat?.spot === key && !q.day.food) : undefined;
  const last = z.day?.seat?.spot, turn = Math.floor(s.time / 60);
  const list = spots.flatMap((q) => {
    const here = Math.hypot(q.x - z.x, q.y - z.y);
    if (here > d.reach || (want === "eat" && !q.does.includes("eat")) || ((taken.get(q.key)?.size ?? 0) >= q.n && !resting(q.key))) return [];
    const near = Math.min(here, ...mine.map((m) => Math.hypot(m.x - q.x, m.y - q.y)));
    const warm = want === "evening" && isFire(buildOf(rules, placedOf(s, q.id)!.build)) ? -6 : 0;
    return [{ q, cost: here + near / 2 + warm + (q.key === last ? 8 : 0) + own(z.id + q.id, turn) * 5 }];
  }).sort((a, b) => a.cost - b.cost).slice(0, 4);
  for (const { q } of list) {
    const open = Array.from({ length: q.n }, (_, k) => k).find((k) => !taken.get(q.key)?.has(k)), i = open ?? resting(q.key)!.day!.seat!.i;
    const p = placedOf(s, q.id)!, at = standAround(s, c.view, q, i, solid);
    const linked = from === p.id ? null : routeBetween(c, from, p.id);
    let way: Point[] | null;
    if (linked) {
      const end = linked[linked.length - 1];
      way = onWay(z, linked);
      // on by the courts of the building, to the tile itself; closed in, one stays where the way ends
      if (at) way.push(...wayFrom(s, p, end, at, true)?.slice(1) ?? [], at);
    } else {
      const to = at ?? { x: q.x, y: q.y }, inside = at ? wayFrom(s, p, z, at, true) : null;
      way = inside && Math.hypot(inside[0].x - z.x, inside[0].y - z.y) < 3 ? [{ x: z.x, y: z.y }, ...inside, at!] : straight(c, z, to, d.reach);
    }
    if (!way) continue;
    if (open === undefined) back(c, resting(q.key)!);
    const use = q.does.includes("eat") && want === "eat" ? "eat" : pickUse(q, z.id + turn);
    leave(z);
    change(z, { seat: { id: q.id, spot: q.key, i, use, x: q.x, y: q.y }, at: linked ? p.id : from });
    goTo(c, z, "toSeat", way);
    return true;
  }
  return false;
}
const pickUse = (q: Spot, turn: number): SeatUse => {
  const does = q.does.filter((x) => x !== "eat");
  return does.length ? does[turn % does.length] : "rest";
};

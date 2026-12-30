/** A pile put up beside a dry workshop, to be its larder (act/larders.ts gives it its orders). */
import { STORE_STACK } from "../../goods/stacks.ts";
import type { Act } from "../act/option.ts";
import { isLarder, type Want } from "../know/dry.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { dist } from "../../common.ts";

/** Larders at most, for the size of the town. */
export const larderCap = (k: Knowledge): number => Math.min(HABITS.lever.larders, Math.max(1, Math.floor(k.people() / HABITS.lever.larderPeople)));

/** Is this workshop left without a larder, and without any reserve near that could be one or holds what it lacks? */
export function unserved(k: Knowledge, { shop, item }: Want): boolean {
  const { p } = k;
  if (!k.open("woodpile") || k.memory.rests(`larder ${shop.id}`, HABITS.lever.larderAgain) || p.role("depot").filter(isLarder).length >= larderCap(k)) return false;
  return !p.s.placed.some((d) => {
    if (p.def(d.build).role !== "depot" || dist(d, shop) > HABITS.lever.larderReach) return false;
    // one still to be built, or with its places free for it
    if (d.build === "woodpile" && (!d.built || !d.conf?.stacks || (isLarder(d) && item in d.conf.stacks))) return true;
    return (d.store.find((x) => x.id === item)?.n ?? 0) >= STORE_STACK / 2;
  });
}

/**
 * A pile beside this workshop, only if the ground takes it near enough. Only an order: its site is traced from afar and
 * the carriers bring its wood, so that it does not wait for hands that are always busy elsewhere.
 */
export function larder(k: Knowledge, { shop }: Want): Act | null {
  const { p } = k, def = p.def("woodpile"), spot = p.land.spot(def, { x: shop.x, y: shop.y });
  if (!spot || dist(spot, shop) > HABITS.lever.larderReach) {
    k.memory.mark(`larder ${shop.id}`);
    return null;
  }
  return {
    do: "pay", sort: "building", build: def.id, what: "larder", cost: p.cost(def), order: true,
    *run() {
      k.memory.mark(`larder ${shop.id}`);
      const placed = p.send({ type: "place", build: def.id, x: spot.x, y: spot.y, r: 0, cells: spot.cells, plan: true }).some((e) => e.type === "placed");
      if (!placed) p.land.bad.add(`${def.id} ${spot.x},${spot.y}`);
      else if (spot.road.length && p.send({ type: "path", tiles: p.land.roadTo(spot, false), on: true }).some((e) => e.type === "refused")) p.send({ type: "path", tiles: spot.road, on: true });
      return placed;
    },
  };
}

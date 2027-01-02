/** What a building offers to a belt or an arm, what it can take from one, and the handing over. */
import { roomFor as storeRoom, takes } from "../goods/stacks.ts";
import { intakeOf } from "../work/tableWork.ts";
import { keptOf } from "../conf.ts";
import { buildOf } from "../rules/lookup.ts";
import { addTo, amountOf } from "../goods/piles.ts";
import { inCapOf } from "../goods/workshopStock.ts";
import type { GameState, Placed, Rules, Stack } from "../types.ts";

/** How many of `item` the building can still take from a belt. */
export function roomFor(s: GameState, rules: Rules, p: Placed, item: string): number {
  const def = buildOf(rules, p.build);
  if (def?.role === "depot") return takes(rules, p, item) ? storeRoom(rules, p, item) : 0;
  const w = def?.workshop && intakeOf(rules, p);
  if (w) return w.in.some((x) => x.id === item) ? inCapOf(s, rules, p, item, w) - amountOf(p.input, item) : 0;
  if (def?.school) return rules.unlocks.some((u) => u.cost.some((x) => x.id === item)) ? def.school.inCap - amountOf(p.input, item) : 0;
  if (def?.power?.fuel?.item === item) return rules.settings.fuelCap - amountOf(p.input, item);
  return 0;
}

/** Could the building ever take this item from a belt (full or not)? */
export function wants(s: GameState, rules: Rules, p: Placed, item: string): boolean {
  const def = buildOf(rules, p.build);
  if (def?.role === "depot") return takes(rules, p, item);
  return roomFor(s, rules, { ...p, input: [] }, item) > 0;
}

/** What can be taken from the building: the output of a workshop, or a reserve above its `keep`. */
export function offered(rules: Rules, p: Placed): Stack[] {
  const def = buildOf(rules, p.build);
  if (def?.workshop || def?.extractor) return p.store;
  if (def?.role !== "depot") return [];
  return p.store.map((x) => ({ id: x.id, n: x.n - keptOf(p, x.id) })).filter((x) => x.n > 0);
}

/** Takes the item into the building if it fits. */
export function give(s: GameState, rules: Rules, p: Placed, item: string): boolean {
  if (roomFor(s, rules, p, item) <= 0) return false;
  addTo(buildOf(rules, p.build)!.role === "depot" ? p.store : p.input, item, 1);
  return true;
}

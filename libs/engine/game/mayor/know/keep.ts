/**
 * How much of each good the city keeps: one figure, read by all. What the goals ask (the prices of the quests, sites and
 * researches, what the plan of the goals uses, the meals) at least the floor of the age, and the next line of trains on top.
 * Under half of it the good lacks; at that figure and one pile more every producer stops; places are wanted for as much.
 */
import { STORE_STACK } from "../../goods/stacks.ts";
import type { Placed } from "../../types.ts";
import { byAge, HABITS } from "./habits.ts";
import type { Knowledge } from "./knowledge.ts";
import { reserve } from "./reserve.ts";

/** A reserve that fetches what it holds (engine: storeFlow.ts), set so by the player: the mayor leaves it its goods. */
export const isLarder = (d: Placed): boolean => d.conf?.flow === "in";

export const floorOf = (k: Knowledge): number => byAge(HABITS.stock.floor, k.age);

/** `flow`: pieces used in the fixed time, `use`: all the goals still take, both from the plan of the goals (ideal.ts). */
export function keeps(k: Knowledge, flow: ReadonlyMap<string, number>, use: ReadonlyMap<string, number>): Map<string, number> {
  // what is made and not eaten is kept only as far as something is left to use it; what is dug, grown or awaited stays
  const { builds, settings } = k.p.rules, stays = new Set([...settings.foods ?? [], ...builds.flatMap((b) => b.extractor?.item ?? [])]);
  const made = new Set(builds.flatMap((b) => b.workshop?.out.map((o) => o.id) ?? []).filter((id) => !stays.has(id) && !k.posts.awaits(id)));
  // a quest that counts what is made wants its number over what the goals take, not the floor (what was traded does not count for it)
  const quest = new Map<string, number>(), { traded } = k.p.s.stats;
  for (const { when: w } of k.goals) if (w.type === "produced") quest.set(w.item, Math.max(quest.get(w.item) ?? 0, w.n + (traded?.[w.item] ?? 0)));
  const price = new Map<string, number>(), line = new Map(reserve(k).map((c) => [c.id, c.n]));
  for (const c of k.bill.asks) price.set(c.id, Math.max(price.get(c.id) ?? 0, c.n));
  const items = new Set([...price.keys(), ...line.keys(), ...flow.keys(), ...made]);
  return new Map([...items].map((id) => {
    const today = Math.max(floorOf(k), price.get(id) ?? 0, flow.get(id) ?? 0), left = made.has(id) ? Math.max(price.get(id) ?? 0, use.get(id) ?? 0) + (quest.get(id) ?? 0) : today;
    return [id, Math.ceil((line.get(id) ?? 0) + Math.min(today, left))];
  }));
}

export const keepOf = (k: Knowledge, item: string): number => k.outlook?.keep.get(item) ?? floorOf(k);

/** The stacks wanted of a thing: the figure in whole piles, and one more. */
export const pilesOf = (k: Knowledge, item: string): number => Math.ceil(keepOf(k, item) / STORE_STACK) + 1;

/**
 * Where every producer stops: its wanted piles, cut to the places given to it (act/places.ts) but never under the need:
 * where the places lack for that, a storage is built (`short`), nothing is made less.
 */
export const capOf = (k: Knowledge, item: string): number => STORE_STACK * Math.min(pilesOf(k, item), Math.max(pilesOf(k, item) - 1, k.given?.get(item) ?? Infinity));

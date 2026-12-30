/**
 * How much of each good the city keeps: one figure, read by all. What the goals ask (the prices of the quests, sites and
 * researches, what is used in a fixed time, the meals) at least the floor of the age, and the next line of trains on top.
 * Under half of it the good lacks; at that figure and one pile more every producer stops; places are wanted for as much.
 */
import { STORE_STACK } from "../../goods/stacks.ts";
import { byAge, HABITS } from "./habits.ts";
import type { Knowledge } from "./knowledge.ts";
import { reserve } from "./reserve.ts";

export const floorOf = (k: Knowledge): number => byAge(HABITS.stock.floor, k.age);

/** `flow`: pieces used in the fixed time, from the plan of the goals (ideal.ts). */
export function keeps(k: Knowledge, flow: ReadonlyMap<string, number>): Map<string, number> {
  const price = new Map<string, number>(), line = new Map(reserve(k).map((c) => [c.id, c.n]));
  for (const c of k.bill.asks) price.set(c.id, Math.max(price.get(c.id) ?? 0, c.n));
  const items = new Set([...price.keys(), ...line.keys(), ...flow.keys(), ...Object.keys(k.p.s.stats.consumed)]);
  return new Map([...items].map((id) => {
    const used = HABITS.stock.ahead * (k.gauge.rate(id, "used") ?? 0);
    return [id, Math.ceil((line.get(id) ?? 0) + Math.max(floorOf(k), price.get(id) ?? 0, flow.get(id) ?? 0, used))];
  }));
}

export const keepOf = (k: Knowledge, item: string): number => k.outlook?.keep.get(item) ?? floorOf(k);

/** Where every producer stops: the figure in whole piles, and one more. */
export const capOf = (k: Knowledge, item: string): number => STORE_STACK * (Math.ceil(keepOf(k, item) / STORE_STACK) + 1);

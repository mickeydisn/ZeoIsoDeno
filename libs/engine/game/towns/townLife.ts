/**
 * The life of a second town (see CITY.md): settlers come with a cart, houses rise, the town has its own
 * rank and one speciality, and asks for what it lacks. Fed from its cart, then from what the links bring. Pure.
 */
import type { Ctx } from "../ctx.ts";
import { addTo, amountOf } from "../goods/piles.ts";
import type { Stack } from "../types.ts";
import type { Town } from "../types/world.ts";

/** What the cart brings with the settlers. */
export const CART: Stack[] = [{ id: "plank", n: 30 }, { id: "bread", n: 30 }];
const FIRST_HOMES = 2;
/** Inhabitants of the camp who leave with the cart, and how many must stay behind. */
export const SETTLERS = 6, STAY = 4;
/** People a home, planks for a new home, seconds between two newcomers, homes at most. */
export const PER_HOME = 4, HOME_PLANKS = 10, NEWCOMER_SECONDS = 15, MOST_HOMES = 20;

/** People needed for each rank of a town (the names of the main place). */
export const TOWN_RANKS: [string, number][] = [["Camp", 0], ["Hameau", 8], ["Village", 16], ["Bourg", 32], ["Ville", 64]];

/** What a town of this land is good at: its word and what it makes more of. */
export const SPECIALITY: Record<string, { name: string; item: string; build: string }> = {
  forest: { name: "Bois", item: "wood", build: "gatherer" },
  hills: { name: "Mine", item: "iron_ore", build: "ironmine" },
  mountain: { name: "Mine", item: "copper_ore", build: "coppermine" },
  marsh: { name: "Blé", item: "grain", build: "grainpicker" },
  meadow: { name: "Blé", item: "grain", build: "grainpicker" },
  coast: { name: "Pêche", item: "fish", build: "jetty" },
  desert: { name: "Carrière", item: "sand", build: "quarry" },
};

export const townPeople = (t: Town) => t.people ?? SETTLERS;
export const townHomes = (t: Town) => t.homes ?? FIRST_HOMES;
export const townRank = (t: Town) => TOWN_RANKS.reduce((r, [, n], i) => (townPeople(t) >= n ? i : r), 0);
/** From a village on, the speciality is made: so many a minute. */
export const specialityRate = (t: Town) => Math.max(0, townRank(t) - 1) * (t.choice === "craft" ? 6 : 4);

const has = (t: Town, item: string) => amountOf(t.larder ?? [], item) + amountOf(t.stock, item);

/** Takes `n` of `item`, from the cart first. */
function eat(t: Town, item: string, n: number) {
  for (const list of [t.larder ?? [], t.stock]) {
    const take = Math.min(n, amountOf(list, item));
    if (take > 0) addTo(list, item, -take);
    n -= take;
  }
  t.larder = (t.larder ?? []).filter((x) => x.n > 0);
  t.stock = t.stock.filter((x) => x.n > 0);
}

/** What the town asks for now, in the player's words (empty: nothing). */
export function townLacks(t: Town): string[] {
  const out: string[] = [];
  if (townPeople(t) >= townHomes(t) * PER_HOME && townHomes(t) < MOST_HOMES && has(t, "plank") < HOME_PLANKS) out.push("des planches");
  if (!has(t, "bread")) out.push("du pain");
  return out;
}

/** Once a game second: the speciality, a new house when all are full, a newcomer while there is bread. */
export function stepTownLife(c: Ctx, t: Town, cap: number) {
  const { s } = c, spec = SPECIALITY[t.biome];
  if (spec && specialityRate(t)) {
    t.made = (t.made ?? 0) + specialityRate(t) / 60;
    const n = Math.min(Math.floor(t.made), cap - amountOf(t.stock, spec.item));
    t.made -= Math.floor(t.made);
    if (n > 0) addTo(t.stock, spec.item, n);
  }
  if (s.time < (t.next ?? 0)) return;
  t.next = s.time + NEWCOMER_SECONDS * (t.choice === "trade" ? 0.75 : 1);
  const people = townPeople(t), homes = townHomes(t);
  if (people >= homes * PER_HOME) {
    if (homes >= MOST_HOMES || has(t, "plank") < HOME_PLANKS) return;
    eat(t, "plank", HOME_PLANKS);
    t.homes = homes + 1;
  } else if (has(t, "bread")) {
    const before = townRank(t);
    eat(t, "bread", 1);
    t.people = people + 1;
    if (townRank(t) > before) c.events.push({ type: "townRank", id: t.id, rank: townRank(t) });
  }
}

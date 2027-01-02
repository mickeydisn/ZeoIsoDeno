/**
 * "Envoyer du monde" (see CITY.md): people without work leave the camp for a neighbour village, with food
 * for the road. The village rises (Hameau, Village, Bourg, Ville) and sends its goods to the camp. Pure.
 */
import type { Ctx } from "../ctx.ts";
import { revealed } from "../land/fog.ts";
import { placeOf } from "../goals/parts.ts";
import { inReserve } from "./cityNeeds.ts";
import { inStock, spend, toReserves } from "../goods/stock.ts";
import { pileLimit } from "../goods/limits.ts";
import { release } from "../people/leaving.ts";
import { townTransport } from "./townTransport.ts";
import { TOWN_RANKS, townPeople, townRank } from "./townLife.ts";
import type { Citizen, GameState, Point, Rules, Stack, Why } from "../types.ts";
import type { Choice, NeighbourDef } from "../types/world.ts";

/** People sent to a village for it to be a Hameau, a Village, a Bourg, a Ville (the ranks 1 to 4 of `TOWN_RANKS`). */
export const VILLAGE_STEPS = [5, 10, 20, 40];

export const groupSize = (rules: Rules) => rules.settings.villageGroup ?? 5;
export const keptAtHome = (rules: Rules) => rules.settings.villageKeep ?? 3;
export const giftSeconds = (rules: Rules) => rules.settings.villageSeconds ?? 300;

/** Seconds a village needs to house a group before it takes the next one. */
export const restSeconds = (rules: Rules) => rules.settings.villageRest ?? 240;

export const villagePeople = (s: GameState, id: string) => s.neighbours?.[id]?.people ?? 0;
export const villageRank = (people: number) => VILLAGE_STEPS.filter((n) => people >= n).length;
/** What a village sends each time: its goods, once for each of its ranks. */
export const villageGoods = (def: NeighbourDef, rank: number): Stack[] => def.exchanges.filter((x) => (x.size ?? 1) === 1).map((x) => ({ id: x.give.id, n: x.give.n * rank }));

/** Without work, or a helper at a place that goes on without it, and free to leave: not on a building site, not still on the way in. */
export const jobless = (s: GameState): Citizen[] => s.citizens.filter((z) => (z.job === null || z.helps) && z.at === undefined && z.phase !== "arriving");

/** The foods to pay one group, or what is there when there is not enough. */
function foodFor(s: GameState, rules: Rules, n: number): { food: Stack[]; have: number } {
  const food: Stack[] = [];
  let have = 0;
  for (const id of rules.settings.foods ?? []) {
    const take = Math.min(n - have, inReserve(s, rules, id));
    if (take > 0) food.push({ id, n: take });
    have += Math.max(0, take);
  }
  return { food, have };
}

/** Where a group can go: a neighbour village, or a town of the player ("town:1"). */
export interface Destination {
  id: string;
  name: string;
  people: number;
  /** The people needed for each rank it can still take: the last one is full. */
  steps: number[];
  at: Point;
  sentAt?: number;
}

/** A town takes people up to a Ville of `TOWN_RANKS`. */
export const TOWN_STEPS = TOWN_RANKS.slice(1).map(([, n]) => n);
export const townKey = (id: number) => `town:${id}`;

export function destination(s: GameState, rules: Rules, id: string): Destination | null {
  const town = townTransport(rules) ? s.towns?.find((t) => townKey(t.id) === id) : undefined;
  if (town) return { id, name: town.name, people: townPeople(town), steps: TOWN_STEPS, at: town, sentAt: town.sentAt };
  const def = rules.neighbours?.find((v) => v.id === id);
  if (!def || def.age > s.age) return null;
  return { id, name: def.name, people: villagePeople(s, id), steps: VILLAGE_STEPS, at: placeOf(s, rules, def), sentAt: s.neighbours?.[id]?.sentAt };
}

/** Every place a group may go: the towns of the player first, then the villages of the age. */
export const destinations = (s: GameState, rules: Rules): Destination[] =>
  [...(s.towns ?? []).map((t) => townKey(t.id)), ...(rules.neighbours ?? []).map((v) => v.id)].flatMap((id) => destination(s, rules, id) ?? []);

/** Why no group can leave for this place now, or null. */
export function cannotSend(s: GameState, rules: Rules, id: string): Why | null {
  const d = destination(s, rules, id);
  if (!d || s.planet) return { code: "unknown" };
  if (!revealed(s, rules, d.at.x, d.at.y)) return { code: "in_fog" };
  if (d.people >= d.steps[d.steps.length - 1]) return { code: "village_full" };
  const left = d.sentAt === undefined ? 0 : d.sentAt + restSeconds(rules) - s.time;
  if (left > 0) return { code: "village_rest", vars: { n: Math.ceil(left) } };
  const group = groupSize(rules), need = group + keptAtHome(rules);
  if (jobless(s).length < need) return { code: "village_few", vars: { n: need } };
  if (foodFor(s, rules, group).have < group) return { code: "village_food", vars: { n: group } };
  return null;
}

export function sendPeople(c: Ctx, id: string): Why | null {
  const { s, rules } = c;
  const no = cannotSend(s, rules, id);
  if (no) return no;
  const group = groupSize(rules);
  spend(c, foodFor(s, rules, group).food);
  const leaving = new Set(jobless(s).slice(0, group));
  for (const z of leaving) release(c, z);
  s.citizens = s.citizens.filter((z) => !leaving.has(z));
  const town = s.towns?.find((t) => townKey(t.id) === id);
  c.events.push({ type: "peopleSent", id, n: group });
  if (town) {
    // they move in; the town asks planks for their houses by itself (townLife.ts)
    const before = townRank(town);
    s.towns = s.towns!.map((t) => t === town ? { ...t, people: townPeople(t) + group, sentAt: s.time } : t);
    if (townRank({ ...town, people: townPeople(town) + group }) > before) c.events.push({ type: "townRank", id: town.id, rank: townRank({ ...town, people: townPeople(town) + group }) });
    return null;
  }
  const old = s.neighbours?.[id] ?? { trust: 0, trades: 0, nextAt: 0 };
  const before = villagePeople(s, id), people = before + group;
  s.neighbours = { ...s.neighbours, [id]: { ...old, people, sentAt: s.time, gift: old.gift ?? s.time + giftSeconds(rules) } };
  if (villageRank(people) > villageRank(before)) c.events.push({ type: "villageGrew", id, rank: villageRank(people) });
  return null;
}

/** The first village or town of the player that rose and has no speciality yet, or null. */
export function toChoose(s: GameState, rules: Rules): { id: string; name: string } | null {
  if (s.planet) return null;
  const town = townTransport(rules) ? s.towns?.find((t) => !t.choice && townRank(t) > 0) : undefined;
  if (town) return { id: townKey(town.id), name: town.name };
  const def = (rules.neighbours ?? []).find((v) => !s.neighbours?.[v.id]?.choice && villageRank(villagePeople(s, v.id)) > 0);
  return def ? { id: def.id, name: def.name } : null;
}

/** What each choice gives: trade is about time (carts, newcomers), craft about quantity. */
export const CHOICES: Record<Choice, { name: string; village: string; town: string }> = {
  trade: { name: "Commerce", village: "Ses charrettes viennent plus souvent", town: "Les gens arrivent plus vite" },
  craft: { name: "Métiers", village: "Ses charrettes sont plus pleines", town: "Sa spécialité donne plus" },
};
/** Trade: the gifts of a village come this much sooner. Craft: they hold this much more. */
export const TRADE_SOONER = 0.75, CRAFT_MORE = 1.5;

export function choose(c: Ctx, id: string, choice: Choice): Why | null {
  const { s, rules } = c;
  if (!Object.hasOwn(CHOICES, choice)) return { code: "unknown" };
  const town = s.towns?.find((t) => townKey(t.id) === id);
  if (town) {
    if (town.choice || townRank(town) < 1) return { code: "unknown" };
    s.towns = s.towns!.map((t) => t === town ? { ...t, choice } : t);
  } else {
    const old = s.neighbours?.[id];
    if (!old || old.choice || !rules.neighbours?.some((v) => v.id === id) || villageRank(villagePeople(s, id)) < 1) return { code: "unknown" };
    s.neighbours = { ...s.neighbours, [id]: { ...old, choice } };
  }
  c.events.push({ type: "chosen", id, choice });
  return null;
}

/** Once a game second: each village that has people sends its goods to the reserves of the camp. */
export function stepVillages(c: Ctx, dt: number): void {
  const { s, rules } = c;
  if (s.planet || Math.floor(s.time) === Math.floor(s.time - dt)) return;
  for (const def of rules.neighbours ?? []) {
    const state = s.neighbours?.[def.id], rank = villageRank(villagePeople(s, def.id));
    if (!state || !rank || s.time < (state.gift ?? 0)) continue;
    // what finds no room in the reserves, or goes past the piles the camp keeps of it, stays at the village
    for (const g of villageGoods(def, rank).map((x) => state.choice === "craft" ? { id: x.id, n: Math.ceil(x.n * CRAFT_MORE) } : x)) {
      const most = pileLimit(s, rules, g.id), n = toReserves(c, g.id, Math.min(g.n, Math.max(0, most - inStock(c, g.id))));
      if (n > 0) c.events.push({ type: "villageGift", id: def.id, item: g.id, n });
    }
    s.neighbours = { ...s.neighbours, [def.id]: { ...state, gift: s.time + giftSeconds(rules) * (state.choice === "trade" ? TRADE_SOONER : 1) } };
  }
}

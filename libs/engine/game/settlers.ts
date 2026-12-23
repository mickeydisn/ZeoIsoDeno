/**
 * "Envoyer du monde" (see CITY.md): people without work leave the camp for a neighbour village, with food
 * for the road. The village rises (Hameau, Village, Bourg, Ville) and sends its goods to the camp. Pure.
 */
import type { Ctx } from "./ctx.ts";
import { revealed } from "./fog.ts";
import { count } from "./inventory.ts";
import { placeOf } from "./parts.ts";
import { inReserve } from "./cityNeeds.ts";
import { spend, toReserves } from "./stock.ts";
import { release } from "./walking.ts";
import type { Citizen, GameState, Rules, Stack, Why } from "./types.ts";
import type { NeighbourDef } from "./worldTypes.ts";

/** People sent to a village for it to be a Hameau, a Village, a Bourg, a Ville (the ranks 1 to 4 of `TOWN_RANKS`). */
export const VILLAGE_STEPS = [5, 10, 20, 40];
export const VILLAGE_MOST = VILLAGE_STEPS[VILLAGE_STEPS.length - 1];

export const groupSize = (rules: Rules) => rules.settings.villageGroup ?? 5;
export const keptAtHome = (rules: Rules) => rules.settings.villageKeep ?? 3;
export const giftSeconds = (rules: Rules) => rules.settings.villageSeconds ?? 300;

/** Seconds a village needs to house a group before it takes the next one. */
export const restSeconds = (rules: Rules) => rules.settings.villageRest ?? 240;

export const villagePeople = (s: GameState, id: string) => s.neighbours?.[id]?.people ?? 0;
export const villageRank = (people: number) => VILLAGE_STEPS.filter((n) => people >= n).length;
/** What a village sends each time: its goods, once for each of its ranks. */
export const villageGoods = (def: NeighbourDef, rank: number): Stack[] => def.gives.map((g) => ({ id: g.id, n: g.n * rank }));

/** Without work and free to leave: not on a building site, not still on the way in. */
export const jobless = (s: GameState): Citizen[] => s.citizens.filter((z) => z.job === null && z.at === undefined && z.phase !== "arriving");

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

/** Why no group can leave for this village now, or null. */
export function cannotSend(s: GameState, rules: Rules, def: NeighbourDef): Why | null {
  if (def.age > s.age || s.planet) return { code: "unknown" };
  const at = placeOf(s, rules, def);
  if (!revealed(s, rules, at.x, at.y)) return { code: "in_fog" };
  if (villagePeople(s, def.id) >= VILLAGE_MOST) return { code: "village_full" };
  const sent = s.neighbours?.[def.id]?.sentAt, left = sent === undefined ? 0 : sent + restSeconds(rules) - s.time;
  if (left > 0) return { code: "village_rest", vars: { n: Math.ceil(left) } };
  const group = groupSize(rules), need = group + keptAtHome(rules);
  if (jobless(s).length < need) return { code: "village_few", vars: { n: need } };
  if (foodFor(s, rules, group).have < group) return { code: "village_food", vars: { n: group } };
  return null;
}

export function sendPeople(c: Ctx, id: string): Why | null {
  const { s, rules } = c, def = rules.neighbours?.find((v) => v.id === id);
  if (!def) return { code: "unknown" };
  const no = cannotSend(s, rules, def);
  if (no) return no;
  const group = groupSize(rules);
  spend(c, foodFor(s, rules, group).food);
  const leaving = new Set(jobless(s).slice(0, group));
  for (const z of leaving) release(c, z);
  s.citizens = s.citizens.filter((z) => !leaving.has(z));
  const old = s.neighbours?.[id] ?? { trust: 0, trades: 0, nextAt: 0 };
  const before = villagePeople(s, id), people = before + group;
  s.neighbours = { ...s.neighbours, [id]: { ...old, people, sentAt: s.time, gift: old.gift ?? s.time + giftSeconds(rules) } };
  c.events.push({ type: "peopleSent", id, n: group });
  if (villageRank(people) > villageRank(before)) c.events.push({ type: "villageGrew", id, rank: villageRank(people) });
  return null;
}

/** Once a game second: each village that has people sends its goods to the reserves of the camp. */
export function stepVillages(c: Ctx, dt: number): void {
  const { s, rules } = c;
  if (s.planet || Math.floor(s.time) === Math.floor(s.time - dt)) return;
  for (const def of rules.neighbours ?? []) {
    const state = s.neighbours?.[def.id], rank = villageRank(villagePeople(s, def.id));
    if (!state || !rank || s.time < (state.gift ?? 0)) continue;
    // what finds no room in the reserves stays at the village
    for (const g of villageGoods(def, rank)) {
      const n = toReserves(c, g.id, g.n);
      if (n > 0) c.events.push({ type: "villageGift", id: def.id, item: g.id, n });
    }
    s.neighbours = { ...s.neighbours, [def.id]: { ...state, gift: s.time + giftSeconds(rules) } };
  }
}

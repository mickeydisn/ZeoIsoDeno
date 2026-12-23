/**
 * The living city: the rank of the place (never lost), who is content, and what the city gives back.
 * Looked at once a game second. Pure.
 */
import type { Ctx } from "./ctx.ts";
import { hasBuilt, inReserve, kindOfHome, lacks, peopleByKind } from "./cityNeeds.ts";
import { stepCityOrder } from "./cityOrders.ts";
import { type Ask, KIND_BONUS, RANKS, TOWNSMAN_KNOW } from "./cityRules.ts";
import { lessonColour } from "./research.ts";
import { unlockOf } from "./rules.ts";
import type { GameState, Placed, Rules } from "./types.ts";

/** The free lessons kept while no research runs. */
const KNOW_KEPT = 10;

/** How far a line of a rank is: what is there, and what is asked. */
export function askState(s: GameState, rules: Rules, a: Ask): { have: number; need: number } {
  if ("people" in a) return { have: a.kind ? peopleByKind(s)[a.kind] : s.citizens.length, need: a.people };
  if ("builds" in a) return { have: hasBuilt(s, a.builds) ? 1 : 0, need: 1 };
  return { have: inReserve(s, rules, a.item), need: a.n };
}

export const rankOf = (s: GameState) => RANKS[s.city?.rank ?? 0] ?? RANKS[0];

/** Free lessons a minute: the rank, and every content townsman. */
export function knowledgeRate(s: GameState): number {
  return rankOf(s).know + (s.city?.content?.includes("townsman") ? peopleByKind(s).townsman * TOWNSMAN_KNOW : 0);
}

/** How much faster this workshop works thanks to the city (0: nothing). */
export function cityBoost(s: GameState, rules: Rules, p: Placed): number {
  if (!s.city) return 0;
  let boost = rankOf(s).work;
  // a machine of the ages of iron, with a content craftsman or townsman at it
  if ((rules.builds.find((b) => b.id === p.build)?.age ?? 0) >= 6) {
    const worker = s.citizens.find((z) => z.id === p.worker);
    const home = worker && s.placed.find((q) => q.id === worker.home);
    const kind = home && kindOfHome(home.build);
    if (kind && kind !== "villager" && s.city.content?.includes(kind)) boost += KIND_BONUS;
  }
  return boost;
}

/** The free lessons go into the research that runs, each to the colour that is the most behind. */
function study(c: Ctx) {
  const { s, rules } = c, city = s.city!, r = s.research;
  const u = r && unlockOf(rules, r.unlock);
  if (!r || !u) return;
  while (city.know >= 1) {
    const col = lessonColour(u, r);
    if (!col) return;
    r.fed[col.id] = (r.fed[col.id] ?? 0) + 1;
    city.know--;
  }
}

/** Called each tick, before the research. */
export function stepCity(c: Ctx, step: number) {
  const { s, rules } = c;
  if (Math.floor(s.time) === Math.floor(s.time - step) || !s.citizens.length) return;
  let rank = s.city?.rank ?? 0;
  // one rank after the other; a rank won is kept for ever
  while (rank + 1 < RANKS.length && RANKS[rank + 1].asks.every((a) => askState(s, rules, a).have >= askState(s, rules, a).need)) rank++;
  if (!s.city && !rank) return; // a camp that has nothing yet keeps no city in its save
  const old = s.city?.rank ?? 0;
  const content = (["villager", "craftsman", "townsman"] as const).filter((k) => !lacks(s, rules, k).length);
  s.city = { know: 0, done: 0, next: s.time, ...s.city, rank, content };
  if (rank > old) c.events.push({ type: "rankUp", rank });
  s.city.know = Math.min(KNOW_KEPT, s.city.know + knowledgeRate(s) / 60);
  study(c);
  stepCityOrder(c);
}

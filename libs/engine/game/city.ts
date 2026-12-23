/**
 * The living city: the rank of the place (never lost), who is content, and what the city gives back.
 * Looked at once a game second. Pure.
 */
import { bedsOf } from "./walking.ts";
import type { Ctx } from "./ctx.ts";
import { hasBuilt, inReserve, kindOfHome, lacks, peopleByKind } from "./cityNeeds.ts";
import { stepCityOrder } from "./cityOrders.ts";
import { type Ask, KIND_BONUS, RANKS, TOWNSMAN_KNOW } from "./cityRules.ts";
import { CRAFT_BONUS, GARDEN_KNOW, GARDEN_MOST, quarterOf } from "./quarters.ts";
import { lessonColour } from "./research.ts";
import { unlockOf } from "./rules.ts";
import { CAFE_WORK, openShops, stepShops } from "./street.ts";
import { buildOn } from "./building.ts";
import type { BuildDef, GameState, Placed, Rules } from "./types.ts";

/** The free lessons kept while no research runs. */
const KNOW_KEPT = 10;

/** Seconds from a new rank to the order it brings. */
const FIRST_GIFT = 30;

/** How far a line of a rank is: what is there, and what is asked. */
export function askState(s: GameState, rules: Rules, a: Ask): { have: number; need: number } {
  if ("people" in a) return { have: a.kind ? peopleByKind(s)[a.kind] : s.citizens.length, need: a.people };
  if ("builds" in a) return { have: hasBuilt(s, a.builds) ? 1 : 0, need: 1 };
  if ("made" in a) return { have: s.stats.produced[a.made] ?? 0, need: a.n };
  return { have: inReserve(s, rules, a.item), need: a.n };
}

export const rankOf = (s: GameState) => RANKS[s.city?.rank ?? 0] ?? RANKS[0];

/** Free lessons a minute: the rank, and every content townsman. */
export function knowledgeRate(s: GameState): number {
  const gardens = s.placed.filter((p) => p.built && s.citizens.some((z) => z.home === p.id) && quarterOf(s, p) === "gardens").length;
  return rankOf(s).know + Math.min(GARDEN_MOST, gardens * GARDEN_KNOW) + (s.city?.content?.includes("townsman") ? peopleByKind(s).townsman * TOWNSMAN_KNOW : 0);
}

/** How much faster this workshop works thanks to the city (0: nothing). */
export function cityBoost(s: GameState, rules: Rules, p: Placed): number {
  if (!s.city) return 0;
  let boost = rankOf(s).work + (quarterOf(s, p) === "craft" ? CRAFT_BONUS : 0) + openShops(s, rules).cafe * CAFE_WORK;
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

/** Homes rise: one inhabitant a second moves to a free bed in a better home (hut, then timbered house, then block). */
function rise(c: Ctx) {
  const { s, rules } = c, level = { villager: 0, craftsman: 1, townsman: 2 };
  const homes = s.placed.flatMap((p) => {
    const houses = bedsOf(s, rules, p);
    return houses ? [{ p, houses, level: level[kindOfHome(p.build)] }] : [];
  });
  const lodged = (id: number) => s.citizens.filter((z) => z.home === id).length;
  const free = homes.filter((h) => h.level && lodged(h.p.id) < h.houses && quarterOf(s, h.p) !== "smoke").sort((a, b) => b.level - a.level)[0];
  if (!free) return;
  const mover = s.citizens.find((z) => z.phase !== "arriving" && (homes.find((h) => h.p.id === z.home)?.level ?? free.level) < free.level);
  if (mover) mover.home = free.p.id;
}

/** Called each tick, before the research. */
export function stepCity(c: Ctx, step: number) {
  const { s, rules } = c;
  if (Math.floor(s.time) === Math.floor(s.time - step) || !s.citizens.length) return;
  rise(c);
  let rank = s.city?.rank ?? 0;
  // one rank after the other; a rank won is kept for ever
  while (rank + 1 < RANKS.length && RANKS[rank + 1].asks.every((a) => askState(s, rules, a).have >= askState(s, rules, a).need)) rank++;
  if (!s.city && !rank) return; // a camp that has nothing yet keeps no city in its save
  const old = s.city?.rank ?? 0;
  const content = (["villager", "craftsman", "townsman"] as const).filter((k) => !lacks(s, rules, k).length);
  s.city = { know: 0, done: 0, next: s.time, ...s.city, rank, content };
  stepShops(c, (c2, site, def) => buildOn(c2, site, def, def.seconds));
  if (rank > old) {
    c.events.push({ type: "rankUp", rank });
    // what is won shows within a minute: a newcomer at once, and the first order (or the next) half a minute later
    if (s.arrivalAt !== null) s.arrivalAt = s.time;
    s.city.next = Math.min(s.city.next, s.time + FIRST_GIFT);
  }
  s.city.know = Math.min(KNOW_KEPT, s.city.know + knowledgeRate(s) / 60);
  study(c);
  stepCityOrder(c);
}

/** What a player should do next to bake bread, in a few words; null when bread is being baked. */
export function breadStep(s: GameState, rules: Rules): string | null {
  const built = (keep: (b: BuildDef) => boolean) => s.placed.some((p) => p.built && rules.builds.some((b) => b.id === p.build && keep(b)));
  const stocked = s.placed.some((p) => (p.store ?? []).some((x) => x.id === "grain" && x.n > 0));
  if (!built((b) => !!b.workshop?.out.some((o) => o.id === "bread"))) return "Pose un Four à pain (recherche « Le pain »).";
  if (built((b) => b.extractor?.item === "grain")) return null;
  if (!built((b) => b.planter?.item === "grain")) return "Il faut du blé : pose un Champ de blé.";
  if (!stocked) return "Pose du blé dans une réserve : le champ le sème.";
  return "Quand le champ a poussé, pose un Cueilleur de blé à côté.";
}

/**
 * The living city: the rank of the place (never lost), who is content, and what the city gives back.
 * Looked at once a game second. Pure.
 */
import { rise, settleBeds } from "../people/dwellers.ts";
import { spanBetween } from "../roads/links.ts";
import type { Ctx } from "../ctx.ts";
import { hasBuilt, inReserve, lacks, peopleByKind } from "./cityNeeds.ts";
import { stepCityOrder } from "./cityOrders.ts";
import { type Ask, type Kind, RANKS, TOWNSMAN_KNOW } from "./cityRules.ts";
import { CRAFT_BONUS, GARDEN_KNOW, GARDEN_MOST, quarterOf } from "../quarters/quarters.ts";
import { unlockOf, lessonColour } from "../rules/lookup.ts";
import { CAFE_WORK, openShops, stepShops } from "../roads/street.ts";
import { buildOn } from "../sites/building.ts";
import { type BuildDef, DWELLERS, type GameState, type Placed, type Rules } from "../types.ts";

/** The free lessons kept while no research runs. */
const KNOW_KEPT = 10;

/** Seconds from a new rank to the order it brings. */
const FIRST_GIFT = 30;

/** People of this kind or of a better one: who moved up still counts. */
const peopleFrom = (s: GameState, kind: Kind) => {
  const n = peopleByKind(s);
  return DWELLERS.slice(DWELLERS.indexOf(kind)).reduce((sum, k) => sum + n[k], 0);
};

/** How far a line of a rank is: what is there, and what is asked. */
export function askState(s: GameState, rules: Rules, a: Ask): { have: number; need: number } {
  if ("people" in a) return { have: a.kind ? peopleFrom(s, a.kind) : s.citizens.length, need: a.people };
  if ("builds" in a) return { have: hasBuilt(s, a.builds) ? 1 : 0, need: 1 };
  if ("made" in a) return { have: s.stats.produced[a.made] ?? 0, need: a.n };
  return { have: inReserve(s, rules, a.item), need: a.n };
}

export const rankOf = (s: GameState) => RANKS[s.city?.rank ?? 0] ?? RANKS[0];

/** Free lessons a minute: the rank, and every content townsman. */
export function knowledgeRate(s: GameState, rules: Rules): number {
  const homes = new Set(s.citizens.map((z) => z.home));
  const gardens = s.placed.filter((p) => p.built && homes.has(p.id) && quarterOf(s, rules, p) === "gardens").length;
  return rankOf(s).know + Math.min(GARDEN_MOST, gardens * GARDEN_KNOW) + (s.city?.content?.includes("townsman") ? peopleByKind(s).townsman * TOWNSMAN_KNOW : 0);
}

/** How much faster this workshop works thanks to the city (0: nothing). `cafes`: those open now, when many workshops are asked in a row. */
export function cityBoost(s: GameState, rules: Rules, p: Placed, cafes?: number): number {
  if (!s.city) return 0;
  return rankOf(s).work + (quarterOf(s, rules, p) === "craft" ? CRAFT_BONUS : 0) + (cafes ?? openShops(s, rules).cafe) * CAFE_WORK;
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
  settleBeds(s, rules);
  rise(c, (p) => quarterOf(s, c.rules, p) === "smoke", (z, home) => z.job === null || spanBetween(c, home.id, z.job) !== null);
  let rank = s.city?.rank ?? 0;
  // one rank after the other; a rank won is kept for ever
  while (rank + 1 < RANKS.length && RANKS[rank + 1].asks.every((a) => askState(s, rules, a).have >= askState(s, rules, a).need)) rank++;
  if (!s.city && !rank) return; // a camp that has nothing yet keeps no city in its save
  const old = s.city?.rank ?? 0;
  const content = DWELLERS.filter((k) => !lacks(s, rules, k).length);
  s.city = { know: 0, done: 0, next: s.time, ...s.city, rank, content };
  stepShops(c, (c2, site, def) => buildOn(c2, site, def, def.seconds));
  if (rank > old) {
    c.events.push({ type: "rankUp", rank });
    // what is won shows within a minute: a newcomer at once, and the first order (or the next) half a minute later
    if (s.arrivalAt !== null) s.arrivalAt = s.time;
    s.city.next = Math.min(s.city.next, s.time + FIRST_GIFT);
  }
  s.city.know = Math.min(KNOW_KEPT, s.city.know + knowledgeRate(s, c.rules) / 60);
  study(c);
  stepCityOrder(c);
}

/** What a player should do next to bake bread, in a few words; null when bread is being baked. */
export function breadStep(s: GameState, rules: Rules): string | null {
  const built = (keep: (b: BuildDef) => boolean) => s.placed.some((p) => p.built && rules.builds.some((b) => b.id === p.build && keep(b)));
  const stocked = s.placed.some((p) => (p.store ?? []).some((x) => x.id === "grain" && x.n > 0));
  if (!built((b) => !!b.workshop?.out.some((o) => o.id === "bread"))) return "Ajoute un four à pain à ta Manufacture (recherche « Le pain »).";
  if (built((b) => b.extractor?.item === "grain")) return null;
  if (!built((b) => b.planter?.item === "grain")) return "Il faut du blé : ajoute un semeur de blé à ta Ferme.";
  if (!stocked) return "Pose du blé dans une réserve : le champ le sème.";
  return "Quand le champ a poussé, pose un Cueilleur de blé à côté.";
}

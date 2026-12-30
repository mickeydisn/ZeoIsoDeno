/**
 * The quarter of a place, by what is around it (see CITY.md): one word, one colour, one simple effect.
 * Read from the buildings within a few tiles. Pure.
 */
import type { BuildTag } from "../types/rules.ts";
import { tagged } from "../rules/lookup.ts";
import type { GameState, Placed, Point, Rules } from "../types.ts";

export type QuarterId = "smoke" | "market" | "water" | "gardens" | "craft";

export const QUARTER_RADIUS = 6;

export const QUARTERS: Record<QuarterId, { name: string; gives: string; color: string }> = {
  smoke: { name: "Fumées", gives: "Les maisons ne s'agrandissent pas", color: "#8d8d8d" },
  market: { name: "Quartier du marché", gives: "Un lit de plus par maison", color: "#e8913a" },
  water: { name: "Bord de l'eau", gives: "Les gens arrivent 10 % plus vite", color: "#3aa7e8" },
  gardens: { name: "Quartier des jardins", gives: "+0,05 leçon par minute et maison", color: "#62c34f" },
  craft: { name: "Quartier des artisans", gives: "Ateliers 10 % plus rapides", color: "#c9674a" },
};

/** This many workshops together make a quarter of craftsmen. */
const CRAFT_NEEDS = 3;
/** Free lessons a minute for each home among the gardens, and at most. */
export const GARDEN_KNOW = 0.05, GARDEN_MOST = 1;
/** A workshop among the others works this much faster. */
export const CRAFT_BONUS = 0.1;
/** Newcomers come this much sooner when homes stand by the water. */
export const WATER_ARRIVAL = 0.1;

/** The only buildings that make a quarter: those with one of these tags (`fountain` counts as a garden). */
const counts = (rules: Rules) => new Set((["smoke", "market", "shore", "garden", "fountain", "workshop"] as const).flatMap((t) => tagged(rules, t)));

/** The quarter at these cells (`self`: the building itself does not count), or none. `shore`: it is beside water. */
export function quarterAt(s: GameState, rules: Rules, cells: Point[], self?: number, shore = false, among: readonly Placed[] = s.placed): QuarterId | null {
  const at = cells[0];
  if (!at) return null;
  const makes = counts(rules);
  const near = among.filter((p) => p.built && makes.has(p.build) && p.id !== self && p.cells.some((c) => Math.abs(c.x - at.x) <= QUARTER_RADIUS && Math.abs(c.y - at.y) <= QUARTER_RADIUS));
  const has = (tag: BuildTag) => near.some((p) => tagged(rules, tag).includes(p.build));
  if (has("smoke")) return "smoke";
  if (has("market")) return "market";
  if (shore || has("shore")) return "water";
  if (has("garden") || has("fountain")) return "gardens";
  return near.filter((p) => tagged(rules, "workshop").includes(p.build)).length >= CRAFT_NEEDS ? "craft" : null;
}

/** The tiles looked at to know whether a home is beside water. */
export const shoreTiles = (at: Point): Point[] => [-4, -2, 0, 2, 4].flatMap((dx) => [-4, -2, 0, 2, 4].map((dy) => ({ x: at.x + dx, y: at.y + dy })));

/** The buildings that make the quarters, and the quarters already looked at among them. */
interface Town {
  makers: Placed[];
  seen: WeakMap<Point[], { shore?: boolean; q: QuarterId | null }>;
}
const towns = new WeakMap<Placed[], Town>();
/** The last one: it serves from a step to the next while the same buildings stand on the same tiles. */
let last: Town | null = null;

function townOf(s: GameState, rules: Rules): Town {
  let town = towns.get(s.placed);
  if (town) return town;
  const makes = counts(rules);
  const makers = s.placed.filter((p) => p.built && makes.has(p.build)), was = last?.makers;
  const same = was?.length === makers.length && makers.every((p, i) => p.cells === was[i].cells && p.build === was[i].build);
  towns.set(s.placed, town = { makers, seen: same ? last!.seen : new WeakMap() });
  return last = town;
}

/** A building was finished, or became another one: the quarters are looked at again. */
export const quartersChanged = (s: GameState) => void towns.delete(s.placed);

/** The quarter of a building that stands. */
export function quarterOf(s: GameState, rules: Rules, p: Placed): QuarterId | null {
  const { makers, seen } = townOf(s, rules), known = seen.get(p.cells);
  if (known && known.shore === p.shore) return known.q;
  const q = quarterAt(s, rules, p.cells, p.id, p.shore, makers);
  seen.set(p.cells, { shore: p.shore, q });
  return q;
}

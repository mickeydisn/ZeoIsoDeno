/** What each piece does in « La Grande Arène » (ARENAS.md 3): from the rules where they say it (ruled.ts), else by its theme and the game of its deck. Pure. */
import { HAUL_PLACES, type HaulId } from "../haul/places.ts";
import { RULED } from "./ruled.ts";
import type { ActionId, DeckId, Effect, EffectId, Role } from "./types.ts";

export interface Untold { target: string; roles: readonly Role[] }
/** The workshops that work with fire. */
const FIERY = new Set(["forge", "kiln", "smelter_iron", "glassworks", "steelworks", "boilershop", "steamfoundry", "bakery", "stoneware", "alloyfurnace", "refinery", "fuelplant", "cannery"]);
/** The bonus of the rules, as one of the four of the hero. */
const HELPS: Record<string, string> = { speed: "speed", walk: "speed", work: "strength", yield: "strength", harvest: "strength", workshops: "strength", carry: "strength", food: "water", capacity: "water", research: "time" };
const WELLS = ["well", "well3", "basin5"];
/** More guests than this do not sleep in one unit; beds of the homes the rules give none. */
const MOST_GUESTS = 6, BEDS: Record<string, number> = { pod7: 4, leaf7: 6 };
/** What answers the danger of a deck: one of its pieces must bring it. */
export const ANSWER: Partial<Record<ActionId, EffectId>> = { dungeon: "heals", fire: "water", feast: "hides" };

function one(deck: DeckId, game: ActionId, { target, roles }: Untold, heals: boolean): Effect[] {
  const r = RULED[target] ?? {}, out = new Map<EffectId, Effect>(), is = (role: Role) => roles.includes(role);
  const add = (id: EffectId, n = 1, what?: string) => out.has(id) || out.set(id, { id, n, ...(what ? { what } : {}) });
  const rest = heals || r.role === "rest" || r.role === "court" || WELLS.includes(target), decor = is("decor") || r.role === "decor";
  if (game === "dungeon" && is("landmark")) add("boss");
  if (game === "dungeon" && is("lair")) add("spawn", 2);
  const beds = r.beds ?? (is("home") ? BEDS[target] ?? 2 : 0);
  if (beds) add("guests", Math.min(MOST_GUESTS, beds)), add("spark", beds <= 2 ? 1 : beds <= 4 ? 2 : 3);
  const made = r.recipe ?? (game === "haul" ? [HAUL_PLACES[deck as HaulId].works[target] ?? []].flat()[0]?.replace("=", "") : undefined);
  if (made) add("makes", 1, made);
  if (made && FIERY.has(made)) add("spark", 2);
  if (r.keeps || is("store")) add("keeps", (r.keeps ?? 0) >= 1500 ? 3 : (r.keeps ?? 0) >= 500 ? 2 : 1), add("loot");
  if (is("post")) add("guard", 2);
  if (game === "mission" && is("post")) add("loot");
  if (game === "mission" && is("landmark")) add("loot", 2);
  if (rest) add("water"), add("heals");
  if (game === "fire" && is("burn")) add("spark");
  if (game === "fire" && decor) add("water");
  if (game === "dungeon" && decor && !rest) add("spawn");
  if (game === "feast" && decor) add("hides", 2);
  if (r.bonus) add("helps", 1, HELPS[r.bonus]);
  if (is("landmark") && game !== "dungeon" && !out.has("loot")) add("helps", 1, game === "fire" ? "water" : game === "haul" ? "speed" : "time");
  // (nothing said: the danger of its game)
  if (!out.size) add(...({ dungeon: ["spawn"], mission: ["guard"], fire: ["spark"], feast: ["hides"], haul: ["helps", 1, "speed"] } as const)[game] as unknown as [EffectId, number?, string?]);
  return [...out.values()];
}
/** The effects of the pieces of a deck, in their order. A deck of the Donjon with no place of rest has one of its decor. */
export function doesOf(deck: DeckId, game: ActionId, pieces: readonly Untold[]): Effect[][] {
  const rests = pieces.some((p) => ["rest", "court"].includes(RULED[p.target]?.role ?? ""));
  const healer = game === "dungeon" && !rests ? pieces.find((p) => p.roles.includes("decor") && !p.roles.includes("landmark"))?.target : undefined;
  return pieces.map((p) => one(deck, game, p, p.target === healer));
}
/** The units of one piece together: spark is how likely (3 at most), some things do not add up. */
export function together(does: readonly Effect[], units: number): Effect[] {
  return does.map((e) => e.id === "spark" ? { ...e, n: Math.min(3, e.n + units - 1) } : ["water", "heals", "boss", "helps"].includes(e.id) ? e : { ...e, n: e.n * units });
}

/**
 * The quarter of a place, by what is around it (see CITY.md): one word, one colour, one simple effect.
 * Read from the buildings within a few tiles. Pure.
 */
import { FOUNTAINS } from "./cityRules.ts";
import type { GameState, Placed, Point } from "./types.ts";

export type QuarterId = "smoke" | "market" | "water" | "gardens" | "craft";

export const QUARTER_RADIUS = 6;

export const QUARTERS: Record<QuarterId, { name: string; gives: string; color: string }> = {
  smoke: { name: "Fumées", gives: "Les maisons ne s'agrandissent pas", color: "#8d8d8d" },
  market: { name: "Quartier du marché", gives: "Un lit de plus par maison", color: "#e8913a" },
  water: { name: "Bord de l'eau", gives: "Les gens arrivent 10 % plus vite", color: "#3aa7e8" },
  gardens: { name: "Quartier des jardins", gives: "+0,05 leçon par minute et maison", color: "#62c34f" },
  craft: { name: "Quartier des artisans", gives: "Ateliers 10 % plus rapides", color: "#c9674a" },
};

const SMOKE = ["smelter_iron", "smelter_copper", "forge", "lime_kiln", "tarpit", "steelworks", "steamfoundry", "boilershop", "railmill", "steamengine", "powerplant", "refinery", "plasticworks", "alloyfurnace", "fuelplant"];
const MARKET = ["kiosk", "cafetables", "postercolumn", "caravanserai", "station"];
const SHORE = ["jetty", "port", "shipyard", "waterwheel", "fisher"];
const GARDENS = ["jardin", "banc", ...FOUNTAINS];
const WORKSHOPS = ["carpenter", "ropewalk", "loom", "kiln", "stonecutter", "engraver", "bakery", "grinder", "scriptorium", "framer", "papermill", "bindery", "glassworks", "stoneware", "dairy", "toolroom"];
/** This many workshops together make a quarter of craftsmen. */
const CRAFT_NEEDS = 3;
/** Free lessons a minute for each home among the gardens, and at most. */
export const GARDEN_KNOW = 0.05, GARDEN_MOST = 1;
/** A workshop among the others works this much faster. */
export const CRAFT_BONUS = 0.1;
/** Newcomers come this much sooner when homes stand by the water. */
export const WATER_ARRIVAL = 0.1;

/** The only buildings that make a quarter. */
const COUNTS = new Set([...SMOKE, ...MARKET, ...SHORE, ...GARDENS, ...WORKSHOPS]);

/** The quarter at these cells (`self`: the building itself does not count), or none. `shore`: it is beside water. */
export function quarterAt(s: GameState, cells: Point[], self?: number, shore = false): QuarterId | null {
  const at = cells[0];
  if (!at) return null;
  const near = s.placed.filter((p) => p.built && COUNTS.has(p.build) && p.id !== self && p.cells.some((c) => Math.abs(c.x - at.x) <= QUARTER_RADIUS && Math.abs(c.y - at.y) <= QUARTER_RADIUS));
  const has = (ids: string[]) => near.some((p) => ids.includes(p.build));
  if (has(SMOKE)) return "smoke";
  if (has(MARKET)) return "market";
  if (shore || has(SHORE)) return "water";
  if (has(GARDENS)) return "gardens";
  return near.filter((p) => WORKSHOPS.includes(p.build)).length >= CRAFT_NEEDS ? "craft" : null;
}

/** The tiles looked at to know whether a home is beside water. */
export const shoreTiles = (at: Point): Point[] => [-4, -2, 0, 2, 4].flatMap((dx) => [-4, -2, 0, 2, 4].map((dy) => ({ x: at.x + dx, y: at.y + dy })));

const seen = new WeakMap<Placed, { second: number; q: QuarterId | null }>();

/** The quarter of a building that stands, looked at once a game second. */
export function quarterOf(s: GameState, p: Placed): QuarterId | null {
  const second = Math.floor(s.time), known = seen.get(p);
  if (known?.second === second) return known.q;
  const q = quarterAt(s, p.cells, p.id, p.shore);
  seen.set(p, { second, q });
  return q;
}

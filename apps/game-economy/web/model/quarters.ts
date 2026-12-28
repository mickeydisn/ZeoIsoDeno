/**
 * Quarters: a radius of the city where a home and at most `workplacesPerQuarter` workplaces share their people.
 * The kind of a quarter comes from its workplaces (the same order as libs/engine/game/quarters.ts). The build lists are
 * copies of that file (not exported there). Pure.
 */
import type { Scenario } from "./scenario.ts";

export type QuarterKind = "smoke" | "market" | "water" | "gardens" | "craft";

const SMOKE = ["smelter_iron", "smelter_copper", "forge", "lime_kiln", "tarpit", "steelworks", "steamfoundry", "boilershop", "railmill", "steamengine", "powerplant", "refinery", "plasticworks", "alloyfurnace", "fuelplant"];
const MARKET = ["kiosk", "cafetables", "postercolumn", "caravanserai", "station"];
const SHORE = ["jetty", "port", "shipyard", "waterwheel", "fisher"];
const GARDENS = ["jardin", "banc"];
const WORKSHOPS = ["carpenter", "ropewalk", "loom", "kiln", "stonecutter", "engraver", "bakery", "grinder", "scriptorium", "framer", "papermill", "bindery", "glassworks", "stoneware", "dairy", "toolroom"];
/** Workshops that make a craft quarter. */
export const CRAFT_NEEDS = 3;

/** The rules of the quarters: the existing ones (the game has them) and the proposed bonuses (to validate). */
export const QUARTER_RULES: { kind: QuarterKind; name: string; condition: string; bonus: string; status: "existant" | "proposé" }[] = [
  { kind: "smoke", name: "Fumées", condition: "un four, une forge ou une usine d'enfumage", bonus: "les maisons ne s'agrandissent pas (existant); +15 % vitesse des fours (proposé), sans bonus de ménage", status: "proposé" },
  { kind: "market", name: "Quartier du marché", condition: "un kiosque, une table de café, une colonne d'affiches, un caravansérail ou une gare", bonus: "un lit de plus par maison (existant); -15 % de repas mangés (proposé)", status: "proposé" },
  { kind: "water", name: "Bord de l'eau", condition: "un quai, un port, un chantier, une roue ou un pêcheur", bonus: "les gens arrivent 10 % plus vite (existant); +10 % pêche (proposé)", status: "proposé" },
  { kind: "gardens", name: "Quartier des jardins", condition: "un jardin ou un banc", bonus: "+0,05 leçon par minute et maison, 1 au plus (existant); +10 % école (proposé, non modélisé)", status: "proposé" },
  { kind: "craft", name: "Quartier des artisans", condition: "3 ateliers ou plus", bonus: "ateliers 10 % plus rapides (existant)", status: "existant" },
];

export const QUARTER_LABEL: Record<QuarterKind, string> = Object.fromEntries(QUARTER_RULES.map((q) => [q.kind, q.name])) as Record<QuarterKind, string>;

/** A workplace: a building for an item. `slots` buildings share `load` persons (one person = one building at full speed). */
export interface Slot {
  item: string;
  build: string;
  /** Persons this building takes (a fraction: a workplace needing 0.2 of a building takes 0.2 of a person). */
  load: number;
  age: number;
  city: number;
}

export interface QuarterPack {
  kind: QuarterKind | null;
  slots: Slot[];
  /** Workplaces of the quarter. */
  workplaces: number;
  /** Persons: the rounded-up sum of the loads. */
  persons: number;
  /** Homes: enough for the persons, at the homes' max beds of the age. */
  homes: number;
}

/** The kind of a quarter from the builds that stand in it (smoke, market, water, gardens, craft: the first that matches). */
export function quarterKindOf(builds: string[]): QuarterKind | null {
  const has = (ids: string[]) => builds.some((b) => ids.includes(b));
  if (has(SMOKE)) return "smoke";
  if (has(MARKET)) return "market";
  if (has(SHORE)) return "water";
  if (has(GARDENS)) return "gardens";
  return builds.filter((b) => WORKSHOPS.includes(b)).length >= CRAFT_NEEDS ? "craft" : null;
}

/** Speed bonus of a workplace from its build and its quarter kind (existing craft, proposed smoke and water). */
export function quarterSpeed(build: string, kind: QuarterKind | null, sc: Scenario): number {
  if (kind === "craft" && WORKSHOPS.includes(build)) return 1 + sc.craftBonus;
  if (kind === "smoke" && SMOKE.includes(build)) return 1 + sc.smokeBonus;
  if (kind === "water" && SHORE.includes(build)) return 1 + sc.waterBonus;
  return 1;
}

/** Share of the food eaten by the people of a market quarter that the proposal saves. */
export const marketCut = (kind: QuarterKind | null, sc: Scenario): number => (kind === "market" ? sc.marketFoodCut : 0);

/** Packs the slots of one city into quarters of `perQuarter` workplaces, by item then build. */
export function packQuarters(slots: Slot[], perQuarter: number, homeBeds: number): QuarterPack[] {
  const sorted = [...slots].sort((a, b) => a.item.localeCompare(b.item));
  const out: QuarterPack[] = [];
  for (let i = 0; i < sorted.length; i += perQuarter) {
    const part = sorted.slice(i, i + perQuarter);
    const load = part.reduce((t, s) => t + s.load, 0);
    const persons = Math.ceil(load - 1e-9);
    out.push({
      kind: quarterKindOf(part.map((s) => s.build)),
      slots: part,
      workplaces: part.length,
      persons,
      homes: persons > 0 ? Math.ceil(persons / homeBeds) : 0,
    });
  }
  return out;
}

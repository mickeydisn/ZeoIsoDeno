/** The words of the page. */
import type { SectionId } from "../types.ts";
import { labelOf } from "./schema.ts";

export interface SectionInfo {
  id: SectionId;
  label: string;
  icon: string;
  /** One sentence saying what it is for. */
  hint: string;
  /** The top-level key of the JSON, if there is one. */
  key?: string;
  /** "form": table + form; "list": the same, built from the data; "object": one form in the middle; "special": its own view. */
  mode: "form" | "list" | "object" | "special";
}

const s = (id: string, label: string, icon: string, mode: SectionInfo["mode"], hint: string): SectionInfo => ({ id, label, icon, mode, hint, key: id });

export const SECTIONS: SectionInfo[] = [
  s("items", "Items", "🪵", "form", "Everything the player can carry: wood, stone, rope..."),
  s("recipes", "Recipes", "🧪", "form", "What is made, from what, and how long it takes."),
  s("builds", "Buildings", "🏠", "form", "What can be placed: cost, role, rate."),
  s("unlocks", "Researches", "💡", "form", "The ideas to research while building."),
  s("settings", "Settings", "⚙️", "object", "The numbers of the game: bag, reach, speed..."),
  { id: "chain", label: "Production chain", icon: "🔗", hint: "Who makes what, and how many are needed.", mode: "special" },
  s("harvest", "Harvest", "🌳", "list", "What each tree, rock or plant gives."),
  s("objectives", "Objectives", "🎯", "list", "The player's lines of objectives."),
  s("ages", "Ages", "⏳", "list", "The big steps of the game."),
  s("orders", "Orders", "📦", "list", "What the capsule asks for."),
  s("links", "Links", "🔀", "list", "Routes that carry goods between buildings."),
  s("neighbours", "Neighbours", "🤝", "list", "The villages to trade with."),
  s("biomes", "Biomes", "🗺️", "list", "The lands and what they give."),
  s("parts", "Capsule parts", "🧩", "list", "The parts of the capsule to find and repair."),
  s("relics", "Relics", "🏺", "list", "Places to discover."),
  s("prefabs", "Prefabs", "🏘️", "list", "Ready-made groups of buildings."),
  s("skills", "Skills", "🎓", "list", "The starting skills."),
  s("difficulties", "Difficulties", "🔥", "list", "The difficulty levels."),
  s("townLevels", "Town levels", "🏙️", "list", "What second towns ask at each level."),
  s("levelCosts", "Level costs", "⬆️", "list", "The cost of each building level."),
  s("planets", "Planets", "🪐", "list", "The other worlds."),
  s("travel", "Travel", "🛸", "object", "Flights to the other worlds."),
  s("launch", "Launch", "🚀", "object", "What the rocket needs."),
  s("levels", "Building levels", "📈", "object", "What a building gains with each level."),
  s("weather", "Weather", "🌧️", "object", "Rain, fog and snow."),
  s("start", "Start", "🏁", "object", "How a game starts."),
  s("texts", "Texts", "💬", "object", "The sentences the player reads (in French)."),
  { id: "file", label: "File info", icon: "📄", hint: "Version and description of this file.", mode: "object" },
];

/** Keys of the file shown in "File info" ("needs" is in the File panel). */
export const FILE_KEYS = ["version", "description", "age"];

/** Every section, plus one for any top-level key of the data that is not listed above. */
export function sectionsFor(game: Record<string, unknown>): SectionInfo[] {
  const known = new Set([...SECTIONS.map((x) => x.id), ...FILE_KEYS, "needs"]);
  const extra = Object.entries(game).filter(([k]) => !known.has(k))
    .map(([k, v]) => s(k, labelOf(k), "🧩", Array.isArray(v) && v.every((x) => x && typeof x === "object") ? "list" : "object", ""));
  return [...SECTIONS, ...extra];
}

export const sectionOf = (id: SectionId): SectionInfo => SECTIONS.find((x) => x.id === id) ?? s(id, labelOf(id), "🧩", "list", "");

/** A number with a fixed number of decimals: 3.0 */
export const fixed = (n: number, digits = 1) => n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false });
/** A plain number: 12 or 12.5 */
export const num = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2, useGrouping: false });

export const SETTINGS: { key: string; label: string; unit: string; help: string; min: number; max: number; step: number }[] = [
  { key: "bagSize", label: "Bag slots", unit: "slots", help: "How many stacks the player carries.", min: 1, max: 100, step: 1 },
  { key: "harvestReach", label: "Harvest reach", unit: "tiles", help: "How far away a plant can be taken.", min: 0.5, max: 20, step: 0.1 },
  { key: "placeReach", label: "Placing reach", unit: "tiles", help: "How far away a building can be placed.", min: 1, max: 40, step: 0.5 },
  { key: "tableReach", label: "Workbench reach", unit: "tiles", help: "How far away one can craft.", min: 0.5, max: 20, step: 0.5 },
  { key: "workReach", label: "Work reach", unit: "tiles", help: "How far away one can build.", min: 0.5, max: 20, step: 0.5 },
  { key: "gestureSeconds", label: "Gesture time", unit: "seconds", help: "One axe blow, one hand gesture.", min: 0.1, max: 10, step: 0.1 },
  { key: "citizenSpeed", label: "Citizen speed", unit: "tiles per second", help: "The higher, the faster they walk.", min: 0.1, max: 20, step: 0.1 },
  { key: "carry", label: "Carrier load", unit: "pieces", help: "What a citizen carries in one trip.", min: 1, max: 100, step: 1 },
  { key: "dropSeconds", label: "Drop time", unit: "seconds", help: "Time spent at the depot.", min: 0, max: 30, step: 0.5 },
  { key: "arrivalFirst", label: "First citizen", unit: "seconds", help: "Arrives after this time, once a fire and a bed exist.", min: 0, max: 3600, step: 1 },
  { key: "appealCap", label: "Maximum appeal effect", unit: "share", help: "The most that decor can take off the time between two arrivals (0.3 = 30 %).", min: 0, max: 0.3, step: 0.05 },
  { key: "arrivalEvery", label: "Next citizens", unit: "seconds", help: "Time between two arrivals.", min: 1, max: 3600, step: 1 },
  { key: "arrivalDistance", label: "Arrival distance", unit: "tiles", help: "How far away they come from, at most.", min: 1, max: 200, step: 1 },
  { key: "windowSeconds", label: "Statistics window", unit: "seconds", help: "The \"last minute\" of the numbers.", min: 5, max: 3600, step: 5 },
  { key: "upgradeBack", label: "Refund on upgrade", unit: "share", help: "Share of the old cost given back.", min: 0, max: 1, step: 0.05 },
  { key: "fuelCap", label: "Fuel reserve", unit: "pieces", help: "What a generator holds.", min: 1, max: 1000, step: 1 },
  { key: "beltPerMin", label: "Belt rate", unit: "per minute", help: "Pieces carried per minute.", min: 1, max: 10000, step: 10 },
  { key: "beltPower", label: "Belt power", unit: "units", help: "What a belt asks from the grid.", min: 0, max: 100, step: 1 },
  { key: "trailSteps", label: "Steps to make a trail", unit: "steps", help: "Empty: grass does not wear.", min: 1, max: 100000, step: 1 },
];

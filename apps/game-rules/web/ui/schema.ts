/**
 * What the page knows about the shape of the rules, without any DOM (so it is tested alone).
 *
 * The rules have many small sections (neighbours, links, levels...). Rather than one hand-written form
 * per field, the generic editor (valueEditor.ts) reads the shape from the data itself: the values found
 * at the same place in every age (`examplesAt`) say which fields exist, of what kind, and which ones
 * every entry has. On top of that, a few names are known: a field called `item` points to an item,
 * `build` to a building, `needs` to a research... (`refOf`), and some take one of a few words (`choicesAt`).
 *
 * Paths: the keys from the top of the file, with "[]" for "any entry of this list" and "*" for
 * "any value of this dictionary":
 *   ["builds", "[]", "power", "fuel"]  -> the fuel of the power of every building.
 */

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export type Obj = { [k: string]: Json };
export type Kind = "null" | "boolean" | "number" | "string" | "array" | "object";

export const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
export const kindOf = (v: unknown): Kind =>
  v === null || v === undefined ? "null" : Array.isArray(v) ? "array" : typeof v === "object" ? "object" : typeof v as Kind;
export const clone = <T>(v: T): T => v === undefined ? v : JSON.parse(JSON.stringify(v));

/** Every value found at `path` under `root` ("[]" walks into every entry of a list). */
export function examplesAt(root: unknown, path: readonly string[]): Json[] {
  let cur: unknown[] = [root];
  for (const seg of path) {
    const next: unknown[] = [];
    for (const v of cur) {
      if (seg === "[]") {
        if (Array.isArray(v)) next.push(...v);
      } else if (seg === "*") {
        if (isObj(v)) next.push(...Object.values(v));
      } else if (isObj(v) && v[seg] !== undefined) next.push(v[seg]);
    }
    cur = next;
  }
  return cur as Json[];
}

/** The fields seen in the objects at `path`, in the order first seen, with how many objects have them. */
export function fieldsAt(root: unknown, path: readonly string[]): { key: string; count: number; total: number; example: Json }[] {
  const objs = examplesAt(root, path).filter(isObj);
  const seen = new Map<string, { count: number; example: Json }>();
  for (const o of objs) {
    for (const [k, v] of Object.entries(o)) {
      const s = seen.get(k);
      if (!s) seen.set(k, { count: 1, example: v });
      else {
        s.count++;
        // a real value tells more than a null or an empty list
        if ((s.example === null || (Array.isArray(s.example) && !s.example.length)) && v !== null) s.example = v;
      }
    }
  }
  return [...seen].map(([key, s]) => ({ key, count: s.count, total: objs.length, example: s.example }));
}

/** Is this a list of piles: [{ id, n }]? An empty list asks the other examples, then the name. */
export const STACK_KEYS = new Set(["cost", "in", "out", "salvage", "buy", "gives", "wants", "start", "deep"]);
export function isStack(v: unknown): boolean {
  return isObj(v) && typeof v.id === "string" && typeof v.n === "number" && Object.keys(v).every((k) => k === "id" || k === "n");
}
export function isStackList(v: unknown, examples: readonly unknown[] = [], key = ""): boolean {
  if (!Array.isArray(v)) return false;
  if (v.length) return v.every(isStack);
  const lists = examples.filter((e): e is Json[] => Array.isArray(e) && e.length > 0);
  if (lists.length) return lists.every((l) => l.every(isStack));
  return STACK_KEYS.has(key);
}

// ---------- references ----------

export type RefKind = "item" | "choice" | "build" | "unlock" | "recipe" | "objective" | "anchor" | "planet" | "biome" | "sheet" | "phase";

/** Fields that name one thing of another list (only when the value is a word: `skills[].build` is a number). */
const REF_FIELDS: Record<string, RefKind> = {
  item: "item", fixed: "item", saves: "item",
  build: "build", of: "build", countsAs: "build",
  unlock: "unlock", needs: "unlock", needsBuilds: "build", group: "unlock",
  recipe: "recipe",
  next: "objective", past: "objective", after: "anchor",
  planet: "planet",
  biome: "biome",
  sheet: "sheet",
};
/** Lists of words that name things. */
const REF_LISTS: Record<string, RefKind> = {
  foods: "item", ores: "item", items: "item", accepts: "item", archive: "item", tools: "item",
  builds: "build", needsBuilds: "build", upgrades: "build", reconvert: "build", only: "build",
  needs: "unlock", group: "unlock", plans: "unlock",
};

/**
 * What a field points to, or null. `value` is its value (or an example): a reference is always a word,
 * or a list of words. `inStackish`: the field `id` of an object that also has `n` (a pile with more, like
 * the `bonus` of a plant) is an item.
 */
export function refOf(key: string, value: unknown, parent?: unknown): RefKind | null {
  if (typeof value === "string") {
    // a choice of a building has a name and a text (and may have a count `n`): it is not a pile of items
    if (key === "id" && isObj(parent) && typeof parent.n === "number") return "name" in parent ? "choice" : "item";
    return REF_FIELDS[key] ?? null;
  }
  if (Array.isArray(value) && value.every((x) => typeof x === "string")) return REF_LISTS[key] ?? null;
  return null;
}

/** The choices of a reference: [value, label], from the rules of every age (a later age may use them). */
export function refOptions(kind: RefKind, game: Obj, phases: string[] = []): [string, string][] {
  const list = (key: string, label = (r: Obj) => String(r.name ?? r.text ?? r.id)): [string, string][] =>
    (Array.isArray(game[key]) ? game[key] as Json[] : []).filter(isObj).filter((r) => r.id !== undefined)
      .map((r) => [String(r.id), `${label(r)} (${r.id})`]);
  switch (kind) {
    case "item": return list("items");
    case "choice": return examplesAt(game, ["builds", "[]", "choice", "[]"]).filter(isObj)
      .filter((r) => r.id !== undefined).map((r) => [String(r.id), `${String(r.name ?? r.id)} (${r.id})`]);
    case "build": return list("builds");
    case "unlock": return list("unlocks");
    case "recipe": return list("recipes");
    case "objective": return list("objectives", (r) => String(r.text ?? r.id).slice(0, 50));
    // what a quest of the ISO game comes after: an objective, or an earlier quest
    case "anchor": return [...refOptions("objective", game), ...examplesAt(game, ["settings", "isoGame", "quests", "[]"]).filter(isObj)
      .map((r): [string, string] => [String(r.id), `${String(r.text ?? r.id).slice(0, 50)} (${r.id})`])];
    case "planet": return list("planets");
    case "biome": return list("biomes");
    case "phase": return phases.map((p) => [p, p]);
    case "sheet": {
      const sheets = new Set<string>(["VoxTree", "VoxRock", "VoxFlower"]);
      for (const s of examplesAt(game, ["harvest", "[]", "sheet"])) if (typeof s === "string") sheets.add(s);
      for (const s of examplesAt(game, ["builds", "[]", "planter", "sheet"])) if (typeof s === "string") sheets.add(s);
      return [...sheets].map((s) => [s, s]);
    }
  }
}

// ---------- fixed words ----------

export const ROLES: [string, string][] = [
  ["table", "Workbench (crafting station)"],
  ["fire", "Fire (attracts citizens)"],
  ["home", "Hut (houses citizens)"],
  ["house", "House (houses citizens, later ages)"],
  ["depot", "Depot (carriers drop goods here)"],
  ["post", "Post (a citizen gathers around it)"],
  ["workshop", "Workshop (turns inputs into outputs)"],
  ["relay", "Relay (base of the carriers)"],
  ["school", "School (a master teaches)"],
  ["nursery", "Nursery (plants seeds around it)"],
  ["totem", "Totem (ends an age)"],
  ["decor", "Decor (appeal)"],
  ["launchpad", "Launch pad"],
  ["other", "Other"],
];
export const roleLabel = (r: string) => ROLES.find((x) => x[0] === r)?.[1].split(" (")[0] ?? r;

export const LINES: [string, string][] = [
  ["minute", "Short goal (minute line)"],
  ["long", "Long goal"],
  ["phase", "Age goal (phase line)"],
  ["grow", "Growing buildings (side line)"],
];
export const lineLabel = (l: string) => LINES.find((x) => x[0] === l)?.[1].split(" (")[0] ?? l;

/** Fields that take one of a few words: the words are those the rules hold at the same place. */
const WORD_FIELDS = new Set(["role", "line", "grid", "family", "shop", "dweller", "on", "for", "asks", "does", "ground", "near", "way", "bias", "deco", "branch", "opens", "size", "kind"]);
/** The words the page has a label for, at the places they belong to (offered even when no entry uses them yet). */
const WORDS: Record<string, [string, string][]> = {
  "builds.[].role": ROLES,
  "objectives.[].line": LINES,
  "settings.isoGame.quests.[].line": LINES,
  "builds.[].power.grid": [["steam", "Steam"], ["electric", "Electric"]],
  "items.[].use.family": [["axe", "Axe"], ["pickaxe", "Pickaxe"], ["knife", "Knife"], ["hammer", "Hammer"], ["shovel", "Shovel"]],
  "builds.[].shop": [["cafe", "Café"], ["news", "Newspaper"], ["theatre", "Theatre"]],
};
/** The words the field `name` at `path` may take, or null (free text). */
export function choicesAt(game: unknown, path: readonly string[], name: string): [string, string][] | null {
  if (!WORD_FIELDS.has(name)) return null;
  const out = new Map(WORDS[path.join(".")] ?? []);
  for (const v of examplesAt(game, path)) if (typeof v === "string" && !out.has(v)) out.set(v, v);
  return out.size ? [...out] : null;
}

// ---------- conditions (objectives `when`, research `auto`) ----------

type CondField = { key: string; kind: "number" | "text" | RefKind | "items"; optional?: boolean };
export const CONDITIONS: { type: string; label: string; fields: CondField[] }[] = [
  { type: "produced", label: "Has produced items", fields: [{ key: "item", kind: "item" }, { key: "n", kind: "number" }] },
  { type: "crafted", label: "Has crafted a recipe", fields: [{ key: "recipe", kind: "recipe" }, { key: "n", kind: "number" }] },
  { type: "built", label: "Has built a building", fields: [{ key: "build", kind: "build" }, { key: "n", kind: "number" }] },
  { type: "grown", label: "Units grown on a building", fields: [{ key: "build", kind: "build" }, { key: "n", kind: "number" }, { key: "kind", kind: "text", optional: true }] },
  { type: "population", label: "Population reaches", fields: [{ key: "n", kind: "number" }] },
  { type: "employed", label: "Citizens at work", fields: [{ key: "n", kind: "number" }] },
  { type: "unlocked", label: "Research done", fields: [{ key: "unlock", kind: "unlock" }] },
  { type: "seen", label: "Has seen an ore", fields: [{ key: "item", kind: "item" }] },
  { type: "age", label: "Age reached", fields: [{ key: "n", kind: "number" }] },
  { type: "salvaged", label: "Wreck salvaged", fields: [{ key: "build", kind: "build" }] },
  { type: "stage", label: "Monument stages done", fields: [{ key: "build", kind: "build" }, { key: "n", kind: "number" }] },
  { type: "canal", label: "Canal tiles dug", fields: [{ key: "n", kind: "number" }] },
  { type: "highBridge", label: "High bridge over water (tiles)", fields: [{ key: "n", kind: "number" }] },
  { type: "flags", label: "Beacons on other worlds", fields: [{ key: "n", kind: "number" }] },
  { type: "rate", label: "Production rate", fields: [{ key: "item", kind: "item" }, { key: "perMin", kind: "number" }] },
  { type: "automated", label: "Items brought in automatically", fields: [{ key: "items", kind: "items" }, { key: "perMin", kind: "number" }] },
];
export const conditionOf = (type: unknown) => CONDITIONS.find((c) => c.type === type);

/** A new condition of `type`, keeping what fits from the old one. `first(kind)`: the first choice of a list. */
export function newCondition(type: string, old: Obj, first: (kind: RefKind) => string): Obj {
  const def = conditionOf(type);
  const out: Obj = { type };
  for (const f of def?.fields ?? []) {
    if (f.optional || f.kind === "text") continue;
    const prev = old[f.key];
    if (f.kind === "number") out[f.key] = typeof prev === "number" ? prev : 1;
    else if (f.kind === "items") out[f.key] = Array.isArray(prev) ? prev : [];
    else out[f.key] = typeof prev === "string" ? prev : first(f.kind);
  }
  return out;
}

/** A short English sentence for a condition, for the tables. */
export function conditionText(c: unknown, name: (kind: RefKind, id: string) => string = (_k, id) => id): string {
  if (!isObj(c)) return "—";
  const def = conditionOf(c.type);
  if (!def) return String(c.type ?? "—");
  const bits = def.fields.filter((f) => c[f.key] !== undefined).map((f) => {
    const v = c[f.key];
    if (f.kind === "text") return String(v);
    if (f.kind === "number") return f.key === "n" ? `× ${v}` : `${f.key} ${v}`;
    if (f.kind === "items") return (v as Json[]).map((x) => name("item", String(x))).join(", ");
    return name(f.kind, String(v));
  });
  return `${def.label}: ${bits.join(" ")}`;
}

// ---------- words of the page ----------

/** English labels of the fields (the data itself stays as it is). */
const LABELS: Record<string, string> = {
  id: "Id", name: "Name", text: "Text", description: "Description", version: "Format version",
  age: "Age", ages: "Ages", cost: "Cost", seconds: "Seconds", n: "Count", item: "Item", items: "Items",
  perMin: "Per minute", radius: "Radius (tiles)", needs: "Needs", needsBuilds: "Needs buildings", needsAny: "One of these buildings is enough", group: "Optional researches of its group", sheet: "Plant sheet", label: "Asset label",
  gives: "Gives", hits: "Gestures (bare hand)", regrow: "Grows back after (s)", wild: "Wild plant grows back after (s)",
  also: "Also holds", bonus: "Bonus", find: "Rare find", tool: "Tool", speed: "Speed", tier: "Tier",
  every: "Every", most: "At most", line: "Line", when: "Condition", next: "Next objective", planet: "Planet",
  reveal: "Map revealed (areas)", plans: "Plans (researches drawn)", map: "Map", harvest: "Harvest",
  wants: "Wants", trust: "Trust", distance: "Distance", angle: "Angle (°)", fixed: "Repaired item", kind: "Kind",
  biome: "Biome", home: "Home biome", builds: "Buildings", paths: "Paths", build: "Building", dx: "Offset x", dy: "Offset y",
  x: "x", y: "y", load: "Load", tripSeconds: "Trip (s)", water: "Over water", mult: "Multiplier", cap: "Cap",
  hunger: "Hunger", winter: "Winter", leave: "Citizens may leave", start: "Start", wreck: "Wreck",
  places: "Workers", porters: "Carriers", houses: "Beds", dweller: "Who lives there", dwellerAge: "Age of the home (faster at trades of that age)", capacity: "Capacity", appeal: "Appeal (%)",
  needWater: "Only beside water", townHall: "Town hall (opens the town window)", fire: "Newcomers come to it", seats: "Seats", does: "What people do there", movable: "Can be moved once built", removable: "Can be taken down once built", max: "Maximum", ageUp: "Gives age", stages: "Stages", near: "Near", of: "Of",
  aura: "Aura", rite: "Rite", salvage: "Salvage", power: "Power", grid: "Grid", fuel: "Fuel", sun: "Solar",
  pole: "Pole", arm: "Arm", robots: "Robot carriers", upgrades: "Can become", reconvert: "Reconverts to",
  light: "Light", boost: "Boost", only: "Only these", herd: "Herd", haul: "Haul", school: "School",
  planter: "Planter", sizes: "Sizes by level", grows: "Growth", config: "Shape config", kinds: "Parts", steps: "Steps", target: "Grows on", bias: "Shape", targetFirst: "Targets first", extractor: "Post", workshop: "Workshop", inCap: "Input heap", outCap: "Output heap",
  byCap: "By-product heap", aux: "Extra input", shop: "Shop", fete: "Feast points", flag: "Flag", scout: "Scout",
  areas: "Areas", trader: "Trader", optional: "Optional (side way)", use: "Tool use", family: "Family",
  more: "More", reach: "Reach", color: "Colour", stack: "Stack size", effects: "Effects", auto: "Given automatically when",
  carry: "Carrier load", bag: "Bag slots", walk: "Walk faster (share)", posts: "Posts faster (share)",
  bridge: "Bridge (wood per water tile)", ores: "Ores opened", fed: "Fed village", slow: "Slow", bridgeMax: "Bridge max (tiles)",
  builders: "Builders faster (×)", towns: "Second towns", foods: "Foods", names: "Citizen names",
  pathKinds: "Path kinds", monthNames: "Month names", seasonNames: "Season names", vein: "Vein (label prefix)",
  fewCode: "Refusal text code", regrowPerMin: "Regrows per minute", restPerMin: "Rest per minute", grow: "Grows in (s)",
  winterStop: "Stops in winter", in: "Inputs", out: "Outputs", deep: "Per deeper level", rain: "Rain", fog: "Fog",
  snow: "Snow", field: "Fields", chance: "Chance", noRain: "No rain", coldNights: "Cold nights", travel: "Travel",
  cargo: "Cargo", flightFuel: "Fuel per flight", flightCargo: "Cargo per flight", launch: "Launch", levels: "Building levels",
  beds: "Beds", relics: "Relics", parts: "Parts", neighbours: "Neighbours", links: "Links",
  townLevels: "Town levels", levelCosts: "Level costs", difficulties: "Difficulties", skills: "Skills", weather: "Weather",
  biomes: "Biomes", planets: "Planets", orders: "Orders", settings: "Settings", texts: "Texts", type: "Type",
  isoGame: "ISO game only", highBridge: "High bridge", canal: "Canal", viaduct: "Great viaduct", quests: "Water and beacon quests",
  after: "Comes after objective", transport: "Only with town transport", wideAge: "Wide canals from age", deck: "Deck height (levels)",
};

/** "flightCargo" -> "Flight cargo" when no label is written. */
export function labelOf(key: string): string {
  if (LABELS[key]) return LABELS[key];
  const words = key.replace(/_/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** One short line for a value, for the tables of the generic sections. */
export function summary(v: unknown, max = 60): string {
  let s: string;
  if (v === null || v === undefined) s = "—";
  else if (Array.isArray(v)) s = v.every(isStack) && v.length ? v.map((x) => `${(x as Obj).n} ${(x as Obj).id}`).join(", ") : v.map((x) => isObj(x) ? (x.id ?? x.name ?? "{…}") : String(x)).join(", ");
  else if (isObj(v)) s = Object.entries(v).map(([k, x]) => `${k}: ${isObj(x) || Array.isArray(x) ? "…" : x}`).join(", ");
  else if (typeof v === "boolean") s = v ? "yes" : "no";
  else s = String(v);
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** Objects whose keys are names (not fields): entries are added by name and share one shape. */
export const DICTS = new Set(["texts", "settings.pathKinds", "weather"]);
export const isDict = (path: readonly string[]) => DICTS.has(path.join("."));

/**
 * A new value for the place `path`, shaped like what the game already has there: an object gets the fields
 * every other one has, lists start empty, words and numbers are copied from the first example.
 */
export function blankFor(game: unknown, path: readonly string[], example?: Json): Json {
  const sample = example ?? examplesAt(game, path).find((v) => v !== null) ?? "";
  // pairs of numbers (a distance: from, to) are kept; other lists start empty
  if (Array.isArray(sample)) return sample.every((x) => typeof x === "number") ? [...sample] : [];
  if (!isObj(sample)) return sample;
  const out: Obj = {};
  for (const f of fieldsAt(game, path)) {
    if (f.count < f.total) continue;
    const nullable = examplesAt(game, [...path, f.key]).includes(null);
    out[f.key] = nullable && f.example === null ? null : blankFor(game, [...path, f.key], f.example);
  }
  return out;
}

/** The next free number id of a list (ages, town levels). */
export const nextNumberId = (rows: readonly unknown[]): number =>
  1 + Math.max(0, ...rows.map((r) => isObj(r) && typeof r.id === "number" ? r.id : 0));

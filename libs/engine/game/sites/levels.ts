/**
 * The levels of a building (2 then 3), where it stands: it keeps its people, its stock and its settings.
 * The rules give one gain for each family (`levels`) and the materials of each age (`levelCosts`); the
 * reader writes on every build what each of its levels gives, so no build is described by hand. Pure.
 */
import { counted } from "../growing/free.ts";
import { isObject } from "../../core/json.ts";
import type { Reader } from "../rules/reader.ts";
import type { BuildDef, Placed, Rules, Stack, ExtractorDef, PlanterDef } from "../types.ts";

/** What the rules say: the bonus of levels 2 and 3 for each family, and the builds that stop sooner. */
export interface LevelRules {
  /** Posts and workshops work this much faster (0.25 = 25 %). */
  speed: number[];
  /** Depots hold this much more (0.5 = 50 %). */
  capacity: number[];
  /** Homes and houses hold this many more people. */
  beds: number[];
  /** The top level of a build (1: it has no level). */
  except?: Record<string, number>;
}

/** The materials a level of this age costs (`id` is the age). Level 3 pays them twice. */
export interface LevelCost {
  id: string;
  cost: Stack[];
}

/** One level of one build: what it asks and what the building then has in all. */
export interface BuildLevel {
  level: number;
  age: number;
  cost: Stack[];
  /** "size": `bonus` is the units a growing building may then have in all. */
  gain: "speed" | "capacity" | "beds" | "size";
  bonus: number;
  /** A home that rises in size: the beds its level adds as well. */
  beds?: number;
}

export const TOP_LEVEL = 3;

const FAMILY: Partial<Record<BuildDef["role"], "speed" | "capacity" | "beds">> = { post: "speed", workshop: "speed", depot: "capacity", home: "beds", house: "beds" };

export function readLevels(r: Reader, v: unknown): LevelRules | undefined {
  if (v === undefined) return undefined;
  if (!isObject(v)) {
    r.bad("levels", "expected an object");
    return undefined;
  }
  const pair = (x: unknown, w: string) => r.list(x, w).map((n, i) => r.num(n, `${w}[${i}]`, 0, 0, 20));
  const out: LevelRules = { speed: pair(v.speed, "levels.speed"), capacity: pair(v.capacity, "levels.capacity"), beds: pair(v.beds, "levels.beds") };
  if (isObject(v.except)) out.except = Object.fromEntries(Object.entries(v.except).map(([k, n]) => [k, Math.floor(r.num(n, `levels.except.${k}`, 1, 1, TOP_LEVEL))]));
  return out;
}

export function readLevelCosts(r: Reader, v: unknown, itemIds: Set<string>): LevelCost[] {
  return r.list(v, "levelCosts").flatMap((e, i) => {
    const w = `levelCosts[${i}]`;
    if (!isObject(e)) {
      r.bad(w, "expected an object");
      return [];
    }
    return [{ id: r.str(e.id, `${w}.id`), cost: r.stacks(e.cost, `${w}.cost`, itemIds) }];
  });
}

/** Writes `levels` on every build that may rise: level n asks the age of the build plus n - 1. */
export function setLevels(builds: BuildDef[], rules: LevelRules | undefined, costs: LevelCost[]) {
  if (!rules || !costs.length) return;
  const top = Math.max(...costs.map((c) => Number(c.id)));
  for (const def of builds) {
    // a growing building with `sizes` rises in size; one that lodges gets the beds of its level too
    const sizes = def.grows?.sizes, lodges = !!def.grows && !!def.houses;
    const gain = sizes ? "size" : lodges ? "beds" : FAMILY[def.role];
    if (!gain || def.ageUp !== undefined || def.shop || def.salvage || def.robots) continue;
    const list: BuildLevel[] = [];
    for (let level = 2; level <= (rules.except?.[def.id] ?? sizes?.length ?? TOP_LEVEL); level++) {
      const age = Math.min(top, def.age + level - 1);
      const cost = costs.find((c) => Number(c.id) === age)?.cost;
      const bonus = gain === "size" ? sizes![level - 1] : rules[gain][level - 2];
      if (!cost || !bonus) break;
      const beds = gain === "size" && lodges ? rules.beds[level - 2] : 0;
      list.push({ level, age, bonus, gain, cost: cost.map((c) => ({ id: c.id, n: c.n * (level - 1) })), ...(beds ? { beds } : {}) });
    }
    if (list.length) def.levels = list;
  }
}

export const levelOf = (p: Placed): number => p.level ?? 1;

/**
 * The level a building counts as: its own, and for a growing building that rises in size at least the one that what it
 * has grown and ordered needs (an older save keeps everything).
 */
export function standingLevel(def: BuildDef | undefined, p: Placed): number {
  const sizes = def?.levels?.[0]?.gain === "size" ? def.grows!.sizes! : undefined;
  if (!sizes) return levelOf(p);
  const has = counted(def!.grows, [...p.grow?.done ?? [], ...p.grow?.order?.units ?? []]);
  const needs = sizes.findIndex((n) => n >= has);
  return Math.max(levelOf(p), needs < 0 ? sizes.length : needs + 1);
}

/** The units a growing building may have in all now. */
export function sizeOf(def: BuildDef | undefined, p: Placed): number {
  const g = def?.grows;
  if (!g) return 0;
  return def.levels?.[0]?.gain === "size" ? g.sizes![Math.min(standingLevel(def, p), def.levels.length + 1) - 1] : g.max;
}

/** The level this building stands at (nothing at level 1). */
const current = (def: BuildDef | undefined, p: Placed): BuildLevel | undefined => def?.levels?.[levelOf(p) - 2];

/** The level it may get next, or undefined when it is at the top (or has none). */
export const nextLevel = (def: BuildDef | undefined, p: Placed): BuildLevel | undefined => def?.levels?.[standingLevel(def, p) - 1];

/** 1, or 1.25 / 1.5 for a post or a workshop that rose. */
export const levelSpeed = (def: BuildDef | undefined, p: Placed): number => {
  const l = current(def, p);
  return l?.gain === "speed" ? 1 + l.bonus : 1;
};

/** The extractor of a post as it stands: a part of a growing building reaches farther with its units. */
export function extractorOf(def: BuildDef | undefined, p: Placed | undefined): ExtractorDef | undefined {
  const ex = def?.extractor;
  return ex && p?.part?.radius ? { ...ex, radius: ex.radius + p.part.radius } : ex;
}

/** The planter of a nursery as it stands: the same, for a part that plants. */
export function planterOf(def: BuildDef | undefined, p: Placed | undefined): PlanterDef | undefined {
  const pl = def?.planter;
  return pl && p?.part?.radius ? { ...pl, radius: pl.radius + p.part.radius } : pl;
}

/** Places for the items of one age (`Infinity`: for any item), or for the listed things only. */
export interface AgeCapacity {
  /** `Infinity` when `accepts` is said. */
  age: number;
  places: number;
  /** The only things these places hold (`KindRule.accepts`). */
  accepts?: readonly string[];
}

/** What grown units add to a storage, in all and by age. */
interface Grown {
  def: BuildDef | undefined;
  more: number;
  places: [age: number | undefined, places: number, accepts?: string[]][];
  /** `capacityByAge`, for this base capacity. */
  byAge?: { base: number; bonus: number; list: AgeCapacity[] };
}
const GROWN = new WeakMap<object, Grown>();
/** Worked out once for each list of units (a list is replaced when a unit is added or removed, never changed in place). */
function grownPlaces(def: BuildDef | undefined, p: Placed): Grown | null {
  const done = p.grow?.done;
  if (!done?.length) return null;
  let known = GROWN.get(done);
  if (known?.def !== def || !known) {
    known = { def, more: 0, places: [] };
    for (const u of done) {
      const kind = def?.grows?.kinds.find((k) => k.id === u.kind), places = (kind?.gives?.capacity ?? 0) * u.n;
      if (places) known.places.push([kind!.gives!.storeAge, places, kind!.accepts]);
      known.more += places;
    }
    GROWN.set(done, known);
  }
  return known;
}

/** Pieces a depot holds, with its level and the bonus of its quarter. */
export const capacityOf = (def: BuildDef | undefined, p: Placed): number => Math.round(builtCapacity(def, p) * (p.grow?.room ?? 1));

const builtCapacity = (def: BuildDef | undefined, p: Placed): number => {
  const l = current(def, p);
  // and what a growing reserve has grown (growing.ts, growGives)
  const more = grownPlaces(def, p)?.more ?? 0;
  return Math.round((def?.capacity ?? 0) * (l?.gain === "capacity" ? 1 + l.bonus : 1)) + more;
};

/** Beds added by the level of a home: the level really bought, whatever size it stands at. */
export const levelBeds = (def: BuildDef | undefined, p: Placed): number => {
  const l = current(def, p);
  return l?.gain === "beds" ? l.bonus : l?.beds ?? 0;
};

/**
 * The places of a storage by the age of what they hold (`itemAge`, that age only), oldest first: its base capacity at the build's
 * `storeAge` and each grown unit at its own. `Infinity`: places for any item.
 */
export function capacityByAge(def: BuildDef | undefined, p: Placed): readonly AgeCapacity[] {
  const out = new Map<number, number>();
  const add = (age: number | undefined, places: number) => places > 0 && out.set(age ?? Infinity, (out.get(age ?? Infinity) ?? 0) + places);
  const grown = grownPlaces(def, p), base = builtCapacity(def, p) - (grown?.more ?? 0), bonus = p.grow?.room ?? 1;
  if (grown?.byAge?.base === base && grown.byAge.bonus === bonus) return grown.byAge.list;
  const own = new Map<readonly string[], number>();
  for (const [age, places, accepts] of grown?.places ?? []) accepts ? own.set(accepts, (own.get(accepts) ?? 0) + places) : add(age, places);
  add(def?.storeAge, base);
  // the places for listed things first, then the oldest ages
  const list: AgeCapacity[] = [...[...own].map(([accepts, places]) => ({ age: Infinity, places, accepts })), ...[...out].map(([age, places]) => ({ age, places })).sort((a, b) => a.age - b.age)];
  if (bonus !== 1) for (const x of list) x.places = Math.round(x.places * bonus);
  if (grown) grown.byAge = { base, bonus, list };
  return list;
}

const ITEM_AGES = new WeakMap<Rules, Map<string, number>>();

/**
 * The age of an item: the later of the age of the file that defines it and the earliest age at which it can be got (a
 * plant or a vein, a recipe, a workshop, a post), with the researches and the things each way asks for. An `age`
 * written on the item wins.
 */
export function itemAge(rules: Rules, item: string): number {
  let ages = ITEM_AGES.get(rules);
  if (!ages) ITEM_AGES.set(rules, ages = itemAges(rules));
  const known = ages.get(item);
  if (known !== undefined) return known;
  const def = rules.items.find((i) => i.id === item);
  return def?.age ?? def?.fileAge ?? 1;
}

function itemAges(rules: Rules): Map<string, number> {
  const unlocks = new Map(rules.unlocks.map((u) => [u.id, u])), seen = new Map<string, number>();
  const unlockAge = (id: string): number => {
    let age = seen.get(id);
    if (age !== undefined) return age;
    const u = unlocks.get(id);
    seen.set(id, 1);
    // a research with no age of its own waits for what it needs, and opens nothing older than its builds
    const opens = (u?.effects.builds ?? []).flatMap((b) => rules.builds.find((q) => q.id === b)?.age ?? []);
    age = Math.max(u?.age ?? (opens.length ? Math.min(...opens) : 1), ...(u?.needs ?? []).map(unlockAge));
    seen.set(id, age);
    return age;
  };
  const buildAge = (b: BuildDef): number => {
    const opening = rules.unlocks.filter((u) => u.effects.builds?.includes(b.id)).map((u) => unlockAge(u.id));
    return Math.max(b.age, opening.length ? Math.min(...opening) : 1);
  };
  const builds = new Map(rules.builds.map((b) => [b.id, b]));
  const out = new Map<string, number>();
  let changed = true;
  const defs = new Map(rules.items.map((i) => [i.id, i]));
  const offer = (id: string, got: number) => {
    const def = defs.get(id), age = def?.age ?? Math.max(got, def?.fileAge ?? 1);
    if (age >= (out.get(id) ?? Infinity)) return;
    out.set(id, age);
    changed = true;
  };
  // by hand: a vein whose ore a research opens waits for it
  const vein = (id: string) => {
    const opening = rules.unlocks.filter((u) => u.effects.ores?.includes(id)).map((u) => unlockAge(u.id));
    return opening.length ? Math.min(...opening) : 1;
  };
  for (const h of rules.harvest) for (const got of [h.gives, h.also]) if (got) offer(got.id, vein(got.id));
  for (const b of rules.builds) if (b.extractor) offer(b.extractor.item, Math.max(buildAge(b), vein(b.extractor.item)));
  for (const p of rules.parts ?? []) offer(p.item, 1);
  const after = (inputs: { id: string }[]) => Math.max(1, ...inputs.map((s) => out.get(s.id) ?? Infinity));
  while (changed) {
    changed = false;
    for (const r of rules.recipes) {
      const at = builds.get(r.at);
      offer(r.out.id, Math.max(after(r.in), r.needs ? unlockAge(r.needs) : 1, at ? buildAge(at) : 1));
    }
    for (const b of rules.builds) {
      if (!b.workshop) continue;
      for (const o of b.workshop.out) offer(o.id, Math.max(after(b.workshop.in), buildAge(b)));
    }
  }
  return out;
}

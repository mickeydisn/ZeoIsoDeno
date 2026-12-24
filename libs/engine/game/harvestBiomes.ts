/**
 * Where what a harvest rule gathers is found: the assets the rule wins (`harvestRuleFor`) and, on each
 * world, the biomes of each and how often. Home is the map Iso game 2 plays on, as a new game draws it;
 * each planet its own map. The animals are not placed by biomes (nourriture.ts). Pure.
 */
import { checkModel, checkSheet } from "../asset/voxelEnv/conf.ts";
import { meadows } from "../generator/map/meadows.ts";
import type { PlantFiles } from "../generator/map/plants.ts";
import { type MapSpread, mapSpread, type SpreadBiome } from "../generator/map/spread.ts";
import { stocked } from "../generator/map/stocked.ts";
import type { MapConf } from "../generator/map/types.ts";
import { HOME, rulesOn } from "./planets.ts";
import { harvestRuleFor } from "./rules.ts";
import type { HarvestRule, Rules } from "./types.ts";

/** The map of the home world (the same as `START_MAP` of registry/gameUse.ts; a test compares). */
export const HOME_MAP = "bois-vallee";

export interface World {
  /** "home" or the id of a planet. */
  id: string;
  name: string;
  map: string;
  spread: MapSpread;
}

/** The home world and the planets of the rules; a world whose map is not there is left out. */
export function worldsOf(rules: Pick<Rules, "planets">, maps: Record<string, MapConf>): World[] {
  const out: World[] = [], home = maps[HOME_MAP];
  if (home) {
    // a new game's land has a few rows more (lands.ts): loose stones, bushes, mountain pines, wheat and flax
    const stock = { ...home, items: stocked(home) };
    out.push({ id: HOME, name: "Home", map: HOME_MAP, spread: mapSpread({ ...home, items: meadows(stock) }) });
  }
  for (const p of rules.planets ?? []) {
    const conf = maps[p.map];
    if (conf) out.push({ id: p.id, name: p.name, map: p.map, spread: mapSpread(conf) });
  }
  return out;
}

/** The labels of each sheet that the game can put on a map (the same test as `plantKinds`). */
export function sheetLabels(files: PlantFiles): Map<string, string[]> {
  const models = new Set(Object.entries(files.models).filter(([, t]) => !checkModel(JSON.parse(t)).problems.length).map(([name]) => name));
  return new Map(Object.entries(files.sheets).map(([sheet, text]) =>
    [sheet, checkSheet(JSON.parse(text)).conf.rows.filter((r) => !r.off && models.has(r.model)).map((r) => r.label)]
  ));
}

export interface BiomeShare extends SpreadBiome {
  /** Share of the tiles (plant) or of the deposit squares (ore), 0 to 1; null: only at the water's edge, no number. */
  share: number | null;
}

export interface Spread {
  kind: "plant" | "ore";
  /** From the most to the least. Empty: not on this map. */
  biomes: BiomeShare[];
  /** Every land biome of the map has it. */
  all: boolean;
}

/** One label on one world (or the sum of several labels). */
export function spreadOf(world: World, labels: string[]): Spread {
  const s = world.spread, ore = labels.some((l) => s.ores.has(l));
  const from = ore ? s.ores : s.plants;
  const biomes: BiomeShare[] = [];
  for (const b of s.land) {
    const values = labels.flatMap((l) => from.get(l)?.get(b.id) ?? []);
    // the sizes of one ore share its patches: they are not added
    const share = ore ? Math.max(0, ...values) : values.reduce((n, v) => n + v, 0);
    if (share > 0) biomes.push({ ...b, share });
  }
  biomes.sort((a, b) => b.share! - a.share! || a.name.localeCompare(b.name));
  const all = biomes.length > 0 && biomes.length === s.land.length;
  const shore = labels.flatMap((l) => s.shore.get(l) ?? [])[0];
  if (shore && !biomes.some((b) => b.id === shore.id)) biomes.push({ ...shore, share: null });
  return { kind: ore ? "ore" : "plant", biomes, all };
}

export interface Grown {
  label: string;
  home: Spread;
}

export interface Elsewhere {
  id: string;
  name: string;
  map: string;
  /** All the rule's assets of this world together. */
  spread: Spread;
}

export interface HarvestPlaces {
  /** Set when the game places them itself, whatever the biome: what it does, in words. */
  placed?: string;
  assets: Grown[];
  /** All the assets together, on the home map. */
  total: Spread;
  elsewhere: Elsewhere[];
  /** Planets where some of these assets give another thing (their own rule). */
  replaced: { name: string; gives: string | null }[];
  /** Labels the rule's `*` or sheet matches but a more precise rule takes. */
  taken: string[];
}

const HERD = "Wild herds, whatever the biome and on every world: about one square of 10 × 10 tiles in two holds 3 to 6 beasts";
const PLACED: Record<string, string> = {
  faune_gibier: `${HERD}; the others give meat.`,
  faune_peau: `${HERD}; every third beast of a herd gives hides.`,
};

const matches = (rule: HarvestRule, label: string) => !rule.label || (rule.label.endsWith("*") ? label.startsWith(rule.label.slice(0, -1)) : label === rule.label);

/** The places of a home rule (`rule` is one of `rules.harvest`). */
export function harvestPlaces(rules: Rules, rule: HarvestRule, worlds: World[], labels: Map<string, string[]>): HarvestPlaces {
  const none: Spread = { kind: "plant", biomes: [], all: false };
  if (rule.sheet === "Faune") return { placed: PLACED[rule.label ?? ""] ?? HERD + ".", assets: [], total: none, elsewhere: [], replaced: [], taken: [] };
  const matched = (labels.get(rule.sheet) ?? []).filter((l) => matches(rule, l));
  const own = matched.filter((l) => harvestRuleFor(rules, rule.sheet, l) === rule);
  const home = worlds.find((w) => w.id === HOME);
  const elsewhere: Elsewhere[] = [], replaced: HarvestPlaces["replaced"] = [];
  for (const world of worlds) {
    if (world.id === HOME) continue;
    const there = rulesOn(rules, world.id);
    const kept = own.filter((l) => harvestRuleFor(there, rule.sheet, l) === rule);
    const spread = spreadOf(world, kept);
    if (spread.biomes.length) elsewhere.push({ id: world.id, name: world.name, map: world.map, spread });
    const other = own.find((l) => !kept.includes(l) && spreadOf(world, [l]).biomes.length);
    if (other) replaced.push({ name: world.name, gives: harvestRuleFor(there, rule.sheet, other)!.gives?.id ?? null });
  }
  return {
    assets: own.map((label) => ({ label, home: home ? spreadOf(home, [label]) : none })),
    total: home ? spreadOf(home, own) : none,
    elsewhere,
    replaced,
    taken: matched.filter((l) => !own.includes(l)),
  };
}

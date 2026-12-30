/**
 * Which game uses an asset, worked out from what the game reads: its rules, its sheets, its maps, its
 * figures. Nothing here is a list of assets written by hand: a new rule or a new sheet changes the answer by itself.
 *
 *   const use = gameUse(reads);          // reads: libs/server/asset/gameUse.ts
 *   use.models["gare"]                   // ["game-iso2"]
 *
 * The page's side (selector, badges) is libs/web/gameFilter.ts. Pure.
 */
import { type GameId, GAMES } from "./games.ts";
import { isLifeSheet, lifeBuildings, lifeNature } from "./lifeSheets.ts";
import type { TypeAssetGroupConfig } from "../asset/sheetConfig.ts";
import { plantPicture } from "../asset/isoLife/land/trees.ts";
import type { BuildDef, ItemDef } from "../game/types.ts";
import type { MapConf } from "../generator/map/types.ts";
import { type PlantFiles, plantKinds } from "../generator/map/plants/plants.ts";
import { PLACEABLES } from "../generator/voxelBuilding/placeable/placeableData.ts";
import { ruleModels } from "../generator/voxelBuilding/placeable/ruleModels.ts";
import { singleGroup } from "../generator/voxelBuilding/singleSheet.ts";

/** Asset -> the games that use it, in the order of GAMES. An asset not listed: no game. */
export type Use = Record<string, GameId[]>;

/** The map config Iso game 2 starts on (a test compares it with the page). */
export const START_MAP = "bois-vallee";

export interface GameReads {
  /** The rules of Iso game 2. */
  rules: { builds: BuildDef[]; items: ItemDef[]; planets?: { map: string }[] };
  /** The Asset Manager's groups (Iso game 2 reads them all). */
  sheets: TypeAssetGroupConfig[];
  maps: Record<string, MapConf>;
  plants: PlantFiles;
}

/** A person or an animal of a game. */
export interface Figure {
  id: string;
  game: GameId;
  kind: "people" | "animals";
  label: string;
  /** Its sheet in the Asset Manager. */
  group: string;
}

export interface GameUse {
  /** The voxel models of Voxel Building (PLACEABLES). */
  models: Use;
  /** The groups of the Asset Manager. */
  sheets: Use;
  /** The rows of the Voxel Environment's sheets. */
  plants: Use;
  figures: Figure[];
  /** The things of Iso game 2 that are code and whole sheets: vehicles, bridges, works (Voxel Building shows them). */
  life: string[];
  /** The same for its trees, stones, ground and water. */
  nature: string[];
}

class Uses {
  private found = new Map<string, Set<GameId>>();
  add(game: GameId, ids: Iterable<string>): this {
    for (const id of ids) this.found.set(id, (this.found.get(id) ?? new Set()).add(game));
    return this;
  }
  get all(): Use {
    return Object.fromEntries([...this.found].map(([id, games]) => [id, GAMES.filter((g) => games.has(g))]));
  }
}

const labelsOf = (g: TypeAssetGroupConfig) => g.images.map((i) => i.label);
const nice = (s: string) => (s[0].toUpperCase() + s.slice(1)).replaceAll("_", " ");

/** The maps of a game that goes on to the planets of the rules. */
const mapsOf = (r: GameReads) => [START_MAP, ...(r.rules.planets ?? []).map((p) => p.map)].flatMap((m) => r.maps[m] ?? []);

/** Grounds of every look (grass, sand, bare, snow): the picture of a plant follows them. */
const GROUNDS = [[110, 150, 70], [225, 200, 140], [120, 120, 120], [250, 250, 250]];

/** Does Iso game 2 show the voxel sheet of this plant itself, somewhere (else a drawn tree or rock of isoLife)? */
const keptByIso2 = (label: string): boolean =>
  GROUNDS.some((ground) => Array.from({ length: 24 }, (_, i) => plantPicture(label, i, i * 3, ground)).some((p) => p === label));

const SEX: Record<string, string> = { m: "man", f: "woman" };

function figures(r: GameReads): Figure[] {
  return r.sheets.flatMap((g): Figure[] => {
    const [, kind, name, sex] = /^life_(man|beast|vox)_([a-z]+)(?:_([fm]))?$/.exec(g.group) ?? [];
    if (!kind) return [];
    const who = name === "none" ? "no trade" : name;
    return [{ id: `iso2:${g.group.slice(5)}`, game: "game-iso2", kind: kind === "beast" ? "animals" : "people", label: sex ? `${nice(who)}, ${SEX[sex]}` : kind === "vox" ? `${nice(who)}, voxel` : nice(who), group: g.group }];
  });
}

export function gameUse(r: GameReads): GameUse {
  const shown = ruleModels(r.rules.builds, r.rules.items).map((m) => m.model);
  const labels = new Set(r.sheets.flatMap(labelsOf)), isLabel = (l: string) => labels.has(l);
  const models = new Uses()
    .add("game-iso2", shown.filter((m) => isLabel(`bld_${m}`)))
    .add("game-iso2", PLACEABLES.map((p) => p.id).filter((id) => isLabel(`veh_${id}`)));

  const grown = mapsOf(r).flatMap((conf) => plantKinds(conf, r.plants)).flatMap((k) => k?.label ?? []);
  const plants = new Uses().add("game-iso2", grown.filter(keptByIso2));

  const kept = new Set(Object.entries(plants.all).filter(([, games]) => games.includes("game-iso2")).map(([l]) => l));
  const sheets = new Uses()
    .add("game-iso2", shown.map(singleGroup))
    .add("game-iso2", r.sheets.filter((g) => isLifeSheet(g) || labelsOf(g).some((l) => kept.has(l))).map((g) => g.group));

  return {
    models: models.all,
    sheets: sheets.all,
    plants: plants.all,
    figures: figures(r),
    life: lifeBuildings(r.sheets),
    nature: lifeNature(r.sheets),
  };
}

/**
 * The four folders of configs of the buildings read together: every graph, kit and building checked, then every
 * building assembled. The server (from the config store), the 3D world (from the server) and the tests read them here.
 * Pure: `files` are parsed JSON by name.
 */
import { checkKit } from "../../../asset/voxelBuilding/conf.ts";
import type { LookConf } from "../../../asset/voxelBuilding/types.ts";
import type { BuildingConfig } from "../types.ts";
import { assembleBuilding, assembleLook, type BuildingParts } from "./assemble.ts";
import { checkBuilding, type Checked, checkGraph, checkKit2d } from "./conf.ts";
import type { BuildingRecipe } from "./types.ts";

type Raw = Record<string, unknown>;
export interface BuildingFiles {
  graphs: Raw;
  kits: Raw;
  kits3d: Raw;
  buildings: Raw;
}

export interface BuildingLibrary {
  parts: BuildingParts;
  /** The buildings as saved. */
  recipes: Record<string, BuildingRecipe>;
  /** The buildings as the generator reads them. */
  configs: Record<string, BuildingConfig>;
  /** The 3D drawing of the buildings that have one. */
  looks: Record<string, LookConf>;
  /** What is wrong, one line each: "building shed_a: ...". */
  problems: string[];
}

export function readLibrary(files: BuildingFiles): BuildingLibrary {
  const problems: string[] = [];
  /** The files that can be read; one with a problem is kept, and told. */
  const read = <T>(what: string, raw: Raw, check: (v: unknown) => Checked<T>): Record<string, T> =>
    Object.fromEntries(Object.entries(raw).map(([name, v]) => {
      const { conf, problems: p } = check(v);
      problems.push(...p.map((x) => `${what} ${name}: ${x}`));
      return [name, conf];
    }));
  const parts: BuildingParts = {
    graphs: read("graph", files.graphs, checkGraph),
    kits: read("2D kit", files.kits, checkKit2d),
    kits3d: read("3D kit", files.kits3d, checkKit),
  };
  const recipes = read("building", files.buildings, checkBuilding);
  const configs: Record<string, BuildingConfig> = {}, looks: Record<string, LookConf> = {};
  for (const [name, b] of Object.entries(recipes)) {
    const flat = assembleBuilding(name, b, parts), solid = assembleLook(name, b, parts);
    if (flat.config) configs[name] = flat.config;
    if (solid.look && !solid.problems.length) looks[name] = solid.look;
    problems.push(...[...flat.problems, ...solid.problems].map((x) => `building ${name}: ${x}`));
  }
  return { parts, recipes, configs, looks, problems };
}

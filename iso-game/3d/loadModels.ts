/// <reference lib="dom" />
/**
 * Reads what the 3D world is drawn with, from the editors' APIs: the plants (Voxel Environment), the buildings
 * (Building Config) and the towns (City Config Editor). What cannot be read is left out: cones, blocks, default town.
 */
import { type BuildingFiles, readLibrary } from "@iso-engine/generator/building/assemble/library.ts";
import { checkModel } from "@iso-engine/asset/voxelEnv/conf.ts";
import { checkCityConf, type CityConf } from "@iso-engine/generator/city/conf.ts";
import type { VoxelData } from "./buildings.ts";
import type { ChunkWorld } from "./chunks.ts";
import { Flora, type VoxelEnvFiles } from "./flora.ts";

const VOXEL_API = "/asset-voxel-env/api/state";
const BUILDING_API = "/building-config/api/state";
const CITY_API = "/generator-city/api/state";

type Texts = Record<string, string>;

/** What the server gives of the buildings (libs/server/building/buildings.ts), by name. */
type BuildingState = BuildingFiles & { envModels: Record<string, unknown> };

/** The buildings put together, as the worker's data; a bad file is left out. */
export function voxelData(files: BuildingState): VoxelData {
  const { parts, configs, looks, problems } = readLibrary(files);
  if (problems.length) console.warn("3D buildings:", problems);
  // every building drawn in 3D but the template (default)
  const { default: _template, ...drawn } = looks;
  const envModels = Object.fromEntries(
    Object.entries(files.envModels).map(([n, v]) => [n, checkModel(v)] as const).filter(([, r]) => !r.problems.length).map(([n, r]) => [n, r.conf]),
  );
  return { looks: drawn, kits: parts.kits3d, envModels, buildings: configs };
}

async function read<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return await r.json();
}

/** Gives the world its models, and returns the towns by name. */
export async function loadModels(world: ChunkWorld): Promise<Record<string, CityConf>> {
  const towns: Record<string, CityConf> = {};
  const attempt = async (what: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      console.warn(`${what} not loaded.`, e);
    }
  };
  await Promise.all([
    attempt("Vegetation (cones instead)", async () => {
      const flora = new Flora(await read<VoxelEnvFiles>(VOXEL_API));
      world.setFlora(flora);
      if (flora.problems.length) console.warn("Vegetation:", flora.problems);
    }),
    attempt("3D buildings (blocks instead)", async () => {
      world.voxel = voxelData(await read(BUILDING_API));
    }),
    attempt("Towns (default city only)", async () => {
      const { configs } = await read<{ configs: Texts }>(CITY_API);
      for (const [name, text] of Object.entries(configs)) {
        const r = checkCityConf(JSON.parse(text));
        if (!r.problems.length) towns[name] = r.conf;
      }
    }),
  ]);
  return towns;
}

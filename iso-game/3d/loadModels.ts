/// <reference lib="dom" />
/**
 * Reads what the 3D world is drawn with, from the editors' APIs: the plants (Voxel Environment), the buildings
 * (Voxel Building) and the towns (City Config Editor). What cannot be read is left out: cones, blocks, default town.
 */
import { checkKit, checkLook } from "@iso-engine/asset/voxelBuilding/conf.ts";
import { checkModel } from "@iso-engine/asset/voxelEnv/conf.ts";
import { checkCityConf, type CityConf } from "@iso-engine/generator/city/conf.ts";
import type { VoxelData } from "./buildings.ts";
import type { ChunkWorld } from "./chunks.ts";
import { Flora, type VoxelEnvFiles } from "./flora.ts";

const VOXEL_API = "/asset-voxel-env/api/state";
const BUILDING_API = "/asset-voxel-building/api/state";
const CITY_API = "/generator-city/api/state";

type Texts = Record<string, string>;

/** The Voxel Building files (texts) as the worker's data; a bad file is left out. */
export function voxelData(files: { looks: Texts; kits: Texts; envModels: Texts; buildings: Texts }): VoxelData {
  const d: VoxelData = { looks: {}, kits: {}, envModels: {}, buildings: {} };
  const each = (texts: Texts, put: (name: string, v: unknown) => void) => {
    for (const [name, text] of Object.entries(texts)) {
      try {
        put(name, JSON.parse(text));
      } catch {
        console.warn(`3D buildings: ${name} unreadable`);
      }
    }
  };
  each(files.kits, (n, v) => {
    const r = checkKit(v);
    if (!r.problems.length) d.kits[n] = r.conf;
  });
  each(files.envModels, (n, v) => {
    const r = checkModel(v);
    if (!r.problems.length) d.envModels[n] = r.conf;
  });
  each(files.buildings, (n, v) => (d.buildings[n] = v as VoxelData["buildings"][string]));
  // every look but the template (default), whose kits are all there
  each(files.looks, (n, v) => {
    const r = checkLook(v);
    const kits = [...Object.values(r.conf.layers), ...Object.values(r.conf.tiles)].map((l) => l.kit).filter(Boolean);
    if (n !== "default" && !r.problems.length && kits.every((k) => d.kits[k!])) d.looks[n] = r.conf;
  });
  return d;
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

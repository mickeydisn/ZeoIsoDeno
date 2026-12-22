/**
 * Voxel Environment config files on the server: iso-config/asset-voxel-env/models/*.json and
 * sheets/*.json (format: @iso-engine/asset/voxelEnv/conf.ts). Read by the Voxel Environment
 * editor (apps/asset-voxel-env/configFiles.ts), the Voxel Building editor and the 3D world.
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../webApp.ts";
import { ASSET_CONF_NAME, VOXEL_ENV_MODELS_DIR, VOXEL_ENV_SHEETS_DIR } from "@iso-engine/config/paths.ts";
import { readAssetConfFiles } from "../asset/assetConfigFiles.ts";

export const VOXEL_ENV_API = "/asset-voxel-env/api";
const MODELS_ABS = pathFrom(import.meta.url, `../../../${VOXEL_ENV_MODELS_DIR}`);
const SHEETS_ABS = pathFrom(import.meta.url, `../../../${VOXEL_ENV_SHEETS_DIR}`);

/** Every JSON config of a folder as text, by name, sorted. */
export async function readFolder(dir: string): Promise<Record<string, string>> {
  await Deno.mkdir(dir, { recursive: true });
  const names: string[] = [];
  for await (const e of Deno.readDir(dir)) {
    if (e.isFile && e.name.endsWith(".json") && ASSET_CONF_NAME.test(e.name.slice(0, -5))) names.push(e.name.slice(0, -5));
  }
  const out: Record<string, string> = {};
  for (const n of names.sort()) out[n] = await Deno.readTextFile(`${dir}/${n}.json`);
  return out;
}

/** The old assets, by label: their sheet (relative to img/asset-opti) and row. */
export async function readOldAssets(): Promise<Record<string, { src: string; row: number }>> {
  const out: Record<string, { src: string; row: number }> = {};
  for (const f of await readAssetConfFiles()) {
    const c = f.config as { src?: string; images?: { label: string; row?: number; file?: string }[] };
    if (!c.src || !Array.isArray(c.images)) continue;
    c.images.forEach((im, i) => {
      if (!im.file && !(im.label in out)) out[im.label] = { src: c.src!, row: im.row ?? i };
    });
  }
  return out;
}

/** GET /asset-voxel-env/api/state: { models, sheets, old }. Read by the Voxel Environment editor and the 3D world. */
export async function readVoxelEnvState() {
  return { models: await readFolder(MODELS_ABS), sheets: await readFolder(SHEETS_ABS), old: await readOldAssets() };
}

/** Adds the GET state route. Register before mountWebApp's static route. */
export function addVoxelEnvStateRoute(router: Router): void {
  router.get(`${VOXEL_ENV_API}/state`, async (ctx) => {
    ctx.response.body = await readVoxelEnvState();
  });
}

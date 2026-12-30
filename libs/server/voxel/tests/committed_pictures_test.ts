/**
 * The committed pictures of the voxel sheets are what the engine draws today. A stale one
 * would be drawn again when the site opens, changing a tracked file that nobody edited.
 */
import { assertEquals } from "@std/assert";
import { VOXEL_ENV_MODELS_DIR, VOXEL_ENV_SHEETS_DIR } from "@iso-engine/config/paths.ts";
import { checkModel, checkSheet } from "@iso-engine/asset/voxelEnv/conf.ts";
import { renderSheet } from "@iso-engine/asset/voxelEnv/sheet.ts";
import { sheetOutput } from "@iso-engine/asset/voxelEnv/exports.ts";
import type { ModelConf } from "@iso-engine/asset/voxelEnv/types.ts";
import { decodePng } from "@iso-engine/raster/png.ts";
import type { Raster } from "@iso-engine/raster/raster.ts";
import { samePicture } from "../../config/builder.ts";
import { readFolder } from "../voxelFiles.ts";

const ROOT = new URL("../../../../", import.meta.url);
const read = async (dir: string) => Object.entries(await readFolder(decodeURIComponent(new URL(dir, ROOT).pathname).replace(/^\/([A-Za-z]:)/, "$1")));
const models: Record<string, ModelConf> = Object.fromEntries((await read(VOXEL_ENV_MODELS_DIR)).map(([n, t]) => [n, checkModel(JSON.parse(t)).conf]));

/** True when the file `rel` shows `drawn` (the pipeline's own comparison). */
async function upToDate(rel: string, drawn: Raster): Promise<boolean> {
  const file = await Deno.readFile(new URL(rel.replace(/^\.\//, ""), ROOT)).catch(() => null);
  return !!file && samePicture(await decodePng(file), drawn);
}

Deno.test("voxel environment: every committed sheet picture is up to date", async () => {
  const stale: string[] = [];
  for (const [name, text] of await read(VOXEL_ENV_SHEETS_DIR)) {
    const sheet = checkSheet(JSON.parse(text)).conf;
    if (!await upToDate(sheetOutput(sheet), renderSheet(sheet, models).image)) stale.push(name);
  }
  assertEquals(stale, []);
});

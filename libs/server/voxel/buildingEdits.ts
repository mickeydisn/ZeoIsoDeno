/** The edits of the single buildings (iso-config/asset-voxel-building/), read by Voxel Building. */
import { configStore } from "../config/index.ts";

export async function readBuildingEdits(): Promise<Record<string, unknown>> {
  const { entries } = await configStore.readAll("asset-voxel-building");
  return Object.fromEntries(entries.map((e) => [e.name, e.value]));
}

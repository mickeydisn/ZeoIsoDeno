/** The edits of the single buildings (iso-config/asset-voxel-building/), served to the 3D game and to Voxel Building. */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { configStore } from "../config/index.ts";

export async function readBuildingEdits(): Promise<Record<string, unknown>> {
  const { entries } = await configStore.readAll("asset-voxel-building");
  return Object.fromEntries(entries.map((e) => [e.name, e.value]));
}

/** `GET <mount>/api/building-edits` -> { id: edit }. */
export function addBuildingEditsRoute(router: Router, mount: string): void {
  router.get(`${mount}/api/building-edits`, async (ctx) => {
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = await readBuildingEdits();
  });
}

/**
 * Building config files: the JSON files of iso-config/generator-building/.
 *
 *   GET  /generator-building/api/configs        -> ["default", ...]  (names, no .json)
 *   GET  /generator-building/api/configs/:name  -> the file
 *   GET  ...                                    -> ETag: the config's rev
 *   PUT  /generator-building/api/configs/:name  -> save the body (must be JSON); the drawing of each tile
 *                                        (variants, pick, empty, rgb, rgbT: the Building Asset Editor's)
 *                                        stays the stored one. If-Match: <rev> -> 409 if it changed.
 *   POST /generator-building/api/configs/:name  -> create a file from the body (must be
 *                                        JSON; 409 if it exists)
 *   DELETE /generator-building/api/configs/:name -> delete the file (not default.json)
 *
 *   GET  /generator-building/api/assets, /image  -> libs/server/assetRoutes.ts (thumbnails of the tiles)
 *
 * Names are restricted to [A-Za-z0-9_-] so they stay inside the folder.
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../../libs/server/webApp.ts";
import { exists, fail } from "../../libs/server/files.ts";
import { BUILDING_CONF_DIR } from "@iso-engine/config/paths.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { answerStoreError, writerOf } from "../../libs/server/config/http.ts";
import { addAssetRoutes } from "../../libs/server/assetRoutes.ts";
import { keepDrawings } from "@iso-engine/generator/building/assets/model.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";

export const CONFIG_DIR = pathFrom(
  import.meta.url,
  `../../${BUILDING_CONF_DIR}`,
);
/** Loaded when the editor starts; cannot be deleted. */
export const TEMPLATE_NAME = "default";

const NAME = /^[A-Za-z0-9_-]{1,64}$/;
const pathOf = (name: string) => `${CONFIG_DIR}/${name}.json`;

export async function listConfigs(): Promise<string[]> {
  const names: string[] = [];
  for await (const e of Deno.readDir(CONFIG_DIR)) {
    if (e.isFile && e.name.endsWith(".json")) names.push(e.name.slice(0, -5));
  }
  return names.sort((
    a,
    b,
  ) => (a === TEMPLATE_NAME
    ? -1
    : b === TEMPLATE_NAME
    ? 1
    : a.localeCompare(b))
  );
}

/** The :name param, or null after answering 400. */
function nameParam(
  ctx: Context & { params: { name?: string } },
): string | null {
  const name = ctx.params.name ?? "";
  if (NAME.test(name)) return name;
  fail(ctx, 400, "name: letters, digits, _ and - only");
  return null;
}

/** Adds the API routes. Register before the /generator-building/(.*) static route. */
export function addConfigRoutes(router: Router): void {
  addAssetRoutes(router, "/generator-building/api", configStore);
  router.get("/generator-building/api/configs", async (ctx) => {
    ctx.response.body = await listConfigs();
  });

  router.get("/generator-building/api/configs/:name", async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    if (!(await exists(pathOf(name)))) {
      return fail(ctx, 404, `${name}.json not found`);
    }
    const rev = await configStore.rev("generator-building", name);
    if (rev) ctx.response.headers.set("ETag", `"${rev}"`);
    ctx.response.type = "application/json";
    ctx.response.body = await Deno.readTextFile(pathOf(name));
  });

  // Saves, creations and deletes go through the config store (lib/server/config): every app hears the change.
  router.put("/generator-building/api/configs/:name", async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    await save(ctx, name, false);
  });

  router.post("/generator-building/api/configs/:name", async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    if (await save(ctx, name, true)) ctx.response.status = 201;
  });

  router.delete("/generator-building/api/configs/:name", async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    try {
      await configStore.remove("generator-building", name, {
        by: writerOf(ctx),
      });
      ctx.response.body = { deleted: name };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });
}

/** Writes the request body (JSON) as `name` through the store. `create`: 409 if it exists. True when saved. */
async function save(
  ctx: Context,
  name: string,
  create: boolean,
): Promise<boolean> {
  let raw: unknown;
  try {
    raw = JSON.parse(await ctx.request.body.text());
  } catch (e) {
    fail(ctx, 400, `invalid JSON: ${(e as Error).message}`);
    return false;
  }
  try {
    const stored = create ? null : await configStore.read("generator-building", name);
    const value = stored && raw && typeof raw === "object"
      ? keepDrawings(raw as BuildingConfig, stored.value as BuildingConfig)
      : raw;
    const ifMatch = ctx.request.headers.get("If-Match")?.replace(/^W\/|"/g, "") || undefined;
    const { entry } = await configStore.write("generator-building", name, value, {
      create,
      expect: create ? undefined : ifMatch ?? stored?.rev ?? null,
      by: writerOf(ctx),
    });
    ctx.response.body = create ? { created: name, rev: entry.rev } : { saved: name, rev: entry.rev };
    return true;
  } catch (error) {
    answerStoreError(ctx, error);
    return false;
  }
}

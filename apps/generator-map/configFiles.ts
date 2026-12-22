/**
 * Map generator config folders: iso-config/generator-map/<name>/, one JSON file
 * per step (world, noise, relief, biomes, items; format: @iso-engine/generator/map/conf.ts).
 *
 *   GET    /generator-map/api/state          -> { configs: { name: { world: text, noise: text, ... } } }
 *   PUT    /generator-map/api/configs/:name  -> body { files: { world: text, ... } }: check every file,
 *                                              write the changed ones in the stable format
 *                                              (?new=1: 409 if the folder exists)
 *   DELETE /generator-map/api/configs/:name  -> delete the folder's files (not default/)
 *
 * Saves and deletes go through the config store (lib/server/config), which
 * tells every app listening (GET /api/config/events).
 *
 * Names are restricted to [A-Za-z0-9_-] so they stay inside the folder.
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { MAP_FILES } from "@iso-engine/generator/map/types.ts";
import { ConfigError } from "../../libs/server/config/store.ts";
import { addStoreRoutes } from "../../libs/server/config/http.ts";
import { addAssetImageRoute } from "../../libs/server/asset/assetRoutes.ts";
import { readAssetConfFiles } from "../../libs/server/asset/assetConfigFiles.ts";
// The map config folders are read by the shared lib (also used by the City and the World apps).
import { MAP_CONFIG_DIR, readMapConfigs } from "../../libs/server/map/mapConfigs.ts";

export const MAP_API = "/generator-map/api";
export const CONFIG_DIR = MAP_CONFIG_DIR;
export { readMapConfigs };

/** Adds the API routes. Register before mountWebApp's static route. */
export function addConfigRoutes(router: Router): void {
  router.get(`${MAP_API}/state`, async (ctx) => {
    // assets: the Asset Manager configs, so the Items tab shows and picks existing assets.
    ctx.response.body = {
      configs: await readMapConfigs(),
      assets: (await readAssetConfFiles()).map((f) => f.config),
    };
  });

  // A sheet of img/asset-opti (the items' pictures), also when the app runs alone.
  addAssetImageRoute(router, MAP_API);

  // Saves and deletes go through the config store: checked and formatted there, and every app hears the change.
  addStoreRoutes(router, {
    domain: "generator-map",
    path: `${MAP_API}/configs`,
    value: (body) => {
      const files = (body as { files?: Record<string, unknown> })?.files ?? {};
      const value: Record<string, unknown> = {};
      for (const k of MAP_FILES) {
        if (typeof files[k] !== "string") {
          throw new ConfigError(400, `${k}.json: missing`);
        }
        try {
          value[k] = JSON.parse(files[k] as string);
        } catch (e) {
          throw new ConfigError(
            400,
            `${k}.json: invalid JSON (${(e as Error).message})`,
          );
        }
      }
      return value;
    },
    saved: (name, result) => ({
      saved: name,
      written: result.parts,
      files: result.text,
    }),
  });
}

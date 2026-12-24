/**
 * Serve the World app: /game-world/* -> apps/game-world/web/*
 * (TS bundled on request, shared css under /game-world/lib/: see lib/server/webApp.ts),
 * plus the saved worlds API of worldFiles.ts and the asset routes of the
 * Cell panel's asset picker (GET /game-world/api/assets, /image).
 *
 * In webServer.ts:  app.use(worldRouter.routes());
 * Alone:            deno run -A apps/game-world/serve.ts  (port 8089)
 *
 * "Sync to server" pushes to /api/map/*: the main server has it, so only the
 * standalone run adds it here. The building configs the game places
 * (GET /building-config/api/buildings) come only from the main server
 * (an app never imports another app): run `deno task start` to place buildings.
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addWorldRoutes } from "../../libs/server/world/worldFiles.ts";
import { addAssetRoutes } from "../../libs/server/asset/assetRoutes.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { mapRouter } from "../../libs/server/world/mapRouter.ts";

export const WORLD_MOUNT = "/game-world";

function addRoutes(router: Router): void {
  addWorldRoutes(router);
  addAssetRoutes(router, `${WORLD_MOUNT}/api`, configStore);
  if (import.meta.main) {
    // Alone there is no main server: the map API that "Sync to server" pushes to.
    router.use(mapRouter.routes());
  }
}

// API routes first: the static routes match every /game-world/ path.
const app = defineWebApp(import.meta.url, { mount: WORLD_MOUNT, port: 8089, routes: addRoutes });
export const worldRouter = app.router;

if (import.meta.main) await app.serve();

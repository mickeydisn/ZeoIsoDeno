/**
 * The tech tree graph of the game rules: /game-rules-graph/* -> apps/game-rules-graph/web/*
 * (TS bundled on request, shared css under /game-rules-graph/lib/: see libs/server/webApp.ts).
 *
 * A viewer: it has no API of its own and only reads the rules, with the reading routes of the Game Rules editor
 * (libs/server/rules/gameRulesRoutes.ts, GET /game-rules/api/...), the asset configs, the maps and the plants.
 *
 * In webServer.ts:  app.use(gameRulesGraphRouter.routes());  (the main server already mounts /game-rules/api)
 * Alone:            deno run -A apps/game-rules-graph/serve.ts   (port 8100, with the reading API)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { defineWebApp, pathFrom, serveStandalone } from "../../libs/server/webApp.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { assetConfigRouter } from "../../libs/server/asset/assetConfigFiles.ts";
import { readMapConfigs } from "../../libs/server/map/mapConfigs.ts";
import { addBuildingRoutes } from "../../libs/server/building/buildings.ts";
import { addVoxelEnvStateRoute } from "../../libs/server/voxel/voxelFiles.ts";
import { addGameRulesRoutes, POSABLES_DIR } from "../../libs/server/rules/gameRulesRoutes.ts";

export const GAME_RULES_GRAPH_MOUNT = "/game-rules-graph";
export const GAME_RULES_GRAPH_PORT = 8100;

const app = defineWebApp(import.meta.url, { mount: GAME_RULES_GRAPH_MOUNT, port: GAME_RULES_GRAPH_PORT });
export const gameRulesGraphRouter = app.router;

if (import.meta.main) {
  // alone, the page still needs the rules (read only here), the asset configs and the pictures
  const router = new Router();
  addGameRulesRoutes(router, configStore, POSABLES_DIR, { readOnly: true });
  router.use(assetConfigRouter.routes());
  // the maps and the plants, for the biomes of the cards (the main server has these routes)
  addVoxelEnvStateRoute(router);
  addBuildingRoutes(router); // the building configs, for the kits of the growing buildings
  router.get("/generator-map/api/state", async (ctx) => void (ctx.response.body = { configs: await readMapConfigs() }));
  router.get("/img/(.*)", async (ctx) => void await ctx.send({ root: pathFrom(import.meta.url, "../..") }));
  router.use(app.router.routes(), app.router.allowedMethods());
  await serveStandalone(router, Number(Deno.env.get("PORT") ?? GAME_RULES_GRAPH_PORT), GAME_RULES_GRAPH_MOUNT);
}

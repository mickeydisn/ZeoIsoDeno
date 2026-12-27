/**
 * Serve the quarter inventory: /quarter-inventory/* -> apps/quarter-inventory/web/* (TS bundled on request).
 * Read only: the page computes everything from the game rules, the building configs and the asset configs.
 *
 * In webServer.ts:  app.use(quarterInventoryRouter.routes());  (the main server already has those reading routes)
 * Alone:            deno run -A apps/quarter-inventory/serve.ts   (port 8101)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { defineWebApp, pathFrom, serveStandalone } from "../../libs/server/webApp.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { assetConfigRouter } from "../../libs/server/asset/assetConfigFiles.ts";
import { addBuildingRoutes } from "../../libs/server/building/buildings.ts";
import { addGameRulesRoutes, POSABLES_DIR } from "../../libs/server/rules/gameRulesRoutes.ts";

export const QUARTER_INVENTORY_MOUNT = "/quarter-inventory";
const PORT = 8101;

const app = defineWebApp(import.meta.url, { mount: QUARTER_INVENTORY_MOUNT, port: PORT });
export const quarterInventoryRouter = app.router;

if (import.meta.main) {
  const router = new Router();
  addGameRulesRoutes(router, configStore, POSABLES_DIR, { readOnly: true });
  router.use(assetConfigRouter.routes());
  addBuildingRoutes(router);
  router.get("/img/(.*)", async (ctx) => void await ctx.send({ root: pathFrom(import.meta.url, "../..") }));
  router.use(app.router.routes(), app.router.allowedMethods());
  await serveStandalone(router, Number(Deno.env.get("PORT") ?? PORT), QUARTER_INVENTORY_MOUNT);
}

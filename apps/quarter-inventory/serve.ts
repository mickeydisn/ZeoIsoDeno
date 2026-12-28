/**
 * Serve the guide of the game: /quarter-inventory/* -> apps/quarter-inventory/web/* (TS bundled on request).
 * The page computes everything from the game rules, the building configs and the asset configs, and hears their changes
 * (/api/config/events). It writes nothing but pictures: POST /quarter-inventory/api/thumbs draws again those of the
 * quarters in the menus of the game (apps/game-iso2/tools/quarterThumbs.ts); the sheets are drawn by /api/config/build.
 *
 * In webServer.ts:  app.use(quarterInventoryRouter.routes());  (the main server already has those reading routes)
 * Alone:            deno run -A apps/quarter-inventory/serve.ts   (port 8101)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { fail } from "../../libs/server/files.ts";
import { defineWebApp, pathFrom, serveStandalone } from "../../libs/server/webApp.ts";
import { configStore, configStoreRouter } from "../../libs/server/config/index.ts";
import { assetConfigRouter } from "../../libs/server/asset/assetConfigFiles.ts";
import { addBuildingRoutes } from "../../libs/server/building/buildings.ts";
import { addGameRulesRoutes, POSABLES_DIR } from "../../libs/server/rules/gameRulesRoutes.ts";

export const QUARTER_INVENTORY_MOUNT = "/quarter-inventory";
const PORT = 8101;

const app = defineWebApp(import.meta.url, { mount: QUARTER_INVENTORY_MOUNT, port: PORT });
export const quarterInventoryRouter = app.router;

/** The one going, for a second click. */
let drawing: Promise<Deno.CommandOutput> | null = null;
app.router.post(`${QUARTER_INVENTORY_MOUNT}/api/thumbs`, async (ctx) => {
  drawing ??= new Deno.Command(Deno.execPath(), { args: ["run", "-A", "--no-lock", "--no-check", "apps/game-iso2/tools/quarterThumbs.ts"], cwd: pathFrom(import.meta.url, "../.."), stdout: "piped", stderr: "piped" })
    .output().finally(() => drawing = null);
  const { success, stdout, stderr } = await drawing;
  if (!success) return fail(ctx, 500, new TextDecoder().decode(stderr).trim().split("\n")[0]);
  ctx.response.body = { made: new TextDecoder().decode(stdout).trim().split("\n").at(-1) };
});

if (import.meta.main) {
  const router = new Router();
  addGameRulesRoutes(router, configStore, POSABLES_DIR, { readOnly: true });
  router.use(configStoreRouter().routes());
  router.use(assetConfigRouter.routes());
  addBuildingRoutes(router);
  router.get("/img/(.*)", async (ctx) => void await ctx.send({ root: pathFrom(import.meta.url, "../..") }));
  router.use(app.router.routes(), app.router.allowedMethods());
  await serveStandalone(router, Number(Deno.env.get("PORT") ?? PORT), QUARTER_INVENTORY_MOUNT);
}

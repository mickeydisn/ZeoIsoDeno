/**
 * The economy of the game rules: /game-economy/* -> apps/game-economy/web/* (TS bundled on request, shared css under
 * /game-economy/lib/: see libs/server/webApp.ts).
 *
 * A read-only page: it reads the rules with the reading routes of the Game Rules editor (GET /game-rules/api/...). No
 * write route, nothing is saved.
 *
 * In webServer.ts:  app.use(gameEconomyRouter.routes());  (the main server already mounts /game-rules/api)
 * Alone:            deno run -A apps/game-economy/serve.ts   (port 8101, with the reading API)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { defineWebApp, serveStandalone } from "../../libs/server/webApp.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { addGameRulesRoutes, POSABLES_DIR } from "../../libs/server/rules/gameRulesRoutes.ts";

export const GAME_ECONOMY_MOUNT = "/game-economy";
export const GAME_ECONOMY_PORT = 8101;

const app = defineWebApp(import.meta.url, { mount: GAME_ECONOMY_MOUNT, port: GAME_ECONOMY_PORT });
export const gameEconomyRouter = app.router;

if (import.meta.main) {
  // alone, the page only needs the rules, read only (no write route is added)
  const router = new Router();
  addGameRulesRoutes(router, configStore, POSABLES_DIR, { readOnly: true });
  router.use(app.router.routes(), app.router.allowedMethods());
  await serveStandalone(router, Number(Deno.env.get("PORT") ?? GAME_ECONOMY_PORT), GAME_ECONOMY_MOUNT);
}

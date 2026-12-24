/**
 * The tech tree graph of the game rules: /game-rules-graph/* -> apps/game-rules-graph/web/*
 * (TS bundled on request, shared css under /game-rules-graph/lib/: see libs/server/webApp.ts).
 *
 * It has no API of its own: it reads and writes the rules with the API of the Game Rules editor
 * (apps/game-rules/configFiles.ts, /game-rules/api/...), the same checks and the same files.
 *
 * In webServer.ts:  app.use(gameRulesGraphRouter.routes());  (the main server already mounts /game-rules/api)
 * Alone:            deno run -A apps/game-rules-graph/serve.ts   (port 8100, with the rules API)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { defineWebApp, serveStandalone } from "../../libs/server/webApp.ts";
import { addGameRulesRoutes } from "../game-rules/configFiles.ts";

export const GAME_RULES_GRAPH_MOUNT = "/game-rules-graph";
export const GAME_RULES_GRAPH_PORT = 8100;

const app = defineWebApp(import.meta.url, { mount: GAME_RULES_GRAPH_MOUNT, port: GAME_RULES_GRAPH_PORT });
export const gameRulesGraphRouter = app.router;

if (import.meta.main) {
  // alone, the page still needs the rules API
  const router = new Router();
  addGameRulesRoutes(router);
  router.use(app.router.routes(), app.router.allowedMethods());
  await serveStandalone(router, Number(Deno.env.get("PORT") ?? GAME_RULES_GRAPH_PORT), GAME_RULES_GRAPH_MOUNT);
}

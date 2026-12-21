/**
 * Le site d'édition des règles du jeu : /game-rules/* -> apps/game-rules/web/*
 * (TS empaqueté à la demande, css partagé sous /game-rules/lib/ : voir libs/server/webApp.ts),
 * plus l'API de configFiles.ts.
 *
 * Dans webServer.ts ou apps/game-world3d/essai/serveur.ts :  app.use(gameRulesRouter.routes());
 * Seul :                                    deno run -A apps/game-rules/serve.ts   (port 8094)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addGameRulesRoutes } from "./configFiles.ts";

export const GAME_RULES_MOUNT = "/game-rules";

// Les routes de l'API d'abord : les routes statiques prennent tout ce qui est sous /game-rules/.
const app = defineWebApp(import.meta.url, {
  mount: GAME_RULES_MOUNT,
  port: 8094,
  routes: (router) => addGameRulesRoutes(router),
});
export const gameRulesRouter = app.router;

if (import.meta.main) await app.serve();

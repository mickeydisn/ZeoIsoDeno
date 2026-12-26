/**
 * Serve Iso game 2: /game-iso2/* -> apps/game-iso2/web/* (TS bundled on request).
 *
 * In webServer.ts:  app.use(gameIso2Router.routes());
 * Alone:            deno run -A apps/game-iso2/serve.ts  (port 8099; the configs come from the main server)
 */
import { addSoundRoutes } from "../../libs/server/sound/soundRoutes.ts";
import { defineWebApp } from "../../libs/server/webApp.ts";

export const GAME_ISO2_MOUNT = "/game-iso2";

const app = defineWebApp(import.meta.url, { mount: GAME_ISO2_MOUNT, port: 8099, routes: addSoundRoutes });
export const gameIso2Router = app.router;

if (import.meta.main) await app.serve();

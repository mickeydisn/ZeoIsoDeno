/**
 * Serve the Sound Workshop: /generator-sound/* -> apps/generator-sound/web/*.
 * The engine is the game's own: /generator-sound/lib/gameUi/sound/atelier/*.
 *
 * In webServer.ts:  app.use(soundRouter.routes());
 * Alone:            deno run -A apps/generator-sound/serve.ts  (port 8097)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";

export const SOUND_MOUNT = "/generator-sound";

const app = defineWebApp(import.meta.url, { mount: SOUND_MOUNT, port: 8097 });
export const soundRouter = app.router;

if (import.meta.main) await app.serve();

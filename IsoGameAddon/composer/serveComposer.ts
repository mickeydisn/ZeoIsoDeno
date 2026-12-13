/**
 * Serve the Row Composer: /composer/* -> IsoGameAddon/composer/web/*.
 *
 * The composer has no server API: it reads and writes the working folder in
 * the browser (File System Access), so this is static files + TS bundling.
 *
 * In webServer.ts:  app.use(composerRouter.routes());
 * Alone:            deno run -A IsoGameAddon/composer/serveComposer.ts  (port 8082)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { mountWebApp, pathFrom, serveStandalone } from "../core/server/webApp.ts";

export const COMPOSER_MOUNT = "/composer";

export const composerRouter = mountWebApp(new Router(), {
  mount: COMPOSER_MOUNT,
  webDir: pathFrom(import.meta.url, "./web"),
});

if (import.meta.main) {
  await serveStandalone(composerRouter, Number(Deno.env.get("PORT") ?? 8082), COMPOSER_MOUNT);
}

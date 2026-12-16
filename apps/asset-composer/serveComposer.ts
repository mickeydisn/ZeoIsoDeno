/**
 * Serve the Row Composer: /asset-composer/* -> IsoGameAddon/asset-composer/web/*.
 *
 * Static files + TS bundling, plus the config API (configFiles.ts): the
 * configs live in IsoConf/asset-composer/, each naming its working folder. The
 * browser saves a config and writes its PNG through this API only.
 *
 * In webServer.ts:  app.use(composerRouter.routes());
 * Alone:            deno run -A IsoGameAddon/asset-composer/serveComposer.ts  (port 8082)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { mountWebApp, pathFrom, serveStandalone } from "../lib/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const COMPOSER_MOUNT = "/asset-composer";

export const composerRouter = new Router();
addConfigRoutes(composerRouter);
mountWebApp(composerRouter, {
  mount: COMPOSER_MOUNT,
  webDir: pathFrom(import.meta.url, "./web"),
});

if (import.meta.main) {
  await serveStandalone(composerRouter, Number(Deno.env.get("PORT") ?? 8082), COMPOSER_MOUNT);
}

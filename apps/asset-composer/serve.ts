/**
 * Serve the Row Composer: /asset-composer/* -> apps/asset-composer/web/*.
 *
 * Static files + TS bundling, plus the config API (configFiles.ts): the
 * configs live in iso-config/asset-composer/, each naming its working folder. The
 * browser saves a config and writes its PNG through this API only.
 *
 * In webServer.ts:  app.use(composerRouter.routes());
 * Alone:            deno run -A apps/asset-composer/serve.ts  (port 8082)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const COMPOSER_MOUNT = "/asset-composer";

// API routes first: the static routes match every /asset-composer/ path.
const app = defineWebApp(import.meta.url, { mount: COMPOSER_MOUNT, port: 8082, routes: addConfigRoutes });
export const composerRouter = app.router;

if (import.meta.main) await app.serve();

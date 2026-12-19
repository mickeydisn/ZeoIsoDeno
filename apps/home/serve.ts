/**
 * Serve the home app: / and /home/* -> apps/home/web/*.
 *
 * - index.html: every app of APP_LINKS (libs/web/appNav.ts), by section.
 * - docs.html: the module docs of libs/ and iso-game/ (web/docs/catalog.ts,
 *   plus the file index of GET /home/api/modules, built by moduleIndex.ts).
 * The pages use absolute /home/... URLs, so they work from / as well.
 *
 * In webServer.ts:  app.use(homeRouter.routes());
 * Alone:            deno run -A apps/home/serve.ts  (port 8087)
 */
import { send } from "https://deno.land/x/oak/mod.ts";
import { defineWebApp, pathFrom } from "../../libs/server/webApp.ts";
import { buildModuleIndex } from "./moduleIndex.ts";

export const HOME_MOUNT = "/home";
export const MODULES_API = `${HOME_MOUNT}/api/modules`;
const HOME_WEB_DIR = pathFrom(import.meta.url, "./web");

const app = defineWebApp(import.meta.url, {
  mount: HOME_MOUNT,
  port: 8087,
  routes: (router) =>
    router
      .get("/", async (ctx) => {
        if (ctx.request.url.pathname !== "/") return;
        await send(ctx, "index.html", { root: HOME_WEB_DIR });
      })
      .get(MODULES_API, async (ctx) => {
        ctx.response.body = await buildModuleIndex();
      }),
});
export const homeRouter = app.router;

if (import.meta.main) await app.serve();

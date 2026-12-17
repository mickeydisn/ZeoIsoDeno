/**
 * Serve the home page: / and /home/* -> apps/home/web/*.
 *
 * The page lists every app of APP_LINKS (lib/web/appNav.ts), by section.
 * index.html uses absolute /home/... URLs, so it works from / as well.
 *
 * In webServer.ts:  app.use(homeRouter.routes());
 * Alone:            deno run -A apps/home/serve.ts  (port 8087)
 */
import { send } from "https://deno.land/x/oak/mod.ts";
import { defineWebApp, pathFrom } from "../../libs/server/webApp.ts";

export const HOME_MOUNT = "/home";
const HOME_WEB_DIR = pathFrom(import.meta.url, "./web");

const app = defineWebApp(import.meta.url, {
  mount: HOME_MOUNT,
  port: 8087,
  routes: (router) =>
    router.get("/", async (ctx) => {
      if (ctx.request.url.pathname !== "/") return;
      await send(ctx, "index.html", { root: HOME_WEB_DIR });
    }),
});
export const homeRouter = app.router;

if (import.meta.main) await app.serve();

/**
 * Serve the home page: / and /home/* -> IsoGameAddon/home/web/*.
 *
 * The page lists every app of APP_LINKS (lib/web/appNav.ts), by section.
 * index.html uses absolute /home/... URLs, so it works from / as well.
 *
 * In webServer.ts:  app.use(homeRouter.routes());
 * Alone:            deno run -A IsoGameAddon/home/serveHome.ts  (port 8087)
 */
import { Router, send } from "https://deno.land/x/oak/mod.ts";
import { mountWebApp, pathFrom, serveStandalone } from "../lib/server/webApp.ts";

export const HOME_MOUNT = "/home";
const HOME_WEB_DIR = pathFrom(import.meta.url, "./web");

export const homeRouter = new Router();
homeRouter.get("/", async (ctx) => {
  if (ctx.request.url.pathname !== "/") return;
  await send(ctx, "index.html", { root: HOME_WEB_DIR });
});
mountWebApp(homeRouter, { mount: HOME_MOUNT, webDir: HOME_WEB_DIR });

if (import.meta.main) {
  await serveStandalone(homeRouter, Number(Deno.env.get("PORT") ?? 8087), HOME_MOUNT);
}

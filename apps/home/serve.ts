/**
 * Serve the home app: / and /home/* -> apps/home/web/*.
 *
 * - index.html: every app of APP_LINKS (libs/web/appNav.ts), by section.
 * - docs.html: the module docs of libs/ and iso-game/ (web/docs/catalog.ts,
 *   plus the file index of GET /home/api/modules, built by moduleIndex.ts).
 * - big-plan.html, big-plan-iso.html, big-plan-equilibre.html: the plans, in French (GET/PUT
 *   /home/api/<plan id>, one per entry of PLANS, bigPlan.ts; refreshed by
 *   .agent/big-plan/SKILL-refrech-big-plan.md).
 * - /documents/refonte-ages/: the new rules of the seven ages, that the balance plan
 *   links to, with their pictures (documents/equilibre-images).
 * The pages use absolute /home/... URLs, so they work from / as well.
 *
 * In webServer.ts:  app.use(homeRouter.routes());
 * Alone:            deno run -A apps/home/serve.ts  (port 8087)
 */
import { send } from "https://deno.land/x/oak/mod.ts";
import { defineWebApp, pathFrom } from "../../libs/server/webApp.ts";
import { buildModuleIndex } from "./moduleIndex.ts";
import { loadPlan, loadReview, saveReview } from "./bigPlan.ts";
import { isPlanId } from "./web/big-plan/model.ts";

export const HOME_MOUNT = "/home";
export const MODULES_API = `${HOME_MOUNT}/api/modules`;
export const PLAN_API = `${HOME_MOUNT}/api/:plan`;
const HOME_WEB_DIR = pathFrom(import.meta.url, "./web");
const DOCUMENTS_DIR = pathFrom(import.meta.url, "../../documents");

const app = defineWebApp(import.meta.url, {
  mount: HOME_MOUNT,
  port: 8087,
  routes: (router) =>
    router
      .get("/", async (ctx) => {
        if (ctx.request.url.pathname !== "/") return;
        await send(ctx, "index.html", { root: HOME_WEB_DIR });
      })
      .get("/documents/:folder(refonte-ages|equilibre-images)/:file(.*)", async (ctx) => {
        try {
          await send(ctx, `${ctx.params.folder}/${ctx.params.file || "index.html"}`, { root: DOCUMENTS_DIR });
        } catch {
          ctx.response.status = 404;
          ctx.response.body = "File not found";
        }
      })
      .get(MODULES_API, async (ctx) => {
        ctx.response.body = await buildModuleIndex();
      })
      .get(PLAN_API, async (ctx, next) => {
        const id = ctx.params.plan;
        if (!isPlanId(id)) return await next();
        ctx.response.body = { plan: await loadPlan(id), review: await loadReview(id) };
      })
      .put(PLAN_API, async (ctx, next) => {
        const id = ctx.params.plan;
        if (!isPlanId(id)) return await next();
        try {
          ctx.response.body = await saveReview(id, await ctx.request.body.json());
        } catch (error) {
          ctx.response.status = 400;
          ctx.response.body = { error: (error as Error).message };
        }
      }),
});
export const homeRouter = app.router;

if (import.meta.main) await app.serve();

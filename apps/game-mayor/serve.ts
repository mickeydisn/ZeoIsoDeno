/**
 * "Parties et maire": /game-mayor/* -> apps/game-mayor/web/*, and its API (games read only, the mayor, the tests,
 * the report). It writes only in agent-tools/maire-equilibre/parties/ (ignored by Git), never in iso-saves/.
 *
 * In webServer.ts:  app.use(gameMayorRouter.routes());
 * Alone:            deno run -A apps/game-mayor/serve.ts   (port 8103)
 */
import type { Context } from "https://deno.land/x/oak/mod.ts";
import { fail } from "../../libs/server/files.ts";
import { defineWebApp } from "../../libs/server/webApp.ts";
import { guide } from "./analysis/mayorGuide.ts";
import { worldRoutes } from "../../libs/server/play/testWorlds.ts";
import { historyView } from "./server/historyView.ts";
import { gameView, latestObservation, makeReport } from "./server/makeReport.ts";
import { history, KINDS, running, start, stop } from "./server/runs.ts";
import { listSaves, ROOT } from "./server/saves.ts";

export const GAME_MAYOR_MOUNT = "/game-mayor";
const API = `${GAME_MAYOR_MOUNT}/api`;

/** The council of mayors: its skill and the numbers of the frozen cities. */
async function council() {
  const read = (path: string) => Deno.readTextFile(ROOT + path).catch(() => "");
  const prints = await read("apps/game-rules/tests/moments/empreintes.json");
  return { skill: await read("agent-tools/skills/town-council.md"), cities: prints ? JSON.parse(prints) : {} };
}

/** An answer, or the reason it failed, in words. */
const answer = (work: (ctx: Context) => unknown) => async (ctx: Context) => {
  try {
    ctx.response.body = await work(ctx) ?? null;
  } catch (e) {
    fail(ctx, 400, (e as Error).message);
  }
};
const save = (ctx: Context) => ctx.request.url.searchParams.get("save") ?? "";
const body = async (ctx: Context) => await ctx.request.body.json() as { kind?: unknown; save?: unknown; amount?: unknown };

const app = defineWebApp(import.meta.url, {
  mount: GAME_MAYOR_MOUNT,
  port: 8103,
  routes: (router) => {
    router.get(`${API}/games`, answer(() => listSaves()));
    worldRoutes(router, `${API}/worlds`);
    router.get(`${API}/history`, answer((c) => historyView(save(c))));
    router.get(`${API}/game`, answer((c) => gameView(save(c))));
    router.get(`${API}/observation`, answer((c) => latestObservation(save(c))));
    router.get(`${API}/guide`, answer(() => guide()));
    router.get(`${API}/council`, answer(() => council()));
    router.get(`${API}/tests`, answer(async () => ({ kinds: KINDS, running: running(), history: (await history()).slice(0, 30) })));
    router.post(`${API}/tests/start`, answer(async (c) => {
      const b = await body(c);
      return await start(String(b.kind), String(b.save ?? ""), Number(b.amount ?? 0));
    }));
    router.post(`${API}/tests/stop`, answer(async () => await stop()));
    router.post(`${API}/report`, answer(async (c) => await makeReport(String((await body(c)).save ?? ""))));
  },
});
export const gameMayorRouter = app.router;

if (import.meta.main) await app.serve();

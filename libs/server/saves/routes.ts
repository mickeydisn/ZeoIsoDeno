/**
 * The saved games of the project (iso-saves/, or ISO_SAVES_DIR):
 *
 *   GET    /api/saves                        -> { saves: SaveMeta[], broken: string[] }
 *   GET    /api/saves/:game/:id              -> SaveFile
 *   POST   /api/saves/:game                  body { name, kind, land, content, unique?, id?, base? } -> SaveMeta
 *                                            (409 { id } when the name of a named save is taken)
 *   PUT    /api/saves/:game/:id              body { land, content, base, overwrite? } -> SaveMeta (409 when the
 *                                            file changed, or is named and `overwrite` is not true)
 *   POST   /api/saves/:game/:id/rename       body { name } -> SaveMeta
 *   POST   /api/saves/:game/:id/duplicate    body { name? } -> SaveMeta
 *   DELETE /api/saves/:game/:id
 *   POST   /api/saves-world/:world           body { chunks, updatedAt } -> the server's map of this world of
 *                                            Iso game becomes these chunks, all of them or none
 *
 * Only this site's own pages: a request from another origin is refused, a change needs SAVE_HEADER.
 */
import { type Context, Router } from "https://deno.land/x/oak/mod.ts";
import { saveFacts } from "../../engine/saves/check.ts";
import { type Iso1Content, SAVE_HEADER, SAVE_MAX } from "../../engine/saves/format.ts";
import { fail } from "../files.ts";
import { pathFrom } from "../webApp.ts";
import type { mapServerDatabase } from "../world/serverDatabase.ts";
import { SaveError, type SaveInput, SaveStore } from "./store.ts";

export const SAVES_API = "/api/saves";
export const savesDir = () => Deno.env.get("ISO_SAVES_DIR") || pathFrom(import.meta.url, "../../../iso-saves");

/** The page that asks is one of this server's (a browser says where it comes from; a script says nothing). */
function ownPage(ctx: Context): boolean {
  const origin = ctx.request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === ctx.request.headers.get("host");
  } catch {
    return false;
  }
}

export type WorldMaps = (world: string) => Promise<Pick<mapServerDatabase, "replaceMap"> | null>;
/** Imported when asked for: it opens the game's database. */
const serverMaps: WorldMaps = async (world) => await (await import("../world/serverDatabase.ts")).worldDb(world);

export function savesRouter(store = new SaveStore(savesDir()), max = SAVE_MAX, maps: WorldMaps = serverMaps): Router {
  const router = new Router();
  type Params = Context & { params: { game: string; id: string; world: string } };

  const route = (change: boolean, work: (ctx: Params, body: SaveInput) => Promise<unknown>) => async (context: Context) => {
    const ctx = context as Params;
    try {
      if (!ownPage(ctx) || (change && !ctx.request.headers.has(SAVE_HEADER))) return fail(ctx, 403, "only the pages of this server");
      let body = {} as SaveInput;
      if (change && ctx.request.method !== "DELETE") {
        const tooBig = new SaveError(413, "this save is too big");
        if (Number(ctx.request.headers.get("content-length")) > max) throw tooBig;
        const text = await ctx.request.body.text();
        if (new TextEncoder().encode(text).length > max) throw tooBig;
        try {
          body = JSON.parse(text);
        } catch {
          throw new SaveError(400, "invalid JSON");
        }
        if (!body || typeof body !== "object") throw new SaveError(400, "invalid JSON");
      }
      ctx.response.body = await work(ctx, body) as Record<string, unknown>;
    } catch (error) {
      if (!(error instanceof SaveError)) {
        console.error("saves:", error);
        return fail(ctx, 500, (error as Error).message);
      }
      ctx.response.status = error.status;
      ctx.response.body = { error: error.message, hash: error.hash, id: error.id };
    }
  };

  router.post("/api/saves-world/:world", route(true, async (c, body) => {
    const { chunks, updatedAt } = body as unknown as { chunks: unknown; updatedAt: unknown };
    try {
      saveFacts("iso1", { id: c.params.world }, { chunks, potions: [] });
    } catch (e) {
      throw new SaveError(422, (e as Error).message);
    }
    const db = await maps(c.params.world);
    if (!db) throw new SaveError(404, `the world ${c.params.world} is not on the server`);
    await db.replaceMap(chunks as Iso1Content["chunks"], Number(updatedAt) || Date.now());
    return { replaced: (chunks as unknown[]).length };
  }));
  router.get(SAVES_API, route(false, () => store.list()));
  router.get(`${SAVES_API}/:game/:id`, route(false, (c) => store.read(c.params.game, c.params.id)));
  router.post(`${SAVES_API}/:game`, route(true, (c, body) => store.create(c.params.game, body)));
  router.put(`${SAVES_API}/:game/:id`, route(true, (c, body) => store.update(c.params.game, c.params.id, body)));
  router.post(`${SAVES_API}/:game/:id/rename`, route(true, (c, body) => store.rename(c.params.game, c.params.id, body.name)));
  router.post(`${SAVES_API}/:game/:id/duplicate`, route(true, (c, body) => store.duplicate(c.params.game, c.params.id, body.name)));
  router.delete(`${SAVES_API}/:game/:id`, route(true, async (c) => (await store.remove(c.params.game, c.params.id), { deleted: c.params.id })));
  return router;
}

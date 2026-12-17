import { type Context, Router } from "https://deno.land/x/oak/mod.ts";
import { MAP_API } from "@iso-engine/world/api.ts";
import type {
  MapChunksReply,
  MapDeltasReply,
  MapFail,
  MapOk,
  MapSaveBody,
} from "@iso-engine/world/api.ts";
import { worldDb } from "./serverDatabase.ts";
import { WORLD_DEFAULT } from "@iso-engine/world/model.ts";

const mapRouter = new Router();

const fail = (ctx: Context, status: number, error: string) => {
  ctx.response.status = status;
  ctx.response.body = { success: false, error } satisfies MapFail;
};

/** The db of the request's `world` (default when left out); null (and a 404) when there is none. */
async function dbOf(ctx: Context, world: string | null | undefined) {
  const name = world || WORLD_DEFAULT;
  const db = await worldDb(name);
  if (!db) fail(ctx, 404, `the world ${name} does not exist`);
  return db;
}

mapRouter.get(MAP_API.deltas, async (ctx) => {
  const params = ctx.request.url.searchParams;
  const cx = parseInt(params.get("cx") || "");
  const cy = parseInt(params.get("cy") || "");
  if (isNaN(cx) || isNaN(cy)) return fail(ctx, 400, "Invalid cx or cy");

  try {
    const db = await dbOf(ctx, params.get("world"));
    if (!db) return;
    ctx.response.body = {
      success: true,
      deltas: db.getDeltas(cx, cy),
    } satisfies MapDeltasReply;
  } catch (error) {
    fail(ctx, 500, (error as Error).message);
  }
});

// When each saved chunk was last changed: the game's startup sync.
mapRouter.get(MAP_API.chunks, async (ctx) => {
  try {
    const db = await dbOf(ctx, ctx.request.url.searchParams.get("world"));
    if (!db) return;
    ctx.response.body = {
      success: true,
      chunks: db.getChunkTimes(),
    } satisfies MapChunksReply;
  } catch (error) {
    fail(ctx, 500, (error as Error).message);
  }
});

mapRouter.post(MAP_API.deltas, async (ctx) => {
  try {
    const body = (await ctx.request.body.json()) as Partial<MapSaveBody> | null;
    const { world, cx, cy, deltas, replace, updatedAt } = body ?? {};
    if (cx === undefined || cy === undefined || !Array.isArray(deltas)) {
      return fail(ctx, 400, "Missing cx, cy or deltas");
    }

    const db = await dbOf(ctx, world);
    if (!db) return;
    console.log(
      `[map/deltas] Saving ${deltas.length} deltas for chunk (${cx}, ${cy})${
        replace === true ? " (replace)" : ""
      }`,
    );
    await db.saveDeltas(
      cx,
      cy,
      deltas,
      replace === true,
      Number.isFinite(updatedAt) ? updatedAt : Date.now(),
    );
    ctx.response.body = { success: true } satisfies MapOk;
  } catch (error) {
    fail(ctx, 500, (error as Error).message);
  }
});

export { mapRouter };

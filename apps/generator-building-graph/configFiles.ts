/**
 * Building graph files: iso-config/generator-building-graph/<name>.json (what may grow, nothing drawn;
 * format: @iso-engine/generator/building/assemble/conf.ts). All through the config store.
 *
 *   GET    /generator-building-graph/api/graphs        -> [{ name, buildings: ["cottage_a", ...] }]  who uses each graph
 *   GET    /generator-building-graph/api/graphs/:name  -> the graph; ETag: its rev
 *   PUT    /generator-building-graph/api/graphs/:name  -> save; ?new=1 creates (409 if it exists), If-Match: <rev> -> 409 if it changed
 *   DELETE /generator-building-graph/api/graphs/:name  -> delete (not default, not one a building uses, nor one the kits are shown on)
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { fail } from "../../libs/server/files.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { PREVIEW_GRAPH } from "@iso-engine/generator/building/assemble/preview.ts";
import { answerStoreError, nameParam, writerOf } from "../../libs/server/config/http.ts";

export const GRAPH_API = "/generator-building-graph/api/graphs";
const DOMAIN = "generator-building-graph";

/** The buildings that use each graph, by graph name; the kit tools too: they show a kit on it. */
async function graphUsers(): Promise<Record<string, string[]>> {
  const users: Record<string, string[]> = {};
  for (const { graph } of Object.values(PREVIEW_GRAPH)) users[graph] = ["the kit tools"];
  for (const e of (await configStore.readAll<{ graph?: string }>("building-config")).entries) (users[e.value.graph ?? ""] ??= []).push(e.name);
  return users;
}

/** Adds the API routes. Register before the static route. */
export function addConfigRoutes(router: Router): void {
  router.get(GRAPH_API, async (ctx) => {
    const [names, users] = await Promise.all([configStore.list(DOMAIN), graphUsers()]);
    ctx.response.body = names.map((name) => ({ name, buildings: users[name] ?? [] }));
  });

  router.get(`${GRAPH_API}/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    try {
      const entry = await configStore.read(DOMAIN, name);
      if (!entry) return fail(ctx, 404, `${name}.json not found`);
      ctx.response.headers.set("ETag", `"${entry.rev}"`);
      ctx.response.body = entry.value as Record<string, unknown>;
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });

  router.put(`${GRAPH_API}/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    let value: unknown;
    try {
      value = JSON.parse(await ctx.request.body.text());
    } catch (e) {
      return fail(ctx, 400, `invalid JSON: ${(e as Error).message}`);
    }
    try {
      const create = ctx.request.url.searchParams.has("new");
      const expect = ctx.request.headers.get("If-Match")?.replace(/^W\/|"/g, "") || undefined;
      const { entry } = await configStore.write(DOMAIN, name, value, { create, expect: create ? undefined : expect, by: writerOf(ctx) });
      ctx.response.body = { saved: name, rev: entry.rev };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });

  router.delete(`${GRAPH_API}/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    try {
      const users = (await graphUsers())[name];
      if (users) return fail(ctx, 409, `used by ${users.join(", ")}: not deleted`);
      await configStore.remove(DOMAIN, name, { by: writerOf(ctx) });
      ctx.response.body = { deleted: name };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });
}

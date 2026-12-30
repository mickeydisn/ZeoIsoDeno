/**
 * Building graph files: iso-config/generator-building-graph/<name>.json (what may grow, nothing drawn;
 * format: @iso-engine/generator/building/assemble/conf.ts). Read through the config store; the page writes nothing.
 *
 *   GET    /generator-building-graph/api/graphs        -> [{ name, buildings: ["cottage_a", ...] }]  who uses each graph
 *   GET    /generator-building-graph/api/graphs/:name  -> the graph
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { fail } from "../../libs/server/files.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { PREVIEW_GRAPH } from "@iso-engine/generator/building/assemble/preview.ts";
import { answerStoreError, nameParam } from "../../libs/server/config/http.ts";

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
      ctx.response.body = entry.value as Record<string, unknown>;
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });
}

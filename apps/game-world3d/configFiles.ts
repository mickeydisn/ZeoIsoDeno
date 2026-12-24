/**
 * The render configs on disk: `iso-config/3d-render/<name>.json` (libs/3d/renderConf.ts).
 *   GET /game-world3d/api/state         { configs: { <name>: value } }
 *   PUT /game-world3d/api/render/:name  checks and writes one
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { CONFIG_NAME } from "@iso-engine/config/pipeline.ts";
import { checkRenderConf, formatRenderConf } from "../../libs/3d/renderConf.ts";
import { pathFrom } from "../../libs/server/webApp.ts";

export const RENDER_DIR = pathFrom(import.meta.url, "../../iso-config/3d-render");
export const RENDER_API = "/game-world3d/api";

/** Every config by name; a file that cannot be read is left out. */
export async function readRenderConfigs(dir = RENDER_DIR): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  try {
    for await (const e of Deno.readDir(dir)) {
      if (!e.isFile || !e.name.endsWith(".json")) continue;
      try {
        out[e.name.slice(0, -5)] = JSON.parse(await Deno.readTextFile(`${dir}/${e.name}`));
      } catch (error) {
        console.warn(`3d-render/${e.name}: ${(error as Error).message}`);
      }
    }
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  return out;
}

/** Adds the API routes. `dir`: another folder in the tests. */
export function addRenderRoutes(router: Router, dir = RENDER_DIR): void {
  router.get(`${RENDER_API}/state`, async (ctx) => {
    ctx.response.body = { configs: await readRenderConfigs(dir) };
  });
  router.put(`${RENDER_API}/render/:name`, async (ctx) => {
    const fail = (error: string) => {
      ctx.response.status = 400;
      ctx.response.body = { error };
    };
    const name = ctx.params.name ?? "";
    if (!CONFIG_NAME.test(name)) return fail("bad name");
    let body: unknown;
    try {
      body = await ctx.request.body.json();
    } catch {
      return fail("not JSON");
    }
    const { conf, problems } = checkRenderConf(body);
    if (problems.length) return fail(problems.join("; "));
    await Deno.mkdir(dir, { recursive: true });
    await Deno.writeTextFile(`${dir}/${name}.json`, formatRenderConf(conf));
    ctx.response.body = { name };
  });
}

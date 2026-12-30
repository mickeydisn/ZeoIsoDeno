/** What a write route reads of its request. Use it where http.ts cannot be imported: the store's own routes,
 *  which http.ts's configStore would import back. */
import type { Context } from "https://deno.land/x/oak/mod.ts";
import { CONFIG_CLIENT_HEADER } from "@iso-engine/config/types.ts";
import { ConfigError } from "./store.ts";

/** The web client that sent the request (X-Config-Client), copied into the change as `by`. */
export const writerOf = (ctx: Context): string | undefined => ctx.request.headers.get(CONFIG_CLIENT_HEADER) ?? undefined;

/** The revision the request says it has read (If-Match), if any. */
export const ifMatch = (ctx: Context): string | undefined => ctx.request.headers.get("If-Match")?.replace(/^W\/|"/g, "") || undefined;

/** The request's JSON body; a ConfigError(400) when it cannot be read. */
export async function readJson(ctx: Context): Promise<unknown> {
  try {
    return JSON.parse(await ctx.request.body.text());
  } catch (e) {
    throw new ConfigError(400, `invalid JSON: ${(e as Error).message}`);
  }
}

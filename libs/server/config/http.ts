/**
 * What the apps' routes share to write through the config store.
 *
 *   try {
 *     await configStore.write("asset-manager", name, value, { by: writerOf(ctx) });
 *   } catch (error) {
 *     answerStoreError(ctx, error);
 *   }
 */
import type { Context } from "https://deno.land/x/oak/mod.ts";
import { CONFIG_CLIENT_HEADER } from "@iso-engineconfig/types.ts";
import { fail } from "../files.ts";
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { ASSET_CONF_NAME } from "@iso-engineconfig/paths.ts";
import type { ConfigDomainId } from "@iso-engineconfig/pipeline.ts";
import { configStore } from "./index.ts";
import { ConfigError, type WriteResult } from "./store.ts";

/** The web client that sent the request (X-Config-Client), copied into the change as `by`. */
export const writerOf = (ctx: Context): string | undefined =>
  ctx.request.headers.get(CONFIG_CLIENT_HEADER) ?? undefined;

/** Answers a ConfigError with its status and message; rethrows anything else. */
export function answerStoreError(ctx: Context, error: unknown): void {
  if (error instanceof ConfigError) {
    return fail(ctx, error.status, error.message);
  }
  throw error;
}

/** The `:name` param when it is a safe config name, else null after answering 400. */
export function nameParam(ctx: Context, key = "name"): string | null {
  const name =
    (ctx as Context & { params: Record<string, string | undefined> })
      .params[key] ?? "";
  if (ASSET_CONF_NAME.test(name)) return name;
  fail(ctx, 400, `${key}: letters, digits, _ and - only (64 at most)`);
  return null;
}

export interface StoreRoutes {
  /** The config domain written through the store. */
  domain: ConfigDomainId;
  /** URL of the collection; the routes are `PUT <path>/:name` and `DELETE <path>/:name`. */
  path: string;
  /** The JSON body -> the value to store (default: the body). Throw a ConfigError(400, ...) when it is wrong. */
  value?: (body: unknown) => Record<string, unknown>;
  /** The answer to a save (default `{ saved: name }`). */
  saved?: (name: string, result: WriteResult) => Record<string, unknown>;
  /** The answer to a delete (default `{ deleted: name }`). */
  deleted?: (name: string) => Record<string, unknown>;
}

/**
 * The save and delete routes every config app has: `?new=1` creates (409 if it exists),
 * the store checks and formats the value, and every app hears the change.
 */
export function addStoreRoutes(router: Router, o: StoreRoutes): void {
  router.put(`${o.path}/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    try {
      let body: unknown;
      try {
        body = JSON.parse(await ctx.request.body.text());
      } catch (e) {
        throw new ConfigError(400, `invalid JSON: ${(e as Error).message}`);
      }
      const result = await configStore.write(
        o.domain,
        name,
        o.value ? o.value(body) : body,
        {
          create: ctx.request.url.searchParams.has("new"),
          by: writerOf(ctx),
        },
      );
      ctx.response.body = o.saved ? o.saved(name, result) : { saved: name };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });

  router.delete(`${o.path}/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    try {
      await configStore.remove(o.domain, name, { by: writerOf(ctx) });
      ctx.response.body = o.deleted ? o.deleted(name) : { deleted: name };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });
}

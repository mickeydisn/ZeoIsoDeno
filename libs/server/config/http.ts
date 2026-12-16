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
import { CONFIG_CLIENT_HEADER } from "../../engine/config/types.ts";
import { fail } from "../files.ts";
import { ConfigError } from "./store.ts";

/** The web client that sent the request (X-Config-Client), copied into the change as `by`. */
export const writerOf = (ctx: Context): string | undefined => ctx.request.headers.get(CONFIG_CLIENT_HEADER) ?? undefined;

/** Answers a ConfigError with its status and message; rethrows anything else. */
export function answerStoreError(ctx: Context, error: unknown): void {
  if (error instanceof ConfigError) return fail(ctx, error.status, error.message);
  throw error;
}

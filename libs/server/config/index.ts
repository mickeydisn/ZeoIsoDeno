/**
 * The server's config store: one per process, shared by every app router
 * (webServer.ts mounts them all in one process; a standalone app gets its
 * own through serveStandalone).
 *
 *   import { configStore } from "../lib/server/config/index.ts";
 *   await configStore.write("asset-manager", name, value, { by });
 *   configStore.bus.on({ domain: "asset-composer" }, (change) => ...);
 *
 * Its routes (/api/config, /api/config/events, ...): configStoreRouter(),
 * which also starts the pipeline (pipeline.ts): a change rebuilds what reads it.
 * The browser side: lib/web/configClient.ts.
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { BUILDERS, CONFIG_HANDLERS, DOMAIN_ROUTES } from "../registry.ts";
import { ConfigPipeline } from "./pipeline.ts";
import { configRoutes } from "./routes.ts";
import { ConfigStore } from "./store.ts";

export { ConfigError, ConfigStore } from "./store.ts";

/** The repository root: the domains' folders are relative to it. */
const REPO_ROOT = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1").replace(/\/$/, "");

export const configStore = new ConfigStore(REPO_ROOT, CONFIG_HANDLERS);

/** Its reactions: what reads a changed config (or source image) is rebuilt, in pipeline order. */
export const configPipeline = new ConfigPipeline(configStore, BUILDERS);

let router: Router | null = null;

/** The routes of configStore (made once; starts the watcher of iso-config/ and the pipeline). */
export const configStoreRouter = (): Router => (router ??= configRoutes(configStore, configPipeline, undefined, DOMAIN_ROUTES));

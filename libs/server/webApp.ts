/**
 * Shared server side of the apps web apps (building, composer, ...).
 *
 * `mountWebApp(router, { mount, webDir })` serves:
 *   <mount>            -> redirect to <mount>/
 *   <mount>/lib/*      -> libs/web/*   (shared css, ...)
 *   <mount>/*          -> <webDir>/*                (index.html by default)
 * Any `.ts` file is bundled with esbuild on request, so the browser loads
 * `<mount>/main.ts` as one ES module (imports of lib/web/*.ts included).
 *
 * Register an app's API routes on the router BEFORE calling mountWebApp:
 * the static route matches every path under <mount>/.
 */
import { Application, type Context, Router, send } from "https://deno.land/x/oak/mod.ts";
import { denoPlugins } from "jsr:@luca/esbuild-deno-loader@^0.11.1";
import * as esbuild from "npm:esbuild@0.20.2";
import { configStoreRouter } from "./config/index.ts";

/** Absolute path of a file or folder, relative to the calling module. */
export function pathFrom(moduleUrl: string, rel: string): string {
  return decodeURIComponent(new URL(rel, moduleUrl).pathname).replace(/^\/([A-Za-z]:)/, "$1");
}

/** libs/web: the shared browser files. */
export const LIB_WEB_DIR = pathFrom(import.meta.url, "../web");

/** Bundles one browser entry point (and its imports) into an ES module. */
export async function bundleTs(entry: string): Promise<string> {
  const result = await esbuild.build({
    plugins: [...denoPlugins()],
    entryPoints: [entry.replace(/^([A-Za-z]:)/, "file:///$1").replaceAll("\\", "/")],
    write: false,
    bundle: true,
    format: "esm",
  });
  return result.outputFiles[0].text;
}

/** Sends `rel` from `root`: bundled if it is a .ts file, as is otherwise. */
async function sendFile(ctx: Context, root: string, rel: string, label: string): Promise<void> {
  const file = rel || "index.html";
  if (file.split("/").includes("..")) {
    ctx.response.status = 400;
    return;
  }
  if (file.endsWith(".ts")) {
    try {
      ctx.response.headers.set("Content-Type", "application/javascript");
      ctx.response.body = await bundleTs(`${root}/${file}`);
      ctx.response.status = 200;
    } catch (error) {
      console.error(`${label} TS build error:`, error);
      ctx.response.status = 500;
      ctx.response.body = `Failed to compile TypeScript: ${(error as Error).message}`;
    }
    return;
  }
  try {
    await send(ctx, file, { root, index: "index.html" });
  } catch {
    ctx.response.status = 404;
    ctx.response.body = `${label}: file not found`;
  }
}

export interface WebAppOptions {
  /** URL prefix, e.g. "/asset-composer". */
  mount: string;
  /** Absolute path of the app's web folder. */
  webDir: string;
}

/** Adds the static routes of a web app (and of lib) to `router`. */
export function mountWebApp(router: Router, { mount, webDir }: WebAppOptions): Router {
  const label = mount.replace(/^\//, "");
  const libPrefix = new RegExp(`^${mount}/lib/?`);
  const appPrefix = new RegExp(`^${mount}/?`);

  router.get(`${mount}/lib/(.*)`, (ctx) =>
    sendFile(ctx, LIB_WEB_DIR, ctx.request.url.pathname.replace(libPrefix, ""), "lib"));
  router.get(`${mount}/(.*)`, (ctx) =>
    sendFile(ctx, webDir, ctx.request.url.pathname.replace(appPrefix, ""), label));
  // Oak matches `${mount}` for `${mount}/` too: only redirect the bare path,
  // so relative URLs (./main.ts) resolve under `${mount}/`.
  router.get(mount, async (ctx) => {
    if (ctx.request.url.pathname === mount) ctx.response.redirect(`${mount}/`);
    else await sendFile(ctx, webDir, "", label);
  });
  return router;
}

/**
 * What the apps menu asks the server of its page. `main`: this server serves every app
 * (links stay on it). The 3D links: 204 "nothing here" when no 3D router answered before, not a 404.
 */
export function appsAnswers(main: boolean) {
  return async (ctx: Context, next: () => Promise<unknown>): Promise<void> => {
    const path = ctx.request.url.pathname;
    if (path === "/apps/server.json" && main) ctx.response.body = { main };
    else if (path === "/apps/server.json" || path === "/apps/menu-3d.json") ctx.response.status = 204;
    else await next();
  };
}

/** Runs one router on its own server (for `deno run` of a single app), with the config store's routes. */
export async function serveStandalone(router: Router, port: number, mount: string): Promise<void> {
  const app = new Application();
  app.use(appsAnswers(false));
  const config = configStoreRouter();
  app.use(config.routes());
  app.use(config.allowedMethods());
  app.use(router.routes());
  app.use(router.allowedMethods());
  console.log(`${mount.slice(1)}: http://localhost:${port}${mount}/`);
  await app.listen({ port });
}

export interface DefineWebAppOptions {
  /** URL prefix, e.g. "/generator-city". */
  mount: string;
  /** Port of `deno run -A apps/<app>/serve.ts` (PORT overrides it). */
  port: number;
  /** The app's API routes. Run before the static routes, which match every path under `mount`. */
  routes?: (router: Router) => void;
}

/**
 * The one skeleton of apps/<app>/serve.ts: a router with the app's API routes,
 * then its static routes (`<app>/web`). `serve()` runs it alone (see serveStandalone).
 * `moduleUrl` is the serve.ts's `import.meta.url`.
 */
export function defineWebApp(moduleUrl: string, { mount, port, routes }: DefineWebAppOptions) {
  const router = new Router();
  routes?.(router);
  mountWebApp(router, { mount, webDir: pathFrom(moduleUrl, "./web") });
  return {
    router,
    mount,
    serve: () => serveStandalone(router, Number(Deno.env.get("PORT") ?? port), mount),
  };
}

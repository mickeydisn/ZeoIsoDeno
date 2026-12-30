/**
 * A small READ ONLY server for a phone of the same wifi: the page of the Demo Quarter, and the
 * configs it reads (rules, buildings, map, plants, asset configs), gzipped when large.
 * Only GET and HEAD are answered; every other method gets 405.
 *
 *   deno task demo      (from the root: listens on 0.0.0.0, port 8095; PORT overrides it)
 */
import { Application, type Context, Router, send } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../../libs/server/webApp.ts";
import { addVoxelEnvStateRoute } from "../../libs/server/voxel/voxelFiles.ts";
import { readGameText } from "../../libs/server/rules/gameRules.ts";
import { readMapConfigs } from "../../libs/server/map/mapConfigs.ts";
import { assetConfigRouter } from "../../libs/server/asset/assetConfigFiles.ts";
import { demoQuarterRouter } from "./serve.ts";

const REPO_ROOT = pathFrom(import.meta.url, "../../");
const GZIP_OVER = 50_000;
const encoder = new TextEncoder();

async function gzip(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** A JSON answer (object, or a body whose type is JSON) becomes bytes; anything else is left alone. */
function jsonBytes(ctx: Context): Uint8Array | null {
  const body = ctx.response.body, type = ctx.response.headers.get("content-type") ?? "";
  if (body instanceof Uint8Array) return type.includes("json") ? body : null;
  if (typeof body === "string") return type.includes("json") ? encoder.encode(body) : null;
  if (Array.isArray(body) || (body !== null && typeof body === "object" && Object.getPrototypeOf(body) === Object.prototype)) {
    return encoder.encode(JSON.stringify(body));
  }
  return null;
}

/** The address of every IPv4 that is not loopback, to open from a phone. */
function addresses(port: number): string[] {
  const ips = Deno.networkInterfaces().filter((i) => i.family === "IPv4" && !i.address.startsWith("127."));
  return [`http://localhost:${port}/demo-quarter/`, ...ips.map((i) => `http://${i.address}:${port}/demo-quarter/`)];
}

/** Listens until `signal` aborts. Prints the addresses to open (localhost, then the wifi ones). */
export async function servePhone(port: number, options: { hostname?: string; signal?: AbortSignal } = {}): Promise<void> {
  const app = new Application();

  // Read only: every method but GET and HEAD is refused, before anything else.
  app.use(async (ctx, next) => {
    if (ctx.request.method !== "GET" && ctx.request.method !== "HEAD") {
      ctx.response.status = 405;
      ctx.response.headers.set("Allow", "GET, HEAD");
      return;
    }
    await next();
  });
  app.use(async (ctx, next) => {
    if (ctx.request.url.pathname === "/") return void ctx.response.redirect("/demo-quarter/");
    ctx.response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
    ctx.response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
    await next();
  });
  // Gzip for the large JSON answers, when the browser accepts it.
  app.use(async (ctx, next) => {
    await next();
    if (!/\bgzip\b/.test(ctx.request.headers.get("accept-encoding") ?? "")) return;
    const bytes = jsonBytes(ctx);
    if (!bytes || bytes.length <= GZIP_OVER) return;
    ctx.response.body = await gzip(bytes);
    ctx.response.headers.set("Content-Type", "application/json; charset=utf-8");
    ctx.response.headers.set("Content-Encoding", "gzip");
    ctx.response.headers.set("Vary", "Accept-Encoding");
  });

  const api = new Router();
  api.get("/game-rules/api/state", async (ctx) => void (ctx.response.body = { game: await readGameText() }));
  api.get("/generator-map/api/state", async (ctx) => void (ctx.response.body = { configs: await readMapConfigs() }));
  addVoxelEnvStateRoute(api);
  api.get("/img/(.*)", async (ctx) => {
    const rel = decodeURIComponent(ctx.request.url.pathname.slice(1));
    if (rel.split("/").includes("..") || rel.includes("\0")) return void (ctx.response.status = 400);
    try {
      await send(ctx, rel, { root: REPO_ROOT });
    } catch {
      ctx.response.status = 404;
    }
  });

  app.use(demoQuarterRouter.routes());
  app.use(api.routes());
  app.use(assetConfigRouter.routes());

  const hostname = options.hostname ?? "0.0.0.0";
  app.addEventListener("listen", () => {
    console.log("Open one of these addresses (a phone must be on the same wifi):");
    for (const url of addresses(port)) console.log(`  ${url}`);
  });
  // oak's listen() does not always settle once aborted: the abort ends the wait too
  const stopped = new Promise<void>((done) => options.signal?.addEventListener("abort", () => done(), { once: true }));
  await Promise.race([app.listen({ hostname, port, signal: options.signal }), stopped]);
}

if (import.meta.main) await servePhone(Number(Deno.env.get("PORT") ?? 8095));

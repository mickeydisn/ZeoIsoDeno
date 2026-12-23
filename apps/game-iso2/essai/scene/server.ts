/**
 * Server of the trial of the drawing: the page, the real sheets and map configs, and the test sheets. Saves nothing.
 *   deno run -A --no-lock apps/game-iso2/essai/scene/server.ts [port]      then http://localhost:8123/?town=6&walkers=100
 */
import { extname } from "jsr:@std/path@1";
import { bundleTs, pathFrom } from "../../../../libs/server/webApp.ts";
import { readMapConfigs } from "../../../../libs/server/map/mapConfigs.ts";
import { encodePng } from "@iso-engine/raster/png.ts";
import { ASSET_CONFIG_URL } from "@iso-engine/config/paths.ts";
import { testSheets } from "./testSheets.ts";

const ROOT = pathFrom(import.meta.url, "../../../../"), HERE = pathFrom(import.meta.url, "./");
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".ts": "application/javascript", ".png": "image/png" };

export async function startTrial(port: number, signal?: AbortSignal) {
  const made = testSheets(), png = new Map<string, Uint8Array>();
  for (const { image, config } of made) png.set(`/img/asset-opti/${config.src}`, await encodePng(image));
  const configs: unknown[] = made.map((m) => m.config);
  for await (const f of Deno.readDir(`${ROOT}iso-config/asset-manager`)) {
    if (f.name.endsWith(".json")) configs.push(JSON.parse(await Deno.readTextFile(`${ROOT}iso-config/asset-manager/${f.name}`)));
  }
  // made before the page is opened: on a busy PC they take longer than a browser waits
  const bundles = new Map<string, string>();
  for (const file of ["page.ts", "worker.ts"]) bundles.set(`/${file}`, await bundleTs(HERE + file));
  const server = Deno.serve({ port, hostname: "127.0.0.1", signal, onListen: () => console.log(`http://localhost:${port}/`) }, async (request) => {
    const path = decodeURIComponent(new URL(request.url).pathname), type = TYPES[extname(path)] ?? "application/octet-stream";
    const reply = (body: BodyInit, as = type) => new Response(body, { headers: { "content-type": as } });
    try {
      if (path === "/favicon.ico") return new Response(null, { status: 204 });
      if (path === "/") return reply(await Deno.readTextFile(`${HERE}index.html`), TYPES[".html"]);
      if (path === ASSET_CONFIG_URL) return Response.json(configs);
      if (path === "/generator-map/api/state") return Response.json({ configs: await readMapConfigs() });
      if (png.has(path)) return reply(png.get(path)! as BodyInit);
      if (path.startsWith("/img/") && !path.includes("..")) return reply(await Deno.readFile(ROOT + path.slice(1)));
      if (bundles.has(path)) return reply(bundles.get(path)!);
    } catch (e) {
      console.error(path, e instanceof Deno.errors.NotFound ? "not found" : e);
    }
    return new Response("not found", { status: 404 });
  });
  return server;
}

if (import.meta.main) await startTrial(Number(Deno.args[0] ?? 8123)).then((s) => s.finished);

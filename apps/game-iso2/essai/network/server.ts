/**
 * Server of the trial of the living network: the page, the sheets, the rules and the state built by them. Saves nothing.
 *   deno run -A --no-lock apps/game-iso2/essai/network/server.ts [port]      then http://localhost:8128/?zoom=1
 */
import { extname } from "jsr:@std/path@1";
import { bundleTs, pathFrom } from "../../../../libs/server/webApp.ts";
import { readMapConfigs } from "../../../../libs/server/map/mapConfigs.ts";
import { readGameText } from "../../../../libs/server/rules/gameRules.ts";
import { checkRules } from "../../../../libs/engine/game/rules.ts";
import { serialize } from "../../../../libs/engine/game/save.ts";
import { ASSET_CONFIG_URL } from "../../../../libs/engine/config/paths.ts";
import { buildTrial } from "./build.ts";

const ROOT = pathFrom(import.meta.url, "../../../../"), HERE = pathFrom(import.meta.url, "./");
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".ts": "application/javascript", ".png": "image/png", ".json": "application/json" };

export async function startNetworkTrial(port: number, signal?: AbortSignal) {
  const text = await readGameText(), { state, refused } = buildTrial(checkRules(JSON.parse(text)).rules);
  console.log(`state: ${state.rail?.trains.length} trains, ${state.belts?.reduce((n, b) => n + (b.line?.length ?? 0), 0)} goods, ${Object.keys(state.paths).length} path tiles, ${Object.keys(state.earth ?? {}).length} tiles graded, ${Object.keys(state.ramps ?? {}).length} ramp tiles`);
  for (const r of refused.slice(0, 6)) console.log("refused", r);
  const configs: unknown[] = [];
  for await (const f of Deno.readDir(`${ROOT}iso-config/asset-manager`)) {
    if (f.name.endsWith(".json")) configs.push(JSON.parse(await Deno.readTextFile(`${ROOT}iso-config/asset-manager/${f.name}`)));
  }
  const bundles = new Map<string, string>();
  for (const file of ["page.ts", "worker.ts"]) bundles.set(`/${file}`, await bundleTs(HERE + file));
  return Deno.serve({ port, hostname: "127.0.0.1", signal, onListen: () => console.log(`http://localhost:${port}/`) }, async (request) => {
    const path = decodeURIComponent(new URL(request.url).pathname), type = TYPES[extname(path)] ?? "application/octet-stream";
    const reply = (body: BodyInit, as = type) => new Response(body, { headers: { "content-type": as } });
    try {
      if (path === "/") return reply(await Deno.readTextFile(`${HERE}index.html`), TYPES[".html"]);
      if (path === "/favicon.ico") return new Response(null, { status: 204 });
      if (path === "/state.json") return reply(serialize(state), TYPES[".json"]);
      if (path === "/rules.json") return reply(text, TYPES[".json"]);
      if (path === ASSET_CONFIG_URL) return Response.json(configs);
      if (path === "/generator-map/api/state") return Response.json({ configs: await readMapConfigs() });
      if (path.startsWith("/img/") && !path.includes("..")) return reply(await Deno.readFile(ROOT + path.slice(1)));
      if (bundles.has(path)) return reply(bundles.get(path)!);
    } catch (e) {
      console.error(path, e instanceof Deno.errors.NotFound ? "not found" : e);
    }
    return new Response("not found", { status: 404 });
  });
}

if (import.meta.main) await startNetworkTrial(Number(Deno.args[0] ?? 8128)).then((s) => s.finished);

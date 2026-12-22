/**
 * The data of the player build: the server's own routes are asked (in this process, no port opened), so the files hold
 * exactly what the site serves; then what the game never reads is left out.
 */
import { Application } from "https://deno.land/x/oak/mod.ts";
import { gameRulesRouter } from "../../apps/game-rules/serve.ts";
import { world3dRouter } from "../../apps/game-world3d/serve.ts";
import { worldRouter } from "../../apps/game-world/serve.ts";
import { voxelEnvRouter } from "../../apps/asset-voxel-env/serve.ts";
import { buildingConfigRouter } from "../../apps/building-config/serve.ts";
import { toolsCityRouter } from "../../apps/generator-city/serve.ts";
import { DATA_FILES } from "./dataFiles.ts";

type Json = Record<string, unknown>;

const only = (o: unknown, name: string): Json => {
  const value = (o as Json)[name];
  if (value === undefined) throw new Error(`config "${name}" not found`);
  return { [name]: value };
};

/** What the page keeps of each answer (`map`: the map the game is played on). */
function trim(file: string, body: Json, map: string): Json {
  if (file === "rules.json") return { game: body.game }; // every age merged into one text
  if (file === "world.json") return { configs: only(body.configs, map) };
  if (file === "render.json") return { configs: only(body.configs, "default") };
  if (file === "towns.json") {
    const configs = body.configs as Json;
    return { configs: map in configs ? { [map]: configs[map] } : {} };
  }
  if (file === "buildings.json") {
    const { old: _old, ...kept } = body; // the old 2D pictures of the editors
    return kept;
  }
  return body;
}

/** Every data file of the player build: name -> JSON text. */
export async function playerData(map: string): Promise<Record<string, string>> {
  const app = new Application();
  for (const r of [gameRulesRouter, world3dRouter, worldRouter, voxelEnvRouter, buildingConfigRouter, toolsCityRouter]) app.use(r.routes());
  const out: Record<string, string> = {};
  for (const [url, file] of Object.entries(DATA_FILES)) {
    const res = await app.handle(new Request(`http://player${url}`));
    if (!res?.ok) throw new Error(`${url}: ${res?.status}`);
    out[file] = JSON.stringify(trim(file, await res.json(), map));
  }
  return out;
}

/**
 * The data of the player build: the server's own readers and routes (libs/server, asked in this process, no port
 * opened), so the files hold what the site serves; what the game never reads is left out.
 */
import { Application, Router } from "https://deno.land/x/oak/mod.ts";
import { CITY_CONF_DIR } from "@iso-engine/config/paths.ts";
import { addBuildingRoutes } from "../../../libs/server/building/buildings.ts";
import { addSoundRoutes } from "../../../libs/server/sound/soundRoutes.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { addVoxelEnvStateRoute } from "../../../libs/server/voxel/voxelFiles.ts";
import { addWorldRoutes } from "../../../libs/server/world/worldFiles.ts";
import { DATA_FILES } from "../player/dataFiles.ts";

type Json = Record<string, unknown>;

const ROOT = new URL("../../../", import.meta.url);
const read = (path: string) => Deno.readTextFile(new URL(path, ROOT));

const only = (o: unknown, name: string): Json => {
  const value = (o as Json)[name];
  if (value === undefined) throw new Error(`config "${name}" not found`);
  return { [name]: value };
};

/** What the page keeps of each route's answer (`map`: the map the game is played on). */
function trim(file: string, body: Json, map: string): Json {
  if (file === "world.json") return { configs: only(body.configs, map) };
  if (file === "buildings.json") {
    const { old: _old, ...kept } = body; // the old 2D pictures of the editors
    return kept;
  }
  return body;
}

/** The answers whose routes live in an editor's own folder, read from the same files. */
async function fromFiles(map: string): Promise<Record<string, Json>> {
  const town = await read(`${CITY_CONF_DIR}/${map}.json`).catch(() => null);
  return {
    "rules.json": { game: await readGameText() }, // every age merged into one text
    "render.json": { configs: { default: JSON.parse(await read("iso-config/3d-render/default.json")) } },
    "towns.json": { configs: town === null ? {} : { [map]: town } },
  };
}

/** Every data file of the player build: name -> JSON text. */
export async function playerData(map: string): Promise<Record<string, string>> {
  const router = new Router();
  addWorldRoutes(router);
  addVoxelEnvStateRoute(router);
  addBuildingRoutes(router);
  addSoundRoutes(router);
  const app = new Application();
  app.use(router.routes());
  const bodies = await fromFiles(map);
  const out: Record<string, string> = {};
  for (const [url, file] of Object.entries(DATA_FILES)) {
    let body = bodies[file];
    if (!body) {
      const res = await app.handle(new Request(`http://player${url}`));
      if (!res?.ok) throw new Error(`${url}: ${res?.status}`);
      body = trim(file, await res.json(), map);
    }
    out[file] = JSON.stringify(body);
  }
  return out;
}

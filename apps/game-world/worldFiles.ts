/**
 * Saved worlds: one SQLite file per world, read and written with the game's
 * persistence (iso-engine/map/persistence/db/serverDatabase.ts).
 *
 *   default        -> SERVER_DB_PATH (map_data.db), the game's own db; drawn with
 *                     iso-config/generator-map/default/, read live
 *   <name>         -> WORLD_DB_DIR/<name>.db; its map config files are copied
 *                     into its table world_meta when it is made
 *
 *   GET    /game-world/api/state                 -> { worlds: WorldInfo[], configs: { name: MapFiles } }
 *   GET    /game-world/api/worlds/:name          -> WorldState (info, map files, saved chunks)
 *   GET    /game-world/api/worlds/:name/deltas?x0&y0&x1&y1&cs
 *                                                -> { deltas: TileDelta[] } of tiles [x0, x1) × [y0, y1), chunks of cs tiles
 *   PUT    /game-world/api/worlds/:name          -> body { mapConfig, description }: makes <name>.db (409 if it exists)
 *   DELETE /game-world/api/worlds/:name          -> deletes <name>.db (not default)
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../../libs/server/webApp.ts";
import { exists, fail } from "../../libs/server/files.ts";
import { mapServerDatabase, serverDataBase } from "../../iso-engine/map/persistence/db/serverDatabase.ts";
import { SERVER_DB_PATH, WORLD_DB_DIR } from "../../iso-engine/map/persistence/const.ts";
import { readMapConfigs } from "../generator-map/configFiles.ts";
import { formatMapFiles, parseMapFiles } from "../../libs/engine/generator/map/conf.ts";
import { MAP_TEMPLATE } from "../../libs/engine/generator/map/model.ts";
import type { MapFiles } from "../../libs/engine/generator/map/types.ts";
import { chunkSpan, chunkTotals, compareWorlds, deltaData, isValidWorldName, metaFromRows, metaToRows, WORLD_DEFAULT } from "../../libs/engine/world/model.ts";
import type { TileDelta, WorldInfo, WorldMeta, WorldState } from "../../libs/engine/world/types.ts";

export const WORLD_API = "/game-world/api";
export const WORLD_DIR = pathFrom(import.meta.url, `../../${WORLD_DB_DIR}`);
/** Biggest area one deltas request may cover, in tiles. */
export const MAX_DELTA_AREA = 1024 * 1024;

const fileOf = (name: string) => `${WORLD_DIR}/${name}.db`;
const relFile = (name: string) => (name === WORLD_DEFAULT ? SERVER_DB_PATH : `${WORLD_DB_DIR}/${name}.db`);

/** Open dbs, by world name. The default world is the game's own instance. */
const opened = new Map<string, mapServerDatabase>();

/** The db of a world, opened once; null when the world has no file. */
export async function worldDb(name: string): Promise<mapServerDatabase | null> {
  if (name === WORLD_DEFAULT) return serverDataBase;
  const db = opened.get(name);
  if (db) return db;
  if (!isValidWorldName(name) || !(await exists(fileOf(name)))) return null;
  const fresh = new mapServerDatabase(fileOf(name));
  opened.set(name, fresh);
  return fresh;
}

/** Closes a world's db (the tests, and before a delete). */
export function closeWorld(name: string): void {
  const db = opened.get(name);
  if (!db) return;
  db.close();
  opened.delete(name);
}

/** Names of every world: default first, then the *.db files of WORLD_DIR. */
export async function worldNames(): Promise<string[]> {
  const names = [WORLD_DEFAULT];
  try {
    for await (const e of Deno.readDir(WORLD_DIR)) {
      const name = e.name.replace(/\.db$/, "");
      if (e.isFile && e.name.endsWith(".db") && isValidWorldName(name) && name !== WORLD_DEFAULT) names.push(name);
    }
  } catch {
    // no folder yet: only the default world
  }
  return names.sort(compareWorlds);
}

function infoOf(name: string, db: mapServerDatabase): WorldInfo {
  const meta = metaFromRows(db.getMeta());
  return { name, file: relFile(name), isDefault: name === WORLD_DEFAULT, ...meta, ...chunkTotals(db.getChunkSummary()) };
}

export async function listWorlds(): Promise<WorldInfo[]> {
  const out: WorldInfo[] = [];
  for (const name of await worldNames()) {
    const db = await worldDb(name);
    if (db) out.push(infoOf(name, db));
  }
  return out;
}

/** A world's map config files: its own copy, else the config folder it names (else default/). */
export async function worldFiles(meta: WorldMeta, configs?: Record<string, Partial<MapFiles>>): Promise<Partial<MapFiles>> {
  if (meta.mapFiles) return meta.mapFiles;
  const all = configs ?? await readMapConfigs();
  return all[meta.mapConfig] ?? all[MAP_TEMPLATE] ?? {};
}

export async function readWorld(name: string): Promise<WorldState | null> {
  const db = await worldDb(name);
  if (!db) return null;
  const info = infoOf(name, db);
  return { info, files: await worldFiles(info), chunks: db.getChunkSummary() };
}

/**
 * Makes WORLD_DIR/<name>.db with a copy of a map config's files (in the
 * stable format). Returns an error message, or the new world.
 */
export async function createWorld(
  name: string,
  mapConfig: string,
  description: string,
): Promise<{ world: WorldState } | { error: string; status: number }> {
  if (!isValidWorldName(name)) return { error: "name: letters, digits, _ and - only (64 at most)", status: 400 };
  if (name === WORLD_DEFAULT || (await exists(fileOf(name)))) return { error: `the world ${name} already exists`, status: 409 };
  const configs = await readMapConfigs();
  const files = configs[mapConfig];
  if (!files) return { error: `no map config iso-config/generator-map/${mapConfig}/`, status: 400 };
  const { conf } = parseMapFiles(files);
  await Deno.mkdir(WORLD_DIR, { recursive: true });
  const db = new mapServerDatabase(fileOf(name));
  opened.set(name, db);
  await db.setMeta(metaToRows({
    mapConfig,
    mapFiles: formatMapFiles(conf),
    description: description.trim().slice(0, 500),
    createdAt: new Date().toISOString(),
  }));
  return { world: (await readWorld(name))! };
}

/** Deletes a world's db file (and the -wal / -shm files of SQLite). */
export async function deleteWorld(name: string): Promise<{ error: string; status: number } | null> {
  if (name === WORLD_DEFAULT) return { error: `${SERVER_DB_PATH} is the game's own db: it cannot be deleted`, status: 400 };
  if (!isValidWorldName(name) || !(await exists(fileOf(name)))) return { error: `the world ${name} does not exist`, status: 404 };
  closeWorld(name);
  for (const suffix of ["", "-wal", "-shm"]) await Deno.remove(fileOf(name) + suffix).catch(() => {});
  return null;
}

/** Saved tiles of [x0, x1) × [y0, y1), chunks of `cs` tiles. */
export function readDeltas(db: mapServerDatabase, x0: number, y0: number, x1: number, y1: number, cs: number): TileDelta[] {
  const [cx0, cx1] = chunkSpan(x0, x1, cs), [cy0, cy1] = chunkSpan(y0, y1, cs);
  return db.getDeltasInRange(cx0, cx1, cy0, cy1, x0, x1, y0, y1).map((r) => ({ x: r.x, y: r.y, data: deltaData(r.data) }));
}

function nameParam(ctx: Context & { params: { name?: string } }): string | null {
  const name = ctx.params.name ?? "";
  if (isValidWorldName(name)) return name;
  fail(ctx, 400, "name: letters, digits, _ and - only (64 at most)");
  return null;
}

/** Adds the API routes. Register before mountWebApp's static route. */
export function addWorldRoutes(router: Router): void {
  router.get(`${WORLD_API}/state`, async (ctx) => {
    ctx.response.body = { worlds: await listWorlds(), configs: await readMapConfigs() };
  });

  router.get(`${WORLD_API}/worlds/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    const world = await readWorld(name);
    if (!world) return fail(ctx, 404, `the world ${name} does not exist`);
    ctx.response.body = world;
  });

  router.get(`${WORLD_API}/worlds/:name/deltas`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    const q = ctx.request.url.searchParams;
    const [x0, y0, x1, y1, cs] = ["x0", "y0", "x1", "y1", "cs"].map((k) => Number(q.get(k) ?? NaN));
    if (![x0, y0, x1, y1, cs].every(Number.isInteger) || x1 <= x0 || y1 <= y0 || cs < 1) {
      return fail(ctx, 400, "x0, y0, x1, y1, cs: whole numbers, x1 > x0, y1 > y0, cs ≥ 1");
    }
    if ((x1 - x0) * (y1 - y0) > MAX_DELTA_AREA) return fail(ctx, 400, `at most ${MAX_DELTA_AREA} tiles per request`);
    const db = await worldDb(name);
    if (!db) return fail(ctx, 404, `the world ${name} does not exist`);
    ctx.response.body = { deltas: readDeltas(db, x0, y0, x1, y1, cs) };
  });

  router.put(`${WORLD_API}/worlds/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    let body: { mapConfig?: unknown; description?: unknown };
    try {
      body = await ctx.request.body.json();
    } catch {
      return fail(ctx, 400, "body: JSON { mapConfig, description }");
    }
    if (typeof body?.mapConfig !== "string") return fail(ctx, 400, "mapConfig: the name of a folder of iso-config/generator-map");
    const out = await createWorld(name, body.mapConfig, typeof body.description === "string" ? body.description : "");
    if ("error" in out) return fail(ctx, out.status, out.error);
    ctx.response.body = out.world;
  });

  router.delete(`${WORLD_API}/worlds/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    const err = await deleteWorld(name);
    if (err) return fail(ctx, err.status, err.error);
    ctx.response.body = { deleted: name };
  });
}

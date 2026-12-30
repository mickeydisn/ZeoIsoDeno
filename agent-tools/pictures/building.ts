/**
 * One chosen building drawn to a PNG, headless, in the game's iso view (a growing quarter at a middle size).
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/pictures/building.ts <building id> <out.png> [seed]
 * Writes only <out.png> (give a path outside the repo); an unknown id prints the closest ids.
 */
import { encodePng } from "@iso-engine/raster/png.ts";
import { type BuildingFiles, readLibrary } from "@iso-engine/generator/building/assemble/library.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { placeBuilding } from "@iso-engine/generator/building/place.ts";
import { MapStore } from "@iso-engine/map/store.ts";
import { FlatSource } from "@iso-engine/map/source.ts";
import { noSync } from "@iso-engine/map/sync.ts";
import { REPO_ROOT } from "../../libs/server/asset/assetConfigFiles.ts";
import { readGameText } from "../../libs/server/rules/gameRules.ts";
import { compose, grown } from "../../apps/game-iso2/tools/quarterThumbs.ts";

const folder = (dir: string): Record<string, unknown> =>
  Object.fromEntries([...Deno.readDirSync(`${REPO_ROOT}/iso-config/${dir}`)].filter((e) => e.name.endsWith(".json"))
    .map((e) => [e.name.slice(0, -5), JSON.parse(Deno.readTextFileSync(`${REPO_ROOT}/iso-config/${dir}/${e.name}`))]));

/** A building that does not grow: placed on a flat map, its item actions read back as tiles. */
function placed(cfg: ReturnType<typeof normalizeConfig>, seed: number): LayoutTile[] {
  const r = placeBuilding(cfg, new MapStore(new FlatSource(), { sync: noSync }), 10, 10, null, { seed });
  if (!r.ok) throw new Error(r.error);
  return (r.actions as unknown as { func: string; x: number; y: number; assetKey: string; h: number; off?: { x: number; y: number } }[])
    .filter((a) => a.func === "itemAddKey")
    .map((a) => ({ x: a.x, y: a.y, solid: null, items: [{ key: a.assetKey, up: a.h, ox: a.off?.x ?? 0, oy: a.off?.y ?? 0 }] }));
}

/** Letters to change to turn one id into the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

const [id, out, seed = "1"] = Deno.args;
if (!id || !out) {
  console.error("Use: building.ts <building id> <out.png> [seed]");
  Deno.exit(1);
}
const library = readLibrary({ graphs: folder("generator-building-graph"), kits: folder("asset-building-kit"), kits3d: folder("asset-voxel-building-kit"), buildings: folder("building-config") } as BuildingFiles);
if (!Object.hasOwn(library.configs, id)) {
  const score = (other: string) => distance(id, other) - (other.includes(id) ? other.length : 0);
  console.error(`Unknown building "${id}". Closest: ${Object.keys(library.configs).sort((a, b) => score(a) - score(b)).slice(0, 8).join(", ")}`);
  Deno.exit(1);
}
const cfg = normalizeConfig(structuredClone(library.configs[id]));
const def = checkRules(JSON.parse(await readGameText())).rules!.builds.find((b) => b.grows?.config === id);
const tiles = def ? grown(def.grows!, cfg, Number(seed))?.tiles : placed(cfg, Number(seed));
if (!tiles) throw new Error(`${id}: could not be grown with seed ${seed}`);
const picture = await compose(tiles, null);
await Deno.writeFile(out, await encodePng(picture));
console.log(out, picture.width, picture.height);

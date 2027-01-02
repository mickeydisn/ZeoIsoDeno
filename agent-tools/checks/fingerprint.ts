/**
 * One hash per item and a total, to prove that a refactor changed no drawing, rule or placeable building.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/checks/fingerprint.ts   prints the hashes
 *   ... fingerprint.ts --save <file>     also writes them
 *   ... fingerprint.ts --compare <file>  lists what differs, exit 1 if anything does
 * Items are keyed by what they draw, never by source file, so code may move.
 */
import { createHash } from "node:crypto";
import { checkRules, formatRules } from "../../libs/engine/game/rules.ts";
import { FOOTPRINTS } from "../../libs/engine/game/sites/footprints.ts";
import { subRng } from "../../libs/engine/asset/voxelEnv/params.ts";
import { BUILDING_ARCHETYPES } from "../../libs/engine/generator/voxelBuilding/archetypes.ts";
import { tileShape } from "../../libs/engine/generator/voxelBuilding/model/edges.ts";
import { dungeonPieces, pieceFaces } from "../../libs/engine/generator/voxelBuilding/places/dungeonCatalogue.ts";
import { dungeonScene } from "../../libs/engine/generator/voxelBuilding/places/dungeonScene.ts";
import { outpostPieces } from "../../libs/engine/generator/voxelBuilding/places/outpostCatalogue.ts";
import { outpostScene } from "../../libs/engine/generator/voxelBuilding/places/outpostScene.ts";
import { DUNGEON_THINGS } from "../../libs/engine/generator/voxelBuilding/kits/dungeons/dungeons.ts";
import { DUNGEON_CUT } from "../../libs/engine/generator/voxelBuilding/kits/dungeons/cut/dungeonsCut.ts";
import { OUTPOST_CUTS } from "../../libs/engine/generator/voxelBuilding/kits/outposts/outpostsCut.ts";
import { PLACEABLE_DATA, PLACEABLES } from "../../libs/engine/generator/voxelBuilding/placeable/placeableData.ts";
import { CELL, DUNGEONS, type DungeonId } from "../../libs/engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { OUTPOSTS, type OutpostPeople } from "../../libs/engine/generator/building/grow/outposts/outpostConfig.ts";
import { readGameText } from "../../libs/server/rules/gameRules.ts";

const items = new Map<string, string>();
const hash = (x: unknown) => createHash("sha1").update(JSON.stringify(x) ?? "undefined").digest("hex").slice(0, 16);
/** A drawing that throws is an item too: its message must not change either. */
function add(name: string, make: () => unknown) {
  if (items.has(name)) throw new Error(`two items named ${name}`);
  try {
    items.set(name, hash(make()));
  } catch (e) {
    items.set(name, `ERR ${(e as Error).message.slice(0, 60)}`);
  }
}

// ---------- drawings ----------

// a free corner, a door, an inside tile, a fenced corner: enough faces, and the run stays under a minute
const SHAPES = [["H_out", "H_l", "H_eq", "H_r"], ["H_eq", "H_door", "H_eq", "H_out"], ["H_eq", "H_eq", "H_eq", "H_eq"], ["CL_outD", "CL_out", "H_l", "H_r"]].map((f) => tileShape(f, "H"));
function kit(name: string, { archetype, params }: { archetype: string; params?: Record<string, unknown> }) {
  add(name, () => {
    const a = BUILDING_ARCHETYPES.get(archetype)!;
    const merged = { ...a.defaults, ...params } as Parameters<typeof a.generate>[0];
    return SHAPES.map((s) => [0, 1].map((seed) => a.generate(merged, s, { seed, envModels: {} })));
  });
}
const KITS = new URL("../../iso-config/asset-voxel-building-kit/", import.meta.url);
const files = [...Deno.readDirSync(KITS)].map((e) => e.name).filter((n) => n.endsWith(".json")).sort();
for (const f of files) kit(`kit/${f.slice(0, -5)}`, JSON.parse(Deno.readTextFileSync(new URL(f, KITS))));
for (const [name, conf] of Object.entries(PLACEABLE_DATA.kits)) kit(`placedKit/${name}`, conf);

for (const [name, draw] of Object.entries(DUNGEON_THINGS)) add(`thing/${name}`, () => draw(subRng(7, name), CELL));
for (const id of Object.keys(DUNGEONS) as DungeonId[]) {
  add(`dungeon/${id}`, () => dungeonScene(id, 1));
  for (const p of dungeonPieces(id)) add(`piece/${p.id}`, () => pieceFaces(p, 1));
}
for (const people of Object.keys(OUTPOSTS) as OutpostPeople[]) {
  for (const [size, step] of Object.entries(OUTPOSTS[people].growth.sizes)) add(`outpost/${people}/${size}`, () => outpostScene(people, 1, step));
  for (const p of outpostPieces(people)) add(`piece/${people}:${p.id}`, () => p.faces(1));
}
for (const [set, cut] of [["dungeons", DUNGEON_CUT] as const, ...Object.entries(OUTPOST_CUTS)]) {
  for (const t of cut.tiles) add(`cut/${set}/${t.name}`, () => cut.tileFaces(t.name));
}

// ---------- the rules as the game reads them ----------

const rules = JSON.parse(formatRules(checkRules(JSON.parse(await readGameText())).rules));
for (const [key, value] of Object.entries(rules)) {
  if (!Array.isArray(value)) add(`rules/${key}`, () => value);
  else {
    // the order counts too
    add(`rules/${key}`, () => value);
    value.forEach((e, i) => add(`rules/${key}/${e?.id ?? e?.code ?? i}#${i}`, () => e));
  }
}

// ---------- placeable buildings and footprints ----------

add("placeable/list", () => PLACEABLES);
for (const [part, all] of Object.entries(PLACEABLE_DATA)) for (const [id, v] of Object.entries(all)) add(`placeable/${part}/${id}`, () => v);
for (const [id, size] of FOOTPRINTS) add(`footprint/${id}`, () => size);

// ---------- print, save, compare ----------

const lines = [...items].map(([name, h]) => `${name} ${h}`).sort();
const total = `TOTAL ${hash(lines)} (${items.size} items, ${[...items.values()].filter((h) => h.startsWith("ERR")).length} errors)`;
const [flag, path] = Deno.args;
if (flag === "--compare") {
  const ref = new Map<string, string>(Object.entries(JSON.parse(Deno.readTextFileSync(path))));
  const differs = [...new Set([...ref.keys(), ...items.keys()])].filter((n) => ref.get(n) !== items.get(n)).sort();
  for (const n of differs) console.log(`${!ref.has(n) ? "added" : !items.has(n) ? "removed" : "changed"} ${n}`);
  console.log(`${differs.length} differ\n${total}`);
  Deno.exit(differs.length ? 1 : 0);
}
if (flag === "--save") Deno.writeTextFileSync(path, JSON.stringify(Object.fromEntries(items), null, 1));
else console.log(lines.join("\n"));
console.log(total);

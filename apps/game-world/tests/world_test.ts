/** A save turned into a world: buildings where the save has them, structures of saved tiles, counts, search, zoom. */
import { assert, assertEquals } from "@std/assert";
import { newGame } from "@iso-engine/game/state.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { defaultMapConf } from "@iso-engine/generator/map/conf.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { fit, toWorld, zoomAt } from "../web/map/camera.ts";
import { gameWorld } from "../web/world/gameWorld.ts";
import { itemKind, itemLabel } from "../web/world/itemKinds.ts";
import { countTypes, entityAt, search } from "../web/world/query.ts";
import { tileWorld } from "../web/world/tileWorld.ts";
import type { Terrain } from "../web/world/terrain.ts";
import type { Placed } from "@iso-engine/game/types.ts";
import type { Entity, Layer } from "../web/world/model.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const flat = { ground: () => ({ rgb: new Uint8ClampedArray(), level: new Float32Array(), water: new Uint8Array() }), plantAt: () => null } as Terrain;

Deno.test("a game: its buildings on their tiles, its paths, its player", () => {
  const def = rules.builds.find((b) => b.id === "hut")!;
  const cells = [{ x: 4, y: 6 }, { x: 5, y: 6 }, { x: 4, y: 7 }, { x: 5, y: 7 }];
  const hut = { id: 7, build: def.id, x: 4, y: 6, r: 0, cells, built: true, progress: 1, store: [], input: [], worker: null, supply: null } as Placed;
  const s = { ...newGame(rules, { world: "w" }), placed: [hut], paths: { "0,0": true as const, "1,0": "rail" as const }, player: { x: 2.5, y: 2.5 } };
  const world = gameWorld(s, rules, new Map([["builds/hut", "age1_prehistoire"]]), flat, () => false);
  const found = world.entities.find((e) => e.id === "building:7")!;
  assertEquals([found.x, found.y, found.w, found.h, found.name], [4, 6, 2, 2, def.name]);
  assertEquals(found.links[0].href, "/game-rules/#age1_prehistoire/builds/hut");
  assertEquals(entityAt(world.entities, 5.5, 6.5, () => true)?.id, "building:7");
  assertEquals(entityAt(world.entities, 2.5, 2.5, () => true)?.id, "player");
  assertEquals(countTypes(world).filter((t) => t.layer === "ways").map((t) => t.type).sort(), ["Plank path", "Rail"]);
  assert(search(world.entities, def.name).some((e) => e.id === "building:7"));
});

Deno.test("saved tiles: built items that touch are one structure, frozen tiles are roads, boxes are notes", () => {
  const wall = { items: [{ key: "Wall-A_001_NE#C110" }] };
  const world = tileWorld(defaultMapConf(), [
    { x: 0, y: 0, data: wall },
    { x: 1, y: 1, data: { items: [{ key: "Roof-C_001_SW" }] } },
    { x: 9, y: 9, data: wall },
    { x: 3, y: 0, data: { isFrise: true, color: [60, 60, 70, 255] } },
    { x: 5, y: 5, data: { itemsBox: { title: "Hello\nmore", content: { text: "t" } } } },
    { x: 6, y: 6, data: null },
  ], new Map([["Wall-A_001", "walls.png"]]));
  const built = world.entities.filter((e) => e.layer === "buildings");
  assertEquals(built.map((e) => [e.type, e.cells!.length]), [["House (with roof)", 2], ["Walls", 1]]);
  assertEquals(built[1].links, [{ label: "Wall-A_001", href: "/asset-manager/#walls.png@Wall-A_001" }]);
  assertEquals(world.ways.get("3,0")?.type, "Road");
  assertEquals(world.entities.find((e) => e.layer === "notes")?.name, "Hello");
  assertEquals(itemLabel("rockLarge_NE#C110_B110"), "rockLarge");
  assert(itemKind("tree_pineTallA").nature && !itemKind("Wall-A_001").nature);
});

Deno.test("zoom keeps the tile under the pointer; fit shows the whole box", () => {
  const size = { w: 800, h: 600 }, camera = { x: 10, y: 20, ppt: 8 };
  const before = toWorld(camera, size, 100, 50), after = toWorld(zoomAt(camera, size, 100, 50, 3), size, 100, 50);
  assert(Math.abs(before.x - after.x) < 1e-9 && Math.abs(before.y - after.y) < 1e-9);
  assertEquals(fit({ x0: 0, y0: 0, x1: 100, y1: 300 }, size), { x: 50, y: 150, ppt: 2 });
});

Deno.test("under the pointer: a mark only on its dot, else the building; a plant never over a building", () => {
  const thing = (id: string, layer: Layer, x: number, y: number, w = 1, h = 1): Entity => ({ id, layer, type: id, typeName: id, name: id, x, y, w, h, color: "#000", facts: [], links: [] });
  const list = [thing("house", "buildings", 0, 0, 4, 4), thing("man", "citizens", 1.5, 1.5), thing("sheep", "animals", 6, 0), thing("oak", "plants", 2, 2)];
  const at = (x: number, y: number, ppt = 20) => entityAt(list, x, y, () => true, ppt)?.id;
  assertEquals(at(2, 2), "man"); // on his dot
  assertEquals(at(2.5, 2.3), "house"); // beside it, though inside his tile
  assertEquals(at(2.5, 2.5), "house"); // the oak's tile
  assertEquals(at(2.9, 2, 4), "house"); // small dots far out: still only the dot
  assertEquals(at(6.5, 0.5), "sheep");
  assertEquals(at(6.5, 0.95), "sheep"); // a near miss on open ground
  assertEquals(at(9, 9), undefined);
});

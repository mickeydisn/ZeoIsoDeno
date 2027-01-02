/** A growing building on the maps: its tiles, not its box; its parts counted with it. */
import { assert, assertEquals } from "@std/assert";
import { newGame } from "@iso-engine/game/state.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { layoutOf, walkableOf } from "@iso-engine/generator/building/grow/layout.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { BUILDINGS } from "../../../libs/engine/generator/building/tests/buildings.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { openTiles, outlineOf, useGrowConfigs } from "../../../libs/web/gameUi/map/growShape.ts";
import { gameWorld } from "../web/world/gameWorld.ts";
import { entityAt } from "../web/world/query.ts";
import type { Terrain } from "../web/world/terrain.ts";
import type { Placed } from "@iso-engine/game/types.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const flat = { ground: () => ({ rgb: new Uint8ClampedArray(), level: new Float32Array(), water: new Uint8Array() }), plantAt: () => null } as Terrain;

Deno.test("a grown building on the map: the tiles of its layout, its court apart, its part not doubled", () => {
  const def = rules.builds.find((b) => b.grows)!, g = def.grows!, cfg = normalizeConfig(structuredClone(BUILDINGS[g.config]));
  const a = grow(cfg, { config: g.config, seed: 1, units: [], blocked: [], reach: g.reach });
  assert(a.ok);
  const layout = layoutOf(cfg, a.names, a.grown, a.closed), cells = layout.map((t) => ({ x: t.x + 10, y: t.y + 20 }));
  const bare = { r: 0, built: true, progress: 1, store: [], input: [], worker: null, supply: null };
  const p = { ...bare, id: 1, build: def.id, x: 10, y: 20, cells, grow: { seed: 1, level: 0, names: a.names, grown: a.grown, closed: a.closed, done: [] } } as Placed;
  const part = { ...bare, id: 2, build: def.id, x: cells[0].x, y: cells[0].y, cells: [cells[0]], part: { of: 1, kind: "k", n: 1 } } as Placed;
  useGrowConfigs([BUILDINGS[g.config]]);
  assertEquals([...openTiles(p, rules)].sort(), [...walkableOf(layout)].map((k) => k.split(",").map(Number)).map(([x, y]) => `${x + 10},${y + 20}`).sort());
  const world = gameWorld({ ...newGame(rules, { world: "w" }), placed: [p, part] }, rules, new Map(), flat, () => false);
  const found = world.entities.filter((e) => e.layer === "buildings");
  assertEquals(found.map((e) => e.id), ["building:1"]);
  assertEquals([found[0].cells, found[0].paint!.length], [cells, cells.length]);
  // a tile of the box outside the shape is not the building
  const has = new Set(cells.map((c) => `${c.x},${c.y}`)), e = found[0];
  for (let x = e.x; x < e.x + e.w; x++) for (let y = e.y; y < e.y + e.h; y++) assertEquals(entityAt(found, x + 0.5, y + 0.5, () => true, 40)?.id === e.id, has.has(`${x},${y}`));
  assertEquals(outlineOf([{ x: 0, y: 0 }, { x: 1, y: 0 }]).length, 6);
});

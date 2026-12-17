import { assert, assertEquals } from "@std/assert";
import { MapStore } from "../../../map/store.ts";
import { FlatSource } from "../../../map/source.ts";
import { noSync } from "../../../map/sync.ts";
import { MapActions } from "../../../map/actions/mapActions.ts";
import { placeBuilding } from "../place.ts";
import { normalizeConfig } from "../config/normalize.ts";
import type { BuildingConfig } from "../types.ts";

const dir = new URL("../../../../../iso-config/generator-building/", import.meta.url);

Deno.test("placeBuilding: a building on a flat map, frise tiles stay free", () => {
  const cfg = normalizeConfig(JSON.parse(Deno.readTextFileSync(new URL("house_a.json", dir))) as BuildingConfig);
  const map = new MapStore(new FlatSource(), { sync: noSync });
  map.getTile(8, 5).isFrise = true;
  const r = placeBuilding(cfg, map, 5, 5, { grow: 20, close: 100 });
  assert(r.ok, r.ok ? "" : r.error);
  assert(r.actions.length > 10);
  assert(!r.cells.some((c) => c.x === 8 && c.y === 5), "built on a frise tile");
  new MapActions(map).doActions(r.actions);
  assert(r.cells.some((c) => map.getTile(c.x, c.y).items.length > 0 || map.getTile(c.x, c.y).isBlock));
  assertEquals(r.building, { x: 5, y: 5, config: cfg.id });
});

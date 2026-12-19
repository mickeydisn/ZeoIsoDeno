import { assert, assertEquals } from "@std/assert";
import { MapStore } from "../../../map/store.ts";
import { FlatSource } from "../../../map/source.ts";
import { noSync } from "../../../map/sync.ts";
import { MapActions } from "../../../map/actions/mapActions.ts";
import { keyRFor, placeBuilding, rotated } from "../place.ts";
import { expandRotations } from "../generate/faces.ts";
import { normalizeConfig } from "../config/normalize.ts";
import type { BuildingConfig, TileDef } from "../types.ts";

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

/**
 * Each picture of an asset sheet points to a corner of the tile: NE the right one (between
 * the faces N and E: on screen N is bottom-right, E top-right), NW the top one (E, S), SW the
 * left one (S, W), SE the bottom one (W, N). A corner asset must stay on the corner its
 * faces are on, whatever the turn of the tile.
 */
Deno.test("rotated: an asset turns with its tile's faces", () => {
  const CORNER = ["NE", "NW", "SW", "SE"]; // the corner between faces k and k + 1
  for (let k = 0; k < 4; k++) {
    const face: (string | null)[] = [null, null, null, null];
    face[k] = face[(k + 1) % 4] = "out";
    const tile = { face, weight: 1, allowMove: true, isFrise: false, variants: [] } as unknown as TileDef;
    for (const { r, face: turned } of expandRotations([tile])) {
      const side = turned.findIndex((f, i) => f && turned[(i + 1) % 4]);
      const key = rotated({ key: "c", keyR: keyRFor(k, 0) }, r).key;
      assertEquals(key, `c_${CORNER[side]}`, `corner ${CORNER[k]}, turn ${r}`);
    }
  }
  // An offset turns too: toward N (0, -1) at r0, toward E (1, 0) at r1.
  assertEquals(rotated({ key: "o", off: { x: 0, y: -0.5 } }, 1).off, { x: 0.5, y: 0 });
});

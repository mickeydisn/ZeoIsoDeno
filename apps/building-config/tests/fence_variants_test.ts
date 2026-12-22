/**
 * End to end, through the config store: a 2D fence kit with two variants (3:1), a building that wears it; the game's
 * placement mixes both fences, and the Asset Manager's usage lists the kit under both labels.
 */
import { assert, assertEquals } from "@std/assert";
import { CONFIG_HANDLERS } from "../../../libs/server/config/domains.ts";
import { ConfigStore } from "../../../libs/server/config/store.ts";
import { readBuildings } from "../../../libs/server/building/buildings.ts";
import { MapStore } from "@iso-engine/map/store.ts";
import { FlatSource } from "@iso-engine/map/source.ts";
import { noSync } from "@iso-engine/map/sync.ts";
import { ASSEMBLE_VERSION } from "@iso-engine/generator/building/assemble/types.ts";
import { PIECES } from "@iso-engine/generator/building/assemble/pieces.ts";
import { placeBuilding } from "@iso-engine/generator/building/place.ts";
import { assetConfigUsage } from "@iso-engine/generator/building/assets/usage.ts";
import { FILES, readConf } from "@iso-engine/generator/building/tests/buildings.ts";

const LOW = "fence_simpleLow", BEND = "fence_bend";

Deno.test("a fence kit with two variants 3:1: saved, placed mixed, listed in the asset usage", async () => {
  const root = await Deno.makeTempDir({ prefix: "fence-variants-" });
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  try {
    const wall = readConf("asset-manager").Wall;
    await store.write("asset-manager", "Wall", wall);
    const graph = FILES.graphs["_preset-fence"] as { phases: unknown[] };
    await store.write("generator-building-graph", "simple", graph);
    const variants = [
      { weight: 3, name: "low", assets: [{ key: LOW, keyR: 0 }] },
      { weight: 1, name: "bend", assets: [{ key: BEND, keyR: 0 }] },
    ];
    const pieces = Object.fromEntries(PIECES.filter((p) => p.roles.includes("fence")).map((p) => [p.id, { variants }]));
    await store.write("asset-building-kit", "two-fences", { version: ASSEMBLE_VERSION, role: "fence", description: "", pieces });
    await store.write("building-config", "field", { version: ASSEMBLE_VERSION, name: "Field", description: "", graph: "simple", growth: { phases: graph.phases }, layers: { F: { kit: "two-fences" } } });
    const { configs, problems } = await readBuildings(store);
    assertEquals(problems, []);

    // In the game: the building placed (its own phases), many times.
    const count = { [LOW]: 0, [BEND]: 0 };
    let mixed = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const map = new MapStore(new FlatSource(), { sync: noSync });
      const r = placeBuilding(configs.field, map, 10, 10, null, { seed });
      assert(r.ok, r.ok ? "" : r.error);
      const keys = r.actions.map((a) => (a as { assetKey?: string }).assetKey).filter((k): k is string => !!k);
      const low = keys.filter((k) => k.startsWith(`${LOW}_`)).length, bend = keys.filter((k) => k.startsWith(`${BEND}_`)).length;
      assertEquals(low + bend, keys.length, "only the two fences are drawn");
      count[LOW] += low;
      count[BEND] += bend;
      if (low && bend) mixed++;
    }
    assert(mixed > 20, `both fences in most buildings (${mixed}/40)`);
    const share = count[LOW] / (count[LOW] + count[BEND]);
    assert(Math.abs(share - 0.75) < 0.06, `low fence ~75 % (${(share * 100).toFixed(1)} %)`);

    // In the Asset Manager: both labels used by the kit.
    const { entries } = await store.readAll("asset-building-kit");
    const usage = assetConfigUsage(wall as Parameters<typeof assetConfigUsage>[0], entries);
    for (const label of [LOW, BEND]) assert(usage[label]?.some((u) => u.name === "two-fences"), `${label} used by two-fences`);
  } finally {
    store.close();
    await Deno.remove(root, { recursive: true });
  }
});

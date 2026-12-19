/**
 * The story's "done when", end to end on the real files: simple-fence gets two
 * fence variants (3:1) through this app's save, the game's placement mixes both
 * fences, and the Asset Manager's usage lists simple-fence under both labels.
 */
import { assert, assertEquals } from "@std/assert";
import { CONFIG_HANDLERS } from "../../../libs/server/config/domains.ts";
import { ConfigStore } from "../../../libs/server/config/store.ts";
import { MapStore } from "@iso-engine/map/store.ts";
import { FlatSource } from "@iso-engine/map/source.ts";
import { noSync } from "@iso-engine/map/sync.ts";
import { placeBuilding } from "@iso-engine/generator/building/place.ts";
import { assetConfigUsage } from "@iso-engine/generator/building/assets/usage.ts";
import { saveDrawings } from "../configFiles.ts";
import type { BuildingConfig } from "../web/types.ts";

const conf = new URL("../../../iso-config/", import.meta.url);
const readJson = (path: string) => JSON.parse(Deno.readTextFileSync(new URL(path, conf)));
const LOW = "fence_simpleLow", BEND = "fence_bend";

Deno.test("simple-fence: two fence variants 3:1, saved, placed mixed, listed in the asset usage", async () => {
  const root = await Deno.makeTempDir({ prefix: "fence-variants-" });
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  try {
    const wall = readJson("asset-manager/Wall.json");
    await store.write("asset-manager", "Wall", wall);
    const fixtures = new URL("../../../libs/engine/generator/building/tests/fixtures/", import.meta.url);
    await store.write("generator-building", "simple-fence", JSON.parse(Deno.readTextFileSync(new URL("simple-fence.json", fixtures))));

    // In the app: every fence tile (not empty) gets "low" (weight 3) and "bend" (weight 1).
    const stored = (await store.read("generator-building", "simple-fence"))!;
    const sent = structuredClone(stored.value) as BuildingConfig;
    const fences = sent.listFaceKey.filter((t) => !t.empty);
    assert(fences.length >= 3);
    for (const t of fences) {
      t.variants = [
        { weight: 3, name: "low", assets: [{ key: LOW, keyR: 0 }] },
        { weight: 1, name: "bend", assets: [{ key: BEND, keyR: 0 }] },
      ];
    }
    const saved = await saveDrawings(store, "simple-fence", sent, stored.rev, "page");
    assertEquals(saved.issues.filter((i) => i.level === "error"), []);
    const cfg = saved.value as BuildingConfig;

    // In the game: the building placed (its own phases), many times.
    const count = { [LOW]: 0, [BEND]: 0 };
    let mixed = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const map = new MapStore(new FlatSource(), { sync: noSync });
      const r = placeBuilding(cfg, map, 10, 10, null, { seed });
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

    // In the Asset Manager: both labels used by simple-fence.
    const { entries } = await store.readAll("generator-building");
    const usage = assetConfigUsage(wall, entries);
    for (const label of [LOW, BEND]) {
      assert(usage[label]?.some((u) => u.building === "simple-fence"), `${label} used by simple-fence`);
    }
  } finally {
    store.close();
    await Deno.remove(root, { recursive: true });
  }
});

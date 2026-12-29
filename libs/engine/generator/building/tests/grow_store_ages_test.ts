/** The four storages, each with the kinds of the ages before: their files, and every kind grows. */
import { assert, assertEquals } from "@std/assert";
import { graphConfig } from "../assemble/assemble.ts";
import { checkBuilding, formatBuilding, formatGraph } from "../assemble/conf.ts";
import { grow } from "../grow/grow.ts";
import { storeGraph, storeRecipe } from "../grow/families/storeGraph.ts";
import { STORE_KINDS, type StoreAge } from "../grow/families/storeKinds.ts";

const AGES: StoreAge[] = [1, 2, 3, 4];
const root = new URL("../../../../../iso-config/", import.meta.url);
type Pieces = Record<string, { variants: { assets: { key: string; h: number }[] }[] }>;
const levels = (kit: string, tile: string) => {
  const { pieces } = JSON.parse(Deno.readTextFileSync(new URL(`asset-building-kit/3d-${kit}.json`, root))) as { pieces: Pieces };
  return Object.values(pieces).flatMap((p) => p.variants).flatMap((v) => v.assets).filter((a) => a.key.startsWith(`3d-${kit}_${tile}_`)).map((a) => a.h);
};

Deno.test("the config files of the storages are what storeGraph.ts makes", async () => {
  for (const n of AGES) {
    assertEquals(await Deno.readTextFile(new URL(`generator-building-graph/grow_store${n}.json`, root)), formatGraph(storeGraph(n)));
    assertEquals(await Deno.readTextFile(new URL(`building-config/grow_store${n}.json`, root)), formatBuilding(checkBuilding(storeRecipe(n, levels)).conf));
  }
});

Deno.test("every kind of each storage finds its place", () => {
  for (const n of AGES) {
    const config = `grow_store${n}`, kinds = Object.keys(STORE_KINDS[n]);
    const units = [...kinds, ...kinds].map((target) => ({ target, bias: "radial" as const, targetFirst: true, steps: 1 }));
    const res = grow(graphConfig(config, storeGraph(n)), { config, seed: 3, units, blocked: [], reach: 21 });
    assert(res.ok, config);
    assertEquals(new Set(res.steps.map((s) => s.unit)).size, units.length, config);
  }
});

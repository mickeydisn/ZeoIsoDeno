/**
 * The pictures of the growing quarters given: iso-config/building-config/<id>.json, and the kits they draw with that are
 * not there yet (3D kits of the "research" archetype, then their 2D kits). Run after quarters.ts --write.
 *
 *   deno run -A apps/generator-building-graph/tools/quarterLooks.ts grow_research1 grow_mine2
 *
 * A quarter of another family: add its recipe to `RECIPES`.
 */
import { craft3Recipe } from "@iso-engine/generator/building/grow/families/crafts3Graph.ts";
import { craftRecipe } from "@iso-engine/generator/building/grow/families/craftsGraph.ts";
import { craft5Recipe } from "@iso-engine/generator/building/grow/families/crafts5Graph.ts";
import { farm2Recipe } from "@iso-engine/generator/building/grow/families/farm2Graph.ts";
import { harvest1Recipe } from "@iso-engine/generator/building/grow/families/harvest1Graph.ts";
import { home5Recipe } from "@iso-engine/generator/building/grow/families/homes5Graph.ts";
import { storeRecipe } from "@iso-engine/generator/building/grow/families/storeGraph.ts";
import { mine2Recipe } from "@iso-engine/generator/building/grow/families/mine2Graph.ts";
import { quarterRecipe, QUARTERS } from "@iso-engine/generator/building/grow/families/quarters6Graph.ts";
import { researchRecipe } from "@iso-engine/generator/building/grow/families/researchGraph.ts";
import type { BuildingRecipe } from "@iso-engine/generator/building/assemble/types.ts";
import { QUARTER7_MODELS } from "@iso-engine/generator/voxelBuilding/kits/quarters7.ts";
import { configStore } from "../../../libs/server/config/index.ts";
import { syncKits2d } from "../../../libs/server/building/kit2d.ts";

type Levels = (kit: string, tile: string) => number[];
const RECIPES: Record<string, (levels?: Levels) => BuildingRecipe> = {
  ...Object.fromEntries(([1, 2, 3, 4] as const).map((age) => [`grow_research${age}`, (l?: Levels) => researchRecipe(age, l)])),
  ...Object.fromEntries(Object.keys(QUARTERS).map((id) => [id, (l?: Levels) => quarterRecipe(id, l)])),
  grow_mine2: mine2Recipe,
  grow_harvest1: harvest1Recipe,
  grow_farm2: farm2Recipe,
  grow_craft3: craft3Recipe,
  grow_craft4: craftRecipe,
  grow_craft5: craft5Recipe,
  grow_home5: home5Recipe,
  ...Object.fromEntries(([2, 3, 4] as const).map((age) => [`grow_store${age}`, (l?: Levels) => storeRecipe(age, l)])),
};
/** What the server keeps of a 2D kit, here: its pictures by piece and variant. */
type Kit2d = { pieces: Record<string, { variants: { assets: { key: string; h?: number }[] }[] }> };

for (const id of Deno.args) {
  const recipe = RECIPES[id];
  if (!recipe) throw new Error(`no recipe for ${id}: ${Object.keys(RECIPES).join(", ")}`);
  const first = recipe(), kits = new Set([...Object.values(first.layers).map((l) => l.kit3d?.kit), ...Object.values(first.tiles ?? {}).map((t) => t.look3d?.kit)].filter((k): k is string => !!k));
  const made: string[] = [];
  for (const name of kits) {
    if (await configStore.read("asset-voxel-building-kit", name)) continue;
    const [, kind, sheet] = /^[a-z]+\d_(.+?)(?:_([b-h]))?$/.exec(name)!;
    // a next sheet starts at the first tile of the model it draws: an album holds 24 tiles, or less
    const cells = Object.values(first.tiles ?? {}).flatMap((t) => t.look3d?.kit === name ? [Number(t.look3d.overrides?.cell)] : []), from = Math.min(...cells);
    // a quarter of age 7: its own album, by quarter; the name of a kit has lost the digit of its kind
    const of = name.slice(0, name.indexOf("_")), own = QUARTER7_MODELS[of];
    const params = own ? { of, kind: own[kind] ? kind : `${kind}7`, from, count: Math.max(...cells) - from + 1 } : { kind, ...(sheet ? { from } : {}) };
    await configStore.write("asset-voxel-building-kit", name, { version: 1, archetype: own ? "quarters7" : "research", style: "lowpoly", description: `${first.name}: ${kind}`, palette: {}, params });
    made.push(name);
  }
  if (made.length) await syncKits2d(configStore, made);
  const flat = new Map((await configStore.readAll<Kit2d>("asset-building-kit")).entries.map((e) => [e.name, e.value]));
  // by the name of its pictures: a 2D kit leaves out a look that draws nothing, the ones after it move up
  const levels: Levels = (kit, tile) => Object.values(flat.get(`3d-${kit}`)?.pieces ?? {}).flatMap((p) => p.variants).flatMap((v) => v.assets).filter((a) => a.key.startsWith(`3d-${kit}_${tile}_`)).map((a) => a.h ?? 0);
  await configStore.write("building-config", id, recipe(levels));
  console.log(`${id}: ${made.length} kits made (${made.join(", ")})`);
}
Deno.exit(0);

/**
 * Mass creation of the Voxel Building configs, through the config store
 * (checked and formatted there, only what changed is written):
 *
 *   1. the starter kits (iso-config/asset-voxel-building/kits/), when missing;
 *   2. a look per building of iso-config/generator-building (not the _preset-*),
 *      when missing (or every one with --force), its kits chosen from the
 *      building's 2D drawing: Roof-B -> solar panels, Roof-Dome -> dome,
 *      Fence-A/B/C -> panel / rails / mesh, crates -> crates yard, trees ->
 *      garden, rocks -> rocks, crops -> crops.
 *
 *   deno run -A apps/asset-voxel-building/tools/looks.ts [--force] [building...]
 *
 * The 2D configs are read, never written. Then run tools/exports.ts.
 */
import { ConfigStore } from "../../../libs/server/config/store.ts";
import { CONFIG_HANDLERS } from "../../../libs/server/config/domains.ts";
import { VOXEL_BUILDING_CONF_VERSION } from "../../../libs/engine/asset/voxelBuilding/conf.ts";
import { buildingTiles } from "../../../libs/engine/asset/voxelBuilding/generate.ts";
import { layerFamilies, suggestLook } from "../../../libs/engine/asset/voxelBuilding/suggest.ts";
import type { KitConf, ParamTree } from "../../../libs/engine/asset/voxelBuilding/types.ts";
import type { BuildingConfig } from "../../../libs/engine/generator/building/types.ts";

const kit = (archetype: string, description: string, params: ParamTree = {}, palette: Record<string, string> = {}): KitConf => ({
  version: VOXEL_BUILDING_CONF_VERSION,
  archetype,
  style: "lowpoly",
  description,
  palette,
  params,
});

/** The starter kits: the families of img/asset-opti/banana3. */
export const STARTER_KITS: Record<string, KitConf> = {
  house_panel: kit("house", "Grey panels, orange band, hip roof (Wall-A/B, Roof-A/C)"),
  house_solar: kit("house", "Grey panels, hip roof covered with solar panels (Roof-B)", { roof: { panels: "solar", pitch: 0.8 } }),
  house_dome: kit("house", "Grey panels, round dome roof (Roof-Dome)", { roof: { kind: "dome", cap: 0.7, radius: 0.6, segments: 5 } }),
  house_flat: kit("house", "Grey panels, flat roof with a low wall", { roof: { kind: "flat" } }),
  fence_panel: kit("fence", "Solid panels with an orange band (Fence-A)", { kind: "panel" }),
  fence_rails: kit("fence", "Posts and three rails (Fence-B)", { kind: "rails" }),
  fence_mesh: kit("fence", "Posts and a mesh grid (Fence-C)", { kind: "mesh" }),
  corridor_panel: kit("corridor", "Low panelled tunnel, flat slab (TunnelPath, corridor_*)"),
  yard_crates: kit("yard", "Barrels, crates and tanks", { items: "barrel,crate,tank", count: [1, 3] }),
  yard_garden: kit("yard", "Trees and bushes of the Voxel Environment", { items: "env:pine_round,env:broadleaf,env:bush,env:small", count: [1, 2], empty: 0.4 }),
  yard_rocks: kit("yard", "Rocks and stones of the Voxel Environment", { items: "env:rock_small,env:stone_boulder,env:stone_pebble", count: [1, 3] }),
  yard_crops: kit("yard", "Crops of the Voxel Environment on a soil slab", { plate: 0.03, items: "env:wheat,env:bamboo", count: [2, 4], empty: 0.1, gap: 0.2, spread: 0.32 }, { plate: "#7a6248" }),
};

/** The 2D asset labels a layer draws. */
const layerKeys = (b: BuildingConfig, layer: string): string[] =>
  buildingTiles(b).filter((t) => (t.layer ?? "") === layer).flatMap((t) => (t.variants ?? []).flatMap((v) => v.assets.map((a) => a.key)));

const some = (keys: string[], re: RegExp) => keys.some((k) => re.test(k));

/** The kit of each family for a building, from what its 2D layers draw. */
function chooseKits(b: BuildingConfig): Record<string, Partial<Record<"house" | "fence" | "corridor" | "yard", string>>> {
  const out: Record<string, Partial<Record<"house" | "fence" | "corridor" | "yard", string>>> = {};
  for (const [layer, fam] of Object.entries(layerFamilies(b))) {
    const keys = layerKeys(b, layer);
    let k: string;
    if (fam === "house") k = some(keys, /Roof-Dome/) ? "house_dome" : some(keys, /Roof-B/) ? "house_solar" : "house_panel";
    else if (fam === "fence") k = some(keys, /Fence-A/) ? "fence_panel" : some(keys, /Fence-C/) ? "fence_mesh" : "fence_rails";
    else if (fam === "corridor") k = "corridor_panel";
    else {
      k = some(keys, /crops/) ? "yard_crops"
        : some(keys, /rock|crystal|meteor|crater|cactus/) ? "yard_rocks"
        : some(keys, /tree|plant|bush|flower/) ? "yard_garden"
        : "yard_crates";
    }
    out[layer] = { [fam]: k };
  }
  return out;
}

if (import.meta.main) {
  const force = Deno.args.includes("--force");
  const only = Deno.args.filter((a) => !a.startsWith("--"));
  const root = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1").replace(/\/$/, "");
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  try {
    const kits = new Set(await store.list("asset-voxel-kit"));
    for (const [name, conf] of Object.entries(STARTER_KITS)) {
      if (kits.has(name)) continue;
      await store.write("asset-voxel-kit", name, conf, { create: true });
      console.log(`kits/${name}: written`);
    }
    const looks = new Set(await store.list("asset-voxel-building"));
    for (const e of (await store.readAll("generator-building")).entries) {
      if (e.name.startsWith("_") || (only.length && !only.includes(e.name))) continue;
      if (looks.has(e.name) && !force) continue;
      const b = e.value as BuildingConfig;
      const look = suggestLook(e.name, b, {});
      // One family per layer, its kit chosen from that layer's 2D drawing.
      for (const [layer, pick] of Object.entries(chooseKits(b))) {
        const one = suggestLook(e.name, b, pick).layers[layer];
        if (one) look.layers[layer] = one;
      }
      look.description = `3D look of ${e.name}: ${b.description ?? ""}`.trim();
      const r = await store.write("asset-voxel-building", e.name, look, { create: !looks.has(e.name) });
      console.log(`looks/${e.name}: ${r.changed ? "written" : "unchanged"} (${Object.entries(look.layers).map(([l, v]) => `${l}=${v.kit}`).join(" ")})`);
    }
  } finally {
    store.close();
  }
}

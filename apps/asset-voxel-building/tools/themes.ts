/**
 * The 3D looks of the recipe buildings (iso-config/generator-building-recipe/catalogue.json):
 * each layout has 3 buildings <layout>_a/b/c drawn with 3 themes (timber, stone,
 * tech, colony, frontier); each gets a look of the same name, drawn with the
 * kits of its theme:
 *
 *   house_<theme>     walls and roof (house layers H, H2, H3, HW; storeys "auto")
 *   fence_<theme>     fences (F; F2 and F3 a little higher)
 *   corridor_<theme>  tunnels (CL)
 *   yard_<theme>      the props layer (0); the planted yard (FP) takes an older yard kit
 *
 * Kept light for game-world3d: no crops (wheat, bamboo: up to 1750 triangles a
 * tile) in these yards.
 *
 * The theme's colours are in its kits (shared by its looks). Each look adds
 * colour schemes to its house layers (palette lists: each building of the game
 * wears one, by its seed) and wall variants (ranges drawn by each variant: the
 * windows, panels and details only, so the walls of two tiles still meet).
 *
 * Written through the config store (checked, formatted), only when missing
 * (--force: again). The running server renders the sheets (pipeline); then run
 * tools/exports.ts for the composer and Asset Manager configs.
 *
 *   deno run -A apps/asset-voxel-building/tools/themes.ts [--force] [--kits] [--looks] [look...]
 */
import { ConfigStore } from "../../../libs/server/config/store.ts";
import { CONFIG_HANDLERS } from "../../../libs/server/config/domains.ts";
import { VOXEL_BUILDING_CONF_VERSION } from "../../../libs/engine/asset/voxelBuilding/conf.ts";
import { layerFamilies } from "../../../libs/engine/asset/voxelBuilding/suggest.ts";
import type { KitConf, LayerLook, LookConf, LookPalette, ParamTree } from "../../../libs/engine/asset/voxelBuilding/types.ts";
import type { BuildingConfig } from "../../../libs/engine/generator/building/types.ts";

export const THEMES = ["timber", "stone", "tech", "colony", "frontier"] as const;
export type ThemeId = typeof THEMES[number];

const kit = (archetype: string, description: string, params: ParamTree, palette: Record<string, string>): KitConf => ({
  version: VOXEL_BUILDING_CONF_VERSION,
  archetype,
  style: "lowpoly",
  description,
  palette,
  params,
});

/** What a theme draws in 3D, and the colour schemes its looks give the houses. */
interface Theme3D {
  house: KitConf;
  fence: KitConf;
  corridor: KitConf;
  yard: KitConf;
  /** The older yard kit of the planted yard (FP). */
  plot: string;
  /** Colour schemes of the house layers: role -> one colour per scheme. */
  schemes: LookPalette;
  /** The upper storeys' (H2, H3, HW) own colours, over the schemes. */
  upper: LookPalette;
}

export const THEME_3D: Record<ThemeId, Theme3D> = {
  timber: {
    house: kit("house", "Timber: wooden boards, terracotta hip roof", {
      wall: { panels: [2, 3], windows: [0.3, 0.6], details: [0.3, 0.6], seam: 0.02 },
      roof: { pitch: 1, cap: 0.5, eave: 0.06 },
    }, {
      wall: "#b98a5a", base: "#5b4330", band: "#7a5636", trim: "#8c6844", post: "#6e5035", pipe: "#7d6a58",
      glass: "#34404a", door: "#5a3c26", roof: "#9c4f34", roofBase: "#6e5035", panel: "#3b3a3a",
    }),
    fence: kit("fence", "Timber: posts and three wooden rails", { kind: "rails" }, {
      base: "#5b4330", band: "#7a5636", post: "#8c6844", rail: "#b98a5a", panel: "#a87b4f", frame: "#6e5035",
    }),
    corridor: kit("corridor", "Timber: low wooden gallery, plank slab", {}, {
      wall: "#b98a5a", base: "#5b4330", band: "#7a5636", trim: "#8c6844", post: "#6e5035", pipe: "#7d6a58",
      glass: "#34404a", door: "#5a3c26", roof: "#8c6844", roofBase: "#6e5035", floor: "#7d6450", panel: "#3b3a3a",
    }),
    yard: kit("yard", "Timber: trees, bushes, a few crates", { items: "env:broadleaf,env:bush,crate,barrel", count: [1, 2], empty: 0.4 }, {
      plate: "#7a6248", metal: "#8c8c84", band: "#7a5636", crate: "#b98a5a", trim: "#6e5035",
    }),
    plot: "yard_garden",
    schemes: { wall: ["#b98a5a", "#a8774a", "#c9a273"], roof: ["#9c4f34", "#7d4a36", "#a8623e"] },
    upper: { band: "#5b4330" },
  },
  stone: {
    house: kit("house", "Stone: thick blind walls, slate roof", {
      wall: { thick: 0.14, panels: [1, 2], windows: [0.1, 0.3], details: [0.5, 0.8], relief: 0.03, seam: 0.02 },
      roof: { pitch: 0.7, cap: 0.4 },
    }, {
      wall: "#b8b2a6", base: "#6d685f", band: "#8d877c", trim: "#9a9488", post: "#a59f93", pipe: "#7c776e",
      glass: "#2c333b", door: "#5b4a3a", roof: "#5e6670", roofBase: "#6d685f", panel: "#3d434b",
    }),
    fence: kit("fence", "Stone: solid wall panels", { kind: "panel", height: 0.46, thick: 0.08 }, {
      base: "#6d685f", band: "#8d877c", post: "#a59f93", rail: "#9a9488", panel: "#b8b2a6", frame: "#8d877c",
    }),
    corridor: kit("corridor", "Stone: low vaulted passage", { wall: { windows: 0.15 } }, {
      wall: "#b8b2a6", base: "#6d685f", band: "#8d877c", trim: "#9a9488", post: "#a59f93", pipe: "#7c776e",
      glass: "#2c333b", door: "#5b4a3a", roof: "#9a9488", roofBase: "#6d685f", floor: "#7c776e", panel: "#3d434b",
    }),
    yard: kit("yard", "Stone: boulders and standing stones", { items: "env:rock_small,env:stone_boulder,env:stone_tall", count: [1, 2], empty: 0.35 }, {
      plate: "#8a857b", metal: "#9a9488", band: "#8d877c", crate: "#a08a6a", trim: "#6d685f",
    }),
    plot: "yard_garden",
    schemes: { wall: ["#b8b2a6", "#a69f92", "#c4bcae"], roof: ["#5e6670", "#4f565e", "#6b5f58"] },
    upper: { band: "#6d685f" },
  },
  tech: {
    house: kit("house", "Tech: grey panels, orange band, solar roof", {
      wall: { panels: [2, 3], windows: [0.4, 0.7], details: [0.3, 0.6] },
      roof: { panels: "solar", pitch: 0.8 },
    }, {}),
    fence: kit("fence", "Tech: posts and a mesh grid", { kind: "mesh" }, {}),
    corridor: kit("corridor", "Tech: panelled tunnel, glazed", { wall: { windows: 0.6 } }, {}),
    yard: kit("yard", "Tech: barrels, crates and tanks", { items: "barrel,crate,tank", count: [1, 3] }, {}),
    plot: "yard_crates",
    schemes: { wall: ["#cdd4de", "#d9dde2", "#bcc6d2"], band: ["#e99a22", "#2a9bd6", "#d9493b"] },
    upper: { roof: "#aeb7c3" },
  },
  colony: {
    house: kit("house", "Colony: white shells, teal band, dome roof", {
      wall: { panels: 2, windows: [0.2, 0.5], details: [0.2, 0.4] },
      roof: { kind: "dome", cap: 0.7, radius: 0.6, segments: 5 },
    }, {
      wall: "#e4e7ea", base: "#7d8a93", band: "#2f9e98", trim: "#b7c1c8", post: "#cfd6db", pipe: "#93a1aa",
      glass: "#1f4a5a", door: "#6c7a84", roof: "#eef1f3", roofBase: "#c9d1d6", panel: "#244a5c",
    }),
    fence: kit("fence", "Colony: light bars", { kind: "bars" }, {
      base: "#7d8a93", band: "#2f9e98", post: "#cfd6db", rail: "#e4e7ea", panel: "#d6dde1", frame: "#b7c1c8",
    }),
    corridor: kit("corridor", "Colony: white tube, glazed", { wall: { windows: 0.7 } }, {
      wall: "#e4e7ea", base: "#7d8a93", band: "#2f9e98", trim: "#b7c1c8", post: "#cfd6db", pipe: "#93a1aa",
      glass: "#1f4a5a", door: "#6c7a84", roof: "#eef1f3", roofBase: "#c9d1d6", floor: "#9aa6ae", panel: "#244a5c",
    }),
    yard: kit("yard", "Colony: tanks, barrels and low bushes", { items: "tank,barrel,env:bush", count: [1, 2], empty: 0.35 }, {
      plate: "#7a6248", metal: "#cfd6db", band: "#2f9e98", crate: "#c9a46a", trim: "#8f7350",
    }),
    plot: "yard_crops",
    schemes: { band: ["#2f9e98", "#3c7fc4", "#8a5bc2"], roof: ["#eef1f3", "#e3ecef", "#f1ece3"] },
    upper: { wall: "#f1f3f5" },
  },
  frontier: {
    house: kit("house", "Frontier: rusty sheet metal, flat roof with a low wall", {
      wall: { panels: [1, 3], windows: [0.1, 0.4], details: [0.5, 0.9] },
      roof: { kind: "flat", parapet: 0.12 },
    }, {
      wall: "#a7795a", base: "#4f3d32", band: "#c45a2b", trim: "#8a6650", post: "#7a5a46", pipe: "#6b5547",
      glass: "#2f3236", door: "#5a4334", roof: "#8f6b55", roofBase: "#7a5a46", panel: "#3a3430",
    }),
    fence: kit("fence", "Frontier: sheet panels on posts", { kind: "panel", height: 0.4 }, {
      base: "#4f3d32", band: "#c45a2b", post: "#7a5a46", rail: "#8a6650", panel: "#a7795a", frame: "#7a5a46",
    }),
    corridor: kit("corridor", "Frontier: low rusty tunnel", { wall: { windows: 0.2, details: 0.6 } }, {
      wall: "#a7795a", base: "#4f3d32", band: "#c45a2b", trim: "#8a6650", post: "#7a5a46", pipe: "#6b5547",
      glass: "#2f3236", door: "#5a4334", roof: "#8f6b55", roofBase: "#7a5a46", floor: "#6b5547", panel: "#3a3430",
    }),
    yard: kit("yard", "Frontier: cactus, rocks, barrels", { items: "env:cactus,env:rock_small,barrel,crate", count: [1, 2], empty: 0.4 }, {
      plate: "#9a7a5a", metal: "#8a6650", band: "#c45a2b", crate: "#a7795a", trim: "#5a4334",
    }),
    plot: "yard_rocks",
    schemes: { wall: ["#a7795a", "#9b8a6e", "#b5876a"], band: ["#c45a2b", "#d08a2e", "#8f3f2a"] },
    upper: { roof: "#7a5a46" },
  },
};

/** The kits of every theme, by name. */
export function themeKits(): Record<string, KitConf> {
  const out: Record<string, KitConf> = {};
  for (const t of THEMES) {
    const d = THEME_3D[t];
    out[`house_${t}`] = d.house, out[`fence_${t}`] = d.fence, out[`corridor_${t}`] = d.corridor, out[`yard_${t}`] = d.yard;
  }
  return out;
}

/** A layer's ring or storey number: F -> 1, F2 -> 2, H3 -> 3, HW -> 2 (a wing of 2 storeys). */
const layerRank = (layer: string): number => layer === "HW" ? 2 : Number(layer.slice(1)) || 1;

/** The look of building `name`, made with theme `theme`. */
export function themeLook(name: string, building: BuildingConfig, theme: ThemeId, layoutName: string): LookConf {
  const d = THEME_3D[theme];
  const layers: Record<string, LayerLook> = {};
  for (const [layer, fam] of Object.entries(layerFamilies(building))) {
    if (fam === "house") {
      const l: LayerLook = { kit: `house_${theme}`, storeys: "auto", variants: 3, palette: { ...d.schemes } };
      if (layerRank(layer) > 1) l.palette = { ...d.schemes, ...d.upper };
      layers[layer] = l;
    } else if (fam === "fence") {
      const r = layerRank(layer);
      const l: LayerLook = { kit: `fence_${theme}` };
      // Inner rings stand a little higher: from outside, each ring shows over the one before.
      if (r > 1) l.overrides = { height: Math.round((0.42 + 0.1 * (r - 1)) * 100) / 100 };
      layers[layer] = l;
    } else if (fam === "corridor") {
      layers[layer] = { kit: `corridor_${theme}` };
    } else {
      layers[layer] = layer === "FP" ? { kit: d.plot, variants: 4 } : { kit: `yard_${theme}`, variants: 4 };
    }
  }
  return {
    version: VOXEL_BUILDING_CONF_VERSION,
    building: name,
    description: `3D look of ${name}: ${layoutName}, ${theme} theme. House colours: one scheme per building (by its seed).`,
    seed: 1,
    layers,
    tiles: {},
  };
}

interface CatalogueEntry {
  id: string;
  name: string;
  looks: ThemeId[];
}

/** Every look to make: [look name, theme, layout name]. */
export async function catalogueLooks(root: string): Promise<[string, ThemeId, string][]> {
  const cat = JSON.parse(await Deno.readTextFile(`${root}/iso-config/generator-building-recipe/catalogue.json`)) as { layouts: CatalogueEntry[] };
  return cat.layouts.flatMap((l) => l.looks.map((t, i) => [`${l.id}_${"abc"[i]}`, t, l.name] as [string, ThemeId, string]));
}

if (import.meta.main) {
  const force = Deno.args.includes("--force");
  const onlyKits = Deno.args.includes("--kits"), onlyLooks = Deno.args.includes("--looks");
  const only = Deno.args.filter((a) => !a.startsWith("--"));
  const root = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1").replace(/\/$/, "");
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  try {
    if (!onlyLooks) {
      const have = new Set(await store.list("asset-voxel-kit"));
      for (const [name, conf] of Object.entries(themeKits())) {
        if (have.has(name) && !force) continue;
        const r = await store.write("asset-voxel-kit", name, conf, { create: !have.has(name) });
        console.log(`kits/${name}: ${r.changed ? "written" : "unchanged"}`);
      }
    }
    if (!onlyKits) {
      const have = new Set(await store.list("asset-voxel-building"));
      for (const [name, theme, layout] of await catalogueLooks(root)) {
        if (only.length && !only.includes(name)) continue;
        if (have.has(name) && !force) continue;
        const b = await store.read("generator-building", name).catch(() => null);
        if (!b) {
          console.log(`looks/${name}: building not found, skipped`);
          continue;
        }
        const look = themeLook(name, b.value as BuildingConfig, theme, layout);
        const r = await store.write("asset-voxel-building", name, look, { create: !have.has(name) });
        console.log(`looks/${name}: ${r.changed ? "written" : "unchanged"} (${theme}: ${Object.entries(look.layers).map(([l, v]) => `${l}=${v.kit}`).join(" ")})`);
      }
    }
  } finally {
    store.close();
  }
}

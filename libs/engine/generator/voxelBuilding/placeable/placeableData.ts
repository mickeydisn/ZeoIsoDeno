/**
 * Les données des constructions posables de l'âge 1, dans les formats de papa :
 * une config `generator-building` (une seule case, aucune phase de croissance),
 * un look et un kit `asset-voxel-building`. Ce fichier est la SOURCE : le script
 * `apps/game-iso2/tools/writeConfigs.ts` en écrit les JSON dans
 * `iso-config/batiments-posables/` (un test vérifie qu'ils restent identiques).
 *
 * Pourquoi une seule case par config : le générateur de papa fait pousser les
 * bâtiments au hasard, donc l'emprise change d'une graine à l'autre. Avec une
 * case de départ aux bords vides (null) et aucune phase, il donne TOUJOURS une
 * seule cellule, à l'endroit demandé (testé sur 200 graines). L'emprise du joueur
 * (1 × 1, 2 × 2...) est dite ici, dans `PLACEABLES`, et le kit dessine l'objet
 * entier autour du centre de cette emprise.
 *
 * Pur : ni DOM, ni Deno.
 */
import type { BuildingConfig } from "../../building/types.ts";
import type { KitConf, LookConf, ParamTree } from "../types.ts";
import { DECOR } from "../../../core/placed/decor.ts";
import rows from "../../../core/placed/buildings.json" with { type: "json" };

/** Une construction posable : son emprise en cases (0 = petit objet de décor, sans emprise) et son nom. */
export interface PlaceableDef {
  id: string;
  label: string;
  /** Largeur et hauteur de l'emprise, en cases (le même quel que soit la graine et la rotation). */
  w: number;
  h: number;
  /** Petit objet de décor : pas d'emprise, on le pose où l'on veut. */
  deco?: boolean;
}

/** A line of buildings.json: one placed building, in the order of the list (AGE2, AGE3 and NINE are slices of it). */
interface Row {
  id: string; label: string; w: number; h: number;
  /** English name and description of the configs. */
  name: string; desc: string;
  /** The kit archetype that draws it; its kit is named `<archetype>_<id>` and draws the piece `id`, unless said. */
  kit: string; kitName?: string; kitDesc?: string; params?: ParamTree;
  /** Colour sets of the look and of the kit, by name. */
  colors?: keyof typeof LOOK_COLORS; kitColors?: "hut";
  /** A building of the later ages or a moving thing: `fill` drives its output heap too. */
  later?: boolean;
}
const ROWS = rows as unknown as Row[];

export const PLACEABLES: PlaceableDef[] = [
  ...ROWS.map(({ id, label, w, h }) => ({ id, label, w, h, ...(w === 0 && { deco: true }) })),
  ...DECOR.map((d) => ({ id: d.id, label: d.label, w: 1, h: 1 })),
];

/** Les constructions de l'âge 2 : leur `fill` (0 à 100) fait grandir le tas de sortie. */
export const AGE2 = PLACEABLES.slice(PLACEABLES.findIndex((p) => p.id === "cordier"), PLACEABLES.findIndex((p) => p.id === "grande_halle") + 1).map((p) => p.id);

/** Les constructions de l'âge 3 à 5 (bourg, cuivre, cité, caravanes) : leur `fill` fait aussi grandir le tas de sortie. */
export const AGE3 = PLACEABLES.slice(PLACEABLES.findIndex((p) => p.id === "alchimiste"), PLACEABLES.findIndex((p) => p.id === "torchere") + 1).map((p) => p.id);

/** The buildings of the later ages: `fill` drives their output heap too. */
export const LATER = ROWS.filter((r) => r.later).map((r) => ({ id: r.id, size: r.w, kit: r.kit }));
export const LATER_IDS = LATER.map((s) => s.id);

/** Les 9 constructions du lot P2 (sans la hutte du chef ni le décor). */
export const NINE = PLACEABLES.slice(0, 9).map((p) => p.id);

/** Le nom de la seule case de chaque config. */
export const PIECE_TILE = "Piece";

/** Une config de bâtiment d'une seule case : la case de départ, bords vides, aucune phase. */
function oneTile(id: string, name: string, description: string): BuildingConfig {
  return {
    id,
    name,
    description,
    version: 3,
    sizes: [{ name: "small", grow: 1 }],
    retryUnresolved: 0,
    phases: [],
    growLoopCount: 0,
    endLoopMax: 0,
    edgeFactor: {},
    faceLinkWeight: {},
    faceLinks: [],
    startTileOptions: [{
      face: [null, null, null, null], weight: 1, allowMove: true, isFrise: true, color: "#c97b5a", empty: false,
      functions: [], layer: "H", name: PIECE_TILE, variants: [],
    }],
    listTileOptions: [],
    listFaceKey: [],
    layerColor: { H: "#b1ce3b" },
    edgeColor: {},
  } as unknown as BuildingConfig;
}

const kit = (archetype: string, description: string, params: ParamTree, palette: Record<string, string> = {}): KitConf => ({
  version: 1, archetype, style: "lowpoly", description, palette, params,
});

const look = (building: string, kitName: string, description: string, palette?: LookConf["layers"][string]["palette"]): LookConf => ({
  version: 1, building, description, seed: 1,
  layers: { H: { kit: kitName, variants: 3, ...(palette && { palette }) } },
  tiles: {},
});

/** Colour shades of the later ages, one per variant: brick, roof slate, white panels. */
const LATER_COLORS = {
  brick: ["#a8533d", "#9c4a38", "#b25d42"], brickB: ["#934834", "#883f30", "#9d5039"],
  slate: ["#4d5662", "#545160", "#46585c"], slateB: ["#414955", "#474452", "#3b4a4e"], wall: ["#d3ccbb", "#d6c9ae", "#c6cbc6"],
  roof: ["#878c8a", "#7a8c84", "#8f8578"], roofGreen: ["#6e8a66", "#57807a", "#7f8a58"], roofRed: ["#a35a45", "#b06a3c", "#8a4a48"],
};

const MAMMOTH = { hide: ["#80603f", "#75583c", "#8c6b48"], hideB: ["#6b4e33", "#604630", "#76583b"], hideC: ["#967350", "#896a4b", "#a07e5a"] };
const HUT_COLORS = { hide: "#a37a52", hideB: "#8a6240", hideC: "#b8926a", dark: "#1d1510", bone: "#e6dcc3", stone: "#8a857a", pole: "#5e4630", paint: "#9c3f26" };

/** Un kit et un look par construction. */
interface Entry { building: BuildingConfig; kitName: string; kit: KitConf; look: LookConf }

function entry(id: string, name: string, desc: string, kitName: string, k: KitConf, palette?: LookConf["layers"][string]["palette"]): Entry {
  return { building: oneTile(id, name, desc), kitName, kit: k, look: look(id, kitName, desc, palette) };
}

/** Les variantes de couleur du bois, du chaume et de la pierre de l'âge 2 (3 teintes par rôle, une par variante). */
const GREY_VOLUMES = false; // gate 1 of the 3D method: shapes only, same flag as in kits/village/hameau.ts
const AGE2_COLORS_REAL: LookConf["layers"][string]["palette"] = {
  log: ["#6c5539", "#634d34", "#765e41"], logB: ["#5f4c35", "#574630", "#6c563c"],
  plank: ["#7a5f3f", "#6f5638", "#866a46"], plankB: ["#6a5136", "#604a31", "#745a3c"], wall: ["#7a6040", "#6e5638", "#86694a"],
  roofWood: ["#6e5236", "#644b31", "#795a3c"], roofWoodB: ["#5e4630", "#563f2a", "#69503a"],
  thatch: ["#7a6334", "#836b38", "#705b30"], thatchB: ["#6a5428", "#735c2c", "#604d25"],
  straw: ["#b4934d", "#bd9d56", "#aa8a45"], strawB: ["#9e7e43", "#a8884b", "#93743b"], strawC: ["#c6a763", "#cfb06c", "#bc9d59"],
  boulder: ["#97835f", "#a08c68", "#8d7956"], boulderB: ["#7d6850", "#86715a", "#735f48"], boulderC: ["#aa987b", "#b3a184", "#9f8d70"],
  stone: ["#8f908b", "#9a9b95", "#868883"], stoneTop: ["#b4b4ac", "#bdbcb3", "#aaaca6"],
};

const AGE2_COLORS: LookConf["layers"][string]["palette"] = GREY_VOLUMES ? {} : AGE2_COLORS_REAL;

/** Les teintes de l'âge 3 : tuiles, enduit et poutres (3 teintes par rôle, une par variante). */
const AGE3_COLORS: LookConf["layers"][string]["palette"] = {
  ...AGE2_COLORS,
  tile: ["#82483a", "#7a4235", "#8a503f"], tileB: ["#6e3d31", "#66382d", "#774436"], tileC: ["#8b5843", "#84503d", "#935f49"],
  plaster: ["#dcd2b9", "#e2d9c2", "#d3c8ad"], plasterB: ["#cdc1a4", "#d4c9ad", "#c4b89a"],
  beam: ["#3b2a1f", "#35261c", "#43311f"], beamB: ["#4a3526", "#42301f", "#523b29"],
};

/** The colour sets buildings.json names: ages 2, 3 and later, and the hides of the chief's hut. */
const LOOK_COLORS = { age2: AGE2_COLORS, age3: AGE3_COLORS, later: LATER_COLORS, mammoth: MAMMOTH };

const ENTRIES: Entry[] = [
  ...ROWS.map((r) =>
    entry(r.id, r.name, r.desc, r.kitName ?? `${r.kit}_${r.id}`,
      kit(r.kit, r.kitDesc ?? r.desc, r.params ?? { piece: r.id }, r.kitColors && HUT_COLORS),
      r.colors && LOOK_COLORS[r.colors])),
  ...DECOR.map((d) => entry(d.id, d.name, `Decor: ${d.name.toLowerCase()}. 1 x 1.`, d.id, { ...kit(d.kit, `Decor: ${d.name.toLowerCase()}. 1 x 1.`, d.params), ...(d.palette && { palette: d.palette }), ...(d.materials && { materials: d.materials }) })),
];

/** Tout ce que `placeable` lit : les configs, les looks et les kits (les mêmes formes que les fichiers de papa). */
export interface PlaceableData {
  buildings: Record<string, BuildingConfig>;
  looks: Record<string, LookConf>;
  kits: Record<string, KitConf>;
}

export const PLACEABLE_DATA: PlaceableData = {
  buildings: Object.fromEntries(ENTRIES.map((e) => [e.building.id, e.building])),
  looks: Object.fromEntries(ENTRIES.map((e) => [e.building.id, e.look])),
  kits: Object.fromEntries(ENTRIES.map((e) => [e.kitName, e.kit])),
};


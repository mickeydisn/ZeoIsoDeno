/**
 * Les données des constructions posables de l'âge 1, dans les formats de papa :
 * une config `generator-building` (une seule case, aucune phase de croissance),
 * un look et un kit `asset-voxel-building`. Ce fichier est la SOURCE : le script
 * `outils/batiments/ecrire-configs.ts` en écrit les JSON dans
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
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { KitConf, LookConf, ParamTree } from "@iso-engine/asset/voxelBuilding/types.ts";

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

export const PLACEABLES: PlaceableDef[] = [
  { id: "pierre_plate", label: "Pierre plate", w: 1, h: 1 },
  { id: "feu_de_camp", label: "Feu de camp", w: 1, h: 1 },
  { id: "hutte", label: "Hutte", w: 2, h: 2 },
  { id: "tas_de_bois", label: "Réserve (tas de bois)", w: 1, h: 1 },
  { id: "poste_cueilleur", label: "Poste de cueilleur", w: 2, h: 2 },
  { id: "poste_pierres", label: "Poste de pierres", w: 2, h: 2 },
  { id: "poste_fibres", label: "Poste de fibres", w: 2, h: 2 },
  { id: "totem_clan", label: "Totem du clan", w: 2, h: 2 },
  { id: "chantier", label: "Chantier", w: 2, h: 2 },
  { id: "hutte_chef", label: "Hutte du chef", w: 3, h: 3 },
  { id: "rondins_sieges", label: "Rondins-sièges", w: 0, h: 0, deco: true },
  { id: "panier", label: "Panier", w: 0, h: 0, deco: true },
  { id: "meule", label: "Meule", w: 0, h: 0, deco: true },
  { id: "porte_lances", label: "Porte-lances", w: 0, h: 0, deco: true },
  { id: "hutte_tipi", label: "Hutte (tipi)", w: 2, h: 2 },
  { id: "hutte_mammouth", label: "Hutte (défenses)", w: 2, h: 2 },
];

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

/** Les peaux, l'ivoire et la peinture du campement (looks hutte_a, hutte_b et hutte_c) : ce que le joueur bâtit leur ressemble. */
const DOME = { hide: ["#a37a52", "#94704f", "#ad8560"], hideB: ["#8a6240", "#7a5a40", "#8f6a48"], hideC: ["#b8926a", "#a88867", "#c4a27c"] };
const TIPI = { hide: ["#b8976c", "#a98a63", "#c4a67e"], hideB: ["#a3825a", "#957650", "#ae8f68"], hideC: ["#c9ab82", "#b89a72", "#d2b78f"] };
const MAMMOTH = { hide: ["#80603f", "#75583c", "#8c6b48"], hideB: ["#6b4e33", "#604630", "#76583b"], hideC: ["#967350", "#896a4b", "#a07e5a"] };
const HUT_COLORS = { hide: "#a37a52", hideB: "#8a6240", hideC: "#b8926a", dark: "#1d1510", bone: "#e6dcc3", stone: "#8a857a", pole: "#5e4630", paint: "#9c3f26" };

const HUT_PARAMS: ParamTree = {
  kind: "dome", radius: [0.82, 0.88], height: [1.04, 1.16], hides: [12, 14], sag: 0.06, doorW: 0.52, doorH: 0.74,
  stones: [16, 20], tusks: 2, poles: [6, 8], stitches: 4,
};
const CHIEF_PARAMS: ParamTree = {
  kind: "dome", radius: [1.24, 1.3], height: [1.5, 1.64], hides: [17, 19], sag: 0.07, doorW: 0.7, doorH: 1.05,
  stones: [24, 28], tusks: 14, poles: [8, 10], stitches: 5,
};

/** Un kit et un look par construction. */
interface Entry { building: BuildingConfig; kitName: string; kit: KitConf; look: LookConf }

function entry(id: string, name: string, desc: string, kitName: string, k: KitConf, palette?: LookConf["layers"][string]["palette"]): Entry {
  return { building: oneTile(id, name, desc), kitName, kit: k, look: look(id, kitName, desc, palette) };
}

const ENTRIES: Entry[] = [
  entry("pierre_plate", "Stone slab", "Age 1: a flat oval stone to cut flints on, chips around. 1 x 1.", "camp_stone_slab",
    kit("camp", "A flat stone, a hammer stone, flints and chips", { piece: "stone_slab", count: [6, 9], scale: [0.95, 1.08] }),
    { stone: ["#8f908b", "#9a9b95", "#868883"], stoneTop: ["#b4b4ac", "#bdbcb3", "#aaaca6"] }),
  entry("feu_de_camp", "Camp fire", "Age 1: a ring of stones, ash, logs and embers. 1 x 1.", "camp_fire_ring",
    kit("camp", "A ring of stones round a fire of leaning logs", { piece: "fire_ring" })),
  entry("hutte", "Hut", "Age 1: one round hut of hides on bent poles, tusks at the door. 2 x 2, door to the north.", "hut_age1",
    kit("hut", "Age 1: a dome of hides held by stones, bold colours, painted line, four tusks", HUT_PARAMS,
      HUT_COLORS),
    DOME),
  entry("hutte_tipi", "Tipi", "Age 1: a cone of pale hides on long poles, a painted line. 2 x 2, door to the north.", "hut_age1_tipi",
    kit("hut", "Age 1: a cone of hides on long poles, a painted line", { kind: "tipi", radius: [0.8, 0.85], height: [1.5, 1.65], hides: 11, sag: 0.03, doorW: 0.42, doorH: 0.7, stones: 20, poles: 9, paint: 0.07 }, HUT_COLORS),
    TIPI),
  entry("hutte_mammouth", "Mammoth hut", "Age 1: a dark dome covered with tusks and bones. 2 x 2, door to the north.", "hut_age1_mammoth",
    kit("hut", "Age 1: a dome covered with mammoth tusks", { kind: "dome", radius: [0.82, 0.86], height: [1.08, 1.16], hides: 13, doorW: 0.52, doorH: 0.72, stones: 20, tusks: 14, poles: 5 }, HUT_COLORS),
    MAMMOTH),
  entry("tas_de_bois", "Wood pile", "Age 1: the store. Square rows of logs between four stakes, 5 levels of filling. 1 x 1.", "camp_wood_pile",
    kit("camp", "Logs stacked in square rows between four stakes (fill 0, 25, 50, 75, 100)", { piece: "wood_pile", fill: 100 }),
    { wood: ["#95683d", "#a07247", "#896038"] }),
  entry("poste_cueilleur", "Gatherer post", "Age 1: a chopping block with an axe planted in it, a rack of poles, split logs. 2 x 2.", "camp_gather_post",
    kit("camp", "A block with an axe, a rack of poles, an orange cloth, split logs", { piece: "gather_post", count: [6, 9] })),
  entry("poste_pierres", "Stone post", "Age 1: a sled with curled runners loaded with grey-blue stones. 2 x 2.", "camp_stone_post",
    kit("camp", "A sled loaded with stones, a pull rope, a heap and a hammer stone", { piece: "stone_post" }),
    { stone: ["#8f908b", "#9a9b95", "#868883"], stoneTop: ["#b4b4ac", "#bdbcb3", "#aaaca6"] }),
  entry("poste_fibres", "Fibre post", "Age 1: a straw yellow drying rack with bundles, bundles standing beside. 2 x 2.", "camp_fibre_post",
    kit("camp", "A drying rack of bent poles loaded with yellow bundles", { piece: "fibre_post", count: [6, 9] }),
    { fibre: ["#c9ae62", "#d2b96f", "#bfa458"], fibreB: ["#b39a4e", "#bba458", "#a88f45"] }),
  entry("totem_clan", "Clan totem", "Age 1: a tall carved and painted pole with a bird head, wings and two banners, ring of stones. 2 x 2.", "camp_totem",
    kit("camp", "A painted totem pole", { piece: "totem", scale: [0.96, 1.08] }),
    { paintRed: ["#9c3f26", "#93402a", "#a54a2e"], paintBlue: ["#4c6b73", "#53706a", "#4a6078"], paintOchre: ["#b9873c", "#c09247", "#ad7c34"] }),
  entry("chantier", "Building site", "Age 1: four blue stakes and a blue rope that fills with progress. 2 x 2 by default (1 to 3).", "camp_site",
    kit("camp", "Four stakes and a rope filling with progress", { piece: "site", span: 2, fill: 0 })),
  entry("hutte_chef", "Chief's hut", "Age 1: the chief's hut, larger. 3 x 3, door to the north.", "hut_chief",
    kit("hut", "A large dome of hides with six tusks", CHIEF_PARAMS,
      HUT_COLORS),
    MAMMOTH),
  entry("rondins_sieges", "Log seats", "Age 1: three upright logs to sit on. Small prop.", "camp_log_seats", kit("camp", "Upright logs", { piece: "log_seats" })),
  entry("panier", "Basket", "Age 1: a round wicker basket with berries. Small prop.", "camp_basket", kit("camp", "A basket", { piece: "basket" })),
  entry("meule", "Quern", "Age 1: a round grinding stone. Small prop.", "camp_quern", kit("camp", "A quern", { piece: "quern" })),
  entry("porte_lances", "Spear rack", "Age 1: a tripod with leaning spears. Small prop.", "camp_spear_rack", kit("camp", "A spear rack", { piece: "spear_rack" })),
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


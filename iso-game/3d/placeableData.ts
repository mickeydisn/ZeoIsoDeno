/**
 * Les données des constructions posables de l'âge 1, dans les formats de papa :
 * une config `generator-building` (une seule case, aucune phase de croissance),
 * un look et un kit `asset-voxel-building`. Ce fichier est la SOURCE : le script
 * `apps/game-3d/tools/write-configs.ts` en écrit les JSON dans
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
import type { KitConf, LookConf, ParamTree } from "@iso-engine/generator/voxelBuilding/types.ts";
import { LATER, LATER_COLORS } from "./placeables/index.ts";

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
  // les monuments : la halle (âge 2) et le beffroi (âge 3), kit « hameau »
  { id: "grande_halle", label: "Grande halle", w: 4, h: 4 },
  { id: "beffroi", label: "Beffroi", w: 3, h: 3 },
  // âge 2 : le hameau de bois (kit « hameau »)
  { id: "capsule", label: "Capsule écrasée", w: 2, h: 2 },
  { id: "cordier", label: "Cordier", w: 3, h: 3 },
  { id: "charpentier", label: "Charpentier", w: 3, h: 3 },
  { id: "tailleur", label: "Tailleur de pierre", w: 3, h: 3 },
  { id: "graveur", label: "Graveur", w: 3, h: 3 },
  { id: "relais", label: "Relais de porteurs", w: 2, h: 2 },
  { id: "grenier", label: "Grenier", w: 3, h: 3 },
  { id: "mine_fer", label: "Mine de fer", w: 3, h: 3 },
  { id: "mine_charbon", label: "Charbonnage", w: 3, h: 3 },
  { id: "bas_fourneau", label: "Bas fourneau", w: 2, h: 2 },
  { id: "cabane_a", label: "Cabane de bois", w: 2, h: 3 },
  { id: "cabane_b", label: "Grande cabane de bois", w: 3, h: 3 },
  // âge 2 : le lot de règles suivant
  { id: "four_briques", label: "Four à briques", w: 2, h: 2 },
  { id: "metier_tisser", label: "Métier à tisser", w: 3, h: 3 },
  { id: "fosse_goudron", label: "Fosse à goudron", w: 2, h: 2 },
  { id: "glaisiere", label: "Glaisière", w: 3, h: 3 },
  { id: "cueilleur_lin", label: "Poste de lin", w: 2, h: 2 },
  { id: "resinier", label: "Résinier", w: 2, h: 2 },
  // ages 6 to 9 and the moving things (placeables/)
  ...LATER.map((s) => ({ id: s.id, label: s.label, w: s.size, h: s.size, ...(s.size === 0 && { deco: true }) })),
];

/** Les constructions de l'âge 2 : leur `fill` (0 à 100) fait grandir le tas de sortie. */
export const AGE2 = PLACEABLES.slice(PLACEABLES.findIndex((p) => p.id === "cordier"), PLACEABLES.findIndex((p) => p.id === "resinier") + 1).map((p) => p.id);

/** The buildings of the later ages: `fill` drives their output heap too. */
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

/** Les variantes de couleur du bois, du chaume et de la pierre de l'âge 2 (3 teintes par rôle, une par variante). */
const AGE2_COLORS: LookConf["layers"][string]["palette"] = {
  log: ["#7a5636", "#6f4e31", "#85603c"], logB: ["#6e4c30", "#654529", "#795536"],
  plank: ["#a37a4a", "#957040", "#b0854f"], plankB: ["#8f6a3f", "#835f36", "#9b7446"], wall: ["#9c7648", "#8e6a40", "#a88050"],
  roofWood: ["#8c6a42", "#7f5f3a", "#997549"], roofWoodB: ["#7a5a37", "#6e5030", "#86643e"],
  thatch: ["#a8935c", "#b19c64", "#9d8955"], thatchB: ["#8f7b48", "#988450", "#826f41"],
  stone: ["#8f908b", "#9a9b95", "#868883"], stoneTop: ["#b4b4ac", "#bdbcb3", "#aaaca6"],
};

/** Les bâtiments de l'âge 2 : un seul kit « hameau », la pièce dit lequel. */
const age2 = (id: string, name: string, desc: string): Entry =>
  entry(id, name, desc, `hameau_${id}`, kit("hameau", desc, { piece: id }), AGE2_COLORS);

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
  entry("totem_clan", "Clan totem", "Age 1: a tall pole of stripped, weathered wood, carved with stacked faces and painted dull red, cream and black; a horned skull, horn arms with feathers. 2 x 2.", "camp_totem",
    kit("camp_dessin", "A carved and painted totem pole", { piece: "totem", scale: [0.97, 1.06] }),
    { paintRed: ["#6a3226", "#703629", "#632f24"], paintBlue: ["#5b7172", "#607468", "#586a72"], paintCream: ["#b3a78c", "#aca085", "#baae92"] }),
  entry("capsule", "Crashed capsule", "The start: a dented metal capsule half sunk in the earth, a porthole, the hatch open, a scorched furrow and debris. 2 x 2.", "camp_capsule",
    kit("camp", "A crashed space capsule in its furrow", { piece: "capsule" })),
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
  entry("grande_halle", "Great hall", "Age 2: a long log hall on a stone plinth, a big plank roof with crossed beam ends, a porch with painted posts, two braziers, banners. 4 x 4, door to the north.", "hameau_grande_halle",
    kit("hameau", "A great timber hall with a porch and braziers", { piece: "grande_halle" }), AGE2_COLORS),
  entry("beffroi", "Belfry", "Age 3: a stone and brick base, a timber tower, an open gallery with a bronze bell, a pointed roof, a brazier. 3 x 3, door to the north.", "hameau_beffroi",
    kit("hameau", "A belfry with a bronze bell", { piece: "beffroi" }), AGE2_COLORS),
  age2("cordier", "Ropewalk", "Age 2: two long ropes stretched between A-frame trestles, a reel, fibres, coils of rope (fill = coils). 3 x 3."),
  age2("charpentier", "Carpenter", "Age 2: a big log on trestles with a pit saw, a pile of planks (fill), rounds, a block and axe, a lean-to. 3 x 3."),
  age2("tailleur", "Stonecutter", "Age 2: a block being dressed with chisel and mallet, a stack of cut blocks (fill), a sled and rollers. 3 x 3."),
  age2("graveur", "Engraver", "Age 2: painted barks drying flat on a rack, paint pots on a table, a thatched shelter, a pile of barks (fill). 3 x 3."),
  age2("relais", "Porters' relay", "Age 2: a thatched shelter, baskets on a carrying pole, a loaded wheelbarrow, a flag. 2 x 2."),
  age2("grenier", "Granary", "Age 2: a plank store on stilts with stone rat guards, thatched roof, ladder, sacks (fill). 3 x 3."),
  age2("mine_fer", "Iron mine", "Age 2: a timbered shaft with a windlass and bucket, a heap of grey-blue ore (fill), a barrow. 3 x 3. No big earth disc: ore shows around."),
  age2("mine_charbon", "Coal mine", "Age 2: a timbered shaft with a windlass and bucket, a heap of black coal (fill), baskets. 3 x 3. No big earth disc."),
  age2("bas_fourneau", "Bloomery", "Age 2: a clay tower with bands, a glowing mouth, bellows, ore and charcoal heaps, ingots (fill), smoke. 2 x 2."),
  age2("cabane_a", "Log cabin", "Age 2: a small log cabin with a plank roof and a stone chimney. 2 wide x 3 long, door to the north (turns by half turns only)."),
  age2("cabane_b", "Large log cabin", "Age 2: a large log cabin with a thatched roof and a stone chimney. 3 x 3, door to the north."),
  age2("four_briques", "Brick kiln", "Age 2: a brick dome kiln with a glowing mouth and chimney, fired bricks (fill), raw bricks drying, logs. 2 x 2."),
  age2("metier_tisser", "Loom", "Age 2: a ground loom with half-woven cloth, a thatched shelter, wool baskets, dye pot, rolls of cloth (fill). 3 x 3."),
  age2("fosse_goudron", "Tar pit", "Age 2: a black tar pit ringed with stones, a stack of billets, a plank gutter to a barrel, pots (fill), a small fire. 2 x 2."),
  age2("glaisiere", "Clay pit", "Age 2: an orange clay pit with a rim of spoil, a puddle, clay bricks drying (fill), a barrow on planks. 3 x 3."),
  age2("cueilleur_lin", "Flax post", "Age 2: a retting trough, flax stooks, a drying rack, tied bundles (fill), a scutching board. 2 x 2."),
  age2("resinier", "Resin tapper", "Age 2: a pine tapped with chevron cuts and cups, a pot on a tripod over a fire, resin lumps (fill), a barrel. 2 x 2."),
  ...LATER.map((s) => entry(s.id, s.name, s.desc, `${s.kit}_${s.id}`, kit(s.kit, s.desc, { piece: s.id }), LATER_COLORS)),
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


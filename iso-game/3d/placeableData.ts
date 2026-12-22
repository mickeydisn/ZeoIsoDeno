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
  // âge 2 : l'école, le mortier et la grande halle
  { id: "ecole", label: "École (cercle d'Ama)", w: 3, h: 3 },
  { id: "mortier", label: "Mortier", w: 2, h: 2 },
  { id: "grande_halle", label: "Grande halle", w: 4, h: 4 },
  // âge 3 : le bourg (kit « bourg ») et le cuivre
  { id: "alchimiste", label: "Alchimiste", w: 3, h: 3 },
  { id: "forge", label: "Forge", w: 3, h: 3 },
  { id: "charpenterie", label: "Charpenterie", w: 3, h: 3 },
  { id: "maison_colombages", label: "Maison à colombages", w: 3, h: 3 },
  { id: "cueilleur_ble", label: "Poste de blé", w: 2, h: 2 },
  { id: "four_pain", label: "Four à pain", w: 3, h: 3 },
  { id: "entrepot", label: "Entrepôt", w: 4, h: 4 },
  { id: "roue_eau", label: "Roue à eau", w: 2, h: 3 },
  { id: "beffroi", label: "Beffroi", w: 3, h: 3 },
  { id: "mine_cuivre", label: "Mine de cuivre", w: 3, h: 3 },
  { id: "bas_fourneau_cuivre", label: "Bas fourneau de cuivre", w: 2, h: 2 },
  // ages 4 and 5, relics and decoration walls (kit "ages")
  { id: "papeterie", label: "Papeterie", w: 3, h: 3 },
  { id: "relieur", label: "Atelier du relieur", w: 3, h: 3 },
  { id: "lavoir_sable", label: "Lavoir à sable", w: 3, h: 3 },
  { id: "saunerie", label: "Saunerie", w: 3, h: 3 },
  { id: "verrerie", label: "Verrerie", w: 3, h: 3 },
  { id: "acierie", label: "Aciérie", w: 3, h: 3 },
  { id: "moulin_vent", label: "Moulin à vent", w: 3, h: 3 },
  { id: "observatoire", label: "Observatoire", w: 3, h: 3 },
  { id: "poulieur", label: "Atelier du poulieur", w: 3, h: 3 },
  { id: "boussolier", label: "Boussolier", w: 3, h: 3 },
  { id: "caisserie", label: "Caisserie", w: 3, h: 3 },
  { id: "cartographe", label: "Cartographe", w: 3, h: 3 },
  { id: "fromagerie", label: "Fromagerie", w: 3, h: 3 },
  { id: "verger", label: "Verger", w: 3, h: 3 },
  { id: "conserverie_gres", label: "Conserverie en grès", w: 3, h: 3 },
  { id: "entrepot_tri", label: "Entrepôt de tri", w: 4, h: 4 },
  { id: "port", label: "Port", w: 4, h: 4 },
  { id: "caravanserail", label: "Caravansérail", w: 4, h: 4 },
  { id: "tour_guet", label: "Tour de guet", w: 2, h: 2 },
  { id: "phare", label: "Phare", w: 3, h: 3 },
  { id: "epave_piece", label: "Morceau d'épave", w: 1, h: 1 },
  { id: "ruine", label: "Ruine", w: 2, h: 2 },
  { id: "grotte", label: "Grotte", w: 2, h: 2 },
  { id: "mur_age1", label: "Palissade", w: 1, h: 1 },
  { id: "mur_age2", label: "Mur de rondins", w: 1, h: 1 },
  { id: "mur_age3", label: "Mur à colombages", w: 1, h: 1 },
  { id: "mur_age4", label: "Mur de pierre", w: 1, h: 1 },
  { id: "mur_age5", label: "Mur des caravanes", w: 1, h: 1 },
  { id: "torchere", label: "Torchère", w: 1, h: 1 },
  // ages 6 to 9 and the moving things (placeables/)
  ...LATER.map((s) => ({ id: s.id, label: s.label, w: s.size, h: s.size, ...(s.size === 0 && { deco: true }) })),
];

/** Les constructions de l'âge 2 : leur `fill` (0 à 100) fait grandir le tas de sortie. */
export const AGE2 = PLACEABLES.slice(PLACEABLES.findIndex((p) => p.id === "cordier"), PLACEABLES.findIndex((p) => p.id === "grande_halle") + 1).map((p) => p.id);

/** Les constructions de l'âge 3 à 5 (bourg, cuivre, cité, caravanes) : leur `fill` fait aussi grandir le tas de sortie. */
export const AGE3 = PLACEABLES.slice(PLACEABLES.findIndex((p) => p.id === "alchimiste"), PLACEABLES.findIndex((p) => p.id === "torchere") + 1).map((p) => p.id);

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
const GREY_VOLUMES = false; // gate 1 of the 3D method: shapes only, same flag as in kits/hameau.ts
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

/** Les bâtiments de l'âge 2 : un seul kit « hameau », la pièce dit lequel. */
const age2 = (id: string, name: string, desc: string): Entry =>
  entry(id, name, desc, `hameau_${id}`, kit("hameau", desc, { piece: id }), AGE2_COLORS);

/** Les teintes de l'âge 3 : tuiles, enduit et poutres (3 teintes par rôle, une par variante). */
const AGE3_COLORS: LookConf["layers"][string]["palette"] = {
  ...AGE2_COLORS,
  tile: ["#a4502c", "#9a4a28", "#b05a34"], tileB: ["#8f4427", "#853e23", "#9b4c2d"], tileC: ["#b26038", "#a95a34", "#bd6a40"],
  plaster: ["#dcd2b9", "#e2d9c2", "#d3c8ad"], plasterB: ["#cdc1a4", "#d4c9ad", "#c4b89a"],
  beam: ["#3b2a1f", "#35261c", "#43311f"], beamB: ["#4a3526", "#42301f", "#523b29"],
};

/** Les bâtiments de l'âge 3 : le kit « bourg » ou, pour le cuivre, le kit « hameau ». */
const age3 = (id: string, name: string, desc: string, archetype = "bourg"): Entry =>
  entry(id, name, desc, `${archetype}_${id}`, kit(archetype, desc, { piece: id }), AGE3_COLORS);

/** Ages 4 and 5, relics and walls: the kit "ages", with the town colours. */
const later = (id: string, name: string, desc: string): Entry => age3(id, name, desc, "ages");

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
  age2("cordier", "Ropewalk", "Age 2: two long ropes stretched between A-frame trestles, a reel, fibres, coils of rope (fill = coils). 3 x 3."),
  age2("charpentier", "Carpenter", "Age 2: a big log on trestles with a pit saw, a pile of planks (fill), rounds, a block and axe, a lean-to. 3 x 3."),
  age2("tailleur", "Stonecutter", "Age 2: a block being dressed with chisel and mallet, a stack of cut blocks (fill), a sled and rollers. 3 x 3."),
  age2("graveur", "Engraver", "Age 2: painted barks drying flat on a rack, paint pots on a table, a thatched shelter, a pile of barks (fill). 3 x 3."),
  age2("relais", "Porters' relay", "Age 2: a thatched shelter, baskets on a carrying pole, a loaded wheelbarrow, a flag. 2 x 2."),
  age2("grenier", "Granary", "Age 2: a plank store on stilts with stone rat guards, thatched roof, ladder, sacks (fill). 3 x 3."),
  age2("mine_fer", "Iron mine", "Age 2: a tall timbered gallery with thick posts and braces in a mass of rounded beige and brown boulders, a heap of grey-blue faceted ore blocks (fill), a pick and a basket. 3 x 3."),
  age2("mine_charbon", "Coal mine", "Age 2: a timbered shaft with a windlass and bucket, a heap of black coal (fill), baskets. 3 x 3. No big earth disc."),
  age2("bas_fourneau", "Bloomery", "Age 2: a clay tower with bands, a glowing mouth, bellows, ore and charcoal heaps, ingots (fill), smoke. 2 x 2."),
  age2("cabane_a", "Log cabin", "Age 2: a small log cabin of round crossed logs under a thick straw roof (ridge east-west) with a grey stone chimney; door and window on the long south wall. 2 wide x 3 long (turns by half turns only)."),
  age2("cabane_b", "Large log cabin", "Age 2: a large log cabin with a grey shingle roof and a stone chimney. 3 x 3, door on the south long wall."),
  age2("four_briques", "Brick kiln", "Age 2: a brick dome kiln with a glowing mouth and chimney, fired bricks (fill), raw bricks drying, logs. 2 x 2."),
  age2("metier_tisser", "Loom", "Age 2: a ground loom with half-woven cloth, a thatched shelter, wool baskets, dye pot, rolls of cloth (fill). 3 x 3."),
  age2("fosse_goudron", "Tar pit", "Age 2: a black tar pit ringed with stones, a stack of billets, a plank gutter to a barrel, pots (fill), a small fire. 2 x 2."),
  age2("glaisiere", "Clay pit", "Age 2: an orange clay pit with a rim of spoil, a puddle, clay bricks drying (fill), a barrow on planks. 3 x 3."),
  age2("cueilleur_lin", "Flax post", "Age 2: a retting trough, flax stooks, a drying rack, tied bundles (fill), a scutching board. 2 x 2."),
  age2("resinier", "Resin tapper", "Age 2: a pine tapped with chevron cuts and cups, a pot on a tripod over a fire, resin lumps (fill), a barrel. 2 x 2."),
  age2("ecole", "School (Ama's circle)", "Age 2: log benches in a circle round a small fire, a standing stone carved on its south face under a hide awning with four coloured pennants, a shelf of vials in four colours, a crate of vials (fill). 3 x 3."),
  age2("mortier", "Mortar", "Age 2: a big stone mortar with black powder, a pestle hung from a tripod, spilt powder, gourds (fill = full gourds with black plugs). 2 x 2."),
  age2("grande_halle", "Great hall", "Age 2: the finest building of the age: a big plank roof on carved pillars over a stone base, a cross-gabled porch with a painted sun, banners, a smoke lantern. 4 x 4."),
  age3("alchimiste", "Alchemist", "Age 3: a round stone tower with a conical tile roof, a copper still on its brick furnace, vials in the four colours on a shelf, herbs drying, crates of vials (fill). 3 x 3."),
  age3("forge", "Forge", "Age 3: a half-timbered smithy open to the south with a glowing stone chimney, an anvil on its stump, a quench trough, a coal heap, iron bars (fill). 3 x 3."),
  age3("charpenterie", "Carpentry", "Age 3: a tiled shed, a timber wall frame lying on the ground ready to raise, a tripod hoist with a beam, a squared beam on trestles, planed planks (fill). 3 x 3."),
  age3("maison_colombages", "Half-timbered house", "Age 3: two storeys of pale plaster and dark beams, a tile roof, a brick chimney, a cabbage garden and a well. 3 x 3, door to the south."),
  age3("cueilleur_ble", "Wheat post", "Age 3: a golden wheat field in rows, the cut part with stooks, a scythe, a basket of ears, round bales (fill). 2 x 2."),
  age3("four_pain", "Bakery oven", "Age 3: a big brick dome oven with a glowing mouth and chimney, a small half-timbered bakehouse, a table of golden loaves (fill), a peel, flour sacks. 3 x 3."),
  age3("entrepot", "Warehouse", "Age 3: a long brick and timber warehouse with a big tile roof, cart doors, a plank dock loaded with crates (fill), barrels and sacks, a hoist. 4 x 4, doors to the south."),
  age3("roue_eau", "Water wheel", "Age 3: a big paddle wheel turning in a stream, a flume above it, a half-timbered mill behind, a millstone and flour sacks (fill). 2 wide x 3 long, water to the south (turns by half turns only)."),
  age3("beffroi", "Belfry", "Age 3: a stone tower, an open bell stage with a copper bell, a tall tile spire with a weathervane, a paved square. 3 x 3."),
  age3("mine_cuivre", "Copper mine", "Age 3: like the iron mine: a timbered shaft with a windlass, an orange heap of copper ore with green malachite (fill), ingots. 3 x 3.", "hameau"),
  age3("bas_fourneau_cuivre", "Copper bloomery", "Age 3: like the iron bloomery with a redder clay tower; orange copper ore with green stones, orange ingots (fill), green slag. 2 x 2.", "hameau"),
  later("papeterie", "Paper mill", "Age 4: a vat of white pulp, a screw press, white sheets drying on racks, reams of paper."),
  later("relieur", "Bookbinder", "Age 4: a giant open book on a table before a half-timbered workshop, piles of books."),
  later("lavoir_sable", "Sand washer", "Age 4: a sloping sluice of water, a round sieve, heaps of yellow sand."),
  later("saunerie", "Salt works", "Age 4: square pans of brine, a steaming boiler, white cones of salt."),
  later("verrerie", "Glassworks", "Age 4: a dome furnace, a ball of hot glass on its pipe, racks of blue-green glass."),
  later("acierie", "Steelworks", "Age 4: a tall banded furnace, two bellows, a glowing gutter, stacks of steel bars."),
  later("moulin_vent", "Windmill", "Age 4: a white tower with four turning sails of cloth, sacks of flour."),
  later("observatoire", "Observatory", "Age 4: a round stone tower, a copper dome with its slit and a brass telescope."),
  later("poulieur", "Pulley maker", "Age 5: a gantry with two pulley wheels lifting a crate, rows of pulleys."),
  later("boussolier", "Compass maker", "Age 5: a giant compass on a round table, small brass compasses."),
  later("caisserie", "Crate maker", "Age 5: a tower of crates, an open one with straw, a plank and a saw."),
  later("cartographe", "Cartographer", "Age 5: a huge sea chart on a sloping table, a globe, rolled charts."),
  later("fromagerie", "Dairy", "Age 5: a stone cheese house, big yellow cheese wheels, milk churns."),
  later("verger", "Orchard", "Age 5: four fruit trees, a low fence, baskets of fruit."),
  later("conserverie_gres", "Preserve works", "Age 5: huge stoneware jars, a steaming copper cauldron, sealed pots."),
  later("entrepot_tri", "Sorting warehouse", "Age 5: a hall under striped sailcloth, four bins of sorted goods."),
  later("port", "Port", "Age 5: a stone quay, a plank pier, a treadwheel crane and a boat."),
  later("caravanserail", "Caravanserai", "Age 5: a walled court with a gate, tents, a well, two camels and a cart."),
  later("tour_guet", "Watchtower", "Age 5: a timber tower with a ladder, a platform, a brazier and a flag."),
  later("phare", "Lighthouse", "Age 5: rocks, a banded tower, a glass lantern with its lamp."),
  later("epave_piece", "Capsule part", "A piece of the capsule half buried."),
  later("ruine", "Ruin", "Broken stone columns and a fallen one, an old relic."),
  later("grotte", "Grotto", "A mound of rocks with a dark mouth, an old relic."),
  later("mur_age1", "Stake wall", "Decoration wall, age 1: pointed stakes."),
  later("mur_age2", "Log wall", "Decoration wall, age 2: logs between posts."),
  later("mur_age3", "Timber wall", "Decoration wall, age 3: plaster, beams, tiles."),
  later("mur_age4", "Stone wall", "Decoration wall, age 4: cut stone and battlements."),
  later("mur_age5", "Caravan wall", "Decoration wall, age 5: ochre adobe and pennants."),
  later("torchere", "Torch post", "The street lamp of the hamlet: a pole with a burning basket."),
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


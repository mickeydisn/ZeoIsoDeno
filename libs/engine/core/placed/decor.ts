/**
 * The decor the player sets piece by piece: the small things of the quarters and the dungeons, each alone on its tile.
 * Nothing is drawn here: a row names the drawing of a kit. `glow`: its roles that shine at night, `shine`: in which
 * colour (absent: that of a warm lamp); the light it throws is in the rules (BuildDef.light). Pure.
 */
import { LAMP_TINTS, LAMPS } from "./lamps.ts";

/** The settings of a drawing, as a kit reads them. */
type Params = Record<string, string | number>;

export interface DecorSpec {
  id: string;
  /** French name. */
  label: string;
  /** English name of the configs. */
  name: string;
  kit: string;
  params: Params;
  palette?: Record<string, string>;
  materials?: Record<string, "lit" | "fire">;
  shine?: [number, number, number];
}

interface Glow {
  /** Roles of its glass, and of its flames. */
  lit?: string[];
  fire?: string[];
  shine?: DecorSpec["shine"];
}
const PALE: DecorSpec["shine"] = [1, 0.95, 0.8], WHITE: DecorSpec["shine"] = [0.88, 0.95, 1], BLUE: DecorSpec["shine"] = [0.5, 0.9, 1], VIOLET: DecorSpec["shine"] = [0.78, 0.6, 1];

const row = (id: string, label: string, name: string, kit: string, params: Params, { lit = [], fire = [], shine }: Glow = {}): DecorSpec => ({
  id: `deco_${id}`, label, name, kit, params, ...(shine && { shine }),
  ...(lit.length + fire.length ? { materials: Object.fromEntries([...lit.map((r) => [r, "lit" as const]), ...fire.map((r) => [r, "fire" as const])]) } : {}),
});
/** Drawing `cell` of a model of the homes, the works, the research... */
const tile = (kind: string, cell: number): Params => ({ kind, cell, fixed: 1 });
const of = (of: string, kind: string, cell: number): Params => ({ of, kind, cell });

/** The small crystals, in the order of the rainbow: French (its id too) and English names, the colour of its faces and of their shade. */
const CRYSTALS: [string, string, string, string][] = [
  ["rouge", "Red", "#ff5a55", "#d23a44"],
  ["orange", "Orange", "#ff9a3d", "#de7226"],
  ["jaune", "Yellow", "#ffe04a", "#e0b42c"],
  ["vert", "Green", "#5fe87a", "#34b85e"],
  ["turquoise", "Turquoise", "#4fe8d4", "#2bb5ae"],
  ["bleu", "Blue", "#5aa2ff", "#3a74dc"],
  ["violet", "Violet", "#a97bff", "#7d52d6"],
  ["rose", "Pink", "#ff86cf", "#dc58a8"],
  ["blanc", "White", "#f4f8ff", "#cfd9ea"],
];
const shineOf = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as [number, number, number];

export const DECOR: DecorSpec[] = [
  // ---- lights, from the fire to the white lamp
  row("bol_feu", "Pierre à feu", "Fire stone", "props", of("barrows", "light", 0), { fire: ["ember", "emberB"] }),
  row("lanterne_mine", "Lanterne de mine", "Mine lantern", "research", tile("wagons", 0), { fire: ["mine_fer.flame"] }),
  row("lanterne_bois", "Lanterne de bois", "Wooden lantern", "research", tile("thing2", 0), { lit: ["glow"] }),
  row("brasero", "Brasero", "Brazier", "props", of("camp", "light", 0), { fire: ["ember", "emberB"] }),
  row("lanterne_bourg", "Lanterne du bourg", "Town lantern", "homes", tile("thing3", 2), { lit: ["lit", "glow"] }),
  row("lanterne_fer", "Lanterne à bannière", "Banner lantern", "research", tile("thing3", 1), { lit: ["glow"] }),
  row("vasque_feu", "Vasque de feu", "Fire bowl", "props", of("necropolis", "light", 0), { fire: ["ember", "emberB"] }),
  row("reverbere", "Réverbère", "Street lantern", "homes", tile("thing4", 0), { lit: ["lit"] }),
  row("reverbere_double", "Réverbère double", "Twin street lantern", "research", tile("lamp4", 1), { lit: ["glaK4"] }),
  row("lampe_atelier", "Lampe d'atelier", "Works lamp", "crafts", tile("thing4", 0), { lit: ["lit4"] }),
  row("globes", "Lampadaire à globes", "Globe lamp", "homes", tile("thing5", 0), { lit: ["lit5"], shine: PALE }),
  row("lampe_quai", "Lampe de quai", "Quay lamp", "crafts", tile("thing5", 0), { lit: ["lit4"], shine: PALE }),
  row("anneaux", "Lampe à anneaux", "Ring lamp", "quarters", of("research5", "gadget6", 0), { lit: ["lit6", "glow6"], shine: WHITE }),
  row("mat_globe", "Mât à globe", "Globe mast", "quarters7", of("home7", "thing7", 1), { lit: ["lit7"], shine: WHITE }),
  row("mat_blanc", "Mât blanc", "White mast", "quarters7", of("craft7", "thing7", 3), { lit: ["lit7", "glow7"], shine: WHITE }),
  row("balise", "Balise bleue", "Blue beacon", "quarters7", of("store7", "thing7", 1), { lit: ["glow7"], shine: BLUE }),
  row("cristaux", "Cristaux lumineux", "Glowing crystals", "props", of("junction", "tall", 0), { lit: ["violet", "violetB"], shine: VIOLET }),
  ...CRYSTALS.map(([id, name, light, dark]) => ({
    ...row(`cristal_${id}`, `Cristal ${id}`, `${name} crystal`, "props", { kind: "crystal" }, { lit: ["crystal", "crystalB"], shine: shineOf(light) }), palette: { crystal: light, crystalB: dark },
  })),
  ...LAMPS.alone.flatMap((a) => LAMP_TINTS.map((t, cell) => row(`lampe_${t}_${a.id}`, `Lampe de cristal ${LAMPS.tints[t].label} ${a.label}`, `${LAMPS.tints[t].name} ${a.name} crystal lamp`, "lamps", { style: a.age, cell }, { lit: [t, `${t}B`], shine: shineOf(LAMPS.tints[t].light) }))),
  // ---- seats
  row("banc_fleuri", "Banc de rondins fleuri", "Flowered log bench", "homes", { ...tile("thing2", 2), fit: 0.88 }),
  row("banc_pot", "Banc et son pot", "Bench and its pot", "homes", tile("thing3", 1)),
  row("banc_pierre", "Banc de pierre", "Stone bench", "research", tile("bench4", 0)),
  row("banc_vert", "Banc de fer", "Iron bench", "homes", tile("thing5", 1)),
  row("banc_abri", "Banc abrité", "Sheltered bench", "quarters", of("craft6", "thing6", 0), { lit: ["glow6"], shine: BLUE }),
  row("banc_blanc", "Banc blanc", "White bench", "quarters7", of("home7", "thing7", 0)),
  // ---- flowers and trees
  row("rochers", "Rochers", "Rocks", "research", tile("plants1", 1)),
  row("buisson", "Buisson", "Bush", "research", tile("plants1", 2)),
  row("pot_fleurs", "Pot de fleurs", "Flower pot", "research", tile("plants2", 2)),
  row("massif_bleu", "Massif bleu", "Blue flowers", "research", tile("plants2", 0)),
  row("massif_clair", "Massif clair", "Pale flowers", "research", tile("plants2", 1)),
  row("massif_rouge", "Massif rouge", "Red flowers", "homes", tile("plants3", 2)),
  row("lavande", "Lavande", "Lavender", "research", tile("plants3", 1)),
  row("topiaire", "Arbre taillé", "Clipped tree", "research", tile("plants3", 0)),
  row("haie", "Haie fleurie", "Flowered hedge", "research", tile("plants4", 2)),
  row("rosier", "Rosier", "Rose bush", "research", tile("plants4", 1)),
  row("vasque_fleurs", "Vasque de roses", "Rose urn", "research", tile("thing4", 2)),
  row("parterre", "Parterre de fleurs", "Flower bed", "homes", tile("plants5", 1)),
  row("oranger", "Oranger en caisse", "Potted orange tree", "homes", tile("plants5", 2)),
  row("arbre_brique", "Arbre de rue", "Street tree", "crafts", tile("plants5", 1)),
  row("palmier", "Palmier en pot", "Potted palm", "quarters", { ...of("home6", "plants6", 0), fit: 0.95 }),
  row("arbre_blanc", "Arbre en bac blanc", "Tree in a white tub", "quarters7", of("home7", "plants7", 0)),
  // ---- statues and water
  row("totem", "Petit totem", "Small totem", "research", tile("thing1", 0)),
  row("pierres_levees", "Pierres levées", "Standing stones", "props", of("barrows", "tall", 0)),
  row("statue_livre", "Statue au livre", "Statue with a book", "research", tile("thing3", 0)),
  row("statue_savant", "Statue du savant", "Scholar statue", "research", tile("thing4", 0)),
  row("colonne", "Colonne de marbre", "Marble column", "research", tile("thing4", 1), { lit: ["glow"] }),
  row("fontaine_mur", "Fontaine au lion", "Lion fountain", "homes", tile("thing4", 1)),
  row("puits_pierre", "Puits couvert", "Covered well", "research", tile("well4", 0)),
  row("fontaine_fleurs", "Bassin fleuri", "Flowered basin", "quarters", of("home6", "plants6", 2)),
  row("fontaine_blanche", "Fontaine blanche", "White fountain", "quarters7", of("home7", "thing7", 3), { lit: ["glow7"], shine: BLUE }),
  // ---- things
  row("tambour", "Tambour", "Drum", "research", tile("thing1", 1)),
  row("mortier", "Mortier et bols", "Mortar and bowls", "homes", tile("thing1", 0)),
  row("buches", "Tas de bûches", "Log pile", "homes", tile("thing1", 1)),
  row("tonneaux", "Tonneaux", "Barrels", "homes", tile("thing2", 1)),
  row("wagonnet", "Wagonnet", "Mine cart", "crafts", tile("thing4", 1)),
  row("globe", "Globe terrestre", "Globe", "quarters", of("research5", "thing5", 0)),
  row("lunette", "Longue-vue", "Spyglass", "quarters", of("research5", "thing5", 1)),
  row("livres", "Caisse de livres", "Crate of books", "quarters", of("research5", "thing5", 2), { lit: ["lit6"], shine: PALE }),
  row("charrette", "Charrette de caisses", "Cart of crates", "quarters", of("store5", "thing5", 1)),
  row("panneaux", "Poteau indicateur", "Signpost", "quarters", of("craft6", "thing6", 2)),
  row("fusee", "Maquette de fusée", "Model rocket", "quarters7", of("research7", "thing7", 0)),
  row("drapeau", "Drapeau", "Flag", "quarters7", of("research7", "thing7", 1)),
  row("planete", "Planète à anneau", "Ringed planet", "quarters7", of("research7", "thing7", 3)),
  row("cones", "Cônes de chantier", "Road cones", "quarters7", of("store7", "thing7", 3)),
];

/** The colour of what shines on a decor, when it is not that of a warm lamp. */
export const DECOR_SHINE: Readonly<Record<string, readonly [number, number, number]>> = Object.fromEntries(DECOR.flatMap((d) => d.shine ? [[d.id, d.shine]] : []));

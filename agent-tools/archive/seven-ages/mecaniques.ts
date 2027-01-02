/**
 * La mécanique des quartiers : ce que chaque bloc apporte, à qui, ce qu'il demande et ce qu'il ouvre.
 * Source unique : generer.ts en tire les pages et ../regles/quartiers.json. Le moteur du jeu ne lit pas encore ce fichier.
 *
 *   atelier, récolte, ferme, stockage : le bonus vaut pour le quartier
 *   maisons                           : il vaut pour ceux qui y habitent, où qu'ils travaillent
 *   centre du savoir                  : il vaut pour toute la ville, une fois par sorte de bloc
 */
export type Classe = "cour" | "bonus" | "cle" | "deco" | "repos";
export interface Bonus { sur: string; n: number; pour?: string[] }
export interface Bloc { classe?: Classe; places?: number; bonus: Bonus[]; ouvre?: string; demande: string[]; nom?: string; avant?: string; vers?: string; prix?: string }

// bloc | classe (cour:places) | bonus (sur+n:branches) ou ce qu'une clé ouvre | demande | nouveau nom | ce qu'il était, s'il a changé | quartier d'arrivée
const LIGNES = `
craft/yard|cour:2
craft/worker|deco|||| place de repos
craft/school1|bonus|vitesse15:principale||Abri à outils|dessin libre (ancienne école)
craft/engraver|bonus|vitesse20:principale||Loge du compagnon|dessin libre (ancien préparateur)
craft/alchemist|bonus|production15:principale||Atelier d’essai|dessin libre (ancien alchimiste)
craft/hall4|cour:2||||1 place d’atelier
craft/works|cour:4
craft/canteen4|repos
craft/crane4|cle|le Grand entrepôt|||place de repos des ateliers|store
craft/mill4|bonus|vitesse30:bois+textile+vivres|||tous les ateliers, +50 %
craft/thing4|deco||||place de repos
craft/hall5|cour:2||||1 place d’atelier
craft/gate5|cle|branche2|||1 place d’atelier
craft/turntable|cour:4
craft/canteen5|repos
craft/crane5|cle|le Parc à fers et le Quai de chargement|||place de repos des ateliers|store
craft/thing5|deco||||place de repos
craft/draw5|bonus|production15:principale||Bureau des méthodes|dessin libre (ancien bureau de dessin)
craft/map5|cle|l’Atelier des machines et la Chaudronnerie||Bureau d’études|dessin libre (ancien cartographe)
craft/hall6|cour:2||||1 place d’atelier
craft/hangar6|cle|la Wagonnerie et l’Atelier des locomotives|||2 places d’atelier
craft/gate6|cle|branche2|||1 place d’atelier
craft/loop|cour:4
craft/silos6|cle|les Silos numérotés|||une machine des ateliers|store
craft/cool6|cle|la Chambre froide|||décor des ateliers|store
craft/power6|cle|la Lamperie, les Cristaux et les Batteries
craft/signal6|cle|le Quai de fret|||place de repos des ateliers|store
craft/canteen6|repos
craft/thing6|deco||||place de repos
harvest/yard|cour:2
harvest/worker|deco||||place de repos
home/racks|bonus|production15:plantes+chasse|||décor des maisons|harvest
harvest/school1|bonus|vitesse15:foret||Abri à outils|dessin libre de l’atelier (ancienne école)
farm/yard|cour:2
farm/worker|deco||||place de repos
farm/posy|deco||||dessin libre
farm/garden|repos
farm/sower|bonus|vitesse20:cultures||Remise du semeur|dessin libre
farm/stable|bonus|porteurs20
research/hives|bonus|production15:cultures+elevage|||place de repos du centre du savoir|farm
store/yard|cour:2
store/depot|cour:4
store/gate5|cour:2||||600 places de stock
store/flower|deco
store/bench|repos
store/well|repos
store/lamp|deco||||place de repos
home/pit|bonus|capacite20:Vivres|||décor des maisons|store
home/shed2|bonus|capacite20:Matériaux|||décor des maisons|store
store/relay||porteurs20
store/relay5||porteurs25
store/robot6||porteurs40
store/scale5|bonus|capacite20:Métaux+Pièces|||place de repos
store/sort5|cle|groupe2|||3 000 places pour tout objet
store/thing5|deco
store/gadget6|deco
home/hearth|cour:4
home/patch|bonus|nourriture10|||décor
home/shade|repos
home/thing1|deco
home/well|cour:4
home/garden2|bonus|nourriture10|||place de repos
home/orchard2|cour:2||||place de repos
home/porch2|repos
home/thing2|deco||||place de repos
home/plot|cour:4
home/orchard3|cour:2||||place de repos
home/thing3|deco
home/work3||travail10
home/turret3|bonus|marche10|||1 lit
home/gate3|cle|la Maison d’artisan
home/square|cour:4
home/garden4|cour:2||||place de repos
home/cafe4|repos|nourriture10
home/thing4|deco||||place de repos
home/terrace4|bonus|travail10|||2 lits
home/turret4|bonus|marche10|||1 lit
home/gate4|cle|la Grande maison
home/plaza|cour:4
home/garden5|cour:2||||place de repos
home/cafe5|repos
home/thing5|deco||||place de repos
home/cab5|bonus|marche15|||décor
home/lift5|bonus|travail10|||1 lit
home/winter5|bonus|nourriture10|||2 lits
home/gate5|cle|l’Immeuble d’angle
home/lagoon|cour:4
home/garden6|cour:2||||place de repos
home/bistro6|repos|nourriture10||| à coller à un métier
home/play6|repos
home/thing6|deco||||place de repos
home/tram6|bonus|marche20|||place de repos
home/cinema6|bonus|travail15|||place de repos
home/lift6|bonus|travail10|||2 lits
home/winter6|bonus|nourriture10|||3 lits
home/gate6|cle|la Tour à la piscine et les Tours jumelles
research/circle|cour:4
research/hides|repos
research/thing1|deco
research/stars|bonus|recherche5|||points de trajectoire
research/garden|cour:4
research/gallery2|cour:2||||liaison
research/tower|bonus|recolte5|||points de trajectoire
research/thing2|deco
research/garth|cour:4
research/gallery3|cour:2||||liaison
research/desks|repos|recherche5
research/herbs|bonus|nourriture5|||place de repos
research/thing3|deco
research/court|cour:4
research/gallery4|cour:2||||liaison
research/theatre|repos|travail5
research/scope|bonus|marche5|||points de trajectoire
research/glass|bonus|recolte5|||place de repos
research/thing4|deco
research/orrery|cour:4
research/read5|repos
research/basin5|bonus|atelier5|||couronnement d’une aile
research/palm5|bonus|nourriture5|||place de repos
research/gate5|cle|la Machine à calculer|||2 places pour chercher
research/thing5|deco||||points de trajectoire
mineral/yard|cour:2
mineral/miners|repos
harvest/sharp3|bonus|vitesse15
harvest/cart4|bonus|porteurs30
harvest/seed4|bonus|production15:foret+plantes
harvest/saw5|bonus|vitesse20:foret+pierre
harvest/power6|bonus|production20
harvest/drone7|bonus|vitesse25
mineral/winch3|bonus|production15
mineral/smith4|bonus|vitesse15
mineral/pump5|bonus|production20
mineral/track5|bonus|porteurs30
mineral/crusher6|bonus|production25
mineral/belt6|bonus|vitesse20
mineral/drill7|bonus|vitesse30
farm/well3|bonus|production15:cultures
farm/barn4|bonus|production15:elevage
farm/thresher5|bonus|vitesse25:cultures
farm/glass6|bonus|production20:cultures
farm/milk6|bonus|vitesse20:elevage
farm/robot7|bonus|production25
mineral/wagons|deco
harvest/shipyard|bonus|production15:chasse
farm/pen_fence|bonus|vitesse20:elevage
craft/waterwheel|bonus|vitesse20:bois+terre+metal
craft/greatforge|bonus|production15:principale
craft/powerplant|cle|le courant dans le quartier
craft/loop7|cour:4
craft/hall7|cour:2
craft/gate7|cle|branche2
craft/arms7|bonus|production20:principale
craft/solarfarm|bonus|vitesse20
craft/canteen7|repos
craft/thing7|deco
store/port|cle|les liaisons en bateau
store/caravanserai|cle|la visite des marchands
store/station|cle|les liaisons en train
store/viaduct|cle|les trains par-dessus la vallée
store/apron7|cour:2
store/robothub|bonus|porteurs50
store/airport|cle|les liaisons en avion
store/lounge7|repos
store/thing7|deco
home/kiosk|repos
home/postercolumn|deco
home/cafetables|repos
home/lawn7|cour:4
home/court7|cour:2
home/greens7|bonus|nourriture10
home/shuttle7|bonus|marche20
home/pool7|repos
home/thing7|deco
research/watchtower|cle|la carte autour de la ville
research/esplanade7|cour:4
research/garden7|cour:2
research/control7|cle|les morceaux de la fusée
research/radar7|bonus|recherche10
research/gym7|repos|travail5
research/thing7|deco
research/sky6|bonus|travail5|||points de trajectoire
research/gadget6|deco||||points de trajectoire
`;
export const BLOCS: Record<string, Bloc> = Object.fromEntries(LIGNES.trim().split("\n").map((l) => {
  const [id, classe = "", fx = "", dem = "", nom = "", avant = "", vers = ""] = l.split("|").map((x) => x.trim()), [c, p] = classe.split(":");
  const lit = c === "cle" ? [] : fx.split(" ").filter(Boolean).map((x) => { const [, sur, n, pour] = x.match(/^([a-z]+)(\d+)(?::(.*))?$/)!; return { sur, n: Number(n), ...(pour ? { pour: pour.split("+") } : {}) }; });
  return [id, { ...(c ? { classe: c as Classe } : {}), ...(p ? { places: Number(p) } : {}), bonus: lit, ...(c === "cle" ? { ouvre: fx } : {}), demande: dem.split("+").filter(Boolean), ...(nom ? { nom } : {}), ...(avant ? { avant } : {}), ...(vers ? { vers } : {}) }];
}));

/** Ce qu'un bloc continue de donner à côté de son nouveau rôle. */
export const GARDE: Record<string, string> = { "store/relay": "2 porteurs", "store/relay5": "3 porteurs", "store/robot6": "4 porteurs robots", "home/gate3": "2 lits", "home/gate4": "2 lits", "home/gate5": "2 lits", "home/gate6": "4 lits", "craft/power6": "distribue le courant", "craft/powerplant": "20 de courant", "craft/solarfarm": "6 de courant", "store/robothub": "8 porteurs robots", "store/station": "6 000 places", "store/port": "3 000 places", "store/airport": "6 000 places" };

/** Les branches : les métiers qui vont ensemble. Le nom d'un métier est celui du bâtiment dont il fait le travail. */
export const BRANCHES: Record<string, Record<string, [nom: string, metiers: string[]]>> = {
  craft: {
    bois: ["Bois", ["carpenter", "framer", "steamsaw", "crateworks", "sleeperyard"]],
    textile: ["Fibre et papier", ["ropewalk", "loom", "papermill", "bindery"]],
    terre: ["Pierre et verre", ["stonecutter", "kiln", "sandwasher", "glassworks"]],
    metal: ["Métal", ["smelter_iron", "smelter_copper", "forge", "steelworks", "steamfoundry", "railmill", "pipeworks"]],
    chimie: ["Chimie", ["grinder", "tarpit", "saltworks", "inkmaker", "refinery", "plasticworks", "fuelplant"]],
    vivres: ["Vivres", ["bakery", "stoneware", "steammill", "canworks", "cannery", "rationplant"]],
    machines: ["Machines", ["gearworks", "toolroom", "boilershop", "pulleyworks", "compassmaker", "wagonworks", "locoworks", "engineworks", "hullworks", "alloyfurnace"]],
    electricite: ["Électricité", ["wiremill", "magnetworks", "dynamoworks", "crystalgrower", "bulbworks", "batteryworks", "circuitfab"]],
  },
  harvest: {
    foret: ["Forêt", ["gatherer", "nursery_tree", "grove", "resintap", "pine_nursery"]],
    plantes: ["Plantes", ["fibrepicker", "rootpicker", "flaxpicker", "fiber_field", "root_field", "flax_field", "grainpicker"]],
    chasse: ["Chasse et pêche", ["hunter", "trapper", "fisher", "fishing_quay"]],
    pierre: ["Pierre", ["stonepicker"]],
  },
  farm: {
    cultures: ["Cultures", ["field", "reaper", "orchard"]],
    elevage: ["Élevage", ["pen_goat", "pen_sheep", "henhouse"]],
    cuisine: ["Cuisine", ["hearth", "smokehouse", "fish_smoker", "dairy"]],
  },
};
/** Les branches qui peuvent partager un quartier. */
export const VOISINES: Record<string, [string, string][]> = {
  craft: [["bois", "terre"], ["bois", "textile"], ["bois", "metal"], ["bois", "machines"], ["bois", "vivres"], ["terre", "metal"], ["terre", "chimie"], ["terre", "vivres"], ["metal", "machines"], ["metal", "electricite"], ["textile", "chimie"], ["chimie", "electricite"], ["machines", "electricite"], ["metal", "vivres"]],
  harvest: [["foret", "chasse"], ["plantes", "chasse"]],
  farm: [["cultures", "elevage"], ["elevage", "cuisine"], ["cultures", "cuisine"]],
};
/** Ce qu'un métier demande dans son quartier : un seul de la liste suffit. Sans effet là où le quartier n'en propose aucun. */
export const DEMANDE: Record<string, string[]> = {
  nursery_tree: ["gatherer"], grove: ["nursery_tree"], flax_field: ["flaxpicker"], fiber_field: ["fibrepicker"], root_field: ["rootpicker"], 
  smokehouse: ["hearth"], fish_smoker: ["hearth"], dairy: ["pen_goat"], fishing_quay: ["fisher"], pine_nursery: ["resintap"], henhouse: ["yard"], reaper: ["yard"], pen_sheep: ["pen_goat"],
  loom: ["ropewalk"], kiln: ["stonecutter"], tarpit: ["grinder"], forge: ["smelter_iron", "smelter_copper"],
  framer: ["carpenter"], bindery: ["papermill"], glassworks: ["sandwasher"], steelworks: ["forge"],
  steamfoundry: ["steamengine"], steamsaw: ["steamengine"], railmill: ["steamengine"], pipeworks: ["smelter_copper"], toolroom: ["map5"], boilershop: ["map5"], crateworks: ["carpenter", "steamsaw"], stoneware: ["canteen5"], beltarm: ["steamengine"],
  inkmaker: ["grinder"], sleeperyard: ["framer"], cannery: ["canworks"], steammill: ["steamengine"], wagonworks: ["hangar6"], locoworks: ["hangar6"], dynamoworks: ["wiremill"], crystalgrower: ["power6"], bulbworks: ["power6"], batteryworks: ["power6"],
  study2: ["study1"], study3: ["study2"], study4: ["study3"], study6: ["study5"], drawingoffice: ["gate5"], tapeworks: ["radiolab"], engineworks: ["alloyfurnace"], hullworks: ["alloyfurnace"], fuelplant: ["refinery"],
};
/** Les logements demandent la pièce de façade ou de coin de leur âge. */
export const DEMANDE_BLOC: Record<string, string[]> = { "home/work3": ["gate3"], "home/tall4": ["gate4"], "home/corner5": ["gate5"], "home/prow6": ["gate6"], "home/twin6": ["gate6"], "store/ware": ["crane4"], "store/iron5": ["crane5"], "store/load5": ["crane5"], "store/cold6": ["cool6"], "store/silo6": ["silos6"], "store/freight6": ["signal6"], "research/rocket_engines": ["control7"], "research/rocket_hull": ["rocket_engines"], "research/rocket_tanks": ["rocket_cabin"], "research/rocket_cabin": ["rocket_hull"] };

/** Le jeu n’a plus de Grand grenier (âge 2) : la Réserve prend aussi les toiles et les outils de son âge. */
/** Ce que chaque réserve range : les objets de son âge et d'un seul groupe. Le bloc de l'âge 1 range tout l'âge 1. */
export const RESERVES: Record<string, [groupe: string, objets: string]> = {
  "store/stock": ["Matériaux", "wood stone fiber flax rope thatch peg nail hide"],
  "store2/reserve": ["Matériaux", "plank sawdust cutstone gravel clay brick ash coal charcoal iron_ore iron_ingot resin tar seed_tree cloth wool leather pot lamp hinge iron_axe iron_pickaxe iron_sickle iron_shovel rake paintbrush"],
  "store/granary": ["Vivres", "fish cooked_fish smoked_fish smoked_meat grain milk egg bread"],
  "store/timber": ["Matériaux", "beam wheel"],
  "store/strong": ["Métaux", "copper_ore copper_ingot bronze_ingot"],
  "store/barn": ["Toiles et outils", "bronze_axe bronze_pickaxe bronze_sickle bronze_hammer"],
  "store/market": ["Toiles et outils", "paper steel_axe steel_pickaxe steel_sickle steel_hammer steel_shovel"],
  "store/salt": ["Vivres", "salt sand"],
  "store/ware": ["Métaux", "steel glass"],
  "store/dock5": ["Toiles et outils", "crate pulley compass"],
  "store/cellar5": ["Vivres", "cheese fruit"],
  "store/jar5": ["Vivres", "preserves"],
  "store/iron5": ["Métaux", "rail pipe"],
  "store/load5": ["Pièces", "gear piston machine_part boiler_part"],
  "store/rack6": ["Pièces", "wire magnet dynamo bulb ink drill chainsaw jackhammer brushcutter"],
  "store/cold6": ["Vivres", "can canned_food ration"],
  "store/vault6": ["Fragile", "crystal radio battery circuit"],
  "store/silo6": ["Liquides", "crude_oil fuel concrete"],
  "store/freight6": ["Métaux", "sleeper wagon locomotive"],
  "store/hangar7": ["Métaux", "hull engine alloy"],
  "store/sphere7": ["Liquides", "rocket_fuel fuel crude_oil plastic"],
  // la Ruche prend aussi ce que les réserves de l'âge 6 et les Sphères rangent déjà : rien ne perd sa place
  "store/hive7": ["Petits objets", "circuit ration plastic"],
};

/** Ce qu'un quartier de `blocs` blocs accepte. Les cours font la place, le reste se partage ce qui demeure. */
/** À la récolte, aux mines et à la ferme, plus de blocs bonus : c'est là qu'un vieux quartier s'améliore d'âge en âge. */
export const TERRE = ["harvest", "mineral", "farm"], PAR_BONUS = 8, PAR_BONUS_TERRE = 5, PLAFOND_TERRE = 100;
export const place = (blocs: number, type = "") => {
  const depart = Math.ceil(blocs * 0.2), cours = Math.max(1, Math.round(blocs / 8));
  return { blocs, depart, cours, utiles: depart + 2 * cours, bonus: Math.max(1, Math.floor(blocs / (TERRE.includes(type) ? PAR_BONUS_TERRE : PAR_BONUS))), deco: Math.ceil((depart + 2 * cours) / PAR_DECO) };
};
/** Un bloc de décor de l'âge du quartier pour tant de blocs utiles ; une place de repos pour tant de gens. */
export const PAR_DECO = 6, PAR_REPOS = 8;
/** Par niveau du quartier. */
export const LIMITES: Record<string, { branches: number[]; types: number[] }> = { craft: { branches: [2, 2, 2], types: [3, 5, 7] }, harvest: { branches: [2, 2, 2], types: [3, 4, 5] }, farm: { branches: [2, 2, 2], types: [3, 5, 7] }, store: { branches: [2, 2, 2], types: [3, 4, 5] } };
/** À partir de cet âge, un quartier de stockage ne range plus qu'un groupe. */
export const STOCK_SPECIAL = 4;
/** Le terrain autour d'un camp de récolte : combien de plantes il peut porter, par niveau. À régler en jouant. */
export const TERRAIN = [40, 80, 120];
/** Un gisement : combien de mineurs y tiennent (3 mines de 4 places). */
export const MINEURS_PAR_SITE = 12;
/** Une part des lits reste libre, pour que des gens arrivent. */
export const LITS_LIBRES = 0.1;

/** Ce qui ralentit un habitant. En %, sur le travail, la marche et ce qu'il mange. */
export const MALUS: [quoi: string, travail: number, marche: number, repas: number, note: string][] = [
  ["Sa maison a un âge de retard sur son métier", -10, 0, 5, "par âge de retard, 3 au plus"],
  ["Il manque du décor là où il habite", -10, 0, 0, "tout est absent ; la moitié compte pour moitié"],
  ["Il manque du décor là où il travaille", -5, 0, 0, "même calcul"],
  ["Il manque des places de repos chez lui", 0, -15, 10, "même calcul"],
  ["Il manque des places de repos à son travail", -5, -5, 0, "même calcul"],
];
export const PLAFOND = { bonus: 30, malus: -50, repas: -25 };

/** Une règle nouvelle par âge : ce que le joueur apprend, ce qu'il fait, ce qui s'allume. `plus_tard` : à dessiner ensemble. */
export const MECANIQUES: { age: number; nom: string; geste: string; regle: string; pourquoi: string; plus_tard?: boolean }[] = [
  { age: 1, nom: "Les postes et les cours", geste: "Donner un poste à un habitant, ajouter une cour quand le quartier est plein.", regle: "Une cour fait la place de 2 blocs utiles. Rien d’autre à surveiller.", pourquoi: "Passer de tes mains à un campement qui tourne seul." },
  { age: 2, nom: "Les branches", geste: "Choisir 2 métiers voisins pour chaque quartier, semer ce qu’on coupe.", regle: "2 branches voisines par quartier. Un bloc peut en demander un autre. Une réserve range un groupe d’objets.", pourquoi: "Le premier vrai choix : que met-on où ?" },
  { age: 3, nom: "Le confort", geste: "Ajouter décor et repos, loger les gens près de leur travail.", regle: "Les blocs bonus s’allument, même ceux déjà posés. Les manques ralentissent les habitants.", pourquoi: "Les vieux quartiers redeviennent intéressants, et les gens marchent moins." },
  { age: 4, nom: "Les plans de quartier", geste: "Enregistrer un quartier réussi, le recopier dans la seconde ville.", regle: "Un plan se remplit seul, bloc après bloc. Un entrepôt ne range plus qu’un groupe.", pourquoi: "La ville double : on dessine des quartiers, on ne pose plus chaque bloc." },
  { age: 5, nom: "La vapeur et les liaisons", geste: "Placer la machine à vapeur, relier les villes.", regle: "Une machine demande de la vapeur dans son quartier. Un porche ouvre la 2e branche. Les liaisons restent à dessiner.", pourquoi: "Les quartiers dépendent les uns des autres.", plus_tard: true },
  { age: 6, nom: "Le courant et le rail", geste: "Tirer une ligne, choisir ce que porte le train.", regle: "Le courant se partage entre quartiers. À dessiner avec les liaisons.", pourquoi: "On gère un réseau de villes, plus une seule.", plus_tard: true },
  { age: 7, nom: "Le grand chantier", geste: "Tourner toutes les villes vers la fusée.", regle: "La fusée se pose bloc par bloc sur le pas de tir. Chaque ville prend une pièce à sa charge : à dessiner.", pourquoi: "Une fin courte, un seul but : des quartiers neufs, tous tournés vers la fusée.", plus_tard: true },
];
/** Un choix par monument, à la fin de sa dernière étape : un bonus gardé toute la partie, l'autre est perdu. Valeurs à régler en jouant. */
export interface Choix { age: number; build: string; options: { id: string; nom: string; effet: string; sur: string; n: number }[] }
export const CHOIX: Choix[] = [
  { age: 1, build: "totem", options: [{ id: "accueil", nom: "Le clan accueillant", effet: "les habitants arrivent 25 % plus vite", sur: "arrivees", n: 25 }, { id: "cueillette", nom: "Les mains sûres", effet: "+10 % de production à la récolte, aux mines et à la ferme", sur: "production_terre", n: 10 }] },
  { age: 2, build: "hall", options: [{ id: "table", nom: "La grande table", effet: "−10 % de nourriture mangée", sur: "repas", n: -10 }, { id: "etabli", nom: "Le grand établi", effet: "+10 % de vitesse dans les ateliers", sur: "vitesse_ateliers", n: 10 }] },
  { age: 3, build: "belfry", options: [{ id: "matin", nom: "La cloche du matin", effet: "+5 % de travail pour tous", sur: "travail", n: 5 }, { id: "chemins", nom: "La cloche des chemins", effet: "+10 % de marche pour tous", sur: "marche", n: 10 }] },
  { age: 4, build: "observatory", options: [{ id: "etoiles", nom: "L’œil des savants", effet: "+15 % de recherche", sur: "recherche", n: 15 }, { id: "mesures", nom: "L’œil des bâtisseurs", effet: "−10 % de matériaux pour bâtir", sur: "prix_batir", n: -10 }] },
  { age: 5, build: "lighthouse", options: [{ id: "familles", nom: "Le feu des familles", effet: "+25 % d’habitants à chaque étape des monuments suivants", sur: "familles", n: 25 }, { id: "porteurs", nom: "Le feu des porteurs", effet: "+20 % d’objets par porteur", sur: "porteurs", n: 20 }] },
  { age: 6, build: "antenna", options: [{ id: "courant", nom: "Le réseau", effet: "+20 % de courant", sur: "courant", n: 20 }, { id: "calcul", nom: "Le grand calcul", effet: "+15 % de vitesse aux fioles de l’âge 7", sur: "fioles", n: 15 }] },
];
/** À partir de cet âge, un plan de quartier se remplit seul. Il ne prend jamais ce que le joueur ou le monument attend. */
export const PLANS = 4;
/** Blocs d'une même sorte posés en un geste, par âge. */
export const LOT = [1, 2, 3, 3, 3, 3, 3];
/** Le monument s'ouvre après cette part des recherches de l'âge et se bâtit pendant qu'on fait le reste. */
export const MONUMENT = 0.4;
/** Part des nouveaux habitants de l'âge que demande la première étape du monument, puis la dernière. */
export const FOULE: [number, number] = [0.12, 0.8];
/** Habitants qui arrivent d'un coup à la fin de chaque étape, par âge (s'ils ont un lit). */
export const VAGUES = [3, 6, 9, 20, 16, 40, 10];
/** Les arbres plantés repoussent plus vite, par âge. */
export const REPOUSSE = [1, 1, 1, 1, 1.5, 2, 2];

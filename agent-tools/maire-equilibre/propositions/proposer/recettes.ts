/**
 * The proposed recipes, prices of pieces and stages, each with its reason (French: it goes in the report). The present value
 * is read from the rule files when the list is made (proposer.ts); only what changes is written here, as [good, pieces].
 */
type L = Record<string, number>;
export interface Voulu { sorte: "atelier" | "main" | "cout" | "etape" | "piece" | "niveau" | "quete"; id: string; champ?: string; kind?: string; n?: number; /** The whole new list. */ liste?: L; /** Goods set to this number, 0 takes them out. */ met?: L; valeur?: unknown; raison: string }

const at = (id: string, liste: L, raison: string): Voulu => ({ sorte: "atelier", id, champ: "in", liste, raison });
const p = (id: string, kind: string, met: L, raison: string): Voulu => ({ sorte: "piece", id, kind, met, raison });
const sciure = (id: string, raison: string): Voulu => ({ sorte: "atelier", id, champ: "aux", valeur: { item: "sawdust", saves: "coal", n: 3 }, raison });

export const RECETTES: Voulu[] = [
  at("framer", { plank: 2, nail: 1, peg: 1 }, "Une charpente se monte aussi avec des piquets de bois : un clou de moins, un piquet de plus. Les poutres prennent 87 % des clous de l'âge 4."),
  at("sawdustmill", { wood: 1 }, "Le moulin réduit une bûche en sciure au lieu d'une planche : deux fois moins de bois, et les planches restent aux chantiers."),
  sciure("smelter_iron", "Trois sciures remplacent un charbon quand il y en a (comme au four à briques) : la sciure jetée sert enfin."),
  sciure("smelter_copper", "Même règle que le four à briques : la sciure en trop remplace du charbon."),
  sciure("glassworks", "Même règle que le four à briques : la sciure en trop remplace du charbon."),
  at("crateworks", { plank: 3, hinge: 1 }, "Une caisse a un couvercle : une charnière au lieu de deux clous, même poids de fer."),
  at("compassmaker", { bronze_ingot: 1, glass: 1 }, "Un boîtier de bronze : même cuivre, un peu de charbon de bois. Le bronze a enfin un usage."),
  at("pulleyworks", { wheel: 1, iron_ingot: 1 }, "Une poulie est une roue sur un axe de fer. Les roues servent, et les poutres sont soulagées."),
  at("dynamoworks", { wire: 6, magnet: 2, machine_part: 1 }, "Une pièce de machine contient déjà deux engrenages et un tuyau : la dynamo passe par l'atelier d'outillage."),
  at("engineworks", { alloy: 4, pipe: 1, piston: 1, machine_part: 2 }, "Une pompe à piston dans le moteur-fusée : un piston (qui contient un tuyau) au lieu d'un tuyau."),
  at("tapeworks", { radio: 1, tar: 1, battery: 1 }, "Un magnétophone marche sur batterie : les batteries ont enfin une recette avant l'âge 7."),
  at("rationplant", { canned_food: 1, preserves: 1, plastic: 1 }, "Une conserve en grès (qui contient les fruits) au lieu du fruit seul."),
];

export const PRIX: Voulu[] = [
  p("*", "hall4", { beam: 3, hinge: 2 }, "De grandes portes d'atelier : une poutre de moins, deux charnières."),
  p("*", "book4", { beam: 6, lamp: 2 }, "On relie les livres à la lampe : deux poutres de moins."),
  p("*", "paper4", { beam: 5, bucket: 2 }, "Des seaux pour la pâte à papier : une poutre de moins."),
  p("*", "wing", { nail: 2, hinge: 2 }, "Des volets : quatre clous de moins, deux charnières."),
  p("grow_research3", "desks", { lamp: 1 }, "Une lampe sur les pupitres."),
  p("grow_mine2", "winch3", { torch: 2 }, "Des torches au fond de la mine."),
  p("grow_craft5", "hall5", { beam: 3, crate: 1 }, "Une caisse d'outils par halle, une poutre de moins."),
  p("grow_craft6", "hall5", { beam: 3, crate: 1 }, "Une caisse d'outils par halle, une poutre de moins."),
  p("*", "arm5", { leather: 2 }, "Une courroie est en cuir."),
  p("grow_farm2", "orchard", { rope: 2, basket: 2 }, "On cueille dans des paniers."),
  p("grow_store5", "relay5", { rope: 2, basket: 2 }, "Les porteurs prennent des paniers."),
  p("grow_store5", "dock5", { nail: 4, crate: 3 }, "Un quai se fait avec des caisses."),
  p("grow_mine2", "pump5", { steel: 5, piston: 2 }, "Une pompe a des pistons."),
  p("grow_research5", "orrery", { steel: 6, compass: 3 }, "Le planétaire tourne sur des boussoles."),
  p("grow_craft6", "hall6", { steel: 3, machine_part: 1 }, "Une pièce de machine par halle, un acier de moins."),
  p("grow_craft6", "can6", { gear: 4, boiler_part: 1 }, "L'atelier marche à la vapeur : il a sa chaudière."),
  p("grow_craft6", "mill6", { gear: 6, boiler_part: 2 }, "Un moulin à vapeur a une chaudière."),
  p("grow_craft6", "cannery6", { gear: 4, boiler_part: 1 }, "La conserverie marche à la vapeur : elle a sa chaudière."),
  p("grow_craft6", "wire6", { gear: 6, pulley: 2 }, "Le fil passe sur des poulies."),
  p("grow_store5", "rack6", { steel: 7, pulley: 2 }, "Des poulies pour les rayons hauts."),
  p("grow_home6", "lift6", { gear: 1, pulley: 2 }, "Un ascenseur a des poulies."),
  p("grow_store5", "robot6", { gear: 4, machine_part: 1 }, "Le robot contient une pièce de machine."),
  p("grow_mine2", "crusher6", { steel: 5, piston: 2 }, "Le concasseur frappe avec des pistons."),
  // second pass: goods that lay in stock, one or two in a piece where they make sense
  p("*", "smelter", { torch: 1 }, "Un four s'allume à la torche."),
  p("*", "smelter3", { torch: 1 }, "Un four s'allume à la torche."),
  p("*", "alchemist", { pot: 2 }, "L'alchimiste range ses poudres dans des pots."),
  p("*", "alchemist3", { pot: 2 }, "L'alchimiste range ses poudres dans des pots."),
  p("*", "herbs", { pot: 2 }, "Les herbes poussent dans des pots."),
  p("*", "porch2", { thatch: 2 }, "Un porche a un toit de chaume."),
  p("*", "cone4", { bucket: 2, torch: 2 }, "Du sable au seau, des torches pour allumer."),
  p("*", "steel4", { torch: 2, bucket: 2 }, "Des seaux d'eau pour tremper l'acier."),
  p("*", "sand4", { bucket: 3, wheel: 1 }, "Une roue à godets lave le sable."),
  p("*", "scope", { wheel: 1 }, "La lunette tourne sur une roue."),
  p("*", "market", { basket: 2, wheel: 2 }, "Des paniers et des charrettes sur le marché."),
  p("*", "wing", { nail: 2, hinge: 4, lamp: 2 }, "Des volets, et des lampes pour lire."),
  p("grow_farm2", "dairy", { bucket: 2 }, "On trait dans des seaux."),
  p("*", "gate5", { pulley: 1 }, "Une porte lourde se lève à la poulie."),
  p("*", "study5", { lamp: 2 }, "On étudie à la lampe."),
  p("*", "draw5", { compass: 1 }, "On dessine au compas."),
  p("*", "map5", { compass: 1 }, "Une carte se dessine à la boussole."),
  p("*", "greatforge", { boiler_part: 2, blueprint: 1 }, "Le marteau-pilon marche à la vapeur, d'après un plan."),
  p("*", "engine5", { blueprint: 1 }, "Une machine se monte d'après un plan."),
  p("*", "saw5", { boiler_part: 1 }, "Une scie à vapeur a sa chaudière."),
  p("grow_store5", "caravanserai", { chart: 4, preserves: 6 }, "Les caravanes suivent des cartes et emportent des conserves."),
  p("grow_store5", "dock5", { chart: 2 }, "Le quai affiche ses cartes."),
  p("grow_craft6", "hall6", { sleeper: 1, crate: 1 }, "Un plancher de traverses, une caisse d'outils."),
  p("*", "powerplant", { sleeper: 6, blueprint: 1, boiler_part: 3, dynamo: 6 }, "Les turbines reposent sur des traverses."),
  p("*", "power6", { battery: 2 }, "Un poste électrique garde du courant en réserve."),
  p("*", "radio6", { dispatch: 2 }, "La radio lit les dépêches."),
  p("grow_store5", "rack6", { crate: 3, preserves: 2 }, "Un rayon se remplit de caisses."),
  p("*", "tape6", { battery: 2, dispatch: 2 }, "Le studio enregistre les dépêches, sur batterie."),
  p("*", "ring6", { battery: 2, sleeper: 2, preserves: 3 }, "Une maison en anneau a ses lampes de secours et son garde-manger."),
  p("grow_craft6", "cannery6", { crate: 2 }, "La conserverie emballe en caisses."),
  p("*", "ink6", { chart: 2 }, "L'atelier d'encre imprime les cartes."),
  p("grow_craft6", "wire6", { chart: 1, blueprint: 1 }, "Les lignes suivent une carte et un plan."),
  p("*", "crystal6", { boiler_part: 1, preserves: 2 }, "Les cristaux poussent au chaud, dans des bocaux."),
  p("*", "bulb6", { piston: 1 }, "Le vide se fait à la pompe."),
  p("*", "belt6", { dynamo: 1 }, "Un tapis roulant a son moteur."),
  p("*", "gate6", { pulley: 2, cheese: 2 }, "Une porte à poulies, et un buffet d'accueil."),
  p("*", "lab6", { battery: 2 }, "Le laboratoire a ses batteries."),
  p("*", "basin5", { bucket: 2 }, "On remplit le bassin au seau."),
];

const niveau = (age: number, met: L, raison: string): Voulu => ({ sorte: "niveau", id: String(age), met, raison });
/** The materials of the quarters of an age, buildings and pieces: how much lighter or heavier, and why. */
export const MATERIAUX: Record<number, [number, string]> = {
  2: [0.7, "L'âge 2 est le plus long : ses quartiers demandent 30 % de matériaux en moins."],
  4: [1.5, "L'âge 4 est le plus court : ses quartiers de pierre demandent moitié plus de matériaux."],
};

/** What a quarter pays to grow by one size, by age. */
export const NIVEAUX: Voulu[] = [
  niveau(2, { plank: 4, cutstone: 3 }, "L'âge 2 est le plus long : agrandir y coûte un tiers de moins."),
  niveau(4, { beam: 10, brick: 20, hinge: 4, lamp: 1 }, "Agrandir un quartier demande plus de travail à l'âge 4, le plus court, avec des charnières et une lampe."),
  niveau(5, { beam: 6, crate: 2 }, "Des caisses au lieu d'une partie des poutres."),
  niveau(6, { steel: 12, sleeper: 3, pulley: 1, battery: 1 }, "Des traverses, une poulie et une batterie au lieu d'une partie de l'acier."),
];

/** The great works, stage by stage: the price of the building and of its piece is their sum (written by proposer.ts). */
export const OEUVRES: { id: string; etapes: L[]; raison: string }[] = [
  { id: "hall", raison: "Le premier goudron et le premier fer arrivent à la toute fin de l'âge 2, et la halle les attendait : elle prend de la pierre taillée, du chaume, de la corde et du tissu, et moins de briques. Le fer et le goudron servent dès l'âge 3.",
    etapes: [{ cutstone: 60, plank: 30 }, { plank: 60, rope: 20, thatch: 15 }, { plank: 20, bark: 40, cloth: 20, brick: 10 }] },
  { id: "belfry", raison: "Une cloche se coule en bronze (même cuivre), se pend à des charnières, et on monte à la torche et à la lampe.",
    etapes: [{ cutstone: 80, brick: 100, torch: 10 }, { beam: 100, brick: 80, bronze_ingot: 20, hinge: 15 }, { copper_ingot: 20, scroll: 80, lamp: 10 }] },
  { id: "observatory", raison: "L'âge 4 était le plus court : l'observatoire devient un grand chantier, avec un dôme qui tourne sur des roues.",
    etapes: [{ cutstone: 120, brick: 100, beam: 50, wheel: 10 }, { steel: 150, glass: 135, beam: 50, hinge: 25 }, { glass: 125, book: 130, paper: 120, lamp: 10 }] },
  { id: "lighthouse", raison: "Le phare prend ce que l'âge 5 fabrique et n'utilisait pas : caisses, conserves, cartes, seaux et lampes.",
    etapes: [{ cutstone: 60, crate: 30, bucket: 15 }, { cutstone: 40, pulley: 40, crate: 30 }, { glass: 40, preserves: 60, book: 40 }, { compass: 25, chart: 50, cheese: 40 }, { brick: 80, steel: 40, gear: 40, lamp: 15 }, { iron_ingot: 40, machine_part: 20, boiler_part: 15 }] },
  { id: "antenna", raison: "Moins de radios, qui arrivent en dernier ; à la place, ce qui dormait en réserve : caisses, poulies, conserves, traverses et dynamos.",
    etapes: [{ steel: 40, wire: 32, crate: 60, pulley: 45, blueprint: 20 }, { steel: 40, wire: 48, battery: 30, dynamo: 30, piston: 15 }, { bulb: 75, radio: 20, crystal: 40, dispatch: 50, chart: 45 }, { brick: 40, sleeper: 60, canned_food: 110, preserves: 100, tape: 10 }] },
  { id: "launchpad", raison: "La dalle de la fusée est en béton pour moitié.",
    etapes: [{ cutstone: 30, concrete: 30, steel: 25 }, { steel: 25, alloy: 30 }, { wire: 50, circuit: 20 }, { alloy: 15, plastic: 40 }, { circuit: 12, chip: 10 }] },
];

/** Quests that ask for a number of pieces: what they ask for is made in a row, then lies in stock. */
export const QUETES: [string, number, string][] = [
  ["m_sleeper", 10, "20 traverses restaient en réserve : 10 suffisent pour apprendre."],
  ["m_can", 10, "Moins de boîtes d'avance."],
  ["m_tape", 6, "Moins de bandes d'avance avant l'antenne."],
];

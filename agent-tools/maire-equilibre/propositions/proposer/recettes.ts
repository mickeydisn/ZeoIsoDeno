/**
 * The proposed recipes, prices of pieces and stages, each with its reason (French: it goes in the report). The present value
 * is read from the rule files when the list is made (proposer.ts); only what changes is written here, as [good, pieces].
 */
type L = Record<string, number>;
export interface Voulu { sorte: "atelier" | "main" | "cout" | "etape" | "piece"; id: string; champ?: string; kind?: string; n?: number; /** The whole new list. */ liste?: L; /** Goods set to this number, 0 takes them out. */ met?: L; valeur?: unknown; raison: string }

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
  // the bell: bronze for half of its copper; the pad of the rocket: concrete for half of its stone
  { sorte: "etape", id: "belfry", n: 1, met: { copper_ingot: 0, bronze_ingot: 20 }, raison: "Une cloche se coule en bronze (même cuivre)." },
  { sorte: "cout", id: "belfry", met: { copper_ingot: 20, bronze_ingot: 20 }, raison: "Somme des étapes du beffroi." },
  p("grow_research3", "belfry", { copper_ingot: 20, bronze_ingot: 20 }, "Somme des étapes du beffroi."),
  { sorte: "etape", id: "launchpad", n: 0, met: { cutstone: 30, concrete: 30 }, raison: "La dalle de la fusée est en béton pour moitié." },
  { sorte: "cout", id: "launchpad", met: { cutstone: 30, concrete: 30 }, raison: "Somme des étapes du pas de tir." },
  p("grow_research7", "launchpad", { cutstone: 30, concrete: 30 }, "Somme des étapes du pas de tir."),
];

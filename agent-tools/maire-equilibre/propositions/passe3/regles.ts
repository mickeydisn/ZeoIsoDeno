/**
 * Third pass, researches, pieces, stages and recipes: what round 16 showed to hold the ages back. Pieces as played for the
 * researches (day/pace.ts), as written in the files for the rest; 0 takes a good out. Read by passe3.ts.
 */
type L = Record<string, number>;
export interface Etude { id: string; met: L; raison: string }
export interface Piece { id: string; kind: string; met: L; raison: string }

const PREMIER = "Elle attendait un objet que la ville venait à peine d'apprendre à faire, et la file des recherches s'arrêtait. Elle étudie maintenant un objet d'un âge d'avant, qui dort en réserve.";
const SUIE = "La suie manquait au début de l'âge 3 (14 min d'arrêt par ville).";
const DEPECHE = "Les premières dépêches manquaient 20 min par ville.";

export const RECHERCHES: Etude[] = [
  { id: "bas_fourneau", met: { soot: 2 }, raison: SUIE },
  { id: "outils_fer", met: { hinge: 0, peg: 3, soot: 5 }, raison: `27 min d'arrêt par ville à l'âge 3, faute de charnières. ${PREMIER}` },
  { id: "toits_goudron", met: { tar: 0, thatch: 3 }, raison: PREMIER },
  { id: "grand_scriptorium", met: { soot: 4 }, raison: SUIE },
  { id: "ecritoire", met: { soot: 9 }, raison: SUIE },
  { id: "beffroi", met: { copper_ingot: 0, hinge: 2 }, raison: PREMIER },
  { id: "caravane", met: { crate: 0, leather: 3 }, raison: PREMIER },
  { id: "guet", met: { compass: 0, lamp: 3 }, raison: PREMIER },
  { id: "phare", met: { compass: 4 }, raison: "Moins de boussoles d'avance." },
  { id: "courroies", met: { piston: 0, leather: 8 }, raison: PREMIER },
  { id: "chaudronnerie", met: { pipe: 0, hinge: 6 }, raison: PREMIER },
  { id: "vapeur", met: { boiler_part: 0, piston: 0, bucket: 3, tar: 4 }, raison: PREMIER },
  { id: "machines_outils", met: { boiler_part: 0, piston: 0, hinge: 5, torch: 5 }, raison: PREMIER },
  { id: "scierie_vapeur", met: { piston: 0, leather: 5 }, raison: PREMIER },
  { id: "grande_forge", met: { gear: 0, torch: 6 }, raison: PREMIER },
  { id: "engrenages", met: { gear: 5 }, raison: "Moins d'engrenages d'avance." },
  { id: "quartier_brique", met: { compass: 0, bucket: 3 }, raison: PREMIER },
  { id: "piece_calc5", met: { gear: 0, lamp: 3 }, raison: PREMIER },
  { id: "jardins_suspendus", met: { dispatch: 3 }, raison: DEPECHE },
  { id: "ferblanterie", met: { dispatch: 2 }, raison: DEPECHE },
  { id: "telegraphe", met: { dispatch: 3 }, raison: DEPECHE },
  { id: "eclairage", met: { dispatch: 3 }, raison: DEPECHE },
  { id: "dynamos", met: { magnet: 0, piston: 3 }, raison: PREMIER },
  { id: "electricite", met: { dynamo: 0, pulley: 5 }, raison: PREMIER },
  { id: "poteaux", met: { wire: 0, crate: 5 }, raison: PREMIER },
  { id: "radio", met: { crystal: 0, bulb: 0, compass: 3, leather: 5 }, raison: `La radio se trouvait à 92 min de l'âge 6, contre 28 avant. ${PREMIER}` },
  { id: "studio", met: { radio: 0, pulley: 5 }, raison: PREMIER },
  { id: "batteries", met: { dynamo: 0, leather: 5 }, raison: PREMIER },
  { id: "antenne", met: { radio: 0, piston: 3, crate: 5 }, raison: PREMIER },
];

export const PIECES: Piece[] = [
  { id: "grow_craft2", kind: "smelter", met: { torch: 0 }, raison: "La torche se fait à la main : elle retardait le premier four." },
  { id: "grow_craft3", kind: "smelter", met: { torch: 0 }, raison: "La torche se fait à la main : elle retardait le premier four." },
  { id: "grow_mine2", kind: "winch3", met: { torch: 0 }, raison: "La torche se fait à la main : elle retardait le treuil." },
  { id: "*", kind: "steel4", met: { torch: 0 }, raison: "La torche se fait à la main : elle retardait l'aciérie." },
  { id: "grow_store5", kind: "dock5", met: { crate: 0, chart: 0, nail: 8 }, raison: "Le quai attendait les premières caisses (26 min par ville) : il reprend son ancien prix." },
  { id: "grow_craft6", kind: "hall6", met: { machine_part: 0, crate: 0, steel: 4 }, raison: "La halle ouvre toutes les chaînes de l'âge 6 : elle reprend son ancien prix." },
  { id: "*", kind: "ink6", met: { chart: 0 }, raison: "Sans encre, pas de dépêche : l'atelier d'encre passe au plus vite." },
  { id: "grow_craft6", kind: "wire6", met: { chart: 0, blueprint: 0 }, raison: "Le fil ouvre la dynamo, donc la batterie : l'atelier passe plus vite." },
  { id: "*", kind: "tape6", met: { battery: 0 }, raison: "Le studio attendait la batterie, qui est déjà dans la bande elle-même." },
  { id: "*", kind: "ring6", met: { battery: 0 }, raison: "82 min d'attente par ville : la maison en anneau n'attend plus la batterie." },
];

/** The stages of the antenna that change. */
export const ANTENNE: [number, L][] = [[1, { battery: 24, dynamo: 20 }], [2, { radio: 15, crystal: 30 }], [3, { tape: 6 }]];
export const ANTENNE_RAISON = "Un peu moins de ce qui arrive en dernier (batteries, radios, cristaux, bandes).";

/** Sawdust in place of coal, as in the other furnaces. */
export const SCIURE = ["steelworks", "steamfoundry", "magnetworks"];

/** What a quarter pays to grow to an age. */
export const AGRANDIR: [number, L, string][] = [
  [6, { sleeper: 0, crate: 2 }, "Les traverses se font avec des dépêches, et les dépêches dans un quartier agrandi : un cercle que seules des villes déjà grandes évitaient."],
];

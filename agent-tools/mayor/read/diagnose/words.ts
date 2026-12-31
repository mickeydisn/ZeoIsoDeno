/**
 * The codes of the game and of the mayor in plain French, and where to look for each kind of cause.
 * Imported by read/diagnose.ts and its parts; prints nothing.
 */
const WHY: Record<string, string> = {
  enough_stock: "stock jugé suffisant",
  few_game: "trop peu de gibier",
  few_pines: "trop peu de pins",
  few_rocks: "trop peu de rochers",
  few_trees: "trop peu d'arbres",
  grove_full: "bosquet plein",
  input_empty: "il manque une entrée",
  no_beasts: "pas de couple de bêtes",
  no_picker: "personne pour ramasser",
  no_porter: "pas de porteur",
  no_power: "sans courant",
  no_relay: "pas de relais de porteurs",
  no_seed: "pas de graines",
  nothing_to_carry: "rien à porter",
  output_full: "sortie pleine",
  plants_regrow: "les plantes repoussent",
  reserve_full: "réserves pleines",
  reserve_not_linked: "aucune réserve reliée",
  store_kind_full: "réserve de ce bien pleine",
  table_bring: "apporte à table",
  personne: "personne",
};
const SAID: Record<string, string> = {
  barred: "interdit ici",
  carriers: "porteurs en retard",
  cut: "coupé de la ville",
  enough: "déjà assez",
  far: "trop loin",
  handful: "trop petite quantité",
  hands: "manque de bras",
  input: "entrée manquante",
  lacks: "matériaux du chantier manquants",
  "no answer": "aucune réponse possible",
  "no link": "pas de liaison",
  "no place": "sans place",
  "no room": "sans place",
  room: "réserves pleines",
  nobody_makes: "personne ne le fait",
  nothing: "rien à proposer",
  oneAfterTheOther: "un chantier à la fois",
  places: "pas assez de postes",
  poor: "trop pauvre, un souhait passe avant",
  power: "courant manquant",
  price: "trop cher pour l'âge",
  research: "recherche à faire",
  reserved: "matériaux réservés",
  seats: "postes déjà suffisants selon lui",
  site: "chantier déjà en cours",
  spent: "gisement épuisé",
  stuck: "bloqué",
  study: "recherche à faire",
  wait: "attend",
  waited: "a attendu",
};
export const whyWords = (code: string) => WHY[code] ?? `code « ${code} » sans traduction`;
export const codeOf = (dit: string) => dit.split(",")[0];
export const saidWords = (dit: string) => SAID[codeOf(dit)] ?? `code « ${codeOf(dit)} » sans traduction`;

export const KINDS = ["commencé trop tard", "atelier debout qui tourne mal", "extraction trop petite", "transport et réserves", "pas de terrain", "cause non dite"] as const;
export type Kind = typeof KINDS[number];
/** Under libs/engine/game/mayor. */
export const FILES: Record<Kind, string> = {
  "commencé trop tard": "know/forecast.ts, wish/goals.ts, lever/goals.ts",
  "atelier debout qui tourne mal": "act/crews.ts, act/jobs.ts, act/unstick.ts",
  "extraction trop petite": "lever/posts.ts, lever/camps.ts, know/keep.ts",
  "transport et réserves": "lever/carriers.ts, lever/stores.ts, know/hauls.ts",
  "pas de terrain": "place/quarters.ts, place/land.ts, lever/rearrange.ts",
  "cause non dite": "know/outlook.ts, know/aside.ts",
};

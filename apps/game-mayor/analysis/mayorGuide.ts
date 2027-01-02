/**
 * How the automatic mayor decides, in plain French. The lists come from its code (wishes, rules, causes, habits,
 * needs); this file only gives them words. tests/readGame_test.ts fails when the code gains a name without words,
 * or when the order of the steps in brain.ts changes.
 */
import { HABITS, loadHabits } from "../../../libs/engine/game/mayor/know/habits.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { RULES } from "../../../libs/engine/game/mayor/choose/rules.ts";
import { SAYS } from "../../../libs/engine/game/mayor/lever/means.ts";
import { WISHERS } from "../../../libs/engine/game/mayor/wish/list.ts";
import { KIND } from "../../../libs/server/play/mayorBook.ts";

/** The steps of one decision, in their order; `mark`: what calls it in brain.ts. */
export const STEPS: { mark: string; title: string; text: string }[] = [
  { mark: "this.found()", title: "Fonder", text: "La première fois seulement : il choisit où installer la ville." },
  { mark: "this.look()", title: "Regarder", text: "Il compte ce qu'il reste à fabriquer pour l'âge, prévoit les attentes et répartit les habitants entre les métiers." },
  { mark: "openChoices", title: "Bonus de monument", text: "Si un monument est fini, il prend le premier bonus proposé." },
  { mark: "upkeep.welcome()", title: "Accueillir", text: "Il ferme les lits quand la nourriture manque, les rouvre sinon." },
  { mark: "studies.research()", title: "Rechercher", text: "Il choisit la recherche en cours et lui porte ses fioles." },
  { mark: "upkeep.connect()", title: "Relier", text: "Ce qui est resté à l'écart reçoit un chemin." },
  { mark: "upkeep.restart()", title: "Reprendre un quartier", text: "Un quartier étouffé est démonté et reposé ailleurs." },
  { mark: "this.villages.tend()", title: "Commercer", text: "Il envoie des habitants aux villages et passe les commandes aux avant-postes." },
  { mark: "carrierWish", title: "Équiper les porteurs", text: "Il achète aux porteurs ce qui les fait aller plus vite." },
  { mark: "upkeep.pave()", title: "Paver", text: "Il améliore les chemins." },
  { mark: "arbiter.round(true)", title: "Choisir et ordonner", text: "Il pèse tous ses souhaits et donne les ordres qui ne demandent pas de marcher (au plus un tour toutes les 20 secondes)." },
  { mark: "unstick.tend()", title: "Se débloquer", text: "Si ce qu'il veut n'avance plus depuis 4 minutes : libérer, augmenter, chercher plus loin, puis changer de but." },
  { mark: "jobs(this)", title: "Travaux des mains", text: "Le premier travail possible dans la liste : ramasser, semer, aller au loin, miner, servir les chantiers, les ateliers, les quartiers." },
  { mark: "chores.hands()", title: "Sinon", text: "Il travaille de ses mains ou attend. Ce qui manque est écrit : c'est « ce qu'il lui manque »." },
];

/** The wishes, by the name of the function that gives them (wish/list.ts). */
export const WISH_WORDS: Record<string, [string, string]> = {
  quests: ["Les quêtes", "La quête en cours d'abord, les suivantes préparées à côté."],
  bridge: ["Le pont", "Passer l'eau quand les règles le permettent."],
  monuments: ["Le grand ouvrage", "Les étapes du monument de l'âge."],
  beds: ["Les lits", "Des maisons pour ceux qui arrivent ou n'ont pas de lit."],
  room: ["La place en réserve", "Avoir où poser ce qui est produit."],
  food: ["La nourriture", "Prévoir avant que quelqu'un ait faim."],
  bonuses: ["Les bonus", "Les blocs qui font tout le monde plus rapide."],
  late: ["Ce qui est en retard", "La matière qui fait attendre l'âge : il remonte la chaîne."],
  people: ["Plus d'habitants", "Quand plus personne n'est libre."],
  carriers: ["Les porteurs", "Des relais à portée des ateliers."],
  power: ["L'énergie", "Vapeur et courant pour les machines arrêtées."],
  comfort: ["Le confort", "Décor et bancs des quartiers."],
  trains: ["Les trains", "Relier une mine lointaine aux ateliers."],
  transport: ["Les trajets", "Raccourcis et chemins plus courts."],
  studies: ["Le savoir", "Des places d'étude en plus."],
  feast: ["La fête", "La fête du village."],
  light: ["La lumière", "Éclairer les quartiers."],
  nurseries: ["Les pépinières", "Replanter ce qu'on coupe."],
  square: ["La place du village", "Une petite place autour du camp."],
};

export const RULE_WORDS: Record<string, string> = {
  lastRopes: "Les dernières cordes sont gardées pour les champs et les camps quand la fibre ne repousse plus.",
  handful: "Tant qu'il porte lui-même, il ne passe que quelques commandes à la fois.",
  oneAfterTheOther: "Pas deux fois la même pièce commandée avant que la première soit sortie, sauf si elle retient l'âge.",
};

export const LEVERS: Record<string, string> = {
  bonuses: "Outils, charrettes et blocs bonus",
  camps: "Un camp dans un champ riche plus loin",
  carriers: "Relais de porteurs et charretiers",
  food: "Une source de nourriture de plus",
  forNeed: "Le moyen de chaque besoin",
  goals: "Les quêtes et le grand ouvrage",
  homes: "Les maisons",
  lever: "La forme commune des moyens",
  means: "Pour toute matière qui manque : la première réponse possible",
  needs: "Une réponse à chaque besoin des habitants",
  nurseries: "Pépinières et champs",
  posts: "Un poste de plus d'un métier",
  power: "Génératrices et lignes électriques",
  rearrange: "Démonter ou déplacer ce qui ne sert plus",
  shortcuts: "Raccourcis entre les quartiers",
  stores: "Réserves et halles",
  trains: "Lignes de train",
  villages: "Les avant-postes : commercer quand cela coûte moins que de produire en ville",
  ways: "Les moyens pour chaque cause d'un manque",
};

export const INFO = [
  { title: "Ce qu'il regarde", text: "La partie elle-même (bâtiments, habitants, réserves, chemins) et le terrain autour de la ville. Rien de caché : il ne fait que les actions qu'un joueur pourrait faire." },
  { title: "Ce qu'il prévoit", text: "Tout ce que l'âge demande encore (recherches, quêtes, monument), au rythme d'aujourd'hui : quand la ville l'aura, et ce qui la retient." },
  { title: "Ce qu'il mesure", text: "Toutes les 20 minutes de jeu, ce qui a fait perdre le plus de temps aux habitants : attente d'une matière, d'un porteur, longue marche, faim." },
  { title: "Ce dont il se souvient", text: "Ce qu'il a fait, ce qui n'a pas trouvé de place, ce pour quoi il met de côté, et si ses actes ont aidé. Gardé avec ses propres parties, pas avec les vôtres : à l'observation d'une partie de joueur, il repart de zéro." },
  { title: "Deux maires", text: "Ce panneau parle du maire automatique (le « robot », libs/engine/game/mayor). Le maire du joueur dans le jeu (arrêté, sur ordre ou automatique, libs/engine/game/cityMayor) est un autre code, plus simple : il trace des rues et pose des quartiers. Le robot a été réglé jusqu'à l'âge 6 : à l'âge 7, ses choix sont à prendre avec prudence." },
];

loadHabits(await playRules());

export const guide = () => ({
  info: INFO,
  steps: STEPS.map(({ title, text }) => ({ title, text })),
  wishes: WISHERS.map((w) => ({ id: w.name, title: WISH_WORDS[w.name]?.[0] ?? w.name, text: WISH_WORDS[w.name]?.[1] ?? "" })),
  needs: Object.entries(KIND).map(([id, text]) => ({ id, text })),
  levers: Object.entries(LEVERS).map(([id, text]) => ({ id, text })),
  rules: Object.keys(RULES).map((id) => ({ id, text: RULE_WORDS[id] ?? id })),
  causes: Object.entries(SAYS).map(([id, text]) => ({ id, text })),
  habits: Object.entries(HABITS).flatMap(([floor, list]) => Object.entries(list).map(([k, v]) => ({ name: `${floor}.${k}`, value: Array.isArray(v) ? v.join(", ") : String(v) }))),
});
export type Guide = ReturnType<typeof guide>;

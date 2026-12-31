/** The council of mayors: how the agents work together to make the mayor better. */
import { h } from "../../../libs/web/dom.ts";
import { card, quiet, table, title } from "./ui.ts";

export interface Council {
  skill: string;
  cities: Record<string, Record<string, { orders: number; numbers: Record<string, number> }>>;
}

const ROLES: [string, string][] = [
  ["Le chef", "Un seul. Il décide et vérifie, il ne joue pas."],
  ["Le joueur", "Un agent Sonnet fait tourner 3 parties sur 3 terrains, avec une barrière tous les 5 jours de jeu."],
  ["Le conseil", "Une dizaine d'agents Haiku, chacun un habitant avec un métier, lit le rapport, la carte et des vues de la rue."],
  ["Les codeurs", "Des agents Sonnet changent le maire (un souhait ou un moyen, jamais une exception)."],
];
const STEPS = [
  "Jouer jusqu'à la barrière : le script écrit rapport.md (ce que dit chaque habitant), carte.png et bilan.json.",
  "Le conseil lit et dit ce qui ne va pas : marches trop longues, ville laide ou éparpillée, attentes.",
  "Le chef choisit un changement, ou un lot. Les codeurs le font (vérification et tests nommés seulement).",
  "Une seule partie commune : le maire revient 3 jours en arrière et rejoue les mêmes jours.",
  "On compare les deux parties dans un tableau avant et après ; la meilleure continue.",
];
const SCRIPTS: [string, string, string][] = [
  ["Jouer jusqu'à la barrière", "deno run -A agent-tools/maire-equilibre/council.ts <dossier>", "long ; bouton : Tests"],
  ["Comparer à un autre essai", "... council.ts <dossier> --against=<autre dossier>", "en ligne de commande"],
  ["Essayer un réglage", "... council.ts <dossier> --set=wish.links=8", "en ligne de commande"],
  ["13 villes gardées", "deno run -A --no-check agent-tools/maire-equilibre/moments.ts", "1 minute ; bouton : Tests"],
  ["Vues de la rue", "agent-tools/browser-trials/councilViews.ts", "en ligne de commande"],
];

export function conseilPage(c: Council): Node[] {
  const flow = h("div", { class: "flow" });
  ROLES.forEach(([name, text], i) => flow.append(...i ? [h("span", { class: "arrow" }, "→")] : [], h("div", { class: "card" }, h("b", null, name), text)));
  const minutes = Object.keys(c.cities)[0], cities = minutes ? Object.entries(c.cities[minutes]) : [];
  const keys = cities.length ? Object.keys(cities[0][1].numbers) : [];
  return [
    h("h1", null, "Le conseil des maires"),
    quiet("Ce n'est pas un programme qui tourne tout seul : c'est une façon de travailler entre agents, décrite par la fiche town-council. Elle ne concerne que le maire automatique."),
    title("Qui fait quoi"), flow,
    title("La boucle"), h("ol", { class: "steps" }, ...STEPS.map((s) => h("li", null, s))),
    h("div", { class: "cards" }, card("3", "parties, sur 3 terrains"), card("5 jours", "entre deux barrières"), card("3 jours", "rejoués après un changement"), card("3 tirages", "au moins, avant de croire un gain")),
    title("Les scripts"), table(["Pour", "Commande", "Où"], SCRIPTS.map(([a, b, d]) => [a, h("code", null, b), d])),
    title("Les 13 villes gardées"),
    ...cities.length ? [quiet(`Chiffres enregistrés après ${minutes} minutes de jeu. Le bouton « 13 villes gardées » (onglet Tests) rejoue et dit ce qui a changé.`), table(["Ville", ...keys, "ordres"], cities.map(([name, v]) => [name, ...keys.map((k) => v.numbers[k]), v.orders]))] : [quiet("Aucun chiffre enregistré.")],
    title("La fiche complète (en anglais)"), h("details", null, h("summary", null, "agent-tools/skills/town-council.md"), h("pre", null, c.skill)),
  ];
}

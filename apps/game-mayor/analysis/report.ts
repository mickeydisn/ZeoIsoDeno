/** The report of a game, in Markdown, for a person or an agent. Pure. */
import type { GameView, Observation, RunInfo } from "./types.ts";

export const SKILL = "agent-tools/skills/read-game-report.md";
const CLI = "deno run -A --no-lock --no-check apps/game-mayor/tools/report.ts";

const pct = (n: number) => `${Math.round(n * 100)} %`;
const min = (n: number) => `${Math.round(n)} min`;

function mayorPart(o: Observation | null): string[] {
  if (!o) return ["## Le maire", "", "Pas d'observation pour cette partie. Lancer « Observer le maire » ou la commande du rapport avec --observe."];
  const out = [
    "## Le maire (observé sur une copie)", "",
    `Observation du ${o.at} sur la copie (${o.result}). Il repart sans mémoire.`,
    `- Réflexion lente (secondes réelles par sujet) : ${o.thinking?.map((x) => `${x.who} ${x.seconds} s`).join(", ") || "non"}`,
    `- Ce qui lui manque : ${o.lack || "rien"}`,
    `- Souhaits écartés : ${o.unsure.join(" ; ") || "rien noté"}`,
    `- Besoins relevés : ${o.needs.join(" ; ") || "aucun (la revue se fait toutes les 20 minutes de jeu)"}`,
  ];
  if (o.outlook) {
    out.push(`- L'âge prendra encore ${min(o.outlook.minutes)} à ce rythme (${min(o.outlook.best)} dans le meilleur cas).`, `- La chaîne la plus lente : ${o.outlook.path.join(" < ") || "aucune"}`, "", "| Matière | manque | en main | attente | cause |", "|---|---|---|---|---|");
    for (const l of o.outlook.links.slice(0, 10)) out.push(`| ${l.item} | ${l.need} | ${l.have} | ${min(l.minutes)} | ${l.cause}${l.by ? ` (${l.by})` : ""} |`);
  }
  out.push("", "### Ce qu'il veut (part du temps de la ville)", "", ...o.wishes.slice(0, 15).map((w) => `- ${(w.worth * 100).toFixed(1)} % ${w.why}${w.item ? ` [${w.item}]` : ""}`));
  out.push("", "### Ses derniers choix", "", ...o.choices.slice(-20).map((c) => `- ${c.done ? "fait" : "PAS FAIT"} : ${c.why} -> ${c.what}${c.because ? ` (${c.because})` : ""}${c.lack ? ` (manque : ${c.lack})` : ""}${c.over?.length ? ` ; juste derrière : ${c.over.map((x) => x.why).join(", ")}` : ""}`));
  out.push("", "### Ordres donnés", "", ...o.orders.slice(-30).map((x) => `- ${x.t} s : ${x.text}`));
  return out;
}

export function buildReport(game: GameView, mayor: Observation | null, runs: RunInfo[], now = new Date()): string {
  const p = game.people;
  const errors = [
    ...game.problems.filter((x) => x.severity === "erreur").map((x) => `- ${x.text} (${x.count})`),
    ...(mayor?.refusals ?? []).map((x) => `- Ordre refusé par le jeu : ${x.text} (${x.n} fois)`),
    ...runs.filter((r) => r.status === "erreur").map((r) => `- Test en erreur : ${r.title} (${r.command})`),
    ...game.repairs.map((x) => `- Sauvegarde réparée à la lecture : ${x}`),
  ];
  return [
    `> Pour lire ce rapport : suivre ${SKILL}.`,
    "", `# Rapport de partie : ${game.name}`, "",
    `Fait le ${now.toISOString().slice(0, 16).replace("T", " ")} depuis iso-saves/iso2/${game.file}.`, "",
    "## La partie", "",
    `- Âge ${game.age}, jour ${game.day} (${game.minutes} minutes de jeu), difficulté ${game.difficulty}, terrain ${game.land}.`,
    `- Habitants ${p.total} : ${p.working} au travail, ${p.jobless} sans métier, ${p.hungry} affamés, ${p.homeless} sans lit.`,
    `- Besoins satisfaits : nourriture ${pct(game.needs.food)}, sommeil ${pct(game.needs.sleep)}, chaleur ${pct(game.needs.warmth)}.`,
    `- ${game.buildings} bâtiments, ${game.researches} recherches, ${game.goalsDone} quêtes faites.`,
    `- Réserves : ${game.stocks.slice(0, 25).map((x) => `${x.name} ${x.n}`).join(", ") || "vides"}.`,
    "", "## Erreurs", "", ...errors.length ? errors : ["Aucune erreur."],
    "", "## Alertes", "", ...game.problems.filter((x) => x.severity === "alerte").map((x) => `- ${x.text} (${x.count})`),
    "", "## Journal (extrait)", "",
    ...game.journal.filter((e) => e.kind === "age" || e.kind === "construction").slice(0, 30).map((e) => `- jour ${e.day} : ${e.text}`),
    "", ...mayorPart(mayor),
    "", "## Tests lancés", "",
    ...runs.length ? runs.flatMap((r) => [`### ${r.title} : ${r.status} (${r.started.slice(0, 16).replace("T", " ")}, ${r.seconds} s)`, "", `\`${r.command.replace(/ --out=\S+/, "")}\``, "", "```", ...r.tail.slice(-20), "```", ""]) : ["Aucun test lancé."],
    "", "## Refaire", "", "Depuis la racine du dépôt (les commandes ne modifient jamais iso-saves/) :", "",
    "```", `${CLI} ${game.file} --observe`, ...[...new Set(runs.map((r) => r.command.replace(/ --out=\S+/, "")))],
    "deno run -A --no-check agent-tools/maire-equilibre/moments.ts", "deno task rules:analyze", "```", "",
  ].join("\n");
}

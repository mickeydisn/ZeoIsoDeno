/** One button makes the report of the game chosen; another copies it. */
import { h } from "../../../libs/web/dom.ts";
import { button } from "../../../libs/web/ui/controls.ts";
import { quiet } from "./ui.ts";

export function rapportPage(gameName: string, report: { path: string; text: string } | null, make: () => void): Node[] {
  const out: Node[] = [
    h("h1", null, "Rapport"),
    quiet("Le rapport rassemble la partie, ses erreurs, un extrait du journal, le raisonnement du maire (après « Observer le maire »), les tests lancés et les commandes pour les refaire. Donnez-le à un agent : sa première ligne lui dit quelle fiche suivre."),
    h("div", { class: "row" }, button(`Faire le rapport de « ${gameName || "aucune partie"} »`, make, { class: "primary", disabled: !gameName })),
  ];
  if (!report) return out;
  const copy = button("Copier", async () => {
    await navigator.clipboard.writeText(report.text);
    copy.textContent = "Copié";
  });
  out.push(h("div", { class: "row" }, copy, h("span", { class: "quiet" }, `Enregistré : ${report.path}`)), h("pre", null, report.text));
  return out;
}

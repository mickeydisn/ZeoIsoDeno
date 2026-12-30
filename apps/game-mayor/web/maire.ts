/** How the mayor decides (from the lists of its code), and what it knows and wants of the game chosen. */
import { h } from "../../../libs/web/dom.ts";
import { button } from "../../../libs/web/ui/controls.ts";
import type { Guide } from "../analysis/mayorGuide.ts";
import type { Observation } from "../analysis/types.ts";
import { card, quiet, table, title } from "./ui.ts";

const fold = (name: string, ...body: Node[]) => h("details", null, h("summary", null, name), ...body);
const pct = (n: number) => `${(n * 100).toFixed(1)} %`;

function now(o: Observation): Node[] {
  const most = Math.max(0.01, ...o.wishes.map((w) => w.worth));
  const out: Node[] = [
    quiet(`Observé le ${o.at} sur une copie, ${o.result}.`),
    h("div", { class: "cards" },
      card(o.lack || "rien", "ce qui lui manque en premier"),
      ...o.outlook ? [card(`${Math.round(o.outlook.minutes)} min`, "pour finir l'âge à ce rythme", `au mieux ${Math.round(o.outlook.best)} min`)] : [],
      card(o.orders.length, "ordres donnés"),
      card(o.refusals.reduce((n, r) => n + r.n, 0), "ordres refusés"),
    ),
  ];
  if (o.thinking?.length) out.push(h("p", { class: "alerte" }, `Réflexion lente : ${o.thinking.map((x) => `« ${x.who} » ${x.seconds} s`).join(", ")}. Pendant ce temps le maire est figé.`));
  if (o.unsure.length) out.push(h("p", { class: "erreur" }, `Ne sait pas quoi faire : ${o.unsure.join(" ; ")}`));
  if (o.refusals.length) out.push(title("Erreurs : ordres refusés par le jeu"), table(["Refus", "Fois"], o.refusals.map((r) => [h("span", { class: "erreur" }, r.text), r.n])));
  out.push(title("Ce qu'il veut, du plus important au moins important"), h("p", { class: "quiet" }, "Chaque souhait vaut une part du temps de toute la ville. Le plus fort passe d'abord, moins ce qu'il coûte."),
    h("div", { class: "bars" }, ...o.wishes.slice(0, 18).map((w) => h("div", null, h("span", null, `${w.why}${w.item && !w.why.includes(w.item) ? ` (${w.item})` : ""}`), h("span", null, h("i", { style: { width: `${100 * w.worth / most}%` } })), h("span", null, pct(w.worth))))));
  out.push(title("Pourquoi il agit, ou pas"), o.choices.length ? table(["Fait ?", "Pour quoi", "Action", "Juste derrière"], o.choices.slice(-25).reverse().map((c) => [
    h("span", { class: c.done ? "ok" : "erreur" }, c.done ? "oui" : `non : ${c.lack ?? "?"}`), c.why, c.what, c.over?.map((x) => x.why).join(", ") ?? "",
  ])) : quiet("Aucun choix pendant l'observation : il porte, construit ou attend."));
  if (o.outlook?.links.length) out.push(title("Ce qui retient l'âge"), o.outlook.path.length ? h("p", null, `Chaîne la plus lente : ${o.outlook.path.join(" ← ")}`) : quiet(""), table(["Matière", "Manque", "En main", "Attente (min)", "Cause"], o.outlook.links.slice(0, 12).map((l) => [l.item, l.need, l.have, Math.round(l.minutes), `${l.cause}${l.by ? ` (${l.by})` : ""}`])));
  out.push(title("Ce qui a changé sur la copie"), table(["", "Avant", "Après"], Object.keys(o.after).map((k) => [k, o.before[k], o.after[k]])));
  out.push(fold(`Journal des ordres (${o.orders.length})`, table(["Seconde", "Ordre"], o.orders.map((x) => [x.t, x.text]))));
  return out;
}

export function mairePage(guide: Guide, observed: Observation | null, gameName: string, busy: string, observe: () => void): Node[] {
  const out: Node[] = [h("h1", null, "Le maire"), h("div", { class: "cards" }, ...guide.info.map((i) => h("div", { class: "card" }, h("b", null, i.title), i.text)))];
  out.push(title(`Ce qu'il sait et veut sur la partie « ${gameName || "aucune"} »`));
  if (gameName) out.push(h("div", { class: "row" }, button(busy ? `${busy}…` : observed ? "Observer à nouveau" : "Observer le maire sur cette partie", observe, { class: "primary", disabled: !!busy }), h("span", { class: "quiet" }, "de quelques secondes à 3 minutes, rien n'est écrit dans la partie")));
  out.push(...observed ? now(observed) : [quiet(gameName ? "Pas encore observé." : "Choisir une partie en haut.")]);
  out.push(title("Comment il décide, dans l'ordre"), h("ol", { class: "steps" }, ...guide.steps.map((s) => h("li", null, h("strong", null, s.title), ` : ${s.text}`))));
  out.push(title("Les listes du code"),
    fold(`Les souhaits qu'il pèse (${guide.wishes.length})`, table(["Souhait", "Ce que c'est"], guide.wishes.map((w) => [w.title, w.text]))),
    fold(`Les besoins qu'il mesure chez les habitants (${guide.needs.length})`, table(["Besoin"], guide.needs.map((n) => [n.text]))),
    fold(`Ses moyens d'agir (${guide.levers.length})`, table(["Moyen"], guide.levers.map((l) => [l.text]))),
    fold(`Ce qu'il s'interdit (${guide.rules.length})`, table(["Règle"], guide.rules.map((r) => [r.text]))),
    fold(`Pourquoi une matière ne vient pas (${guide.causes.length})`, table(["Cause"], guide.causes.map((c) => [c.text]))),
    fold(`Ses réglages (${guide.habits.length}), essayables avec --set=nom=valeur`, table(["Nom", "Valeur"], guide.habits.map((x) => [x.name, x.value]))),
  );
  return out;
}

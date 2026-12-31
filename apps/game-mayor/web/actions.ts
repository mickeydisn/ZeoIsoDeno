/** What the player and the mayor did: how many along time by kind, the list, and the production around one action. */
import { around, deedsOf, itemsOf } from "../../../libs/engine/game/history/read.ts";
import type { Deed } from "../../../libs/engine/game/history/types.ts";
import { h } from "../../../libs/web/dom.ts";
import { barChart, legend, lineChart, SERIES } from "../../../libs/web/chart/chart.ts";
import { choice, type Ctx } from "./histoire.ts";
import { rateSeries } from "./ressources.ts";

/** kind of the report: its title, what its numbers count, the actions in it */
const KINDS: [string, string, string, string[]][] = [
  ["place", "Posés", "bâtiments", ["place", "upgrade", "reconvert"]],
  ["grow", "Agrandis", "unités et niveaux", ["growOrder", "levelUp"]],
  ["remove", "Retirés", "éléments", ["dismantle", "growRemove", "unpath"]],
  ["road", "Routes et terrain", "cases ou tracés", ["path", "road", "repave", "openRoute", "tradeRoute", "setDeal", "growOutpost", "tradeLine", "canal", "ground", "mono"]],
  ["set", "Réglages", "changements", ["configure", "stock", "equip"]],
  ["research", "Recherches et choix", "recherches", ["research", "unlock", "chooseBonus"]],
  ["order", "Commandes et envois", "pièces ou envois", ["craft", "sendPeople", "order", "mayor"]],
  ["other", "Autres", "actions", []],
];
const WORDS: Record<string, string> = {
  place: "Posé", upgrade: "Amélioré", reconvert: "Reconverti", growOrder: "Agrandissement commandé", levelUp: "Niveau monté", dismantle: "Démoli",
  growRemove: "Partie retirée", unpath: "Chemin retiré", path: "Chemin tracé", road: "Route tracée", repave: "Chemin repavé", openRoute: "Route vers un voisin",
  tradeRoute: "Route de commerce", setDeal: "Échange réglé", growOutpost: "Avant-poste agrandi", tradeLine: "Ligne de commerce", canal: "Canal", ground: "Terrain modifié", mono: "Monorail", configure: "Réglage", stock: "Stock réglé", equip: "Équipement",
  research: "Recherche", unlock: "Recherche", chooseBonus: "Bonus choisi", craft: "Fabrication", sendPeople: "Habitants envoyés", order: "Commande", mayor: "Consigne au maire",
};
const PAVING: Record<string, string> = { earth: "terre", planks: "planches", flagstone: "dalles", cobble: "pavés" };
const WHO = ["joueur", "maire"];
const kindOf = (d: Deed) => KINDS.find((k) => k[3].includes(d[2]))?.[0] ?? "other";

export function deedText(c: Ctx, [, , type, what, n]: Deed): string {
  const subject = what.split(" ")[0].split(">").map((id) => PAVING[id] ?? c.name(id)).join(" → ");
  return `${WORDS[type] ?? type}${subject && subject !== "undefined" ? ` : ${subject}` : ""}${n > 1 ? ` ×${n}` : ""}`;
}

export function activity(c: Ctx): Node[] {
  const [from, to] = c.domain, bins = Math.max(16, Math.min(48, Math.floor(innerWidth / 24))), deeds = deedsOf(c.h);
  const actors = WHO.map((name, i) => ({ name, color: SERIES[i] }));
  const rows = KINDS.flatMap(([id, title, unit]) => {
    const values = actors.map((a) => ({ ...a, values: new Array<number>(bins).fill(0) }));
    let total = 0;
    for (const d of deeds) {
      if (kindOf(d) !== id) continue;
      values[d[1]].values[Math.min(bins - 1, Math.floor((d[0] - from) / (to - from || 1) * bins))] += d[4];
      total += d[4];
    }
    return total ? [h("h3", null, title, h("small", { class: "quiet" }, ` ${total} ${unit}`)), barChart({ domain: c.domain, series: values, xLabel: c.at, marks: c.marks, group: c.group })] : [];
  });
  return rows.length ? [legend(actors), ...rows] : [h("p", { class: "quiet" }, "Aucune action gardée.")];
}

function comparison(c: Ctx): Node[] {
  const deed = deedsOf(c.h)[choice.deed];
  if (!deed || !choice.item) return [h("p", { class: "quiet" }, "Choisissez une action dans la liste : son moment s'affiche sur la courbe de la ressource, avec la production avant et après.")];
  const found = around(c.h, `${deed[2]} ${deed[3]}`, choice.item).find((a) => a.deed === deed)!;
  const s = rateSeries(c, choice.item), one = (n: number) => (Math.round(n * 10) / 10).toLocaleString("fr-FR");
  const select = h("select", null, ...itemsOf(c.h).sort((a, b) => c.name(a).localeCompare(c.name(b), "fr")).map((id) => h("option", { value: id }, c.name(id))));
  select.value = choice.item;
  select.addEventListener("change", () => (choice.item = select.value, c.redraw()));
  return [
    h("p", null, h("b", null, deedText(c, deed)), ` (${c.at(deed[0])}, ${WHO[deed[1]]})`),
    h("div", { class: "row" }, "Ressource", select, h("span", null, "Produit, 10 min avant : ", h("b", null, deed[0] > c.domain[0] ? `${one(found.before)}/min` : "pas de relevé"), " · 10 min après : ", h("b", null, deed[0] < c.domain[1] ? `${one(found.after)}/min` : "pas encore de relevé"))),
    legend([s.made, s.used]),
    lineChart({ xs: s.xs, domain: c.domain, series: [s.made, s.used], xLabel: c.at, marks: c.marks, pick: deed[0], step: true, group: c.group }),
  ];
}

export function actionList(c: Ctx): Node[] {
  const deeds = deedsOf(c.h), box = h("div", { class: "deeds" }), compare = h("div", { class: "compare" }, ...comparison(c));
  const draw = () => {
    const found = deeds.map((d, i) => [d, i] as const).filter(([d]) => (!choice.kind || kindOf(d) === choice.kind) && (choice.who < 0 || d[1] === choice.who)).reverse();
    const more = h("button", { type: "button", class: "filter" }, `Voir plus (${found.length - choice.shown} restantes)`);
    more.addEventListener("click", () => (choice.shown += 200, draw()));
    box.replaceChildren(...found.slice(0, choice.shown).map(([d, i]) => {
      const b = h("button", { type: "button", class: `deed${i === choice.deed ? " on" : ""}` }, h("small", null, c.at(d[0])), h("i", { style: { background: SERIES[d[1]] }, title: WHO[d[1]] }), h("small", null, WHO[d[1]]), h("span", null, deedText(c, d)));
      b.addEventListener("click", () => (choice.deed = i, c.redraw()));
      return b;
    }), ...found.length > choice.shown ? [more] : []);
  };
  const pick = (options: [string, string][], value: string, set: (v: string) => void) => {
    const s = h("select", null, ...options.map(([id, label]) => h("option", { value: id }, label)));
    s.value = value;
    s.addEventListener("change", () => (set(s.value), choice.shown = 100, draw()));
    return s;
  };
  draw();
  return [
    compare,
    h("div", { class: "row" },
      pick([["", "Toutes les actions"], ...KINDS.map((k): [string, string] => [k[0], k[1]])], choice.kind, (v) => choice.kind = v),
      pick([["-1", "Joueur et maire"], ["0", "Joueur"], ["1", "Maire"]], String(choice.who), (v) => choice.who = Number(v))),
    box,
  ];
}

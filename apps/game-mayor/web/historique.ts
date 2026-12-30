/** The report "Historique": the town, the goods, the actions and the events of a save over time. */
import { eventsOf, rising, townAt, undone, waits } from "../../../libs/engine/game/history/read.ts";
import { h } from "../../../libs/web/dom.ts";
import { type Lane, laneChart, legend, lineChart, SERIES } from "../../../libs/web/chart/chart.ts";
import type { HistoryView } from "../server/historyView.ts";
import { actionList, activity } from "./actions.ts";
import { context, type Ctx } from "./histoire.ts";
import { goodsPart } from "./ressources.ts";
import { quiet, table, title } from "./ui.ts";

function town(c: Ctx): Node[] {
  const samples = c.h.t.map((_, i) => townAt(c.h, i));
  const line = (name: string, key: keyof typeof samples[number], i: number) => ({ name, color: SERIES[i], values: samples.map((s) => s[key]) });
  const chart = (series: ReturnType<typeof line>[]) => [legend(series), lineChart({ xs: c.h.t, domain: c.domain, series, xLabel: c.at, marks: c.marks, group: c.group })];
  return [
    title("La ville au fil du temps"),
    ...chart([line("habitants", "people", 0), line("sans travail", "idle", 1), line("lits libres", "freeBeds", 2)]),
    ...chart([line("bâtiments debout", "standing", 0), line("à l'arrêt", "stopped", 1)]),
  ];
}

const EVENTS: [string, string, (c: Ctx, what: string, n: number) => string][] = [
  ["age", "Âges", (_, what) => `Début de l'âge ${what}`],
  ["quest", "Quêtes", (c, what) => `Quête ${c.name(what)}`],
  ["research", "Recherches", (c, what) => `Recherche ${c.name(what)}`],
  ["emptied", "Gisements", (c, what, n) => `Gisement vidé : ${c.name(what)} ×${n}`],
  ["famine", "Famines", (_, what) => what === "on" ? "Début de famine" : "Fin de famine"],
];

function events(c: Ctx): Node[] {
  const lanes: Lane[] = EVENTS.map(([kind, name, text]) => ({ name, points: eventsOf(c.h).filter((e) => e[1] === kind).map(([x, , what, n]) => ({ x, text: text(c, what, n) })) })).filter((l) => l.points.length);
  return [title("Événements"), lanes.length ? laneChart({ lanes, domain: c.domain, xLabel: c.at, marks: c.marks, group: c.group }) : quiet("Aucun événement gardé.")];
}

function lists(c: Ctx): Node[] {
  const rise = rising(c.h), long = waits(c.h), gone = undone(c.h), one = (n: number) => (Math.round(n * 10) / 10).toLocaleString("fr-FR");
  return [
    title("Stocks qui ne font que monter"),
    rise.length ? table(["Ressource", "Au milieu", "À la fin"], rise.map((r) => [c.name(r.item), r.was, r.is])) : quiet("Aucun."),
    title("Creux pendant les plus longues attentes"),
    long.length ? table(["Attente (ni âge, ni quête, ni recherche)", "Ce qui a chuté, par minute"], long.map((w) => [`${c.at(w.from)} → ${c.at(w.to)}`, w.dips.map((d) => `${c.name(d.item)} ${one(d.before)} → ${one(d.during)}${d.emptied ? " (vidé)" : ""}`).join(", ") || "rien en creux"])) : quiet("Aucune."),
    title("Construit puis détruit"),
    gone.length ? table(["Bâtiment", "Posés", "Détruits"], gone.map((g) => [c.name(g.build), g.placed, g.removed])) : quiet("Rien."),
  ];
}

/** The parts are drawn once; a choice draws again only the goods and the actions, without moving the page. */
export function historiquePage(view: HistoryView | null): Node[] {
  const head = h("h1", null, "Historique", view ? ` : ${view.name}` : "");
  if (!view) return [head, quiet("Choisissez une partie.")];
  if (!view.history) return [head, quiet("Cette sauvegarde n'a pas d'historique : elle date d'avant qu'il soit gardé, ou aucun relevé n'a encore été fait.")];
  const goods = h("div"), list = h("div"), bars = h("div");
  const c: Ctx = context(view, view.history, () => {
    const y = scrollY, at = list.querySelector(".deeds")?.scrollTop ?? 0;
    c.group.clear();
    draw();
    list.querySelector(".deeds")!.scrollTop = at;
    scrollTo(0, y);
  });
  const above = town(c), below = [...events(c), ...lists(c)];
  const draw = () => {
    goods.replaceChildren(goodsPart(c));
    bars.replaceChildren(...activity(c));
    list.replaceChildren(...actionList(c));
  };
  draw();
  return [
    head, quiet(`Du ${c.at(c.domain[0])} au ${c.at(c.domain[1])}. Les traits pointillés marquent les âges.`),
    ...above, title("Ressources"), goods, title("Actions et production"), list, title("Nombre d'actions au fil du temps"), bars, ...below,
  ];
}

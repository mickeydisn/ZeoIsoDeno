/// <reference lib="dom" />
/**
 * "Vers l'âge suivant" in the tab "Aperçu": the same data as `goalRows` (researchPanel.ts), with one short line a
 * research, three at most.
 */
import type { AgeGoal, NeededResearch } from "@iso-engine/game/ageGoal.ts";
import { nameOf, unlockOf } from "@iso-engine/game/rules.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { buildIconUrl } from "../../../../../../libs/web/gameUi/buildIcons.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { fromText, placeText, showResearch } from "../../../../../../libs/web/gameUi/researchPanel.ts";

export const MAX_STUDIES = 3;
const ORDER = { running: 0, startable: 1, line: 2, waiting: 3, done: 4 } as const;

function said(r: NeededResearch): string {
  if (r.state === "running") return "en cours";
  if (r.state === "line") return `en file (${r.line})`;
  const why = r.why;
  return !why ? "" : "age" in why ? `âge ${why.age}` : "auto" in why ? "vient toute seule" : `après : ${why.needs.join(", ")}`;
}

function study(rules: Rules, r: NeededResearch): HTMLElement {
  const u = unlockOf(rules, r.id), cost = u?.cost ?? [];
  const build = rules.builds.find((b) => b.id === u?.effects.builds?.[0]);
  const url = build ? buildIconUrl(build) : cost[0] ? iconUrl(cost[0].id) : "";
  const small = (src: string, title: string) => h("img", { attrs: { src, alt: title, title } });
  return h("div", { class: "i2-town-study", dataset: { study: r.id } },
    url ? h("img", { attrs: { src: url, alt: "" } }) : null,
    h("span", {}, h("b", {}, r.name),
      h("small", { class: "cost" }, ...cost.flatMap((c) => [small(iconUrl(c.id), nameOf(rules, c.id)), h("span", {}, String(c.n))]), said(r) ? h("span", {}, `· ${said(r)}`) : null)),
    h("button", { type: "button", dataset: { k: `study:${r.id}`, research: r.id }, onclick: () => showResearch(r.id) }, "Ouvrir"));
}

export function ageRows(_s: GameState, rules: Rules, g: AgeGoal, place: (build: string) => void): HTMLElement[] {
  const m = g.monument, done = g.researches.filter((r) => r.state === "done").length;
  const todo = g.researches.filter((r) => r.state !== "done").sort((a, b) => ORDER[a.state] - ORDER[b.state]);
  const bar = (text: string, share: number) => h("div", { class: "pace" }, h("div", { class: "fill" }, h("i", { style: { width: `${Math.round(Math.min(1, share) * 100)}%` } })), h("b", {}, text));
  return [
    h("p", {}, g.name.replace(" : ", " · ")),
    h("p", {}, `Monument à bâtir : ${m.name}`),
    ...(todo.length ? [h("p", {}, `Recherches : ${done} / ${g.researches.length}`), ...todo.slice(0, MAX_STUDIES).map((r) => study(rules, r))] : []),
    ...(todo.length > MAX_STUDIES ? [h("button", { type: "button", dataset: { k: "studies", research: "" }, onclick: () => showResearch() }, `Voir toutes (${todo.length})`)] : []),
    ...g.resources.map((i) => bar(`${i.name} ${i.have} / ${i.need}`, i.need ? i.have / i.need : 1)),
    ...g.resources.filter((i) => i.have < i.need && fromText(i)).map((i) => h("p", { class: "i2-town-small" }, `${i.name} : ${fromText(i)}`)),
    h("p", { class: "i2-town-small" }, placeText(g)),
    ...(m.stage || m.state === "done" ? [] : [h("button", { type: "button", dataset: { k: "monument", monument: m.id }, disabled: !m.place.ok, title: m.place.ok ? "" : placeText(g), onclick: () => place(m.id) }, "Poser le monument")]),
  ];
}

/// <reference lib="dom" />
/**
 * The tab "Recherche" of a research building's window: the research running (or the one to choose), then one line on the
 * current age; its whole state is in the window "Ville" and over the tree.
 */
import { ageGoal } from "@iso-engine/game/goals/ageGoal.ts";
import { say } from "@iso-engine/game/rules.ts";
import { researchWait } from "@iso-engine/game/research/researchWait.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../dom.ts";
import { picture } from "../../kit/icons.ts";
import { apart, bar, button, note, pickButton, row, well } from "../../kit/pieces.ts";
import { square, squares } from "../../kit/goods.ts";
import { emit } from "../../events.ts";
import { nextUseful, runningProgress } from "./researchTree.ts";
import { ageView } from "../ageModel.ts";
import { unlockPicture } from "../pictures.ts";
import { costSquares, sentence } from "../side.ts";
import { statusOf } from "../status.ts";
import { relayWords, showResearch, waitText } from "../text.ts";
import { nameOf, unlockOf } from "@iso-engine/game/rules/lookup.ts";

/** The research the tab shows: the one running, else the one to search. */
function subject(s: GameState, rules: Rules): string | undefined {
  return s.research?.unlock ?? ageGoal(s, rules)?.researches.find((r) => r.state === "startable")?.id ??
    nextUseful(s, rules, (c, v) => say(rules, c, v))?.id;
}

/** What the running research holds of its price, as squares, one bar for the whole, and why it waits or how long. */
function paid(s: GameState, rules: Rules, name: string): HTMLElement[] {
  const w = researchWait(s, rules);
  if (!w) return [];
  const used = w.colours.reduce((n, c) => n + c.used, 0), need = w.colours.reduce((n, c) => n + c.need, 0);
  return [
    squares(w.colours.map((c) => square({ id: c.id, n: `${c.used}/${c.need}`, title: `${nameOf(rules, c.id)} : ${c.used} sur ${c.need} (sac ${c.bag} · études ${c.school} · réserves ${c.depot})`, cls: c.used >= c.need ? "yes" : "" })), { across: "line" }),
    bar(need ? used / need : 1, name, "blue"),
    note(waitText(w, relayWords(s, rules)).text),
  ];
}

/** The current age in one line; "Voir" opens its whole state in the window "Ville". */
function ageLine(s: GameState, rules: Rules): HTMLElement | null {
  const v = ageView(s, rules);
  if (!v) return null;
  const name = v.title.replace("La fin", "Fin").replace("→ Âge ", "→ ");
  return apart(h("span", {}, `${name} `, h("b", { class: "ui-num" }, `${v.steps.filter((c) => c === "on").length} / ${v.steps.length}`)),
    button({ text: "Voir", mini: true, data: { k: "sv:summary" }, press: () => emit("zeoiso-summary") }));
}

/** The running one and what comes after it, or the one to search now. */
function current(s: GameState, rules: Rules, id: string | undefined, send?: (a: Action) => void): HTMLElement {
  const run = runningProgress(s, rules), u = id ? unlockOf(rules, id) : undefined;
  const card = (body: (HTMLElement | null)[], foot: (HTMLElement | null)[]) =>
    well(h("h3", {}, run ? "Recherche en cours" : "À chercher"), ...body, row(...foot));
  const act = (text: string, press: () => void, data: Record<string, string>, go = false) => button({ text, kind: go ? "go" : undefined, data, press });
  if (!u) return card([h("p", { class: "dim" }, "Rien à chercher pour l’instant.")], [act("Choisir une recherche", () => showResearch(), { research: "", k: "sv:choose" }, true)]);
  const name = pickButton({ dataset: { research: u.id, k: `sv:card:${u.id}` }, onclick: () => showResearch(u.id) },
    row(picture(unlockPicture(rules, u)), h("b", {}, u.name)));
  if (run) {
    const line = s.studies.flatMap((x) => unlockOf(rules, x) ?? []);
    return card([
      name,
      ...paid(s, rules, u.name),
      ...line.map((x, i) => button({ text: `${i + 1}. ${x.name}`, mini: true, title: `Ensuite : ${x.name}`, data: { research: x.id }, press: () => showResearch(x.id) })),
    ], [
      send ? act("Arrêter", () => send({ type: "stopResearch" }), { stop: "1", k: "sv:stop" }) : null,
      act("Tout le savoir", () => showResearch(u.id), { k: "sv:all" }, true),
    ]);
  }
  const can = statusOf(s, rules, u).kind === "possible";
  return card([name, h("p", { class: "dim", title: u.text }, sentence(u.text)), costSquares(s, rules, u)], [
    act("Choisir une recherche", () => showResearch(u.id), { research: "", k: "sv:choose" }, !(send && can)),
    send && can ? act("Chercher", () => send({ type: "research", unlock: u.id }), { start: u.id, k: "sv:start" }, true) : null,
  ]);
}

/** For any building that teaches; `send` gives the game an action. */
export function researchPanel(s: GameState, rules: Rules, send?: (a: Action) => void): HTMLElement {
  return h("div", { class: "research-panel ui-stack" }, current(s, rules, subject(s, rules), send), ageLine(s, rules));
}
